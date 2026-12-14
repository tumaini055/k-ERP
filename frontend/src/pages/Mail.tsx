import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { dataService } from '../services/dataService';
import { cn, formatDateTime } from '../lib/utils';
import { MailAttachmentUpload, MailConfig, MailContact, MailFolder, MailMessage } from '../types';
import {
  Mail as MailIcon, Inbox, Send, FileText, Star, Archive, Trash2, Settings2,
  RefreshCw, Search, PenSquare, PlugZap, X, ChevronLeft, ChevronRight,
  AlertTriangle, Paperclip, CheckCircle2, Reply, Forward, Bold, Italic,
  Underline, List, Link2, Image, Smile, Building2, ShieldCheck, Clock,
  Check, Loader2, Eye, Code, Users, Download,
} from 'lucide-react';

type View = 'mail' | 'settings' | 'contacts';

const signature = 'K-CONNECT TECHNOLOGIES\nDar es Salaam, Tanzania\ninfo@kconnect.co.tz';

const templates = [
  {
    id: 'blank',
    name: 'Blank email',
    subject: '',
    body: '<p>Dear {{name}},</p><p><br></p><p>Regards,<br>' + signature.replace(/\n/g, '<br>') + '</p>',
  },
  {
    id: 'followup',
    name: 'Follow-up',
    subject: 'Follow-up: {{subject}}',
    body: '<p>Dear {{name}},</p><p>I hope this message finds you well.</p><p>I am following up on <strong>{{subject}}</strong>. Please let me know if you have any updates or if there is anything I can assist you with.</p><p>Looking forward to your feedback.</p><p>Regards,<br>' + signature.replace(/\n/g, '<br>') + '</p>',
  },
  {
    id: 'quotation',
    name: 'Quotation',
    subject: 'Quotation for {{subject}}',
    body: '<p>Dear {{name}},</p><p>Thank you for your interest in our services. Please find below our quotation for <strong>{{subject}}</strong>.</p><p>We would be happy to discuss the scope and pricing in more detail at your convenience.</p><p>Regards,<br>' + signature.replace(/\n/g, '<br>') + '</p>',
  },
  {
    id: 'invoice',
    name: 'Payment reminder',
    subject: 'Payment reminder: {{subject}}',
    body: '<p>Dear {{name}},</p><p>We hope you are doing well. This is a friendly reminder regarding the outstanding payment for <strong>{{subject}}</strong>.</p><p>Kindly arrange payment at your earliest convenience and share the payment confirmation with us.</p><p>Thank you for your continued partnership.</p><p>Regards,<br>' + signature.replace(/\n/g, '<br>') + '</p>',
  },
  {
    id: 'welcome',
    name: 'Welcome',
    subject: 'Welcome to K-CONNECT',
    body: '<p>Dear {{name}},</p><p>Welcome aboard! We are pleased to have you working with K-CONNECT TECHNOLOGIES.</p><p>Our team will be in touch shortly with the next steps. If you have any questions in the meantime, simply reply to this email.</p><p>Regards,<br>' + signature.replace(/\n/g, '<br>') + '</p>',
  },
];

const emptyConfig: MailConfig = {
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
};

const emptyCompose = { to: '', cc: '', subject: '', html: '' };

const avatarColors = [
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
];

function avatarColor(value: string): string {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = (hash * 31 + value.charCodeAt(index)) % 997;
  return avatarColors[hash % avatarColors.length];
}

function initials(value: string): string {
  const parts = value.replace(/[<][^>]*[>]/g, '').trim().split(/[\s._-]+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}

function stripHtml(html?: string): string {
  if (!html) return '';
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char));
}

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function fileToUpload(file: File): Promise<MailAttachmentUpload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({
      filename: file.name,
      content: String(reader.result || '').split(',')[1] || '',
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
    });
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function sanitizeHtml(html?: string): string {
  if (!html) return '';
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'style', 'iframe', 'form', 'object', 'embed', 'link', 'meta'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick'],
    ADD_ATTR: ['target'],
    ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|data:image\/(?:png|jpe?g|gif|webp|bmp);base64,|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
  });
}

function folderIcon(folder: MailFolder) {
  const key = `${folder.name} ${folder.specialUse || ''}`.toLowerCase();
  if (key.includes('sent')) return Send;
  if (key.includes('draft')) return FileText;
  if (key.includes('trash')) return Trash2;
  if (key.includes('archive')) return Archive;
  if (key.includes('star') || key.includes('flagged')) return Star;
  return Inbox;
}

function folderLabel(folder: MailFolder): string {
  if (folder.path === 'INBOX') return 'Inbox';
  const name = folder.name || folder.path.split('/').pop() || folder.path;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function relativeDate(value?: string): string {
  if (!value) return '';
  try {
    const date = new Date(value);
    const now = Date.now();
    if (Math.abs(now - date.getTime()) < 86400000) return formatDistanceToNow(date, { addSuffix: true });
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function Avatar({ name, size = 38 }: { name: string; size?: number }) {
  return (
    <span
      className={cn('flex shrink-0 items-center justify-center rounded-full font-semibold', avatarColor(name || '?'))}
      style={{ width: size, height: size, fontSize: size > 40 ? 14 : 12 }}
    >
      {initials(name || '?')}
    </span>
  );
}

export default function Mail() {
  const [view, setView] = useState<View>('mail');
  const [activeFolder, setActiveFolder] = useState('INBOX');
  const [config, setConfig] = useState<MailConfig | null>(null);
  const [configForm, setConfigForm] = useState<MailConfig>(emptyConfig);
  const [folders, setFolders] = useState<MailFolder[]>([]);
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [selected, setSelected] = useState<MailMessage | null>(null);
  const [pagination, setPagination] = useState<any>(null);
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [compose, setCompose] = useState(emptyCompose);
  const [composeFiles, setComposeFiles] = useState<File[]>([]);
  const [contacts, setContacts] = useState<MailContact[]>([]);
  const [contactSearch, setContactSearch] = useState('');
  const [showHtml, setShowHtml] = useState(true);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sentFolder = useMemo(() => folders.find((folder) => folder.specialUse === '\\Sent')?.path
    || folders.find((folder) => /^sent$/i.test(folder.name))?.path
    || 'Sent', [folders]);

  const displayFolders = useMemo(() => {
    const primary: MailFolder[] = [
      { name: 'Inbox', path: 'INBOX', specialUse: '\\Inbox' },
      { name: 'Sent', path: sentFolder, specialUse: '\\Sent' },
    ];
    const extras = folders.filter((folder) => folder.path !== 'INBOX' && folder.path !== sentFolder);
    return [...primary, ...extras];
  }, [folders, sentFolder]);

  const loadConfig = useCallback(async () => {
    try {
      const { data } = await dataService.getMailConfig();
      setConfig(data);
      if (data) {
        setConfigForm({ ...emptyConfig, ...data });
        if (data.is_configured) {
          try {
            const { data: folderData } = await dataService.getMailFolders();
            setFolders(folderData || []);
          } catch (error) {
            console.error(error);
          }
        }
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to load mail configuration');
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    if (!config?.is_configured) return;
    setLoading(true);
    try {
      const { data, pagination: pageInfo } = await dataService.getMailMessages({
        folder: activeFolder,
        limit: 30,
        offset,
        search: appliedSearch || undefined,
      });
      setMessages(data || []);
      setPagination(pageInfo);
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  }, [config?.is_configured, activeFolder, offset, appliedSearch]);

  const loadContacts = useCallback(async () => {
    if (!config?.is_configured) return;
    try {
      const { data } = await dataService.getMailContacts();
      setContacts(data || []);
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to load contacts');
    }
  }, [config?.is_configured]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (view === 'mail') fetchMessages();
    if (view === 'contacts') loadContacts();
  }, [view, fetchMessages, loadContacts]);

  const selectFolder = (path: string) => {
    setActiveFolder(path);
    setSelected(null);
    setDetailOpen(false);
    setOffset(0);
    setView('mail');
  };

  const openMessage = async (message: MailMessage) => {
    setSelected(message);
    setDetailOpen(true);
    setDetailLoading(true);
    setShowHtml(true);
    try {
      const { data } = await dataService.getMailMessage(message.uid, { folder: message.folder });
      setSelected(data);
      setMessages((prev) => prev.map((item) => (item.uid === message.uid ? { ...item, is_read: true } : item)));
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to open message');
    } finally {
      setDetailLoading(false);
    }
  };

  const toggleRead = async (message: MailMessage) => {
    const isRead = !message.is_read;
    try {
      await dataService.setMailMessageRead(message.uid, isRead, { folder: message.folder });
      setMessages((prev) => prev.map((item) => (item.uid === message.uid ? { ...item, is_read: isRead } : item)));
      if (selected?.uid === message.uid) setSelected({ ...selected, is_read: isRead });
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to update message');
    }
  };

  const downloadAttachment = async (message: MailMessage, index: number, filename: string) => {
    try {
      const blob = await dataService.downloadMailAttachment(message.uid, index, { folder: message.folder });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename || 'attachment';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to download attachment');
    }
  };

  const handleSaveConfig = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy('save');
    try {
      const { data } = await dataService.saveMailConfig(configForm);
      setConfig(data);
      setConfigForm({ ...emptyConfig, ...data });
      toast.success('Zoho Mail configuration saved');
      await loadConfig();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to save configuration');
    } finally {
      setBusy(null);
    }
  };

  const handleTest = async () => {
    setBusy('test');
    try {
      const { data } = await dataService.testMailConnection(configForm);
      if (data?.connected === false) toast.error(data?.message || 'Connection failed');
      else toast.success(data?.message || 'Connected to Zoho Mail');
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Connection test failed');
    } finally {
      setBusy(null);
    }
  };

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    const html = editorRef.current?.innerHTML || compose.html;
    const text = stripHtml(html);
    if (!text) {
      toast.error('Enter a message body');
      return;
    }
    setBusy('send');
    try {
      const attachments = await Promise.all(composeFiles.map(fileToUpload));
      await dataService.sendMailMessage({ ...compose, text, html, attachments });
      toast.success('Email sent successfully');
      setCompose(emptyCompose);
      setComposeFiles([]);
      setComposeOpen(false);
      loadContacts();
      if (activeFolder === sentFolder) fetchMessages();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to send email');
    } finally {
      setBusy(null);
    }
  };

  const applyTemplate = (templateId: string) => {
    const template = templates.find((item) => item.id === templateId);
    if (!template) return;
    setCompose((prev) => ({
      ...prev,
      subject: template.subject ? template.subject.replace('{{subject}}', prev.subject || 'your request') : prev.subject,
      html: template.body,
    }));
    if (editorRef.current) editorRef.current.innerHTML = template.body;
  };

  const execFormat = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    setCompose((prev) => ({ ...prev, html: editorRef.current?.innerHTML || '' }));
  };

  const insertLink = () => {
    const url = window.prompt('Enter link URL');
    if (url) execFormat('createLink', url);
  };

  const insertImage = () => {
    const url = window.prompt('Enter image URL');
    if (url) execFormat('insertImage', url);
  };

  const openCompose = (prefill?: Partial<typeof emptyCompose>) => {
    setCompose({ ...emptyCompose, ...prefill });
    setComposeFiles([]);
    setComposeOpen(true);
    window.setTimeout(() => {
      if (editorRef.current) editorRef.current.innerHTML = prefill?.html || templates[0].body;
    }, 0);
  };

  const openReply = (message: MailMessage) => {
    setDetailOpen(false);
    const quoted = message.body_html
      ? `<blockquote style="border-left:2px solid #cbd5e1;padding-left:12px;margin-top:12px;color:#64748b">${sanitizeHtml(message.body_html)}</blockquote>`
      : `<blockquote style="border-left:2px solid #cbd5e1;padding-left:12px;margin-top:12px;color:#64748b">${escapeHtml(stripHtml(message.body_text || message.body_html)).replace(/\n/g, '<br>')}</blockquote>`;
    openCompose({
      to: message.from_address || '',
      subject: message.subject.startsWith('Re:') ? message.subject : `Re: ${message.subject}`,
      html: `<p><br></p><p>On ${message.date ? formatDateTime(message.date) : ''}, ${escapeHtml(message.from_address || '')} wrote:</p>${quoted}`,
    });
  };

  const openForward = (message: MailMessage) => {
    setDetailOpen(false);
    const quoted = message.body_html ? sanitizeHtml(message.body_html) : escapeHtml(stripHtml(message.body_text || message.body_html)).replace(/\n/g, '<br>');
    openCompose({
      subject: message.subject.startsWith('Fwd:') ? message.subject : `Fwd: ${message.subject}`,
      html: `<p><br></p><p>---------- Forwarded message ----------</p><p>From: ${escapeHtml(message.from_address || '')}<br>Subject: ${escapeHtml(message.subject)}</p>${quoted}`,
    });
  };

  const updateConfig = (key: keyof MailConfig, value: any) => {
    setConfigForm((prev) => ({ ...prev, [key]: value }));
  };

  const unreadCount = messages.filter((message) => !message.is_read).length;
  const activeLabel = displayFolders.find((folder) => folder.path === activeFolder)?.name || 'Inbox';
  const filteredContacts = useMemo(() => {
    const term = contactSearch.trim().toLowerCase();
    if (!term) return contacts;
    return contacts.filter((contact) => `${contact.name} ${contact.address} ${contact.lastSubject}`.toLowerCase().includes(term));
  }, [contacts, contactSearch]);

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm"><MailIcon size={22} /></div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-50">Mail</h1>
            <p className="text-sm text-surface-500 dark:text-surface-400">{config?.username || 'Connect your Zoho Mail account'}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={() => { setView('mail'); fetchMessages(); }} disabled={!config?.is_configured || loading}>
            <RefreshCw size={16} className={cn('mr-2', loading && 'animate-spin')} /> Refresh
          </button>
          <button className="btn-primary" onClick={() => openCompose()} disabled={!config?.is_configured}>
            <PenSquare size={16} className="mr-2" /> Compose
          </button>
        </div>
      </div>

      {config && !config.is_configured && view !== 'settings' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-4 dark:border-amber-900/40 dark:from-amber-900/20 dark:to-surface-800">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"><ShieldCheck size={20} /></span>
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-200">Connect Zoho Mail</p>
              <p className="text-sm text-amber-700 dark:text-amber-300">Add your email and app password to start using the mailbox.</p>
            </div>
          </div>
          <button className="btn-primary" onClick={() => setView('settings')}>Set up Mail</button>
        </div>
      )}

      {config?.last_error && view !== 'settings' && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300">
          <AlertTriangle size={18} /> {config.last_error}
        </div>
      )}

      <div className="mb-4 flex w-full overflow-x-auto whitespace-nowrap rounded-lg bg-surface-100 p-1 dark:bg-surface-800">
        {([
          { key: 'mail' as View, label: 'Mailbox', icon: MailIcon },
          { key: 'contacts' as View, label: 'Contacts', icon: Users },
          { key: 'settings' as View, label: 'Account settings', icon: Settings2 },
        ]).map((item) => (
          <button
            key={item.key}
            onClick={() => setView(item.key)}
            className={cn(
              'flex min-h-11 shrink-0 items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-all',
              view === item.key ? 'bg-white text-primary-700 shadow-sm dark:bg-surface-700 dark:text-primary-300' : 'text-surface-500 hover:text-surface-800 dark:hover:text-surface-200'
            )}
          >
            <item.icon size={16} /> {item.label}
          </button>
        ))}
      </div>

      {view === 'settings' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card lg:col-span-2">
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300"><Building2 size={22} /></span>
              <div>
                <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-50">Zoho Mail account</h2>
                <p className="text-sm text-surface-500">Credentials are stored securely on the server and masked after saving.</p>
              </div>
            </div>
            <form onSubmit={handleSaveConfig} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Zoho email address</label>
                  <input className="input" type="email" required value={configForm.username || ''} onChange={(e) => updateConfig('username', e.target.value)} placeholder="you@yourcompany.com" />
                </div>
                <div>
                  <label className="label">App password</label>
                  <input className="input" type="password" required value={configForm.password || ''} onChange={(e) => updateConfig('password', e.target.value)} placeholder={config?.is_configured ? 'Saved password (masked)' : 'Zoho app password'} />
                </div>
                <div>
                  <label className="label">From name</label>
                  <input className="input" value={configForm.from_name || ''} onChange={(e) => updateConfig('from_name', e.target.value)} placeholder="K-CONNECT ERP" />
                </div>
                <div>
                  <label className="label">From address</label>
                  <input className="input" type="email" value={configForm.from_address || ''} onChange={(e) => updateConfig('from_address', e.target.value)} placeholder="Same as email address" />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-surface-200 bg-surface-50/50 p-4 dark:border-surface-700 dark:bg-surface-900/30">
                  <div className="mb-3 flex items-center justify-between"><span className="font-semibold">Incoming (IMAP)</span><Inbox size={17} className="text-surface-400" /></div>
                  <div className="space-y-3">
                    <div><label className="label">Host</label><input className="input" value={configForm.imap_host || ''} onChange={(e) => updateConfig('imap_host', e.target.value)} /></div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div><label className="label">Port</label><input className="input" type="number" value={configForm.imap_port ?? 993} onChange={(e) => updateConfig('imap_port', Number(e.target.value))} /></div>
                      <label className="flex items-end gap-2 pb-2.5 text-sm"><input type="checkbox" checked={configForm.imap_secure !== false} onChange={(e) => updateConfig('imap_secure', e.target.checked)} /> SSL/TLS</label>
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-surface-200 bg-surface-50/50 p-4 dark:border-surface-700 dark:bg-surface-900/30">
                  <div className="mb-3 flex items-center justify-between"><span className="font-semibold">Outgoing (SMTP)</span><Send size={17} className="text-surface-400" /></div>
                  <div className="space-y-3">
                    <div><label className="label">Host</label><input className="input" value={configForm.smtp_host || ''} onChange={(e) => updateConfig('smtp_host', e.target.value)} /></div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div><label className="label">Port</label><input className="input" type="number" value={configForm.smtp_port ?? 587} onChange={(e) => updateConfig('smtp_port', Number(e.target.value))} /></div>
                      <label className="flex items-end gap-2 pb-2.5 text-sm"><input type="checkbox" checked={configForm.smtp_secure === true} onChange={(e) => updateConfig('smtp_secure', e.target.checked)} /> SSL/TLS</label>
                    </div>
                    <p className="text-xs text-surface-400">Port 587 uses STARTTLS (keep SSL/TLS off). Port 465 uses SSL/TLS.</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button type="submit" className="btn-primary" disabled={busy === 'save'}>
                  {busy === 'save' ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Check size={16} className="mr-2" />} Save configuration
                </button>
                <button type="button" className="btn-secondary" onClick={handleTest} disabled={busy === 'test' || !configForm.username || !configForm.password}>
                  <PlugZap size={16} className="mr-2" /> {busy === 'test' ? 'Testing...' : 'Test connection'}
                </button>
              </div>
            </form>
          </div>

          <div className="space-y-4">
            <div className="card">
              <h2 className="mb-4 text-lg font-semibold text-surface-900 dark:text-surface-50">Setup in Zoho Mail</h2>
              <ol className="space-y-4 text-sm text-surface-600 dark:text-surface-300">
                <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">1</span><span><strong className="text-surface-800 dark:text-surface-100">Enable IMAP</strong><br />Settings → Mail Accounts → IMAP/POP Access → Enable (your admin may need to approve).</span></li>
                <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">2</span><span><strong className="text-surface-800 dark:text-surface-100">Create an app password</strong><br />Accounts → Security → App Passwords → Generate for Mail and copy it.</span></li>
                <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">3</span><span><strong className="text-surface-800 dark:text-surface-100">Connect here</strong><br />Enter your full email and app password, save, then test.</span></li>
              </ol>
              <div className="mt-5 rounded-lg bg-surface-50 p-3 text-xs leading-5 text-surface-500 dark:bg-surface-900/50 dark:text-surface-400">
                Default servers: imap.zoho.com:993 (SSL) and smtp.zoho.com:587 (STARTTLS). For Zoho EU use *.zoho.eu; for Zoho India use *.zoho.in.
              </div>
            </div>
            {config?.last_connected_at && (
              <div className="card flex items-center gap-3 border-accent-200 bg-accent-50/60 dark:border-accent-900/40 dark:bg-accent-900/10">
                <CheckCircle2 size={20} className="text-accent-600 dark:text-accent-400" />
                <div><p className="text-sm font-semibold text-accent-800 dark:text-accent-300">Connection healthy</p><p className="text-xs text-accent-700 dark:text-accent-400">Last connected {formatDateTime(config.last_connected_at)}</p></div>
              </div>
            )}
          </div>
        </div>
      ) : view === 'contacts' ? (
        <div className="card p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300"><Users size={22} /></span>
              <div>
                <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-50">People you contacted</h2>
                <p className="text-sm text-surface-500">Addresses collected from your mailbox. Click to send an email.</p>
              </div>
            </div>
            <button className="btn-secondary" onClick={loadContacts}><RefreshCw size={16} className="mr-2" /> Refresh</button>
          </div>
          <div className="relative mb-5 max-w-md">
            <Search size={16} className="absolute left-3 top-3 text-surface-400" />
            <input className="input pl-10" placeholder="Search name, email or subject" value={contactSearch} onChange={(event) => setContactSearch(event.target.value)} />
          </div>
          {filteredContacts.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-16 text-center text-surface-400"><Users size={34} /><p className="text-sm">No contacts found yet</p><p className="text-xs">Open some emails or send a message, then refresh.</p></div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredContacts.map((contact) => (
                <div key={contact.address} className="group rounded-xl border border-surface-200 bg-white p-4 transition-shadow hover:shadow-md dark:border-surface-700 dark:bg-surface-800">
                  <div className="flex items-start gap-3">
                    <Avatar name={contact.name || contact.address} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-surface-900 dark:text-surface-50">{contact.name || contact.address.split('@')[0]}</p>
                      <p className="truncate text-xs text-surface-500">{contact.address}</p>
                    </div>
                    <span className="rounded-full bg-primary-50 px-2 py-1 text-[11px] font-semibold text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">{contact.count}</span>
                  </div>
                  <p className="mt-3 truncate text-xs text-surface-400">{contact.lastSubject}</p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-surface-400">{contact.lastDate ? relativeDate(contact.lastDate) : ''}</span>
                    <button className="btn-secondary px-3 py-1.5 text-xs" onClick={() => openCompose({ to: contact.address })}><Send size={13} className="mr-1" /> Email</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="flex min-h-[680px] flex-col lg:flex-row">
            <aside className="flex w-full flex-col border-b border-surface-200 bg-surface-50/60 p-3 dark:border-surface-700 dark:bg-surface-900/30 lg:w-56 lg:border-b-0 lg:border-r">
              <button className="btn-primary mb-4 w-full justify-center" onClick={() => openCompose()}><PenSquare size={16} className="mr-2" /> New message</button>
              <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-surface-400">Folders</p>
              <nav className="space-y-1">
                {displayFolders.map((folder) => {
                  const Icon = folderIcon(folder);
                  const active = folder.path === activeFolder;
                  return (
                    <button
                      key={folder.path}
                      onClick={() => selectFolder(folder.path)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300' : 'text-surface-600 hover:bg-surface-100 dark:text-surface-400 dark:hover:bg-surface-800'
                      )}
                    >
                      <Icon size={17} />
                      <span className="flex-1 truncate text-left">{folderLabel(folder)}</span>
                      {folder.path === 'INBOX' && unreadCount > 0 && <span className="rounded-full bg-primary-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{unreadCount}</span>}
                    </button>
                  );
                })}
              </nav>
              <button
                onClick={() => setView('contacts')}
                className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-surface-600 transition-colors hover:bg-surface-100 dark:text-surface-400 dark:hover:bg-surface-800"
              >
                <Users size={17} />
                <span className="flex-1 text-left">Contacts</span>
                <span className="text-[11px] text-surface-400">{contacts.length}</span>
              </button>
              <div className="mt-auto rounded-lg border border-surface-200 bg-white p-3 text-xs text-surface-500 dark:border-surface-700 dark:bg-surface-800">
                <p className="font-semibold text-surface-700 dark:text-surface-200">{pagination?.folderTotal ?? messages.length} messages</p>
                <p className="mt-0.5">Synced from Zoho Mail</p>
              </div>
            </aside>

            <section className="flex w-full flex-1 flex-col border-b border-surface-200 dark:border-surface-700 lg:border-b-0">
              <div className="flex gap-2 border-b border-surface-200 p-3 dark:border-surface-700">
                <div className="relative w-full sm:flex-1">
                  <Search size={15} className="absolute left-3 top-2.5 text-surface-400" />
                  <input
                    className="input py-2 pl-9"
                    placeholder={`Search ${activeLabel.toLowerCase()}`}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { setOffset(0); setAppliedSearch(search.trim()); } }}
                  />
                </div>
                <button className="btn-secondary px-3" onClick={() => { setOffset(0); setAppliedSearch(search.trim()); }}>Go</button>
              </div>
              <div className="flex items-center justify-between px-4 py-2 text-xs text-surface-500">
                <span>{activeLabel}{appliedSearch ? ` · “${appliedSearch}”` : ''}</span>
                {appliedSearch && <button className="text-primary-600 hover:underline" onClick={() => { setSearch(''); setAppliedSearch(''); }}>Clear</button>}
              </div>
              <div className="flex-1 divide-y divide-surface-100 overflow-y-auto dark:divide-surface-700">
                {loading && <p className="p-6 text-center text-sm text-surface-500">Loading messages...</p>}
                {!loading && messages.length === 0 && (
                  <div className="flex flex-col items-center gap-2 p-10 text-center text-surface-400"><Inbox size={32} /><p className="text-sm">No messages here</p></div>
                )}
                {messages.map((message) => {
                  const sender = message.from_name || message.from_address || 'Unknown sender';
                  return (
                    <button
                      key={`${message.folder}-${message.uid}`}
                      onClick={() => openMessage(message)}
                      className={cn(
                        'flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-50 dark:hover:bg-surface-800/60',
                        selected?.uid === message.uid && 'bg-primary-50/70 dark:bg-primary-900/20'
                      )}
                    >
                      <Avatar name={sender} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className={cn('truncate text-sm', message.is_read ? 'text-surface-600 dark:text-surface-300' : 'font-bold text-surface-900 dark:text-surface-50')}>{sender}</span>
                          <span className="shrink-0 text-[11px] text-surface-400">{relativeDate(message.date)}</span>
                        </span>
                        <span className={cn('mt-0.5 block truncate text-sm', message.is_read ? 'text-surface-500' : 'font-medium text-surface-800 dark:text-surface-200')}>{message.subject}</span>
                        <span className="mt-0.5 block truncate text-xs text-surface-400">{message.snippet || stripHtml(message.body_text || message.body_html)}</span>
                        <span className="mt-1.5 flex items-center gap-2">
                          {!message.is_read && <span className="h-2 w-2 rounded-full bg-primary-600" />}
                          {message.has_attachments && <span className="flex items-center gap-1 text-[11px] text-surface-400"><Paperclip size={11} /> Attachment</span>}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {pagination && pagination.total > 30 && (
                <div className="flex items-center justify-between border-t border-surface-200 px-3 py-2 text-xs text-surface-500 dark:border-surface-700">
                  <button className="icon-btn" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 30))}><ChevronLeft size={16} /></button>
                  <span>{offset + 1}–{Math.min(offset + 30, pagination.total)} of {pagination.total}</span>
                  <button className="icon-btn" disabled={offset + 30 >= pagination.total} onClick={() => setOffset(offset + 30)}><ChevronRight size={16} /></button>
                </div>
              )}
            </section>

          </div>
        </div>
      )}

      {detailOpen && selected && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-surface-900/60 p-3 backdrop-blur-sm sm:p-6" onClick={() => setDetailOpen(false)}>
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-surface-800" onClick={(event) => event.stopPropagation()}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-200 px-5 py-3 dark:border-surface-700">
              <div className="flex min-w-0 items-center gap-2">
                <MailIcon size={17} className="shrink-0 text-primary-600" />
                <h2 className="truncate font-semibold text-surface-900 dark:text-surface-50">Message</h2>
              </div>
              <div className="flex items-center gap-1">
                <button className="icon-btn" title="Reply" onClick={() => openReply(selected)}><Reply size={17} /></button>
                <button className="icon-btn" title="Forward" onClick={() => openForward(selected)}><Forward size={17} /></button>
                <button className="icon-btn" title={selected.is_read ? 'Mark unread' : 'Mark read'} onClick={() => toggleRead(selected)}><Eye size={17} /></button>
                <button className="flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 text-xs text-surface-500 hover:bg-surface-100 dark:hover:bg-surface-700" onClick={() => setShowHtml(!showHtml)}>
                  {showHtml ? <Code size={14} /> : <FileText size={14} />} {showHtml ? 'Plain text' : 'HTML'}
                </button>
                <button className="icon-btn" title="Close" onClick={() => setDetailOpen(false)}><X size={18} /></button>
              </div>
            </div>
            {detailLoading ? (
              <div className="flex min-h-[320px] items-center justify-center text-sm text-surface-500"><Loader2 size={20} className="mr-2 animate-spin" /> Opening message...</div>
            ) : (
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <h3 className="text-xl font-semibold text-surface-900 dark:text-surface-50">{selected.subject}</h3>
                <div className="mt-4 flex items-start gap-3">
                  <Avatar name={selected.from_name || selected.from_address || '?'} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-surface-900 dark:text-surface-50">{selected.from_name || selected.from_address}</p>
                    <p className="text-xs text-surface-500">{selected.from_address}</p>
                    <p className="mt-1 text-xs text-surface-400">to {(selected.to_addresses || []).map((address) => address.address).join(', ') || config?.username || 'me'}</p>
                  </div>
                  <span className="shrink-0 text-xs text-surface-400">{selected.date ? formatDateTime(selected.date) : ''}</span>
                </div>
                {selected.attachments && selected.attachments.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {(selected.attachments || []).filter((attachment) => !attachment.inline).map((attachment, index) => (
                      <button key={attachment.index ?? index} type="button" title="Download attachment" onClick={() => downloadAttachment(selected, attachment.index ?? index, attachment.filename)} className="flex items-center gap-2 rounded-lg border border-surface-200 bg-surface-50 px-3 py-2 text-xs text-surface-600 transition-colors hover:border-primary-300 hover:text-primary-700 dark:border-surface-700 dark:bg-surface-900/40 dark:text-surface-300">
                        <Paperclip size={13} /> <strong className="max-w-[180px] truncate">{attachment.filename}</strong>
                        <span className="text-surface-400">{formatBytes(attachment.size)}</span>
                        <Download size={13} className="text-primary-500" />
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-6 rounded-xl border border-surface-200 bg-white p-5 dark:border-surface-700 dark:bg-surface-900/20">
                  {showHtml && selected.body_html ? (
                    <div className="mail-body" dangerouslySetInnerHTML={{ __html: sanitizeHtml(selected.body_html) }} />
                  ) : (
                    <pre className="mail-body whitespace-pre-wrap font-sans">{selected.body_text || stripHtml(selected.body_html) || '(no content)'}</pre>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {composeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-900/60 p-4 backdrop-blur-sm" onClick={() => setComposeOpen(false)}>
          <form onSubmit={handleSend} className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-surface-800" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-surface-200 px-5 py-3 dark:border-surface-700">
              <div className="flex items-center gap-2"><PenSquare size={17} className="text-primary-600" /><h2 className="font-semibold text-surface-900 dark:text-surface-50">New message</h2></div>
              <button type="button" className="icon-btn" onClick={() => setComposeOpen(false)}><X size={18} /></button>
            </div>
            <div className="grid gap-3 border-b border-surface-200 px-5 py-4 dark:border-surface-700">
              <div className="flex items-center gap-3"><span className="w-12 text-xs font-semibold uppercase text-surface-400">To</span><input className="input flex-1 border-0 px-0 py-1 focus:ring-0" required value={compose.to} onChange={(e) => setCompose({ ...compose, to: e.target.value })} placeholder="recipient@example.com" /></div>
              <div className="flex items-center gap-3"><span className="w-12 text-xs font-semibold uppercase text-surface-400">Cc</span><input className="input flex-1 border-0 px-0 py-1 focus:ring-0" value={compose.cc} onChange={(e) => setCompose({ ...compose, cc: e.target.value })} placeholder="Optional" /></div>
              <div className="flex items-center gap-3"><span className="w-12 text-xs font-semibold uppercase text-surface-400">Subject</span><input className="input flex-1 border-0 px-0 py-1 font-medium focus:ring-0" required value={compose.subject} onChange={(e) => setCompose({ ...compose, subject: e.target.value })} /></div>
              <div className="flex items-center gap-3">
                <span className="w-12 text-xs font-semibold uppercase text-surface-400">Template</span>
                <select className="input flex-1 py-1.5" defaultValue="blank" onChange={(e) => applyTemplate(e.target.value)}>
                  {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                </select>
              </div>
            </div>
              <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-surface-200 px-4 py-2 dark:border-surface-700">
              <button type="button" className="icon-btn" title="Bold" onMouseDown={(e) => e.preventDefault()} onClick={() => execFormat('bold')}><Bold size={15} /></button>
              <button type="button" className="icon-btn" title="Italic" onMouseDown={(e) => e.preventDefault()} onClick={() => execFormat('italic')}><Italic size={15} /></button>
              <button type="button" className="icon-btn" title="Underline" onMouseDown={(e) => e.preventDefault()} onClick={() => execFormat('underline')}><Underline size={15} /></button>
              <button type="button" className="icon-btn" title="Bulleted list" onMouseDown={(e) => e.preventDefault()} onClick={() => execFormat('insertUnorderedList')}><List size={15} /></button>
              <span className="mx-1 h-5 w-px bg-surface-200 dark:bg-surface-700" />
              <button type="button" className="icon-btn" title="Insert link" onMouseDown={(e) => e.preventDefault()} onClick={insertLink}><Link2 size={15} /></button>
              <button type="button" className="icon-btn" title="Insert image" onMouseDown={(e) => e.preventDefault()} onClick={insertImage}><Image size={15} /></button>
              <button type="button" className="icon-btn" title="Attach files" onClick={() => fileInputRef.current?.click()}><Paperclip size={15} /></button>
              <button type="button" className="icon-btn" title="Signature" onMouseDown={(e) => e.preventDefault()} onClick={() => execFormat('insertText', `\n\n--\n${signature}`)}><Smile size={15} /></button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(event) => {
                  const files = Array.from(event.target.files || []).slice(0, 10);
                  setComposeFiles((prev) => [...prev, ...files].slice(0, 10));
                  event.target.value = '';
                }}
              />
              <span className="ml-auto text-[11px] text-surface-400">Tip: use {'{{name}}'} and {'{{subject}}'} in templates</span>
            </div>
            {composeFiles.length > 0 && (
              <div className="flex flex-wrap gap-2 border-b border-surface-200 bg-surface-50/70 px-5 py-2 dark:border-surface-700 dark:bg-surface-900/30">
                {composeFiles.map((file, index) => (
                  <span key={`${file.name}-${index}`} className="flex items-center gap-2 rounded-md bg-white px-2 py-1 text-xs text-surface-600 shadow-sm dark:bg-surface-700 dark:text-surface-200">
                    <Paperclip size={12} />
                    <span className="max-w-[160px] truncate">{file.name}</span>
                    <span className="text-surface-400">{formatBytes(file.size)}</span>
                    <button type="button" className="text-surface-400 hover:text-red-500" onClick={() => setComposeFiles((prev) => prev.filter((_, fileIndex) => fileIndex !== index))}><X size={13} /></button>
                  </span>
                ))}
              </div>
            )}
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              className="mail-body min-h-[280px] flex-1 overflow-y-auto px-6 py-4 outline-none"
              onInput={(e) => setCompose((prev) => ({ ...prev, html: e.currentTarget.innerHTML }))}
            />
            <div className="flex items-center justify-between gap-3 border-t border-surface-200 px-5 py-3 dark:border-surface-700">
              <p className="hidden text-xs text-surface-400 sm:block">From {config?.from_address || config?.username}</p>
              <div className="ml-auto flex gap-3">
                <button type="button" className="btn-secondary" onClick={() => setComposeOpen(false)}>Discard</button>
                <button type="submit" className="btn-primary" disabled={busy === 'send'}>
                  {busy === 'send' ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Send size={16} className="mr-2" />} Send
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
