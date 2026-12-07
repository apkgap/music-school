package handler

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"

	"github.com/go-chi/chi/v5"

	"music-school-backend/internal/model"
	"music-school-backend/internal/service"
)

const maxBulkCheckInBodyBytes = 1 << 20 // 1 MB

// ScheduleHandler exposes HTTP endpoints for schedules and bulk attendance check-in.
type ScheduleHandler struct {
	scheduleSvc *service.ScheduleService
}

// NewScheduleHandler constructs a ScheduleHandler.
func NewScheduleHandler(scheduleSvc *service.ScheduleService) *ScheduleHandler {
	return &ScheduleHandler{scheduleSvc: scheduleSvc}
}

// List handles GET /api/schedules.
func (h *ScheduleHandler) List(w http.ResponseWriter, r *http.Request) {
	schedules, err := h.scheduleSvc.ListSchedules(r.Context())
	if err != nil {
		log.Printf("list schedules error: %v", err)
		writeJSON(w, http.StatusInternalServerError, apiResponse{
			Success: false,
			Error:   "failed to retrieve schedules",
		})
		return
	}

	writeJSON(w, http.StatusOK, apiResponse{
		Success: true,
		Data:    schedules,
	})
}

// BulkCheckIn handles POST /api/schedules/{id}/attendance/bulk.
func (h *ScheduleHandler) BulkCheckIn(w http.ResponseWriter, r *http.Request) {
	scheduleID := chi.URLParam(r, "id")

	r.Body = http.MaxBytesReader(w, r.Body, maxBulkCheckInBodyBytes)
	var req model.BulkAttendanceRequest
	dec := json.NewDecoder(r.Body)
	if err := dec.Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{
			Success: false,
			Error:   "invalid JSON request body",
		})
		return
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		writeJSON(w, http.StatusBadRequest, apiResponse{
			Success: false,
			Error:   "request body must contain a single JSON object",
		})
		return
	}

	result, err := h.scheduleSvc.BulkCheckIn(r.Context(), scheduleID, req)
	if err != nil {
		switch {
		case errors.Is(err, service.ErrInvalidInput):
			writeJSON(w, http.StatusBadRequest, apiResponse{
				Success: false,
				Error:   err.Error(),
			})
		case errors.Is(err, service.ErrScheduleNotFound),
			errors.Is(err, service.ErrEnrollmentNotFound),
			errors.Is(err, service.ErrPackageNotFound):
			writeJSON(w, http.StatusNotFound, apiResponse{
				Success: false,
				Error:   err.Error(),
			})
		case errors.Is(err, service.ErrScheduleCancelled),
			errors.Is(err, service.ErrInsufficientSessions),
			errors.Is(err, service.ErrPackageInactive),
			errors.Is(err, service.ErrPackageRestoreLimit):
			writeJSON(w, http.StatusConflict, apiResponse{
				Success: false,
				Error:   err.Error(),
			})
		default:
			log.Printf("bulk check-in error (schedule_id=%s): %v", scheduleID, err)
			writeJSON(w, http.StatusInternalServerError, apiResponse{
				Success: false,
				Error:   "failed to process bulk attendance",
			})
		}
		return
	}

	writeJSON(w, http.StatusOK, apiResponse{
		Success: true,
		Data:    result,
	})
}
