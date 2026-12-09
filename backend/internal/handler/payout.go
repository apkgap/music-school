package handler

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"

	"music-school-backend/internal/auth"
	"music-school-backend/internal/model"
	"music-school-backend/internal/service"
)

// PayoutHandler exposes REST endpoints for teacher compensation.
type PayoutHandler struct {
	svc *service.PayoutService
}

// NewPayoutHandler constructs a PayoutHandler.
func NewPayoutHandler(svc *service.PayoutService) *PayoutHandler {
	return &PayoutHandler{svc: svc}
}

// List handles GET /api/teacher-payouts; teachers are scoped to their own rows.
func (h *PayoutHandler) List(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.ClaimsFromContext(r.Context())
	q := r.URL.Query()
	result, err := h.svc.List(r.Context(), claims.UserID, claims.Role,
		q.Get("teacher_id"), q.Get("status"), q.Get("from"), q.Get("to"),
		q.Get("page"), q.Get("limit"))
	if err != nil {
		handleServiceError(w, "list payouts", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: result})
}

// Generate handles POST /api/teacher-payouts/generate for admins.
func (h *PayoutHandler) Generate(w http.ResponseWriter, r *http.Request) {
	var req model.GeneratePayoutsRequest
	r.Body = http.MaxBytesReader(w, r.Body, 8*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.Generate(r.Context(), actorID(r), req)
	if err != nil {
		handleServiceError(w, "generate payouts", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: created})
}

// Update handles PATCH /api/teacher-payouts/{id} for admins.
func (h *PayoutHandler) Update(w http.ResponseWriter, r *http.Request) {
	var req model.UpdatePayoutRequest
	r.Body = http.MaxBytesReader(w, r.Body, 8*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	updated, err := h.svc.Update(r.Context(), actorID(r), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update payout", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

// Void handles DELETE /api/teacher-payouts/{id}: a soft void for admins.
func (h *PayoutHandler) Void(w http.ResponseWriter, r *http.Request) {
	voided, err := h.svc.Void(r.Context(), actorID(r), chi.URLParam(r, "id"))
	if err != nil {
		handleServiceError(w, "void payout", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: voided})
}

// Withholding handles GET /api/teacher-payouts/wht?year=&month= (ภ.ง.ด.3).
func (h *PayoutHandler) Withholding(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	rows, err := h.svc.Withholding(r.Context(), q.Get("year"), q.Get("month"))
	if err != nil {
		handleServiceError(w, "payout withholding", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: rows})
}
