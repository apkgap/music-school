package repository

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"music-school-backend/internal/model"
)

var ErrConflict = errors.New("schedule conflict")

// SchoolRepository handles PostgreSQL queries for users, courses, packages, enrollments, attendance, and lesson logs.
type SchoolRepository struct {
	pool *pgxpool.Pool
}

// NewSchoolRepository constructs a SchoolRepository.
func NewSchoolRepository(pool *pgxpool.Pool) *SchoolRepository {
	return &SchoolRepository{pool: pool}
}

// ListUsers returns all users ordered by role and name.
func (r *SchoolRepository) ListUsers(ctx context.Context) ([]model.User, error) {
	return r.ListUsersFiltered(ctx, "", nil, "")
}

// ListUsersFiltered returns users filtered by optional role, active status, and search query.
func (r *SchoolRepository) ListUsersFiltered(ctx context.Context, role string, isActive *bool, query string) ([]model.User, error) {
	const q = `
		SELECT id::text, username, email, full_name, phone, avatar_url, role, specialty, is_active, created_at, updated_at
		FROM users
		WHERE ($1 = '' OR role = $1)
		  AND ($2::boolean IS NULL OR is_active = $2::boolean)
		  AND (
			$3 = ''
			OR full_name ILIKE '%' || $3 || '%'
			OR email ILIKE '%' || $3 || '%'
			OR COALESCE(specialty, '') ILIKE '%' || $3 || '%'
			OR COALESCE(phone, '') ILIKE '%' || $3 || '%'
		  )
		ORDER BY role ASC, created_at ASC
	`
	rows, err := r.pool.Query(ctx, q, role, isActive, query)
	if err != nil {
		return nil, fmt.Errorf("list users: %w", err)
	}
	defer rows.Close()

	out := make([]model.User, 0)
	for rows.Next() {
		var u model.User
		if err := rows.Scan(&u.ID, &u.Username, &u.Email, &u.FullName, &u.Phone, &u.AvatarURL, &u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan user: %w", err)
		}
		out = append(out, u)
	}
	return out, rows.Err()
}

type userQueryer interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}

// CreateUser inserts a new user with a placeholder bcrypt hash for dev/admin creation.
func (r *SchoolRepository) CreateUser(ctx context.Context, req model.UpsertUserRequest) (model.User, error) {
	return createUser(ctx, r.pool, req)
}

func createUser(ctx context.Context, db userQueryer, req model.UpsertUserRequest) (model.User, error) {
	const q = `
		INSERT INTO users (email, password_hash, full_name, phone, avatar_url, role, specialty, is_active)
		VALUES ($1, '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', $2, $3, $4, $5, $6, $7)
		RETURNING id::text, email, full_name, phone, avatar_url, role, specialty, is_active, created_at, updated_at
	`
	active := true
	if req.IsActive != nil {
		active = *req.IsActive
	}
	var u model.User
	err := db.QueryRow(ctx, q, req.Email, req.FullName, req.Phone, req.AvatarURL, req.Role, req.Specialty, active).
		Scan(&u.ID, &u.Email, &u.FullName, &u.Phone, &u.AvatarURL, &u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt)
	if err != nil {
		return model.User{}, fmt.Errorf("create user: %w", err)
	}
	return u, nil
}

// UpdateUser updates an existing user's basic profile fields.
func (r *SchoolRepository) UpdateUser(ctx context.Context, id string, req model.UpsertUserRequest) (model.User, error) {
	return updateUser(ctx, r.pool, id, req)
}

func updateUser(ctx context.Context, db userQueryer, id string, req model.UpsertUserRequest) (model.User, error) {
	const q = `
		UPDATE users
		SET email = $2,
			full_name = $3,
			phone = $4,
			specialty = COALESCE($5, specialty),
			is_active = COALESCE($6, is_active),
			avatar_url = COALESCE($7, avatar_url)
		WHERE id = $1::uuid
		RETURNING id::text, email, full_name, phone, avatar_url, role, specialty, is_active, created_at, updated_at
	`
	var u model.User
	err := db.QueryRow(ctx, q, id, req.Email, req.FullName, req.Phone, req.Specialty, req.IsActive, req.AvatarURL).
		Scan(&u.ID, &u.Email, &u.FullName, &u.Phone, &u.AvatarURL, &u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt)
	if err != nil {
		return model.User{}, fmt.Errorf("update user: %w", err)
	}
	return u, nil
}

// ListCourses returns all courses ordered by creation time.
func (r *SchoolRepository) ListCourses(ctx context.Context) ([]model.Course, error) {
	const q = `
		SELECT id::text, title, description, instrument, level, duration_minutes, default_sessions, price::float8, is_active, created_at, updated_at
		FROM courses
		ORDER BY created_at ASC
	`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("list courses: %w", err)
	}
	defer rows.Close()

	out := make([]model.Course, 0)
	for rows.Next() {
		var c model.Course
		if err := rows.Scan(&c.ID, &c.Title, &c.Description, &c.Instrument, &c.Level, &c.DurationMinutes, &c.DefaultSessions, &c.Price, &c.IsActive, &c.CreatedAt, &c.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan course: %w", err)
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// CreateCourse inserts a new course.
func (r *SchoolRepository) CreateCourse(ctx context.Context, req model.UpsertCourseRequest) (model.Course, error) {
	const q = `
		INSERT INTO courses (title, description, instrument, level, duration_minutes, default_sessions, price, is_active)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		RETURNING id::text, title, description, instrument, level, duration_minutes, default_sessions, price::float8, is_active, created_at, updated_at
	`
	active := true
	if req.IsActive != nil {
		active = *req.IsActive
	}
	var c model.Course
	err := r.pool.QueryRow(ctx, q, req.Title, req.Description, req.Instrument, req.Level, req.DurationMinutes, req.DefaultSessions, req.Price, active).
		Scan(&c.ID, &c.Title, &c.Description, &c.Instrument, &c.Level, &c.DurationMinutes, &c.DefaultSessions, &c.Price, &c.IsActive, &c.CreatedAt, &c.UpdatedAt)
	if err != nil {
		return model.Course{}, fmt.Errorf("create course: %w", err)
	}
	return c, nil
}

// UpdateCourse updates an existing course.
func (r *SchoolRepository) UpdateCourse(ctx context.Context, id string, req model.UpsertCourseRequest) (model.Course, error) {
	const q = `
		UPDATE courses
		SET title = $2,
			description = $3,
			instrument = $4,
			level = $5,
			duration_minutes = $6,
			default_sessions = $7,
			price = $8,
			is_active = COALESCE($9, is_active)
		WHERE id = $1::uuid
		RETURNING id::text, title, description, instrument, level, duration_minutes, default_sessions, price::float8, is_active, created_at, updated_at
	`
	var c model.Course
	err := r.pool.QueryRow(ctx, q, id, req.Title, req.Description, req.Instrument, req.Level, req.DurationMinutes, req.DefaultSessions, req.Price, req.IsActive).
		Scan(&c.ID, &c.Title, &c.Description, &c.Instrument, &c.Level, &c.DurationMinutes, &c.DefaultSessions, &c.Price, &c.IsActive, &c.CreatedAt, &c.UpdatedAt)
	if err != nil {
		return model.Course{}, fmt.Errorf("update course: %w", err)
	}
	return c, nil
}

// ListPackages returns all student packages.
func (r *SchoolRepository) ListPackages(ctx context.Context) ([]model.StudentPackage, error) {
	const q = `
		SELECT id::text, student_id::text, course_id::text, total_sessions, remaining_sessions, purchased_at, expires_at, status, created_at, updated_at
		FROM student_packages
		ORDER BY purchased_at DESC
	`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("list packages: %w", err)
	}
	defer rows.Close()

	out := make([]model.StudentPackage, 0)
	for rows.Next() {
		var p model.StudentPackage
		if err := rows.Scan(&p.ID, &p.StudentID, &p.CourseID, &p.TotalSessions, &p.RemainingSessions, &p.PurchasedAt, &p.ExpiresAt, &p.Status, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan package: %w", err)
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// CreatePackage assigns a new package to a student.
func (r *SchoolRepository) CreatePackage(ctx context.Context, req model.CreatePackageRequest) (model.StudentPackage, error) {
	const q = `
		INSERT INTO student_packages (student_id, course_id, total_sessions, remaining_sessions, status)
		VALUES ($1::uuid, $2::uuid, $3, $3, 'active')
		RETURNING id::text, student_id::text, course_id::text, total_sessions, remaining_sessions, purchased_at, expires_at, status, created_at, updated_at
	`
	var p model.StudentPackage
	err := r.pool.QueryRow(ctx, q, req.StudentID, req.CourseID, req.TotalSessions).
		Scan(&p.ID, &p.StudentID, &p.CourseID, &p.TotalSessions, &p.RemainingSessions, &p.PurchasedAt, &p.ExpiresAt, &p.Status, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return model.StudentPackage{}, fmt.Errorf("create package: %w", err)
	}
	return p, nil
}

// ListEnrollments returns all schedule enrollments.
func (r *SchoolRepository) ListEnrollments(ctx context.Context) ([]model.ScheduleEnrollment, error) {
	const q = `
		SELECT id::text, schedule_id::text, student_id::text, student_package_id::text, status, created_at, updated_at
		FROM schedule_enrollments
		ORDER BY created_at ASC
	`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("list enrollments: %w", err)
	}
	defer rows.Close()

	out := make([]model.ScheduleEnrollment, 0)
	for rows.Next() {
		var e model.ScheduleEnrollment
		if err := rows.Scan(&e.ID, &e.ScheduleID, &e.StudentID, &e.StudentPackageID, &e.Status, &e.CreatedAt, &e.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan enrollment: %w", err)
		}
		out = append(out, e)
	}
	return out, rows.Err()
}

// ListAttendance returns all attendance logs ordered by checked_in_at DESC.
func (r *SchoolRepository) ListAttendance(ctx context.Context) ([]model.AttendanceLog, error) {
	const q = `
		SELECT id::text, schedule_id::text, enrollment_id::text, student_id::text, teacher_id::text, status, session_deducted, checked_in_at, remarks, created_at, updated_at
		FROM attendance_logs
		ORDER BY checked_in_at DESC
	`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("list attendance: %w", err)
	}
	defer rows.Close()

	out := make([]model.AttendanceLog, 0)
	for rows.Next() {
		var a model.AttendanceLog
		if err := rows.Scan(&a.ID, &a.ScheduleID, &a.EnrollmentID, &a.StudentID, &a.TeacherID, &a.Status, &a.SessionDeducted, &a.CheckedInAt, &a.Remarks, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan attendance: %w", err)
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

// ListLessonLogs returns all lesson logs ordered by created_at DESC.
func (r *SchoolRepository) ListLessonLogs(ctx context.Context) ([]model.LessonLog, error) {
	const q = `
		SELECT id::text, schedule_id::text, teacher_id::text, student_id::text, topic, summary, homework, practice_minutes, image_path, image_size_bytes, created_at, updated_at
		FROM lesson_logs
		ORDER BY created_at DESC
	`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("list lesson logs: %w", err)
	}
	defer rows.Close()

	out := make([]model.LessonLog, 0)
	for rows.Next() {
		var l model.LessonLog
		if err := rows.Scan(&l.ID, &l.ScheduleID, &l.TeacherID, &l.StudentID, &l.Topic, &l.Summary, &l.Homework, &l.PracticeMinutes, &l.ImagePath, &l.ImageSizeBytes, &l.CreatedAt, &l.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan lesson log: %w", err)
		}
		out = append(out, l)
	}
	return out, rows.Err()
}

// CreateLessonLog inserts a new lesson log.
func (r *SchoolRepository) CreateLessonLog(ctx context.Context, req model.CreateLessonLogRequest) (model.LessonLog, error) {
	const q = `
		INSERT INTO lesson_logs (schedule_id, teacher_id, student_id, topic, summary, homework, practice_minutes, image_path, image_size_bytes)
		VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8, $9)
		RETURNING id::text, schedule_id::text, teacher_id::text, student_id::text, topic, summary, homework, practice_minutes, image_path, image_size_bytes, created_at, updated_at
	`
	var l model.LessonLog
	err := r.pool.QueryRow(ctx, q, req.ScheduleID, req.TeacherID, req.StudentID, req.Topic, req.Summary, req.Homework, req.PracticeMinutes, req.ImagePath, req.ImageSizeBytes).
		Scan(&l.ID, &l.ScheduleID, &l.TeacherID, &l.StudentID, &l.Topic, &l.Summary, &l.Homework, &l.PracticeMinutes, &l.ImagePath, &l.ImageSizeBytes, &l.CreatedAt, &l.UpdatedAt)
	if err != nil {
		return model.LessonLog{}, fmt.Errorf("create lesson log: %w", err)
	}
	return l, nil
}

// CreateSchedules creates one or more weekly recurring schedules along with enrollments inside a transaction.
func (r *SchoolRepository) CreateSchedules(ctx context.Context, req model.SaveScheduleRequest) ([]model.Schedule, error) {
	baseDate, err := time.Parse("2006-01-02", req.ScheduledDate)
	if err != nil {
		return nil, fmt.Errorf("invalid scheduled_date: %w", err)
	}
	weeks := req.RepeatWeeks
	if weeks < 1 {
		weeks = 1
	}

	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	maxStu := 1
	if req.ClassType == model.ClassTypeGroup && req.MaxStudents > 1 {
		maxStu = req.MaxStudents
	}
	if len(req.SelectedPackages) > maxStu {
		return nil, fmt.Errorf("%w: selected students exceed max_students capacity", ErrConflict)
	}

	seatsPerPkg := make(map[string]int, len(req.SelectedPackages))
	pkgIDs := make([]string, 0, len(req.SelectedPackages))
	for _, enr := range req.SelectedPackages {
		if _, seen := seatsPerPkg[enr.StudentPackageID]; !seen {
			pkgIDs = append(pkgIDs, enr.StudentPackageID)
		}
		seatsPerPkg[enr.StudentPackageID] += weeks
	}
	sort.Strings(pkgIDs)
	for _, pkgID := range pkgIDs {
		if err := checkPackageQuotaTx(ctx, tx, pkgID, "", seatsPerPkg[pkgID]); err != nil {
			return nil, err
		}
	}

	created := make([]model.Schedule, 0, weeks)
	for w := 0; w < weeks; w++ {
		dStr := baseDate.AddDate(0, 0, 7*w).Format("2006-01-02")
		if err := checkScheduleConflictTx(ctx, tx, "", req.TeacherID, req.Room, dStr, req.StartTime, req.EndTime); err != nil {
			return nil, err
		}
		for _, enr := range req.SelectedPackages {
			if err := checkStudentConflictTx(ctx, tx, "", enr.StudentID, dStr, req.StartTime, req.EndTime); err != nil {
				return nil, err
			}
		}
		const insSch = `
			INSERT INTO schedules (class_type, max_students, title, teacher_id, course_id, scheduled_date, start_time, end_time, room, status, notes)
			VALUES ($1, $2, $3, $4::uuid, $5::uuid, $6::date, $7::time, $8::time, $9, 'scheduled', $10)
			RETURNING id::text, class_type, max_students, title, teacher_id::text, course_id::text,
				TO_CHAR(scheduled_date, 'YYYY-MM-DD'), TO_CHAR(start_time, 'HH24:MI'), TO_CHAR(end_time, 'HH24:MI'),
				room, status, notes, created_at, updated_at
		`
		var s model.Schedule
		if err := tx.QueryRow(ctx, insSch, req.ClassType, maxStu, req.Title, req.TeacherID, req.CourseID, dStr, req.StartTime, req.EndTime, req.Room, req.Notes).
			Scan(&s.ID, &s.ClassType, &s.MaxStudents, &s.Title, &s.TeacherID, &s.CourseID, &s.ScheduledDate, &s.StartTime, &s.EndTime, &s.Room, &s.Status, &s.Notes, &s.CreatedAt, &s.UpdatedAt); err != nil {
			return nil, fmt.Errorf("insert schedule: %w", err)
		}

		for _, enr := range req.SelectedPackages {
			const insEnr = `
				INSERT INTO schedule_enrollments (schedule_id, student_id, student_package_id, status)
				VALUES ($1::uuid, $2::uuid, $3::uuid, 'enrolled')
			`
			if _, err := tx.Exec(ctx, insEnr, s.ID, enr.StudentID, enr.StudentPackageID); err != nil {
				return nil, fmt.Errorf("insert enrollment: %w", err)
			}
		}
		s.EnrolledCount = len(req.SelectedPackages)
		created = append(created, s)
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit tx: %w", err)
	}
	return created, nil
}

// UpdateSchedule updates a schedule and syncs its enrolled students atomically.
func (r *SchoolRepository) UpdateSchedule(ctx context.Context, id string, req model.SaveScheduleRequest) (model.Schedule, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return model.Schedule{}, fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	maxStu := 1
	if req.ClassType == model.ClassTypeGroup && req.MaxStudents > 1 {
		maxStu = req.MaxStudents
	}
	if len(req.SelectedPackages) > maxStu {
		return model.Schedule{}, fmt.Errorf("%w: selected students exceed max_students capacity", ErrConflict)
	}

	var curStatus string
	if err := tx.QueryRow(ctx, `SELECT status FROM schedules WHERE id = $1::uuid FOR UPDATE`, id).Scan(&curStatus); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.Schedule{}, ErrScheduleNotFound
		}
		return model.Schedule{}, fmt.Errorf("lock schedule: %w", err)
	}
	if curStatus == model.ScheduleStatusCompleted || curStatus == model.ScheduleStatusCancelled {
		return model.Schedule{}, fmt.Errorf("%w: cannot modify a %s schedule", ErrConflict, curStatus)
	}
	if err := checkScheduleConflictTx(ctx, tx, id, req.TeacherID, req.Room, req.ScheduledDate, req.StartTime, req.EndTime); err != nil {
		return model.Schedule{}, err
	}

	seatsPerPkg := make(map[string]int, len(req.SelectedPackages))
	pkgIDs := make([]string, 0, len(req.SelectedPackages))
	for _, enr := range req.SelectedPackages {
		if err := checkStudentConflictTx(ctx, tx, id, enr.StudentID, req.ScheduledDate, req.StartTime, req.EndTime); err != nil {
			return model.Schedule{}, err
		}
		if _, seen := seatsPerPkg[enr.StudentPackageID]; !seen {
			pkgIDs = append(pkgIDs, enr.StudentPackageID)
		}
		seatsPerPkg[enr.StudentPackageID]++
	}
	sort.Strings(pkgIDs)
	for _, pkgID := range pkgIDs {
		if err := checkPackageQuotaTx(ctx, tx, pkgID, id, seatsPerPkg[pkgID]); err != nil {
			return model.Schedule{}, err
		}
	}

	const updSch = `
		UPDATE schedules
		SET class_type = $2,
			max_students = $3,
			title = $4,
			teacher_id = $5::uuid,
			course_id = $6::uuid,
			scheduled_date = $7::date,
			start_time = $8::time,
			end_time = $9::time,
			room = $10,
			notes = $11
		WHERE id = $1::uuid
		RETURNING id::text, class_type, max_students, title, teacher_id::text, course_id::text,
			TO_CHAR(scheduled_date, 'YYYY-MM-DD'), TO_CHAR(start_time, 'HH24:MI'), TO_CHAR(end_time, 'HH24:MI'),
			room, status, notes, created_at, updated_at
	`
	var s model.Schedule
	if err := tx.QueryRow(ctx, updSch, id, req.ClassType, maxStu, req.Title, req.TeacherID, req.CourseID, req.ScheduledDate, req.StartTime, req.EndTime, req.Room, req.Notes).
		Scan(&s.ID, &s.ClassType, &s.MaxStudents, &s.Title, &s.TeacherID, &s.CourseID, &s.ScheduledDate, &s.StartTime, &s.EndTime, &s.Room, &s.Status, &s.Notes, &s.CreatedAt, &s.UpdatedAt); err != nil {
		return model.Schedule{}, fmt.Errorf("update schedule: %w", err)
	}

	if _, err := tx.Exec(ctx, `
		DELETE FROM schedule_enrollments
		WHERE schedule_id = $1::uuid
		  AND NOT (student_id::text = ANY($2::text[]) AND student_package_id::text = ANY($3::text[]))
	`, id, extractStudentIDs(req.SelectedPackages), extractPkgIDs(req.SelectedPackages)); err != nil {
		return model.Schedule{}, fmt.Errorf("prune enrollments: %w", err)
	}

	for _, enr := range req.SelectedPackages {
		const insEnr = `
			INSERT INTO schedule_enrollments (schedule_id, student_id, student_package_id, status)
			VALUES ($1::uuid, $2::uuid, $3::uuid, 'enrolled')
			ON CONFLICT (schedule_id, student_id) DO UPDATE
			SET student_package_id = EXCLUDED.student_package_id, status = 'enrolled'
		`
		if _, err := tx.Exec(ctx, insEnr, id, enr.StudentID, enr.StudentPackageID); err != nil {
			return model.Schedule{}, fmt.Errorf("upsert enrollment: %w", err)
		}
	}
	s.EnrolledCount = len(req.SelectedPackages)

	if err := tx.Commit(ctx); err != nil {
		return model.Schedule{}, fmt.Errorf("commit tx: %w", err)
	}
	return s, nil
}

func extractStudentIDs(items []model.SaveScheduleEnrollmentItem) []string {
	ids := make([]string, 0, len(items))
	for _, it := range items {
		ids = append(ids, it.StudentID)
	}
	return ids
}

func extractPkgIDs(items []model.SaveScheduleEnrollmentItem) []string {
	ids := make([]string, 0, len(items))
	for _, it := range items {
		ids = append(ids, it.StudentPackageID)
	}
	return ids
}

func checkScheduleConflictTx(ctx context.Context, tx pgx.Tx, excludeID, teacherID string, room *string, dateStr, startTime, endTime string) error {
	roomVal := ""
	if room != nil {
		roomVal = strings.TrimSpace(*room)
	}
	const q = `
		SELECT id::text
		FROM schedules
		WHERE status <> 'cancelled'
		  AND scheduled_date = $1::date
		  AND start_time < $3::time
		  AND end_time > $2::time
		  AND ($4 = '' OR id::text <> $4)
		  AND (teacher_id = $5::uuid OR ($6 <> '' AND COALESCE(room, '') = $6))
		LIMIT 1
	`
	var conflictID string
	err := tx.QueryRow(ctx, q, dateStr, startTime, endTime, excludeID, teacherID, roomVal).Scan(&conflictID)
	if err == nil {
		return fmt.Errorf("%w: teacher or room is already booked during %s %s-%s", ErrConflict, dateStr, startTime, endTime)
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return fmt.Errorf("check schedule conflict: %w", err)
	}
	return nil
}

func checkStudentConflictTx(ctx context.Context, tx pgx.Tx, excludeScheduleID, studentID, dateStr, startTime, endTime string) error {
	const q = `
		SELECT s.id::text
		FROM schedule_enrollments se
		JOIN schedules s ON s.id = se.schedule_id
		WHERE s.status <> 'cancelled'
		  AND se.status = 'enrolled'
		  AND se.student_id = $1::uuid
		  AND s.scheduled_date = $2::date
		  AND s.start_time < $4::time
		  AND s.end_time > $3::time
		  AND ($5 = '' OR s.id::text <> $5)
		LIMIT 1
	`
	var conflictID string
	err := tx.QueryRow(ctx, q, studentID, dateStr, startTime, endTime, excludeScheduleID).Scan(&conflictID)
	if err == nil {
		return fmt.Errorf("%w: student already has a class during %s %s-%s", ErrConflict, dateStr, startTime, endTime)
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return fmt.Errorf("check student conflict: %w", err)
	}
	return nil
}

func checkPackageQuotaTx(ctx context.Context, tx pgx.Tx, packageID, excludeScheduleID string, additionalSeats int) error {
	var status string
	var remainingSessions int
	err := tx.QueryRow(ctx, `SELECT status, remaining_sessions FROM student_packages WHERE id = $1::uuid FOR UPDATE`, packageID).
		Scan(&status, &remainingSessions)
	if err != nil {
		return fmt.Errorf("lock student package: %w", err)
	}
	if status != "active" {
		return fmt.Errorf("%w: student package is not active", ErrConflict)
	}

	const countQ = `
		SELECT COUNT(*)
		FROM schedule_enrollments se
		JOIN schedules s ON s.id = se.schedule_id
		WHERE se.student_package_id = $1::uuid
		  AND se.status = 'enrolled'
		  AND s.status = 'scheduled'
		  AND ($2 = '' OR s.id::text <> $2)
	`
	var reservedCount int
	if err := tx.QueryRow(ctx, countQ, packageID, excludeScheduleID).Scan(&reservedCount); err != nil {
		return fmt.Errorf("count reserved package sessions: %w", err)
	}
	if reservedCount+additionalSeats > remainingSessions {
		return fmt.Errorf("%w: package has %d remaining sessions, %d already reserved, cannot reserve %d more", ErrConflict, remainingSessions, reservedCount, additionalSeats)
	}
	return nil
}

// CreatePackageWithSchedules creates a student package and batch-books private schedules atomically.
func (r *SchoolRepository) CreatePackageWithSchedules(ctx context.Context, req model.CreatePackageWithSchedulesRequest) (model.CreatePackageWithSchedulesResult, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return model.CreatePackageWithSchedulesResult{}, fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	const insPkg = `
		INSERT INTO student_packages (student_id, course_id, total_sessions, remaining_sessions, status)
		VALUES ($1::uuid, $2::uuid, $3, $3, 'active')
		RETURNING id::text, student_id::text, course_id::text, total_sessions, remaining_sessions, purchased_at, expires_at, status, created_at, updated_at
	`
	var pkg model.StudentPackage
	if err := tx.QueryRow(ctx, insPkg, req.StudentID, req.CourseID, req.TotalSessions).
		Scan(&pkg.ID, &pkg.StudentID, &pkg.CourseID, &pkg.TotalSessions, &pkg.RemainingSessions, &pkg.PurchasedAt, &pkg.ExpiresAt, &pkg.Status, &pkg.CreatedAt, &pkg.UpdatedAt); err != nil {
		return model.CreatePackageWithSchedulesResult{}, fmt.Errorf("create package: %w", err)
	}

	schedules, err := insertPackageSchedulesTx(ctx, tx, pkg, req)
	if err != nil {
		return model.CreatePackageWithSchedulesResult{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return model.CreatePackageWithSchedulesResult{}, fmt.Errorf("commit tx: %w", err)
	}
	return model.CreatePackageWithSchedulesResult{Package: pkg, Schedules: schedules}, nil
}

func insertPackageSchedulesTx(ctx context.Context, tx pgx.Tx, pkg model.StudentPackage, req model.CreatePackageWithSchedulesRequest) ([]model.Schedule, error) {
	schedules := make([]model.Schedule, 0, len(req.ScheduledDates))
	for _, dateStr := range req.ScheduledDates {
		if err := checkScheduleConflictTx(ctx, tx, "", req.TeacherID, req.Room, dateStr, req.StartTime, req.EndTime); err != nil {
			return nil, err
		}
		if err := checkStudentConflictTx(ctx, tx, "", req.StudentID, dateStr, req.StartTime, req.EndTime); err != nil {
			return nil, err
		}

		const insSch = `
			INSERT INTO schedules (class_type, max_students, title, teacher_id, course_id, scheduled_date, start_time, end_time, room, status, notes)
			VALUES ($1, 1, $2, $3::uuid, $4::uuid, $5::date, $6::time, $7::time, $8, 'scheduled', $9)
			RETURNING id::text, class_type, max_students, title, teacher_id::text, course_id::text,
				TO_CHAR(scheduled_date, 'YYYY-MM-DD'), TO_CHAR(start_time, 'HH24:MI'), TO_CHAR(end_time, 'HH24:MI'),
				room, status, notes, created_at, updated_at
		`
		var s model.Schedule
		if err := tx.QueryRow(ctx, insSch, model.ClassTypePrivate, req.Title, req.TeacherID, req.CourseID, dateStr, req.StartTime, req.EndTime, req.Room, req.Notes).
			Scan(&s.ID, &s.ClassType, &s.MaxStudents, &s.Title, &s.TeacherID, &s.CourseID, &s.ScheduledDate, &s.StartTime, &s.EndTime, &s.Room, &s.Status, &s.Notes, &s.CreatedAt, &s.UpdatedAt); err != nil {
			return nil, fmt.Errorf("insert schedule: %w", err)
		}

		const insEnr = `
			INSERT INTO schedule_enrollments (schedule_id, student_id, student_package_id, status)
			VALUES ($1::uuid, $2::uuid, $3::uuid, 'enrolled')
		`
		if _, err := tx.Exec(ctx, insEnr, s.ID, req.StudentID, pkg.ID); err != nil {
			return nil, fmt.Errorf("insert enrollment: %w", err)
		}
		s.EnrolledCount = 1
		schedules = append(schedules, s)
	}

	return schedules, nil
}

// CancelSchedule marks a schedule and its enrollments as cancelled.
func (r *SchoolRepository) CancelSchedule(ctx context.Context, id string) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var curStatus string
	if err := tx.QueryRow(ctx, `SELECT status FROM schedules WHERE id = $1::uuid FOR UPDATE`, id).Scan(&curStatus); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrScheduleNotFound
		}
		return fmt.Errorf("lock schedule: %w", err)
	}
	if curStatus == model.ScheduleStatusCompleted {
		return fmt.Errorf("%w: cannot cancel a completed schedule", ErrConflict)
	}

	if _, err := tx.Exec(ctx, `UPDATE schedules SET status = 'cancelled' WHERE id = $1::uuid`, id); err != nil {
		return fmt.Errorf("cancel schedule: %w", err)
	}
	if _, err := tx.Exec(ctx, `UPDATE schedule_enrollments SET status = 'cancelled' WHERE schedule_id = $1::uuid`, id); err != nil {
		return fmt.Errorf("cancel schedule enrollments: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit tx: %w", err)
	}
	return nil
}

// ListRooms returns all classrooms ordered by name.
func (r *SchoolRepository) ListRooms(ctx context.Context) ([]model.Room, error) {
	const q = `
		SELECT id::text, name, instrument, capacity, description, is_active, created_at, updated_at
		FROM rooms
		ORDER BY name ASC
	`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("list rooms: %w", err)
	}
	defer rows.Close()

	out := make([]model.Room, 0)
	for rows.Next() {
		var rm model.Room
		if err := rows.Scan(&rm.ID, &rm.Name, &rm.Instrument, &rm.Capacity, &rm.Description, &rm.IsActive, &rm.CreatedAt, &rm.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan room: %w", err)
		}
		out = append(out, rm)
	}
	return out, rows.Err()
}

// CreateRoom inserts a new classroom.
func (r *SchoolRepository) CreateRoom(ctx context.Context, req model.UpsertRoomRequest) (model.Room, error) {
	const q = `
		INSERT INTO rooms (name, instrument, capacity, description, is_active)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id::text, name, instrument, capacity, description, is_active, created_at, updated_at
	`
	active := true
	if req.IsActive != nil {
		active = *req.IsActive
	}
	var rm model.Room
	err := r.pool.QueryRow(ctx, q, req.Name, req.Instrument, req.Capacity, req.Description, active).
		Scan(&rm.ID, &rm.Name, &rm.Instrument, &rm.Capacity, &rm.Description, &rm.IsActive, &rm.CreatedAt, &rm.UpdatedAt)
	if err != nil {
		return model.Room{}, fmt.Errorf("create room: %w", err)
	}
	return rm, nil
}

// UpdateRoom updates an existing classroom.
func (r *SchoolRepository) UpdateRoom(ctx context.Context, id string, req model.UpsertRoomRequest) (model.Room, error) {
	const q = `
		UPDATE rooms
		SET name = $2,
			instrument = $3,
			capacity = $4,
			description = $5,
			is_active = COALESCE($6, is_active)
		WHERE id = $1::uuid
		RETURNING id::text, name, instrument, capacity, description, is_active, created_at, updated_at
	`
	var rm model.Room
	err := r.pool.QueryRow(ctx, q, id, req.Name, req.Instrument, req.Capacity, req.Description, req.IsActive).
		Scan(&rm.ID, &rm.Name, &rm.Instrument, &rm.Capacity, &rm.Description, &rm.IsActive, &rm.CreatedAt, &rm.UpdatedAt)
	if err != nil {
		return model.Room{}, fmt.Errorf("update room: %w", err)
	}
	return rm, nil
}

// CreateStudentWithProfile inserts a student user and its student_profiles row atomically.
func (r *SchoolRepository) CreateStudentWithProfile(ctx context.Context, req model.CreateStudentRequest, passwordHash string) (model.StudentWithProfile, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return model.StudentWithProfile{}, fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	active := true
	if req.IsActive != nil {
		active = *req.IsActive
	}

	const qUser = `
		INSERT INTO users (username, email, password_hash, full_name, phone, avatar_url, role, is_active)
		VALUES (NULLIF($1, ''), $2, $3, $4, $5, $6, 'student', $7)
		RETURNING id::text, username, email, full_name, phone, avatar_url, role, specialty, is_active, created_at, updated_at
	`
	var u model.User
	if err := tx.QueryRow(ctx, qUser, req.Username, req.Email, passwordHash, req.FullName, req.Phone, req.AvatarURL, active).
		Scan(&u.ID, &u.Username, &u.Email, &u.FullName, &u.Phone, &u.AvatarURL, &u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt); err != nil {
		return model.StudentWithProfile{}, fmt.Errorf("create student user: %w", err)
	}

	const qProfile = `
		INSERT INTO student_profiles (
			user_id, nickname, birth_date, gender, school_name, grade_level,
			line_id, address, subdistrict, district, province, postal_code,
			parent_name, parent_phone, parent_relation,
			musical_background, medical_notes, notes, tier
		)
		VALUES (
			$1::uuid, $2, NULLIF($3, '')::date, $4, $5, $6,
			$7, $8, $9, $10, $11, $12,
			$13, $14, $15,
			$16, $17, $18, $19
		)
		RETURNING user_id::text, nickname, to_char(birth_date, 'YYYY-MM-DD'), gender, school_name, grade_level,
			line_id, address, subdistrict, district, province, postal_code,
			parent_name, parent_phone, parent_relation,
			musical_background, medical_notes, notes, tier, created_at, updated_at
	`
	var p model.StudentProfile
	if err := tx.QueryRow(
		ctx, qProfile,
		u.ID, req.Nickname, req.BirthDate, req.Gender, req.SchoolName, req.GradeLevel,
		req.LineID, req.Address, req.Subdistrict, req.District, req.Province, req.PostalCode,
		req.ParentName, req.ParentPhone, req.ParentRelation,
		req.MusicalBackground, req.MedicalNotes, req.Notes, req.Tier,
	).Scan(
		&p.UserID, &p.Nickname, &p.BirthDate, &p.Gender, &p.SchoolName, &p.GradeLevel,
		&p.LineID, &p.Address, &p.Subdistrict, &p.District, &p.Province, &p.PostalCode,
		&p.ParentName, &p.ParentPhone, &p.ParentRelation,
		&p.MusicalBackground, &p.MedicalNotes, &p.Notes, &p.Tier, &p.CreatedAt, &p.UpdatedAt,
	); err != nil {
		return model.StudentWithProfile{}, fmt.Errorf("create student profile: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return model.StudentWithProfile{}, fmt.Errorf("commit tx: %w", err)
	}
	return model.StudentWithProfile{User: u, Profile: &p}, nil
}

// GetStudentWithProfile returns a student user and its optional profile.
func (r *SchoolRepository) GetStudentWithProfile(ctx context.Context, id string) (model.StudentWithProfile, error) {
	const qUser = `
		SELECT id::text, username, email, full_name, phone, avatar_url, role, specialty, is_active, created_at, updated_at
		FROM users
		WHERE id = $1::uuid AND role = 'student'
	`
	var u model.User
	if err := r.pool.QueryRow(ctx, qUser, id).
		Scan(&u.ID, &u.Username, &u.Email, &u.FullName, &u.Phone, &u.AvatarURL, &u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt); err != nil {
		return model.StudentWithProfile{}, fmt.Errorf("get student user: %w", err)
	}

	const qProfile = `
		SELECT user_id::text, nickname, to_char(birth_date, 'YYYY-MM-DD'), gender, school_name, grade_level,
			line_id, address, subdistrict, district, province, postal_code,
			parent_name, parent_phone, parent_relation,
			musical_background, medical_notes, notes, tier, created_at, updated_at
		FROM student_profiles
		WHERE user_id = $1::uuid
	`
	var p model.StudentProfile
	err := r.pool.QueryRow(ctx, qProfile, id).Scan(
		&p.UserID, &p.Nickname, &p.BirthDate, &p.Gender, &p.SchoolName, &p.GradeLevel,
		&p.LineID, &p.Address, &p.Subdistrict, &p.District, &p.Province, &p.PostalCode,
		&p.ParentName, &p.ParentPhone, &p.ParentRelation,
		&p.MusicalBackground, &p.MedicalNotes, &p.Notes, &p.Tier, &p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.StudentWithProfile{User: u, Profile: nil}, nil
		}
		return model.StudentWithProfile{}, fmt.Errorf("get student profile: %w", err)
	}
	return model.StudentWithProfile{User: u, Profile: &p}, nil
}

// UpdateStudentWithProfile updates a student user and upserts its student_profiles row atomically.
func (r *SchoolRepository) UpdateStudentWithProfile(ctx context.Context, id string, req model.UpdateStudentRequest, optionalPasswordHash *string) (model.StudentWithProfile, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return model.StudentWithProfile{}, fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	const qUser = `
		UPDATE users
		SET username = COALESCE(NULLIF($2, ''), username),
			email = $3,
			full_name = $4,
			phone = $5,
			avatar_url = COALESCE($6, avatar_url),
			is_active = COALESCE($7, is_active),
			password_hash = COALESCE($8, password_hash)
		WHERE id = $1::uuid AND role = 'student'
		RETURNING id::text, username, email, full_name, phone, avatar_url, role, specialty, is_active, created_at, updated_at
	`
	var u model.User
	if err := tx.QueryRow(ctx, qUser, id, req.Username, req.Email, req.FullName, req.Phone, req.AvatarURL, req.IsActive, optionalPasswordHash).
		Scan(&u.ID, &u.Username, &u.Email, &u.FullName, &u.Phone, &u.AvatarURL, &u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt); err != nil {
		return model.StudentWithProfile{}, fmt.Errorf("update student user: %w", err)
	}

	const qProfile = `
		INSERT INTO student_profiles (
			user_id, nickname, birth_date, gender, school_name, grade_level,
			line_id, address, subdistrict, district, province, postal_code,
			parent_name, parent_phone, parent_relation,
			musical_background, medical_notes, notes, tier
		)
		VALUES (
			$1::uuid, $2, NULLIF($3, '')::date, $4, $5, $6,
			$7, $8, $9, $10, $11, $12,
			$13, $14, $15,
			$16, $17, $18, $19
		)
		ON CONFLICT (user_id) DO UPDATE SET
			nickname = EXCLUDED.nickname,
			birth_date = EXCLUDED.birth_date,
			gender = EXCLUDED.gender,
			school_name = EXCLUDED.school_name,
			grade_level = EXCLUDED.grade_level,
			line_id = EXCLUDED.line_id,
			address = EXCLUDED.address,
			subdistrict = EXCLUDED.subdistrict,
			district = EXCLUDED.district,
			province = EXCLUDED.province,
			postal_code = EXCLUDED.postal_code,
			parent_name = EXCLUDED.parent_name,
			parent_phone = EXCLUDED.parent_phone,
			parent_relation = EXCLUDED.parent_relation,
			musical_background = EXCLUDED.musical_background,
			medical_notes = EXCLUDED.medical_notes,
			notes = EXCLUDED.notes,
			tier = EXCLUDED.tier
		RETURNING user_id::text, nickname, to_char(birth_date, 'YYYY-MM-DD'), gender, school_name, grade_level,
			line_id, address, subdistrict, district, province, postal_code,
			parent_name, parent_phone, parent_relation,
			musical_background, medical_notes, notes, tier, created_at, updated_at
	`
	var p model.StudentProfile
	if err := tx.QueryRow(
		ctx, qProfile,
		id, req.Nickname, req.BirthDate, req.Gender, req.SchoolName, req.GradeLevel,
		req.LineID, req.Address, req.Subdistrict, req.District, req.Province, req.PostalCode,
		req.ParentName, req.ParentPhone, req.ParentRelation,
		req.MusicalBackground, req.MedicalNotes, req.Notes, req.Tier,
	).Scan(
		&p.UserID, &p.Nickname, &p.BirthDate, &p.Gender, &p.SchoolName, &p.GradeLevel,
		&p.LineID, &p.Address, &p.Subdistrict, &p.District, &p.Province, &p.PostalCode,
		&p.ParentName, &p.ParentPhone, &p.ParentRelation,
		&p.MusicalBackground, &p.MedicalNotes, &p.Notes, &p.Tier, &p.CreatedAt, &p.UpdatedAt,
	); err != nil {
		return model.StudentWithProfile{}, fmt.Errorf("upsert student profile: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return model.StudentWithProfile{}, fmt.Errorf("commit tx: %w", err)
	}
	return model.StudentWithProfile{User: u, Profile: &p}, nil
}

// DeleteByID deletes a record by UUID from an allowlisted table.
func (r *SchoolRepository) DeleteByID(ctx context.Context, table string, id string) error {
	var q string
	switch table {
	case "users":
		q = `DELETE FROM users WHERE id = $1::uuid`
	case "courses":
		q = `DELETE FROM courses WHERE id = $1::uuid`
	case "rooms":
		q = `DELETE FROM rooms WHERE id = $1::uuid`
	case "branches":
		q = `DELETE FROM branches WHERE id = $1::uuid`
	case "specialties":
		q = `DELETE FROM specialties WHERE id = $1::uuid`
	case "lesson_logs":
		q = `DELETE FROM lesson_logs WHERE id = $1::uuid`
	default:
		return fmt.Errorf("unsupported delete table: %s", table)
	}
	tag, err := r.pool.Exec(ctx, q, id)
	if err != nil {
		return fmt.Errorf("delete %s: %w", table, err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// SetAdminPassword updates the password of an active administrator.
func (r *SchoolRepository) SetAdminPassword(ctx context.Context, email, hash string) error {
	tag, err := r.pool.Exec(ctx, "UPDATE users SET password_hash = $1 WHERE email = $2 AND role = 'admin' AND is_active", hash, email)
	if err != nil {
		return fmt.Errorf("set admin password: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// GetUserAuthByIdentifier fetches a user and its password_hash by email or username.
func (r *SchoolRepository) GetUserAuthByIdentifier(ctx context.Context, identifier string) (model.User, string, error) {
	const q = `
		SELECT id::text, username, email, password_hash, full_name, phone, avatar_url, role, specialty, is_active, created_at, updated_at
		FROM users
		WHERE LOWER(email) = LOWER($1) OR LOWER(COALESCE(username, '')) = LOWER($1)
		LIMIT 1
	`
	var u model.User
	var passwordHash string
	err := r.pool.QueryRow(ctx, q, identifier).Scan(
		&u.ID, &u.Username, &u.Email, &passwordHash, &u.FullName, &u.Phone, &u.AvatarURL, &u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt,
	)
	if err != nil {
		return model.User{}, "", fmt.Errorf("get user auth: %w", err)
	}
	return u, passwordHash, nil
}

// GetUserByID fetches a single user by UUID.
func (r *SchoolRepository) GetUserByID(ctx context.Context, id string) (model.User, error) {
	const q = `
		SELECT id::text, username, email, full_name, phone, avatar_url, role, specialty, is_active, created_at, updated_at
		FROM users
		WHERE id = $1::uuid
	`
	var u model.User
	err := r.pool.QueryRow(ctx, q, id).Scan(
		&u.ID, &u.Username, &u.Email, &u.FullName, &u.Phone, &u.AvatarURL, &u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt,
	)
	if err != nil {
		return model.User{}, fmt.Errorf("get user by id: %w", err)
	}
	return u, nil
}

// ListBranches returns all school branches ordered by creation date.
func (r *SchoolRepository) ListBranches(ctx context.Context) ([]model.Branch, error) {
	const q = `
		SELECT id::text, name, code, phone, address, subdistrict, district, province, postal_code, is_active, created_at, updated_at
		FROM branches
		ORDER BY created_at ASC, name ASC
	`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("list branches: %w", err)
	}
	defer rows.Close()

	out := make([]model.Branch, 0)
	for rows.Next() {
		var b model.Branch
		if err := rows.Scan(&b.ID, &b.Name, &b.Code, &b.Phone, &b.Address, &b.Subdistrict, &b.District, &b.Province, &b.PostalCode, &b.IsActive, &b.CreatedAt, &b.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan branch: %w", err)
		}
		out = append(out, b)
	}
	return out, rows.Err()
}

// CreateBranch inserts a new school branch.
func (r *SchoolRepository) CreateBranch(ctx context.Context, req model.UpsertBranchRequest) (model.Branch, error) {
	const q = `
		INSERT INTO branches (name, code, phone, address, subdistrict, district, province, postal_code, is_active)
		VALUES ($1, NULLIF($2, ''), $3, $4, $5, $6, $7, $8, $9)
		RETURNING id::text, name, code, phone, address, subdistrict, district, province, postal_code, is_active, created_at, updated_at
	`
	active := true
	if req.IsActive != nil {
		active = *req.IsActive
	}
	code := ""
	if req.Code != nil {
		code = strings.TrimSpace(*req.Code)
	}
	var b model.Branch
	err := r.pool.QueryRow(ctx, q, req.Name, code, req.Phone, req.Address, req.Subdistrict, req.District, req.Province, req.PostalCode, active).
		Scan(&b.ID, &b.Name, &b.Code, &b.Phone, &b.Address, &b.Subdistrict, &b.District, &b.Province, &b.PostalCode, &b.IsActive, &b.CreatedAt, &b.UpdatedAt)
	if err != nil {
		return model.Branch{}, fmt.Errorf("create branch: %w", err)
	}
	return b, nil
}

// UpdateBranch updates an existing school branch.
func (r *SchoolRepository) UpdateBranch(ctx context.Context, id string, req model.UpsertBranchRequest) (model.Branch, error) {
	const q = `
		UPDATE branches
		SET name = $2,
			code = NULLIF($3, ''),
			phone = $4,
			address = $5,
			subdistrict = $6,
			district = $7,
			province = $8,
			postal_code = $9,
			is_active = COALESCE($10, is_active)
		WHERE id = $1::uuid
		RETURNING id::text, name, code, phone, address, subdistrict, district, province, postal_code, is_active, created_at, updated_at
	`
	code := ""
	if req.Code != nil {
		code = strings.TrimSpace(*req.Code)
	}
	var b model.Branch
	err := r.pool.QueryRow(ctx, q, id, req.Name, code, req.Phone, req.Address, req.Subdistrict, req.District, req.Province, req.PostalCode, req.IsActive).
		Scan(&b.ID, &b.Name, &b.Code, &b.Phone, &b.Address, &b.Subdistrict, &b.District, &b.Province, &b.PostalCode, &b.IsActive, &b.CreatedAt, &b.UpdatedAt)
	if err != nil {
		return model.Branch{}, fmt.Errorf("update branch: %w", err)
	}
	return b, nil
}

// ListSpecialties returns all music specialties ordered by category and name.
func (r *SchoolRepository) ListSpecialties(ctx context.Context) ([]model.SpecialtyItem, error) {
	const q = `
		SELECT id::text, name, category, is_active, created_at, updated_at
		FROM specialties
		ORDER BY category ASC, name ASC
	`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("list specialties: %w", err)
	}
	defer rows.Close()

	out := make([]model.SpecialtyItem, 0)
	for rows.Next() {
		var sp model.SpecialtyItem
		if err := rows.Scan(&sp.ID, &sp.Name, &sp.Category, &sp.IsActive, &sp.CreatedAt, &sp.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan specialty: %w", err)
		}
		out = append(out, sp)
	}
	return out, rows.Err()
}

// CreateSpecialty inserts a new music specialty.
func (r *SchoolRepository) CreateSpecialty(ctx context.Context, req model.UpsertSpecialtyRequest) (model.SpecialtyItem, error) {
	const q = `
		INSERT INTO specialties (name, category, is_active)
		VALUES ($1, $2, $3)
		RETURNING id::text, name, category, is_active, created_at, updated_at
	`
	active := true
	if req.IsActive != nil {
		active = *req.IsActive
	}
	var sp model.SpecialtyItem
	err := r.pool.QueryRow(ctx, q, req.Name, req.Category, active).
		Scan(&sp.ID, &sp.Name, &sp.Category, &sp.IsActive, &sp.CreatedAt, &sp.UpdatedAt)
	if err != nil {
		return model.SpecialtyItem{}, fmt.Errorf("create specialty: %w", err)
	}
	return sp, nil
}

// UpdateSpecialty updates an existing music specialty.
func (r *SchoolRepository) UpdateSpecialty(ctx context.Context, id string, req model.UpsertSpecialtyRequest) (model.SpecialtyItem, error) {
	const q = `
		UPDATE specialties
		SET name = $2,
			category = $3,
			is_active = COALESCE($4, is_active)
		WHERE id = $1::uuid
		RETURNING id::text, name, category, is_active, created_at, updated_at
	`
	var sp model.SpecialtyItem
	err := r.pool.QueryRow(ctx, q, id, req.Name, req.Category, req.IsActive).
		Scan(&sp.ID, &sp.Name, &sp.Category, &sp.IsActive, &sp.CreatedAt, &sp.UpdatedAt)
	if err != nil {
		return model.SpecialtyItem{}, fmt.Errorf("update specialty: %w", err)
	}
	return sp, nil
}
