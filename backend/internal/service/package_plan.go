package service

import (
	"context"
	"fmt"
	"time"

	"music-school-backend/internal/model"
)

func (s *SchoolService) GetPackagePlan(ctx context.Context, studentID, packageID string) (model.PackagePlan, error) {
	if err := validatePackagePlanIDs(studentID, packageID); err != nil {
		return model.PackagePlan{}, err
	}
	return s.repo.GetPackagePlan(ctx, studentID, packageID)
}

func (s *SchoolService) UpdatePackagePlan(ctx context.Context, studentID, packageID string, req model.UpdatePackagePlanRequest) error {
	if err := validatePackagePlanIDs(studentID, packageID); err != nil {
		return err
	}
	if err := validatePackagePlanAction(req); err != nil {
		return err
	}
	if req.Action == "book" || req.Action == "move" {
		if err := s.checkHolidayDates(ctx, []string{req.ScheduledDate}); err != nil {
			return err
		}
	}
	return s.repo.UpdatePackagePlan(ctx, studentID, packageID, req)
}

func validatePackagePlanIDs(studentID, packageID string) error {
	if err := validateUUID(studentID, "student id"); err != nil {
		return err
	}
	return validateUUID(packageID, "package id")
}

func validatePackagePlanAction(req model.UpdatePackagePlanRequest) error {
	switch req.Action {
	case "reset_course":
		return validateUUID(req.CourseID, "course id")
	case "clear_from":
		return validateUUID(req.ScheduleID, "schedule id")
	case "move":
		if err := validateUUID(req.ScheduleID, "schedule id"); err != nil {
			return err
		}
	case "book":
		if err := validateUUID(req.TeacherID, "teacher id"); err != nil {
			return err
		}
	default:
		return fmt.Errorf("%w: unknown package plan action", ErrInvalidInput)
	}

	if _, err := time.Parse("2006-01-02", req.ScheduledDate); err != nil {
		return fmt.Errorf("%w: กรุณาระบุวันเรียน", ErrInvalidInput)
	}
	start, startErr := time.Parse("15:04", req.StartTime)
	end, endErr := time.Parse("15:04", req.EndTime)
	if startErr != nil || endErr != nil || !end.After(start) {
		return fmt.Errorf("%w: เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม", ErrInvalidInput)
	}
	return nil
}
