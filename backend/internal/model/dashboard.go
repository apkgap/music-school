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
