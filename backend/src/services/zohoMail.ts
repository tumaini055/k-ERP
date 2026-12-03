import { ImapFlow, FetchMessageObject, ListResponse } from 'imapflow';
import nodemailer from 'nodemailer';
import PostalMime, { decodeWords } from 'postal-mime';

export interface MailConfig {
  id?: string;
  company_id?: string;
  provider?: string;
  username: string;
  password: string;
  from_name?: string;
  from_address?: string;
  imap_host?: string;
  imap_port?: number;
  imap_secure?: boolean;
  smtp_host?: string;
  smtp_port?: number;
  smtp_secure?: boolean;
  is_active?: boolean;
}

export interface MailAddress {
  name: string;
  address: string;
}

export interface MailAttachmentInfo {
  index: number;
  filename: string;
  mimeType: string;
  size: number;
  contentId?: string;
  inline?: boolean;
}

export interface MailSummary {
  uid: number;
  messageId?: string;
  subject: string;
  from: MailAddress;
  to: MailAddress[];
  cc: MailAddress[];
  date: string;
  snippet: string;
  isRead: boolean;
  hasAttachments: boolean;
  flags: string[];
}

export interface MailDetail extends MailSummary {
  bodyText: string;
  bodyHtml: string;
  attachments: MailAttachmentInfo[];
}

export interface MailFolder {
  name: string;
  path: string;
  specialUse?: string;
}

export interface SendMailAttachment {
  filename: string;
  content: string;
  mimeType?: string;
}

export interface SendMailPayload {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  text?: string;
  html?: string;
  replyTo?: string;
  attachments?: SendMailAttachment[];
}

function imapOptions(config: MailConfig) {
  return {
    host: config.imap_host || 'imap.zoho.com',
    port: Number(config.imap_port) || 993,
    secure: config.imap_secure !== false,
    auth: { user: config.username, pass: config.password },
    logger: false as const,
    connectTimeout: 20000,
    socketTimeout: 60000,
    tls: { minVersion: 'TLSv1.2' as const },
  };
}

function transporter(config: MailConfig) {
  return nodemailer.createTransport({
    host: config.smtp_host || 'smtp.zoho.com',
    port: Number(config.smtp_port) || 587,
    secure: config.smtp_secure === true,
    auth: { user: config.username, pass: config.password },
    tls: { minVersion: 'TLSv1.2' },
  });
}

function imapResponseText(error: any): string {
  const collect = (value: any): string => {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value.map(collect).join(' ');
    if (value && typeof value === 'object' && 'value' in value) return collect(value.value);
    return '';
  };
  const fromAttributes = collect(error?.response?.attributes);
  const direct = typeof error?.responseText === 'string'
    ? error.responseText
    : typeof error?.response === 'string'
      ? error.response
      : '';
  return `${fromAttributes} ${direct}`.trim();
}

export function friendlyMailError(error: any): string {
  const code = error?.code || error?.codeResponse || '';
  const message = `${String(error?.message || error || 'Unknown mail error')} ${imapResponseText(error)}`;
  if (code === 'EAUTH' || error?.authenticationFailed === true || /AUTHENTICATIONFAILED|invalid credentials|bad authentication/i.test(message)) {
    return 'Authentication failed. Use a Zoho app password and confirm IMAP/SMTP access is enabled.';
  }
  if (/wrong version number|SSL routines|self.signed certificate|tlsv1 alert/i.test(message)) {
    return 'TLS mode mismatch. Use port 587 with STARTTLS (SSL/TLS off) or port 465 with SSL/TLS on.';
  }
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ESOCKET|ECONNECTION/i.test(code + message)) {
    return 'Could not reach the Zoho mail server. Check the host, port and network access.';
  }
  return message;
}

async function withImap<T>(config: MailConfig, action: (client: ImapFlow) => Promise<T>): Promise<T> {
  const client = new ImapFlow(imapOptions(config));
  let result: T | undefined;
  try {
    await client.connect();
    result = await action(client);
  } finally {
    try {
      if (client.usable) await client.logout();
      else client.close();
    } catch (cleanupError) {
      if (result !== undefined) throw cleanupError;
    }
  }
  return result as T;
}

async function withMailbox<T>(
  config: MailConfig,
  folder: string,
  action: (client: ImapFlow, total: number) => Promise<T>
): Promise<T> {
  return withImap(config, async (client) => {
    const lock = await client.getMailboxLock(folder);
    try {
      const total = client.mailbox && typeof client.mailbox === 'object' ? client.mailbox.exists || 0 : 0;
      return await action(client, total);
    } finally {
      lock.release();
    }
  });
}

function normalizeAddresses(addresses?: Array<{ name?: string; address?: string }>): MailAddress[] {
  return (addresses || [])
    .filter((address) => address && address.address)
    .map((address) => ({ name: address.name || '', address: address.address || '' }));
}

function attachmentBuffer(attachment: any): Buffer {
  if (Buffer.isBuffer(attachment?.content)) return attachment.content;
  if (attachment?.content instanceof ArrayBuffer) return Buffer.from(attachment.content);
  if (attachment?.content instanceof Uint8Array) return Buffer.from(attachment.content);
  if (typeof attachment?.content === 'string') {
    return Buffer.from(attachment.content, attachment.encoding === 'base64' ? 'base64' : 'utf8');
  }
  return Buffer.alloc(0);
}

function cleanCid(value: string): string {
  return value.replace(/^cid:/i, '').replace(/^<|>$/g, '').trim().toLowerCase();
}

function inlineCidImages(html: string, attachments: any[]): string {
  if (!html || !attachments.length) return html;
  const byCid = new Map<string, any>();
  for (const attachment of attachments) {
    if (!attachment?.contentId || !String(attachment.mimeType || '').startsWith('image/')) continue;
    byCid.set(cleanCid(String(attachment.contentId)), attachment);
  }
  if (!byCid.size) return html;
  return html.replace(
    /(src|href|background)=["']cid:([^"']+)["']/gi,
    (match, attribute: string, cid: string) => {
      const attachment = byCid.get(cleanCid(cid));
      if (!attachment) return match;
      const buffer = attachmentBuffer(attachment);
      if (!buffer.length || buffer.length > 10 * 1024 * 1024) return match;
      return `${attribute}="data:${attachment.mimeType};base64,${buffer.toString('base64')}"`;
    }
  );
}

function hasAttachments(structure?: any): boolean {
  if (!structure) return false;
  const type = String(structure.type || '').toLowerCase();
  const topType = type.split('/')[0];
  if (
    structure.disposition === 'attachment' ||
    (type && topType !== 'text' && topType !== 'multipart' && !structure.disposition)
  ) {
    return true;
  }
  return (structure.childNodes || []).some((node: any) => hasAttachments(node));
}

function snippetFromSource(source?: Buffer): string {
  if (!source || !source.length) return '';
  const raw = source.toString('utf8');
  const split = raw.search(/\r?\n\r?\n/);
  const body = split >= 0 ? raw.slice(split).replace(/^\s*\r?\n\r?\n/, '') : raw;
  return decodeWords(
    body
      .replace(/=\r?\n/g, '')
      .replace(/=3D/gi, '=')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 240)
  );
}

function cleanSnippet(value?: string): string {
  if (!value) return '';
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

async function snippetFromParsed(source?: Buffer): Promise<string> {
  if (!source || !source.length) return '';
  try {
    const parsed = await PostalMime.parse(source, { maxPartCount: 50 });
    return cleanSnippet(parsed.text || parsed.html || '');
  } catch {
    return snippetFromSource(source);
  }
}

function toSummary(message: FetchMessageObject, snippetOverride?: string): MailSummary {
  const envelope = message.envelope || ({} as any);
  const flags = Array.from(message.flags || []);
  const date = envelope.date || (message.internalDate as Date | undefined);
  return {
    uid: Number(message.uid),
    messageId: envelope.messageId || undefined,
    subject: envelope.subject || '(no subject)',
    from: normalizeAddresses(envelope.from)[0] || { name: '', address: '' },
    to: normalizeAddresses(envelope.to),
    cc: normalizeAddresses(envelope.cc),
    date: date instanceof Date ? date.toISOString() : new Date().toISOString(),
    snippet: snippetOverride ?? snippetFromSource(message.source),
    isRead: flags.includes('\\Seen'),
    hasAttachments: hasAttachments(message.bodyStructure),
    flags,
  };
}

export async function listFolders(config: MailConfig): Promise<MailFolder[]> {
  const folders = await withImap(config, async (client) => {
    const list = await client.list({ listOnly: true });
    return (list || []).map((item: ListResponse) => ({
      name: item.name || item.path || '',
      path: item.path || '',
      specialUse: item.specialUse || undefined,
    }));
  });
  return folders.filter((folder) => folder.path && !/^\[Gmail\]/.test(folder.path));
}

export async function syncFolder(
  config: MailConfig,
  folder: string,
  options: { limit: number; offset: number; search?: string }
): Promise<{ messages: MailSummary[]; syncedUids: number[]; folderTotal: number; matchedTotal: number }> {
  const syncCount = Math.min(500, Math.max(50, options.offset + options.limit));
  return withMailbox(config, folder, async (client, folderTotal) => {
    let uids: number[] = [];
    if (options.search) {
      const found = await client.search(
        {
          or: [
            { subject: options.search },
            { from: options.search },
            { to: options.search },
            { text: options.search },
          ],
        },
        { uid: true }
      );
      uids = Array.isArray(found) ? [...found] : [];
      uids.sort((a, b) => b - a);
    } else if (folderTotal > 0) {
      const endSeq = folderTotal;
      const startSeq = Math.max(1, endSeq - syncCount + 1);
      const rows = await client.fetchAll(`${startSeq}:${endSeq}`, { uid: true });
      uids = rows.map((row) => Number(row.uid)).sort((a, b) => b - a);
    }
    const matchedTotal = options.search ? uids.length : folderTotal;
    const pageUids = uids.slice(options.offset, options.offset + options.limit);
    if (!pageUids.length) {
      return { messages: [], syncedUids: [], folderTotal, matchedTotal };
    }
    const fetched = await client.fetchAll(
      pageUids,
      { uid: true, envelope: true, flags: true, internalDate: true, bodyStructure: true, source: true },
      { uid: true }
    );
    const messages = await Promise.all(
      fetched.map(async (message) => toSummary(message, await snippetFromParsed(message.source)))
    );
    return {
      messages,
      syncedUids: pageUids,
      folderTotal,
      matchedTotal,
    };
  });
}

export async function fetchMessage(
  config: MailConfig,
  folder: string,
  uid: number,
  markAsRead: boolean
): Promise<MailDetail | null> {
  return withMailbox(config, folder, async (client) => {
    const message = await client.fetchOne(
      uid,
      { uid: true, envelope: true, flags: true, internalDate: true, bodyStructure: true, source: true },
      { uid: true }
    );
    if (!message || !message.source) return null;
    let bodyText = '';
    let bodyHtml = '';
    let attachments: MailAttachmentInfo[] = [];
    let parsedAttachments: any[] = [];
    try {
      const parsed = await PostalMime.parse(message.source, { maxPartCount: 200 });
      parsedAttachments = parsed.attachments || [];
      bodyText = parsed.text || '';
      bodyHtml = inlineCidImages(parsed.html || '', parsedAttachments);
      attachments = parsedAttachments.map((attachment, index) => ({
        index,
        filename: attachment.filename || attachment.contentId || 'attachment',
        mimeType: attachment.mimeType || 'application/octet-stream',
        size: attachmentBuffer(attachment).length,
        contentId: attachment.contentId ? cleanCid(attachment.contentId) : undefined,
        inline: Boolean(attachment.related || attachment.disposition === 'inline' || attachment.contentId),
      }));
    } catch {
      bodyText = snippetFromSource(message.source);
    }
    if (markAsRead) {
      await client.messageFlagsAdd(uid, ['\\Seen'], { uid: true });
    }
    const summary = toSummary({ ...message, source: undefined } as FetchMessageObject, cleanSnippet(bodyText || bodyHtml));
    return {
      ...summary,
      isRead: markAsRead || summary.isRead,
      bodyText,
      bodyHtml,
      attachments,
    };
  });
}

export async function setMessageRead(
  config: MailConfig,
  folder: string,
  uid: number,
  isRead: boolean
): Promise<void> {
  await withMailbox(config, folder, async (client) => {
    if (isRead) await client.messageFlagsAdd(uid, ['\\Seen'], { uid: true });
    else await client.messageFlagsRemove(uid, ['\\Seen'], { uid: true });
  });
}

export async function getAttachment(
  config: MailConfig,
  folder: string,
  uid: number,
  index: number
): Promise<{ filename: string; mimeType: string; content: Buffer } | null> {
  return withMailbox(config, folder, async (client) => {
    const message = await client.fetchOne(uid, { uid: true, source: true }, { uid: true });
    if (!message || typeof message === 'boolean' || !message.source) return null;
    const parsed = await PostalMime.parse(message.source, { maxPartCount: 200 });
    const attachment = parsed.attachments?.[index];
    if (!attachment) return null;
    return {
      filename: attachment.filename || attachment.contentId || 'attachment',
      mimeType: attachment.mimeType || 'application/octet-stream',
      content: attachmentBuffer(attachment),
    };
  });
}

export async function testConnection(config: MailConfig): Promise<{ imap: boolean; smtp: boolean; message: string }> {
  try {
    await withImap(config, async (client) => {
      if (!client.authenticated) throw new Error('IMAP login was not accepted');
    });
  } catch (error) {
    throw new Error(`IMAP authentication failed. ${friendlyMailError(error)}`);
  }
  try {
    await transporter(config).verify();
  } catch (error) {
    throw new Error(`SMTP authentication failed. ${friendlyMailError(error)}`);
  }
  return { imap: true, smtp: true, message: 'Connected to Zoho Mail successfully' };
}

export async function sendMail(config: MailConfig, payload: SendMailPayload): Promise<{ messageId: string }> {
  const from = {
    name: config.from_name || config.username.split('@')[0],
    address: config.from_address || config.username,
  };
  const result = await transporter(config).sendMail({
    from,
    to: payload.to,
    cc: payload.cc || undefined,
    bcc: payload.bcc || undefined,
    replyTo: payload.replyTo || undefined,
    subject: payload.subject,
    text: payload.text || undefined,
    html: payload.html || undefined,
    attachments: (payload.attachments || []).map((attachment) => ({
      filename: attachment.filename,
      contentType: attachment.mimeType || undefined,
      content: Buffer.from(attachment.content, 'base64'),
    })),
  });
  return { messageId: result.messageId };
}
