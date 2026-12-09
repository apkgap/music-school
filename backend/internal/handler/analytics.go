package handler

import (
	"net/http"

	"music-school-backend/internal/service"
)

// AnalyticsHandler exposes chart-ready aggregates for the dashboards.
type AnalyticsHandler struct {
	svc *service.AnalyticsService
}

// NewAnalyticsHandler constructs an AnalyticsHandler.
func NewAnalyticsHandler(svc *service.AnalyticsService) *AnalyticsHandler {
	return &AnalyticsHandler{svc: svc}
}

// Students handles GET /api/analytics/students.
func (h *AnalyticsHandler) Students(w http.ResponseWriter, r *http.Request) {
	data, err := h.svc.Students(r.Context())
	if err != nil {
		handleServiceError(w, "student analytics", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: data})
}

// Finance handles GET /api/analytics/finance?from=YYYY-MM&to=YYYY-MM.
func (h *AnalyticsHandler) Finance(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	data, err := h.svc.Finance(r.Context(), q.Get("from"), q.Get("to"))
	if err != nil {
		handleServiceError(w, "finance analytics", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: data})
}

// Staff handles GET /api/analytics/staff for admins.
func (h *AnalyticsHandler) Staff(w http.ResponseWriter, r *http.Request) {
	data, err := h.svc.Staff(r.Context())
	if err != nil {
		handleServiceError(w, "staff analytics", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: data})
}
