package model

type PackageLesson struct {
	ID            string  `json:"id"`
	CourseID      string  `json:"course_id"`
	ClassType     string  `json:"class_type"`
	TeacherID     string  `json:"teacher_id"`
	ScheduledDate string  `json:"scheduled_date"`
	StartTime     string  `json:"start_time"`
	EndTime       string  `json:"end_time"`
	Room          *string `json:"room,omitempty"`
	Status        string  `json:"status"`
	Editable      bool    `json:"editable"`
}

type PackagePlan struct {
	Package        StudentPackage  `json:"package"`
	Lessons        []PackageLesson `json:"lessons"`
	CanResetCourse bool            `json:"can_reset_course"`
}

type UpdatePackagePlanRequest struct {
	ExpectedScheduleIDs []string `json:"expected_schedule_ids"`
	ConfirmGroupMove    bool     `json:"confirm_group_move,omitempty"`
	Action              string   `json:"action"`
	ScheduleID          string   `json:"schedule_id,omitempty"`
	CourseID            string   `json:"course_id,omitempty"`
	TeacherID           string   `json:"teacher_id,omitempty"`
	ScheduledDate       string   `json:"scheduled_date,omitempty"`
	StartTime           string   `json:"start_time,omitempty"`
	EndTime             string   `json:"end_time,omitempty"`
	Room                *string  `json:"room,omitempty"`
}
