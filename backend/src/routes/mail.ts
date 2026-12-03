import { Router, Response } from 'express';
import { supabase } from '../config/supabase';
import { authenticate, checkPermission, AuthRequest } from '../middleware/auth';
import {
  MailConfig,
  fetchMessage,
  friendlyMailError,
  getAttachment,
  listFolders,
  sendMail,
  setMessageRead,
  syncFolder,
  testConnection,
} from '../services/zohoMail';

const router = Router();
const MASK = '••••••••••••';
const DEFAULT_FOLDER = 'INBOX';

router.use(authenticate);

const defaultConfig = {
  provider: 'zoho',
  username: '',
  password: '',
  from_name: '',
  from_address: '',
  imap_host: 'imap.zoho.com',
  imap_port: 993,
  imap_secure: true,
  smtp_host: 'smtp.zoho.com',
  smtp_port: 587,
  smtp_secure: false,
  is_active: true,
  is_configured: false,
  last_error: null as string | null,
  last_connected_at: null as string | null,
};

async function resolveCompanyId(userId: string, currentCompanyId?: string): Promise<string | null> {
  if (currentCompanyId) return currentCompanyId;
  const { data: company } = await supabase.from('companies').select('id').limit(1).single();
  if (company?.id) {
    await supabase.from('users').update({ company_id: company.id }).eq('id', userId);
    return company.id;
  }
  return null;
}

async function getConfig(companyId: string): Promise<any> {
  const { data, error } = await supabase
    .from('mail_configurations')
    .select('*')
    .eq('company_id', companyId)
    .single();
  if (error && error.code !== 'PGRST116') throw error;
  return data;
}

function sanitizeConfig(config: any): any {
  if (!config) return config;
  const copy = { ...config };
  if (copy.password) copy.password = MASK;
  copy.is_configured = Boolean(config.username && config.password);
  return copy;
}

function toMailConfig(config: any): MailConfig {
  const imapPort = Number(config.imap_port) || 993;
  const smtpPort = Number(config.smtp_port) || 587;
  return {
    username: config.username,
    password: config.password,
    from_name: config.from_name,
    from_address: config.from_address,
    imap_host: config.imap_host || 'imap.zoho.com',
    imap_port: imapPort,
    imap_secure: imapPort === 143 ? false : imapPort === 993 ? true : config.imap_secure !== false,
    smtp_host: config.smtp_host || 'smtp.zoho.com',
    smtp_port: smtpPort,
    smtp_secure: smtpPort === 587 ? false : smtpPort === 465 ? true : config.smtp_secure === true,
  };
}

function requireConfig(config: any): MailConfig {
  if (!config?.username || !config?.password) {
    throw new Error('Zoho Mail is not configured. Add your email and app password in the Mail settings tab.');
  }
  return toMailConfig(config);
}

function cleanDraft(body: any, existing?: any): any {
  const draft: any = {};
  const fields = [
    'provider', 'username', 'password', 'from_name', 'from_address',
    'imap_host', 'imap_port', 'imap_secure', 'smtp_host', 'smtp_port', 'smtp_secure', 'is_active',
  ];
  for (const field of fields) {
    if (body[field] !== undefined) draft[field] = body[field];
  }
  if (draft.password === MASK && existing?.password) draft.password = existing.password;
  if (draft.username) draft.username = String(draft.username).trim().toLowerCase();
  if (draft.from_address) draft.from_address = String(draft.from_address).trim().toLowerCase();
  if (draft.imap_port !== undefined) draft.imap_port = Number(draft.imap_port);
  if (draft.smtp_port !== undefined) draft.smtp_port = Number(draft.smtp_port);
  return draft;
}

function validateConfig(config: any): string | null {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!config.username || !emailPattern.test(config.username)) return 'Enter a valid Zoho email address';
  if (!config.password) return 'Enter the Zoho app password';
  if (config.from_address && !emailPattern.test(config.from_address)) return 'Enter a valid From address';
  if (config.imap_port && (config.imap_port < 1 || config.imap_port > 65535)) return 'Invalid IMAP port';
  if (config.smtp_port && (config.smtp_port < 1 || config.smtp_port > 65535)) return 'Invalid SMTP port';
  return null;
}

async function markConfigState(companyId: string, error?: string) {
  await supabase
    .from('mail_configurations')
    .update({
      last_error: error || null,
      ...(error ? {} : { last_connected_at: new Date().toISOString() }),
      updated_at: new Date().toISOString(),
    })
    .eq('company_id', companyId);
}

function folderOf(request: AuthRequest): string {
  const folder = typeof request.query.folder === 'string' ? request.query.folder : DEFAULT_FOLDER;
  return folder.replace(/[^\w\s.&'-]/g, '').trim() || DEFAULT_FOLDER;
}

function pageOf(request: AuthRequest) {
  const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 30));
  const offset = Math.max(0, Number(request.query.offset) || 0);
  return { limit, offset };
}

function attachmentDisposition(filename: string): string {
  const safe = filename.replace(/[\r\n"]/g, '_').slice(0, 180);
  return `attachment; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

function addressList(value: any): Array<{ name?: string; address?: string }> {
  if (Array.isArray(value)) return value;
  return [];
}

function sendError(res: Response, error: any, fallback: string) {
  res.status(400).json({ error: friendlyMailError(error) || fallback });
}

router.get('/config', checkPermission('mail', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = await resolveCompanyId(req.user!.id, req.user!.company_id);
    if (!companyId) {
      res.status(400).json({ error: 'No company assigned to your account' });
      return;
    }
    const config = await getConfig(companyId);
    res.json({ data: config ? sanitizeConfig(config) : defaultConfig });
  } catch (error) {
    sendError(res, error, 'Failed to fetch mail configuration');
  }
});

router.put('/config', checkPermission('mail', 'canEdit'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = await resolveCompanyId(req.user!.id, req.user!.company_id);
    if (!companyId) {
      res.status(400).json({ error: 'No company assigned to your account' });
      return;
    }
    const existing = await getConfig(companyId);
    const draft = cleanDraft(req.body || {}, existing);
    const merged = { ...defaultConfig, ...(existing || {}), ...draft };
    const invalid = validateConfig(merged);
    if (invalid) {
      res.status(400).json({ error: invalid });
      return;
    }
    const normalized = toMailConfig(merged);
    const payload = {
      company_id: companyId,
      provider: merged.provider || 'zoho',
      username: normalized.username,
      password: normalized.password,
      from_name: normalized.from_name || '',
      from_address: normalized.from_address || normalized.username,
      imap_host: normalized.imap_host,
      imap_port: normalized.imap_port,
      imap_secure: normalized.imap_secure,
      smtp_host: normalized.smtp_host,
      smtp_port: normalized.smtp_port,
      smtp_secure: normalized.smtp_secure,
      is_active: merged.is_active !== false,
      last_error: null,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = existing
      ? await supabase.from('mail_configurations').update(payload).eq('company_id', companyId).select('*').single()
      : await supabase.from('mail_configurations').insert(payload).select('*').single();
    if (error) throw error;
    res.json({ data: sanitizeConfig(data) });
  } catch (error) {
    sendError(res, error, 'Failed to save mail configuration');
  }
});

router.post('/test', checkPermission('mail', 'canEdit'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = await resolveCompanyId(req.user!.id, req.user!.company_id);
    if (!companyId) {
      res.status(400).json({ error: 'No company assigned to your account' });
      return;
    }
    const existing = await getConfig(companyId);
    const draft = cleanDraft(req.body || {}, existing);
    const merged = { ...defaultConfig, ...(existing || {}), ...draft };
    const config = requireConfig(merged);
    try {
      const result = await testConnection(config);
      await markConfigState(companyId);
      res.json({ data: result });
    } catch (error) {
      await markConfigState(companyId, friendlyMailError(error));
      throw error;
    }
  } catch (error) {
    sendError(res, error, 'Mail connection test failed');
  }
});

router.get('/folders', checkPermission('mail', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = await resolveCompanyId(req.user!.id, req.user!.company_id);
    if (!companyId) {
      res.status(400).json({ error: 'No company assigned to your account' });
      return;
    }
    const config = requireConfig(await getConfig(companyId));
    const folders = await listFolders(config);
    await markConfigState(companyId);
    res.json({ data: folders });
  } catch (error) {
    sendError(res, error, 'Failed to load mail folders');
  }
});

router.get('/contacts', checkPermission('mail', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = await resolveCompanyId(req.user!.id, req.user!.company_id);
    if (!companyId) {
      res.status(400).json({ error: 'No company assigned to your account' });
      return;
    }
    const configRow = await getConfig(companyId);
    const ownAddress = String(configRow?.username || '').trim().toLowerCase();
    const { data, error } = await supabase
      .from('mail_messages')
      .select('from_name,from_address,to_addresses,cc_addresses,date,subject')
      .eq('company_id', companyId)
      .order('date', { ascending: false })
      .limit(500);
    if (error) throw error;
    const contacts = new Map<string, { name: string; address: string; count: number; lastDate: string | null; lastSubject: string }>();
    const add = (entry: any, date: string | null, subject: string) => {
      const address = String(entry?.address || '').trim().toLowerCase();
      if (!address || address === ownAddress || !address.includes('@')) return;
      const existing = contacts.get(address);
      if (existing) {
        existing.count += 1;
        return;
      }
      contacts.set(address, {
        name: String(entry?.name || '').trim(),
        address,
        count: 1,
        lastDate: date,
        lastSubject: subject || '(no subject)',
      });
    };
    for (const row of data || []) {
      const date = row.date || null;
      const subject = row.subject || '';
      add({ name: row.from_name, address: row.from_address }, date, subject);
      for (const entry of addressList(row.to_addresses)) add(entry, date, subject);
      for (const entry of addressList(row.cc_addresses)) add(entry, date, subject);
    }
    res.json({
      data: Array.from(contacts.values()).sort((a, b) => b.count - a.count).slice(0, 150),
    });
  } catch (error) {
    sendError(res, error, 'Failed to load mail contacts');
  }
});

router.get('/messages', checkPermission('mail', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = await resolveCompanyId(req.user!.id, req.user!.company_id);
    if (!companyId) {
      res.status(400).json({ error: 'No company assigned to your account' });
      return;
    }
    const config = requireConfig(await getConfig(companyId));
    const folder = folderOf(req);
    const { limit, offset } = pageOf(req);
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const synced = await syncFolder(config, folder, { limit, offset, search });
    if (synced.messages.length) {
      const rows = synced.messages.map((message) => ({
        company_id: companyId,
        folder,
        uid: message.uid,
        message_id: message.messageId || null,
        subject: message.subject,
        from_name: message.from.name || null,
        from_address: message.from.address || null,
        to_addresses: message.to,
        cc_addresses: message.cc,
        date: message.date,
        snippet: message.snippet,
        is_read: message.isRead,
        has_attachments: message.hasAttachments,
        flags: message.flags,
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase.from('mail_messages').upsert(rows, { onConflict: 'company_id,folder,uid' });
      if (error) throw error;
    }
    await markConfigState(companyId);
    const { data, error } = await supabase
      .from('mail_messages')
      .select('*')
      .eq('company_id', companyId)
      .eq('folder', folder)
      .in('uid', synced.syncedUids.length ? synced.syncedUids : [-1])
      .order('date', { ascending: false })
      .range(0, limit - 1);
    if (error) throw error;
    res.json({
      data: data || [],
      pagination: {
        total: synced.matchedTotal,
        folderTotal: synced.folderTotal,
        page: Math.floor(offset / limit) + 1,
        limit,
      },
    });
  } catch (error) {
    sendError(res, error, 'Failed to load messages');
  }
});

router.get('/messages/:uid', checkPermission('mail', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = await resolveCompanyId(req.user!.id, req.user!.company_id);
    if (!companyId) {
      res.status(400).json({ error: 'No company assigned to your account' });
      return;
    }
    const config = requireConfig(await getConfig(companyId));
    const uid = Number(req.params.uid);
    if (!Number.isFinite(uid)) {
      res.status(400).json({ error: 'Invalid message UID' });
      return;
    }
    const folder = folderOf(req);
    const markAsRead = req.query.markAsRead !== 'false';
    const message = await fetchMessage(config, folder, uid, markAsRead);
    if (!message) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    const row = {
      company_id: companyId,
      folder,
      uid: message.uid,
      message_id: message.messageId || null,
      subject: message.subject,
      from_name: message.from.name || null,
      from_address: message.from.address || null,
      to_addresses: message.to,
      cc_addresses: message.cc,
      date: message.date,
      snippet: message.snippet,
      body_text: message.bodyText,
      body_html: message.bodyHtml,
      attachments: message.attachments,
      flags: message.flags,
      is_read: message.isRead,
      has_attachments: message.attachments.length > 0 || message.hasAttachments,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from('mail_messages')
      .upsert(row, { onConflict: 'company_id,folder,uid' })
      .select('*')
      .single();
    if (error) throw error;
    await markConfigState(companyId);
    res.json({ data: data || row });
  } catch (error) {
    sendError(res, error, 'Failed to load message');
  }
});

router.get('/messages/:uid/attachments/:index', checkPermission('mail', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = await resolveCompanyId(req.user!.id, req.user!.company_id);
    if (!companyId) {
      res.status(400).json({ error: 'No company assigned to your account' });
      return;
    }
    const config = requireConfig(await getConfig(companyId));
    const uid = Number(req.params.uid);
    const index = Number(req.params.index);
    if (!Number.isFinite(uid) || !Number.isInteger(index) || index < 0) {
      res.status(400).json({ error: 'Invalid attachment' });
      return;
    }
    const attachment = await getAttachment(config, folderOf(req), uid, index);
    if (!attachment) {
      res.status(404).json({ error: 'Attachment not found' });
      return;
    }
    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader('Content-Disposition', attachmentDisposition(attachment.filename));
    res.send(attachment.content);
  } catch (error) {
    sendError(res, error, 'Failed to download attachment');
  }
});

router.post('/messages/:uid/read', checkPermission('mail', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = await resolveCompanyId(req.user!.id, req.user!.company_id);
    if (!companyId) {
      res.status(400).json({ error: 'No company assigned to your account' });
      return;
    }
    const config = requireConfig(await getConfig(companyId));
    const uid = Number(req.params.uid);
    const isRead = req.body?.is_read !== false;
    if (!Number.isFinite(uid)) {
      res.status(400).json({ error: 'Invalid message UID' });
      return;
    }
    const folder = folderOf(req);
    await setMessageRead(config, folder, uid, isRead);
    await supabase
      .from('mail_messages')
      .update({ is_read: isRead, updated_at: new Date().toISOString() })
      .eq('company_id', companyId)
      .eq('folder', folder)
      .eq('uid', uid);
    res.json({ data: { uid, is_read: isRead } });
  } catch (error) {
    sendError(res, error, 'Failed to update message');
  }
});

router.post('/send', checkPermission('mail', 'canCreate'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = await resolveCompanyId(req.user!.id, req.user!.company_id);
    if (!companyId) {
      res.status(400).json({ error: 'No company assigned to your account' });
      return;
    }
    const config = requireConfig(await getConfig(companyId));
    const payload = req.body || {};
    const to = Array.isArray(payload.to) ? payload.to.join(', ') : String(payload.to || '').trim();
    const subject = String(payload.subject || '').trim();
    const text = String(payload.text || '').trim();
    const html = payload.html ? String(payload.html) : undefined;
    if (!to) {
      res.status(400).json({ error: 'Enter at least one recipient' });
      return;
    }
    if (!subject) {
      res.status(400).json({ error: 'Enter a subject' });
      return;
    }
    if (!text && !html) {
      res.status(400).json({ error: 'Enter a message body' });
      return;
    }
    const rawAttachments = Array.isArray(payload.attachments) ? payload.attachments : [];
    if (rawAttachments.length > 10) {
      res.status(400).json({ error: 'You can attach up to 10 files' });
      return;
    }
    const attachments: Array<{ filename: string; content: string; mimeType?: string }> = [];
    let totalAttachmentSize = 0;
    for (const item of rawAttachments) {
      const filename = String(item?.filename || 'attachment').replace(/\\/g, '/').split('/').pop() || 'attachment';
      const content = String(item?.content || '').replace(/\s/g, '');
      const size = Math.floor((content.length * 3) / 4);
      if (!content || size > 10 * 1024 * 1024 || !/^[A-Za-z0-9+/]*={0,2}$/.test(content) || content.length % 4 !== 0) {
        res.status(400).json({ error: `Invalid or too large attachment: ${filename}` });
        return;
      }
      totalAttachmentSize += size;
      attachments.push({
        filename,
        content,
        mimeType: item?.mimeType ? String(item.mimeType).slice(0, 150) : undefined,
      });
    }
    if (totalAttachmentSize > 25 * 1024 * 1024) {
      res.status(400).json({ error: 'Attachments exceed the 25 MB limit' });
      return;
    }
    const result = await sendMail(config, {
      to,
      cc: payload.cc,
      bcc: payload.bcc,
      subject,
      text,
      html,
      replyTo: payload.replyTo,
      attachments,
    });
    await markConfigState(companyId);
    res.json({ data: { ...result, message: 'Email sent successfully' } });
  } catch (error) {
    sendError(res, error, 'Failed to send email');
  }
});

export default router;
