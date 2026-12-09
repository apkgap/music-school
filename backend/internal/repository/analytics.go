package repository

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"music-school-backend/internal/model"
)

// AnalyticsRepository runs aggregate queries for the performance dashboards.
type AnalyticsRepository struct {
	pool *pgxpool.Pool
}

// NewAnalyticsRepository constructs an AnalyticsRepository.
func NewAnalyticsRepository(pool *pgxpool.Pool) *AnalyticsRepository {
	return &AnalyticsRepository{pool: pool}
}

// StudentAge returns the whole-year age of every student that has a profile
// plus the account's active flag; ok is false when no birth_date exists.
type StudentAgeRow struct {
	Age     int
	Active  bool
	HasBD   bool
}

func (r *AnalyticsRepository) StudentAges(ctx context.Context) ([]StudentAgeRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT
			CASE WHEN sp.birth_date IS NULL THEN -1
			     ELSE EXTRACT(YEAR FROM age(sp.birth_date))::int END,
			u.is_active
		FROM users u
		LEFT JOIN student_profiles sp ON sp.user_id = u.id
		WHERE u.role = 'student'
	`)
	if err != nil {
		return nil, fmt.Errorf("student ages: %w", err)
	}
	defer rows.Close()
	out := make([]StudentAgeRow, 0)
	for rows.Next() {
		var a int
		var active bool
		if err := rows.Scan(&a, &active); err != nil {
			return nil, fmt.Errorf("scan student age: %w", err)
		}
		out = append(out, StudentAgeRow{Age: a, Active: active, HasBD: a >= 0})
	}
	return out, rows.Err()
}

// AgeBucketRow is one raw student age band before label shaping: Group is the
// band key "1".."5" (see service.studentAgeBands).
type AgeBucketRow struct {
	Group      string
	Count      int
	Instrument *string
}

// StudentAgeGroups buckets students that have a birth date into the dashboard
// age bands and finds each band's dominant instrument.
func (r *AnalyticsRepository) StudentAgeGroups(ctx context.Context) ([]AgeBucketRow, error) {
	const q = `
		WITH a AS (
			SELECT u.id,
			       CASE WHEN EXTRACT(YEAR FROM age(sp.birth_date))::int <= 6 THEN '1'
			            WHEN EXTRACT(YEAR FROM age(sp.birth_date))::int <= 12 THEN '2'
			            WHEN EXTRACT(YEAR FROM age(sp.birth_date))::int <= 18 THEN '3'
			            WHEN EXTRACT(YEAR FROM age(sp.birth_date))::int <= 25 THEN '4'
			            ELSE '5' END grp
			FROM student_profiles sp
			JOIN users u ON u.id = sp.user_id
			WHERE u.role = 'student' AND sp.birth_date IS NOT NULL
		),
		g AS (
			SELECT grp, COUNT(*)::int cnt FROM a GROUP BY grp
		),
		gi AS (
			SELECT a.grp, c.instrument, COUNT(*)::int n
			FROM a
			JOIN student_packages p ON p.student_id = a.id AND p.status <> 'cancelled'
			JOIN courses c ON c.id = p.course_id
			GROUP BY a.grp, c.instrument
		)
		SELECT g.grp, g.cnt, top.instrument
		FROM g
		LEFT JOIN LATERAL (
			SELECT instrument FROM gi WHERE gi.grp = g.grp
			ORDER BY n DESC, instrument LIMIT 1
		) top ON TRUE
		ORDER BY g.grp
	`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("student age groups: %w", err)
	}
	defer rows.Close()
	out := make([]AgeBucketRow, 0, 5)
	for rows.Next() {
		var g AgeBucketRow
		if err := rows.Scan(&g.Group, &g.Count, &g.Instrument); err != nil {
			return nil, fmt.Errorf("scan student age group: %w", err)
		}
		out = append(out, g)
	}
	return out, rows.Err()
}

func (r *AnalyticsRepository) studentCounts(ctx context.Context, sql string, args ...any) ([]model.KeyCount, error) {
	rows, err := r.pool.Query(ctx, sql, args...)
	if err != nil {
		return nil, fmt.Errorf("student counts: %w", err)
	}
	defer rows.Close()
	out := make([]model.KeyCount, 0)
	for rows.Next() {
		var kc model.KeyCount
		if err := rows.Scan(&kc.Key, &kc.Count); err != nil {
			return nil, fmt.Errorf("scan student counts: %w", err)
		}
		out = append(out, kc)
	}
	return out, rows.Err()
}

// StudentGenders groups active profiles by gender.
func (r *AnalyticsRepository) StudentGenders(ctx context.Context) ([]model.KeyCount, error) {
	return r.studentCounts(ctx, `
		SELECT sp.gender, COUNT(*)::int
		FROM student_profiles sp
		JOIN users u ON u.id = sp.user_id
		WHERE u.role = 'student'
		GROUP BY sp.gender
	`)
}

// StudentTiers groups profiles by tier (untiered counted as "-").
func (r *AnalyticsRepository) StudentTiers(ctx context.Context) ([]model.KeyCount, error) {
	return r.studentCounts(ctx, `
		SELECT COALESCE(sp.tier, '-'), COUNT(*)::int
		FROM student_profiles sp
		JOIN users u ON u.id = sp.user_id
		WHERE u.role = 'student'
		GROUP BY COALESCE(sp.tier, '-')
	`)
}

// StudentNewByMonth counts student accounts created per month for the window.
func (r *AnalyticsRepository) StudentNewByMonth(ctx context.Context, from, to time.Time) ([]model.MonthCount, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT to_char(date_trunc('month', created_at), 'YYYY-MM'), COUNT(*)::int
		FROM users
		WHERE role = 'student' AND created_at >= $1 AND created_at < $2
		GROUP BY 1 ORDER BY 1
	`, from, to)
	if err != nil {
		return nil, fmt.Errorf("student new by month: %w", err)
	}
	defer rows.Close()
	out := make([]model.MonthCount, 0)
	for rows.Next() {
		var mc model.MonthCount
		if err := rows.Scan(&mc.Month, &mc.Count); err != nil {
			return nil, fmt.Errorf("scan student new by month: %w", err)
		}
		out = append(out, mc)
	}
	return out, rows.Err()
}

// FinanceMonths returns the twelve calendar months of a year, zero-filled,
// with income by paid month, teacher payout totals by period end month,
// payroll staff cost by run period and package new/renewal counts. Money is
// rounded to 2dp here; net profit and renewal rate are derived by the service.
func (r *AnalyticsRepository) FinanceMonths(ctx context.Context, year int) ([]model.FinanceMonth, error) {
	const q = `
		WITH b AS (
			SELECT
				CASE WHEN $1::int = 0 THEN
					(SELECT date_trunc('month', MIN(x)) FROM (
						SELECT paid_at x FROM payments WHERE status <> 'voided'
						UNION ALL SELECT period_to FROM teacher_payouts WHERE status <> 'voided'
						UNION ALL SELECT make_date(period_year, period_month, 1) FROM payroll_runs WHERE status <> 'voided'
						UNION ALL SELECT purchased_at FROM student_packages
					) u)
				ELSE make_date($1::int, 1, 1) END lo,
				CASE WHEN $1::int = 0 THEN
					(SELECT date_trunc('month', MAX(x)) FROM (
						SELECT paid_at x FROM payments WHERE status <> 'voided'
						UNION ALL SELECT period_to FROM teacher_payouts WHERE status <> 'voided'
						UNION ALL SELECT make_date(period_year, period_month, 1) FROM payroll_runs WHERE status <> 'voided'
						UNION ALL SELECT purchased_at FROM student_packages
					) v)
				ELSE make_date($1::int, 12, 1) END hi
		),
		months AS (
			SELECT to_char(gs, 'YYYY-MM') m
			FROM b, generate_series(b.lo, COALESCE(b.hi, b.lo), interval '1 month') gs
		),
		rev AS (
			SELECT to_char(paid_at, 'YYYY-MM') m, SUM(amount)::float8 total
			FROM payments
			WHERE status <> 'voided' AND ($1 = 0 OR EXTRACT(YEAR FROM paid_at)::int = $1::int)
			GROUP BY 1
		),
		tp AS (
			SELECT to_char(period_to, 'YYYY-MM') m,
			       SUM(amount)::float8 gross,
			       SUM(tax_amount)::float8 tax,
			       SUM(net_amount)::float8 net
			FROM teacher_payouts
			WHERE status <> 'voided' AND ($1 = 0 OR EXTRACT(YEAR FROM period_to)::int = $1::int)
			GROUP BY 1
		),
		st AS (
			SELECT format('%s-%s', pr.period_year, lpad(pr.period_month::text, 2, '0')) m,
			       SUM(pl.net_pay)::float8 total
			FROM payslips pl
			JOIN payroll_runs pr ON pr.id = pl.run_id
			WHERE pr.status <> 'voided' AND ($1 = 0 OR pr.period_year = $1::int)
			GROUP BY 1
		),
		pk AS (
			SELECT p.id, p.student_id,
			       to_char(p.purchased_at, 'YYYY-MM') m,
			       EXISTS (
			           SELECT 1 FROM student_packages prev
			           WHERE prev.student_id = p.student_id
			             AND prev.id <> p.id
			             AND prev.purchased_at < p.purchased_at
			       ) renewed
			FROM student_packages p
			WHERE ($1 = 0 OR EXTRACT(YEAR FROM p.purchased_at)::int = $1::int)
		)
		SELECT months.m,
		       FLOOR(COALESCE(rev.total, 0) * 100) / 100,
		       FLOOR(COALESCE(tp.gross, 0) * 100) / 100,
		       FLOOR(COALESCE(tp.tax, 0) * 100) / 100,
		       FLOOR(COALESCE(tp.net, 0) * 100) / 100,
		       FLOOR(COALESCE(st.total, 0) * 100) / 100,
		       COALESCE(n.cnt, 0)::int,
		       COALESCE(rn.cnt, 0)::int
		FROM months
		LEFT JOIN rev ON rev.m = months.m
		LEFT JOIN tp ON tp.m = months.m
		LEFT JOIN st ON st.m = months.m
		LEFT JOIN LATERAL (SELECT COUNT(*) cnt FROM pk WHERE pk.m = months.m AND NOT pk.renewed) n ON TRUE
		LEFT JOIN LATERAL (SELECT COUNT(*) cnt FROM pk WHERE pk.m = months.m AND pk.renewed) rn ON TRUE
		ORDER BY months.m
	`
	rows, err := r.pool.Query(ctx, q, year)
	if err != nil {
		return nil, fmt.Errorf("finance months: %w", err)
	}
	defer rows.Close()
	out := make([]model.FinanceMonth, 0, 12)
	for rows.Next() {
		var m model.FinanceMonth
		if err := rows.Scan(
			&m.Month, &m.Revenue, &m.TeacherGross, &m.TeacherTax, &m.TeacherNet,
			&m.StaffCost, &m.NewStudents, &m.Renewals,
		); err != nil {
			return nil, fmt.Errorf("scan finance month: %w", err)
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

// RevenueByMethod groups non-voided income by payment method for the year.
func (r *AnalyticsRepository) RevenueByMethod(ctx context.Context, year int) ([]model.MethodRevenue, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT p.method, COALESCE(SUM(p.amount)::float8, 0), COUNT(*)::int
		FROM payments p
		WHERE p.status <> 'voided' AND ($1 = 0 OR EXTRACT(YEAR FROM p.paid_at)::int = $1::int)
		GROUP BY p.method
		ORDER BY 2 DESC
	`, year)
	if err != nil {
		return nil, fmt.Errorf("revenue by method: %w", err)
	}
	defer rows.Close()
	out := make([]model.MethodRevenue, 0)
	for rows.Next() {
		var m model.MethodRevenue
		if err := rows.Scan(&m.Method, &m.Total, &m.Count); err != nil {
			return nil, fmt.Errorf("scan revenue by method: %w", err)
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

// RevenueByCourse groups non-voided income by the package course title for the
// year; payments without a package fall into "ค่าเรียนรายเดือน/อื่น ๆ".
func (r *AnalyticsRepository) RevenueByCourse(ctx context.Context, year int) ([]model.CourseRevenue, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT COALESCE(c.title, 'ค่าเรียนรายเดือน/อื่น ๆ'),
		       COALESCE(SUM(p.amount)::float8, 0)
		FROM payments p
		LEFT JOIN student_packages sp ON sp.id = p.package_id
		LEFT JOIN courses c ON c.id = sp.course_id
		WHERE p.status <> 'voided' AND ($1 = 0 OR EXTRACT(YEAR FROM p.paid_at)::int = $1::int)
		GROUP BY 1
		ORDER BY 2 DESC
	`, year)
	if err != nil {
		return nil, fmt.Errorf("revenue by course: %w", err)
	}
	defer rows.Close()
	out := make([]model.CourseRevenue, 0)
	for rows.Next() {
		var c model.CourseRevenue
		if err := rows.Scan(&c.Course, &c.Total); err != nil {
			return nil, fmt.Errorf("scan revenue by course: %w", err)
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// TeacherCosts returns gross/tax/net payout totals per teacher for the year.
func (r *AnalyticsRepository) TeacherCosts(ctx context.Context, year int) ([]model.TeacherCostRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT u.full_name,
		       COALESCE(SUM(tp.amount)::float8, 0),
		       COALESCE(SUM(tp.tax_amount)::float8, 0),
		       COALESCE(SUM(tp.net_amount)::float8, 0)
		FROM teacher_payouts tp
		JOIN users u ON u.id = tp.teacher_id
		WHERE tp.status <> 'voided' AND ($1 = 0 OR EXTRACT(YEAR FROM tp.period_to)::int = $1::int)
		GROUP BY u.full_name
		ORDER BY 2 DESC
	`, year)
	if err != nil {
		return nil, fmt.Errorf("teacher costs: %w", err)
	}
	defer rows.Close()
	out := make([]model.TeacherCostRow, 0)
	for rows.Next() {
		var t model.TeacherCostRow
		if err := rows.Scan(&t.TeacherName, &t.Gross, &t.Tax, &t.Net); err != nil {
			return nil, fmt.Errorf("scan teacher costs: %w", err)
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

// StaffRow is one employee's age (from profile birth_date) plus the employment
// metadata used by the demographic breakdowns.
type StaffRow struct {
	Age            int
	Active         bool
	EmploymentType string
	Position       string
	Salary         float64
}

func (r *AnalyticsRepository) StaffProfiles(ctx context.Context) ([]StaffRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT
			CASE WHEN ep.birth_date IS NULL THEN -1
			     ELSE EXTRACT(YEAR FROM age(ep.birth_date))::int END,
			u.is_active,
			ep.employment_type,
			COALESCE(p.name, 'ไม่ระบุ'),
			ep.base_salary::float8
		FROM employee_profiles ep
		JOIN users u ON u.id = ep.user_id
		LEFT JOIN positions p ON p.id = ep.position_id
	`)
	if err != nil {
		return nil, fmt.Errorf("staff profiles: %w", err)
	}
	defer rows.Close()
	out := make([]StaffRow, 0)
	for rows.Next() {
		var s StaffRow
		if err := rows.Scan(&s.Age, &s.Active, &s.EmploymentType, &s.Position, &s.Salary); err != nil {
			return nil, fmt.Errorf("scan staff profile: %w", err)
		}
		out = append(out, s)
	}
	return out, rows.Err()
}
