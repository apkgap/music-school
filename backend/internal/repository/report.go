package repository

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"music-school-backend/internal/model"
)

// ReportRepository runs aggregate read queries for management reports.
type ReportRepository struct {
	pool *pgxpool.Pool
}

// NewReportRepository constructs a ReportRepository.
func NewReportRepository(pool *pgxpool.Pool) *ReportRepository {
	return &ReportRepository{pool: pool}
}

// Summary aggregates payments, attendance, schedules, packages, and new students.
// The [from, to) window applies to paid_at / created_at; attendance and schedule
// counts use the schedules.scheduled_date inside the same window.
func (r *ReportRepository) Summary(ctx context.Context, from, to time.Time) (model.ReportSummary, error) {
	const q = `
		SELECT
			(SELECT COALESCE(SUM(p.amount)::float8, 0) FROM payments p
			 WHERE p.status = 'paid' AND p.paid_at >= $1::timestamptz AND p.paid_at < $2::timestamptz),
			(SELECT COUNT(*) FROM payments p
			 WHERE p.status = 'paid' AND p.paid_at >= $1::timestamptz AND p.paid_at < $2::timestamptz),
			(SELECT COUNT(*) FROM attendance_logs a JOIN schedules s ON s.id = a.schedule_id
			 WHERE s.scheduled_date >= $1::date AND s.scheduled_date < $2::date AND a.status = 'present'),
			(SELECT COUNT(*) FROM attendance_logs a JOIN schedules s ON s.id = a.schedule_id
			 WHERE s.scheduled_date >= $1::date AND s.scheduled_date < $2::date AND a.status = 'absent'),
			(SELECT COUNT(*) FROM attendance_logs a JOIN schedules s ON s.id = a.schedule_id
			 WHERE s.scheduled_date >= $1::date AND s.scheduled_date < $2::date AND a.status = 'late'),
			(SELECT COUNT(*) FROM attendance_logs a JOIN schedules s ON s.id = a.schedule_id
			 WHERE s.scheduled_date >= $1::date AND s.scheduled_date < $2::date AND a.status = 'excused'),
			(SELECT COUNT(*) FROM schedules s
			 WHERE s.status = 'completed' AND s.scheduled_date >= $1::date AND s.scheduled_date < $2::date),
			(SELECT COUNT(*) FROM schedules s
			 WHERE s.status = 'cancelled' AND s.scheduled_date >= $1::date AND s.scheduled_date < $2::date),
			(SELECT COUNT(*) FROM schedules s
			 WHERE s.status = 'scheduled' AND s.scheduled_date >= CURRENT_DATE),
			(SELECT COUNT(*) FROM student_packages sp WHERE sp.status = 'active'),
			(SELECT COUNT(*) FROM student_packages sp
			 WHERE sp.status = 'active' AND sp.expires_at IS NOT NULL
				   AND sp.expires_at >= NOW() AND sp.expires_at <= NOW() + INTERVAL '30 days'),
			(SELECT COUNT(*) FROM users u
			 WHERE u.role = 'student' AND u.created_at >= $1::timestamptz AND u.created_at < $2::timestamptz)
	`
	var s model.ReportSummary
	err := r.pool.QueryRow(ctx, q, from, to).Scan(
		&s.RevenueTotal, &s.PaymentsCount,
		&s.Attendance.Present, &s.Attendance.Absent, &s.Attendance.Late, &s.Attendance.Excused,
		&s.Schedules.Completed, &s.Schedules.Cancelled, &s.Schedules.Upcoming,
		&s.ActivePackages, &s.ExpiringPackages, &s.NewStudents,
	)
	if err != nil {
		return model.ReportSummary{}, fmt.Errorf("report summary: %w", err)
	}
	return s, nil
}

// RevenueByMonth returns paid revenue bucketed by YYYY-MM inside [from, to).
func (r *ReportRepository) RevenueByMonth(ctx context.Context, from, to time.Time) ([]model.RevenuePoint, error) {
	const q = `
		SELECT TO_CHAR(p.paid_at, 'YYYY-MM') AS month, COALESCE(SUM(p.amount)::float8, 0) AS total
		FROM payments p
		WHERE p.status = 'paid' AND p.paid_at >= $1::timestamptz AND p.paid_at < $2::timestamptz
		GROUP BY 1
		ORDER BY 1 ASC
	`
	rows, err := r.pool.Query(ctx, q, from, to)
	if err != nil {
		return nil, fmt.Errorf("revenue by month: %w", err)
	}
	defer rows.Close()

	out := make([]model.RevenuePoint, 0)
	for rows.Next() {
		var point model.RevenuePoint
		if err := rows.Scan(&point.Month, &point.Total); err != nil {
			return nil, fmt.Errorf("scan revenue point: %w", err)
		}
		out = append(out, point)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate revenue rows: %w", err)
	}
	return out, nil
}

// AttendanceByTeacher aggregates attendance counts per teacher inside the
// schedule-date window [from, to).
func (r *ReportRepository) AttendanceByTeacher(ctx context.Context, from, to time.Time) ([]model.TeacherAttendanceRow, error) {
	const q = `
		SELECT
			a.teacher_id::text,
			u.full_name,
			COUNT(*) FILTER (WHERE a.status = 'present')::bigint,
			COUNT(*) FILTER (WHERE a.status = 'absent')::bigint,
			COUNT(*) FILTER (WHERE a.status = 'late')::bigint,
			COUNT(*) FILTER (WHERE a.status = 'excused')::bigint
		FROM attendance_logs a
		JOIN schedules s ON s.id = a.schedule_id
		JOIN users u ON u.id = a.teacher_id
		WHERE s.scheduled_date >= $1::date AND s.scheduled_date < $2::date
		GROUP BY a.teacher_id, u.full_name
		ORDER BY u.full_name ASC, a.teacher_id ASC
	`
	rows, err := r.pool.Query(ctx, q, from, to)
	if err != nil {
		return nil, fmt.Errorf("attendance by teacher: %w", err)
	}
	defer rows.Close()

	out := make([]model.TeacherAttendanceRow, 0)
	for rows.Next() {
		var row model.TeacherAttendanceRow
		if err := rows.Scan(&row.TeacherID, &row.TeacherName, &row.Present, &row.Absent, &row.Late, &row.Excused); err != nil {
			return nil, fmt.Errorf("scan teacher attendance: %w", err)
		}
		out = append(out, row)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate teacher attendance rows: %w", err)
	}
	return out, nil
}
