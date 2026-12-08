package model

// UpdateLessonLogRequest represents payload to edit an existing lesson log.
// Schedule, teacher, and student bindings stay immutable after creation.
type UpdateLessonLogRequest struct {
	Topic           string  `json:"topic"`
	Summary         *string `json:"summary,omitempty"`
	Homework        *string `json:"homework,omitempty"`
	PracticeMinutes *int    `json:"practice_minutes,omitempty"`
	ImagePath       *string `json:"image_path,omitempty"`
	ImageSizeBytes  *int64  `json:"image_size_bytes,omitempty"`
}

// UpdatePackageRequest represents payload for PUT /api/packages/{id}.
// Omitted fields keep their stored values.
type UpdatePackageRequest struct {
	TotalSessions     *int    `json:"total_sessions,omitempty"`
	RemainingSessions *int    `json:"remaining_sessions,omitempty"`
	ExpiresAt         *string `json:"expires_at,omitempty"` // RFC3339 or YYYY-MM-DD
	Status            *string `json:"status,omitempty"`
}

// UpdateAttendanceRequest represents payload for PATCH /api/attendance/{id}.
type UpdateAttendanceRequest struct {
	Status  string  `json:"status"`
	Remarks *string `json:"remarks,omitempty"`
}
