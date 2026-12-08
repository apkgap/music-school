package service

import (
	"context"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

// HolidayService manages school closure dates and audits their changes.
type HolidayService struct {
	repo      *repository.HolidayRepository
	auditRepo *repository.AuditRepository
}

// NewHolidayService constructs a HolidayService.
func NewHolidayService(repo *repository.HolidayRepository, auditRepo *repository.AuditRepository) *HolidayService {
	return &HolidayService{repo: repo, auditRepo: auditRepo}
}

// List returns holidays in an inclusive YYYY-MM-DD window.
func (s *HolidayService) List(ctx context.Context, from, to string) ([]model.Holiday, error) {
	from = strings.TrimSpace(from)
	to = strings.TrimSpace(to)
	if from != "" {
		if _, err := time.Parse("2006-01-02", from); err != nil {
			return nil, fmt.Errorf("%w: from must be YYYY-MM-DD", ErrInvalidInput)
		}
	}
	if to != "" {
		if _, err := time.Parse("2006-01-02", to); err != nil {
			return nil, fmt.Errorf("%w: to must be YYYY-MM-DD", ErrInvalidInput)
		}
	}
	if from != "" && to != "" && to < from {
		return nil, fmt.Errorf("%w: to must not be before from", ErrInvalidInput)
	}
	return s.repo.List(ctx, from, to)
}

func validateHolidayRequest(req *model.UpsertHolidayRequest) error {
	req.HolidayDate = strings.TrimSpace(req.HolidayDate)
	if _, err := time.Parse("2006-01-02", req.HolidayDate); err != nil {
		return fmt.Errorf("%w: holiday_date must be YYYY-MM-DD", ErrInvalidInput)
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		return fmt.Errorf("%w: name is required", ErrInvalidInput)
	}
	if utf8.RuneCountInString(req.Name) > 150 {
		return fmt.Errorf("%w: name must be at most 150 characters", ErrInvalidInput)
	}
	if req.Note != nil {
		trimmed := strings.TrimSpace(*req.Note)
		req.Note = &trimmed
	}
	return nil
}

// Create adds a holiday (duplicate dates surface as a unique-constraint 409).
func (s *HolidayService) Create(ctx context.Context, actorID string, req model.UpsertHolidayRequest) (model.Holiday, error) {
	if err := validateHolidayRequest(&req); err != nil {
		return model.Holiday{}, err
	}
	created, err := s.repo.Create(ctx, req)
	if err != nil {
		return model.Holiday{}, fmt.Errorf("create holiday: %w", err)
	}
	s.auditRepo.Record(ctx, actorID, "holiday.create", "holiday", &created.ID, map[string]any{
		"holiday_date": created.HolidayDate,
		"name":         created.Name,
	})
	return created, nil
}

// Update changes an existing holiday.
func (s *HolidayService) Update(ctx context.Context, actorID, id string, req model.UpsertHolidayRequest) (model.Holiday, error) {
	if err := validateUUID(id, "holiday id"); err != nil {
		return model.Holiday{}, err
	}
	if err := validateHolidayRequest(&req); err != nil {
		return model.Holiday{}, err
	}
	updated, err := s.repo.Update(ctx, id, req)
	if err != nil {
		return model.Holiday{}, fmt.Errorf("update holiday: %w", err)
	}
	s.auditRepo.Record(ctx, actorID, "holiday.update", "holiday", &updated.ID, map[string]any{
		"holiday_date": updated.HolidayDate,
		"name":         updated.Name,
	})
	return updated, nil
}

// Delete removes a holiday.
func (s *HolidayService) Delete(ctx context.Context, actorID, id string) error {
	if err := validateUUID(id, "holiday id"); err != nil {
		return err
	}
	existing, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return fmt.Errorf("load holiday for audit: %w", err)
	}
	if err := s.repo.Delete(ctx, id); err != nil {
		return fmt.Errorf("delete holiday: %w", err)
	}
	s.auditRepo.Record(ctx, actorID, "holiday.delete", "holiday", &id, map[string]any{
		"holiday_date": existing.HolidayDate,
		"name":         existing.Name,
	})
	return nil
}
