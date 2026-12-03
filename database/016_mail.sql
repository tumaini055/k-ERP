CREATE TABLE IF NOT EXISTS mail_configurations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE UNIQUE,
  provider VARCHAR(20) DEFAULT 'zoho',
  username TEXT,
  password TEXT,
  from_name VARCHAR(255),
  from_address TEXT,
  imap_host VARCHAR(255) DEFAULT 'imap.zoho.com',
  imap_port INTEGER DEFAULT 993,
  imap_secure BOOLEAN DEFAULT true,
  smtp_host VARCHAR(255) DEFAULT 'smtp.zoho.com',
  smtp_port INTEGER DEFAULT 587,
  smtp_secure BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  last_error TEXT,
  last_connected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mail_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  folder VARCHAR(100) NOT NULL DEFAULT 'INBOX',
  uid BIGINT NOT NULL,
  message_id TEXT,
  subject TEXT,
  from_name VARCHAR(255),
  from_address TEXT,
  to_addresses JSONB DEFAULT '[]'::jsonb,
  cc_addresses JSONB DEFAULT '[]'::jsonb,
  date TIMESTAMPTZ,
  snippet TEXT,
  body_text TEXT,
  body_html TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  flags JSONB DEFAULT '[]'::jsonb,
  is_read BOOLEAN DEFAULT false,
  has_attachments BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, folder, uid)
);

CREATE INDEX IF NOT EXISTS idx_mail_config_company ON mail_configurations(company_id);
CREATE INDEX IF NOT EXISTS idx_mail_messages_list ON mail_messages(company_id, folder, date DESC);
CREATE INDEX IF NOT EXISTS idx_mail_messages_uid ON mail_messages(company_id, folder, uid);
