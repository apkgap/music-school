package repository

import (
	"context"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"

	"music-school-backend/internal/model"
)

// DashboardRepository runs the analytics-dashboard aggregate queries.
type DashboardRepository struct {
	pool *pgxpool.Pool
}

// NewDashboardRepository constructs a DashboardRepository.
func NewDashboardRepository(pool *pgxpool.Pool) *DashboardRepository {
	return &DashboardRepository{pool: pool}
}

const heatmapCTE = `
	WITH pkg AS (
		SELECT p.purchased_at::date d,
		       to_char(p.purchased_at, 'YYYY-MM') m,
		       EXTRACT(YEAR FROM p.purchased_at)::int y,
		       c.title, c.instrument
		FROM student_packages p
		JOIN courses c ON c.id = p.course_id
		WHERE ($2 = '' OR c.instrument = $2)
	),
	pay AS (
		SELECT pp.paid_at::date d,
		       to_char(pp.paid_at, 'YYYY-MM') m,
		       EXTRACT(YEAR FROM pp.paid_at)::int y,
		       pp.amount::float8 amount
		FROM payments pp
		LEFT JOIN student_packages sp ON sp.id = pp.package_id
		LEFT JOIN courses c ON c.id = sp.course_id
		WHERE pp.status <> 'voided'
		  AND ($2 = '' OR c.instrument = $2 OR pp.package_id IS NULL)
	),
	att AS (
		SELECT s.scheduled_date d,
		       to_char(s.scheduled_date, 'YYYY-MM') m,
		       EXTRACT(YEAR FROM s.scheduled_date)::int y
		FROM attendance_logs a
		JOIN schedules s ON s.id = a.schedule_id
		JOIN courses c ON c.id = s.course_id
		WHERE a.status IN ('present', 'late')
		  AND ($2 = '' OR c.instrument = $2)
	),
	bounds AS (
		SELECT
			COALESCE(MIN(x)::date, make_date(EXTRACT(YEAR FROM CURRENT_DATE)::int, 1, 1)) lo,
			COALESCE(MAX(x)::date, make_date(EXTRACT(YEAR FROM CURRENT_DATE)::int, 12, 31)) hi
		FROM (
			SELECT d x FROM pkg
			UNION ALL
			SELECT d FROM pay
			UNION ALL
			SELECT d FROM att
		) u
	)
`

// EnrollmentHeatDays returns every date of the year, zero-filled, with
// enrollments, revenue, check-ins and the busiest course of the day.
func (r *DashboardRepository) EnrollmentHeatDays(ctx context.Context, year int, instrument string) ([]model.HeatDay, error) {
	q := heatmapCTE + `
		SELECT
			to_char(gs::date, 'YYYY-MM-DD'),
			COALESCE(e.cnt, 0),
			FLOOR(COALESCE(rv.total, 0) * 100) / 100,
			COALESCE(ci.cnt, 0),
			tc.title
		FROM generate_series(
			CASE WHEN $1::int = 0 THEN (SELECT lo FROM bounds) ELSE make_date($1::int, 1, 1) END,
			CASE WHEN $1::int = 0 THEN (SELECT hi FROM bounds) ELSE make_date($1::int, 12, 31) END,
			interval '1 day') gs
		LEFT JOIN LATERAL (SELECT COUNT(*) cnt FROM pkg WHERE pkg.d = gs::date) e ON TRUE
		LEFT JOIN LATERAL (SELECT SUM(amount) total FROM pay WHERE pay.d = gs::date) rv ON TRUE
		LEFT JOIN LATERAL (SELECT COUNT(*) cnt FROM att WHERE att.d = gs::date) ci ON TRUE
		LEFT JOIN LATERAL (
			SELECT title FROM pkg WHERE pkg.d = gs::date
			GROUP BY title ORDER BY COUNT(*) DESC, title LIMIT 1
		) tc ON TRUE
		ORDER BY gs
	`
	rows, err := r.pool.Query(ctx, q, year, instrument)
	if err != nil {
		return nil, fmt.Errorf("enrollment heat days: %w", err)
	}
	defer rows.Close()
	out := make([]model.HeatDay, 0, 366)
	for rows.Next() {
		var d model.HeatDay
		if err := rows.Scan(&d.Date, &d.Enrollments, &d.Revenue, &d.Checkins, &d.TopCourse); err != nil {
			return nil, fmt.Errorf("scan heat day: %w", err)
		}
		out = append(out, d)
	}
	return out, rows.Err()
}

// EnrollmentHeatMonths returns one zero-filled row per month of the year.
func (r *DashboardRepository) EnrollmentHeatMonths(ctx context.Context, year int, instrument string) ([]model.HeatMonth, error) {
	q := heatmapCTE + `
		SELECT
			to_char(gs, 'YYYY-MM'),
			COALESCE(e.cnt, 0),
			FLOOR(COALESCE(rv.total, 0) * 100) / 100,
			COALESCE(ci.cnt, 0),
			tc.title
		FROM generate_series(
			CASE WHEN $1::int = 0 THEN date_trunc('month', (SELECT lo FROM bounds))::date ELSE make_date($1::int, 1, 1) END,
			CASE WHEN $1::int = 0 THEN date_trunc('month', (SELECT hi FROM bounds))::date ELSE make_date($1::int, 12, 1) END,
			interval '1 month') gs
		LEFT JOIN LATERAL (SELECT COUNT(*) cnt FROM pkg WHERE pkg.m = to_char(gs, 'YYYY-MM')) e ON TRUE
		LEFT JOIN LATERAL (SELECT SUM(amount) total FROM pay WHERE pay.m = to_char(gs, 'YYYY-MM')) rv ON TRUE
		LEFT JOIN LATERAL (SELECT COUNT(*) cnt FROM att WHERE att.m = to_char(gs, 'YYYY-MM')) ci ON TRUE
		LEFT JOIN LATERAL (
			SELECT title FROM pkg WHERE pkg.m = to_char(gs, 'YYYY-MM')
			GROUP BY title ORDER BY COUNT(*) DESC, title LIMIT 1
		) tc ON TRUE
		ORDER BY gs
	`
	rows, err := r.pool.Query(ctx, q, year, instrument)
	if err != nil {
		return nil, fmt.Errorf("enrollment heat months: %w", err)
	}
	defer rows.Close()
	out := make([]model.HeatMonth, 0, 12)
	for rows.Next() {
		var m model.HeatMonth
		if err := rows.Scan(&m.Month, &m.Enrollments, &m.Revenue, &m.Checkins, &m.TopCourse); err != nil {
			return nil, fmt.Errorf("scan heat month: %w", err)
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

// EnrollmentHeatYears returns one row per calendar year that has any data.
func (r *DashboardRepository) EnrollmentHeatYears(ctx context.Context, instrument string) ([]model.HeatYear, error) {
	q := strings.ReplaceAll(heatmapCTE, "$2", "$1") + `
		SELECT y, SUM(enr), FLOOR(SUM(rev) * 100) / 100, SUM(chk)
		FROM (
			SELECT y, 1::bigint enr, 0::float8 rev, 0::bigint chk FROM pkg
			UNION ALL
			SELECT y, 0, amount, 0 FROM pay
			UNION ALL
			SELECT y, 0, 0, 1 FROM att
		) u
		GROUP BY y ORDER BY y
	`
	rows, err := r.pool.Query(ctx, q, instrument)
	if err != nil {
		return nil, fmt.Errorf("enrollment heat years: %w", err)
	}
	defer rows.Close()
	out := make([]model.HeatYear, 0)
	for rows.Next() {
		var hy model.HeatYear
		var enr, chk int64
		if err := rows.Scan(&hy.Year, &enr, &hy.Revenue, &chk); err != nil {
			return nil, fmt.Errorf("scan heat year: %w", err)
		}
		hy.Enrollments = int(enr)
		hy.Checkins = int(chk)
		out = append(out, hy)
	}
	return out, rows.Err()
}

// ScheduleCells returns the weekday x hour matrix for the current year.
func (r *DashboardRepository) ScheduleCells(ctx context.Context, year int) ([]model.ScheduleCell, error) {
	q := `
		WITH s AS (
			SELECT EXTRACT(ISODOW FROM sc.scheduled_date)::int d,
			       EXTRACT(HOUR FROM sc.start_time)::int h,
			       sc.room_id,
			       c.instrument
			FROM schedules sc
			JOIN courses c ON c.id = sc.course_id
			WHERE sc.status <> 'cancelled'
			  AND ($1 = 0 OR EXTRACT(YEAR FROM sc.scheduled_date)::int = $1::int)
			  AND sc.start_time >= TIME '09:00'
			  AND sc.start_time < TIME '20:00'
		)
		SELECT dd.d, hh.h,
		       COUNT(s.d)::int,
		       COUNT(DISTINCT s.room_id)::int,
		       (SELECT instrument FROM s s2 WHERE s2.d = dd.d AND s2.h = hh.h
		        GROUP BY instrument ORDER BY COUNT(*) DESC, instrument LIMIT 1)
		FROM generate_series(1, 7) dd(d)
		CROSS JOIN generate_series(9, 19) hh(h)
		LEFT JOIN s ON s.d = dd.d AND s.h = hh.h
		GROUP BY dd.d, hh.h
		ORDER BY dd.d, hh.h
	`
	rows, err := r.pool.Query(ctx, q, year)
	if err != nil {
		return nil, fmt.Errorf("schedule cells: %w", err)
	}
	defer rows.Close()
	out := make([]model.ScheduleCell, 0, 77)
	for rows.Next() {
		var c model.ScheduleCell
		if err := rows.Scan(&c.Day, &c.Hour, &c.Classes, &c.RoomsUsed, &c.TopInstrument); err != nil {
			return nil, fmt.Errorf("scan schedule cell: %w", err)
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// ActiveRoomCount returns the number of bookable rooms.
func (r *DashboardRepository) ActiveRoomCount(ctx context.Context) (int, error) {
	var n int
	err := r.pool.QueryRow(ctx, `SELECT COUNT(*)::int FROM rooms WHERE is_active`).Scan(&n)
	if err != nil {
		return 0, fmt.Errorf("active rooms: %w", err)
	}
	return n, nil
}
