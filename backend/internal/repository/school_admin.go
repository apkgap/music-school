package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"

	"music-school-backend/internal/model"
)

// GetPackageByID loads the mutable fields of one student package.
func (r *SchoolRepository) GetPackageByID(ctx context.Context, id string) (model.StudentPackage, error) {
	const q = `
		SELECT id::text, student_id::text, course_id::text, total_sessions, remaining_sessions,
		       purchased_at, expires_at, status, created_at, updated_at
		FROM student_packages
		WHERE id = $1::uuid
	`
	var p model.StudentPackage
	err := r.pool.QueryRow(ctx, q, id).Scan(
		&p.ID, &p.StudentID, &p.CourseID, &p.TotalSessions, &p.RemainingSessions,
		&p.PurchasedAt, &p.ExpiresAt, &p.Status, &p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.StudentPackage{}, ErrPackageNotFound
		}
		return model.StudentPackage{}, fmt.Errorf("get package: %w", err)
	}
	return p, nil
}

// UpdateStudentPackage applies the provided fields (nil keeps the stored value).
func (r *SchoolRepository) UpdateStudentPackage(ctx context.Context, id string, req model.UpdatePackageRequest, expiresAt any) (model.StudentPackage, error) {
	const q = `
		UPDATE student_packages
		SET total_sessions     = COALESCE($2, total_sessions),
		    remaining_sessions = COALESCE($3, remaining_sessions),
		    expires_at         = COALESCE($4::timestamptz, expires_at),
		    status             = COALESCE($5, status)
		WHERE id = $1::uuid
		RETURNING id::text, student_id::text, course_id::text, total_sessions, remaining_sessions,
		          purchased_at, expires_at, status, created_at, updated_at
	`
	var p model.StudentPackage
	err := r.pool.QueryRow(ctx, q, id, req.TotalSessions, req.RemainingSessions, expiresAt, req.Status).Scan(
		&p.ID, &p.StudentID, &p.CourseID, &p.TotalSessions, &p.RemainingSessions,
		&p.PurchasedAt, &p.ExpiresAt, &p.Status, &p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.StudentPackage{}, ErrPackageNotFound
		}
		return model.StudentPackage{}, fmt.Errorf("update student package: %w", err)
	}
	return p, nil
}

// CancelStudentPackage soft-deletes a package by setting status='cancelled'.
func (r *SchoolRepository) CancelStudentPackage(ctx context.Context, id string) error {
	tag, err := r.pool.Exec(ctx, `
		UPDATE student_packages
		SET status = 'cancelled'
		WHERE id = $1::uuid AND status <> 'cancelled'
	`, id)
	if err != nil {
		return fmt.Errorf("cancel student package: %w", err)
	}
	if tag.RowsAffected() == 0 {
		var exists bool
		if err := r.pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM student_packages WHERE id = $1::uuid)`, id).Scan(&exists); err != nil {
			return fmt.Errorf("check package existence: %w", err)
		}
		if !exists {
			return ErrPackageNotFound
		}
		return fmt.Errorf("%w: package is already cancelled", ErrConflict)
	}
	return nil
}

// UpdateLessonLog edits the mutable fields of a lesson log; schedule/teacher/student
// bindings stay immutable.
func (r *SchoolRepository) UpdateLessonLog(ctx context.Context, id string, req model.UpdateLessonLogRequest) (model.LessonLog, error) {
	const q = `
		UPDATE lesson_logs
		SET topic = $2,
		    summary = $3,
		    homework = $4,
		    practice_minutes = $5,
		    image_path = $6,
		    image_size_bytes = $7
		WHERE id = $1::uuid
		RETURNING id::text, schedule_id::text, teacher_id::text, student_id::text, topic, summary, homework,
		          practice_minutes, image_path, image_size_bytes, created_at, updated_at
	`
	var l model.LessonLog
	err := r.pool.QueryRow(ctx, q, id, req.Topic, req.Summary, req.Homework, req.PracticeMinutes, req.ImagePath, req.ImageSizeBytes).Scan(
		&l.ID, &l.ScheduleID, &l.TeacherID, &l.StudentID, &l.Topic, &l.Summary, &l.Homework,
		&l.PracticeMinutes, &l.ImagePath, &l.ImageSizeBytes, &l.CreatedAt, &l.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.LessonLog{}, ErrLessonLogNotFound
		}
		return model.LessonLog{}, fmt.Errorf("update lesson log: %w", err)
	}
	return l, nil
}

// GetLessonLogByID loads one lesson log for audit details before deletion.
func (r *SchoolRepository) GetLessonLogByID(ctx context.Context, id string) (model.LessonLog, error) {
	const q = `
		SELECT id::text, schedule_id::text, teacher_id::text, student_id::text, topic, summary, homework,
		       practice_minutes, image_path, image_size_bytes, created_at, updated_at
		FROM lesson_logs
		WHERE id = $1::uuid
	`
	var l model.LessonLog
	err := r.pool.QueryRow(ctx, q, id).Scan(
		&l.ID, &l.ScheduleID, &l.TeacherID, &l.StudentID, &l.Topic, &l.Summary, &l.Homework,
		&l.PracticeMinutes, &l.ImagePath, &l.ImageSizeBytes, &l.CreatedAt, &l.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.LessonLog{}, ErrLessonLogNotFound
		}
		return model.LessonLog{}, fmt.Errorf("get lesson log: %w", err)
	}
	return l, nil
}
