package service

import (
	"context"
	"fmt"
	"strings"
	"time"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

// ReportService aggregates management statistics for admin and teacher dashboards.
type ReportService struct {
	repo *repository.ReportRepository
}

// NewReportService constructs a ReportService.
func NewReportService(repo *repository.ReportRepository) *ReportService {
	return &ReportService{repo: repo}
}

// monthWindow resolves a report range: when both bounds are absent it defaults
// to the current calendar month; a single bound expands to a one-month window
// anchored on the provided date.
func monthWindow(fromRaw, toRaw string, now time.Time) (time.Time, time.Time, error) {
	fromRaw = strings.TrimSpace(fromRaw)
	toRaw = strings.TrimSpace(toRaw)
	periodStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	from, to := periodStart, periodStart.AddDate(0, 1, 0)

	if fromRaw != "" {
		parsed, err := time.Parse("2006-01-02", fromRaw)
		if err != nil {
			return time.Time{}, time.Time{}, fmt.Errorf("%w: from must be YYYY-MM-DD", ErrInvalidInput)
		}
		from = parsed
		if toRaw == "" {
			to = parsed.AddDate(0, 1, 0)
		}
	}
	if toRaw != "" {
		parsed, err := time.Parse("2006-01-02", toRaw)
		if err != nil {
			return time.Time{}, time.Time{}, fmt.Errorf("%w: to must be YYYY-MM-DD", ErrInvalidInput)
		}
		to = parsed.AddDate(0, 0, 1)
		if fromRaw == "" {
			from = time.Date(parsed.Year(), parsed.Month(), 1, 0, 0, 0, 0, parsed.Location())
		}
	}
	if !to.After(from) {
		return time.Time{}, time.Time{}, fmt.Errorf("%w: to must not be before from", ErrInvalidInput)
	}
	return from, to, nil
}

// Summary aggregates revenue, attendance, schedule, package, and enrollment stats.
func (s *ReportService) Summary(ctx context.Context, from, to string) (model.ReportSummary, error) {
	start, end, err := monthWindow(from, to, time.Now())
	if err != nil {
		return model.ReportSummary{}, err
	}
	return s.repo.Summary(ctx, start, end)
}

// Revenue returns monthly paid revenue with zero-filled month gaps.
func (s *ReportService) Revenue(ctx context.Context, from, to string) (model.RevenueReport, error) {
	start, end, err := monthWindow(from, to, time.Now())
	if err != nil {
		return model.RevenueReport{}, err
	}
	rows, err := s.repo.RevenueByMonth(ctx, start, end)
	if err != nil {
		return model.RevenueReport{}, fmt.Errorf("revenue report: %w", err)
	}
	byMonth := make(map[string]float64, len(rows))
	for _, row := range rows {
		byMonth[row.Month] = row.Total
	}
	items := make([]model.RevenuePoint, 0)
	for cursor := start; cursor.Before(end); cursor = cursor.AddDate(0, 1, 0) {
		key := cursor.Format("2006-01")
		items = append(items, model.RevenuePoint{Month: key, Total: byMonth[key]})
	}
	return model.RevenueReport{Items: items}, nil
}

// Attendance returns per-teacher attendance aggregates.
func (s *ReportService) Attendance(ctx context.Context, from, to string) (model.AttendanceReport, error) {
	start, end, err := monthWindow(from, to, time.Now())
	if err != nil {
		return model.AttendanceReport{}, err
	}
	rows, err := s.repo.AttendanceByTeacher(ctx, start, end)
	if err != nil {
		return model.AttendanceReport{}, fmt.Errorf("attendance report: %w", err)
	}
	return model.AttendanceReport{Items: rows}, nil
}
