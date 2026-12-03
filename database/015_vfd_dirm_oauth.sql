-- ============================================
-- DIRM VFD OAuth2 client credentials + receipt path
-- ============================================

ALTER TABLE vfd_configurations ADD COLUMN IF NOT EXISTS provider_client_id VARCHAR(255);
ALTER TABLE vfd_configurations ADD COLUMN IF NOT EXISTS provider_client_secret TEXT;
ALTER TABLE vfd_configurations ADD COLUMN IF NOT EXISTS provider_receipt_path VARCHAR(255) DEFAULT '/api/receipt';
