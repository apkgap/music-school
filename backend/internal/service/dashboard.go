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
	year := time.Now().Year()
	if trimmed := strings.TrimSpace(raw); trimmed != "" {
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

var ageGroupMeta = []struct {
	grp   string
	label string
	sub   string
}{
	{"1", "4-6 ปี", "ปฐมวัย"},
	{"2", "7-12 ปี", "ประถม"},
	{"3", "13-18 ปี", "มัธยม"},
	{"4", "19-25 ปี", "นักศึกษา"},
	{"5", "26+ ปี", "วัยทำงาน"},
}

// AgeDistribution returns student age buckets with share and top instrument.
func (s *DashboardService) AgeDistribution(ctx context.Context) (model.AgeDistribution, error) {
	rows, avg, total, err := s.repo.StudentAgeGroups(ctx)
	if err != nil {
		return model.AgeDistribution{}, err
	}
	byGroup := make(map[string]repository.AgeGroupSQL, len(rows))
	for _, r := range rows {
		byGroup[r.Group] = r
	}
	out := model.AgeDistribution{
		Total: total,
		Avg:   math.Round(avg*10) / 10,
		Rows:  make([]model.AgeGroupRow, 0, len(ageGroupMeta)),
	}
	for _, meta := range ageGroupMeta {
		row := model.AgeGroupRow{Label: meta.label, Sub: meta.sub}
		if r, ok := byGroup[meta.grp]; ok {
			row.Count = r.Count
			row.TopInstrument = r.Instrument
			if total > 0 {
				row.Percent = math.Round(float64(r.Count)/float64(total)*1000) / 10
			}
		}
		out.Rows = append(out.Rows, row)
	}
	return out, nil
}

// FinancialSummary returns the monthly revenue/profit/renewal series plus totals.
func (s *DashboardService) FinancialSummary(ctx context.Context, yearRaw string) (model.FinancialSummary, error) {
	year, err := dashboardYear(yearRaw)
	if err != nil {
		return model.FinancialSummary{}, err
	}
	months, err := s.repo.FinancialMonths(ctx, year)
	if err != nil {
		return model.FinancialSummary{}, err
	}
	out := model.FinancialSummary{Year: year, Months: months}
	for i := range out.Months {
		m := &out.Months[i]
		m.NetProfit = math.Round((m.GrossRevenue-m.TeacherPayout-m.StaffCost)*100) / 100
		if m.NewStudents+m.Renewals > 0 {
			m.RenewalRate = math.Round(float64(m.Renewals)/float64(m.NewStudents+m.Renewals)*1000) / 10
		}
		out.Totals.GrossRevenue = math.Round((out.Totals.GrossRevenue+m.GrossRevenue)*100) / 100
		out.Totals.TeacherPayout = math.Round((out.Totals.TeacherPayout+m.TeacherPayout)*100) / 100
		out.Totals.StaffCost = math.Round((out.Totals.StaffCost+m.StaffCost)*100) / 100
		out.Totals.NewStudents += m.NewStudents
		out.Totals.Renewals += m.Renewals
	}
	out.Totals.NetProfit = math.Round((out.Totals.GrossRevenue-out.Totals.TeacherPayout-out.Totals.StaffCost)*100) / 100
	if out.Totals.NewStudents+out.Totals.Renewals > 0 {
		out.Totals.RenewalRate = math.Round(float64(out.Totals.Renewals)/float64(out.Totals.NewStudents+out.Totals.Renewals)*1000) / 10
	}
	out.Totals.Month = "totals"
	return out, nil
}
