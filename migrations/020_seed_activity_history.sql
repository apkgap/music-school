-- ============================================================================
-- Migration: 020_seed_activity_history.sql
-- Description: Dev-only — spread teaching activity across the twelve months
--              before the existing Nov-2026 window (1 Dec 2025 .. 31 Oct 2026)
--              so the analytics calendar heatmap, class-density matrix and
--              enrolment/renewal charts show a realistic full year instead of
--              a three-month spike. Phase 1 plants monthly package purchases
--              (new signups staggered by join month, then renewals); phase 2
--              generates at most one lesson per teacher per day referencing
--              those packages (teacher exclusion constraint safe; room_id left
--              NULL so the room constraint is skipped). Deterministic md5 ids
--              + ON CONFLICT DO NOTHING make this idempotent and re-runnable.
-- ============================================================================

-- Phase 1: package purchases across the window.
DO $$
DECLARE
    m DATE;
    s INT;
    h BIGINT;
    mi INT;
    join_month INT[] := ARRAY[1,1,1,1,1,1,1,1,1,4,4,4,7,7,10];
    stu UUID;
    cur UUID;
    month_idx INT := 0;
BEGIN
    FOR m IN SELECT gs::date FROM generate_series('2025-12-01'::date, '2026-10-01'::date, '1 month') gs
    LOOP
        month_idx := month_idx + 1;
        FOR s IN 1..15 LOOP
            CONTINUE WHEN month_idx < join_month[s];
            h := ('x' || substr(md5('histpkg2-' || m || '-' || s), 1, 8))::bit(32)::bigint;
            IF h < 0 THEN h := -h; END IF;
            CONTINUE WHEN (h % 100) >= 78;
            stu := ('30000000-0000-0000-0000-' || LPAD(s::text, 12, '0'))::uuid;
            cur := (SELECT id FROM courses WHERE is_active ORDER BY id OFFSET ((s + month_idx) % 6) LIMIT 1);
            INSERT INTO student_packages (id, student_id, course_id, total_sessions, remaining_sessions,
                                          purchased_at, expires_at, status, created_at, updated_at)
            VALUES (('e4' || substr(md5('histpkg2-' || m || '-' || s), 3, 30))::uuid,
                    stu, cur, 8 + (h % 4), 2 + (h % 8),
                    m + ((1 + h % 26) || ' days')::interval + make_time(10, (h % 50)::int, 0),
                    m + interval '6 months', 'active',
                    m + ((1 + h % 26) || ' days')::interval, NOW())
            ON CONFLICT (id) DO NOTHING;
        END LOOP;
    END LOOP;
END $$;

-- Phase 2: one lesson per teacher per day, tied to an existing package.
DO $$
DECLARE
    ti INT;
    d DATE;
    dow INT;
    h BIGINT;
    sch_id UUID;
    enr_id UUID;
    pkg RECORD;
    teacher_uuids UUID[] := ARRAY[
        '20000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-000000000002',
        '20000000-0000-0000-0000-000000000003',
        '20000000-0000-0000-0000-000000000004'
    ];
    teacher_instr TEXT[] := ARRAY['Piano', 'Guitar', 'Vocal', 'Drum'];
    hour_plan INT[] := ARRAY[10, 12, 14, 9];
    st_status TEXT;
    att_status TEXT;
BEGIN
    FOR ti IN 1..4 LOOP
        FOR d IN SELECT gs::date FROM generate_series('2025-12-01'::date, '2026-10-31'::date, '1 day') gs
        LOOP
            dow := EXTRACT(DOW FROM d)::int;
            CONTINUE WHEN dow = 0;
            CONTINUE WHEN (dow + ti) % 5 = 0;
            IF EXTRACT(MONTH FROM d) = 12 AND EXTRACT(DAY FROM d) >= 26 AND ti % 2 = 0 THEN
                CONTINUE;
            END IF;

            h := ('x' || substr(md5('histsch2-' || d || '-' || ti), 1, 8))::bit(32)::bigint;
            IF h < 0 THEN h := -h; END IF;

            SELECT p.id AS pkg_id, p.student_id, p.course_id
              INTO pkg
              FROM student_packages p
              JOIN courses c ON c.id = p.course_id
             WHERE c.instrument = teacher_instr[ti]
               AND p.purchased_at::date <= d
             ORDER BY md5(p.id::text || d::text || ti::text)
             LIMIT 1;
            CONTINUE WHEN pkg.pkg_id IS NULL;

            sch_id := ('e5' || substr(md5('histsch2-' || d || '-' || ti || '-' || pkg.pkg_id), 3, 30))::uuid;
            st_status := 'completed';
            IF h % 40 = 7 THEN st_status := 'cancelled'; END IF;

            INSERT INTO schedules (id, class_type, max_students, title, teacher_id, course_id,
                                   scheduled_date, start_time, end_time, room, status, notes, created_at, updated_at)
            VALUES (sch_id, 'private', 1, NULL, teacher_uuids[ti], pkg.course_id, d,
                    make_time(hour_plan[ti], 0, 0), make_time(hour_plan[ti] + 1, 0, 0),
                    teacher_instr[ti] || ' Room', st_status,
                    'ตารางเรียนย้อนหลัง (ข้อมูลสาธิต)',
                    d - interval '20 days', d)
            ON CONFLICT (id) DO NOTHING;

            CONTINUE WHEN st_status = 'cancelled';

            enr_id := ('e6' || substr(md5('histenr2-' || d || '-' || ti || '-' || pkg.pkg_id), 3, 30))::uuid;
            INSERT INTO schedule_enrollments (id, schedule_id, student_id, student_package_id, status, created_at, updated_at)
            VALUES (enr_id, sch_id, pkg.student_id, pkg.pkg_id, 'enrolled', d - interval '20 days', d)
            ON CONFLICT (schedule_id, student_id) DO NOTHING;

            att_status := CASE (h % 100)
                WHEN 0 THEN 'absent' WHEN 1 THEN 'absent' WHEN 2 THEN 'excused'
                WHEN 3 THEN 'late' WHEN 4 THEN 'late' WHEN 5 THEN 'late'
                ELSE 'present'
            END;

            INSERT INTO attendance_logs (id, schedule_id, enrollment_id, student_id, teacher_id,
                                         status, session_deducted, checked_in_at, remarks, created_at, updated_at)
            VALUES (('e7' || substr(md5('histatt2-' || d || '-' || ti || '-' || pkg.pkg_id), 3, 30))::uuid,
                    sch_id, enr_id, pkg.student_id, teacher_uuids[ti],
                    att_status, (att_status IN ('present', 'late')),
                    d + make_time(hour_plan[ti], (h % 15)::int, 0),
                    NULL, d, d)
            ON CONFLICT (schedule_id, student_id) DO NOTHING;
        END LOOP;
    END LOOP;
END $$;
