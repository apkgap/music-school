package service

import (
	"context"
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

// DashboardService assembles the analytics dashboard payloads.
type DashboardService struct {
	repo *repository.DashboardRepository
}

// NewDashboardService constructs a DashboardService.
func NewDashboardService(repo *repository.DashboardRepository) *DashboardService {
	return &DashboardService{repo: repo}
}

func dashboardYear(raw string) (int, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "0" || strings.EqualFold(trimmed, "all") {
		return 0, nil
	}
	year := time.Now().Year()
	if trimmed != "" {
		parsed, err := strconv.Atoi(trimmed)
		if err != nil || parsed < 2000 || parsed > 2100 {
			return 0, fmt.Errorf("%w: year must be a 4-digit year", ErrInvalidInput)
		}
		year = parsed
	}
	return year, nil
}

// EnrollmentHeatmap returns day/month/year rollups for the calendar heatmap.
func (s *DashboardService) EnrollmentHeatmap(ctx context.Context, yearRaw, instrument string) (model.EnrollmentHeatmap, error) {
	year, err := dashboardYear(yearRaw)
	if err != nil {
		return model.EnrollmentHeatmap{}, err
	}
	instrument = strings.TrimSpace(instrument)
	if strings.EqualFold(instrument, "all") {
		instrument = ""
	}

	days, err := s.repo.EnrollmentHeatDays(ctx, year, instrument)
	if err != nil {
		return model.EnrollmentHeatmap{}, err
	}
	months, err := s.repo.EnrollmentHeatMonths(ctx, year, instrument)
	if err != nil {
		return model.EnrollmentHeatmap{}, err
	}
	years, err := s.repo.EnrollmentHeatYears(ctx, instrument)
	if err != nil {
		return model.EnrollmentHeatmap{}, err
	}
	return model.EnrollmentHeatmap{
		Year:       year,
		Instrument: instrument,
		Days:       days,
		Months:     months,
		Years:      years,
	}, nil
}

// ScheduleHeatmap returns the weekday/hour density matrix.
func (s *DashboardService) ScheduleHeatmap(ctx context.Context, yearRaw string) (model.ScheduleHeatmap, error) {
	year, err := dashboardYear(yearRaw)
	if err != nil {
		return model.ScheduleHeatmap{}, err
	}
	cells, err := s.repo.ScheduleCells(ctx, year)
	if err != nil {
		return model.ScheduleHeatmap{}, err
	}
	totalRooms, err := s.repo.ActiveRoomCount(ctx)
	if err != nil {
		return model.ScheduleHeatmap{}, err
	}
	for i := range cells {
		if totalRooms > 0 {
			cells[i].OccupancyRate = math.Round(float64(cells[i].RoomsUsed)/float64(totalRooms)*1000) / 1000
		}
	}
	return model.ScheduleHeatmap{TotalRooms: totalRooms, Cells: cells}, nil
}
