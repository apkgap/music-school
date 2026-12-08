package handler

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"

	"music-school-backend/internal/model"
	"music-school-backend/internal/service"
)

// PaymentHandler exposes REST endpoints for billing payments.
type PaymentHandler struct {
	svc *service.PaymentService
}

// NewPaymentHandler constructs a PaymentHandler.
func NewPaymentHandler(svc *service.PaymentService) *PaymentHandler {
	return &PaymentHandler{svc: svc}
}

// List handles GET /api/payments with student/package/date/q filters and paging.
func (h *PaymentHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	result, err := h.svc.List(r.Context(), q.Get("student_id"), q.Get("package_id"), q.Get("from"), q.Get("to"), q.Get("q"), q.Get("page"), q.Get("limit"))
	if err != nil {
		handleServiceError(w, "list payments", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: result})
}

// Create handles POST /api/payments for admins and teachers.
func (h *PaymentHandler) Create(w http.ResponseWriter, r *http.Request) {
	var req model.CreatePaymentRequest
	r.Body = http.MaxBytesReader(w, r.Body, 16*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.Create(r.Context(), actorID(r), req)
	if err != nil {
		handleServiceError(w, "create payment", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

// Void handles DELETE /api/payments/{id}: a soft void for admins.
func (h *PaymentHandler) Void(w http.ResponseWriter, r *http.Request) {
	voided, err := h.svc.Void(r.Context(), actorID(r), chi.URLParam(r, "id"))
	if err != nil {
		handleServiceError(w, "void payment", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: voided})
}
