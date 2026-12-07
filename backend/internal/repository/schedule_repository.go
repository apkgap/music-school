package repository

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"music-school-backend/internal/model"
)

var (
	ErrScheduleNotFound     = errors.New("schedule not found")
	ErrScheduleCancelled    = errors.New("cannot check in to a cancelled schedule")
	ErrEnrollmentNotFound   = errors.New("active enrollment not found for student in this schedule")
	ErrPackageNotFound      = errors.New("student package not found")
	ErrPackageInactive      = errors.New("student package is not active")
	ErrInsufficientSessions = errors.New("insufficient remaining sessions in student package")
	ErrPackageRestoreLimit  = errors.New("cannot restore session beyond package total sessions")
)

// ScheduleRepository handles PostgreSQL persistence for schedules and bulk attendance.
type ScheduleRepository struct {
	pool *pgxpool.Pool
}

// NewScheduleRepository constructs a ScheduleRepository.
func NewScheduleRepository(pool *pgxpool.Pool) *ScheduleRepository {
	return &ScheduleRepository{pool: pool}
}

// ListSchedules retrieves all schedules along with their active enrolled student counts.
func (r *ScheduleRepository) ListSchedules(ctx context.Context) ([]model.Schedule, error) {
	const query = `
		SELECT
			s.id::text,
			s.class_type,
			s.max_students,
			s.title,
			s.teacher_id::text,
			s.course_id::text,
			TO_CHAR(s.scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
			TO_CHAR(s.start_time, 'HH24:MI') AS start_time,
			TO_CHAR(s.end_time, 'HH24:MI') AS end_time,
			s.room,
			s.status,
			s.notes,
			COUNT(se.id) FILTER (WHERE se.status = $1)::int AS enrolled_count,
			s.created_at,
			s.updated_at
		FROM schedules s
		LEFT JOIN schedule_enrollments se ON se.schedule_id = s.id
		GROUP BY s.id
		ORDER BY s.scheduled_date ASC, s.start_time ASC
	`

	rows, err := r.pool.Query(ctx, query, model.EnrollmentStatusEnrolled)
	if err != nil {
		return nil, fmt.Errorf("list schedules query: %w", err)
	}
	defer rows.Close()

	schedules := make([]model.Schedule, 0)
	for rows.Next() {
		var s model.Schedule
		if err := rows.Scan(
			&s.ID,
			&s.ClassType,
			&s.MaxStudents,
			&s.Title,
			&s.TeacherID,
			&s.CourseID,
			&s.ScheduledDate,
			&s.StartTime,
			&s.EndTime,
			&s.Room,
			&s.Status,
			&s.Notes,
			&s.EnrolledCount,
			&s.CreatedAt,
			&s.UpdatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan schedule row: %w", err)
		}
		schedules = append(schedules, s)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate schedule rows: %w", err)
	}

	return schedules, nil
}

// ApplyBulkAttendance atomically records attendance for multiple students in a schedule,
// adjusting student_packages.remaining_sessions inside a single pgx transaction.
func (r *ScheduleRepository) ApplyBulkAttendance(
	ctx context.Context,
	scheduleID string,
	items []model.BulkAttendanceItem,
) (*model.BulkAttendanceResult, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin bulk attendance transaction: %w", err)
	}
	defer func() {
		_ = tx.Rollback(ctx)
	}()

	var teacherID string
	var scheduleStatus string
	err = tx.QueryRow(ctx, `
		SELECT teacher_id::text, status
		FROM schedules
		WHERE id = $1
		FOR UPDATE
	`, scheduleID).Scan(&teacherID, &scheduleStatus)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrScheduleNotFound
		}
		return nil, fmt.Errorf("lock schedule %s: %w", scheduleID, err)
	}

	if scheduleStatus == model.ScheduleStatusCancelled {
		return nil, ErrScheduleCancelled
	}

	// Sort a local copy by StudentID for deterministic lock acquisition order across concurrent txs.
	orderedItems := make([]model.BulkAttendanceItem, len(items))
	copy(orderedItems, items)
	sort.Slice(orderedItems, func(i, j int) bool {
		return orderedItems[i].StudentID < orderedItems[j].StudentID
	})

	result := &model.BulkAttendanceResult{
		ScheduleID: scheduleID,
	}

	for _, item := range orderedItems {
		deducted, restored, err := r.processAttendanceItem(ctx, tx, scheduleID, teacherID, item)
		if err != nil {
			return nil, err
		}
		result.ProcessedCount++
		result.DeductedCount += deducted
		result.RestoredCount += restored
	}

	var totalEnrolled, totalAttended int
	if err := tx.QueryRow(ctx, `
		SELECT
			(SELECT COUNT(*) FROM schedule_enrollments WHERE schedule_id = $1::uuid AND status = 'enrolled'),
			(SELECT COUNT(*) FROM attendance_logs WHERE schedule_id = $1::uuid)
	`, scheduleID).Scan(&totalEnrolled, &totalAttended); err != nil {
		return nil, fmt.Errorf("count schedule attendance %s: %w", scheduleID, err)
	}

	nextStatus := model.ScheduleStatusScheduled
	if totalEnrolled > 0 && totalAttended >= totalEnrolled {
		nextStatus = model.ScheduleStatusCompleted
	}
	if _, err := tx.Exec(ctx, `
		UPDATE schedules
		SET status = $2
		WHERE id = $1 AND status <> $3
	`, scheduleID, nextStatus, model.ScheduleStatusCancelled); err != nil {
		return nil, fmt.Errorf("update schedule %s status: %w", scheduleID, err)
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit bulk attendance transaction: %w", err)
	}

	return result, nil
}

func (r *ScheduleRepository) processAttendanceItem(
	ctx context.Context,
	tx pgx.Tx,
	scheduleID string,
	teacherID string,
	item model.BulkAttendanceItem,
) (int, int, error) {
	var enrollmentID string
	var studentPackageID string
	err := tx.QueryRow(ctx, `
		SELECT id::text, student_package_id::text
		FROM schedule_enrollments
		WHERE schedule_id = $1
		  AND student_id = $2
		  AND status = $3
		FOR UPDATE
	`, scheduleID, item.StudentID, model.EnrollmentStatusEnrolled).Scan(&enrollmentID, &studentPackageID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return 0, 0, fmt.Errorf("%w: student_id=%s", ErrEnrollmentNotFound, item.StudentID)
		}
		return 0, 0, fmt.Errorf("lock enrollment for student %s: %w", item.StudentID, err)
	}

	var wasDeducted bool
	err = tx.QueryRow(ctx, `
		SELECT session_deducted
		FROM attendance_logs
		WHERE schedule_id = $1 AND student_id = $2
		FOR UPDATE
	`, scheduleID, item.StudentID).Scan(&wasDeducted)
	if err != nil {
		if !errors.Is(err, pgx.ErrNoRows) {
			return 0, 0, fmt.Errorf("lock attendance log for student %s: %w", item.StudentID, err)
		}
		wasDeducted = false
	}

	shouldDeduct := model.RequiresSessionDeduction(item.Status)
	var deductedDelta, restoredDelta int

	switch {
	case !wasDeducted && shouldDeduct:
		if err := r.adjustPackageSession(ctx, tx, studentPackageID, item.StudentID, true); err != nil {
			return 0, 0, err
		}
		deductedDelta = 1
	case wasDeducted && !shouldDeduct:
		if err := r.adjustPackageSession(ctx, tx, studentPackageID, item.StudentID, false); err != nil {
			return 0, 0, err
		}
		restoredDelta = 1
	}

	var remarksPtr *string
	if trimmed := strings.TrimSpace(item.Remarks); trimmed != "" {
		remarksPtr = &trimmed
	}

	if _, err := tx.Exec(ctx, `
		INSERT INTO attendance_logs (
			schedule_id,
			enrollment_id,
			student_id,
			teacher_id,
			status,
			session_deducted,
			checked_in_at,
			remarks
		)
		VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7)
		ON CONFLICT (schedule_id, student_id) DO UPDATE
		SET
			enrollment_id    = EXCLUDED.enrollment_id,
			teacher_id       = EXCLUDED.teacher_id,
			status           = EXCLUDED.status,
			session_deducted = EXCLUDED.session_deducted,
			checked_in_at    = NOW(),
			remarks          = EXCLUDED.remarks
	`, scheduleID, enrollmentID, item.StudentID, teacherID, item.Status, shouldDeduct, remarksPtr); err != nil {
		return 0, 0, fmt.Errorf("upsert attendance log for student %s: %w", item.StudentID, err)
	}

	return deductedDelta, restoredDelta, nil
}

func (r *ScheduleRepository) adjustPackageSession(
	ctx context.Context,
	tx pgx.Tx,
	packageID string,
	studentID string,
	deduct bool,
) error {
	var pkgStudentID string
	var remainingSessions int
	var totalSessions int
	var pkgStatus string

	err := tx.QueryRow(ctx, `
		SELECT student_id::text, remaining_sessions, total_sessions, status
		FROM student_packages
		WHERE id = $1
		FOR UPDATE
	`, packageID).Scan(&pkgStudentID, &remainingSessions, &totalSessions, &pkgStatus)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("%w: student_id=%s package_id=%s", ErrPackageNotFound, studentID, packageID)
		}
		return fmt.Errorf("lock student package %s: %w", packageID, err)
	}
	if pkgStudentID != studentID {
		return fmt.Errorf("%w: package %s does not belong to student %s", ErrPackageInactive, packageID, studentID)
	}

	if deduct {
		if pkgStatus == "expired" || pkgStatus == "cancelled" {
			return fmt.Errorf("%w: student_id=%s package_id=%s status=%s", ErrPackageInactive, studentID, packageID, pkgStatus)
		}
		if remainingSessions <= 0 {
			return fmt.Errorf("%w: student_id=%s package_id=%s", ErrInsufficientSessions, studentID, packageID)
		}
		if _, err := tx.Exec(ctx, `
			UPDATE student_packages
			SET remaining_sessions = remaining_sessions - 1
			WHERE id = $1
		`, packageID); err != nil {
			return fmt.Errorf("deduct session from package %s: %w", packageID, err)
		}
		return nil
	}

	if remainingSessions >= totalSessions {
		return fmt.Errorf("%w: student_id=%s package_id=%s", ErrPackageRestoreLimit, studentID, packageID)
	}
	if _, err := tx.Exec(ctx, `
		UPDATE student_packages
		SET remaining_sessions = remaining_sessions + 1
		WHERE id = $1
	`, packageID); err != nil {
		return fmt.Errorf("restore session to package %s: %w", packageID, err)
	}
	return nil
}
