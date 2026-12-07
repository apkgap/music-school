package handler

import (
	"net/http"

	"music-school-backend/internal/service"
)

// HealthHandler exposes HTTP endpoints for service & DB health checks.
type HealthHandler struct {
	healthSvc *service.HealthService
}

// NewHealthHandler constructs a HealthHandler.
func NewHealthHandler(healthSvc *service.HealthService) *HealthHandler {
	return &HealthHandler{healthSvc: healthSvc}
}

// Check handles GET /health.
func (h *HealthHandler) Check(w http.ResponseWriter, r *http.Request) {
	if err := h.healthSvc.CheckDatabase(r.Context()); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, apiResponse{
			Success: false,
			Error:   "database unavailable",
		})
		return
	}

	writeJSON(w, http.StatusOK, apiResponse{
		Success: true,
		Data: map[string]string{
			"status":   "ok",
			"database": "connected",
		},
	})
}
