package handler

import (
	"net/http"

	"music-school-backend/internal/service"
)

// ReportHandler exposes management reporting endpoints for admins and teachers.
type ReportHandler struct {
	svc *service.ReportService
}

// NewReportHandler constructs a ReportHandler.
func NewReportHandler(svc *service.ReportService) *ReportHandler {
	return &ReportHandler{svc: svc}
}

// Summary handles GET /api/reports/summary?from=&to=.
func (h *ReportHandler) Summary(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	result, err := h.svc.Summary(r.Context(), q.Get("from"), q.Get("to"))
	if err != nil {
		handleServiceError(w, "report summary", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: result})
}

// Revenue handles GET /api/reports/revenue?from=&to=.
func (h *ReportHandler) Revenue(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	result, err := h.svc.Revenue(r.Context(), q.Get("from"), q.Get("to"))
	if err != nil {
		handleServiceError(w, "report revenue", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: result})
}

// Attendance handles GET /api/reports/attendance?from=&to=.
func (h *ReportHandler) Attendance(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	result, err := h.svc.Attendance(r.Context(), q.Get("from"), q.Get("to"))
	if err != nil {
		handleServiceError(w, "report attendance", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: result})
}
