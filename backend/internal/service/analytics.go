package service

import (
	"context"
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

var staffBands = []ageBand{
	{0, 24, "≤24"}, {25, 29, "25–29"}, {30, 34, "30–34"}, {35, 39, "35–39"},
	{40, 49, "40–49"}, {50, math.MaxInt32, "50+"},
}

// studentAgeBands are the age groups the repository buckets students into; the
// band key is the group label the query returns, sub names the school stage.
var studentAgeBands = []struct {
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

// studentAgeBuckets shapes the repository's raw bands into zero-filled chart
// buckets carrying the Thai band label and the band's top instrument.
func studentAgeBuckets(rows []repository.AgeBucketRow) []model.BucketCount {
	byGroup := make(map[string]repository.AgeBucketRow, len(rows))
	for _, row := range rows {
		byGroup[row.Group] = row
	}
	out := make([]model.BucketCount, 0, len(studentAgeBands))
	for _, band := range studentAgeBands {
		bucket := model.BucketCount{Label: band.label, Sub: band.sub}
		if row, ok := byGroup[band.grp]; ok {
			bucket.Count = row.Count
			bucket.TopInstrument = row.Instrument
		}
		out = append(out, bucket)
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

// roundMoney keeps every currency figure at two decimal places.
func roundMoney(value float64) float64 {
	return math.Round(value*100) / 100
}

// renewalRate is the percentage of package purchases that were renewals,
// rounded to one decimal place; zero when nothing was purchased.
func renewalRate(newStudents, renewals int) float64 {
	total := newStudents + renewals
	if total == 0 {
		return 0
	}
	return math.Round(float64(renewals)/float64(total)*1000) / 10
}

// finalizeFinanceTotals rounds the money fields and derives the two computed
// measures — profit after teacher and staff cost, and the renewal percentage.
func finalizeFinanceTotals(t *model.FinanceTotals) {
	t.Revenue = roundMoney(t.Revenue)
	t.TeacherGross = roundMoney(t.TeacherGross)
	t.TeacherTax = roundMoney(t.TeacherTax)
	t.TeacherNet = roundMoney(t.TeacherNet)
	t.StaffCost = roundMoney(t.StaffCost)
	t.NetProfit = roundMoney(t.Revenue - t.TeacherNet - t.StaffCost)
	t.RenewalRate = renewalRate(t.NewStudents, t.Renewals)
}

// Students builds the นักเรียน analytics payload.
func (s *AnalyticsService) Students(ctx context.Context) (model.StudentAnalytics, error) {
	ages, err := s.repo.StudentAges(ctx)
	if err != nil {
		return model.StudentAnalytics{}, err
	}
	buckets, err := s.repo.StudentAgeGroups(ctx)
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
		AgeBuckets: studentAgeBuckets(buckets),
		Genders:    genders,
		Tiers:      tiers,
		NewByMonth: series,
	}, nil
}

// Finance builds the ผลประกอบการ payload for a calendar year (default: the
// current one) — monthly revenue against teacher and staff cost, the income
// split by method and course, per-teacher payouts and the year totals.
func (s *AnalyticsService) Finance(ctx context.Context, yearRaw string) (model.FinanceAnalytics, error) {
	year, err := dashboardYear(yearRaw)
	if err != nil {
		return model.FinanceAnalytics{}, err
	}

	months, err := s.repo.FinanceMonths(ctx, year)
	if err != nil {
		return model.FinanceAnalytics{}, err
	}
	var totals model.FinanceTotals
	for i := range months {
		finalizeFinanceTotals(&months[i].FinanceTotals)
		m := &months[i]
		totals.Revenue += m.Revenue
		totals.TeacherGross += m.TeacherGross
		totals.TeacherTax += m.TeacherTax
		totals.TeacherNet += m.TeacherNet
		totals.StaffCost += m.StaffCost
		totals.NewStudents += m.NewStudents
		totals.Renewals += m.Renewals
	}
	finalizeFinanceTotals(&totals)

	methods, err := s.repo.RevenueByMethod(ctx, year)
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
	courses, err := s.repo.RevenueByCourse(ctx, year)
	if err != nil {
		return model.FinanceAnalytics{}, err
	}
	teachers, err := s.repo.TeacherCosts(ctx, year)
	if err != nil {
		return model.FinanceAnalytics{}, err
	}
	for i := range teachers {
		teachers[i].Gross = roundMoney(teachers[i].Gross)
		teachers[i].Tax = roundMoney(teachers[i].Tax)
		teachers[i].Net = roundMoney(teachers[i].Net)
	}

	return model.FinanceAnalytics{
		Year:     year,
		Monthly:  months,
		ByMethod: methods,
		ByCourse: courses,
		Teachers: teachers,
		Totals:   totals,
	}, nil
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
		count  int
		salary float64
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
