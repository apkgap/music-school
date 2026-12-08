package repository

import (
	"errors"

	"music-school-backend/internal/model"
)

// ErrLessonLogNotFound signals that no lesson log row exists for the given id.
var ErrLessonLogNotFound = errors.New("lesson log not found")

// AttendancePatchResult reports how an attendance correction changed state.
type AttendancePatchResult struct {
	Log         model.AttendanceLog
	OldStatus   string
	PackageID   string
	Deducted    bool // true when a session was newly deducted
	Restored    bool // true when a session was refunded
	ScheduleNew string
	ScheduleOld string
}
