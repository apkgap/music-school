package service

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgconn"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

// PayrollService implements staff payroll: positions, employee profiles,
// monthly runs, statutory payslip computation and the run lifecycle.
type PayrollService struct {
	repo      *repository.PayrollRepository
	auditRepo *repository.AuditRepository
}

// NewPayrollService constructs a PayrollService.
func NewPayrollService(repo *repository.PayrollRepository, auditRepo *repository.AuditRepository) *PayrollService {
	return &PayrollService{repo: repo, auditRepo: auditRepo}
}

func nonneg(v float64, field string) error {
	if v < 0 {
		return fmt.Errorf("%w: %s must not be negative", ErrInvalidInput, field)
	}
	return nil
}

// --------------------------------------------------------------------------
// Positions
// --------------------------------------------------------------------------

// ListPositions returns job titles for admin views.
func (s *PayrollService) ListPositions(ctx context.Context, includeInactive bool) ([]model.Position, error) {
	return s.repo.ListPositions(ctx, includeInactive)
}

// CreatePosition adds a job title.
func (s *PayrollService) CreatePosition(ctx context.Context, actorID string, req model.PositionRequest) (model.Position, error) {
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		return model.Position{}, fmt.Errorf("%w: name is required", ErrInvalidInput)
	}
	created, err := s.repo.CreatePosition(ctx, req)
	if err != nil {
		return model.Position{}, fmt.Errorf("create position: %w", err)
	}
	s.auditRepo.Record(ctx, actorID, "position.create", "position", &created.ID, map[string]any{"name": created.Name})
	return created, nil
}

// UpdatePosition edits a job title.
func (s *PayrollService) UpdatePosition(ctx context.Context, actorID, id string, req model.PositionRequest) (model.Position, error) {
	if err := validateUUID(id, "position id"); err != nil {
		return model.Position{}, err
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		return model.Position{}, fmt.Errorf("%w: name is required", ErrInvalidInput)
	}
	updated, err := s.repo.UpdatePosition(ctx, id, req)
	if err != nil {
		return model.Position{}, err
	}
	s.auditRepo.Record(ctx, actorID, "position.update", "position", &updated.ID, map[string]any{"name": updated.Name})
	return updated, nil
}

// DeletePosition removes an unused job title.
func (s *PayrollService) DeletePosition(ctx context.Context, actorID, id string) error {
	if err := validateUUID(id, "position id"); err != nil {
		return err
	}
	if err := s.repo.DeletePosition(ctx, id); err != nil {
		return err
	}
	s.auditRepo.Record(ctx, actorID, "position.delete", "position", &id, nil)
	return nil
}

// --------------------------------------------------------------------------
// Employees
// --------------------------------------------------------------------------

// ListEmployees returns all payroll profiles.
func (s *PayrollService) ListEmployees(ctx context.Context) ([]model.EmployeeProfile, error) {
	return s.repo.ListEmployees(ctx)
}

// UpsertEmployee validates and saves a payroll profile.
func (s *PayrollService) UpsertEmployee(ctx context.Context, actorID string, req model.UpsertEmployeeRequest) (model.EmployeeProfile, error) {
	if err := validateUUID(req.UserID, "user_id"); err != nil {
		return model.EmployeeProfile{}, err
	}
	if err := nonneg(req.BaseSalary, "base_salary"); err != nil {
		return model.EmployeeProfile{}, err
	}
	if req.BaseSalary <= 0 {
		return model.EmployeeProfile{}, fmt.Errorf("%w: base_salary must be positive", ErrInvalidInput)
	}
	if req.PositionID != nil && strings.TrimSpace(*req.PositionID) != "" {
		if err := validateUUID(*req.PositionID, "position_id"); err != nil {
			return model.EmployeeProfile{}, err
		}
	}
	switch req.EmploymentType {
	case "full_time", "part_time", "contract":
	default:
		return model.EmployeeProfile{}, fmt.Errorf("%w: employment_type must be full_time, part_time or contract", ErrInvalidInput)
	}
	if req.PVDRate != 0 && (req.PVDRate < 2 || req.PVDRate > 15) {
		return model.EmployeeProfile{}, fmt.Errorf("%w: pvd_rate must be 0 or between 2 and 15", ErrInvalidInput)
	}
	if req.HireDate != nil && strings.TrimSpace(*req.HireDate) != "" {
		if _, err := time.Parse("2006-01-02", strings.TrimSpace(*req.HireDate)); err != nil {
			return model.EmployeeProfile{}, fmt.Errorf("%w: hire_date must be YYYY-MM-DD", ErrInvalidInput)
		}
	}
	role, err := s.repo.GetUserRole(ctx, req.UserID)
	if err != nil {
		return model.EmployeeProfile{}, err
	}
	if role == "student" {
		return model.EmployeeProfile{}, fmt.Errorf("%w: students cannot be payroll employees", ErrInvalidInput)
	}
	saved, err := s.repo.UpsertEmployee(ctx, req)
	if err != nil {
		return model.EmployeeProfile{}, err
	}
	s.auditRepo.Record(ctx, actorID, "employee_profile.upsert", "employee_profile", &saved.ID, map[string]any{
		"user_id":     saved.UserID,
		"base_salary": saved.BaseSalary,
		"position_id": saved.PositionID,
	})
	return saved, nil
}

// DeleteEmployee removes a payroll profile.
func (s *PayrollService) DeleteEmployee(ctx context.Context, actorID, userID string) error {
	if err := validateUUID(userID, "user_id"); err != nil {
		return err
	}
	if err := s.repo.DeleteEmployee(ctx, userID); err != nil {
		return err
	}
	s.auditRepo.Record(ctx, actorID, "employee_profile.delete", "employee_profile", &userID, nil)
	return nil
}

// --------------------------------------------------------------------------
// Runs & payslips
// --------------------------------------------------------------------------

// ListRuns returns payroll runs with totals.
func (s *PayrollService) ListRuns(ctx context.Context) ([]model.PayrollRun, error) {
	return s.repo.ListRuns(ctx)
}

// GetRun returns one run.
func (s *PayrollService) GetRun(ctx context.Context, id string) (model.PayrollRun, error) {
	if err := validateUUID(id, "run id"); err != nil {
		return model.PayrollRun{}, err
	}
	return s.repo.GetRun(ctx, id)
}

// ListPayslips returns the slips belonging to a run.
func (s *PayrollService) ListPayslips(ctx context.Context, runID string) ([]model.Payslip, error) {
	if err := validateUUID(runID, "run id"); err != nil {
		return nil, err
	}
	return s.repo.ListPayslipsByRun(ctx, runID)
}

// CreateRun opens a monthly payroll period.
func (s *PayrollService) CreateRun(ctx context.Context, actorID string, req model.PayrollRunRequest) (model.PayrollRun, error) {
	if req.PeriodYear < 2000 || req.PeriodYear > 2100 {
		return model.PayrollRun{}, fmt.Errorf("%w: period_year out of range", ErrInvalidInput)
	}
	if req.PeriodMonth < 1 || req.PeriodMonth > 12 {
		return model.PayrollRun{}, fmt.Errorf("%w: period_month must be 1-12", ErrInvalidInput)
	}
	payDate := strings.TrimSpace(req.PayDate)
	if payDate == "" {
		// default: last day of the period month
		first := time.Date(req.PeriodYear, time.Month(req.PeriodMonth), 1, 12, 0, 0, 0, time.UTC)
		payDate = first.AddDate(0, 1, -1).Format("2006-01-02")
	}
	if _, err := time.Parse("2006-01-02", payDate); err != nil {
		return model.PayrollRun{}, fmt.Errorf("%w: pay_date must be YYYY-MM-DD", ErrInvalidInput)
	}
	req.PayDate = payDate
	run, err := s.repo.CreateRun(ctx, req, actorID)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return model.PayrollRun{}, fmt.Errorf("%w: a run already exists for %04d-%02d", repository.ErrConflict, req.PeriodYear, req.PeriodMonth)
		}
		return model.PayrollRun{}, err
	}
	s.auditRepo.Record(ctx, actorID, "payroll_run.create", "payroll_run", &run.ID, map[string]any{
		"year": run.PeriodYear, "month": run.PeriodMonth, "pay_date": run.PayDate,
	})
	return run, nil
}

// slipComponents keeps admin-entered variables across regeneration.
type slipComponents struct {
	overtime, shift, commission, bonus, perDiem, other, otherDeduct float64
	note *string
}

// Generate builds or refreshes every payslip of a draft run using the
// statutory engine; already-entered OT/bonus values are preserved.
func (s *PayrollService) Generate(ctx context.Context, actorID, runID string) ([]model.Payslip, error) {
	run, err := s.GetRun(ctx, runID)
	if err != nil {
		return nil, err
	}
	if run.Status != "draft" {
		return nil, fmt.Errorf("%w: only draft runs can be generated", repository.ErrConflict)
	}
	existing, err := s.repo.ListPayslipsByRun(ctx, runID)
	if err != nil {
		return nil, err
	}
	keep := make(map[string]slipComponents, len(existing))
	for _, pl := range existing {
		keep[pl.EmployeeID] = slipComponents{
			overtime: pl.Overtime, shift: pl.ShiftAllowance, commission: pl.Commission,
			bonus: pl.Bonus, perDiem: pl.PerDiem, other: pl.OtherEarnings,
			otherDeduct: pl.OtherDeductions, note: pl.Note,
		}
	}
	employees, err := s.repo.ListPayrollEligible(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]model.Payslip, 0, len(employees))
	for _, emp := range employees {
		ytd, err := s.repo.YTDForEmployee(ctx, emp.UserID, run.PeriodYear, run.PeriodMonth)
		if err != nil {
			return nil, err
		}
		vars := keep[emp.UserID]
		in := PaySlipInput{
			Year: run.PeriodYear, Month: run.PeriodMonth,
			BaseSalary: emp.BaseSalary, Overtime: vars.overtime,
			ShiftAllowance: vars.shift, Commission: vars.commission,
			Bonus: vars.bonus, PerDiem: vars.perDiem, OtherEarnings: vars.other,
			OtherDeductions: vars.otherDeduct,
			Insured:         emp.Insured, PVDRate: emp.PVDRate,
			YTDRegular: ytd.Regular, YTDSpecial: ytd.Special, YTDTax: ytd.Tax,
		}
		amts := computePaySlip(in)
		slip := model.Payslip{
			EmployeeID: emp.UserID, EmployeeName: emp.FullName,
			BaseSalary: emp.BaseSalary, Overtime: vars.overtime, ShiftAllowance: vars.shift,
			Commission: vars.commission, Bonus: vars.bonus, PerDiem: vars.perDiem,
			OtherEarnings: vars.other, TotalEarnings: amts.TotalEarnings,
			SSEmployee: amts.SSEmployee, PVDEmployee: amts.PVDEmployee, TaxAmount: amts.Tax,
			OtherDeductions: vars.otherDeduct, TotalDeductions: amts.TotalDeductions,
			NetPay: amts.NetPay, SSEmployer: amts.SSEmployer, PVDEmployer: amts.PVDEmployer,
			YTDRegular: amts.YTDRegular, YTDTax: amts.YTDTax, PeriodIndex: run.PeriodMonth,
			Note: vars.note,
		}
		saved, err := s.repo.UpsertPayslip(ctx, runID, slip)
		if err != nil {
			return nil, fmt.Errorf("generate slip for %s: %w", emp.FullName, err)
		}
		out = append(out, saved)
	}
	s.auditRepo.Record(ctx, actorID, "payroll_run.generate", "payroll_run", &runID, map[string]any{
		"year": run.PeriodYear, "month": run.PeriodMonth, "slips": len(out),
	})
	return out, nil
}

// UpdatePayslip edits variable earnings/deductions of a draft slip and
// recomputes all statutory amounts through the engine.
func (s *PayrollService) UpdatePayslip(ctx context.Context, actorID, id string, req model.UpdatePayslipRequest) (model.Payslip, error) {
	slip, err := s.repo.GetPayslip(ctx, id)
	if err != nil {
		return model.Payslip{}, err
	}
	run, err := s.repo.GetRun(ctx, slip.RunID)
	if err != nil {
		return model.Payslip{}, err
	}
	if run.Status != "draft" {
		return model.Payslip{}, fmt.Errorf("%w: run is closed for edits", repository.ErrConflict)
	}
	profile, err := s.repo.GetEmployeeByUserID(ctx, slip.EmployeeID)
	if err != nil {
		return model.Payslip{}, fmt.Errorf("employee profile missing: %w", err)
	}
	set := func(target *float64, v *float64, field string) error {
		if v == nil {
			return nil
		}
		if err := nonneg(*v, field); err != nil {
			return err
		}
		*target = *v
		return nil
	}
	if err := set(&slip.Overtime, req.Overtime, "overtime"); err != nil { return model.Payslip{}, err }
	if err := set(&slip.ShiftAllowance, req.ShiftAllowance, "shift_allowance"); err != nil { return model.Payslip{}, err }
	if err := set(&slip.Commission, req.Commission, "commission"); err != nil { return model.Payslip{}, err }
	if err := set(&slip.Bonus, req.Bonus, "bonus"); err != nil { return model.Payslip{}, err }
	if err := set(&slip.PerDiem, req.PerDiem, "per_diem"); err != nil { return model.Payslip{}, err }
	if err := set(&slip.OtherEarnings, req.OtherEarnings, "other_earnings"); err != nil { return model.Payslip{}, err }
	if err := set(&slip.OtherDeductions, req.OtherDeductions, "other_deductions"); err != nil { return model.Payslip{}, err }
	if req.Note != nil {
		n := strings.TrimSpace(*req.Note)
		slip.Note = &n
	}

	ytd, err := s.repo.YTDForEmployee(ctx, slip.EmployeeID, run.PeriodYear, run.PeriodMonth)
	if err != nil {
		return model.Payslip{}, err
	}
	amts := computePaySlip(PaySlipInput{
		Year: run.PeriodYear, Month: run.PeriodMonth,
		BaseSalary: slip.BaseSalary, Overtime: slip.Overtime,
		ShiftAllowance: slip.ShiftAllowance, Commission: slip.Commission,
		Bonus: slip.Bonus, PerDiem: slip.PerDiem, OtherEarnings: slip.OtherEarnings,
		OtherDeductions: slip.OtherDeductions,
		Insured: profile.Insured, PVDRate: profile.PVDRate,
		YTDRegular: ytd.Regular, YTDSpecial: ytd.Special, YTDTax: ytd.Tax,
	})
	slip.TotalEarnings = amts.TotalEarnings
	slip.SSEmployee = amts.SSEmployee
	slip.SSEmployer = amts.SSEmployer
	slip.PVDEmployee = amts.PVDEmployee
	slip.PVDEmployer = amts.PVDEmployer
	slip.TaxAmount = amts.Tax
	slip.TotalDeductions = amts.TotalDeductions
	slip.NetPay = amts.NetPay
	slip.YTDRegular = amts.YTDRegular
	slip.YTDTax = amts.YTDTax

	saved, err := s.repo.UpsertPayslip(ctx, slip.RunID, slip)
	if err != nil {
		return model.Payslip{}, err
	}
	s.auditRepo.Record(ctx, actorID, "payslip.update", "payslip", &saved.ID, map[string]any{
		"employee_id": saved.EmployeeID, "net_pay": saved.NetPay, "tax": saved.TaxAmount,
	})
	return saved, nil
}

// RunAction advances the run lifecycle: approve, mark_paid, void or reopen.
func (s *PayrollService) RunAction(ctx context.Context, actorID, runID string, req model.UpdateRunRequest) (model.PayrollRun, error) {
	run, err := s.GetRun(ctx, runID)
	if err != nil {
		return model.PayrollRun{}, err
	}
	type transition struct{ from, to string }
	var tr transition
	switch strings.TrimSpace(strings.ToLower(req.Action)) {
	case "approve":
		tr = transition{"draft", "approved"}
		if run.EmployeeCount == 0 {
			return model.PayrollRun{}, fmt.Errorf("%w: generate payslips before approving", repository.ErrConflict)
		}
	case "mark_paid":
		tr = transition{"approved", "paid"}
	case "void":
		if run.Status == "paid" {
			return model.PayrollRun{}, fmt.Errorf("%w: paid runs cannot be voided; issue a correcting run", repository.ErrConflict)
		}
		tr = transition{run.Status, "voided"}
	case "reopen":
		tr = transition{"approved", "draft"}
	default:
		return model.PayrollRun{}, fmt.Errorf("%w: unknown action", ErrInvalidInput)
	}
	updated, err := s.repo.UpdateRunStatus(ctx, runID, tr.from, tr.to, req.Note)
	if err != nil {
		return model.PayrollRun{}, err
	}
	s.auditRepo.Record(ctx, actorID, "payroll_run."+strings.ToLower(req.Action), "payroll_run", &runID, map[string]any{
		"status": updated.Status,
	})
	return updated, nil
}

// MyPayslips returns the caller's own recent slips.
func (s *PayrollService) MyPayslips(ctx context.Context, userID string) ([]model.Payslip, error) {
	return s.repo.ListEmployeeSlips(ctx, userID, 24)
}
