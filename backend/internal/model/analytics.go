package model

// BucketCount is one histogram bar (label + count).
type BucketCount struct {
	Label string  `json:"label"`
	Count int     `json:"count"`
	Avg   float64 `json:"avg,omitempty"`
}

// KeyCount is one category slice (pie/donut or grouped bar).
type KeyCount struct {
	Key   string `json:"key"`
	Label string `json:"label"`
	Count int    `json:"count"`
}

// MonthMoney is one month of a financial trend series.
type MonthMoney struct {
	Month      string  `json:"month"`
	Revenue    float64 `json:"revenue"`
	TeacherCost float64 `json:"teacher_cost"`
	StaffCost  float64 `json:"staff_cost"`
	Net        float64 `json:"net"`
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

// TeacherCostRow is one teacher's payout totals for the analytics window.
type TeacherCostRow struct {
	TeacherName string  `json:"teacher_name"`
	Gross       float64 `json:"gross"`
	Tax         float64 `json:"tax"`
	Net         float64 `json:"net"`
}

// FinanceAnalytics powers the performance (ผลประกอบการ) charts.
type FinanceAnalytics struct {
	From       string           `json:"from"`
	To         string           `json:"to"`
	Monthly    []MonthMoney     `json:"monthly"`
	ByMethod   []MethodRevenue  `json:"by_method"`
	ByCourse   []CourseRevenue  `json:"by_course"`
	Teachers   []TeacherCostRow `json:"teachers"`
	RevenueTotal   float64      `json:"revenue_total"`
	TeacherCostTotal float64    `json:"teacher_cost_total"`
	StaffCostTotal   float64    `json:"staff_cost_total"`
	WithheldTaxTotal float64    `json:"withheld_tax_total"`
	NetTotal         float64    `json:"net_total"`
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
	Total        int           `json:"total"`
	Active       int           `json:"active"`
	AgeAvg       float64       `json:"age_avg"`
	AgeBuckets   []BucketCount `json:"age_buckets"`
	ByType       []KeyCount    `json:"by_type"`
	ByPosition   []BucketCount `json:"by_position"`
}
