package service

import (
	"context"
	"errors"
	"fmt"
	"log"
	"strings"

	"github.com/jackc/pgx/v5"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

var validPackageStatuses = map[string]bool{
	"active":    true,
	"completed": true,
	"expired":   true,
	"cancelled": true,
}

// UpdatePackage edits mutable package fields with an explicit
// remaining_sessions <= total_sessions guard (maps to chk_remaining_lte_total).
func (s *SchoolService) UpdatePackage(ctx context.Context, actorID, id string, req model.UpdatePackageRequest) (model.StudentPackage, error) {
	if err := validateUUID(id, "package id"); err != nil {
		return model.StudentPackage{}, err
	}
	current, err := s.repo.GetPackageByID(ctx, id)
	if err != nil {
		return model.StudentPackage{}, err
	}

	if req.TotalSessions != nil && *req.TotalSessions < 1 {
		return model.StudentPackage{}, fmt.Errorf("%w: total_sessions must be at least 1", ErrInvalidInput)
	}
	if req.RemainingSessions != nil && *req.RemainingSessions < 0 {
		return model.StudentPackage{}, fmt.Errorf("%w: remaining_sessions cannot be negative", ErrInvalidInput)
	}
	if req.Status != nil && !validPackageStatuses[*req.Status] {
		return model.StudentPackage{}, fmt.Errorf("%w: status must be one of active, completed, expired, cancelled", ErrInvalidInput)
	}

	var expiresAt any
	if req.ExpiresAt != nil && strings.TrimSpace(*req.ExpiresAt) != "" {
		parsed, err := parseDateValue(*req.ExpiresAt)
		if err != nil {
			return model.StudentPackage{}, err
		}
		expiresAt = parsed
	}

	mergedTotal, mergedRemaining := current.TotalSessions, current.RemainingSessions
	if req.TotalSessions != nil {
		mergedTotal = *req.TotalSessions
	}
	if req.RemainingSessions != nil {
		mergedRemaining = *req.RemainingSessions
	}
	if mergedRemaining > mergedTotal {
		return model.StudentPackage{}, fmt.Errorf(
			"%w: remaining_sessions (%d) cannot exceed total_sessions (%d)", ErrInvalidInput, mergedRemaining, mergedTotal,
		)
	}

	updated, err := s.repo.UpdateStudentPackage(ctx, id, req, expiresAt)
	if err != nil {
		return model.StudentPackage{}, fmt.Errorf("update package: %w", err)
	}
	s.auditRepo.Record(ctx, actorID, "package.update", "student_package", &updated.ID, map[string]any{
		"student_id":         updated.StudentID,
		"total_sessions":     updated.TotalSessions,
		"remaining_sessions": updated.RemainingSessions,
		"status":             updated.Status,
	})
	return updated, nil
}

// CancelPackage soft-deletes a package by marking it cancelled.
func (s *SchoolService) CancelPackage(ctx context.Context, actorID, id string) error {
	if err := validateUUID(id, "package id"); err != nil {
		return err
	}
	if err := s.repo.CancelStudentPackage(ctx, id); err != nil {
		return fmt.Errorf("cancel package: %w", err)
	}
	s.auditRepo.Record(ctx, actorID, "package.cancel", "student_package", &id, nil)
	return nil
}

// UpdateLessonLog edits the content of an existing lesson log entry.
func (s *SchoolService) UpdateLessonLog(ctx context.Context, actorID, id string, req model.UpdateLessonLogRequest) (model.LessonLog, error) {
	if err := validateUUID(id, "lesson log id"); err != nil {
		return model.LessonLog{}, err
	}
	req.Topic = strings.TrimSpace(req.Topic)
	if req.Topic == "" {
		return model.LessonLog{}, fmt.Errorf("%w: topic is required", ErrInvalidInput)
	}
	if req.PracticeMinutes != nil && *req.PracticeMinutes < 0 {
		return model.LessonLog{}, fmt.Errorf("%w: practice_minutes cannot be negative", ErrInvalidInput)
	}
	updated, err := s.repo.UpdateLessonLog(ctx, id, req)
	if err != nil {
		return model.LessonLog{}, fmt.Errorf("update lesson log: %w", err)
	}
	s.auditRepo.Record(ctx, actorID, "lesson_log.update", "lesson_log", &updated.ID, map[string]any{
		"schedule_id": updated.ScheduleID,
		"student_id":  updated.StudentID,
		"topic":       updated.Topic,
	})
	return updated, nil
}

// DeleteLessonLog removes a lesson log and records the audit trail.
func (s *SchoolService) DeleteLessonLog(ctx context.Context, actorID, id string) error {
	if err := validateUUID(id, "lesson log id"); err != nil {
		return err
	}
	existing, err := s.repo.GetLessonLogByID(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.DeleteByID(ctx, "lesson_logs", id); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return repository.ErrLessonLogNotFound
		}
		return fmt.Errorf("delete lesson log: %w", err)
	}
	s.auditRepo.Record(ctx, actorID, "lesson_log.delete", "lesson_log", &existing.ID, map[string]any{
		"schedule_id": existing.ScheduleID,
		"student_id":  existing.StudentID,
		"topic":       existing.Topic,
	})
	return nil
}

// UpdateAttendance corrects one attendance row, keeping package sessions and
// schedule status in sync inside a single transaction.
func (s *SchoolService) UpdateAttendance(ctx context.Context, actorID, id string, req model.UpdateAttendanceRequest) (model.AttendanceLog, error) {
	if err := validateUUID(id, "attendance id"); err != nil {
		return model.AttendanceLog{}, err
	}
	status := strings.ToLower(strings.TrimSpace(req.Status))
	if !isValidAttendanceStatus(status) {
		return model.AttendanceLog{}, fmt.Errorf("%w: status must be one of present, absent, late, excused", ErrInvalidInput)
	}

	result, err := s.scheduleRepo.UpdateAttendanceStatus(ctx, id, status, req.Remarks, req.Remarks != nil)
	if err != nil {
		return model.AttendanceLog{}, fmt.Errorf("update attendance: %w", err)
	}
	log.Printf("attendance corrected: id=%s %s->%s deducted=%v restored=%v", result.Log.ID, result.OldStatus, result.Log.Status, result.Deducted, result.Restored)
	s.auditRepo.Record(ctx, actorID, "attendance.update", "attendance_log", &result.Log.ID, map[string]any{
		"schedule_id":     result.Log.ScheduleID,
		"student_id":      result.Log.StudentID,
		"package_id":      result.PackageID,
		"old_status":      result.OldStatus,
		"new_status":      result.Log.Status,
		"session_changed": result.Deducted || result.Restored,
	})
	return result.Log, nil
}
