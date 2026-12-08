package handler

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"

	"music-school-backend/internal/model"
	"music-school-backend/internal/service"
)

// HolidayHandler exposes REST endpoints for school holidays.
type HolidayHandler struct {
	svc *service.HolidayService
}

// NewHolidayHandler constructs a HolidayHandler.
func NewHolidayHandler(svc *service.HolidayService) *HolidayHandler {
	return &HolidayHandler{svc: svc}
}

// List handles GET /api/holidays for any authenticated user.
func (h *HolidayHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	items, err := h.svc.List(r.Context(), q.Get("from"), q.Get("to"))
	if err != nil {
		handleServiceError(w, "list holidays", err)
		return
	}
	if items == nil {
		items = []model.Holiday{}
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

// Create handles POST /api/holidays (admin); duplicate dates return 409.
func (h *HolidayHandler) Create(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertHolidayRequest
	r.Body = http.MaxBytesReader(w, r.Body, 16*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.Create(r.Context(), actorID(r), req)
	if err != nil {
		handleServiceError(w, "create holiday", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

// Update handles PUT /api/holidays/{id} (admin); duplicate dates return 409.
func (h *HolidayHandler) Update(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertHolidayRequest
	r.Body = http.MaxBytesReader(w, r.Body, 16*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.Update(r.Context(), actorID(r), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update holiday", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

// Delete handles DELETE /api/holidays/{id} (admin).
func (h *HolidayHandler) Delete(w http.ResponseWriter, r *http.Request) {
	if err := h.svc.Delete(r.Context(), actorID(r), chi.URLParam(r, "id")); err != nil {
		handleServiceError(w, "delete holiday", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true})
}
