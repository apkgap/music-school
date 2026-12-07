-- ============================================================================
-- Migration: 007_auth_rooms_constraints.sql
-- Description: Add room_id FK and PostgreSQL GiST exclusion constraints
--              to prevent overlapping teacher or room bookings.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE schedules
    ADD COLUMN IF NOT EXISTS room_id UUID REFERENCES rooms(id);

CREATE INDEX IF NOT EXISTS idx_schedules_room_id ON schedules (room_id);

-- Map existing room names (including legacy 'Main Hall (40 ที่นั่ง)') to rooms.id
UPDATE schedules s
SET room_id = r.id
FROM rooms r
WHERE s.room_id IS NULL
  AND s.room IS NOT NULL
  AND (
    r.name = s.room
    OR (s.room = 'Main Hall (40 ที่นั่ง)' AND r.name = 'Main Hall')
  );

-- Prevent overlapping active schedules for the same teacher (allows back-to-back '[)' and cancelled)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'excl_schedules_teacher_overlap'
    ) THEN
        ALTER TABLE schedules
            ADD CONSTRAINT excl_schedules_teacher_overlap
            EXCLUDE USING gist (
                teacher_id WITH =,
                tsrange((scheduled_date + start_time), (scheduled_date + end_time), '[)') WITH &&
            )
            WHERE (status <> 'cancelled');
    END IF;
END $$;

-- Prevent overlapping active schedules for the same room (allows back-to-back '[)' and cancelled)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'excl_schedules_room_overlap'
    ) THEN
        ALTER TABLE schedules
            ADD CONSTRAINT excl_schedules_room_overlap
            EXCLUDE USING gist (
                room_id WITH =,
                tsrange((scheduled_date + start_time), (scheduled_date + end_time), '[)') WITH &&
            )
            WHERE (status <> 'cancelled' AND room_id IS NOT NULL);
    END IF;
END $$;
