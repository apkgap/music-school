package service

import (
	"context"
	"fmt"
	"log"
	"strconv"
	"strings"
	"time"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

const (
	defaultPageLimit  = 50
	maxPageLimit      = 200
	defaultAuditLimit = 100
)

// parsePage reads the 1-based page query parameter.
func parsePage(raw string) (int, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return 1, nil
	}
	page, err := strconv.Atoi(raw)
	if err != nil || page < 1 {
		return 0, fmt.Errorf("%w: page must be a positive integer", ErrInvalidInput)
	}
	return page, nil
}

// parseLimit reads the per-page limit query parameter.
func parseLimit(raw string, def, max int) (int, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return def, nil
	}
	limit, err := strconv.Atoi(raw)
	if err != nil || limit < 1 || limit > max {
		return 0, fmt.Errorf("%w: limit must be between 1 and %d", ErrInvalidInput, max)
	}
	return limit, nil
}

// parseDateValue parses either YYYY-MM-DD or a full RFC3339 timestamp.
func parseDateValue(raw string) (time.Time, error) {
	raw = strings.TrimSpace(raw)
	if t, err := time.Parse(time.RFC3339, raw); err == nil {
		return t, nil
	}
	if t, err := time.Parse("2006-01-02", raw); err == nil {
		return t, nil
	}
	return time.Time{}, fmt.Errorf("%w: date must be YYYY-MM-DD or RFC3339", ErrInvalidInput)
}

// AuditService exposes the audit trail for admin reporting.
type AuditService struct {
	repo *repository.AuditRepository
}

// NewAuditService constructs an AuditService.
func NewAuditService(repo *repository.AuditRepository) *AuditService {
	return &AuditService{repo: repo}
}

// List returns a filtered, paginated audit trail.
func (s *AuditService) List(ctx context.Context, entity, actor, from, to, page, limit string) (model.AuditLogList, error) {
	pageNum, err := parsePage(page)
	if err != nil {
		return model.AuditLogList{}, err
	}
	limitNum, err := parseLimit(limit, defaultAuditLimit, maxPageLimit)
	if err != nil {
		return model.AuditLogList{}, err
	}
	filter := model.AuditLogFilter{
		Entity: strings.TrimSpace(entity),
		Actor:  strings.TrimSpace(actor),
		Page:   pageNum,
		Limit:  limitNum,
	}
	if raw := strings.TrimSpace(from); raw != "" {
		parsed, err := time.Parse("2006-01-02", raw)
		if err != nil {
			return model.AuditLogList{}, fmt.Errorf("%w: from must be YYYY-MM-DD", ErrInvalidInput)
		}
		filter.From = &parsed
	}
	if raw := strings.TrimSpace(to); raw != "" {
		parsed, err := time.Parse("2006-01-02", raw)
		if err != nil {
			return model.AuditLogList{}, fmt.Errorf("%w: to must be YYYY-MM-DD", ErrInvalidInput)
		}
		end := parsed.AddDate(0, 0, 1)
		filter.To = &end
	}
	if filter.From != nil && filter.To != nil && filter.To.Before(*filter.From) {
		return model.AuditLogList{}, fmt.Errorf("%w: to must not be before from", ErrInvalidInput)
	}

	items, total, err := s.repo.ListAuditLogs(ctx, filter)
	if err != nil {
		return model.AuditLogList{}, fmt.Errorf("list audit logs: %w", err)
	}
	log.Printf("audit: listed %d entries (total %d)", len(items), total)
	return model.AuditLogList{Items: items, Total: total}, nil
}
