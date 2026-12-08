package handler

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"

	"music-school-backend/internal/model"
)

// UpdatePackage handles PUT /api/packages/{id} (admin).
func (h *SchoolHandler) UpdatePackage(w http.ResponseWriter, r *http.Request) {
	var req model.UpdatePackageRequest
	r.Body = http.MaxBytesReader(w, r.Body, 16*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.UpdatePackage(r.Context(), actorID(r), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update package", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

// CancelPackage handles DELETE /api/packages/{id} (admin, soft cancel).
func (h *SchoolHandler) CancelPackage(w http.ResponseWriter, r *http.Request) {
	if err := h.svc.CancelPackage(r.Context(), actorID(r), chi.URLParam(r, "id")); err != nil {
		handleServiceError(w, "cancel package", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true})
}

// UpdateLessonLog handles PUT /api/lesson-logs/{id} (admin or teacher).
func (h *SchoolHandler) UpdateLessonLog(w http.ResponseWriter, r *http.Request) {
	var req model.UpdateLessonLogRequest
	r.Body = http.MaxBytesReader(w, r.Body, 256*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.UpdateLessonLog(r.Context(), actorID(r), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update lesson log", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

// DeleteLessonLog handles DELETE /api/lesson-logs/{id} (admin or teacher) with audit.
func (h *SchoolHandler) DeleteLessonLog(w http.ResponseWriter, r *http.Request) {
	if err := h.svc.DeleteLessonLog(r.Context(), actorID(r), chi.URLParam(r, "id")); err != nil {
		handleServiceError(w, "delete lesson log", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true})
}

// UpdateAttendance handles PATCH /api/attendance/{id} (admin or teacher).
func (h *SchoolHandler) UpdateAttendance(w http.ResponseWriter, r *http.Request) {
	var req model.UpdateAttendanceRequest
	r.Body = http.MaxBytesReader(w, r.Body, 16*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.UpdateAttendance(r.Context(), actorID(r), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update attendance", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

// SetUserPassword handles PUT /api/users/{id}/password (admin).
func (h *SchoolHandler) SetUserPassword(w http.ResponseWriter, r *http.Request) {
	var req struct {
		NewPassword string `json:"new_password"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 8*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	if err := h.svc.AdminSetPassword(r.Context(), actorID(r), chi.URLParam(r, "id"), req.NewPassword); err != nil {
		handleServiceError(w, "set user password", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true})
}
