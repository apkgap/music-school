package service

import (
	"context"
	"errors"
	"testing"

	"music-school-backend/internal/model"
)

func TestCreatePackageWithSchedulesValidation(t *testing.T) {
	validStudentID := "11111111-1111-1111-1111-111111111111"
	validCourseID := "22222222-2222-2222-2222-222222222222"
	validTeacherID := "33333333-3333-3333-3333-333333333333"

	svc := NewSchoolService(nil, nil, nil, nil)

	tests := []struct {
		name string
		req  model.CreatePackageWithSchedulesRequest
	}{
		{
			name: "missing student_id",
			req: model.CreatePackageWithSchedulesRequest{
				CourseID:      validCourseID,
				TotalSessions: 4,
			},
		},
		{
			name: "invalid student_id uuid",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:     "not-a-uuid",
				CourseID:      validCourseID,
				TotalSessions: 4,
			},
		},
		{
			name: "missing course_id",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:     validStudentID,
				TotalSessions: 4,
			},
		},
		{
			name: "invalid course_id uuid",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:     validStudentID,
				CourseID:      "bad-course",
				TotalSessions: 4,
			},
		},
		{
			name: "total_sessions zero",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:     validStudentID,
				CourseID:      validCourseID,
				TotalSessions: 0,
			},
		},
		{
			name: "total_sessions negative",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:     validStudentID,
				CourseID:      validCourseID,
				TotalSessions: -2,
			},
		},
		{
			name: "total_sessions exceeds 100",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:     validStudentID,
				CourseID:      validCourseID,
				TotalSessions: 101,
			},
		},
		{
			name: "scheduled_dates exceeds total_sessions",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:      validStudentID,
				CourseID:       validCourseID,
				TotalSessions:  2,
				TeacherID:      validTeacherID,
				StartTime:      "10:00",
				EndTime:        "11:00",
				ScheduledDates: []string{"2026-12-10", "2026-12-17", "2026-12-24"},
			},
		},
		{
			name: "invalid date format",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:      validStudentID,
				CourseID:       validCourseID,
				TotalSessions:  4,
				TeacherID:      validTeacherID,
				StartTime:      "10:00",
				EndTime:        "11:00",
				ScheduledDates: []string{"10/12/2026"},
			},
		},
		{
			name: "duplicate date",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:      validStudentID,
				CourseID:       validCourseID,
				TotalSessions:  4,
				TeacherID:      validTeacherID,
				StartTime:      "10:00",
				EndTime:        "11:00",
				ScheduledDates: []string{"2026-12-10", "2026-12-10"},
			},
		},
		{
			name: "missing teacher_id when dates provided",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:      validStudentID,
				CourseID:       validCourseID,
				TotalSessions:  4,
				StartTime:      "10:00",
				EndTime:        "11:00",
				ScheduledDates: []string{"2026-12-10"},
			},
		},
		{
			name: "invalid teacher_id when dates provided",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:      validStudentID,
				CourseID:       validCourseID,
				TotalSessions:  4,
				TeacherID:      "invalid-teacher",
				StartTime:      "10:00",
				EndTime:        "11:00",
				ScheduledDates: []string{"2026-12-10"},
			},
		},
		{
			name: "invalid start_time when dates provided",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:      validStudentID,
				CourseID:       validCourseID,
				TotalSessions:  4,
				TeacherID:      validTeacherID,
				StartTime:      "10am",
				EndTime:        "11:00",
				ScheduledDates: []string{"2026-12-10"},
			},
		},
		{
			name: "invalid end_time when dates provided",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:      validStudentID,
				CourseID:       validCourseID,
				TotalSessions:  4,
				TeacherID:      validTeacherID,
				StartTime:      "10:00",
				EndTime:        "25:00",
				ScheduledDates: []string{"2026-12-10"},
			},
		},
		{
			name: "end_time not after start_time",
			req: model.CreatePackageWithSchedulesRequest{
				StudentID:      validStudentID,
				CourseID:       validCourseID,
				TotalSessions:  4,
				TeacherID:      validTeacherID,
				StartTime:      "11:00",
				EndTime:        "11:00",
				ScheduledDates: []string{"2026-12-10"},
			},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			_, err := svc.CreatePackageWithSchedules(context.Background(), tc.req)
			if !errors.Is(err, ErrInvalidInput) {
				t.Fatalf("expected ErrInvalidInput, got %v", err)
			}
		})
	}

	t.Run("zero dates partial booking allowed without teacher or times", func(t *testing.T) {
		req := model.CreatePackageWithSchedulesRequest{
			StudentID:      validStudentID,
			CourseID:       validCourseID,
			TotalSessions:  8,
			ScheduledDates: []string{},
		}
		if err := validateCreatePackageWithSchedulesRequest(&req); err != nil {
			t.Fatalf("expected nil error for 0 dates partial booking, got %v", err)
		}
	})

	t.Run("valid partial batch booking", func(t *testing.T) {
		req := model.CreatePackageWithSchedulesRequest{
			StudentID:      validStudentID,
			CourseID:       validCourseID,
			TotalSessions:  8,
			TeacherID:      validTeacherID,
			StartTime:      "14:00",
			EndTime:        "15:00",
			ScheduledDates: []string{" 2026-12-10 ", "2026-12-17"},
		}
		if err := validateCreatePackageWithSchedulesRequest(&req); err != nil {
			t.Fatalf("expected nil error for valid batch booking, got %v", err)
		}
		if req.ScheduledDates[0] != "2026-12-10" {
			t.Fatalf("expected trimmed date 2026-12-10, got %q", req.ScheduledDates[0])
		}
	})
}
