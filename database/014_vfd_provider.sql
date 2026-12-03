-- ============================================
-- VFD PROVIDER SUPPORT (Direct TRA or DIRM VFD)
-- ============================================

ALTER TABLE vfd_configurations ADD COLUMN IF NOT EXISTS provider VARCHAR(20) DEFAULT 'tra';
ALTER TABLE vfd_configurations ADD COLUMN IF NOT EXISTS provider_base_url VARCHAR(255) DEFAULT 'https://api.dirmvfd.co.tz';
ALTER TABLE vfd_configurations ADD COLUMN IF NOT EXISTS provider_api_key TEXT;

UPDATE vfd_configurations SET provider = 'tra' WHERE provider IS NULL;
