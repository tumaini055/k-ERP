ALTER TABLE payroll ADD COLUMN IF NOT EXISTS payslip_number VARCHAR(50);
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS gross_salary DECIMAL(15,2);
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS working_days INTEGER DEFAULT 0;
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS present_days DECIMAL(6,2) DEFAULT 0;
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS absent_days DECIMAL(6,2) DEFAULT 0;
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS leave_days DECIMAL(6,2) DEFAULT 0;
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id);
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id);
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS paid_by UUID REFERENCES users(id);
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;
ALTER TABLE payroll ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

UPDATE payroll
SET payslip_number = 'PAY-' || lpad(period_year::text, 4, '0') || lpad(period_month::text, 2, '0') || '-' || upper(replace(user_id::text, '-', ''))
WHERE payslip_number IS NULL AND user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payroll_payslip_number ON payroll(company_id, payslip_number) WHERE payslip_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payroll_period ON payroll(company_id, period_year, period_month);
CREATE INDEX IF NOT EXISTS idx_payroll_status ON payroll(status);

DO $$
BEGIN
  ALTER TABLE payroll ADD CONSTRAINT payroll_status_check CHECK (status IN ('pending', 'approved', 'paid', 'cancelled'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
