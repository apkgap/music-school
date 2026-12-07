package model

import "time"

const (
	ClassTypePrivate = "private"
	ClassTypeGroup   = "group"

	ScheduleStatusScheduled = "scheduled"
	ScheduleStatusCompleted = "completed"
	ScheduleStatusCancelled = "cancelled"
	ScheduleStatusNoShow    = "no_show"

	EnrollmentStatusEnrolled  = "enrolled"
	EnrollmentStatusCancelled = "cancelled"

	AttendanceStatusPresent = "present"
	AttendanceStatusAbsent  = "absent"
	AttendanceStatusLate    = "late"
	AttendanceStatusExcused = "excused"
)

// RequiresSessionDeduction reports whether an attendance status consumes a package session.
func RequiresSessionDeduction(status string) bool {
	return status == AttendanceStatusPresent || status == AttendanceStatusLate
}

// Schedule represents a single private or group class session.
type Schedule struct {
	ID            string    `json:"id"`
	ClassType     string    `json:"class_type"`
	MaxStudents   int       `json:"max_students"`
	Title         *string   `json:"title,omitempty"`
	TeacherID     string    `json:"teacher_id"`
	CourseID      string    `json:"course_id"`
	ScheduledDate string    `json:"scheduled_date"`
	StartTime     string    `json:"start_time"`
	EndTime       string    `json:"end_time"`
	Room          *string   `json:"room,omitempty"`
	Status        string    `json:"status"`
	Notes         *string   `json:"notes,omitempty"`
	EnrolledCount int       `json:"enrolled_count"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// ScheduleEnrollment represents a student's enrollment in a class schedule.
type ScheduleEnrollment struct {
	ID               string    `json:"id"`
	ScheduleID       string    `json:"schedule_id"`
	StudentID        string    `json:"student_id"`
	StudentPackageID string    `json:"student_package_id"`
	Status           string    `json:"status"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

// BulkAttendanceItem represents a single student's check-in entry in a bulk check-in request.
type BulkAttendanceItem struct {
	StudentID string `json:"student_id"`
	Status    string `json:"status"`
	Remarks   string `json:"remarks,omitempty"`
}

// BulkAttendanceRequest represents the payload for bulk check-in on a schedule.
type BulkAttendanceRequest struct {
	Items []BulkAttendanceItem `json:"items"`
}

// BulkAttendanceResult summarizes the results of an atomic bulk check-in operation.
type BulkAttendanceResult struct {
	ScheduleID     string `json:"schedule_id"`
	ProcessedCount int    `json:"processed_count"`
	DeductedCount  int    `json:"deducted_count"`
	RestoredCount  int    `json:"restored_count"`
}
