-- ============================================================================
-- Migration: 015_member_registration.sql
-- Description: Full company-member registration — personal identity, address
--              and emergency-contact fields on the payroll profile so a new
--              staff/teacher can be enrolled with complete data in one form.
-- ============================================================================

ALTER TABLE employee_profiles
    ADD COLUMN IF NOT EXISTS national_id VARCHAR(13),
    ADD COLUMN IF NOT EXISTS birth_date DATE,
    ADD COLUMN IF NOT EXISTS gender VARCHAR(10) CHECK (gender IN ('male', 'female', 'other') OR gender IS NULL),
    ADD COLUMN IF NOT EXISTS address TEXT,
    ADD COLUMN IF NOT EXISTS subdistrict VARCHAR(100),
    ADD COLUMN IF NOT EXISTS district VARCHAR(100),
    ADD COLUMN IF NOT EXISTS province VARCHAR(100),
    ADD COLUMN IF NOT EXISTS postal_code VARCHAR(5),
    ADD COLUMN IF NOT EXISTS emergency_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS emergency_phone VARCHAR(20),
    ADD COLUMN IF NOT EXISTS emergency_relationship VARCHAR(50);

CREATE INDEX IF NOT EXISTS idx_employee_profiles_national_id
    ON employee_profiles (national_id);
