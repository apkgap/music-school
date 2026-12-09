package model

// HeatDay is one calendar cell of the enrollment heatmap.
type HeatDay struct {
	Date        string  `json:"date"`
	Enrollments int     `json:"enrollments"`
	Revenue     float64 `json:"revenue"`
	Checkins    int     `json:"checkins"`
	TopCourse   *string `json:"top_course"`
}

// HeatMonth aggregates a month of the enrollment heatmap view.
type HeatMonth struct {
	Month       string  `json:"month"`
	Enrollments int     `json:"enrollments"`
	Revenue     float64 `json:"revenue"`
	Checkins    int     `json:"checkins"`
	TopCourse   *string `json:"top_course"`
}

// HeatYear aggregates a full calendar year of the same measures.
type HeatYear struct {
	Year        int     `json:"year"`
	Enrollments int     `json:"enrollments"`
	Revenue     float64 `json:"revenue"`
	Checkins    int     `json:"checkins"`
}

// EnrollmentHeatmap powers the calendar-heatmap chart (daily/monthly/yearly).
type EnrollmentHeatmap struct {
	Year      int         `json:"year"`
	Instrument string     `json:"instrument"`
	Days      []HeatDay   `json:"days"`
	Months    []HeatMonth `json:"months"`
	Years     []HeatYear  `json:"years"`
}

// ScheduleCell is one weekday x hour matrix cell.
type ScheduleCell struct {
	Day           int     `json:"day"` // 1=Mon .. 7=Sun
	Hour          int     `json:"hour"`
	Classes       int     `json:"classes"`
	RoomsUsed     int     `json:"rooms_used"`
	OccupancyRate float64 `json:"occupancy_rate"`
	TopInstrument *string `json:"top_instrument"`
}

// ScheduleHeatmap powers the class density matrix.
type ScheduleHeatmap struct {
	TotalRooms int            `json:"total_rooms"`
	Cells      []ScheduleCell `json:"cells"`
}

// AgeGroupRow is one student age bucket with its dominant instrument.
type AgeGroupRow struct {
	Label         string  `json:"label"`
	Sub           string  `json:"sub"`
	Count         int     `json:"count"`
	Percent       float64 `json:"percent"`
	TopInstrument *string `json:"top_instrument"`
}

// AgeDistribution powers the student age histogram card.
type AgeDistribution struct {
	Total int           `json:"total"`
	Avg   float64       `json:"avg"`
	Rows  []AgeGroupRow `json:"rows"`
}

// FinancialSummaryMonth is one month of the revenue/profit/renewal combo.
type FinancialSummaryMonth struct {
	Month         string  `json:"month"`
	GrossRevenue  float64 `json:"gross_revenue"`
	TeacherPayout float64 `json:"teacher_payout"`
	StaffCost     float64 `json:"staff_cost"`
	NetProfit     float64 `json:"net_profit"`
	NewStudents   int     `json:"new_student_count"`
	Renewals      int     `json:"renewal_count"`
	RenewalRate   float64 `json:"renewal_rate"`
}

// FinancialSummary powers the financial overview and renewal charts.
type FinancialSummary struct {
	Year   int                     `json:"year"`
	Months []FinancialSummaryMonth `json:"months"`
	Totals FinancialSummaryMonth   `json:"totals"`
}
