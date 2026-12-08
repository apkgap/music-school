-- ============================================================================
-- Migration: 011_seed_finance_history.sql
-- Description: Dev-only 12-month finance history — monthly tuition payments
--              for each student before their first package, plus one payment
--              per existing package purchase. Idempotent (deterministic ids,
--              ON CONFLICT DO NOTHING).
-- ============================================================================

SELECT setseed(0.42);

-- ----------------------------------------------------------------------------
-- 1) Monthly tuition history: every student pays each month from their join
--    month until the month before their first package purchase.
-- ----------------------------------------------------------------------------
WITH first_pkg AS (
    SELECT student_id, min(purchased_at)::date AS first_date
    FROM student_packages
    GROUP BY student_id
),
hist AS (
    SELECT
        u.id                                              AS student_id,
        c.id                                              AS course_id,
        c.title                                           AS course_title,
        c.price                                           AS price,
        gs.m                                              AS month_start,
        date_trunc('month', fp.first_date)                AS cutoff
    FROM (VALUES
        ('30000000-0000-0000-0000-000000000001'::uuid, '2025-12-01'::date),
        ('30000000-0000-0000-0000-000000000002'::uuid, '2025-12-01'::date),
        ('30000000-0000-0000-0000-000000000003'::uuid, '2025-12-01'::date),
        ('30000000-0000-0000-0000-000000000004'::uuid, '2025-12-01'::date),
        ('30000000-0000-0000-0000-000000000005'::uuid, '2025-12-01'::date),
        ('30000000-0000-0000-0000-000000000006'::uuid, '2025-12-01'::date),
        ('30000000-0000-0000-0000-000000000007'::uuid, '2026-01-01'::date),
        ('30000000-0000-0000-0000-000000000008'::uuid, '2026-02-01'::date),
        ('30000000-0000-0000-0000-000000000009'::uuid, '2026-03-01'::date),
        ('30000000-0000-0000-0000-000000000010'::uuid, '2025-12-01'::date),
        ('30000000-0000-0000-0000-000000000011'::uuid, '2026-02-01'::date),
        ('30000000-0000-0000-0000-000000000012'::uuid, '2026-02-01'::date),
        ('30000000-0000-0000-0000-000000000013'::uuid, '2026-03-01'::date),
        ('30000000-0000-0000-0000-000000000014'::uuid, '2026-05-01'::date),
        ('30000000-0000-0000-0000-000000000015'::uuid, '2026-05-01'::date)
    ) AS s(student_id, joined)
    JOIN users u        ON u.id = s.student_id
    JOIN first_pkg fp   ON fp.student_id = u.id
    JOIN LATERAL (
        -- history follows the course of the student's first package
        SELECT p.course_id
        FROM student_packages p
        WHERE p.student_id = fp.student_id
        ORDER BY p.purchased_at
        LIMIT 1
    ) fpc ON TRUE
    JOIN courses c      ON c.id = fpc.course_id
    CROSS JOIN LATERAL generate_series(s.joined, '2026-11-01'::date, '1 month') AS gs(m)
    WHERE gs.m < date_trunc('month', fp.first_date)
)
INSERT INTO payments (id, student_id, package_id, amount, method, description, status, paid_at, recorded_by, created_at, updated_at)
SELECT
    ('0a' || substr(md5('hist-' || h.student_id || '-' || to_char(h.month_start, 'YYYY-MM')), 3, 30))::uuid AS id,
    h.student_id,
    NULL,
    round(h.price * (0.95 + random() * 0.10) / 50) * 50                       AS amount,
    CASE
        WHEN r < 0.15 THEN 'cash'
        WHEN r < 0.25 THEN 'card'
        WHEN r < 0.30 THEN 'other'
        ELSE 'transfer'
    END                                                                        AS method,
    'ค่าเรียนรายเดือน ' || h.course_title || ' ('
        || (ARRAY['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
                  'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'])[EXTRACT(MONTH FROM h.month_start)::int]
        || ' ' || (EXTRACT(YEAR FROM h.month_start)::int + 543) || ')'          AS description,
    'paid'                                                                     AS status,
    (h.month_start + (2 + floor(random() * 25))::int * interval '1 day'
        + interval '1 hour' * (9 + floor(random() * 9))::int
        + interval '1 minute' * floor(random() * 60)::int)::timestamptz        AS paid_at,
    CASE WHEN random() < 0.8
         THEN '10000000-0000-0000-0000-000000000001'::uuid                     -- admin
         ELSE ('20000000-0000-0000-0000-00000000000'
               || (1 + floor(random() * 4))::int::text)::uuid                  -- a teacher
    END                                                                        AS recorded_by,
    NOW(), NOW()
FROM hist h
CROSS JOIN LATERAL (SELECT random() AS r) x
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2) One payment per existing package purchase (amount = package price).
-- ----------------------------------------------------------------------------
INSERT INTO payments (id, student_id, package_id, amount, method, description, status, paid_at, recorded_by, created_at, updated_at)
SELECT
    ('0b' || substr(md5('pkgpay-' || p.id::text), 3, 30))::uuid               AS id,
    p.student_id,
    p.id,
    c.price,
    CASE WHEN random() < 0.55 THEN 'transfer'
         WHEN random() < 0.65 THEN 'cash'
         WHEN random() < 0.85 THEN 'card'
         ELSE 'other' END                                                      AS method,
    'ซื้อแพ็กเกจ ' || total_sessions || ' ครั้ง — ' || c.title                AS description,
    'paid'                                                                     AS status,
    (p.purchased_at::date + interval '1 hour' * (10 + floor(random() * 8))::int
        + interval '1 minute' * floor(random() * 60)::int)::timestamptz        AS paid_at,
    CASE WHEN random() < 0.85
         THEN '10000000-0000-0000-0000-000000000001'::uuid
         ELSE ('20000000-0000-0000-0000-00000000000'
               || (1 + floor(random() * 4))::int::text)::uuid
    END                                                                        AS recorded_by,
    NOW(), NOW()
FROM student_packages p
JOIN courses c ON c.id = p.course_id
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3) Void a handful of historical payments for realism (~5% of monthly rows).
-- ----------------------------------------------------------------------------
UPDATE payments
SET status = 'voided',
    voided_at = paid_at + interval '1 day' * (1 + floor(random() * 5))::int,
    description = description || ' (ยกเลิก - โอนผิดบัญชี)',
    updated_at = NOW()
WHERE id IN (
    SELECT id FROM (
        SELECT id, row_number() OVER (ORDER BY paid_at) AS rn,
               count(*)    OVER ()                       AS total
        FROM payments
        WHERE package_id IS NULL AND status = 'paid'
    ) t
    WHERE rn % 19 = 7
)
AND status = 'paid';
