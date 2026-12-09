package service

import (
	"context"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

// SchoolService coordinates business logic for users, courses, packages, enrollments, attendance, lesson logs, and schedules.
type SchoolService struct {
	repo         *repository.SchoolRepository
	scheduleRepo *repository.ScheduleRepository
	auditRepo    *repository.AuditRepository
	holidayRepo  *repository.HolidayRepository
}

// NewSchoolService constructs a SchoolService.
func NewSchoolService(repo *repository.SchoolRepository, scheduleRepo *repository.ScheduleRepository, auditRepo *repository.AuditRepository, holidayRepo *repository.HolidayRepository) *SchoolService {
	return &SchoolService{
		repo:         repo,
		scheduleRepo: scheduleRepo,
		auditRepo:    auditRepo,
		holidayRepo:  holidayRepo,
	}
}

func validateUUID(id, field string) error {
	if _, err := uuid.Parse(strings.TrimSpace(id)); err != nil {
		return fmt.Errorf("%w: invalid %s", ErrInvalidInput, field)
	}
	return nil
}

// GetBootstrapData fetches all core entities from PostgreSQL concurrently.
func (s *SchoolService) GetBootstrapData(ctx context.Context) (model.BootstrapData, error) {
	var (
		wg       sync.WaitGroup
		data     model.BootstrapData
		firstErr error
		errOnce  sync.Once
	)
	setErr := func(err error) {
		if err != nil {
			errOnce.Do(func() { firstErr = err })
		}
	}

	wg.Add(10)
	go func() {
		defer wg.Done()
		res, err := s.repo.ListUsers(ctx)
		setErr(err)
		data.Users = res
	}()
	go func() {
		defer wg.Done()
		res, err := s.repo.ListCourses(ctx)
		setErr(err)
		data.Courses = res
	}()
	go func() {
		defer wg.Done()
		res, err := s.repo.ListRooms(ctx)
		setErr(err)
		data.Rooms = res
	}()
	go func() {
		defer wg.Done()
		res, err := s.repo.ListBranches(ctx)
		setErr(err)
		data.Branches = res
	}()
	go func() {
		defer wg.Done()
		res, err := s.repo.ListSpecialties(ctx)
		setErr(err)
		data.Specialties = res
	}()
	go func() {
		defer wg.Done()
		res, err := s.repo.ListPackages(ctx)
		setErr(err)
		data.Packages = res
	}()
	go func() {
		defer wg.Done()
		res, err := s.scheduleRepo.ListSchedules(ctx)
		setErr(err)
		data.Schedules = res
	}()
	go func() {
		defer wg.Done()
		res, err := s.repo.ListEnrollments(ctx)
		setErr(err)
		data.Enrollments = res
	}()
	go func() {
		defer wg.Done()
		res, err := s.repo.ListAttendance(ctx)
		setErr(err)
		data.Attendance = res
	}()
	go func() {
		defer wg.Done()
		res, err := s.repo.ListLessonLogs(ctx)
		setErr(err)
		data.LessonLogs = res
	}()

	wg.Wait()
	if firstErr != nil {
		return model.BootstrapData{}, firstErr
	}
	return data, nil
}

func (s *SchoolService) ListUsers(ctx context.Context) ([]model.User, error) {
	return s.ListUsersByFilter(ctx, "", nil, "")
}

func (s *SchoolService) ListUsersByFilter(ctx context.Context, role string, isActive *bool, query string) ([]model.User, error) {
	cleanRole := strings.TrimSpace(role)
	if cleanRole != "" && cleanRole != "admin" && cleanRole != "teacher" && cleanRole != "student" && cleanRole != "staff" {
		return nil, fmt.Errorf("%w: invalid role filter", ErrInvalidInput)
	}
	return s.repo.ListUsersFiltered(ctx, cleanRole, isActive, strings.TrimSpace(query))
}

func (s *SchoolService) CreateUser(ctx context.Context, actorID string, req model.UpsertUserRequest) (model.User, error) {
	if strings.TrimSpace(req.Email) == "" || strings.TrimSpace(req.FullName) == "" {
		return model.User{}, fmt.Errorf("%w: email and full_name are required", ErrInvalidInput)
	}
	if req.Role != "admin" && req.Role != "teacher" && req.Role != "student" && req.Role != "staff" {
		return model.User{}, fmt.Errorf("%w: invalid role", ErrInvalidInput)
	}
	created, err := s.repo.CreateUser(ctx, req)
	if err != nil {
		return model.User{}, err
	}
	s.auditRepo.Record(ctx, actorID, "user.create", "user", &created.ID, map[string]any{
		"email": created.Email,
		"role":  created.Role,
	})
	return created, nil
}

func (s *SchoolService) UpdateUser(ctx context.Context, actorID, id string, req model.UpsertUserRequest) (model.User, error) {
	if err := validateUUID(id, "user id"); err != nil {
		return model.User{}, err
	}
	if strings.TrimSpace(req.FullName) == "" || strings.TrimSpace(req.Email) == "" {
		return model.User{}, fmt.Errorf("%w: email and full_name are required", ErrInvalidInput)
	}
	updated, err := s.repo.UpdateUser(ctx, id, req)
	if err != nil {
		return model.User{}, err
	}
	s.auditRepo.Record(ctx, actorID, "user.update", "user", &updated.ID, map[string]any{
		"email": updated.Email,
		"role":  updated.Role,
	})
	return updated, nil
}

func (s *SchoolService) ListCourses(ctx context.Context) ([]model.Course, error) {
	return s.repo.ListCourses(ctx)
}

func validateCourseRequest(req *model.UpsertCourseRequest) error {
	if strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.Instrument) == "" {
		return fmt.Errorf("%w: title and instrument are required", ErrInvalidInput)
	}
	if req.Level == "" {
		req.Level = "beginner"
	}
	switch req.Level {
	case "beginner", "intermediate", "advanced", "all":
	default:
		return fmt.Errorf("%w: invalid level", ErrInvalidInput)
	}
	if req.DurationMinutes <= 0 {
		return fmt.Errorf("%w: duration_minutes must be positive", ErrInvalidInput)
	}
	if req.DefaultSessions <= 0 {
		return fmt.Errorf("%w: default_sessions must be positive", ErrInvalidInput)
	}
	if req.Price < 0 {
		return fmt.Errorf("%w: price cannot be negative", ErrInvalidInput)
	}
	return nil
}

func (s *SchoolService) CreateCourse(ctx context.Context, req model.UpsertCourseRequest) (model.Course, error) {
	if req.DurationMinutes == 0 {
		req.DurationMinutes = 60
	}
	if req.DefaultSessions == 0 {
		req.DefaultSessions = 10
	}
	if err := validateCourseRequest(&req); err != nil {
		return model.Course{}, err
	}
	return s.repo.CreateCourse(ctx, req)
}

func (s *SchoolService) UpdateCourse(ctx context.Context, id string, req model.UpsertCourseRequest) (model.Course, error) {
	if err := validateUUID(id, "course id"); err != nil {
		return model.Course{}, err
	}
	if err := validateCourseRequest(&req); err != nil {
		return model.Course{}, err
	}
	return s.repo.UpdateCourse(ctx, id, req)
}

func (s *SchoolService) ListPackages(ctx context.Context) ([]model.StudentPackage, error) {
	return s.repo.ListPackages(ctx)
}

func (s *SchoolService) CreatePackage(ctx context.Context, req model.CreatePackageRequest) (model.StudentPackage, error) {
	if err := validateUUID(req.StudentID, "student_id"); err != nil {
		return model.StudentPackage{}, err
	}
	if err := validateUUID(req.CourseID, "course_id"); err != nil {
		return model.StudentPackage{}, err
	}
	if req.TotalSessions <= 0 {
		return model.StudentPackage{}, fmt.Errorf("%w: total_sessions must be positive", ErrInvalidInput)
	}
	return s.repo.CreatePackage(ctx, req)
}

func validateCreatePackageWithSchedulesRequest(req *model.CreatePackageWithSchedulesRequest) error {
	if err := validateUUID(req.StudentID, "student_id"); err != nil {
		return err
	}
	if err := validateUUID(req.CourseID, "course_id"); err != nil {
		return err
	}
	if req.TotalSessions <= 0 || req.TotalSessions > 100 {
		return fmt.Errorf("%w: total_sessions must be between 1 and 100", ErrInvalidInput)
	}
	if len(req.ScheduledDates) > req.TotalSessions {
		return fmt.Errorf("%w: scheduled_dates cannot exceed total_sessions", ErrInvalidInput)
	}

	seenDates := make(map[string]struct{}, len(req.ScheduledDates))
	normalizedDates := make([]string, 0, len(req.ScheduledDates))
	for _, rawDate := range req.ScheduledDates {
		d := strings.TrimSpace(rawDate)
		if _, err := time.Parse("2006-01-02", d); err != nil {
			return fmt.Errorf("%w: scheduled_dates must contain YYYY-MM-DD dates", ErrInvalidInput)
		}
		if _, exists := seenDates[d]; exists {
			return fmt.Errorf("%w: duplicate scheduled_date %s", ErrInvalidInput, d)
		}
		seenDates[d] = struct{}{}
		normalizedDates = append(normalizedDates, d)
	}
	req.ScheduledDates = normalizedDates

	if len(req.ScheduledDates) > 0 {
		if err := validateUUID(req.TeacherID, "teacher_id"); err != nil {
			return err
		}
		startT, err := time.Parse("15:04", strings.TrimSpace(req.StartTime))
		if err != nil {
			return fmt.Errorf("%w: start_time must be HH:MM", ErrInvalidInput)
		}
		endT, err := time.Parse("15:04", strings.TrimSpace(req.EndTime))
		if err != nil {
			return fmt.Errorf("%w: end_time must be HH:MM", ErrInvalidInput)
		}
		if !endT.After(startT) {
			return fmt.Errorf("%w: end_time must be after start_time", ErrInvalidInput)
		}
		req.StartTime = startT.Format("15:04")
		req.EndTime = endT.Format("15:04")
	}

	return nil
}

// CreatePackageWithSchedules validates and creates a student package along with optional private schedules atomically.
func (s *SchoolService) CreatePackageWithSchedules(ctx context.Context, req model.CreatePackageWithSchedulesRequest) (model.CreatePackageWithSchedulesResult, error) {
	if err := validateCreatePackageWithSchedulesRequest(&req); err != nil {
		return model.CreatePackageWithSchedulesResult{}, err
	}
	if err := s.checkHolidayDates(ctx, req.ScheduledDates); err != nil {
		return model.CreatePackageWithSchedulesResult{}, err
	}
	return s.repo.CreatePackageWithSchedules(ctx, req)
}

func (s *SchoolService) ListEnrollments(ctx context.Context) ([]model.ScheduleEnrollment, error) {
	return s.repo.ListEnrollments(ctx)
}

func (s *SchoolService) ListAttendance(ctx context.Context) ([]model.AttendanceLog, error) {
	return s.repo.ListAttendance(ctx)
}

func (s *SchoolService) ListLessonLogs(ctx context.Context) ([]model.LessonLog, error) {
	return s.repo.ListLessonLogs(ctx)
}

func (s *SchoolService) CreateLessonLog(ctx context.Context, req model.CreateLessonLogRequest) (model.LessonLog, error) {
	if err := validateUUID(req.ScheduleID, "schedule_id"); err != nil {
		return model.LessonLog{}, err
	}
	if err := validateUUID(req.StudentID, "student_id"); err != nil {
		return model.LessonLog{}, err
	}
	if err := validateUUID(req.TeacherID, "teacher_id"); err != nil {
		return model.LessonLog{}, err
	}
	if strings.TrimSpace(req.Topic) == "" {
		return model.LessonLog{}, fmt.Errorf("%w: topic is required", ErrInvalidInput)
	}
	return s.repo.CreateLessonLog(ctx, req)
}

func validateScheduleRequest(req model.SaveScheduleRequest) error {
	if err := validateUUID(req.CourseID, "course_id"); err != nil {
		return err
	}
	if err := validateUUID(req.TeacherID, "teacher_id"); err != nil {
		return err
	}
	if _, err := time.Parse("2006-01-02", req.ScheduledDate); err != nil {
		return fmt.Errorf("%w: scheduled_date must be YYYY-MM-DD", ErrInvalidInput)
	}
	startT, err := time.Parse("15:04", req.StartTime)
	if err != nil {
		return fmt.Errorf("%w: start_time must be HH:MM", ErrInvalidInput)
	}
	endT, err := time.Parse("15:04", req.EndTime)
	if err != nil {
		return fmt.Errorf("%w: end_time must be HH:MM", ErrInvalidInput)
	}
	if !endT.After(startT) {
		return fmt.Errorf("%w: end_time must be after start_time", ErrInvalidInput)
	}
	if req.ClassType != model.ClassTypePrivate && req.ClassType != model.ClassTypeGroup {
		return fmt.Errorf("%w: class_type must be private or group", ErrInvalidInput)
	}
	if req.ClassType == model.ClassTypeGroup && (req.MaxStudents < 2 || req.MaxStudents > 40) {
		return fmt.Errorf("%w: group max_students must be between 2 and 40", ErrInvalidInput)
	}
	for _, sel := range req.SelectedPackages {
		if err := validateUUID(sel.StudentID, "student_id"); err != nil {
			return err
		}
		if err := validateUUID(sel.StudentPackageID, "student_package_id"); err != nil {
			return err
		}
	}
	return nil
}

// checkHolidayDates rejects scheduling on school closure days with a clear
// 400-level error listing the offending dates.
func (s *SchoolService) checkHolidayDates(ctx context.Context, dates []string) error {
	if s.holidayRepo == nil || len(dates) == 0 {
		return nil
	}
	blocked, err := s.holidayRepo.HolidayDates(ctx, dates)
	if err != nil {
		return fmt.Errorf("check holidays: %w", err)
	}
	if len(blocked) > 0 {
		return fmt.Errorf("%w: cannot schedule on school holiday date(s): %s", ErrInvalidInput, strings.Join(blocked, ", "))
	}
	return nil
}

func (s *SchoolService) CreateSchedules(ctx context.Context, req model.SaveScheduleRequest) ([]model.Schedule, error) {
	if err := validateScheduleRequest(req); err != nil {
		return nil, err
	}
	if req.RepeatWeeks > 52 {
		return nil, fmt.Errorf("%w: repeat_weeks cannot exceed 52", ErrInvalidInput)
	}
	weeks := req.RepeatWeeks
	if weeks < 1 {
		weeks = 1
	}
	baseDate, err := time.Parse("2006-01-02", req.ScheduledDate)
	if err != nil {
		return nil, fmt.Errorf("%w: scheduled_date must be YYYY-MM-DD", ErrInvalidInput)
	}
	dates := make([]string, 0, weeks)
	for w := 0; w < weeks; w++ {
		dates = append(dates, baseDate.AddDate(0, 0, 7*w).Format("2006-01-02"))
	}
	if err := s.checkHolidayDates(ctx, dates); err != nil {
		return nil, err
	}
	return s.repo.CreateSchedules(ctx, req)
}

func (s *SchoolService) UpdateSchedule(ctx context.Context, id string, req model.SaveScheduleRequest) (model.Schedule, error) {
	if err := validateUUID(id, "schedule id"); err != nil {
		return model.Schedule{}, err
	}
	if err := validateScheduleRequest(req); err != nil {
		return model.Schedule{}, err
	}
	if err := s.checkHolidayDates(ctx, []string{req.ScheduledDate}); err != nil {
		return model.Schedule{}, err
	}
	return s.repo.UpdateSchedule(ctx, id, req)
}

func (s *SchoolService) CancelSchedule(ctx context.Context, id string) error {
	if err := validateUUID(id, "schedule id"); err != nil {
		return err
	}
	return s.repo.CancelSchedule(ctx, id)
}

func (s *SchoolService) ListRooms(ctx context.Context) ([]model.Room, error) {
	return s.repo.ListRooms(ctx)
}

func validateRoomRequest(req *model.UpsertRoomRequest) error {
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		return fmt.Errorf("%w: room name is required", ErrInvalidInput)
	}
	if req.Capacity <= 0 {
		req.Capacity = 2
	}
	return nil
}

func (s *SchoolService) CreateRoom(ctx context.Context, req model.UpsertRoomRequest) (model.Room, error) {
	if err := validateRoomRequest(&req); err != nil {
		return model.Room{}, err
	}
	return s.repo.CreateRoom(ctx, req)
}

func (s *SchoolService) UpdateRoom(ctx context.Context, id string, req model.UpsertRoomRequest) (model.Room, error) {
	if err := validateUUID(id, "room id"); err != nil {
		return model.Room{}, err
	}
	if err := validateRoomRequest(&req); err != nil {
		return model.Room{}, err
	}
	return s.repo.UpdateRoom(ctx, id, req)
}

func normalizeTier(tier string) (string, error) {
	t := strings.ToUpper(strings.TrimSpace(tier))
	if t == "" {
		return "B", nil
	}
	switch t {
	case "D", "C", "B", "A", "S", "SS", "SSS":
		return t, nil
	default:
		return "", fmt.Errorf("%w: invalid tier (allowed: D, C, B, A, S, SS, SSS)", ErrInvalidInput)
	}
}

func normalizeGender(gender string) string {
	g := strings.ToLower(strings.TrimSpace(gender))
	switch g {
	case "male", "female", "other", "unspecified":
		return g
	default:
		return "unspecified"
	}
}

func (s *SchoolService) CreateStudent(ctx context.Context, actorID string, req model.CreateStudentRequest) (model.StudentWithProfile, error) {
	req.Username = strings.TrimSpace(req.Username)
	req.Email = strings.TrimSpace(req.Email)
	req.FullName = strings.TrimSpace(req.FullName)
	if req.Username == "" || req.Email == "" || req.FullName == "" {
		return model.StudentWithProfile{}, fmt.Errorf("%w: username, email, and full_name are required", ErrInvalidInput)
	}
	if len(req.Password) < 6 {
		return model.StudentWithProfile{}, fmt.Errorf("%w: password must be at least 6 characters", ErrInvalidInput)
	}
	tier, err := normalizeTier(req.Tier)
	if err != nil {
		return model.StudentWithProfile{}, err
	}
	req.Tier = tier
	req.Gender = normalizeGender(req.Gender)

	hashBytes, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return model.StudentWithProfile{}, fmt.Errorf("hash password: %w", err)
	}
	created, err := s.repo.CreateStudentWithProfile(ctx, req, string(hashBytes))
	if err != nil {
		return model.StudentWithProfile{}, err
	}
	s.auditRepo.Record(ctx, actorID, "user.create", "user", &created.User.ID, map[string]any{
		"email": created.User.Email,
		"role":  created.User.Role,
	})
	return created, nil
}

func (s *SchoolService) GetStudent(ctx context.Context, id string, viewerRole string) (model.StudentWithProfile, error) {
	if err := validateUUID(id, "student id"); err != nil {
		return model.StudentWithProfile{}, err
	}
	res, err := s.repo.GetStudentWithProfile(ctx, id)
	if err != nil {
		return model.StudentWithProfile{}, err
	}
	// Tier is strictly visible only to teacher and admin roles.
	if strings.EqualFold(strings.TrimSpace(viewerRole), "student") && res.Profile != nil {
		res.Profile.Tier = ""
	}
	return res, nil
}

func (s *SchoolService) UpdateStudent(ctx context.Context, actorID, id string, req model.UpdateStudentRequest) (model.StudentWithProfile, error) {
	if err := validateUUID(id, "student id"); err != nil {
		return model.StudentWithProfile{}, err
	}
	req.Email = strings.TrimSpace(req.Email)
	req.FullName = strings.TrimSpace(req.FullName)
	if req.Email == "" || req.FullName == "" {
		return model.StudentWithProfile{}, fmt.Errorf("%w: email and full_name are required", ErrInvalidInput)
	}
	tier, err := normalizeTier(req.Tier)
	if err != nil {
		return model.StudentWithProfile{}, err
	}
	req.Tier = tier
	req.Gender = normalizeGender(req.Gender)

	var optionalHash *string
	if req.Password != nil && strings.TrimSpace(*req.Password) != "" {
		if len(*req.Password) < 6 {
			return model.StudentWithProfile{}, fmt.Errorf("%w: password must be at least 6 characters", ErrInvalidInput)
		}
		hashBytes, err := bcrypt.GenerateFromPassword([]byte(*req.Password), bcrypt.DefaultCost)
		if err != nil {
			return model.StudentWithProfile{}, fmt.Errorf("hash password: %w", err)
		}
		h := string(hashBytes)
		optionalHash = &h
	}
	updated, err := s.repo.UpdateStudentWithProfile(ctx, id, req, optionalHash)
	if err != nil {
		return model.StudentWithProfile{}, err
	}
	s.auditRepo.Record(ctx, actorID, "user.update", "user", &updated.User.ID, map[string]any{
		"email": updated.User.Email,
		"role":  updated.User.Role,
	})
	return updated, nil
}

func (s *SchoolService) DeleteResource(ctx context.Context, actorID, table, id string) error {
	if err := validateUUID(id, "id"); err != nil {
		return err
	}
	if err := s.repo.DeleteByID(ctx, table, id); err != nil {
		return err
	}
	if table == "users" {
		s.auditRepo.Record(ctx, actorID, "user.delete", "user", &id, nil)
	}
	return nil
}

func (s *SchoolService) AuthenticateUser(ctx context.Context, identifier, password string) (model.User, error) {
	cleanID := strings.TrimSpace(identifier)
	if cleanID == "" || password == "" {
		return model.User{}, fmt.Errorf("กรุณากรอกอีเมล/User ID และรหัสผ่าน")
	}
	u, hash, err := s.repo.GetUserAuthByIdentifier(ctx, cleanID)
	if err != nil {
		return model.User{}, fmt.Errorf("อีเมล/User ID หรือรหัสผ่านไม่ถูกต้อง")
	}
	if !u.IsActive {
		return model.User{}, fmt.Errorf("บัญชีนี้ถูกปิดใช้งาน กรุณาติดต่อผู้ดูแลระบบ")
	}
	if err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)); err != nil {
		return model.User{}, fmt.Errorf("อีเมล/User ID หรือรหัสผ่านไม่ถูกต้อง")
	}
	return u, nil
}

func (s *SchoolService) GetUserByID(ctx context.Context, id string) (model.User, error) {
	if err := validateUUID(id, "user id"); err != nil {
		return model.User{}, err
	}
	return s.repo.GetUserByID(ctx, id)
}

func (s *SchoolService) ListBranches(ctx context.Context) ([]model.Branch, error) {
	return s.repo.ListBranches(ctx)
}

func (s *SchoolService) CreateBranch(ctx context.Context, req model.UpsertBranchRequest) (model.Branch, error) {
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		return model.Branch{}, fmt.Errorf("%w: branch name is required", ErrInvalidInput)
	}
	return s.repo.CreateBranch(ctx, req)
}

func (s *SchoolService) UpdateBranch(ctx context.Context, id string, req model.UpsertBranchRequest) (model.Branch, error) {
	if err := validateUUID(id, "branch id"); err != nil {
		return model.Branch{}, err
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		return model.Branch{}, fmt.Errorf("%w: branch name is required", ErrInvalidInput)
	}
	return s.repo.UpdateBranch(ctx, id, req)
}

func (s *SchoolService) ListSpecialties(ctx context.Context) ([]model.SpecialtyItem, error) {
	return s.repo.ListSpecialties(ctx)
}

func (s *SchoolService) CreateSpecialty(ctx context.Context, req model.UpsertSpecialtyRequest) (model.SpecialtyItem, error) {
	req.Name = strings.TrimSpace(req.Name)
	req.Category = strings.TrimSpace(req.Category)
	if req.Name == "" {
		return model.SpecialtyItem{}, fmt.Errorf("%w: specialty name is required", ErrInvalidInput)
	}
	if req.Category == "" {
		req.Category = "ทั่วไป"
	}
	return s.repo.CreateSpecialty(ctx, req)
}

func (s *SchoolService) UpdateSpecialty(ctx context.Context, id string, req model.UpsertSpecialtyRequest) (model.SpecialtyItem, error) {
	if err := validateUUID(id, "specialty id"); err != nil {
		return model.SpecialtyItem{}, err
	}
	req.Name = strings.TrimSpace(req.Name)
	req.Category = strings.TrimSpace(req.Category)
	if req.Name == "" {
		return model.SpecialtyItem{}, fmt.Errorf("%w: specialty name is required", ErrInvalidInput)
	}
	if req.Category == "" {
		req.Category = "ทั่วไป"
	}
	return s.repo.UpdateSpecialty(ctx, id, req)
}
