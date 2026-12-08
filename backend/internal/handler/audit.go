package handler

import (
	"net/http"

	"music-school-backend/internal/service"
)

// AuditLogHandler exposes the read-only audit trail for administrators.
type AuditLogHandler struct {
	svc *service.AuditService
}

// NewAuditLogHandler constructs an AuditLogHandler.
func NewAuditLogHandler(svc *service.AuditService) *AuditLogHandler {
	return &AuditLogHandler{svc: svc}
}

// List handles GET /api/audit-logs with entity/actor/date filters and paging.
func (h *AuditLogHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	result, err := h.svc.List(r.Context(), q.Get("entity"), q.Get("actor"), q.Get("from"), q.Get("to"), q.Get("page"), q.Get("limit"))
	if err != nil {
		handleServiceError(w, "list audit logs", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: result})
}
