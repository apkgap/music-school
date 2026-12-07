package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

const maxBulkAttendanceItems = 40

var (
	ErrInvalidInput         = errors.New("invalid input")
	ErrScheduleNotFound     = repository.ErrScheduleNotFound
	ErrScheduleCancelled    = repository.ErrScheduleCancelled
	ErrEnrollmentNotFound   = repository.ErrEnrollmentNotFound
	ErrPackageNotFound      = repository.ErrPackageNotFound
	ErrPackageInactive      = repository.ErrPackageInactive
	ErrInsufficientSessions = repository.ErrInsufficientSessions
	ErrPackageRestoreLimit  = repository.ErrPackageRestoreLimit
)

// ScheduleService enforces business rules and validation for schedules and bulk attendance.
type ScheduleService struct {
	repo *repository.ScheduleRepository
}

// NewScheduleService constructs a ScheduleService.
func NewScheduleService(repo *repository.ScheduleRepository) *ScheduleService {
	return &ScheduleService{repo: repo}
}

// ListSchedules returns all schedules with active enrollment counts.
func (s *ScheduleService) ListSchedules(ctx context.Context) ([]model.Schedule, error) {
	schedules, err := s.repo.ListSchedules(ctx)
	if err != nil {
		return nil, fmt.Errorf("list schedules: %w", err)
	}
	return schedules, nil
}

// BulkCheckIn validates the bulk attendance payload and delegates atomic processing to the repository.
func (s *ScheduleService) BulkCheckIn(
	ctx context.Context,
	scheduleID string,
	req model.BulkAttendanceRequest,
) (*model.BulkAttendanceResult, error) {
	trimmedScheduleID := strings.TrimSpace(scheduleID)
	if trimmedScheduleID == "" {
		return nil, fmt.Errorf("%w: schedule id is required", ErrInvalidInput)
	}
	parsedScheduleID, err := uuid.Parse(trimmedScheduleID)
	if err != nil {
		return nil, fmt.Errorf("%w: schedule id must be a valid UUID", ErrInvalidInput)
	}

	if len(req.Items) == 0 {
		return nil, fmt.Errorf("%w: items must contain at least 1 student", ErrInvalidInput)
	}
	if len(req.Items) > maxBulkAttendanceItems {
		return nil, fmt.Errorf("%w: items cannot exceed %d students per session", ErrInvalidInput, maxBulkAttendanceItems)
	}

	seenStudents := make(map[string]struct{}, len(req.Items))
	normalizedItems := make([]model.BulkAttendanceItem, 0, len(req.Items))

	for i, item := range req.Items {
		trimmedStudentID := strings.TrimSpace(item.StudentID)
		if trimmedStudentID == "" {
			return nil, fmt.Errorf("%w: items[%d].student_id is required", ErrInvalidInput, i)
		}
		parsedStudentID, err := uuid.Parse(trimmedStudentID)
		if err != nil {
			return nil, fmt.Errorf("%w: items[%d].student_id must be a valid UUID", ErrInvalidInput, i)
		}

		canonicalStudentID := parsedStudentID.String()
		if _, exists := seenStudents[canonicalStudentID]; exists {
			return nil, fmt.Errorf("%w: duplicate student_id %s", ErrInvalidInput, canonicalStudentID)
		}
		seenStudents[canonicalStudentID] = struct{}{}

		status := strings.ToLower(strings.TrimSpace(item.Status))
		if !isValidAttendanceStatus(status) {
			return nil, fmt.Errorf("%w: items[%d].status must be one of present, absent, late, excused", ErrInvalidInput, i)
		}

		normalizedItems = append(normalizedItems, model.BulkAttendanceItem{
			StudentID: canonicalStudentID,
			Status:    status,
			Remarks:   strings.TrimSpace(item.Remarks),
		})
	}

	result, err := s.repo.ApplyBulkAttendance(ctx, parsedScheduleID.String(), normalizedItems)
	if err != nil {
		return nil, fmt.Errorf("apply bulk attendance: %w", err)
	}

	return result, nil
}

func isValidAttendanceStatus(status string) bool {
	switch status {
	case model.AttendanceStatusPresent,
		model.AttendanceStatusAbsent,
		model.AttendanceStatusLate,
		model.AttendanceStatusExcused:
		return true
	default:
		return false
	}
}
