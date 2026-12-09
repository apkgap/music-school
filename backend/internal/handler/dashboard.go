package handler

import (
	"net/http"

	"music-school-backend/internal/service"
)

// DashboardHandler exposes analytics dashboard endpoints.
type DashboardHandler struct {
	svc *service.DashboardService
}

// NewDashboardHandler constructs a DashboardHandler.
func NewDashboardHandler(svc *service.DashboardService) *DashboardHandler {
	return &DashboardHandler{svc: svc}
}

// EnrollmentHeatmap handles GET /api/analytics/enrollment-heatmap.
func (h *DashboardHandler) EnrollmentHeatmap(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	data, err := h.svc.EnrollmentHeatmap(r.Context(), q.Get("year"), q.Get("instrument"))
	if err != nil {
		handleServiceError(w, "enrollment heatmap", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: data})
}

// ScheduleHeatmap handles GET /api/analytics/schedule-heatmap.
func (h *DashboardHandler) ScheduleHeatmap(w http.ResponseWriter, r *http.Request) {
	data, err := h.svc.ScheduleHeatmap(r.Context(), r.URL.Query().Get("year"))
	if err != nil {
		handleServiceError(w, "schedule heatmap", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: data})
}
