package model

// AttendanceSummary counts attendance rows per status inside a report window.
type AttendanceSummary struct {
	Present int64 `json:"present"`
	Absent  int64 `json:"absent"`
	Late    int64 `json:"late"`
	Excused int64 `json:"excused"`
}

// ScheduleSummary counts schedules per status inside a report window.
type ScheduleSummary struct {
	Completed int64 `json:"completed"`
	Cancelled int64 `json:"cancelled"`
	Upcoming  int64 `json:"upcoming"`
}

// ReportSummary is the payload of GET /api/reports/summary.
type ReportSummary struct {
	RevenueTotal     float64           `json:"revenue_total"`
	PaymentsCount    int64             `json:"payments_count"`
	Attendance       AttendanceSummary `json:"attendance"`
	Schedules        ScheduleSummary   `json:"schedules"`
	ActivePackages   int64             `json:"active_packages"`
	ExpiringPackages int64             `json:"expiring_packages"`
	NewStudents      int64             `json:"new_students"`
}

// RevenuePoint is one calendar month bucket of collected (paid) revenue.
type RevenuePoint struct {
	Month string  `json:"month"` // YYYY-MM
	Total float64 `json:"total"`
}

// RevenueReport is the payload of GET /api/reports/revenue.
type RevenueReport struct {
	Items []RevenuePoint `json:"items"`
}

// TeacherAttendanceRow aggregates one teacher's attendance counts in a window.
type TeacherAttendanceRow struct {
	TeacherID   string `json:"teacher_id"`
	TeacherName string `json:"teacher_name"`
	Present     int64  `json:"present"`
	Absent      int64  `json:"absent"`
	Late        int64  `json:"late"`
	Excused     int64  `json:"excused"`
}

// AttendanceReport is the payload of GET /api/reports/attendance.
type AttendanceReport struct {
	Items []TeacherAttendanceRow `json:"items"`
}
