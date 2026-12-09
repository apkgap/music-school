-- ============================================================================
-- Migration: 013_payroll.sql
-- Description: Payroll for school staff — customisable job positions,
--              employee salary profiles, monthly payroll runs and payslips
--              with Thai statutory amounts (social security ม.33, provident
--              fund, ภ.ง.ด.1 withholding, employer-side costs).
-- ============================================================================

-- 1) Add 'staff' to the fixed system roles (job titles live in `positions`,
--    so the security roles stay a small closed set).
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
    CHECK (role IN ('admin', 'teacher', 'student', 'staff'));

-- 2) POSITIONS (ตำแหน่งงาน) — admins can create their own.
CREATE TABLE IF NOT EXISTS positions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_positions_is_active ON positions (is_active);

CREATE TRIGGER trg_positions_updated_at
    BEFORE UPDATE ON positions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 3) EMPLOYEE PROFILES (ข้อมูลการจ้าง) — one per hired user.
CREATE TABLE IF NOT EXISTS employee_profiles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    position_id     UUID REFERENCES positions (id) ON DELETE SET NULL,
    hire_date       DATE NOT NULL DEFAULT CURRENT_DATE,
    base_salary     NUMERIC(12, 2) NOT NULL CHECK (base_salary >= 0),
    employment_type VARCHAR(20) NOT NULL DEFAULT 'full_time'
                        CHECK (employment_type IN ('full_time', 'part_time', 'contract')),
    pvd_rate        NUMERIC(5, 2) NOT NULL DEFAULT 0
                        CHECK (pvd_rate = 0 OR (pvd_rate >= 2 AND pvd_rate <= 15)),
    insured         BOOLEAN NOT NULL DEFAULT TRUE,
    bank_name       VARCHAR(100),
    bank_account    VARCHAR(50),
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_employee_profiles_position ON employee_profiles (position_id);

CREATE TRIGGER trg_employee_profiles_updated_at
    BEFORE UPDATE ON employee_profiles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 4) PAYROLL RUNS (รอบจ่ายเงินเดือน, one per calendar month).
CREATE TABLE IF NOT EXISTS payroll_runs (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    period_year  INTEGER NOT NULL CHECK (period_year BETWEEN 2000 AND 2100),
    period_month INTEGER NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    pay_date     DATE NOT NULL,
    status       VARCHAR(20) NOT NULL DEFAULT 'draft'
                     CHECK (status IN ('draft', 'approved', 'paid', 'voided')),
    note         TEXT,
    created_by   UUID REFERENCES users (id) ON DELETE SET NULL,
    approved_at  TIMESTAMPTZ,
    paid_at      TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (period_year, period_month)
);

CREATE TRIGGER trg_payroll_runs_updated_at
    BEFORE UPDATE ON payroll_runs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 5) PAYSLIPS (สลิป payroll รายคน) — snapshot of everything used to derive
--    the amounts, so later profile edits never rewrite a closed period.
CREATE TABLE IF NOT EXISTS payslips (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id           UUID NOT NULL REFERENCES payroll_runs (id) ON DELETE CASCADE,
    employee_id      UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    base_salary      NUMERIC(12, 2) NOT NULL CHECK (base_salary >= 0),
    overtime         NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (overtime >= 0),
    shift_allowance  NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (shift_allowance >= 0),
    commission       NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (commission >= 0),
    bonus            NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (bonus >= 0),
    per_diem         NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (per_diem >= 0),
    other_earnings   NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (other_earnings >= 0),
    total_earnings   NUMERIC(12, 2) NOT NULL,
    ss_employee      NUMERIC(12, 2) NOT NULL DEFAULT 0,
    pvd_employee     NUMERIC(12, 2) NOT NULL DEFAULT 0,
    tax_amount       NUMERIC(12, 2) NOT NULL DEFAULT 0,
    other_deductions NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (other_deductions >= 0),
    total_deductions NUMERIC(12, 2) NOT NULL,
    net_pay          NUMERIC(12, 2) NOT NULL,
    ss_employer      NUMERIC(12, 2) NOT NULL DEFAULT 0,
    pvd_employer     NUMERIC(12, 2) NOT NULL DEFAULT 0,
    ytd_earnings     NUMERIC(14, 2) NOT NULL DEFAULT 0,
    ytd_tax          NUMERIC(14, 2) NOT NULL DEFAULT 0,
    period_index     INTEGER NOT NULL DEFAULT 1 CHECK (period_index BETWEEN 1 AND 12),
    note             TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (run_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_payslips_run ON payslips (run_id);
CREATE INDEX IF NOT EXISTS idx_payslips_employee ON payslips (employee_id);

CREATE TRIGGER trg_payslips_updated_at
    BEFORE UPDATE ON payslips
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 6) Starter positions (idempotent; admins rename/add freely in the UI).
INSERT INTO positions (name, description) VALUES
    ('เจ้าหน้าที่ธุรการ', 'หน้าร้าน รับสมัคร ดูแลตารางเรียน'),
    ('นักบัญชี / การเงิน', 'บัญชี ภาษี เงินเดือน'),
    ('ฝ่ายขายและการตลาด', 'ขายคอร์ส โปรโมชัน โซเชียล'),
    ('พี่เลี้ยงเด็ก', 'ดูแลผู้ปกครองและนักเรียนอายุเล็ก'),
    ('แม่บ้าน', 'ทำความสะอาดห้องเรียนและพื้นที่ส่วนกลาง'),
    ('รักษาความปลอดภัย', 'เวรกลางคืน/เปิด-ปิดอาคาร'),
    ('ผู้จัดการสาขา', 'ดูแลภาพรวมสาขา')
ON CONFLICT (name) DO NOTHING;
