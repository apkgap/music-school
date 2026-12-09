package model

// BucketCount is one histogram bar (label + count). Student age buckets also
// carry the band's Thai name and its dominant instrument; staff buckets leave
// those fields empty so they are omitted from the payload.
type BucketCount struct {
	Label         string  `json:"label"`
	Count         int     `json:"count"`
	Avg           float64 `json:"avg,omitempty"`
	Sub           string  `json:"sub,omitempty"`
	TopInstrument *string `json:"top_instrument,omitempty"`
}

// KeyCount is one category slice (pie/donut or grouped bar).
type KeyCount struct {
	Key   string `json:"key"`
	Label string `json:"label"`
	Count int    `json:"count"`
}

// FinanceTotals is the money/count rollup of a finance window. It is embedded
// in FinanceMonth so each month row and the year totals share one shape.
type FinanceTotals struct {
	Revenue      float64 `json:"revenue"`
	TeacherGross float64 `json:"teacher_gross"`
	TeacherTax   float64 `json:"teacher_tax"`
	TeacherNet   float64 `json:"teacher_net"`
	StaffCost    float64 `json:"staff_cost"`
	NetProfit    float64 `json:"net_profit"`
	NewStudents  int     `json:"new_students"`
	Renewals     int     `json:"renewals"`
	RenewalRate  float64 `json:"renewal_rate"`
}

// FinanceMonth is one calendar month of the performance series.
type FinanceMonth struct {
	Month string `json:"month"`
	FinanceTotals
}

// MethodRevenue is tuition income grouped by payment method.
type MethodRevenue struct {
	Method string  `json:"method"`
	Label  string  `json:"label"`
	Total  float64 `json:"total"`
	Count  int     `json:"count"`
}

// CourseRevenue is income grouped by the course instrument.
type CourseRevenue struct {
	Course string  `json:"course"`
	Total  float64 `json:"total"`
}

// TeacherCostRow is one teacher's payout totals for the analytics year.
type TeacherCostRow struct {
	TeacherName string  `json:"teacher_name"`
	Gross       float64 `json:"gross"`
	Tax         float64 `json:"tax"`
	Net         float64 `json:"net"`
}

// FinanceAnalytics powers the performance (ผลประกอบการ) charts for one year.
type FinanceAnalytics struct {
	Year     int              `json:"year"`
	Monthly  []FinanceMonth   `json:"monthly"`
	ByMethod []MethodRevenue  `json:"by_method"`
	ByCourse []CourseRevenue  `json:"by_course"`
	Teachers []TeacherCostRow `json:"teachers"`
	Totals   FinanceTotals    `json:"totals"`
}

// MonthCount is one month of a count trend (new signups per month).
type MonthCount struct {
	Month string `json:"month"`
	Count int    `json:"count"`
}

// StudentAnalytics powers the นักเรียน analytics subpage.
type StudentAnalytics struct {
	Total       int           `json:"total"`
	Active      int           `json:"active"`
	Inactive    int           `json:"inactive"`
	AgeAvg      float64       `json:"age_avg"`
	AgeMedian   float64       `json:"age_median"`
	AgeBuckets  []BucketCount `json:"age_buckets"`
	Genders     []KeyCount    `json:"genders"`
	Tiers       []KeyCount    `json:"tiers"`
	NewByMonth  []MonthCount  `json:"new_by_month"`
}

// StaffAnalytics powers the พนักงาน demographic charts.
type StaffAnalytics struct {
	Total      int           `json:"total"`
	Active     int           `json:"active"`
	AgeAvg     float64       `json:"age_avg"`
	AgeBuckets []BucketCount `json:"age_buckets"`
	ByType     []KeyCount    `json:"by_type"`
	ByPosition []BucketCount `json:"by_position"`
}
