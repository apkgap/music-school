package handler

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"music-school-backend/internal/model"
)

func (h *SchoolHandler) GetPackagePlan(w http.ResponseWriter, r *http.Request) {
	plan, err := h.svc.GetPackagePlan(r.Context(), chi.URLParam(r, "studentId"), chi.URLParam(r, "packageId"))
	if err != nil {
		handleServiceError(w, "get package plan", err)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: plan})
}

func (h *SchoolHandler) UpdatePackagePlan(w http.ResponseWriter, r *http.Request) {
	var req model.UpdatePackagePlanRequest
	r.Body = http.MaxBytesReader(w, r.Body, 16*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid package plan data"})
		return
	}
	if err := h.svc.UpdatePackagePlan(r.Context(), chi.URLParam(r, "studentId"), chi.URLParam(r, "packageId"), req); err != nil {
		handleServiceError(w, "update package plan", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true})
}
