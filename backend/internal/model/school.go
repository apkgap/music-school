package model

import "time"

// User represents an admin, teacher, or student account.
type User struct {
	ID        string    `json:"id"`
	Username  *string   `json:"username,omitempty"`
	Email     string    `json:"email"`
	FullName  string    `json:"full_name"`
	Phone     *string   `json:"phone,omitempty"`
	AvatarURL *string   `json:"avatar_url,omitempty"`
	Role      string    `json:"role"`
	Specialty *string   `json:"specialty,omitempty"`
	IsActive  bool      `json:"is_active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// CreateUserRequest represents payload to create or update a user.
type UpsertUserRequest struct {
	Username  *string `json:"username,omitempty"`
	Email     string  `json:"email"`
	FullName  string  `json:"full_name"`
	Phone     *string `json:"phone,omitempty"`
	AvatarURL *string `json:"avatar_url,omitempty"`
	Role      string  `json:"role"`
	Specialty *string `json:"specialty,omitempty"`
	IsActive  *bool   `json:"is_active,omitempty"`
}

// Course represents a music course offering.
type Course struct {
	ID              string    `json:"id"`
	Title           string    `json:"title"`
	Description     *string   `json:"description,omitempty"`
	Instrument      string    `json:"instrument"`
	Level           string    `json:"level"`
	DurationMinutes int       `json:"duration_minutes"`
	DefaultSessions int       `json:"default_sessions"`
	Price           float64   `json:"price"`
	IsActive        bool      `json:"is_active"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// UpsertCourseRequest represents payload to create or update a course.
type UpsertCourseRequest struct {
	Title           string  `json:"title"`
	Description     *string `json:"description,omitempty"`
	Instrument      string  `json:"instrument"`
	Level           string  `json:"level"`
	DurationMinutes int     `json:"duration_minutes"`
	DefaultSessions int     `json:"default_sessions"`
	Price           float64 `json:"price"`
	IsActive        *bool   `json:"is_active,omitempty"`
}

// StudentPackage represents a purchased course package for a student.
type StudentPackage struct {
	ID                string     `json:"id"`
	StudentID         string     `json:"student_id"`
	CourseID          string     `json:"course_id"`
	TotalSessions     int        `json:"total_sessions"`
	RemainingSessions int        `json:"remaining_sessions"`
	PurchasedAt       time.Time  `json:"purchased_at"`
	ExpiresAt         *time.Time `json:"expires_at,omitempty"`
	Status            string     `json:"status"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
}

// CreatePackageRequest represents payload to assign a course package to a student.
type CreatePackageRequest struct {
	StudentID     string `json:"student_id"`
	CourseID      string `json:"course_id"`
	TotalSessions int    `json:"total_sessions"`
}

// CreatePackageWithSchedulesRequest represents payload to create a student package and batch-book private schedules atomically.
type CreatePackageWithSchedulesRequest struct {
	StudentID      string   `json:"student_id"`
	CourseID       string   `json:"course_id"`
	TotalSessions  int      `json:"total_sessions"`
	TeacherID      string   `json:"teacher_id,omitempty"`
	StartTime      string   `json:"start_time,omitempty"`
	EndTime        string   `json:"end_time,omitempty"`
	Room           *string  `json:"room,omitempty"`
	Title          *string  `json:"title,omitempty"`
	Notes          *string  `json:"notes,omitempty"`
	ScheduledDates []string `json:"scheduled_dates"` // 0..TotalSessions YYYY-MM-DD dates
}

// CreatePackageWithSchedulesResult represents the created package and any batch-booked schedules.
type CreatePackageWithSchedulesResult struct {
	Package   StudentPackage `json:"package"`
	Schedules []Schedule     `json:"schedules"`
}

// AttendanceLog represents a student attendance check-in record.
type AttendanceLog struct {
	ID              string    `json:"id"`
	ScheduleID      string    `json:"schedule_id"`
	EnrollmentID    *string   `json:"enrollment_id,omitempty"`
	StudentID       string    `json:"student_id"`
	TeacherID       string    `json:"teacher_id"`
	Status          string    `json:"status"`
	SessionDeducted bool      `json:"session_deducted"`
	CheckedInAt     time.Time `json:"checked_in_at"`
	Remarks         *string   `json:"remarks,omitempty"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// LessonLog represents a teacher's lesson summary and homework note.
type LessonLog struct {
	ID              string    `json:"id"`
	ScheduleID      string    `json:"schedule_id"`
	TeacherID       string    `json:"teacher_id"`
	StudentID       string    `json:"student_id"`
	Topic           string    `json:"topic"`
	Summary         *string   `json:"summary,omitempty"`
	Homework        *string   `json:"homework,omitempty"`
	PracticeMinutes *int      `json:"practice_minutes,omitempty"`
	ImagePath       *string   `json:"image_path,omitempty"`
	ImageSizeBytes  *int64    `json:"image_size_bytes,omitempty"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// CreateLessonLogRequest represents payload to create a lesson log.
type CreateLessonLogRequest struct {
	ScheduleID      string  `json:"schedule_id"`
	TeacherID       string  `json:"teacher_id"`
	StudentID       string  `json:"student_id"`
	Topic           string  `json:"topic"`
	Summary         *string `json:"summary,omitempty"`
	Homework        *string `json:"homework,omitempty"`
	PracticeMinutes *int    `json:"practice_minutes,omitempty"`
	ImagePath       *string `json:"image_path,omitempty"`
	ImageSizeBytes  *int64  `json:"image_size_bytes,omitempty"`
}

// SaveScheduleEnrollmentItem binds a student and package to a schedule.
type SaveScheduleEnrollmentItem struct {
	StudentID        string `json:"student_id"`
	StudentPackageID string `json:"student_package_id"`
}

// SaveScheduleRequest represents payload to create/update schedules (with optional recurring weeks).
type SaveScheduleRequest struct {
	ClassType        string                       `json:"class_type"`
	MaxStudents      int                          `json:"max_students"`
	Title            *string                      `json:"title,omitempty"`
	CourseID         string                       `json:"course_id"`
	TeacherID        string                       `json:"teacher_id"`
	ScheduledDate    string                       `json:"scheduled_date"`
	StartTime        string                       `json:"start_time"`
	EndTime          string                       `json:"end_time"`
	Room             *string                      `json:"room,omitempty"`
	Notes            *string                      `json:"notes,omitempty"`
	RepeatWeeks      int                          `json:"repeat_weeks"`
	SelectedPackages []SaveScheduleEnrollmentItem `json:"selected_packages"`
}

// Room represents a physical classroom or studio.
type Room struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Instrument  *string   `json:"instrument,omitempty"`
	Capacity    int       `json:"capacity"`
	Description *string   `json:"description,omitempty"`
	IsActive    bool      `json:"is_active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// UpsertRoomRequest represents payload to create or update a room.
type UpsertRoomRequest struct {
	Name        string  `json:"name"`
	Instrument  *string `json:"instrument,omitempty"`
	Capacity    int     `json:"capacity"`
	Description *string `json:"description,omitempty"`
	IsActive    *bool   `json:"is_active,omitempty"`
}

// StudentProfile stores extended personal, address, parent, and tier details for a student.
type StudentProfile struct {
	UserID            string    `json:"user_id"`
	Nickname          *string   `json:"nickname,omitempty"`
	BirthDate         *string   `json:"birth_date,omitempty"`
	Gender            string    `json:"gender"`
	SchoolName        *string   `json:"school_name,omitempty"`
	GradeLevel        *string   `json:"grade_level,omitempty"`
	LineID            *string   `json:"line_id,omitempty"`
	Address           *string   `json:"address,omitempty"`
	Subdistrict       *string   `json:"subdistrict,omitempty"`
	District          *string   `json:"district,omitempty"`
	Province          *string   `json:"province,omitempty"`
	PostalCode        *string   `json:"postal_code,omitempty"`
	ParentName        *string   `json:"parent_name,omitempty"`
	ParentPhone       *string   `json:"parent_phone,omitempty"`
	ParentRelation    *string   `json:"parent_relation,omitempty"`
	MusicalBackground *string   `json:"musical_background,omitempty"`
	MedicalNotes      *string   `json:"medical_notes,omitempty"`
	Notes             *string   `json:"notes,omitempty"`
	Tier              string    `json:"tier,omitempty"`
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`
}

// StudentWithProfile combines a User record with its StudentProfile.
type StudentWithProfile struct {
	User    User            `json:"user"`
	Profile *StudentProfile `json:"profile,omitempty"`
}

// CreateStudentRequest represents payload to create a student account + profile atomically.
type CreateStudentRequest struct {
	Username          string  `json:"username"`
	Email             string  `json:"email"`
	Password          string  `json:"password"`
	FullName          string  `json:"full_name"`
	Phone             *string `json:"phone,omitempty"`
	AvatarURL         *string `json:"avatar_url,omitempty"`
	IsActive          *bool   `json:"is_active,omitempty"`
	Nickname          *string `json:"nickname,omitempty"`
	BirthDate         *string `json:"birth_date,omitempty"`
	Gender            string  `json:"gender"`
	SchoolName        *string `json:"school_name,omitempty"`
	GradeLevel        *string `json:"grade_level,omitempty"`
	LineID            *string `json:"line_id,omitempty"`
	Address           *string `json:"address,omitempty"`
	Subdistrict       *string `json:"subdistrict,omitempty"`
	District          *string `json:"district,omitempty"`
	Province          *string `json:"province,omitempty"`
	PostalCode        *string `json:"postal_code,omitempty"`
	ParentName        *string `json:"parent_name,omitempty"`
	ParentPhone       *string `json:"parent_phone,omitempty"`
	ParentRelation    *string `json:"parent_relation,omitempty"`
	MusicalBackground *string `json:"musical_background,omitempty"`
	MedicalNotes      *string `json:"medical_notes,omitempty"`
	Notes             *string `json:"notes,omitempty"`
	Tier              string  `json:"tier"`
}

// UpdateStudentRequest represents payload to update a student account + profile.
type UpdateStudentRequest struct {
	Username          *string `json:"username,omitempty"`
	Email             string  `json:"email"`
	Password          *string `json:"password,omitempty"`
	FullName          string  `json:"full_name"`
	Phone             *string `json:"phone,omitempty"`
	AvatarURL         *string `json:"avatar_url,omitempty"`
	IsActive          *bool   `json:"is_active,omitempty"`
	Nickname          *string `json:"nickname,omitempty"`
	BirthDate         *string `json:"birth_date,omitempty"`
	Gender            string  `json:"gender"`
	SchoolName        *string `json:"school_name,omitempty"`
	GradeLevel        *string `json:"grade_level,omitempty"`
	LineID            *string `json:"line_id,omitempty"`
	Address           *string `json:"address,omitempty"`
	Subdistrict       *string `json:"subdistrict,omitempty"`
	District          *string `json:"district,omitempty"`
	Province          *string `json:"province,omitempty"`
	PostalCode        *string `json:"postal_code,omitempty"`
	ParentName        *string `json:"parent_name,omitempty"`
	ParentPhone       *string `json:"parent_phone,omitempty"`
	ParentRelation    *string `json:"parent_relation,omitempty"`
	MusicalBackground *string `json:"musical_background,omitempty"`
	MedicalNotes      *string `json:"medical_notes,omitempty"`
	Notes             *string `json:"notes,omitempty"`
	Tier              string  `json:"tier"`
}

// Branch represents a music school branch location.
type Branch struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Code        *string   `json:"code,omitempty"`
	Phone       *string   `json:"phone,omitempty"`
	Address     *string   `json:"address,omitempty"`
	Subdistrict *string   `json:"subdistrict,omitempty"`
	District    *string   `json:"district,omitempty"`
	Province    *string   `json:"province,omitempty"`
	PostalCode  *string   `json:"postal_code,omitempty"`
	IsActive    bool      `json:"is_active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// UpsertBranchRequest represents payload to create or update a branch.
type UpsertBranchRequest struct {
	Name        string  `json:"name"`
	Code        *string `json:"code,omitempty"`
	Phone       *string `json:"phone,omitempty"`
	Address     *string `json:"address,omitempty"`
	Subdistrict *string `json:"subdistrict,omitempty"`
	District    *string `json:"district,omitempty"`
	Province    *string `json:"province,omitempty"`
	PostalCode  *string `json:"postal_code,omitempty"`
	IsActive    *bool   `json:"is_active,omitempty"`
}

// SpecialtyItem represents a musical instrument or teaching subject specialty.
type SpecialtyItem struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Category  string    `json:"category"`
	IsActive  bool      `json:"is_active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// UpsertSpecialtyRequest represents payload to create or update a specialty.
type UpsertSpecialtyRequest struct {
	Name     string `json:"name"`
	Category string `json:"category"`
	IsActive *bool  `json:"is_active,omitempty"`
}

// BootstrapData bundles all core entities for initial frontend hydration.
type BootstrapData struct {
	Users       []User               `json:"users"`
	Courses     []Course             `json:"courses"`
	Rooms       []Room               `json:"rooms"`
	Branches    []Branch             `json:"branches"`
	Specialties []SpecialtyItem      `json:"specialties"`
	Packages    []StudentPackage     `json:"packages"`
	Schedules   []Schedule           `json:"schedules"`
	Enrollments []ScheduleEnrollment `json:"enrollments"`
	Attendance  []AttendanceLog      `json:"attendance"`
	LessonLogs  []LessonLog          `json:"lesson_logs"`
}
