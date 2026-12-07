package repository

import (
	"context"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5"

	"music-school-backend/internal/model"
)

type packagePlanQueryer interface {
	userQueryer
	Query(context.Context, string, ...any) (pgx.Rows, error)
}

func (r *SchoolRepository) GetPackagePlan(ctx context.Context, studentID, packageID string) (model.PackagePlan, error) {
	return readPackagePlan(ctx, r.pool, studentID, packageID)
}

func readPackagePlan(ctx context.Context, db packagePlanQueryer, studentID, packageID string) (model.PackagePlan, error) {
	const packageQuery = `
		SELECT p.id::text, p.student_id::text, p.course_id::text, p.total_sessions, p.remaining_sessions,
		       p.purchased_at, p.expires_at, p.status, p.created_at, p.updated_at,
		       EXISTS (
		         SELECT 1 FROM schedule_enrollments e JOIN schedules s ON s.id = e.schedule_id
		         WHERE e.student_package_id = p.id AND (
		           s.status IN ('completed', 'no_show')
		           OR EXISTS (SELECT 1 FROM attendance_logs a WHERE a.schedule_id = s.id AND a.student_id = p.student_id)
		           OR EXISTS (SELECT 1 FROM lesson_logs l WHERE l.schedule_id = s.id AND l.student_id = p.student_id)
		         )
		       )
		FROM student_packages p WHERE p.id = $1::uuid AND p.student_id = $2::uuid`
	plan := model.PackagePlan{Lessons: make([]model.PackageLesson, 0)}
	pkg := &plan.Package
	var hasHistory bool
	err := db.QueryRow(ctx, packageQuery, packageID, studentID).Scan(&pkg.ID, &pkg.StudentID, &pkg.CourseID,
		&pkg.TotalSessions, &pkg.RemainingSessions, &pkg.PurchasedAt, &pkg.ExpiresAt, &pkg.Status,
		&pkg.CreatedAt, &pkg.UpdatedAt, &hasHistory)
	if err != nil {
		return model.PackagePlan{}, fmt.Errorf("read student package: %w", err)
	}
	plan.CanResetCourse = pkg.Status == "active" && pkg.TotalSessions == pkg.RemainingSessions && !hasHistory
	const lessonQuery = `
		SELECT s.id::text, s.course_id::text, s.class_type, s.teacher_id::text, TO_CHAR(s.scheduled_date, 'YYYY-MM-DD'),
		       TO_CHAR(s.start_time, 'HH24:MI'), TO_CHAR(s.end_time, 'HH24:MI'), s.room, s.status,
		       s.status = 'scheduled'
		       AND (s.class_type = 'group' OR NOT EXISTS (
		         SELECT 1 FROM schedule_enrollments other
		         WHERE other.schedule_id = s.id AND other.status = 'enrolled' AND other.id <> e.id
		       ))
		       AND NOT EXISTS (SELECT 1 FROM attendance_logs a WHERE a.schedule_id = s.id)
		       AND NOT EXISTS (SELECT 1 FROM lesson_logs l WHERE l.schedule_id = s.id)
		FROM schedule_enrollments e JOIN schedules s ON s.id = e.schedule_id
		WHERE e.student_package_id = $1::uuid AND e.student_id = $2::uuid AND e.status = 'enrolled' AND s.status <> 'cancelled'
		ORDER BY s.scheduled_date, s.start_time, s.id`
	rows, err := db.Query(ctx, lessonQuery, packageID, studentID)
	if err != nil {
		return model.PackagePlan{}, fmt.Errorf("read package lessons: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var lesson model.PackageLesson
		if err := rows.Scan(&lesson.ID, &lesson.CourseID, &lesson.ClassType, &lesson.TeacherID, &lesson.ScheduledDate,
			&lesson.StartTime, &lesson.EndTime, &lesson.Room, &lesson.Status, &lesson.Editable); err != nil {
			return model.PackagePlan{}, fmt.Errorf("scan package lesson: %w", err)
		}
		lesson.Editable = lesson.Editable && pkg.Status == "active"
		plan.CanResetCourse = plan.CanResetCourse && canCancelPackageLesson(lesson)
		plan.Lessons = append(plan.Lessons, lesson)
	}
	if err := rows.Err(); err != nil {
		return model.PackagePlan{}, fmt.Errorf("read package lesson rows: %w", err)
	}
	return plan, nil
}

func (r *SchoolRepository) UpdatePackagePlan(ctx context.Context, studentID, packageID string, req model.UpdatePackagePlanRequest) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin package plan update: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	// Match the lock order used by attendance and schedule edits.
	rows, err := tx.Query(ctx, `
		SELECT s.id::text FROM schedules s JOIN schedule_enrollments e ON e.schedule_id = s.id
		WHERE e.student_package_id = $1::uuid AND e.student_id = $2::uuid
		  AND e.status = 'enrolled' AND s.status <> 'cancelled'
		ORDER BY s.id FOR UPDATE OF s, e`, packageID, studentID)
	if err != nil {
		return fmt.Errorf("lock package lessons: %w", err)
	}
	lockedIDs, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return fmt.Errorf("read locked package lessons: %w", err)
	}
	var lockedPackageID string
	if err := tx.QueryRow(ctx, `SELECT id::text FROM student_packages WHERE id=$1::uuid AND student_id=$2::uuid FOR UPDATE`,
		packageID, studentID).Scan(&lockedPackageID); err != nil {
		return fmt.Errorf("lock student package: %w", err)
	}
	plan, err := readPackagePlan(ctx, tx, studentID, packageID)
	if err != nil {
		return err
	}
	currentIDs := make([]string, 0, len(plan.Lessons))
	for _, lesson := range plan.Lessons {
		currentIDs = append(currentIDs, lesson.ID)
	}
	slices.Sort(currentIDs)
	slices.Sort(lockedIDs)
	if !slices.Equal(currentIDs, lockedIDs) {
		return fmt.Errorf("%w: ตารางถูกแก้ไขระหว่างบันทึก กรุณาโหลดหน้าใหม่", ErrConflict)
	}
	if plan.Package.Status != "active" {
		return fmt.Errorf("%w: แก้ไขได้เฉพาะแพ็กเกจที่ใช้งานอยู่", ErrConflict)
	}

	if err := applyPackagePlanChange(ctx, tx, plan, req); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit package plan update: %w", err)
	}
	return nil
}

func applyPackagePlanChange(ctx context.Context, tx pgx.Tx, plan model.PackagePlan, req model.UpdatePackagePlanRequest) error {
	pkg := plan.Package
	switch req.Action {
	case "reset_course":
		if !plan.CanResetCourse {
			return fmt.Errorf("%w: แพ็กเกจมีประวัติเรียนหรือมีคาบที่ใช้ร่วมกับนักเรียนคนอื่น", ErrConflict)
		}
		var active bool
		if err := tx.QueryRow(ctx, `SELECT is_active FROM courses WHERE id=$1::uuid FOR SHARE`, req.CourseID).Scan(&active); err != nil {
			return fmt.Errorf("read replacement course: %w", err)
		}
		if !active {
			return fmt.Errorf("%w: คอร์สที่เลือกปิดใช้งานแล้ว", ErrConflict)
		}
		if err := cancelPackageLessons(ctx, tx, plan.Lessons, req.ExpectedScheduleIDs); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `UPDATE student_packages SET course_id=$2::uuid WHERE id=$1::uuid`, pkg.ID, req.CourseID); err != nil {
			return fmt.Errorf("change package course: %w", err)
		}
		return nil
	case "book":
		if err := checkPackageQuotaTx(ctx, tx, pkg.ID, "", 1); err != nil {
			return err
		}
		var activeTeacher bool
		if err := tx.QueryRow(ctx, `SELECT role='teacher' AND is_active FROM users WHERE id=$1::uuid`, req.TeacherID).Scan(&activeTeacher); err != nil {
			return fmt.Errorf("read booking teacher: %w", err)
		}
		if !activeTeacher {
			return fmt.Errorf("%w: กรุณาเลือกครูที่เปิดใช้งาน", ErrConflict)
		}
		_, err := insertPackageSchedulesTx(ctx, tx, pkg, model.CreatePackageWithSchedulesRequest{
			StudentID: pkg.StudentID, CourseID: pkg.CourseID, TeacherID: req.TeacherID, Room: req.Room,
			ScheduledDates: []string{req.ScheduledDate}, StartTime: req.StartTime, EndTime: req.EndTime,
		})
		return err
	}

	index := slices.IndexFunc(plan.Lessons, func(lesson model.PackageLesson) bool { return lesson.ID == req.ScheduleID })
	if index < 0 {
		return ErrScheduleNotFound
	}
	if req.Action == "clear_from" {
		return cancelPackageLessons(ctx, tx, plan.Lessons[index:], req.ExpectedScheduleIDs)
	}

	lesson := plan.Lessons[index]
	if !lesson.Editable {
		return fmt.Errorf("%w: คาบนี้แก้วันเรียนไม่ได้ เนื่องจากมีประวัติเรียนหรือสถานะคาบเปลี่ยนไปแล้ว", ErrConflict)
	}
	if lesson.ClassType == model.ClassTypeGroup && !req.ConfirmGroupMove {
		return fmt.Errorf("%w: กรุณายืนยันการเลื่อนวันเรียนสำหรับนักเรียนทั้งกลุ่ม", ErrConflict)
	}
	if err := checkScheduleConflictTx(ctx, tx, lesson.ID, lesson.TeacherID, lesson.Room, req.ScheduledDate, req.StartTime, req.EndTime); err != nil {
		return err
	}
	rows, err := tx.Query(ctx, `SELECT student_id::text FROM schedule_enrollments
		WHERE schedule_id=$1::uuid AND status='enrolled' ORDER BY student_id`, lesson.ID)
	if err != nil {
		return fmt.Errorf("list students for reschedule: %w", err)
	}
	studentIDs, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return fmt.Errorf("read students for reschedule: %w", err)
	}
	for _, studentID := range studentIDs {
		if err := checkStudentConflictTx(ctx, tx, lesson.ID, studentID, req.ScheduledDate, req.StartTime, req.EndTime); err != nil {
			return err
		}
	}
	if _, err := tx.Exec(ctx, `UPDATE schedules SET scheduled_date=$2::date, start_time=$3::time, end_time=$4::time WHERE id=$1::uuid`,
		lesson.ID, req.ScheduledDate, req.StartTime, req.EndTime); err != nil {
		return fmt.Errorf("move package lesson: %w", err)
	}
	return nil
}

func canCancelPackageLesson(lesson model.PackageLesson) bool {
	return lesson.Editable && lesson.ClassType == model.ClassTypePrivate
}

func cancelPackageLessons(ctx context.Context, tx pgx.Tx, lessons []model.PackageLesson, expectedIDs []string) error {
	ids := make([]string, 0, len(lessons))
	for _, lesson := range lessons {
		if !canCancelPackageLesson(lesson) {
			return fmt.Errorf("%w: มีคาบที่เช็กชื่อแล้วหรือเป็นคลาสกลุ่มในช่วงที่เลือก", ErrConflict)
		}
		ids = append(ids, lesson.ID)
	}
	if expectedIDs == nil || !slices.Equal(ids, expectedIDs) {
		return fmt.Errorf("%w: รายการคาบเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่เพื่อตรวจสอบอีกครั้ง", ErrConflict)
	}
	if len(ids) == 0 {
		return nil
	}
	if _, err := tx.Exec(ctx, `UPDATE schedules SET status='cancelled' WHERE id::text=ANY($1::text[])`, ids); err != nil {
		return fmt.Errorf("cancel package lessons: %w", err)
	}
	if _, err := tx.Exec(ctx, `UPDATE schedule_enrollments SET status='cancelled' WHERE schedule_id::text=ANY($1::text[]) AND status='enrolled'`, ids); err != nil {
		return fmt.Errorf("cancel package lesson enrollments: %w", err)
	}
	return nil
}
