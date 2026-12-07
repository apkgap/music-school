-- ============================================================================
-- Migration: 006_student_profiles.sql
-- Description: Add username to users and create student_profiles with tier (D..SSS)
-- ============================================================================

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS username VARCHAR(50) UNIQUE;

CREATE INDEX IF NOT EXISTS idx_users_username ON users (username);

CREATE TABLE IF NOT EXISTS student_profiles (
    user_id            UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    nickname           VARCHAR(60),
    birth_date         DATE,
    gender             VARCHAR(20) NOT NULL DEFAULT 'unspecified'
                       CHECK (gender IN ('male', 'female', 'other', 'unspecified')),
    school_name        VARCHAR(150),
    grade_level        VARCHAR(60),
    line_id            VARCHAR(80),
    address            TEXT,
    subdistrict        VARCHAR(100),
    district           VARCHAR(100),
    province           VARCHAR(100),
    postal_code        VARCHAR(10),
    parent_name        VARCHAR(150),
    parent_phone       VARCHAR(30),
    parent_relation    VARCHAR(50),
    musical_background TEXT,
    medical_notes      TEXT,
    notes              TEXT,
    tier               VARCHAR(5) NOT NULL DEFAULT 'B'
                       CHECK (tier IN ('D', 'C', 'B', 'A', 'S', 'SS', 'SSS')),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_student_profiles_updated_at ON student_profiles;
CREATE TRIGGER trg_student_profiles_updated_at
    BEFORE UPDATE ON student_profiles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
