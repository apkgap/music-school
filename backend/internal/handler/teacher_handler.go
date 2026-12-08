package handler

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"music-school-backend/internal/auth"
	"music-school-backend/internal/model"
)

func (h *SchoolHandler) GetTeacher(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	claims, ok := auth.ClaimsFromContext(r.Context())
	if !ok || (claims.Role != "admin" && (claims.Role != "teacher" || claims.UserID != id)) {
		writeJSON(w, http.StatusForbidden, apiResponse{Success: false, Error: "insufficient permissions"})
		return
	}
	teacher, err := h.svc.GetTeacher(r.Context(), id)
	if err != nil {
		handleServiceError(w, "get teacher", err)
		return
	}
	teacher.CanEdit = claims.Role == "admin"
	if !teacher.CanEdit && teacher.Profile != nil {
		teacher.Profile.Notes = ""
		teacher.Profile.EmploymentType = ""
		teacher.Profile.Coordinator = ""
	}
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: teacher})
}

func (h *SchoolHandler) CreateTeacher(w http.ResponseWriter, r *http.Request) {
	h.saveTeacher(w, r, "", http.StatusCreated)
}

func (h *SchoolHandler) UpdateTeacher(w http.ResponseWriter, r *http.Request) {
	h.saveTeacher(w, r, chi.URLParam(r, "id"), http.StatusOK)
}

func (h *SchoolHandler) saveTeacher(w http.ResponseWriter, r *http.Request, id string, status int) {
	var req model.SaveTeacherRequest
	r.Body = http.MaxBytesReader(w, r.Body, 256*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid teacher data"})
		return
	}
	teacher, err := h.svc.SaveTeacher(r.Context(), actorID(r), id, req)
	if err != nil {
		handleServiceError(w, "save teacher", err)
		return
	}
	teacher.CanEdit = true
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, status, apiResponse{Success: true, Data: teacher})
}
