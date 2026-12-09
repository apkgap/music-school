package handler

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"

	"music-school-backend/internal/auth"
	"music-school-backend/internal/model"
	"music-school-backend/internal/service"
)

// PayrollHandler exposes REST endpoints for staff payroll management.
type PayrollHandler struct {
	svc *service.PayrollService
}

// NewPayrollHandler constructs a PayrollHandler.
func NewPayrollHandler(svc *service.PayrollService) *PayrollHandler {
	return &PayrollHandler{svc: svc}
}

// ListPositions handles GET /api/positions.
func (h *PayrollHandler) ListPositions(w http.ResponseWriter, r *http.Request) {
	includeInactive := r.URL.Query().Get("include_inactive") == "true"
	items, err := h.svc.ListPositions(r.Context(), includeInactive)
	if err != nil {
		handleServiceError(w, "list positions", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

// CreatePosition handles POST /api/positions for admins.
func (h *PayrollHandler) CreatePosition(w http.ResponseWriter, r *http.Request) {
	var req model.PositionRequest
	if err := decodePayrollJSON(w, r, &req); err != nil {
		return
	}
	created, err := h.svc.CreatePosition(r.Context(), actorID(r), req)
	if err != nil {
		handleServiceError(w, "create position", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}

// UpdatePosition handles PUT /api/positions/{id} for admins.
func (h *PayrollHandler) UpdatePosition(w http.ResponseWriter, r *http.Request) {
	var req model.PositionRequest
	if err := decodePayrollJSON(w, r, &req); err != nil {
		return
	}
	updated, err := h.svc.UpdatePosition(r.Context(), actorID(r), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update position", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: updated})
}

// DeletePosition handles DELETE /api/positions/{id} for admins.
func (h *PayrollHandler) DeletePosition(w http.ResponseWriter, r *http.Request) {
	if err := h.svc.DeletePosition(r.Context(), actorID(r), chi.URLParam(r, "id")); err != nil {
		handleServiceError(w, "delete position", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: map[string]bool{"deleted": true}})
}

// ListEmployees handles GET /api/employees for admins.
func (h *PayrollHandler) ListEmployees(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.ListEmployees(r.Context())
	if err != nil {
		handleServiceError(w, "list employees", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

// UpsertEmployee handles POST /api/employees for admins.
func (h *PayrollHandler) UpsertEmployee(w http.ResponseWriter, r *http.Request) {
	var req model.UpsertEmployeeRequest
	if err := decodePayrollJSON(w, r, &req); err != nil {
		return
	}
	saved, err := h.svc.UpsertEmployee(r.Context(), actorID(r), req)
	if err != nil {
		handleServiceError(w, "upsert employee", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: saved})
}

// DeleteEmployee handles DELETE /api/employees/{userId} for admins.
func (h *PayrollHandler) DeleteEmployee(w http.ResponseWriter, r *http.Request) {
	if err := h.svc.DeleteEmployee(r.Context(), actorID(r), chi.URLParam(r, "userId")); err != nil {
		handleServiceError(w, "delete employee", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: map[string]bool{"deleted": true}})
}

// ListRuns handles GET /api/payroll/runs for admins.
func (h *PayrollHandler) ListRuns(w http.ResponseWriter, r *http.Request) {
	runs, err := h.svc.ListRuns(r.Context())
	if err != nil {
		handleServiceError(w, "list payroll runs", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: runs})
}

// CreateRun handles POST /api/payroll/runs for admins.
func (h *PayrollHandler) CreateRun(w http.ResponseWriter, r *http.Request) {
	var req model.PayrollRunRequest
	if err := decodePayrollJSON(w, r, &req); err != nil {
		return
	}
	run, err := h.svc.CreateRun(r.Context(), actorID(r), req)
	if err != nil {
		handleServiceError(w, "create payroll run", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: run})
}

// GetRun handles GET /api/payroll/runs/{id} including payslips.
func (h *PayrollHandler) GetRun(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	run, err := h.svc.GetRun(r.Context(), id)
	if err != nil {
		handleServiceError(w, "get payroll run", err)
		return
	}
	slips, err := h.svc.ListPayslips(r.Context(), id)
	if err != nil {
		handleServiceError(w, "get payroll slips", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: map[string]any{
		"run":      run,
		"payslips": slips,
	}})
}

// Generate handles POST /api/payroll/runs/{id}/generate for admins.
func (h *PayrollHandler) Generate(w http.ResponseWriter, r *http.Request) {
	slips, err := h.svc.Generate(r.Context(), actorID(r), chi.URLParam(r, "id"))
	if err != nil {
		handleServiceError(w, "generate payroll", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: slips})
}

// RunAction handles POST /api/payroll/runs/{id}/action (approve/paid/void/reopen).
func (h *PayrollHandler) RunAction(w http.ResponseWriter, r *http.Request) {
	var req model.UpdateRunRequest
	if err := decodePayrollJSON(w, r, &req); err != nil {
		return
	}
	run, err := h.svc.RunAction(r.Context(), actorID(r), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "payroll run action", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: run})
}

// UpdatePayslip handles PATCH /api/payroll/payslips/{id} for admins.
func (h *PayrollHandler) UpdatePayslip(w http.ResponseWriter, r *http.Request) {
	var req model.UpdatePayslipRequest
	if err := decodePayrollJSON(w, r, &req); err != nil {
		return
	}
	saved, err := h.svc.UpdatePayslip(r.Context(), actorID(r), chi.URLParam(r, "id"), req)
	if err != nil {
		handleServiceError(w, "update payslip", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: saved})
}

// MyPayslips handles GET /api/payroll/my-payslips for any signed-in employee.
func (h *PayrollHandler) MyPayslips(w http.ResponseWriter, r *http.Request) {
	slips, err := h.svc.MyPayslips(r.Context(), actorID(r))
	if err != nil {
		handleServiceError(w, "my payslips", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: slips})
}

// SalaryHistory handles GET /api/employees/{userId}/salary-history for admins.
func (h *PayrollHandler) SalaryHistory(w http.ResponseWriter, r *http.Request) {
	items, err := h.svc.SalaryHistory(r.Context(), chi.URLParam(r, "userId"))
	if err != nil {
		handleServiceError(w, "salary history", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: items})
}

// ReportSocial handles GET /api/payroll/reports/social-security?year=&month=
// (monthly สปส.1-10 filing) for admins.
func (h *PayrollHandler) ReportSocial(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	report, err := h.svc.ReportSocial(r.Context(), q.Get("year"), q.Get("month"))
	if err != nil {
		handleServiceError(w, "social security report", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: report})
}

// ReportWithholding handles GET /api/payroll/reports/withholding
// ?year=&month=&scope=pnd1|pnd1k (ภ.ง.ด.1 / ภ.ง.ด.1ก filings) for admins.
func (h *PayrollHandler) ReportWithholding(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	rows, err := h.svc.ReportWithholding(r.Context(), q.Get("year"), q.Get("month"), q.Get("scope"))
	if err != nil {
		handleServiceError(w, "withholding report", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: rows})
}

// ReportAnnual handles GET /api/payroll/reports/annual-income?year=
// (50 ทวิ per-employee aggregates) for admins.
func (h *PayrollHandler) ReportAnnual(w http.ResponseWriter, r *http.Request) {
	rows, err := h.svc.ReportAnnual(r.Context(), r.URL.Query().Get("year"))
	if err != nil {
		handleServiceError(w, "annual income report", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: rows})
}

// MyAnnual handles GET /api/payroll/my-annual-income?year= — the caller's
// own 50 ทวิ aggregate, available to any signed-in user.
func (h *PayrollHandler) MyAnnual(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.ClaimsFromContext(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, apiResponse{Success: false, Error: "authentication required"})
		return
	}
	rows, err := h.svc.MyAnnualIncome(r.Context(), claims.UserID, r.URL.Query().Get("year"))
	if err != nil {
		handleServiceError(w, "my annual income", err)
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: rows})
}

func decodePayrollJSON(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 32*1024)
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return err
	}
	return nil
}
