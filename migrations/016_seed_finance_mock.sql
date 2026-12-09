-- ============================================================================
-- Migration: 016_seed_finance_mock.sql
-- Description: Dev-only mock dataset that makes the FINANCE side alive and
--              consistent: school staff (users + full employee profiles +
--              salary history), a teacher enrolled as a salaried employee,
--              12 monthly payroll runs (2026) with payslips whose statutory
--              amounts are produced by an exact SQL replica of the Go engine
--              (backend/internal/service/payroll_tax.go computePaySlip),
--              teacher hourly payouts Jun–Oct + Dec 2026 (Nov is already
--              seeded by the app), and December 2026 tuition income.
--
-- Idempotency: every row uses a deterministic uuid ('<nn>' || substr(md5(key),3,30))
--              and ON CONFLICT DO NOTHING (or NOT EXISTS for tables without a
--              usable unique key). No random(), no NOW()-derived variance —
--              monthly variance comes only from abs(hashtext(md5('<fixed
--              key>'))) % <n>, which is stable across restarts (PostgreSQL 16
--              hashtext is unsalted).
--
-- ---------------------------------------------------------------------------
-- TAX / STATUTORY FORMULAS (mirror of payroll_tax.go, year 2026)
-- ---------------------------------------------------------------------------
--   ประกันสังคม ม.33  ssLimits(2026) = floor 1,650 / ceiling 17,500 / 5%
--       ss_base = trunc2( least( greatest(ssWage,1650), 17500 ) * 0.05 )
--       ssWage  = regular + OT + commission  (bonus & per-diem excluded)
--       => 875.00 per side whenever ssWage >= 17,500; lower wages are
--          proportional (e.g. แม่บ้าน 600–640, รปภ 575–615, ธุรการ Jan–Mar
--          800–825 because their wage is below the 17,500 ceiling).
--   กบช. กองทุนสำรองเลี้ยงชีพ  pvd = trunc2(ssWage * pvd_rate/100) each side
--       for manager / accountant / Krit (pvd_rate 5%), 0 for the rest.
--   ภ.ง.ด.1  (cumulative method, คำสั่งกรมสรรพากร ป.96/2543):
--       regular   = base + shift            (annualised as regular x 12)
--       special   = OT + commission + bonus + other   (YTD-cumulative)
--       expense   = min(50% of regular x 12, 100,000)
--       allowances= 60,000 (personal) + 10,500 (SS 17,500 x 5% x 12)
--                   + min(pvd_rate% x regular x 12, 10,000) + extra(=0)
--       NOTE: ExtraAllowances (แบบ ล.ย.01 spouse/children/parents/housing)
--       are stored on the profile but deliberately NOT deducted, because
--       PayrollService.Generate does not pass PaySlipInput.ExtraAllowances
--       today — regenerating a run must reproduce these seeded numbers.
--       The seeded ล.ย.01 values are ready for when the engine wires them.
--       bands     = first 150,000 exempt, then 5/10/15/20/25/30/35%
--       months 1-11:  tax = round2( trunc2(taxOn(reg12-after-deductions)/12)
--                                  + max(0, taxFull - taxFullPrev) )
--       month 12:     tax = round2( max(0, taxFull - YTD tax Jan-Nov) )  -- true-up
--   Integrity kept: total_earnings = base+OT+shift+commission+bonus+per_diem
--   +other ; total_deductions = ss_employee+pvd_employee+tax+other_deductions ;
--   net_pay = total_earnings - total_deductions ; ytd_earnings = Σ(base+shift)
--   of the year incl. current month (= amts.YTDRegular in code) ; ytd_tax =
--   Σ tax (= amts.YTDTax) ; period_index = run month.
--
--   Resulting tax per employee type (2026):
--     ผู้จัดการสาขา   622.91 x6 (Jan-Jun @40k) + 1,120.83 x5 (Jul-Nov @45k)
--                     + Dec true-up 8,608.39  = 17,950.00 / yr
--     ครูกฤต (40k)    622.91 x11 + Dec true-up 4,597.99 = 11,450.00 / yr
--     นักบัญชี (28k)   22.91 x11 + Dec true-up 1,422.99  =  1,675.00 / yr
--     ฝ่ายขาย 16.5k+comm, ธุรการ, แม่บ้าน, รปภ  0.00 (net taxable <= 150k)
--
--   Adaptations (dev-mock judgment calls):
--     - Hire dates all <= 2025-12-15 so every employee has all 12 slips.
--     - accountant PVD set to 5% => personal allowance includes the 10k PVD
--       layer, so monthly tax is 22.91 (with pvd 0 it would be ~64.58).
--     - attendance_logs only exist from 2026-11 on (003 seeds Nov..Jan);
--       Jun-Oct payout session counts fall back to a deterministic 60–130%
--       of the teacher's REAL November count; months WITH attendance
--       (Dec) use the real count. Krit is also payroll-salaried (position
--       ครูผู้สอนประจำ) while still receiving hourly payouts — the
--       double-comp story is intentional dev data.
--     - every November package already has its 011 payment row, so the two
--       December package payments reference two NEW packages purchased in
--       early December (still tied to real student_packages/courses rows).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Helpers replicating trunc2 / PIT bands from payroll_tax.go (dropped below).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION seed_mock_pit_tax(net numeric) RETURNS numeric AS $$
    SELECT CASE
        WHEN net <= 0        THEN 0
        WHEN net <= 150000   THEN 0
        WHEN net <= 300000   THEN (net - 150000) * 0.05
        WHEN net <= 500000   THEN 7500    + (net - 300000) * 0.10
        WHEN net <= 750000   THEN 27500   + (net - 500000) * 0.15
        WHEN net <= 1000000  THEN 65000   + (net - 750000) * 0.20
        WHEN net <= 2000000  THEN 165000  + (net - 1000000) * 0.25
        WHEN net <= 5000000  THEN 415000  + (net - 2000000) * 0.30
        ELSE                      1315000 + (net - 5000000) * 0.35
    END
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION seed_mock_trunc2(v numeric) RETURNS numeric AS $$
    SELECT floor(v * 100 + 0.000000001) / 100
$$ LANGUAGE sql IMMUTABLE;

-- ---------------------------------------------------------------------------
-- 1) STAFF USERS (role staff). Emails verified against the users table —
--    no collision with admin/teachers/students; bcrypt hash = dev 'password'.
-- ---------------------------------------------------------------------------
INSERT INTO users (id, email, password_hash, full_name, phone, role, specialty, is_active) VALUES
    (('40' || substr(md5('staff-mgr'),   3, 30))::uuid, 'wichai@musicschool.com',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'วิชัย มั่นคง',     '086-441-2301', 'staff', NULL, TRUE),
    (('40' || substr(md5('staff-acct'),  3, 30))::uuid, 'thanya@musicschool.com',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'ธนวรรณ ศรีสุข',   '082-198-4410', 'staff', NULL, TRUE),
    (('40' || substr(md5('staff-admin'), 3, 30))::uuid, 'suphaporn@musicschool.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'สุภาภรณ์ แก้วมณี', '092-874-3355', 'staff', NULL, TRUE),
    (('40' || substr(md5('staff-sales'), 3, 30))::uuid, 'jaturong@musicschool.com',  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'จตุพร แสงทอง',   '098-255-6617', 'staff', NULL, TRUE),
    (('40' || substr(md5('staff-hk'),    3, 30))::uuid, 'boonmee@musicschool.com',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'บุญมี แก้วใส',    '063-918-2274', 'staff', NULL, TRUE),
    (('40' || substr(md5('staff-sec'),   3, 30))::uuid, 'piyasak@musicschool.com',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'พิศักดิ์ บุญเรือง', '085-602-3390', 'staff', NULL, TRUE)
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2) Position for the salaried teacher + employee profiles (staff & Krit)
--    with full personal data (015 fields). Positions joined BY NAME.
-- ---------------------------------------------------------------------------
INSERT INTO positions (name, description)
VALUES ('ครูผู้สอนประจำ', 'ครูประจำโรงเรียน — เงินเดือน + ค่าสอนรายคาบ')
ON CONFLICT (name) DO NOTHING;

INSERT INTO employee_profiles (
    id, user_id, position_id, hire_date, base_salary, employment_type,
    pvd_rate, insured, bank_name, bank_account, notes,
    dep_spouse, dep_children, dep_parents,
    allow_housing, allow_insurance, allow_education, allow_other,
    national_id, birth_date, gender,
    address, subdistrict, district, province, postal_code,
    emergency_name, emergency_phone, emergency_relationship
)
SELECT
    ('41' || substr(md5('emp-' || e.k), 3, 30))::uuid,
    u.id, p.id,
    e.hire_date, e.base_salary, e.employment_type, e.pvd_rate, TRUE,
    e.bank_name, e.bank_account, 'ข้อมูลทดลอง development (seed 016)',
    e.dep_spouse, e.dep_children, e.dep_parents,
    e.allow_housing, 0, 0, 0,
    e.national_id, e.birth_date, e.gender,
    e.address, e.subdistrict, e.district, e.province, e.postal_code,
    e.emg_name, e.emg_phone, e.emg_rel
FROM (VALUES
    ('mgr', 'wichai@musicschool.com', 'ผู้จัดการสาขา',
        '2025-06-16'::date, 45000::numeric, 'full_time', 5::numeric,
        'กสิกรไทย', '012-3-45678-9', 0, 0, 0, 0::numeric,
        '1101400234511', '1985-03-12'::date, 'male',
        '99/21 ซอยลาดพร้าว 71 ถนนลาดพร้าว', 'ลาดพร้าว', 'เขตลาดพร้าว', 'กรุงเทพมหานคร', '10230',
        'สมหญิง มั่นคง', '086-441-2302', 'ภรรยา'),
    ('acct', 'thanya@musicschool.com', 'นักบัญชี / การเงิน',
        '2025-08-01'::date, 28000::numeric, 'full_time', 5::numeric,
        'ไทยพาณิชย์', '405-2-88765-1', 1, 1, 0, 60000::numeric,      -- ล.ย.01: สามี+บุตร 1, ค่าเช่าบ้าน 60k/yr
        '1103500987652', '1990-07-24'::date, 'female',
        '24/8 ซอยรัชดาภิเษก 32 ถนนรัชดาภิเษก', 'จันทรเกษม', 'เขตจตุจักร', 'กรุงเทพมหานคร', '10900',
        'ณัฐพล ศรีสุข', '082-198-4411', 'พี่ชาย'),
    ('admin', 'suphaporn@musicschool.com', 'เจ้าหน้าที่ธุรการ',
        '2025-10-01'::date, 18000::numeric, 'full_time', 0::numeric,
        'กรุงไทย', '150-1-23456-6', 0, 0, 2, 0::numeric,             -- ล.ย.01: พ่อแม่ 2
        '1104100556673', '1996-11-02'::date, 'female',
        '15/39 ซอยรามอินทรา 21', 'ท่าแร้ง', 'เขตบางเขน', 'กรุงเทพมหานคร', '10220',
        'มาลี แก้วมณี', '092-874-3356', 'มารดา'),
    ('sales', 'jaturong@musicschool.com', 'ฝ่ายขายและการตลาด',
        '2025-11-03'::date, 16500::numeric, 'part_time', 0::numeric,
        'กรุงเทพ', '772-4-12345-3', 0, 0, 0, 0::numeric,
        '1101800778894', '1994-05-30'::date, 'male',
        '501/7 คอนโดลุมพินี แจ้งวัฒนะ', 'ตลาดบาง', 'เขตหลักสี่', 'กรุงเทพมหานคร', '10210',
        'พรทิพย์ แสงทอง', '098-255-6618', 'ภรรยา'),
    ('hk', 'boonmee@musicschool.com', 'แม่บ้าน',
        '2025-07-01'::date, 12000::numeric, 'contract', 0::numeric,
        'กสิกรไทย', '274-8-65432-1', 0, 0, 0, 0::numeric,
        '1102200112235', '1979-01-18'::date, 'female',
        '12/5 ซอยนวมินทร์ 42', 'คลองกุ่ม', 'เขตบึงกุ่ม', 'กรุงเทพมหานคร', '10240',
        'สมพร แก้วใส', '063-918-2275', 'สามี'),
    ('sec', 'piyasak@musicschool.com', 'รักษาความปลอดภัย',
        '2025-12-15'::date, 11500::numeric, 'contract', 0::numeric,
        'ทหารไทยธนชาต', '051-2-77889-4', 0, 0, 0, 0::numeric,
        '1100900334456', '1982-09-08'::date, 'male',
        '7/14 ซอยอ่อนนุช 17', 'อ่อนนุช', 'เขตสวนหลวง', 'กรุงเทพมหานคร', '10250',
        'จินดา บุญเรือง', '085-602-3391', 'ภรรยา'),
    ('krit', 'krit@musicschool.com', 'ครูผู้สอนประจำ',
        '2025-06-01'::date, 40000::numeric, 'full_time', 5::numeric,
        'ไทยพาณิชย์', '315-2-99887-0', 0, 0, 0, 0::numeric,
        '1101000445567', '1993-02-14'::date, 'male',
        '88/123 ซอยพหลโยธิน 34', 'เสนานิคม', 'เขตจตุจักร', 'กรุงเทพมหานคร', '10900',
        'สายพิณ สายกีตาร์', '081-222-1009', 'มารดา')
) AS e(k, email, pos, hire_date, base_salary, employment_type, pvd_rate,
       bank_name, bank_account, dep_spouse, dep_children, dep_parents, allow_housing,
       national_id, birth_date, gender,
       address, subdistrict, district, province, postal_code,
       emg_name, emg_phone, emg_rel)
JOIN users u     ON u.email = e.email
JOIN positions p ON p.name  = e.pos
ON CONFLICT (user_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3) Salary history (effective-dated, feeds the monthly base on slips).
--    No unique constraint on this table -> guarded with NOT EXISTS.
-- ---------------------------------------------------------------------------
INSERT INTO employee_salary_history (id, user_id, base_salary, effective_from, reason, changed_by)
SELECT
    ('42' || substr(md5('salary-' || e.k || '-' || e.eff::text), 3, 30))::uuid,
    u.id, e.amt, e.eff, e.reason,
    '10000000-0000-0000-0000-000000000001'::uuid
FROM (VALUES
    ('mgr',   'wichai@musicschool.com',    38000::numeric, '2025-06-16'::date, 'ข้อมูลเริ่มต้น'),
    ('mgr',   'wichai@musicschool.com',    40000::numeric, '2026-01-01'::date, 'ปรับประจำปี'),
    ('mgr',   'wichai@musicschool.com',    45000::numeric, '2026-07-01'::date, 'ปรับประจำปี'),
    ('acct',  'thanya@musicschool.com',    28000::numeric, '2025-08-01'::date, 'ข้อมูลเริ่มต้น'),
    ('admin', 'suphaporn@musicschool.com', 16000::numeric, '2025-10-01'::date, 'ข้อมูลเริ่มต้น'),
    ('admin', 'suphaporn@musicschool.com', 18000::numeric, '2026-04-01'::date, 'ผ่านทดลองงาน'),
    ('sales', 'jaturong@musicschool.com',  16500::numeric, '2025-11-03'::date, 'ข้อมูลเริ่มต้น'),
    ('hk',    'boonmee@musicschool.com',   12000::numeric, '2025-07-01'::date, 'ข้อมูลเริ่มต้น'),
    ('sec',   'piyasak@musicschool.com',   11500::numeric, '2025-12-15'::date, 'ข้อมูลเริ่มต้น'),
    ('krit',  'krit@musicschool.com',      40000::numeric, '2025-06-01'::date, 'ข้อมูลเริ่มต้น')
) AS e(k, email, amt, eff, reason)
JOIN users u ON u.email = e.email
WHERE NOT EXISTS (
    SELECT 1 FROM employee_salary_history h
    WHERE h.user_id = u.id AND h.effective_from = e.eff
);

-- ---------------------------------------------------------------------------
-- 4) Payroll runs 2026-01..2026-12 (pay date = 25th). Jan–Nov paid
--    (approved_at + paid_at), Dec approved awaiting transfer confirmation.
-- ---------------------------------------------------------------------------
INSERT INTO payroll_runs (id, period_year, period_month, pay_date, status, note, created_by, approved_at, paid_at)
SELECT
    ('50' || substr(md5('prun-2026-' || m), 3, 30))::uuid,
    2026, m,
    ('2026-' || lpad(m::text, 2, '0') || '-25')::date,
    CASE WHEN m < 12 THEN 'paid' ELSE 'approved' END,
    CASE WHEN m = 12 THEN 'รอบ ธ.ค. รอยืนยันการจ่าย' END,
    '10000000-0000-0000-0000-000000000001'::uuid,
    ('2026-' || lpad(m::text, 2, '0') || '-23 09:00:00+07')::timestamptz,
    CASE WHEN m < 12
         THEN ('2026-' || lpad(m::text, 2, '0') || '-25 10:00:00+07')::timestamptz END
FROM generate_series(1, 12) AS m
ON CONFLICT (period_year, period_month) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 5) Payslips: 12 runs x 7 employees, computed by the SQL replica of
--    computePaySlip (see header). Components:
--      base   from salary HISTORY effective that month
--      shift  ธุรการ 0..500 | ot แม่บ้าน/รปภ 0..800 | commission ขาย 1000..4000
--      per_diem ขาย 1500..3000 in ~1/3 of months (ม.42(1): not taxed, not SS)
--      bonus  = one month base in Dec for the 4 full_time (permanent) staff
--      other_earnings / other_deductions = 0
-- ---------------------------------------------------------------------------
WITH c1 AS (
    -- pass 1: base per salary history + deterministic variable components
    SELECT
        e.k, e.email, e.pvd_rate, mm.m,
        CASE WHEN e.k = 'mgr'   THEN CASE WHEN mm.m <= 6 THEN 40000 ELSE 45000 END
             WHEN e.k = 'admin' THEN CASE WHEN mm.m <= 3 THEN 16000 ELSE 18000 END
             ELSE e.constant_base END AS base,
        CASE WHEN e.k = 'admin'
             THEN (abs(hashtext(md5('payvar-shift-' || mm.m::text))) % 6) * 100
             ELSE 0 END AS shift,
        CASE WHEN e.k IN ('hk', 'sec')
             THEN (abs(hashtext(md5('payvar-ot-' || e.k || '-' || mm.m::text))) % 5) * 200
             ELSE 0 END AS ot,
        CASE WHEN e.k = 'sales'
             THEN 1000 + (abs(hashtext(md5('payvar-comm-' || mm.m::text))) % 7) * 500
             ELSE 0 END AS comm,
        CASE WHEN e.k = 'sales'
                  AND abs(hashtext(md5('payvar-pd-' || mm.m::text))) % 4 = 0
             THEN 1500 + (abs(hashtext(md5('payvar-pd2-' || mm.m::text))) % 4) * 500
             ELSE 0 END AS pd,
        CASE WHEN mm.m = 12 AND e.permanent
             THEN CASE e.k WHEN 'mgr' THEN 45000 WHEN 'acct' THEN 28000
                           WHEN 'admin' THEN 18000 ELSE 40000 END
             ELSE 0 END AS bonus
    FROM (VALUES
        ('mgr',   'wichai@musicschool.com',    45000::numeric, 5::numeric, TRUE),
        ('acct',  'thanya@musicschool.com',    28000::numeric, 5::numeric, TRUE),
        ('admin', 'suphaporn@musicschool.com', 18000::numeric, 0::numeric, TRUE),
        ('sales', 'jaturong@musicschool.com',  16500::numeric, 0::numeric, FALSE),
        ('hk',    'boonmee@musicschool.com',   12000::numeric, 0::numeric, FALSE),
        ('sec',   'piyasak@musicschool.com',   11500::numeric, 0::numeric, FALSE),
        ('krit',  'krit@musicschool.com',      40000::numeric, 5::numeric, TRUE)
    ) AS e(k, email, constant_base, pvd_rate, permanent)
    CROSS JOIN generate_series(1, 12) AS mm(m)
),
c2 AS (
    -- pass 2: engine groupings + social security / PVD
    SELECT c1.*,
        (c1.base + c1.shift)           AS regular,   -- annualised in the PIT formula
        (c1.ot + c1.comm + c1.bonus)   AS special,   -- YTD-cumulative in the PIT formula
        seed_mock_trunc2(least(greatest(c1.base + c1.shift + c1.ot + c1.comm, 1650), 17500) * 0.05) AS ss,
        CASE WHEN c1.pvd_rate > 0
             THEN seed_mock_trunc2((c1.base + c1.shift + c1.ot + c1.comm) * c1.pvd_rate / 100)
             ELSE 0 END AS pvd,
        SUM(c1.ot + c1.comm + c1.bonus) OVER (PARTITION BY c1.k ORDER BY c1.m) AS cums,
        (c1.base + c1.shift + c1.ot + c1.comm + c1.bonus + c1.pd) AS te
    FROM c1
),
c3 AS (
    -- pass 3: cumulative-withholding pieces (baseMonthly, taxFull, taxFullPrev)
    SELECT c2.*,
        seed_mock_trunc2(seed_mock_pit_tax(greatest(0, c2.regular * 12
            - least(c2.regular * 12 * 0.5, 100000)
            - (60000 + 10500 + least(c2.pvd_rate / 100 * c2.regular * 12, 10000)))) / 12) AS bm,
        seed_mock_pit_tax(greatest(0, c2.regular * 12 + c2.cums
            - least(c2.regular * 12 * 0.5, 100000)
            - (60000 + 10500 + least(c2.pvd_rate / 100 * c2.regular * 12, 10000)))) AS tf,
        seed_mock_pit_tax(greatest(0, c2.regular * 12 + (c2.cums - c2.special)
            - least(c2.regular * 12 * 0.5, 100000)
            - (60000 + 10500 + least(c2.pvd_rate / 100 * c2.regular * 12, 10000)))) AS tfp
    FROM c2
),
c4 AS (
    SELECT c3.*,
        CASE WHEN c3.m < 12
             THEN round((c3.bm + greatest(0, c3.tf - c3.tfp)) * 100) / 100
        END AS taxpre
    FROM c3
),
c5 AS (
    -- pass 4: December true-up = taxFull(Dec) - YTD tax Jan..Nov
    SELECT c4.*,
        CASE WHEN c4.m < 12 THEN c4.taxpre
             ELSE round(greatest(0, c4.tf - COALESCE(SUM(c4.taxpre) OVER (
                      PARTITION BY c4.k ORDER BY c4.m
                      ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0)) * 100) / 100
        END AS tax
    FROM c4
)
INSERT INTO payslips (
    id, run_id, employee_id,
    base_salary, overtime, shift_allowance, commission, bonus, per_diem, other_earnings,
    total_earnings, ss_employee, pvd_employee, tax_amount, other_deductions,
    total_deductions, net_pay, ss_employer, pvd_employer,
    ytd_earnings, ytd_tax, period_index, note
)
SELECT
    ('51' || substr(md5('pslip-' || f.k || '-' || f.m), 3, 30))::uuid,
    ('50' || substr(md5('prun-2026-' || f.m), 3, 30))::uuid,
    u.id,
    round(f.base, 2), round(f.ot, 2), round(f.shift, 2), round(f.comm, 2),
    round(f.bonus, 2), round(f.pd, 2), 0,
    round(f.te, 2), round(f.ss, 2), round(f.pvd, 2), round(f.tax, 2), 0,
    round(f.ss + f.pvd + f.tax, 2),                    -- total_deductions
    round(f.te - (f.ss + f.pvd + f.tax), 2),           -- net_pay
    round(f.ss, 2), round(f.pvd, 2),                   -- employer mirrors employee
    round(SUM(f.regular) OVER (PARTITION BY f.k ORDER BY f.m), 2),  -- ytd_earnings (= amts.YTDRegular)
    round(SUM(f.tax)     OVER (PARTITION BY f.k ORDER BY f.m), 2),  -- ytd_tax      (= amts.YTDTax)
    f.m,
    CASE WHEN f.bonus > 0 THEN 'โบนัสประจำปี' END
FROM c5 f
JOIN users u ON u.email = f.email
ON CONFLICT (run_id, employee_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 6) Teacher payouts Jun–Oct (paid, rate 400 Jun–Jul then 450) + Dec
--    (pending) for the 4 seeded teachers. Sessions = real attendance
--    (present/late) for months that have it; otherwise a deterministic
--    60–130% of the teacher's November attendance count (see header).
-- ---------------------------------------------------------------------------
INSERT INTO teacher_payouts (id, teacher_id, period_from, period_to, sessions_count,
                            rate_per_session, amount, status, paid_at, note, recorded_by)
SELECT
    ('0f' || substr(md5('tpay-' || u.id::text || '-' || tm.m), 3, 30))::uuid,
    u.id, tm.pfrom, tm.pto, x.sess, tm.rate, round(x.sess * tm.rate, 2), tm.st,
    CASE WHEN tm.st = 'paid'
         THEN (tm.pto + interval '3 days' + interval '10 hours')::timestamptz END,
    CASE WHEN tm.st = 'pending' THEN 'รอบ ธ.ค. รอสรุปยอดสิ้นเดือน' END,
    '10000000-0000-0000-0000-000000000001'::uuid
FROM users u
CROSS JOIN (VALUES
    (6,  '2026-06-01'::date, '2026-06-30'::date, 400::numeric, 'paid'),
    (7,  '2026-07-01'::date, '2026-07-31'::date, 400::numeric, 'paid'),
    (8,  '2026-08-01'::date, '2026-08-31'::date, 450::numeric, 'paid'),
    (9,  '2026-09-01'::date, '2026-09-30'::date, 450::numeric, 'paid'),
    (10, '2026-10-01'::date, '2026-10-31'::date, 450::numeric, 'paid'),
    (12, '2026-12-01'::date, '2026-12-31'::date, 450::numeric, 'pending')
) AS tm(m, pfrom, pto, rate, st)
LEFT JOIN LATERAL (
    SELECT count(*) AS c
    FROM attendance_logs a
    JOIN schedules s ON s.id = a.schedule_id
    WHERE a.teacher_id = u.id
      AND s.scheduled_date BETWEEN tm.pfrom AND tm.pto
      AND a.status IN ('present', 'late')
) AS att ON TRUE
LEFT JOIN LATERAL (
    SELECT count(*) AS c
    FROM attendance_logs a
    JOIN schedules s ON s.id = a.schedule_id
    WHERE a.teacher_id = u.id
      AND s.scheduled_date BETWEEN '2026-11-01' AND '2026-11-30'
      AND a.status IN ('present', 'late')
) AS nov ON TRUE
CROSS JOIN LATERAL (
    SELECT CASE WHEN att.c > 0 THEN att.c::int
                ELSE greatest(1, floor(COALESCE(nov.c, 0)
                     * (60 + abs(hashtext(md5('tpay-fb-' || u.id::text || '-' || tm.m::text))) % 71)
                     / 100.0)::int)
           END AS sess
) AS x
WHERE u.role = 'teacher' AND u.is_active AND x.sess > 0
ON CONFLICT (teacher_id, period_from, period_to) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 7) December 2026 income: two NEW package purchases (keeps package payment
--    rows 1:1) + six payments: 3 monthly tuition (transfer/cash/card),
--    2 package payments (transfer, amount = courses.price), 1 voided
--    duplicate transfer. recorded_by = admin.
-- ---------------------------------------------------------------------------
INSERT INTO student_packages (id, student_id, course_id, total_sessions, remaining_sessions,
                              purchased_at, expires_at, status)
VALUES
    (('5c' || substr(md5('dec2026-pkg-khao'), 3, 30))::uuid,
     '30000000-0000-0000-0000-000000000002'::uuid, '40000000-0000-0000-0000-000000000005'::uuid,
     12, 11, '2026-12-05 10:00:00+07', '2027-04-05 23:59:59+07', 'active'),
    (('5c' || substr(md5('dec2026-pkg-prou'), 3, 30))::uuid,
     '30000000-0000-0000-0000-000000000005'::uuid, '40000000-0000-0000-0000-000000000004'::uuid,
     10, 9, '2026-12-08 11:30:00+07', '2027-04-08 23:59:59+07', 'active')
ON CONFLICT (id) DO NOTHING;

WITH r(k, student_id, pkg_id, amount, method, descr, status, paid_at, voided_at) AS (VALUES
    ('tui1', '30000000-0000-0000-0000-000000000001'::uuid, NULL::uuid, 6500::numeric, 'transfer',
        'ค่าเรียนรายเดือน Classical & Pop Piano พื้นฐาน (ธันวาคม 2569)', 'paid',
        '2026-12-02 11:20:00+07'::timestamptz, NULL::timestamptz),
    ('tui2', '30000000-0000-0000-0000-000000000003'::uuid, NULL::uuid, 6000::numeric, 'cash',
        'ค่าเรียนรายเดือน Acoustic Guitar Fingerstyle (ธันวาคม 2569)', 'paid',
        '2026-12-03 16:45:00+07'::timestamptz, NULL::timestamptz),
    ('tui3', '30000000-0000-0000-0000-000000000004'::uuid, NULL::uuid, 6500::numeric, 'card',
        'ค่าเรียนรายเดือน Classical & Pop Piano พื้นฐาน (ธันวาคม 2569)', 'paid',
        '2026-12-07 09:15:00+07'::timestamptz, NULL::timestamptz),
    ('pkga', '30000000-0000-0000-0000-000000000002'::uuid,
        ('5c' || substr(md5('dec2026-pkg-khao'), 3, 30))::uuid, NULL::numeric, 'transfer',
        'ซื้อแพ็กเกจ 12 ครั้ง — Jazz & Pop Piano Grade 3+', 'paid',
        '2026-12-05 10:10:00+07'::timestamptz, NULL::timestamptz),
    ('pkgb', '30000000-0000-0000-0000-000000000005'::uuid,
        ('5c' || substr(md5('dec2026-pkg-prou'), 3, 30))::uuid, NULL::numeric, 'transfer',
        'ซื้อแพ็กเกจ 10 ครั้ง — Pop & Band Drum Grooves', 'paid',
        '2026-12-08 11:40:00+07'::timestamptz, NULL::timestamptz),
    ('pkgbdup', '30000000-0000-0000-0000-000000000005'::uuid,
        ('5c' || substr(md5('dec2026-pkg-prou'), 3, 30))::uuid, NULL::numeric, 'transfer',
        'ซื้อแพ็กเกจ 10 ครั้ง — Pop & Band Drum Grooves (ยกเลิก - โอนซ้ำ)', 'voided',
        '2026-12-08 11:38:00+07'::timestamptz, '2026-12-09 10:05:00+07'::timestamptz)
)
INSERT INTO payments (id, student_id, package_id, amount, method, description, status,
                      paid_at, voided_at, recorded_by, created_at, updated_at)
SELECT
    ('0e' || substr(md5('dec2026-pay-' || r.k), 3, 30))::uuid,
    r.student_id,
    r.pkg_id,
    COALESCE(r.amount,
        (SELECT c.price FROM courses c
          JOIN student_packages sp ON sp.course_id = c.id
         WHERE sp.id = r.pkg_id)),
    r.method, r.descr, r.status, r.paid_at, r.voided_at,
    '10000000-0000-0000-0000-000000000001'::uuid, NOW(), NOW()
FROM r
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Correction (appended after first apply): the Dec run was approved mid-month
-- so its approved_at is not in the future relative to the mock "today"
-- (early Dec 2026, see the December payments below). Idempotent update.
-- ---------------------------------------------------------------------------
UPDATE payroll_runs
SET approved_at = '2026-12-08 09:00:00+07'::timestamptz, updated_at = NOW()
WHERE period_year = 2026 AND period_month = 12 AND status = 'approved'
  AND approved_at > '2026-12-09 00:00:00+07'::timestamptz;

-- ---------------------------------------------------------------------------
-- Clean up the seed-only helpers.
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS seed_mock_pit_tax(numeric);
DROP FUNCTION IF EXISTS seed_mock_trunc2(numeric);
