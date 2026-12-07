-- ============================================================================
-- Migration: 003_seed_dev.sql
-- Description: Dense 3-month development seed data (Nov 2026 - Jan 2027)
--              across all 7 tables, safe to re-run (idempotent).
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. USERS (1 admin, 4 teachers, 15 students)
-- ============================================================================
INSERT INTO users (id, email, password_hash, full_name, phone, role, specialty, is_active)
VALUES
    ('10000000-0000-0000-0000-000000000001', 'admin@musicschool.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'คุณมินตรา (Admin)', '081-111-0001', 'admin', NULL, TRUE),

    ('20000000-0000-0000-0000-000000000001', 'pim@musicschool.com',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'ครูพิมพ์ชนก วงศ์ดนตรี', '081-222-1001', 'teacher', 'Piano', TRUE),
    ('20000000-0000-0000-0000-000000000002', 'krit@musicschool.com',  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'ครูกฤตภาส สายกีตาร์',  '081-222-1002', 'teacher', 'Guitar', TRUE),
    ('20000000-0000-0000-0000-000000000003', 'nicha@musicschool.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'ครูณิชา ขับร้อง',        '081-222-1003', 'teacher', 'Vocal', TRUE),
    ('20000000-0000-0000-0000-000000000004', 'tan@musicschool.com',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'ครูแทนไท จังหวะกลอง',   '081-222-1004', 'teacher', 'Drum', TRUE),

    ('30000000-0000-0000-0000-000000000001', 'tonkla@student.com',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องต้นกล้า รักดนตรี',  '089-333-2001', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000002', 'khao@student.com',     '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องข้าวหอม สุขสันต์',   '089-333-2002', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000003', 'phum@student.com',     '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องภูมิ วัฒนา',        '089-333-2003', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000004', 'ice@student.com',      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องไอซ์ กมลชนก',       '089-333-2004', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000005', 'prou@student.com',     '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องพราว ภักดี',        '089-333-2005', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000006', 'music@student.com',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องมิวสิค ธนากร',      '089-333-2006', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000007', 'fah@student.com',      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องฟ้าใส จิราพร',      '089-333-2007', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000008', 'beam@student.com',     '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องบีม ธีรภัทร',       '089-333-2008', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000009', 'nam@student.com',      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องน้ำหวาน ชลิดา',     '089-333-2009', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000010', 'kao@student.com',      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องเก้า พงศกร',       '089-333-2010', 'student', NULL, FALSE),
    ('30000000-0000-0000-0000-000000000011', 'pun@student.com',      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องปันปัน ศิริพร',     '089-333-2011', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000012', 'ohm@student.com',      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องโอม นนทวัฒน์',      '089-333-2012', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000013', 'view@student.com',     '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องวิว กัญญาณัฐ',      '089-333-2013', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000014', 'earth@student.com',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องเอิร์ธ ณัฐวุฒิ',    '089-333-2014', 'student', NULL, TRUE),
    ('30000000-0000-0000-0000-000000000015', 'mali@student.com',     '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'น้องมะลิ พิมพ์ลภัส',    '089-333-2015', 'student', NULL, TRUE)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 2. COURSES (6 courses)
-- ============================================================================
INSERT INTO courses (id, title, description, instrument, level, duration_minutes, default_sessions, price, is_active)
VALUES
    ('40000000-0000-0000-0000-000000000001', 'Classical & Pop Piano พื้นฐาน', 'ปูพื้นฐานการอ่านโน้ต ฝึกนิ้ว และเล่นเพลงป๊อปเบื้องต้น', 'Piano', 'beginner', 60, 10, 6500.00, TRUE),
    ('40000000-0000-0000-0000-000000000002', 'Acoustic Guitar Fingerstyle',   'ฝึกจับคอร์ด จังหวะ และการเกาสายสไตล์ Fingerstyle',   'Guitar', 'intermediate', 60, 10, 6000.00, TRUE),
    ('40000000-0000-0000-0000-000000000003', 'Modern Vocal Technique',        'ฝึกการหายใจ การออกเสียง และการร้องเพลงร่วมสมัย',    'Vocal', 'all', 45, 8, 5200.00, TRUE),
    ('40000000-0000-0000-0000-000000000004', 'Pop & Band Drum Grooves',       'ฝึกจังหวะพื้นฐาน Fill-in และการเล่นร่วมกับวง',        'Drum', 'beginner', 60, 10, 6200.00, TRUE),
    ('40000000-0000-0000-0000-000000000005', 'Jazz & Pop Piano Grade 3+',     'เทคนิค Voicing คอร์ด 7th และ Improvisation',          'Piano', 'advanced', 60, 12, 8400.00, TRUE),
    ('40000000-0000-0000-0000-000000000006', 'Ensemble & Stage Performance',  'คลาสกลุ่มรวมวง ฝึกฟังและแสดงสด (สูงสุด 40 คน)',      'Vocal', 'all', 90, 8, 4500.00, TRUE)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 3. STUDENT PACKAGES (17 packages)
-- ============================================================================
INSERT INTO student_packages (id, student_id, course_id, total_sessions, remaining_sessions, purchased_at, expires_at, status)
VALUES
    ('50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 12, 6,  '2026-10-25 10:00:00+07', '2027-02-25 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003', 10, 2,  '2026-10-15 10:00:00+07', '2027-02-15 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000002', 12, 8,  '2026-11-01 10:00:00+07', '2027-03-01 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000001', 10, 1,  '2026-10-01 10:00:00+07', '2027-01-31 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000002', 10, 4,  '2026-11-10 10:00:00+07', '2027-02-28 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000004', 10, 2,  '2026-10-20 10:00:00+07', '2027-02-20 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000007', '40000000-0000-0000-0000-000000000003', 10, 7,  '2026-11-15 10:00:00+07', '2027-03-15 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000004', 12, 8,  '2026-11-18 10:00:00+07', '2027-03-18 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000009', '30000000-0000-0000-0000-000000000009', '40000000-0000-0000-0000-000000000005', 12, 5,  '2026-11-05 10:00:00+07', '2027-03-05 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000010', '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', 10, 0,  '2026-07-01 10:00:00+07', '2026-10-01 23:59:59+07', 'completed'),
    ('50000000-0000-0000-0000-000000000011', '30000000-0000-0000-0000-000000000010', '40000000-0000-0000-0000-000000000003', 8,  3,  '2026-06-01 10:00:00+07', '2026-09-01 23:59:59+07', 'expired'),
    ('50000000-0000-0000-0000-000000000012', '30000000-0000-0000-0000-000000000011', '40000000-0000-0000-0000-000000000001', 10, 7,  '2026-11-02 10:00:00+07', '2027-03-02 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000013', '30000000-0000-0000-0000-000000000012', '40000000-0000-0000-0000-000000000002', 10, 6,  '2026-11-04 10:00:00+07', '2027-03-04 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000014', '30000000-0000-0000-0000-000000000013', '40000000-0000-0000-0000-000000000003', 8,  5,  '2026-11-12 10:00:00+07', '2027-03-12 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000015', '30000000-0000-0000-0000-000000000014', '40000000-0000-0000-0000-000000000004', 10, 8,  '2026-11-14 10:00:00+07', '2027-03-14 23:59:59+07', 'active'),
    ('50000000-0000-0000-0000-000000000016', '30000000-0000-0000-0000-000000000015', '40000000-0000-0000-0000-000000000006', 8,  6,  '2026-11-01 10:00:00+07', '2027-03-01 23:59:59+07', 'active')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 4. 3-MONTH DENSE SCHEDULES + ENROLLMENTS + ATTENDANCE + LESSON LOGS
--    Range: 2026-11-01 .. 2027-01-31 (92 days)
-- ============================================================================
DO $$
DECLARE
    d DATE;
    dow INT;
    week_idx INT;
    sch_id UUID;
    enr_id UUID;
    st_status VARCHAR(20);
    s_idx INT;
    stu_uuid UUID;
    pkg_uuid UUID;
    att_status VARCHAR(20);
    att_deducted BOOLEAN;
    topics_piano TEXT[] := ARRAY[
        'C Major Scale & Finger Independence',
        'Minuet in G - Left/Right Hand Sync',
        'Chord Inversions & Pop Accompaniment',
        'Sight-Reading 4/4 & Dynamic Control',
        'Arpeggio Patterns & Pedal Technique'
    ];
    topics_guitar TEXT[] := ARRAY[
        'Open Chords G-Em-C-D & Strumming 4/4',
        'Fingerstyle Travis Picking Basics',
        'Barre Chords F & Bm Clean Transition',
        'Pentatonic Scale & Lead Phrasing',
        'Acoustic Arpeggio & Rhythm Groove'
    ];
    topics_vocal TEXT[] := ARRAY[
        'Diaphragmatic Breathing & Pitch Control',
        'Chest-to-Head Mix Transition',
        'Harmony Singing & Stage Presence',
        'Vocal Resonance & Articulation'
    ];
    topics_drum TEXT[] := ARRAY[
        '8th-Note Rock Groove & Metronome Lock',
        '16th-Note Snare Fills & Crash Timing',
        'Syncopated Kick Patterns & Hi-Hat Control',
        'Band Dynamics & Tempo Consistency'
    ];
BEGIN
    FOR d IN SELECT gs::date FROM generate_series('2026-11-01'::date, '2027-01-31'::date, '1 day'::interval) gs LOOP
        dow := EXTRACT(DOW FROM d)::int; -- 0=Sun .. 6=Sat
        week_idx := ((d - '2026-11-01'::date) / 7) + 1;

        IF d < '2026-12-06'::date THEN
            st_status := 'completed';
        ELSE
            st_status := 'scheduled';
        END IF;

        -- Monday (1) & Wednesday (3): Private Piano (10:00) + Private Guitar (16:00)
        IF dow IN (1, 3) THEN
            -- Piano 10:00 (Tonkla / Ice)
            sch_id := ('61000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0001')::uuid;
            IF dow = 1 THEN
                stu_uuid := '30000000-0000-0000-0000-000000000001';
                pkg_uuid := '50000000-0000-0000-0000-000000000001';
            ELSE
                stu_uuid := '30000000-0000-0000-0000-000000000004';
                pkg_uuid := '50000000-0000-0000-0000-000000000004';
            END IF;

            INSERT INTO schedules (id, class_type, max_students, title, teacher_id, course_id, scheduled_date, start_time, end_time, room, status, notes)
            VALUES (sch_id, 'private', 1, NULL, '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', d, '10:00', '11:00', 'Piano Room A',
                    CASE WHEN d = '2026-11-18' THEN 'cancelled' ELSE st_status END,
                    'สัปดาห์ที่ ' || week_idx || ' ฝึกเทคนิคเปียโน')
            ON CONFLICT (id) DO NOTHING;

            enr_id := ('71000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0001')::uuid;
            INSERT INTO schedule_enrollments (id, schedule_id, student_id, student_package_id, status)
            VALUES (enr_id, sch_id, stu_uuid, pkg_uuid, CASE WHEN d = '2026-11-18' THEN 'cancelled' ELSE 'enrolled' END)
            ON CONFLICT (schedule_id, student_id) DO NOTHING;

            IF st_status = 'completed' AND d <> '2026-11-18' THEN
                INSERT INTO attendance_logs (schedule_id, enrollment_id, student_id, teacher_id, status, session_deducted, checked_in_at, remarks)
                VALUES (sch_id, enr_id, stu_uuid, '20000000-0000-0000-0000-000000000001', 'present', TRUE, d + TIME '10:02', 'เข้าเรียนตรงเวลา พัฒนาการดี')
                ON CONFLICT (schedule_id, student_id) DO NOTHING;

                INSERT INTO lesson_logs (id, schedule_id, teacher_id, student_id, topic, summary, homework, practice_minutes, image_path, image_size_bytes)
                VALUES (('91000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0001')::uuid,
                        sch_id, '20000000-0000-0000-0000-000000000001', stu_uuid,
                        topics_piano[1 + (week_idx % 5)],
                        'ทบทวนแบบฝึกหัดสัปดาห์ที่ ' || week_idx || ' เล่นได้ลื่นไหลขึ้น',
                        'ซ้อมมือซ้าย-ขวาแยกกันวันละ 15 นาที', 15, 'lessons/sample-piano-sheet.webp', 41200)
                ON CONFLICT (id) DO NOTHING;
            END IF;

            -- Guitar 16:00 (Phum / Prou)
            sch_id := ('61000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0002')::uuid;
            IF dow = 1 THEN
                stu_uuid := '30000000-0000-0000-0000-000000000003';
                pkg_uuid := '50000000-0000-0000-0000-000000000003';
            ELSE
                stu_uuid := '30000000-0000-0000-0000-000000000005';
                pkg_uuid := '50000000-0000-0000-0000-000000000005';
            END IF;

            INSERT INTO schedules (id, class_type, max_students, title, teacher_id, course_id, scheduled_date, start_time, end_time, room, status, notes)
            VALUES (sch_id, 'private', 1, NULL, '20000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', d, '16:00', '17:00', 'Guitar Room B', st_status,
                    'สัปดาห์ที่ ' || week_idx || ' ฝึกกีตาร์โปร่ง')
            ON CONFLICT (id) DO NOTHING;

            enr_id := ('71000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0002')::uuid;
            INSERT INTO schedule_enrollments (id, schedule_id, student_id, student_package_id, status)
            VALUES (enr_id, sch_id, stu_uuid, pkg_uuid, 'enrolled')
            ON CONFLICT (schedule_id, student_id) DO NOTHING;

            IF st_status = 'completed' THEN
                INSERT INTO attendance_logs (schedule_id, enrollment_id, student_id, teacher_id, status, session_deducted, checked_in_at, remarks)
                VALUES (sch_id, enr_id, stu_uuid, '20000000-0000-0000-0000-000000000002',
                        CASE WHEN week_idx % 6 = 0 THEN 'late' ELSE 'present' END,
                        TRUE, d + TIME '16:05', 'ซ้อมจับคอร์ดต่อเนื่อง')
                ON CONFLICT (schedule_id, student_id) DO NOTHING;

                INSERT INTO lesson_logs (id, schedule_id, teacher_id, student_id, topic, summary, homework, practice_minutes, image_path, image_size_bytes)
                VALUES (('91000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0002')::uuid,
                        sch_id, '20000000-0000-0000-0000-000000000002', stu_uuid,
                        topics_guitar[1 + (week_idx % 5)],
                        'เปลี่ยนคอร์ดไวขึ้นและคุมจังหวะได้ดี',
                        'ฝึกดีดกับ Metronome 75 BPM', 20, 'lessons/sample-guitar-chord.webp', 39800)
                ON CONFLICT (id) DO NOTHING;
            END IF;
        END IF;

        -- Tuesday (2) & Thursday (4): Vocal (14:00) + Drum (17:00)
        IF dow IN (2, 4) THEN
            -- Vocal 14:00 (Khao / Fah)
            sch_id := ('61000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0003')::uuid;
            IF dow = 2 THEN
                stu_uuid := '30000000-0000-0000-0000-000000000002';
                pkg_uuid := '50000000-0000-0000-0000-000000000002';
            ELSE
                stu_uuid := '30000000-0000-0000-0000-000000000007';
                pkg_uuid := '50000000-0000-0000-0000-000000000007';
            END IF;

            INSERT INTO schedules (id, class_type, max_students, title, teacher_id, course_id, scheduled_date, start_time, end_time, room, status, notes)
            VALUES (sch_id, 'private', 1, NULL, '20000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', d, '14:00', '14:45', 'Vocal Studio 1', st_status,
                    'วอร์มเสียงและร้องเพลงประจำสัปดาห์')
            ON CONFLICT (id) DO NOTHING;

            enr_id := ('71000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0003')::uuid;
            INSERT INTO schedule_enrollments (id, schedule_id, student_id, student_package_id, status)
            VALUES (enr_id, sch_id, stu_uuid, pkg_uuid, 'enrolled')
            ON CONFLICT (schedule_id, student_id) DO NOTHING;

            IF st_status = 'completed' THEN
                INSERT INTO attendance_logs (schedule_id, enrollment_id, student_id, teacher_id, status, session_deducted, checked_in_at, remarks)
                VALUES (sch_id, enr_id, stu_uuid, '20000000-0000-0000-0000-000000000003',
                        CASE WHEN week_idx % 7 = 0 THEN 'excused' ELSE 'present' END,
                        CASE WHEN week_idx % 7 = 0 THEN FALSE ELSE TRUE END,
                        d + TIME '14:00', 'ฝึกคุมลมหายใจท่อนฮุค')
                ON CONFLICT (schedule_id, student_id) DO NOTHING;

                IF week_idx % 7 <> 0 THEN
                    INSERT INTO lesson_logs (id, schedule_id, teacher_id, student_id, topic, summary, homework, practice_minutes)
                    VALUES (('91000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0003')::uuid,
                            sch_id, '20000000-0000-0000-0000-000000000003', stu_uuid,
                            topics_vocal[1 + (week_idx % 4)],
                            'เสียงนิ่งและเปิดช่องเสียงได้กว้างขึ้น',
                            'วอร์ม Lip Trill ก่อนซ้อมเพลง 10 นาที', 15)
                    ON CONFLICT (id) DO NOTHING;
                END IF;
            END IF;

            -- Drum 17:00 (Music / Beam)
            sch_id := ('61000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0004')::uuid;
            IF dow = 2 THEN
                stu_uuid := '30000000-0000-0000-0000-000000000006';
                pkg_uuid := '50000000-0000-0000-0000-000000000006';
            ELSE
                stu_uuid := '30000000-0000-0000-0000-000000000008';
                pkg_uuid := '50000000-0000-0000-0000-000000000008';
            END IF;

            INSERT INTO schedules (id, class_type, max_students, title, teacher_id, course_id, scheduled_date, start_time, end_time, room, status, notes)
            VALUES (sch_id, 'private', 1, NULL, '20000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000004', d, '17:00', '18:00', 'Drum Studio', st_status,
                    'ฝึกจังหวะกลองชุด')
            ON CONFLICT (id) DO NOTHING;

            enr_id := ('71000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0004')::uuid;
            INSERT INTO schedule_enrollments (id, schedule_id, student_id, student_package_id, status)
            VALUES (enr_id, sch_id, stu_uuid, pkg_uuid, 'enrolled')
            ON CONFLICT (schedule_id, student_id) DO NOTHING;

            IF st_status = 'completed' THEN
                INSERT INTO attendance_logs (schedule_id, enrollment_id, student_id, teacher_id, status, session_deducted, checked_in_at, remarks)
                VALUES (sch_id, enr_id, stu_uuid, '20000000-0000-0000-0000-000000000004', 'present', TRUE, d + TIME '17:03', 'คุมความเร็วได้ดี')
                ON CONFLICT (schedule_id, student_id) DO NOTHING;

                INSERT INTO lesson_logs (id, schedule_id, teacher_id, student_id, topic, summary, homework, practice_minutes, image_path, image_size_bytes)
                VALUES (('91000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0004')::uuid,
                        sch_id, '20000000-0000-0000-0000-000000000004', stu_uuid,
                        topics_drum[1 + (week_idx % 4)],
                        'ตีเข้ากับ Backing track ได้แม่นยำขึ้น',
                        'ฝึก Paradiddle 85 BPM 15 นาที', 15, 'lessons/sample-drum-notation.webp', 38910)
                ON CONFLICT (id) DO NOTHING;
            END IF;
        END IF;

        -- Saturday (6): Group Class Ensemble Workshop (10:00, max 40, 12 students enrolled!)
        IF dow = 6 THEN
            sch_id := ('61000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0005')::uuid;
            INSERT INTO schedules (id, class_type, max_students, title, teacher_id, course_id, scheduled_date, start_time, end_time, room, status, notes)
            VALUES (sch_id, 'group', 40, 'Saturday Ensemble & Performance (' || week_idx || ')',
                    '20000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000006',
                    d, '10:00', '11:30', 'Main Hall (40 ที่นั่ง)', st_status,
                    'คลาสกลุ่มรวมวงประจำวันเสาร์ สัปดาห์ที่ ' || week_idx)
            ON CONFLICT (id) DO NOTHING;

            FOR s_idx IN 1..12 LOOP
                stu_uuid := ('30000000-0000-0000-0000-' || LPAD(s_idx::text, 12, '0'))::uuid;
                pkg_uuid := ('50000000-0000-0000-0000-' || LPAD(s_idx::text, 12, '0'))::uuid;
                -- Student 10 is inactive, substitute student 15
                IF s_idx = 10 THEN
                    stu_uuid := '30000000-0000-0000-0000-000000000015';
                    pkg_uuid := '50000000-0000-0000-0000-000000000016';
                END IF;
                enr_id := ('71000000-0000-0000-' || LPAD(s_idx::text, 4, '0') || '-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 12, '0'))::uuid;

                INSERT INTO schedule_enrollments (id, schedule_id, student_id, student_package_id, status)
                VALUES (enr_id, sch_id, stu_uuid, pkg_uuid, 'enrolled')
                ON CONFLICT (schedule_id, student_id) DO NOTHING;

                IF st_status = 'completed' THEN
                    IF s_idx = 11 THEN
                        att_status := 'absent'; att_deducted := FALSE;
                    ELSIF s_idx = 9 THEN
                        att_status := 'excused'; att_deducted := FALSE;
                    ELSIF s_idx = 4 THEN
                        att_status := 'late'; att_deducted := TRUE;
                    ELSE
                        att_status := 'present'; att_deducted := TRUE;
                    END IF;

                    INSERT INTO attendance_logs (schedule_id, enrollment_id, student_id, teacher_id, status, session_deducted, checked_in_at, remarks)
                    VALUES (sch_id, enr_id, stu_uuid, '20000000-0000-0000-0000-000000000003', att_status, att_deducted, d + TIME '10:05', 'Group Workshop Check-in')
                    ON CONFLICT (schedule_id, student_id) DO NOTHING;
                END IF;
            END LOOP;
        END IF;

        -- Sunday (0): Group Band Rhythm Lab (13:00, max 40, 10 students) + Private Advanced Piano (15:00)
        IF dow = 0 THEN
            sch_id := ('61000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0006')::uuid;
            INSERT INTO schedules (id, class_type, max_students, title, teacher_id, course_id, scheduled_date, start_time, end_time, room, status, notes)
            VALUES (sch_id, 'group', 40, 'Sunday Rhythm & Band Lab (' || week_idx || ')',
                    '20000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000004',
                    d, '13:00', '14:30', 'Main Hall (40 ที่นั่ง)', st_status,
                    'คลาสกลุ่มรวมจังหวะวันอาทิตย์ สัปดาห์ที่ ' || week_idx)
            ON CONFLICT (id) DO NOTHING;

            FOR s_idx IN 1..9 LOOP
                stu_uuid := ('30000000-0000-0000-0000-' || LPAD(s_idx::text, 12, '0'))::uuid;
                pkg_uuid := ('50000000-0000-0000-0000-' || LPAD(s_idx::text, 12, '0'))::uuid;
                enr_id := ('72000000-0000-0000-' || LPAD(s_idx::text, 4, '0') || '-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 12, '0'))::uuid;

                INSERT INTO schedule_enrollments (id, schedule_id, student_id, student_package_id, status)
                VALUES (enr_id, sch_id, stu_uuid, pkg_uuid, 'enrolled')
                ON CONFLICT (schedule_id, student_id) DO NOTHING;

                IF st_status = 'completed' THEN
                    INSERT INTO attendance_logs (schedule_id, enrollment_id, student_id, teacher_id, status, session_deducted, checked_in_at, remarks)
                    VALUES (sch_id, enr_id, stu_uuid, '20000000-0000-0000-0000-000000000004',
                            CASE WHEN s_idx = 8 THEN 'late' ELSE 'present' END,
                            TRUE, d + TIME '13:04', 'Sunday Rhythm Lab')
                    ON CONFLICT (schedule_id, student_id) DO NOTHING;
                END IF;
            END LOOP;

            -- Private Advanced Piano 15:00 (Namwan)
            sch_id := ('61000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0007')::uuid;
            INSERT INTO schedules (id, class_type, max_students, title, teacher_id, course_id, scheduled_date, start_time, end_time, room, status, notes)
            VALUES (sch_id, 'private', 1, NULL, '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000005',
                    d, '15:00', '16:00', 'Piano Room A', st_status, 'Jazz Voicing & Improvisation')
            ON CONFLICT (id) DO NOTHING;

            enr_id := ('71000000-0000-0000-0000-' || LPAD(TO_CHAR(d, 'YYYYMMDD'), 8, '0') || '0007')::uuid;
            INSERT INTO schedule_enrollments (id, schedule_id, student_id, student_package_id, status)
            VALUES (enr_id, sch_id, '30000000-0000-0000-0000-000000000009', '50000000-0000-0000-0000-000000000009', 'enrolled')
            ON CONFLICT (schedule_id, student_id) DO NOTHING;
        END IF;
    END LOOP;
END $$;

COMMIT;
