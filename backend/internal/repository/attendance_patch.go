package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"

	"music-school-backend/internal/model"
)

// ErrAttendanceNotFound signals that no attendance log row exists for the given id.
var ErrAttendanceNotFound = errors.New("attendance log not found")

// UpdateAttendanceStatus corrects a single attendance row inside one transaction,
// keeping package session accounting consistent with bulk check-in rules:
// present/late consume exactly one session, absent/excused do not. Moving between
// deducting and non-deducting statuses refunds or deducts one session, and the
// parent schedule status is synced (completed / no_show) unless it is cancelled.
func (r *ScheduleRepository) UpdateAttendanceStatus(ctx context.Context, attendanceID, newStatus string, remarks *string, hasRemarks bool) (AttendancePatchResult, error) {
	var result AttendancePatchResult

	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return result, fmt.Errorf("begin attendance update: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var scheduleID, scheduleStatus, studentID string
	var enrollmentID *string
	var wasDeducted bool
	err = tx.QueryRow(ctx, `
		SELECT a.schedule_id::text, s.status, a.student_id::text, a.enrollment_id::text, a.status, a.session_deducted
		FROM attendance_logs a
		JOIN schedules s ON s.id = a.schedule_id
		WHERE a.id = $1::uuid
		FOR UPDATE OF a
	`, attendanceID).Scan(&scheduleID, &scheduleStatus, &studentID, &enrollmentID, &result.OldStatus, &wasDeducted)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return result, ErrAttendanceNotFound
		}
		return result, fmt.Errorf("lock attendance log %s: %w", attendanceID, err)
	}

	// Corrections on cancelled schedules are allowed, but the schedule status
	// itself must never be revived (handled when syncing below).

	var packageID string
	err = tx.QueryRow(ctx, `
		SELECT student_package_id::text
		FROM schedule_enrollments
		WHERE schedule_id = $1::uuid AND student_id = $2::uuid AND status = 'enrolled'
		LIMIT 1
	`, scheduleID, studentID).Scan(&packageID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return result, fmt.Errorf("%w: student_id=%s schedule_id=%s", ErrEnrollmentNotFound, studentID, scheduleID)
		}
		return result, fmt.Errorf("find enrollment for attendance %s: %w", attendanceID, err)
	}
	result.PackageID = packageID

	shouldDeduct := model.RequiresSessionDeduction(newStatus)
	newDeducted := wasDeducted
	switch {
	case !wasDeducted && shouldDeduct:
		if err := r.adjustPackageSession(ctx, tx, packageID, studentID, true); err != nil {
			return result, err
		}
		newDeducted = true
		result.Deducted = true
	case wasDeducted && !shouldDeduct:
		if err := r.adjustPackageSession(ctx, tx, packageID, studentID, false); err != nil {
			return result, err
		}
		newDeducted = false
		result.Restored = true
	}

	var remarksValue any
	if hasRemarks {
		trimmed := strings.TrimSpace(*remarks)
		if trimmed == "" {
			remarksValue = nil
		} else {
			remarksValue = trimmed
		}
	}

	const updAttendance = `
		UPDATE attendance_logs
		SET status = $2,
		    session_deducted = $3,
		    remarks = CASE WHEN $4 THEN $5::text ELSE remarks END
		WHERE id = $1::uuid
		RETURNING id::text, schedule_id::text, enrollment_id::text, student_id::text, teacher_id::text,
		          status, session_deducted, checked_in_at, remarks, created_at, updated_at
	`
	if err := tx.QueryRow(ctx, updAttendance, attendanceID, newStatus, newDeducted, hasRemarks, remarksValue).Scan(
		&result.Log.ID, &result.Log.ScheduleID, &result.Log.EnrollmentID, &result.Log.StudentID, &result.Log.TeacherID,
		&result.Log.Status, &result.Log.SessionDeducted, &result.Log.CheckedInAt, &result.Log.Remarks,
		&result.Log.CreatedAt, &result.Log.UpdatedAt,
	); err != nil {
		return result, fmt.Errorf("update attendance log %s: %w", attendanceID, err)
	}

	nextScheduleStatus := ""
	switch newStatus {
	case model.AttendanceStatusPresent, model.AttendanceStatusLate:
		nextScheduleStatus = model.ScheduleStatusCompleted
	case model.AttendanceStatusAbsent:
		nextScheduleStatus = model.ScheduleStatusNoShow
	case model.AttendanceStatusExcused:
		// Leave the schedule status untouched for excused corrections.
	}
	if scheduleStatus == model.ScheduleStatusCancelled {
		nextScheduleStatus = ""
	}
	if nextScheduleStatus != "" && scheduleStatus != nextScheduleStatus {
		result.ScheduleOld = scheduleStatus
		if _, err := tx.Exec(ctx, `
			UPDATE schedules
			SET status = $2
			WHERE id = $1::uuid AND status <> 'cancelled'
		`, scheduleID, nextScheduleStatus); err != nil {
			return result, fmt.Errorf("sync schedule %s status: %w", scheduleID, err)
		}
		result.ScheduleNew = nextScheduleStatus
	}

	if err := tx.Commit(ctx); err != nil {
		return result, fmt.Errorf("commit attendance update: %w", err)
	}
	return result, nil
}
