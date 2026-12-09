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

// MonthlyRevenue returns non-voided payment income grouped by paid month.
func (r *AnalyticsRepository) MonthlyRevenue(ctx context.Context, from, to time.Time) ([]model.MonthMoney, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT to_char(date_trunc('month', paid_at), 'YYYY-MM'),
		       COALESCE(SUM(amount)::float8, 0)
		FROM payments
		WHERE status <> 'voided' AND paid_at >= $1 AND paid_at < $2
		GROUP BY 1 ORDER BY 1
	`, from, to)
	if err != nil {
		return nil, fmt.Errorf("monthly revenue: %w", err)
	}
	defer rows.Close()
	out := make([]model.MonthMoney, 0)
	for rows.Next() {
		var mm model.MonthMoney
		if err := rows.Scan(&mm.Month, &mm.Revenue); err != nil {
			return nil, fmt.Errorf("scan monthly revenue: %w", err)
		}
		out = append(out, mm)
	}
	return out, rows.Err()
}

// MonthlyTeacherCost returns payout net/gross/tax grouped by period end month.
func (r *AnalyticsRepository) MonthlyTeacherCost(ctx context.Context, from, to time.Time) ([]model.MonthMoney, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT to_char(date_trunc('month', period_to), 'YYYY-MM'),
		       COALESCE(SUM(amount)::float8, 0),
		       COALESCE(SUM(tax_amount)::float8, 0),
		       COALESCE(SUM(net_amount)::float8, 0)
		FROM teacher_payouts
		WHERE status <> 'voided' AND period_to >= $1 AND period_to < $2
		GROUP BY 1 ORDER BY 1
	`, from, to)
	if err != nil {
		return nil, fmt.Errorf("monthly teacher cost: %w", err)
	}
	defer rows.Close()
	out := make([]model.MonthMoney, 0)
	for rows.Next() {
		var mm model.MonthMoney
		var gross, tax, net float64
		if err := rows.Scan(&mm.Month, &gross, &tax, &net); err != nil {
			return nil, fmt.Errorf("scan monthly teacher cost: %w", err)
		}
		mm.TeacherCost = net
		out = append(out, mm)
	}
	return out, rows.Err()
}

// MonthlyTeacherCostDetail returns per-teacher totals for the window.
func (r *AnalyticsRepository) MonthlyTeacherCostDetail(ctx context.Context, from, to time.Time) ([]model.TeacherCostRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT u.full_name,
		       COALESCE(SUM(tp.amount)::float8, 0),
		       COALESCE(SUM(tp.tax_amount)::float8, 0),
		       COALESCE(SUM(tp.net_amount)::float8, 0)
		FROM teacher_payouts tp
		JOIN users u ON u.id = tp.teacher_id
		WHERE tp.status <> 'voided' AND tp.period_to >= $1 AND tp.period_to < $2
		GROUP BY u.full_name
		ORDER BY 2 DESC
	`, from, to)
	if err != nil {
		return nil, fmt.Errorf("teacher cost detail: %w", err)
	}
	defer rows.Close()
	out := make([]model.TeacherCostRow, 0)
	for rows.Next() {
		var t model.TeacherCostRow
		if err := rows.Scan(&t.TeacherName, &t.Gross, &t.Tax, &t.Net); err != nil {
			return nil, fmt.Errorf("scan teacher cost detail: %w", err)
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

// MonthlyStaffCost returns payroll net totals grouped by run period.
func (r *AnalyticsRepository) MonthlyStaffCost(ctx context.Context, from, to time.Time) ([]model.MonthMoney, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT format('%s-%s', pr.period_year, lpad(pr.period_month::text, 2, '0')),
		       COALESCE(SUM(pl.net_pay)::float8, 0)
		FROM payslips pl
		JOIN payroll_runs pr ON pr.id = pl.run_id
		WHERE pr.status <> 'voided'
		  AND make_date(pr.period_year, pr.period_month, 1) >= $1
		  AND make_date(pr.period_year, pr.period_month, 1) < $2
		GROUP BY 1 ORDER BY 1
	`, from, to)
	if err != nil {
		return nil, fmt.Errorf("monthly staff cost: %w", err)
	}
	defer rows.Close()
	out := make([]model.MonthMoney, 0)
	for rows.Next() {
		var mm model.MonthMoney
		if err := rows.Scan(&mm.Month, &mm.StaffCost); err != nil {
			return nil, fmt.Errorf("scan monthly staff cost: %w", err)
		}
		out = append(out, mm)
	}
	return out, rows.Err()
}

// RevenueByMethod groups non-voided income by payment method for the window.
func (r *AnalyticsRepository) RevenueByMethod(ctx context.Context, from, to time.Time) ([]model.MethodRevenue, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT p.method, COALESCE(SUM(p.amount)::float8, 0), COUNT(*)::int
		FROM payments p
		WHERE p.status <> 'voided' AND p.paid_at >= $1 AND p.paid_at < $2
		GROUP BY p.method
		ORDER BY 2 DESC
	`, from, to)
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

// RevenueByCourse groups non-voided income by the package course title;
// payments without a package fall into "ค่าเรียนรายเดือน/อื่น ๆ".
func (r *AnalyticsRepository) RevenueByCourse(ctx context.Context, from, to time.Time) ([]model.CourseRevenue, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT COALESCE(c.title, 'ค่าเรียนรายเดือน/อื่น ๆ'),
		       COALESCE(SUM(p.amount)::float8, 0)
		FROM payments p
		LEFT JOIN student_packages sp ON sp.id = p.package_id
		LEFT JOIN courses c ON c.id = sp.course_id
		WHERE p.status <> 'voided' AND p.paid_at >= $1 AND p.paid_at < $2
		GROUP BY 1
		ORDER BY 2 DESC
	`, from, to)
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

// StaffAges returns every employee's age (from profile birth_date) plus
// employment metadata used by the demographic breakdowns.
type StaffRow struct {
	Age           int
	Active        bool
	EmploymentType string
	Position      string
	Salary        float64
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
