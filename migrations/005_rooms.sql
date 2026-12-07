-- ============================================================================
-- Migration: 005_rooms.sql
-- Description: Create rooms table and seed 9 default music school rooms
-- ============================================================================

CREATE TABLE IF NOT EXISTS rooms (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(100) NOT NULL UNIQUE,
    instrument  VARCHAR(100),
    capacity    INT NOT NULL DEFAULT 2 CHECK (capacity > 0),
    description TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rooms_is_active ON rooms (is_active);

DROP TRIGGER IF EXISTS trg_rooms_updated_at ON rooms;
CREATE TRIGGER trg_rooms_updated_at
    BEFORE UPDATE ON rooms
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

INSERT INTO rooms (name, instrument, capacity, description)
VALUES
    ('Piano Room A', 'Piano', 2, 'ห้องเปียโนหลัก พร้อมแกรนด์เปียโนและกระจกกันเสียง'),
    ('Piano Room B', 'Piano', 2, 'ห้องเปียโนสำหรับเรียนเดี่ยวและเตรียมสอบเกรด'),
    ('Guitar Room A', 'Guitar', 2, 'ห้องกีตาร์โปร่งและกีตาร์ไฟฟ้า พร้อมแอมป์ฝึกซ้อม'),
    ('Guitar Room B', 'Guitar', 2, 'ห้องกีตาร์สำหรับเรียน Fingerstyle และ Acoustic'),
    ('Vocal Studio 1', 'Vocal', 2, 'ห้องขับร้อง 1 พร้อมไมโครโฟนคอนเดนเซอร์และระบบมอนิเตอร์'),
    ('Vocal Studio 2', 'Vocal', 2, 'ห้องขับร้อง 2 สำหรับฝึกเทคนิคเสียงและการแสดง'),
    ('Drum Studio', 'Drum', 2, 'ห้องกลองชุดกันเสียงพิเศษ พร้อมกลองอะคูสติกและไฟฟ้า'),
    ('Ensemble Studio', 'Band', 8, 'ห้องซ้อมวงขนาดกลางสำหรับคลาสกลุ่มย่อยและ Band Lab'),
    ('Main Hall', 'Group', 40, 'ห้องโถงใหญ่สำหรับคลาสกลุ่ม กิจกรรมเวิร์กชอป และการแสดง')
ON CONFLICT (name) DO UPDATE
SET instrument = EXCLUDED.instrument,
    capacity = EXCLUDED.capacity,
    description = EXCLUDED.description;
