-- ============================================================================
-- Migration: 014_payroll_plus.sql
-- Description: Payroll completeness — per-employee tax allowances (แบบ ล.ย.01
--              style) feeding ภ.ง.ด.1 withholding, plus effective-dated
--              salary change history for promotions/adjustments.
-- ============================================================================

ALTER TABLE employee_profiles
    ADD COLUMN IF NOT EXISTS dep_spouse      SMALLINT NOT NULL DEFAULT 0 CHECK (dep_spouse BETWEEN 0 AND 1),
    ADD COLUMN IF NOT EXISTS dep_children    SMALLINT NOT NULL DEFAULT 0 CHECK (dep_children BETWEEN 0 AND 10),
    ADD COLUMN IF NOT EXISTS dep_parents     SMALLINT NOT NULL DEFAULT 0 CHECK (dep_parents BETWEEN 0 AND 10),
    ADD COLUMN IF NOT EXISTS allow_housing   NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (allow_housing >= 0),
    ADD COLUMN IF NOT EXISTS allow_insurance NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (allow_insurance >= 0),
    ADD COLUMN IF NOT EXISTS allow_education NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (allow_education >= 0),
    ADD COLUMN IF NOT EXISTS allow_other     NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (allow_other >= 0);

CREATE TABLE IF NOT EXISTS employee_salary_history (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    base_salary   NUMERIC(12, 2) NOT NULL CHECK (base_salary >= 0),
    effective_from DATE NOT NULL,
    reason        TEXT,
    changed_by    UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_salary_history_user
    ON employee_salary_history (user_id, effective_from DESC);

-- Backfill: current salary becomes the effective history baseline.
INSERT INTO employee_salary_history (user_id, base_salary, effective_from, reason)
SELECT ep.user_id, ep.base_salary, ep.hire_date, 'ข้อมูลเริ่มต้น'
FROM employee_profiles ep
ON CONFLICT DO NOTHING;
