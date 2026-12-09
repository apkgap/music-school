package service

import (
	"context"
	"fmt"
	"math"
	"sort"
	"time"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

// AnalyticsService assembles chart-ready aggregates for the performance
// dashboards (finance, students, staff).
type AnalyticsService struct {
	repo *repository.AnalyticsRepository
}

// NewAnalyticsService constructs an AnalyticsService.
func NewAnalyticsService(repo *repository.AnalyticsRepository) *AnalyticsService {
	return &AnalyticsService{repo: repo}
}

var genderLabels = map[string]string{
	"male": "ชาย", "female": "หญิง", "other": "อื่น ๆ", "unspecified": "ไม่ระบุ",
}

var methodLabels = map[string]string{
	"cash": "เงินสด", "transfer": "โอนธนาคาร", "card": "บัตรเครดิต/เดบิต", "other": "อื่น ๆ",
}

var employmentTypeLabels = map[string]string{
	"full_time": "พนักงานประจำ", "part_time": "พาร์ทไทม์", "contract": "สัญญาจ้าง",
}

type ageBand struct {
	min, max int
	label    string
}

var studentBands = []ageBand{
	{0, 6, "≤6"}, {7, 9, "7–9"}, {10, 12, "10–12"}, {13, 15, "13–15"},
	{16, 18, "16–18"}, {19, 25, "19–25"}, {26, math.MaxInt32, "26+"},
}

var staffBands = []ageBand{
	{0, 24, "≤24"}, {25, 29, "25–29"}, {30, 34, "30–34"}, {35, 39, "35–39"},
	{40, 49, "40–49"}, {50, math.MaxInt32, "50+"},
}

func bucketAges(ages []int, bands []ageBand) []model.BucketCount {
	out := make([]model.BucketCount, 0, len(bands))
	for _, b := range bands {
		count := 0
		for _, a := range ages {
			if a >= b.min && a <= b.max {
				count++
			}
		}
		out = append(out, model.BucketCount{Label: b.label, Count: count})
	}
	return out
}

func medianOf(values []int) float64 {
	if len(values) == 0 {
		return 0
	}
	sorted := make([]int, len(values))
	copy(sorted, values)
	sort.Ints(sorted)
	mid := len(sorted) / 2
	if len(sorted)%2 == 1 {
		return float64(sorted[mid])
	}
	return float64(sorted[mid-1]+sorted[mid]) / 2
}

func avgOf(values []int) float64 {
	if len(values) == 0 {
		return 0
	}
	total := 0
	for _, v := range values {
		total += v
	}
	return math.Round(float64(total)/float64(len(values))*10) / 10
}

// Students builds the นักเรียน analytics payload.
func (s *AnalyticsService) Students(ctx context.Context) (model.StudentAnalytics, error) {
	ages, err := s.repo.StudentAges(ctx)
	if err != nil {
		return model.StudentAnalytics{}, err
	}
	genders, err := s.repo.StudentGenders(ctx)
	if err != nil {
		return model.StudentAnalytics{}, err
	}
	for i := range genders {
		if label, ok := genderLabels[genders[i].Key]; ok {
			genders[i].Label = label
		} else {
			genders[i].Label = genders[i].Key
		}
	}
	tiers, err := s.repo.StudentTiers(ctx)
	if err != nil {
		return model.StudentAnalytics{}, err
	}
	for i := range tiers {
		tiers[i].Label = tiers[i].Key
	}

	now := time.Now()
	from := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location()).AddDate(0, -11, 0)
	newByMonth, err := s.repo.StudentNewByMonth(ctx, from, now.AddDate(0, 0, 1))
	if err != nil {
		return model.StudentAnalytics{}, err
	}
	byMonth := make(map[string]int, len(newByMonth))
	for _, mc := range newByMonth {
		byMonth[mc.Month] = mc.Count
	}
	series := make([]model.MonthCount, 0, 12)
	for cursor := from; !cursor.After(now); cursor = cursor.AddDate(0, 1, 0) {
		key := cursor.Format("2006-01")
		series = append(series, model.MonthCount{Month: key, Count: byMonth[key]})
	}

	var withAges []int
	total, active := 0, 0
	for _, row := range ages {
		total++
		if row.Active {
			active++
		}
		if row.HasBD {
			withAges = append(withAges, row.Age)
		}
	}

	return model.StudentAnalytics{
		Total:      total,
		Active:     active,
		Inactive:   total - active,
		AgeAvg:     avgOf(withAges),
		AgeMedian:  medianOf(withAges),
		AgeBuckets: bucketAges(withAges, studentBands),
		Genders:    genders,
		Tiers:      tiers,
		NewByMonth: series,
	}, nil
}

// Finance builds the ผลประกอบการ payload over the window (default: 6 months
// ending with the current month).
func (s *AnalyticsService) Finance(ctx context.Context, fromRaw, toRaw string) (model.FinanceAnalytics, error) {
	now := time.Now()
	start := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location()).AddDate(0, -5, 0)
	end := start.AddDate(0, 6, 0)
	if fromRaw != "" {
		parsed, err := time.Parse("2006-01", fromRaw)
		if err != nil {
			return model.FinanceAnalytics{}, fmt.Errorf("%w: from must be YYYY-MM", ErrInvalidInput)
		}
		start = time.Date(parsed.Year(), parsed.Month(), 1, 0, 0, 0, 0, now.Location())
	}
	if toRaw != "" {
		parsed, err := time.Parse("2006-01", toRaw)
		if err != nil {
			return model.FinanceAnalytics{}, fmt.Errorf("%w: to must be YYYY-MM", ErrInvalidInput)
		}
		end = time.Date(parsed.Year(), parsed.Month(), 1, 0, 0, 0, 0, now.Location()).AddDate(0, 1, 0)
	}
	if !end.After(start) {
		return model.FinanceAnalytics{}, fmt.Errorf("%w: to must not be before from", ErrInvalidInput)
	}

	revenue, err := s.repo.MonthlyRevenue(ctx, start, end)
	if err != nil {
		return model.FinanceAnalytics{}, err
	}
	teacher, err := s.repo.MonthlyTeacherCost(ctx, start, end)
	if err != nil {
		return model.FinanceAnalytics{}, err
	}
	staff, err := s.repo.MonthlyStaffCost(ctx, start, end)
	if err != nil {
		return model.FinanceAnalytics{}, err
	}
	methods, err := s.repo.RevenueByMethod(ctx, start, end)
	if err != nil {
		return model.FinanceAnalytics{}, err
	}
	for i := range methods {
		if label, ok := methodLabels[methods[i].Method]; ok {
			methods[i].Label = label
		} else {
			methods[i].Label = methods[i].Method
		}
	}
	courses, err := s.repo.RevenueByCourse(ctx, start, end)
	if err != nil {
		return model.FinanceAnalytics{}, err
	}
	teachers, err := s.repo.MonthlyTeacherCostDetail(ctx, start, end)
	if err != nil {
		return model.FinanceAnalytics{}, err
	}

	revBy := map[string]float64{}
	for _, r := range revenue {
		revBy[r.Month] = r.Revenue
	}
	teachBy := map[string]float64{}
	for _, r := range teacher {
		teachBy[r.Month] = r.TeacherCost
	}
	staffBy := map[string]float64{}
	for _, r := range staff {
		staffBy[r.Month] = r.StaffCost
	}

	monthly := make([]model.MonthMoney, 0, 6)
	for cursor := start; cursor.Before(end); cursor = cursor.AddDate(0, 1, 0) {
		key := cursor.Format("2006-01")
		rev, tc, sc := revBy[key], teachBy[key], staffBy[key]
		monthly = append(monthly, model.MonthMoney{
			Month: key, Revenue: rev, TeacherCost: tc, StaffCost: sc,
			Net: math.Round((rev-tc-sc)*100) / 100,
		})
	}

	var out model.FinanceAnalytics
	out.From = start.Format("2006-01")
	out.To = end.AddDate(0, 0, -1).Format("2006-01")
	out.Monthly = monthly
	out.ByMethod = methods
	out.ByCourse = courses
	out.Teachers = teachers
	for _, m := range monthly {
		out.RevenueTotal = math.Round((out.RevenueTotal+m.Revenue)*100) / 100
		out.TeacherCostTotal = math.Round((out.TeacherCostTotal+m.TeacherCost)*100) / 100
		out.StaffCostTotal = math.Round((out.StaffCostTotal+m.StaffCost)*100) / 100
	}
	for _, t := range teachers {
		out.WithheldTaxTotal = math.Round((out.WithheldTaxTotal+t.Tax)*100) / 100
	}
	out.NetTotal = math.Round((out.RevenueTotal-out.TeacherCostTotal-out.StaffCostTotal)*100) / 100
	return out, nil
}

// Staff builds the พนักงาน demographics payload.
func (s *AnalyticsService) Staff(ctx context.Context) (model.StaffAnalytics, error) {
	rows, err := s.repo.StaffProfiles(ctx)
	if err != nil {
		return model.StaffAnalytics{}, err
	}
	var ages []int
	total, active := 0, 0
	typeCounts := map[string]int{}
	positionAgg := map[string]struct {
		count   int
		salary  float64
	}{}
	for _, row := range rows {
		total++
		if row.Active {
			active++
		}
		if row.Age >= 0 {
			ages = append(ages, row.Age)
		}
		typeCounts[row.EmploymentType]++
		agg := positionAgg[row.Position]
		agg.count++
		agg.salary += row.Salary
		positionAgg[row.Position] = agg
	}
	byType := make([]model.KeyCount, 0, len(typeCounts))
	for key, count := range typeCounts {
		label := employmentTypeLabels[key]
		if label == "" {
			label = key
		}
		byType = append(byType, model.KeyCount{Key: key, Label: label, Count: count})
	}
	sort.Slice(byType, func(i, j int) bool { return byType[i].Count > byType[j].Count })

	byPosition := make([]model.BucketCount, 0, len(positionAgg))
	for name, agg := range positionAgg {
		byPosition = append(byPosition, model.BucketCount{
			Label: name,
			Count: agg.count,
			Avg:   math.Round(agg.salary/float64(agg.count)),
		})
	}
	sort.Slice(byPosition, func(i, j int) bool { return byPosition[i].Count > byPosition[j].Count })

	return model.StaffAnalytics{
		Total:      total,
		Active:     active,
		AgeAvg:     avgOf(ages),
		AgeBuckets: bucketAges(ages, staffBands),
		ByType:     byType,
		ByPosition: byPosition,
	}, nil
}
