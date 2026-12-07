-- ============================================================================
-- Migration: 002_group_classes.sql
-- Description: Support both 1:1 private lessons and group classes (up to 40 students)
--              by separating schedules (session) from schedule_enrollments.
-- ============================================================================

-- 1. Create schedule_enrollments table
CREATE TABLE schedule_enrollments (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schedule_id         UUID NOT NULL REFERENCES schedules (id) ON DELETE CASCADE,
    student_id          UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    student_package_id  UUID NOT NULL REFERENCES student_packages (id) ON DELETE RESTRICT,
    status              VARCHAR(20) NOT NULL DEFAULT 'enrolled'
                            CHECK (status IN ('enrolled', 'cancelled')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_schedule_enrollment_student UNIQUE (schedule_id, student_id)
);

CREATE INDEX idx_schedule_enrollments_schedule_id ON schedule_enrollments (schedule_id);
CREATE INDEX idx_schedule_enrollments_student_id ON schedule_enrollments (student_id);
CREATE INDEX idx_schedule_enrollments_package_id ON schedule_enrollments (student_package_id);

CREATE TRIGGER trg_schedule_enrollments_updated_at
    BEFORE UPDATE ON schedule_enrollments
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 2. Backfill existing 1:1 schedule rows into schedule_enrollments before altering schedules
INSERT INTO schedule_enrollments (schedule_id, student_id, student_package_id, status)
SELECT id, student_id, student_package_id,
       CASE WHEN status = 'cancelled' THEN 'cancelled' ELSE 'enrolled' END
FROM schedules;

-- 3. Update schedules to represent a single class session (private or group up to 40)
ALTER TABLE schedules
    ADD COLUMN class_type VARCHAR(20) NOT NULL DEFAULT 'private'
        CHECK (class_type IN ('private', 'group')),
    ADD COLUMN max_students INTEGER NOT NULL DEFAULT 1
        CHECK (max_students BETWEEN 1 AND 40),
    ADD COLUMN title VARCHAR(150);

DROP INDEX IF EXISTS idx_schedules_student_date;
DROP INDEX IF EXISTS idx_schedules_package_id;

ALTER TABLE schedules
    DROP COLUMN student_id,
    DROP COLUMN student_package_id;

-- 4. Update attendance_logs to support multiple students per schedule (1 row per student per session)
ALTER TABLE attendance_logs
    ADD COLUMN enrollment_id UUID REFERENCES schedule_enrollments (id) ON DELETE CASCADE;

UPDATE attendance_logs al
SET enrollment_id = se.id
FROM schedule_enrollments se
WHERE se.schedule_id = al.schedule_id AND se.student_id = al.student_id;

ALTER TABLE attendance_logs
    DROP CONSTRAINT IF EXISTS attendance_logs_schedule_id_key,
    ADD CONSTRAINT uq_attendance_schedule_student UNIQUE (schedule_id, student_id);

CREATE INDEX idx_attendance_logs_schedule_id ON attendance_logs (schedule_id);
CREATE INDEX idx_attendance_logs_enrollment_id ON attendance_logs (enrollment_id);
