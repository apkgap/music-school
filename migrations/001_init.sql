-- ============================================================================
-- Migration: 001_init.sql
-- Description: Initial schema for Music School Management System
-- ============================================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Reusable trigger function to auto-update updated_at columns
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. USERS (admin, teacher, student)
-- ============================================================================
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    full_name       VARCHAR(150) NOT NULL,
    phone           VARCHAR(30),
    role            VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
    specialty       VARCHAR(100), -- e.g., Piano, Guitar, Vocal (primarily for teachers)
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role ON users (role);
CREATE INDEX idx_users_is_active ON users (is_active);

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 2. COURSES
-- ============================================================================
CREATE TABLE courses (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title               VARCHAR(150) NOT NULL,
    description         TEXT,
    instrument          VARCHAR(100) NOT NULL,
    level               VARCHAR(50) NOT NULL DEFAULT 'beginner'
                            CHECK (level IN ('beginner', 'intermediate', 'advanced', 'all')),
    duration_minutes    INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes > 0),
    default_sessions    INTEGER NOT NULL DEFAULT 10 CHECK (default_sessions > 0),
    price               NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (price >= 0),
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_courses_instrument ON courses (instrument);
CREATE INDEX idx_courses_is_active ON courses (is_active);

CREATE TRIGGER trg_courses_updated_at
    BEFORE UPDATE ON courses
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 3. STUDENT PACKAGES (Tracks remaining sessions per student & course)
-- ============================================================================
CREATE TABLE student_packages (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id          UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    course_id           UUID NOT NULL REFERENCES courses (id) ON DELETE RESTRICT,
    total_sessions      INTEGER NOT NULL CHECK (total_sessions > 0),
    remaining_sessions  INTEGER NOT NULL CHECK (remaining_sessions >= 0),
    purchased_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at          TIMESTAMPTZ,
    status              VARCHAR(20) NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'completed', 'expired', 'cancelled')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_remaining_lte_total CHECK (remaining_sessions <= total_sessions)
);

CREATE INDEX idx_student_packages_student_id ON student_packages (student_id);
CREATE INDEX idx_student_packages_course_id ON student_packages (course_id);
CREATE INDEX idx_student_packages_status ON student_packages (status);

CREATE TRIGGER trg_student_packages_updated_at
    BEFORE UPDATE ON student_packages
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 4. SCHEDULES (Class bookings / timetable)
-- ============================================================================
CREATE TABLE schedules (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_package_id  UUID NOT NULL REFERENCES student_packages (id) ON DELETE RESTRICT,
    teacher_id          UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    student_id          UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    course_id           UUID NOT NULL REFERENCES courses (id) ON DELETE RESTRICT,
    scheduled_date      DATE NOT NULL,
    start_time          TIME NOT NULL,
    end_time            TIME NOT NULL,
    room                VARCHAR(50),
    status              VARCHAR(20) NOT NULL DEFAULT 'scheduled'
                            CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')),
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_schedule_time_range CHECK (end_time > start_time)
);

CREATE INDEX idx_schedules_teacher_date ON schedules (teacher_id, scheduled_date);
CREATE INDEX idx_schedules_student_date ON schedules (student_id, scheduled_date);
CREATE INDEX idx_schedules_package_id ON schedules (student_package_id);
CREATE INDEX idx_schedules_status ON schedules (status);

CREATE TRIGGER trg_schedules_updated_at
    BEFORE UPDATE ON schedules
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 5. ATTENDANCE LOGS (Check-in & session deduction tracking)
-- ============================================================================
CREATE TABLE attendance_logs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schedule_id         UUID NOT NULL UNIQUE REFERENCES schedules (id) ON DELETE CASCADE,
    student_id          UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    teacher_id          UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    status              VARCHAR(20) NOT NULL
                            CHECK (status IN ('present', 'absent', 'late', 'excused')),
    session_deducted    BOOLEAN NOT NULL DEFAULT FALSE,
    checked_in_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    remarks             TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_attendance_logs_student_id ON attendance_logs (student_id);
CREATE INDEX idx_attendance_logs_teacher_id ON attendance_logs (teacher_id);
CREATE INDEX idx_attendance_logs_status ON attendance_logs (status);

CREATE TRIGGER trg_attendance_logs_updated_at
    BEFORE UPDATE ON attendance_logs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 6. LESSON LOGS (Teacher notes, homework, and ~50KB .webp image path)
-- ============================================================================
CREATE TABLE lesson_logs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schedule_id         UUID NOT NULL REFERENCES schedules (id) ON DELETE CASCADE,
    teacher_id          UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    student_id          UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    topic               VARCHAR(200) NOT NULL,
    summary             TEXT,
    homework            TEXT,
    practice_minutes    INTEGER CHECK (practice_minutes >= 0),
    image_path          TEXT, -- Relative path inside UPLOAD_DIR, e.g. lessons/2026/11/<uuid>.webp
    image_size_bytes    INTEGER CHECK (image_size_bytes >= 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_lesson_logs_schedule_id ON lesson_logs (schedule_id);
CREATE INDEX idx_lesson_logs_student_id ON lesson_logs (student_id);
CREATE INDEX idx_lesson_logs_teacher_id ON lesson_logs (teacher_id);

CREATE TRIGGER trg_lesson_logs_updated_at
    BEFORE UPDATE ON lesson_logs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
