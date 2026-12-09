package handler

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"music-school-backend/internal/auth"
	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
	"music-school-backend/internal/service"
)

// SchoolHandler exposes REST endpoints for users, courses, packages, enrollments, attendance, lesson logs, and schedules.
type SchoolHandler struct {
	svc *service.SchoolService
}

// NewSchoolHandler constructs a SchoolHandler.
func NewSchoolHandler(svc *service.SchoolService) *SchoolHandler {
	return &SchoolHandler{svc: svc}
}

func handleServiceError(w http.ResponseWriter, contextLabel string, err error) {
	log.Printf("%s error: %v", contextLabel, err)
	status := http.StatusInternalServerError
	msg := err.Error()

	var pgErr *pgconn.PgError
	switch {
	case errors.Is(err, service.ErrInvalidInput):
		status = http.StatusBadRequest
	case errors.Is(err, repository.ErrConflict):
		status = http.StatusConflict
	case errors.Is(err, pgx.ErrNoRows),
		errors.Is(err, repository.ErrScheduleNotFound),
		errors.Is(err, repository.ErrPaymentNotFound),
		errors.Is(err, repository.ErrAttendanceNotFound),
		errors.Is(err, repository.ErrLessonLogNotFound),
		errors.Is(err, repository.ErrPackageNotFound),
		errors.Is(err, repository.ErrEnrollmentNotFound),
		errors.Is(err, repository.ErrPayoutNotFound),
		errors.Is(err, repository.ErrEmployeeProfileNotFound),
		errors.Is(err, repository.ErrPayrollRunNotFound),
		errors.Is(err, repository.ErrPayslipNotFound),
		errors.Is(err, repository.ErrPositionNotFound):
		status = http.StatusNotFound
		msg = "resource not found"
	case errors.Is(err, repository.ErrScheduleCancelled),
		errors.Is(err, repository.ErrInsufficientSessions),
		errors.Is(err, repository.ErrPackageInactive),
		errors.Is(err, repository.ErrPackageRestoreLimit),
		errors.Is(err, repository.ErrConflict),
		errors.Is(err, repository.ErrPositionInUse):
		status = http.StatusConflict
	case errors.As(err, &pgErr):
		switch pgErr.Code {
		case "23505":
			status = http.StatusConflict
			msg = "duplicate record already exists"
		case "23P01":
			status = http.StatusConflict
			msg = "ครูหรือห้องเรียนมีคาบเรียนทับซ้อนในช่วงเวลานี้"
		case "23503", "23514", "22P02", "22003", "22007":
			status = http.StatusBadRequest
		}
	}

	writeJSON(w, status, apiResponse{
		Success: false,
		Error:   msg,
	})
}

// actorID returns the authenticated user id from claims for audit purposes.
func actorID(r *http.Request) string {
	if claims, ok := auth.ClaimsFromContext(r.Context()); ok {
		return claims.UserID
	}
	return ""
}

func (h *SchoolHandler) Bootstrap(w http.ResponseWriter, r *http.Request) {
	data, err := h.svc.GetBootstrapData(r.Context())
	if err != nil {
		handleServiceError(w, "bootstrap", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: data})
}

func (h *SchoolHandler) listUsersWithRole(w http.ResponseWriter, r *http.Request, fixedRole string) {
	q := r.URL.Query()
	role := fixedRole
	if role == "" {
		role = strings.TrimSpace(q.Get("role"))
	}

	var isActive *bool
	if raw := strings.TrimSpace(q.Get("is_active")); raw != "" {
		parsed, err := strconv.ParseBool(raw)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid is_active boolean"})
			return
		}
		isActive = &parsed
	}

	items, err := h.svc.ListUsersByFilter(r.Context(), role, isActive, q.Get("q"))
	if err != nil {
		handleServiceError(w, "list users", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

func (h *SchoolHandler) ListUsers(w http.ResponseWriter, r *http.Request) {
	h.listUsersWithRole(w, r, "")
}

func (h *SchoolHandler) ListTeachers(w http.ResponseWriter, r *http.Request) {
	h.listUsersWithRole(w, r, "teacher")
}

func (h *SchoolHandler) ListStudents(w http.ResponseWriter, r *http.Request) {
	h.listUsersWithRole(w, r, "student")
}

func (h *SchoolHandler) CreateUser(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.CreateUser(r.Context(), actorID(r), req)
	if err != nil {
		handleServiceError(w, "create user", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

func (h *SchoolHandler) UpdateUser(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.UpdateUser(r.Context(), actorID(r), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update user", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

func (h *SchoolHandler) ListCourses(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.ListCourses(r.Context())
	if err != nil {
		handleServiceError(w, "list courses", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

func (h *SchoolHandler) CreateCourse(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertCourseRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.CreateCourse(r.Context(), req)
	if err != nil {
		handleServiceError(w, "create course", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

func (h *SchoolHandler) UpdateCourse(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertCourseRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.UpdateCourse(r.Context(), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update course", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

func (h *SchoolHandler) ListPackages(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.ListPackages(r.Context())
	if err != nil {
		handleServiceError(w, "list packages", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

func (h *SchoolHandler) CreatePackage(w http.ResponseWriter, r *http.Request) {
	var req model.CreatePackageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.CreatePackage(r.Context(), req)
	if err != nil {
		handleServiceError(w, "create package", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

func (h *SchoolHandler) CreatePackageWithSchedules(w http.ResponseWriter, r *http.Request) {
	var req model.CreatePackageWithSchedulesRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.CreatePackageWithSchedules(r.Context(), req)
	if err != nil {
		handleServiceError(w, "create package with schedules", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

func (h *SchoolHandler) ListEnrollments(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.ListEnrollments(r.Context())
	if err != nil {
		handleServiceError(w, "list enrollments", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

func (h *SchoolHandler) ListAttendance(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.ListAttendance(r.Context())
	if err != nil {
		handleServiceError(w, "list attendance", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

func (h *SchoolHandler) ListLessonLogs(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.ListLessonLogs(r.Context())
	if err != nil {
		handleServiceError(w, "list lesson logs", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

func (h *SchoolHandler) CreateLessonLog(w http.ResponseWriter, r *http.Request) {
	var req model.CreateLessonLogRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.CreateLessonLog(r.Context(), req)
	if err != nil {
		handleServiceError(w, "create lesson log", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

func (h *SchoolHandler) CreateSchedules(w http.ResponseWriter, r *http.Request) {
	var req model.SaveScheduleRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.CreateSchedules(r.Context(), req)
	if err != nil {
		handleServiceError(w, "create schedules", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

func (h *SchoolHandler) UpdateSchedule(w http.ResponseWriter, r *http.Request) {
	var req model.SaveScheduleRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.UpdateSchedule(r.Context(), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update schedule", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

func (h *SchoolHandler) CancelSchedule(w http.ResponseWriter, r *http.Request) {
	if err := h.svc.CancelSchedule(r.Context(), chi.URLParam(r, "id")); err != nil {
		handleServiceError(w, "cancel schedule", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true})
}

func (h *SchoolHandler) ListRooms(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.ListRooms(r.Context())
	if err != nil {
		handleServiceError(w, "list rooms", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

func (h *SchoolHandler) CreateRoom(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertRoomRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.CreateRoom(r.Context(), req)
	if err != nil {
		handleServiceError(w, "create room", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

func (h *SchoolHandler) UpdateRoom(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertRoomRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.UpdateRoom(r.Context(), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update room", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

func (h *SchoolHandler) CreateStudent(w http.ResponseWriter, r *http.Request) {
	var req model.CreateStudentRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.CreateStudent(r.Context(), actorID(r), req)
	if err != nil {
		handleServiceError(w, "create student", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

func (h *SchoolHandler) GetStudent(w http.ResponseWriter, r *http.Request) {
	targetID := chi.URLParam(r, "id")
	claims, ok := auth.ClaimsFromContext(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, apiResponse{Success: false, Error: "authentication required"})
		return
	}
	if claims.Role == "student" && claims.UserID != targetID {
		writeJSON(w, http.StatusForbidden, apiResponse{Success: false, Error: "students can only view their own profile"})
		return
	}
	res, err := h.svc.GetStudent(r.Context(), targetID, claims.Role)
	if err != nil {
		handleServiceError(w, "get student", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: res})
}

func (h *SchoolHandler) UpdateStudent(w http.ResponseWriter, r *http.Request) {
	var req model.UpdateStudentRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.UpdateStudent(r.Context(), actorID(r), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update student", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

func (h *SchoolHandler) deleteByTable(table string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := h.svc.DeleteResource(r.Context(), actorID(r), table, chi.URLParam(r, "id")); err != nil {
			handleServiceError(w, "delete "+table, err)
			return
		}
		writeJSON(w, http.StatusOK, apiResponse{Success: true})
	}
}

func (h *SchoolHandler) DeleteUser(w http.ResponseWriter, r *http.Request) {
	h.deleteByTable("users")(w, r)
}

func (h *SchoolHandler) DeleteCourse(w http.ResponseWriter, r *http.Request) {
	h.deleteByTable("courses")(w, r)
}

func (h *SchoolHandler) DeleteRoom(w http.ResponseWriter, r *http.Request) {
	h.deleteByTable("rooms")(w, r)
}

func (h *SchoolHandler) ListBranches(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.ListBranches(r.Context())
	if err != nil {
		handleServiceError(w, "list branches", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

func (h *SchoolHandler) CreateBranch(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertBranchRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.CreateBranch(r.Context(), req)
	if err != nil {
		handleServiceError(w, "create branch", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

func (h *SchoolHandler) UpdateBranch(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertBranchRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.UpdateBranch(r.Context(), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update branch", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

func (h *SchoolHandler) DeleteBranch(w http.ResponseWriter, r *http.Request) {
	h.deleteByTable("branches")(w, r)
}

func (h *SchoolHandler) ListSpecialties(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.ListSpecialties(r.Context())
	if err != nil {
		handleServiceError(w, "list specialties", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

func (h *SchoolHandler) CreateSpecialty(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertSpecialtyRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.CreateSpecialty(r.Context(), req)
	if err != nil {
		handleServiceError(w, "create specialty", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

func (h *SchoolHandler) UpdateSpecialty(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertSpecialtyRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.UpdateSpecialty(r.Context(), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update specialty", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

func (h *SchoolHandler) DeleteSpecialty(w http.ResponseWriter, r *http.Request) {
	h.deleteByTable("specialties")(w, r)
}
