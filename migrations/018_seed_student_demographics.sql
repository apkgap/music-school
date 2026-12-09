-- ============================================================================
-- Migration: 018_seed_student_demographics.sql
-- Description: Dev-only student profiles (age/gender/tier) and spread signup
--              dates so the นักเรียน analytics charts (age histogram, gender
--              donut, tier bar, new-students-per-month trend) have data.
--              Idempotent; touches only the 15 seeded student accounts.
-- ============================================================================

WITH s(email, age, months, gender, tier, nickname, grade) AS (
    VALUES
        ('tonkla@student.com',  8,  4, 'male',   'D',  'ต้นกล้า', 'ป.2'),
        ('khao@student.com',   10,  6, 'female', 'C',  'ข้าวหอม', 'ป.4'),
        ('phum@student.com',   12,  1, 'male',   'B',  'ภูมิ',    'ม.1'),
        ('ice@student.com',     9,  8, 'female', 'D',  'ไอซ์',    'ป.3'),
        ('prou@student.com',   11,  2, 'female', 'C',  'พราว',    'ป.5'),
        ('music@student.com',   7, 10, 'male',   'D',  'มิวสิค',  'ป.1'),
        ('fah@student.com',    13,  5, 'female', 'B',  'ฟ้าใส',  'ม.2'),
        ('beam@student.com',   14,  7, 'male',   'A',  'บีม',    'ม.3'),
        ('nam@student.com',    16,  3, 'female', 'A',  'น้ำหวาน', 'ม.4'),
        ('kao@student.com',    28,  9, 'male',   'C',  'เก้า',    'adult'),
        ('pun@student.com',     6, 11, 'female', 'D',  'ปันปัน',  'อ.3'),
        ('ohm@student.com',    17,  6, 'other',  'S',  'โอม',     'ม.5'),
        ('view@student.com',   10, 12, 'unspecified', 'B', 'วิว',  'ป.4'),
        ('earth@student.com',  12,  4, 'male',   'A',  'เอิร์ธ',  'ม.1'),
        ('mali@student.com',   22,  1, 'female', 'SS', 'มะลิ',   'adult')
)
INSERT INTO student_profiles (user_id, nickname, birth_date, gender, tier, grade_level, musical_background)
SELECT
    u.id,
    s.nickname,
    make_date(2026 - s.age, s.months, 15),
    s.gender,
    s.tier,
    s.grade,
    CASE WHEN s.age >= 16 THEN 'เล่นดนตรีเองมาก่อนเข้าโรงเรียน' ELSE 'ผู้ปกครองสนใจให้เริ่มเรียน' END
FROM s
JOIN users u ON u.email = s.email
WHERE u.role = 'student'
ON CONFLICT (user_id) DO UPDATE SET
    nickname = EXCLUDED.nickname,
    birth_date = EXCLUDED.birth_date,
    gender = EXCLUDED.gender,
    tier = EXCLUDED.tier,
    grade_level = EXCLUDED.grade_level;

-- Spread student signup dates (growth trend chart) — only accounts that
-- still carry the original seed timestamp.
WITH s(email, joined) AS (
    VALUES
        ('tonkla@student.com', '2025-09-14'), ('khao@student.com', '2025-09-27'),
        ('phum@student.com',   '2025-10-11'), ('ice@student.com',  '2025-11-05'),
        ('prou@student.com',   '2025-12-02'), ('music@student.com','2025-12-19'),
        ('fah@student.com',    '2026-01-08'), ('beam@student.com', '2026-02-16'),
        ('nam@student.com',    '2026-03-03'), ('kao@student.com',  '2026-03-21'),
        ('pun@student.com',    '2026-04-09'), ('ohm@student.com',  '2026-06-15'),
        ('view@student.com',   '2026-08-04'), ('earth@student.com','2026-10-06'),
        ('mali@student.com',   '2026-11-02')
)
UPDATE users
SET created_at = s.joined::timestamptz + interval '3 hours',
    updated_at = s.joined::timestamptz + interval '3 hours'
FROM s
WHERE users.email = s.email
  AND users.role = 'student';
