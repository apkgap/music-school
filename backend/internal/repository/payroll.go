package repository

import (
	"context"
	"errors"
	"fmt"
	"math"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"music-school-backend/internal/model"
)

// ErrEmployeeProfileNotFound signals no payroll profile exists for a user.
var ErrEmployeeProfileNotFound = errors.New("employee profile not found")

// ErrPayrollRunNotFound signals no payroll run exists for an id.
var ErrPayrollRunNotFound = errors.New("payroll run not found")

// ErrPayslipNotFound signals no payslip exists for an id.
var ErrPayslipNotFound = errors.New("payslip not found")

// ErrPositionNotFound signals no position exists for an id.
var ErrPositionNotFound = errors.New("position not found")

// ErrPositionInUse signals a position is referenced by employee profiles.
var ErrPositionInUse = errors.New("position in use")

// PayrollRepository handles persistence for positions, employee profiles,
// payroll runs and payslips.
type PayrollRepository struct {
	pool *pgxpool.Pool
}

func roundMoney(v float64) float64 {
	return math.Round(v*100) / 100
}

// NewPayrollRepository constructs a PayrollRepository.
func NewPayrollRepository(pool *pgxpool.Pool) *PayrollRepository {
	return &PayrollRepository{pool: pool}
}

// --------------------------------------------------------------------------
// Positions
// --------------------------------------------------------------------------

const positionCols = `id::text, name, description, is_active, created_at, updated_at`

func scanPosition(scan func(dest ...any) error) (model.Position, error) {
	var p model.Position
	err := scan(&p.ID, &p.Name, &p.Description, &p.IsActive, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return model.Position{}, fmt.Errorf("scan position: %w", err)
	}
	return p, nil
}

// ListPositions returns positions, active-only unless includeInactive.
func (r *PayrollRepository) ListPositions(ctx context.Context, includeInactive bool) ([]model.Position, error) {
	q := `SELECT ` + positionCols + ` FROM positions`
	if !includeInactive {
		q += ` WHERE is_active`
	}
	q += ` ORDER BY name`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("list positions: %w", err)
	}
	defer rows.Close()
	out := make([]model.Position, 0)
	for rows.Next() {
		p, err := scanPosition(rows.Scan)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// CreatePosition inserts a new job title.
func (r *PayrollRepository) CreatePosition(ctx context.Context, req model.PositionRequest) (model.Position, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO positions (name, description, is_active)
		VALUES ($1, NULLIF($2, ''), COALESCE($3, TRUE))
		RETURNING `+positionCols,
		req.Name, derefString(req.Description), req.IsActive)
	return scanPosition(row.Scan)
}

// UpdatePosition changes a job title.
func (r *PayrollRepository) UpdatePosition(ctx context.Context, id string, req model.PositionRequest) (model.Position, error) {
	row := r.pool.QueryRow(ctx, `
		UPDATE positions
		SET name = $2,
		    description = CASE WHEN $3::text = '' THEN NULL ELSE $3::text END,
		    is_active = COALESCE($4, is_active),
		    updated_at = NOW()
		WHERE id = $1::uuid
		RETURNING `+positionCols,
		id, req.Name, derefString(req.Description), req.IsActive)
	p, err := scanPosition(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Position{}, ErrPositionNotFound
	}
	return p, err
}

// DeletePosition removes a job title when unreferenced.
func (r *PayrollRepository) DeletePosition(ctx context.Context, id string) error {
	var used int
	if err := r.pool.QueryRow(ctx, `SELECT COUNT(*) FROM employee_profiles WHERE position_id = $1::uuid`, id).Scan(&used); err != nil {
		return fmt.Errorf("check position usage: %w", err)
	}
	if used > 0 {
		return fmt.Errorf("%w: %d employees use this position", ErrPositionInUse, used)
	}
	tag, err := r.pool.Exec(ctx, `DELETE FROM positions WHERE id = $1::uuid`, id)
	if err != nil {
		return fmt.Errorf("delete position: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrPositionNotFound
	}
	return nil
}

// --------------------------------------------------------------------------
// Employee profiles
// --------------------------------------------------------------------------

// GetUserRole returns the account role of a user id.
func (r *PayrollRepository) GetUserRole(ctx context.Context, userID string) (string, error) {
	var role string
	err := r.pool.QueryRow(ctx, `SELECT role FROM users WHERE id = $1::uuid`, userID).Scan(&role)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", fmt.Errorf("%w: user not found", ErrEmployeeProfileNotFound)
	}
	return role, err
}

const employeeSelect = `
	SELECT
		ep.id::text, ep.user_id::text, u.full_name, u.email, u.phone,
		ep.position_id::text, p.name,
		to_char(ep.hire_date, 'YYYY-MM-DD'),
		ep.base_salary::float8, ep.employment_type, ep.pvd_rate::float8, ep.insured,
		ep.bank_name, ep.bank_account, ep.notes, u.is_active,
		ep.dep_spouse, ep.dep_children, ep.dep_parents,
		ep.allow_housing::float8, ep.allow_insurance::float8,
		ep.allow_education::float8, ep.allow_other::float8,
		ep.national_id, to_char(ep.birth_date, 'YYYY-MM-DD'), ep.gender,
		ep.address, ep.subdistrict, ep.district, ep.province, ep.postal_code,
		ep.emergency_name, ep.emergency_phone, ep.emergency_relationship,
		ep.created_at, ep.updated_at
	FROM employee_profiles ep
	JOIN users u ON u.id = ep.user_id
	LEFT JOIN positions p ON p.id = ep.position_id
`

func scanEmployee(scan func(dest ...any) error) (model.EmployeeProfile, error) {
	var e model.EmployeeProfile
	err := scan(
		&e.ID, &e.UserID, &e.FullName, &e.Email, &e.Phone,
		&e.PositionID, &e.PositionName,
		&e.HireDate, &e.BaseSalary, &e.EmploymentType, &e.PVDRate, &e.Insured,
		&e.BankName, &e.BankAccount, &e.Notes, &e.UserActive,
		&e.DepSpouse, &e.DepChildren, &e.DepParents,
		&e.AllowHousing, &e.AllowInsurance, &e.AllowEducation, &e.AllowOther,
		&e.NationalID, &e.BirthDate, &e.Gender,
		&e.Address, &e.Subdistrict, &e.District, &e.Province, &e.PostalCode,
		&e.EmergencyName, &e.EmergencyPhone, &e.EmergencyRelationship,
		&e.CreatedAt, &e.UpdatedAt,
	)
	if err != nil {
		return model.EmployeeProfile{}, fmt.Errorf("scan employee: %w", err)
	}
	return e, nil
}

func (r *PayrollRepository) queryEmployees(ctx context.Context, sql string, args ...any) ([]model.EmployeeProfile, error) {
	rows, err := r.pool.Query(ctx, sql, args...)
	if err != nil {
		return nil, fmt.Errorf("query employees: %w", err)
	}
	defer rows.Close()
	out := make([]model.EmployeeProfile, 0)
	for rows.Next() {
		e, err := scanEmployee(rows.Scan)
		if err != nil {
			return nil, err
		}
		out = append(out, e)
	}
	return out, rows.Err()
}

// ListEmployees returns all employee profiles ordered by name.
func (r *PayrollRepository) ListEmployees(ctx context.Context) ([]model.EmployeeProfile, error) {
	return r.queryEmployees(ctx, employeeSelect+` ORDER BY u.full_name`)
}

// ListPayrollEligible returns active employees for run generation.
func (r *PayrollRepository) ListPayrollEligible(ctx context.Context) ([]model.EmployeeProfile, error) {
	return r.queryEmployees(ctx, employeeSelect+` WHERE u.is_active ORDER BY u.full_name`)
}

// UpsertEmployee inserts or replaces the payroll profile of a user.
func (r *PayrollRepository) UpsertEmployee(ctx context.Context, req model.UpsertEmployeeRequest) (model.EmployeeProfile, error) {
	tag, err := r.pool.Exec(ctx, `
		INSERT INTO employee_profiles (
			user_id, position_id, hire_date, base_salary, employment_type,
			pvd_rate, insured, bank_name, bank_account, notes,
			dep_spouse, dep_children, dep_parents,
			allow_housing, allow_insurance, allow_education, allow_other,
			national_id, birth_date, gender, address, subdistrict, district,
			province, postal_code, emergency_name, emergency_phone, emergency_relationship
		) VALUES (
			$1::uuid, NULLIF($2, '')::uuid,
			COALESCE(NULLIF($3, '')::date, CURRENT_DATE), $4, $5, $6, $7,
			NULLIF($8, ''), NULLIF($9, ''), NULLIF($10, ''),
			COALESCE($11::smallint, 0), COALESCE($12::smallint, 0), COALESCE($13::smallint, 0),
			COALESCE($14::numeric, 0), COALESCE($15::numeric, 0),
			COALESCE($16::numeric, 0), COALESCE($17::numeric, 0),
			NULLIF($18, ''), NULLIF($19, '')::date, NULLIF($20, ''),
			NULLIF($21, ''), NULLIF($22, ''), NULLIF($23, ''),
			NULLIF($24, ''), NULLIF($25, ''), NULLIF($26, ''),
			NULLIF($27, ''), NULLIF($28, '')
		)
		ON CONFLICT (user_id) DO UPDATE SET
			position_id = EXCLUDED.position_id,
			hire_date = COALESCE(NULLIF($3, '')::date, employee_profiles.hire_date),
			base_salary = EXCLUDED.base_salary,
			employment_type = EXCLUDED.employment_type,
			pvd_rate = EXCLUDED.pvd_rate,
			insured = EXCLUDED.insured,
			bank_name = EXCLUDED.bank_name,
			bank_account = EXCLUDED.bank_account,
			notes = EXCLUDED.notes,
			dep_spouse = COALESCE($11::smallint, employee_profiles.dep_spouse),
			dep_children = COALESCE($12::smallint, employee_profiles.dep_children),
			dep_parents = COALESCE($13::smallint, employee_profiles.dep_parents),
			allow_housing = COALESCE($14::numeric, employee_profiles.allow_housing),
			allow_insurance = COALESCE($15::numeric, employee_profiles.allow_insurance),
			allow_education = COALESCE($16::numeric, employee_profiles.allow_education),
			allow_other = COALESCE($17::numeric, employee_profiles.allow_other),
			national_id = COALESCE(NULLIF($18, ''), employee_profiles.national_id),
			birth_date = COALESCE(NULLIF($19, '')::date, employee_profiles.birth_date),
			gender = COALESCE(NULLIF($20, ''), employee_profiles.gender),
			address = COALESCE(NULLIF($21, ''), employee_profiles.address),
			subdistrict = COALESCE(NULLIF($22, ''), employee_profiles.subdistrict),
			district = COALESCE(NULLIF($23, ''), employee_profiles.district),
			province = COALESCE(NULLIF($24, ''), employee_profiles.province),
			postal_code = COALESCE(NULLIF($25, ''), employee_profiles.postal_code),
			emergency_name = COALESCE(NULLIF($26, ''), employee_profiles.emergency_name),
			emergency_phone = COALESCE(NULLIF($27, ''), employee_profiles.emergency_phone),
			emergency_relationship = COALESCE(NULLIF($28, ''), employee_profiles.emergency_relationship),
			updated_at = NOW()
	`, req.UserID, derefString(req.PositionID), derefString(req.HireDate), req.BaseSalary,
		req.EmploymentType, req.PVDRate, req.Insured,
		derefString(req.BankName), derefString(req.BankAccount), derefString(req.Notes),
		req.DepSpouse, req.DepChildren, req.DepParents,
		req.AllowHousing, req.AllowInsurance, req.AllowEducation, req.AllowOther,
		derefString(req.NationalID), derefString(req.BirthDate), derefString(req.Gender),
		derefString(req.Address), derefString(req.Subdistrict), derefString(req.District),
		derefString(req.Province), derefString(req.PostalCode), derefString(req.EmergencyName),
		derefString(req.EmergencyPhone), derefString(req.EmergencyRelationship),
	)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" {
			return model.EmployeeProfile{}, fmt.Errorf("%w: user not found", ErrEmployeeProfileNotFound)
		}
		return model.EmployeeProfile{}, fmt.Errorf("upsert employee: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return model.EmployeeProfile{}, fmt.Errorf("%w: user not found", ErrEmployeeProfileNotFound)
	}
	return r.GetEmployeeByUserID(ctx, req.UserID)
}

// GetEmployeeByUserID returns one profile.
func (r *PayrollRepository) GetEmployeeByUserID(ctx context.Context, userID string) (model.EmployeeProfile, error) {
	row := r.pool.QueryRow(ctx, employeeSelect+` WHERE ep.user_id = $1::uuid`, userID)
	e, err := scanEmployee(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.EmployeeProfile{}, ErrEmployeeProfileNotFound
	}
	return e, err
}

// DeleteEmployee removes a payroll profile (the user account stays).
func (r *PayrollRepository) DeleteEmployee(ctx context.Context, userID string) error {
	tag, err := r.pool.Exec(ctx, `DELETE FROM employee_profiles WHERE user_id = $1::uuid`, userID)
	if err != nil {
		return fmt.Errorf("delete employee: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrEmployeeProfileNotFound
	}
	return nil
}

// --------------------------------------------------------------------------
// Payroll runs
// --------------------------------------------------------------------------

const runCols = `
	pr.id::text, pr.period_year, pr.period_month, to_char(pr.pay_date, 'YYYY-MM-DD'),
	pr.status, pr.note, cu.full_name, pr.approved_at, pr.paid_at, pr.created_at, pr.updated_at
`

const runSelect = `
	SELECT ` + runCols + `
	FROM payroll_runs pr
	LEFT JOIN users cu ON cu.id = pr.created_by
`

func scanRun(scan func(dest ...any) error) (model.PayrollRun, error) {
	var run model.PayrollRun
	err := scan(
		&run.ID, &run.PeriodYear, &run.PeriodMonth, &run.PayDate,
		&run.Status, &run.Note, &run.CreatedByName, &run.ApprovedAt, &run.PaidAt,
		&run.CreatedAt, &run.UpdatedAt,
	)
	if err != nil {
		return model.PayrollRun{}, fmt.Errorf("scan run: %w", err)
	}
	return run, nil
}

func (r *PayrollRepository) fillRunTotals(ctx context.Context, run *model.PayrollRun) error {
	err := r.pool.QueryRow(ctx, `
		SELECT
			COUNT(pl.id),
			COALESCE(SUM(pl.total_earnings)::float8, 0),
			COALESCE(SUM(pl.total_deductions)::float8, 0),
			COALESCE(SUM(pl.net_pay)::float8, 0),
			COALESCE(SUM(pl.tax_amount)::float8, 0),
			COALESCE(SUM(pl.ss_employee)::float8, 0),
			COALESCE(SUM(pl.ss_employer)::float8, 0),
			COALESCE(SUM(pl.pvd_employee)::float8, 0),
			COALESCE(SUM(pl.pvd_employer)::float8, 0)
		FROM payslips pl WHERE pl.run_id = $1::uuid
	`, run.ID).Scan(
		&run.EmployeeCount, &run.TotalEarnings, &run.TotalDeductions, &run.TotalNet,
		&run.TotalTax, &run.SSEmployee, &run.SSEmployer, &run.PVDEmployee, &run.PVDEmployer,
	)
	if err != nil {
		return fmt.Errorf("run totals: %w", err)
	}
	run.EmployerCost = roundMoney(run.TotalEarnings + run.SSEmployer + run.PVDEmployer)
	return nil
}

// CreateRun opens a payroll period (unique per year+month enforced by DB).
func (r *PayrollRepository) CreateRun(ctx context.Context, req model.PayrollRunRequest, createdBy string) (model.PayrollRun, error) {
	tag, err := r.pool.Exec(ctx, `
		INSERT INTO payroll_runs (period_year, period_month, pay_date, note, created_by)
		VALUES ($1, $2, $3::date, NULLIF($4, ''), NULLIF($5, '')::uuid)
	`, req.PeriodYear, req.PeriodMonth, req.PayDate, derefString(req.Note), createdBy)
	if err != nil {
		return model.PayrollRun{}, fmt.Errorf("create run: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return model.PayrollRun{}, fmt.Errorf("%w: run already exists for this period", ErrConflict)
	}
	var run model.PayrollRun
	err = r.pool.QueryRow(ctx, `
		SELECT pr.id::text, pr.period_year, pr.period_month, to_char(pr.pay_date, 'YYYY-MM-DD'),
		       pr.status, pr.note, NULL::text, pr.approved_at, pr.paid_at, pr.created_at, pr.updated_at
		FROM payroll_runs pr
		WHERE pr.period_year = $1 AND pr.period_month = $2
	`, req.PeriodYear, req.PeriodMonth).Scan(
		&run.ID, &run.PeriodYear, &run.PeriodMonth, &run.PayDate, &run.Status,
		&run.Note, &run.CreatedByName, &run.ApprovedAt, &run.PaidAt, &run.CreatedAt, &run.UpdatedAt,
	)
	if err != nil {
		return model.PayrollRun{}, fmt.Errorf("reload run: %w", err)
	}
	return r.GetRun(ctx, run.ID)
}

// ListRuns returns all runs newest period first with totals.
func (r *PayrollRepository) ListRuns(ctx context.Context) ([]model.PayrollRun, error) {
	rows, err := r.pool.Query(ctx, runSelect+` ORDER BY pr.period_year DESC, pr.period_month DESC`)
	if err != nil {
		return nil, fmt.Errorf("list runs: %w", err)
	}
	defer rows.Close()
	out := make([]model.PayrollRun, 0)
	for rows.Next() {
		run, err := scanRun(rows.Scan)
		if err != nil {
			return nil, err
		}
		out = append(out, run)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate runs: %w", err)
	}
	for i := range out {
		if err := r.fillRunTotals(ctx, &out[i]); err != nil {
			return nil, err
		}
	}
	return out, nil
}

// GetRun returns one run with totals.
func (r *PayrollRepository) GetRun(ctx context.Context, id string) (model.PayrollRun, error) {
	row := r.pool.QueryRow(ctx, runSelect+` WHERE pr.id = $1::uuid`, id)
	run, err := scanRun(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.PayrollRun{}, ErrPayrollRunNotFound
	}
	if err != nil {
		return model.PayrollRun{}, err
	}
	if err := r.fillRunTotals(ctx, &run); err != nil {
		return model.PayrollRun{}, err
	}
	return run, nil
}

// UpdateRunStatus transitions a run; the WHERE clause enforces the source
// state so concurrent lifecycle edits fail loudly instead of double-applying.
func (r *PayrollRepository) UpdateRunStatus(ctx context.Context, id, fromStatus, toStatus string, note *string) (model.PayrollRun, error) {
	extra := ""
	switch toStatus {
	case "paid":
		extra += ", paid_at = NOW()"
	case "approved":
		extra += ", approved_at = NOW()"
	case "draft":
		extra += ", approved_at = NULL, paid_at = NULL"
	}
	q := `
		UPDATE payroll_runs
		SET status = $3` + extra + `,
		    note = COALESCE(NULLIF($4, ''), note),
		    updated_at = NOW()
		WHERE id = $1::uuid AND status = $2
		RETURNING id::text
	`
	var updatedID string
	err := r.pool.QueryRow(ctx, q, id, fromStatus, toStatus, derefString(note)).Scan(&updatedID)
	if errors.Is(err, pgx.ErrNoRows) {
		current, getErr := r.GetRun(ctx, id)
		if getErr != nil {
			return model.PayrollRun{}, getErr
		}
		return current, fmt.Errorf("%w: run is %s, expected %s", ErrConflict, current.Status, fromStatus)
	}
	if err != nil {
		return model.PayrollRun{}, fmt.Errorf("update run status: %w", err)
	}
	return r.GetRun(ctx, id)
}

// --------------------------------------------------------------------------
// Payslips
// --------------------------------------------------------------------------

const payslipSelect = `
	SELECT
		pl.id::text, pl.run_id::text, pl.employee_id::text, u.full_name, p.name,
		pl.base_salary::float8, pl.overtime::float8, pl.shift_allowance::float8,
		pl.commission::float8, pl.bonus::float8, pl.per_diem::float8, pl.other_earnings::float8,
		pl.total_earnings::float8,
		pl.ss_employee::float8, pl.pvd_employee::float8, pl.tax_amount::float8,
		pl.other_deductions::float8, pl.total_deductions::float8, pl.net_pay::float8,
		pl.ss_employer::float8, pl.pvd_employer::float8,
		pl.ytd_earnings::float8, pl.ytd_tax::float8, pl.period_index, pl.note,
		pl.created_at, pl.updated_at
	FROM payslips pl
	JOIN users u ON u.id = pl.employee_id
	LEFT JOIN employee_profiles ep ON ep.user_id = pl.employee_id
	LEFT JOIN positions p ON p.id = ep.position_id
`

func scanPayslip(scan func(dest ...any) error) (model.Payslip, error) {
	var pl model.Payslip
	err := scan(
		&pl.ID, &pl.RunID, &pl.EmployeeID, &pl.EmployeeName, &pl.PositionName,
		&pl.BaseSalary, &pl.Overtime, &pl.ShiftAllowance, &pl.Commission,
		&pl.Bonus, &pl.PerDiem, &pl.OtherEarnings, &pl.TotalEarnings,
		&pl.SSEmployee, &pl.PVDEmployee, &pl.TaxAmount, &pl.OtherDeductions,
		&pl.TotalDeductions, &pl.NetPay,
		&pl.SSEmployer, &pl.PVDEmployer,
		&pl.YTDRegular, &pl.YTDTax, &pl.PeriodIndex, &pl.Note,
		&pl.CreatedAt, &pl.UpdatedAt,
	)
	if err != nil {
		return model.Payslip{}, fmt.Errorf("scan payslip: %w", err)
	}
	return pl, nil
}

// ListPayslipsByRun returns the slips of one run.
func (r *PayrollRepository) ListPayslipsByRun(ctx context.Context, runID string) ([]model.Payslip, error) {
	rows, err := r.pool.Query(ctx, payslipSelect+` WHERE pl.run_id = $1::uuid ORDER BY u.full_name`, runID)
	if err != nil {
		return nil, fmt.Errorf("list payslips: %w", err)
	}
	defer rows.Close()
	out := make([]model.Payslip, 0)
	for rows.Next() {
		pl, err := scanPayslip(rows.Scan)
		if err != nil {
			return nil, err
		}
		out = append(out, pl)
	}
	return out, rows.Err()
}

// EmployeeYTD is the year-to-date aggregate used by the withholding engine.
type EmployeeYTD struct {
	Regular float64
	Special float64
	Tax     float64
}

// YTDForEmployee aggregates non-voided slips earlier in the same calendar year.
func (r *PayrollRepository) YTDForEmployee(ctx context.Context, employeeID string, year, month int) (EmployeeYTD, error) {
	var s EmployeeYTD
	err := r.pool.QueryRow(ctx, `
		SELECT
			COALESCE(SUM(pl.base_salary + pl.shift_allowance)::float8, 0),
			COALESCE(SUM(pl.overtime + pl.commission + pl.bonus + pl.other_earnings)::float8, 0),
			COALESCE(SUM(pl.tax_amount)::float8, 0)
		FROM payslips pl
		JOIN payroll_runs pr ON pr.id = pl.run_id
		WHERE pl.employee_id = $1::uuid
		  AND pr.period_year = $2
		  AND pr.period_month < $3
		  AND pr.status <> 'voided'
	`, employeeID, year, month).Scan(&s.Regular, &s.Special, &s.Tax)
	if err != nil {
		return EmployeeYTD{}, fmt.Errorf("ytd for employee: %w", err)
	}
	return s, nil
}

// UpsertPayslip writes a computed slip, replacing any earlier version while
// the run is still editable.
func (r *PayrollRepository) UpsertPayslip(ctx context.Context, runID string, pl model.Payslip) (model.Payslip, error) {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO payslips (
			run_id, employee_id, base_salary, overtime, shift_allowance, commission,
			bonus, per_diem, other_earnings, total_earnings,
			ss_employee, pvd_employee, tax_amount, other_deductions, total_deductions, net_pay,
			ss_employer, pvd_employer, ytd_earnings, ytd_tax, period_index, note
		) VALUES (
			$1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10,
			$11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, NULLIF($22, '')
		)
		ON CONFLICT (run_id, employee_id) DO UPDATE SET
			base_salary = EXCLUDED.base_salary,
			overtime = EXCLUDED.overtime,
			shift_allowance = EXCLUDED.shift_allowance,
			commission = EXCLUDED.commission,
			bonus = EXCLUDED.bonus,
			per_diem = EXCLUDED.per_diem,
			other_earnings = EXCLUDED.other_earnings,
			total_earnings = EXCLUDED.total_earnings,
			ss_employee = EXCLUDED.ss_employee,
			pvd_employee = EXCLUDED.pvd_employee,
			tax_amount = EXCLUDED.tax_amount,
			other_deductions = EXCLUDED.other_deductions,
			total_deductions = EXCLUDED.total_deductions,
			net_pay = EXCLUDED.net_pay,
			ss_employer = EXCLUDED.ss_employer,
			pvd_employer = EXCLUDED.pvd_employer,
			ytd_earnings = EXCLUDED.ytd_earnings,
			ytd_tax = EXCLUDED.ytd_tax,
			note = EXCLUDED.note,
			updated_at = NOW()
	`, runID, pl.EmployeeID, pl.BaseSalary, pl.Overtime, pl.ShiftAllowance, pl.Commission,
		pl.Bonus, pl.PerDiem, pl.OtherEarnings, pl.TotalEarnings,
		pl.SSEmployee, pl.PVDEmployee, pl.TaxAmount, pl.OtherDeductions, pl.TotalDeductions, pl.NetPay,
		pl.SSEmployer, pl.PVDEmployer, pl.YTDRegular, pl.YTDTax, pl.PeriodIndex, derefString(pl.Note),
	)
	if err != nil {
		return model.Payslip{}, fmt.Errorf("upsert payslip: %w", err)
	}
	row := r.pool.QueryRow(ctx, payslipSelect+` WHERE pl.run_id = $1::uuid AND pl.employee_id = $2::uuid`, runID, pl.EmployeeID)
	out, err := scanPayslip(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Payslip{}, ErrPayslipNotFound
	}
	return out, err
}

// GetPayslip returns one slip.
func (r *PayrollRepository) GetPayslip(ctx context.Context, id string) (model.Payslip, error) {
	row := r.pool.QueryRow(ctx, payslipSelect+` WHERE pl.id = $1::uuid`, id)
	pl, err := scanPayslip(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Payslip{}, ErrPayslipNotFound
	}
	return pl, err
}

// ListEmployeeSlips returns the most recent non-voided slips of one user.
func (r *PayrollRepository) ListEmployeeSlips(ctx context.Context, userID string, limit int) ([]model.Payslip, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT
			pl.id::text, pr.id::text, pl.employee_id::text, u.full_name, p.name,
			pl.base_salary::float8, pl.overtime::float8, pl.shift_allowance::float8,
			pl.commission::float8, pl.bonus::float8, pl.per_diem::float8, pl.other_earnings::float8,
			pl.total_earnings::float8,
			pl.ss_employee::float8, pl.pvd_employee::float8, pl.tax_amount::float8,
			pl.other_deductions::float8, pl.total_deductions::float8, pl.net_pay::float8,
			pl.ss_employer::float8, pl.pvd_employer::float8,
			pl.ytd_earnings::float8, pl.ytd_tax::float8, pl.period_index, pl.note,
			pl.created_at, pl.updated_at
		FROM payslips pl
		JOIN payroll_runs pr ON pr.id = pl.run_id AND pr.status <> 'voided'
		JOIN users u ON u.id = pl.employee_id
		LEFT JOIN employee_profiles ep ON ep.user_id = pl.employee_id
		LEFT JOIN positions p ON p.id = ep.position_id
		WHERE pl.employee_id = $1::uuid
		ORDER BY pr.period_year DESC, pr.period_month DESC
		LIMIT $2
	`, userID, limit)
	if err != nil {
		return nil, fmt.Errorf("list employee slips: %w", err)
	}
	defer rows.Close()
	out := make([]model.Payslip, 0)
	for rows.Next() {
		pl, err := scanPayslip(rows.Scan)
		if err != nil {
			return nil, err
		}
		out = append(out, pl)
	}
	return out, rows.Err()
}

// --------------------------------------------------------------------------
// Salary history (effective-dated base pay, แบบปรับปรุงเงินเดือน)
// --------------------------------------------------------------------------

// ListSalaryHistory returns one employee's effective-dated salary changes,
// newest effective date first, with the name of the user who recorded each
// entry (nil when that account was since removed).
func (r *PayrollRepository) ListSalaryHistory(ctx context.Context, userID string) ([]model.SalaryChange, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT
			sh.id::text, sh.base_salary::float8,
			to_char(sh.effective_from, 'YYYY-MM-DD'),
			sh.reason, cu.full_name, sh.created_at
		FROM employee_salary_history sh
		LEFT JOIN users cu ON cu.id = sh.changed_by
		WHERE sh.user_id = $1::uuid
		ORDER BY sh.effective_from DESC, sh.created_at DESC
	`, userID)
	if err != nil {
		return nil, fmt.Errorf("list salary history: %w", err)
	}
	defer rows.Close()
	out := make([]model.SalaryChange, 0)
	for rows.Next() {
		var sc model.SalaryChange
		if err := rows.Scan(
			&sc.ID, &sc.BaseSalary, &sc.EffectiveFrom,
			&sc.Reason, &sc.ChangedByName, &sc.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan salary change: %w", err)
		}
		out = append(out, sc)
	}
	return out, rows.Err()
}

// InsertSalaryChange appends one effective-dated base-salary entry recorded
// by changedBy (empty value stores no auditor reference; empty effective
// date falls back to today).
func (r *PayrollRepository) InsertSalaryChange(ctx context.Context, userID string, salary float64, effectiveFrom string, reason *string, changedBy string) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO employee_salary_history (user_id, base_salary, effective_from, reason, changed_by)
		VALUES ($1::uuid, $2, COALESCE(NULLIF($3, '')::date, CURRENT_DATE), $4, NULLIF($5, '')::uuid)
	`, userID, salary, effectiveFrom, derefString(reason), changedBy)
	if err != nil {
		return fmt.Errorf("insert salary change: %w", err)
	}
	return nil
}

// SalaryAt returns the base salary in effect on periodEnd (the newest entry
// with effective_from <= periodEnd). The bool is false when the employee has
// no history row covering that date, letting callers fall back to the
// current profile salary.
func (r *PayrollRepository) SalaryAt(ctx context.Context, userID string, periodEnd time.Time) (float64, bool) {
	var salary float64
	err := r.pool.QueryRow(ctx, `
		SELECT base_salary::float8
		FROM employee_salary_history
		WHERE user_id = $1::uuid AND effective_from <= $2::date
		ORDER BY effective_from DESC
		LIMIT 1
	`, userID, periodEnd.Format("2006-01-02")).Scan(&salary)
	if err != nil {
		return 0, false
	}
	return salary, true
}

// --------------------------------------------------------------------------
// Statutory filings (สปส.1-10, ภ.ง.ด.1/1ก, 50 ทวิ)
// All queries read only the snapshot amounts stored on non-voided slips.
// --------------------------------------------------------------------------

// GetPeriodRunStatus reports the lifecycle status of the run covering
// year+month. A nil status (with nil error) means the period has no run.
func (r *PayrollRepository) GetPeriodRunStatus(ctx context.Context, year, month int) (*string, error) {
	var status string
	err := r.pool.QueryRow(ctx, `
		SELECT pr.status
		FROM payroll_runs pr
		WHERE pr.period_year = $1 AND pr.period_month = $2
	`, year, month).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get period run status: %w", err)
	}
	return &status, nil
}

// ListSSReportRows returns the monthly สปส.1-10 lines for a period.
// WageBase is the uncapped sum of the wage-type items (ค่าจ้าง for ม.33:
// base + shift + OT + commission + other; bonus and per diem excluded);
// the statutory ceiling is applied by the caller.
func (r *PayrollRepository) ListSSReportRows(ctx context.Context, year, month int) ([]model.SSReportRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT
			pl.employee_id::text, u.full_name,
			pl.total_earnings::float8,
			(pl.base_salary + pl.shift_allowance + pl.overtime +
			 pl.commission + pl.other_earnings)::float8,
			pl.ss_employee::float8, pl.ss_employer::float8
		FROM payslips pl
		JOIN payroll_runs pr ON pr.id = pl.run_id AND pr.status <> 'voided'
		JOIN users u ON u.id = pl.employee_id
		WHERE pr.period_year = $1 AND pr.period_month = $2
		ORDER BY u.full_name
	`, year, month)
	if err != nil {
		return nil, fmt.Errorf("list ss report rows: %w", err)
	}
	defer rows.Close()
	out := make([]model.SSReportRow, 0)
	for rows.Next() {
		var row model.SSReportRow
		if err := rows.Scan(
			&row.EmployeeID, &row.EmployeeName, &row.WageActual,
			&row.WageBase, &row.SSEmployee, &row.SSEmployer,
		); err != nil {
			return nil, fmt.Errorf("scan ss report row: %w", err)
		}
		out = append(out, row)
	}
	return out, rows.Err()
}

// ListWithholdingMonth returns the ภ.ง.ด.1 lines for one month:
// income = earnings minus tax-exempt per diem, tax = amount withheld.
func (r *PayrollRepository) ListWithholdingMonth(ctx context.Context, year, month int) ([]model.WithholdingRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT
			pl.employee_id::text, u.full_name,
			(pl.total_earnings - pl.per_diem)::float8, pl.tax_amount::float8
		FROM payslips pl
		JOIN payroll_runs pr ON pr.id = pl.run_id AND pr.status <> 'voided'
		JOIN users u ON u.id = pl.employee_id
		WHERE pr.period_year = $1 AND pr.period_month = $2
		ORDER BY u.full_name
	`, year, month)
	if err != nil {
		return nil, fmt.Errorf("list monthly withholding: %w", err)
	}
	return collectWithholdingRows(rows)
}

// ListWithholdingYear returns the ภ.ง.ด.1ก annual summary: per-employee sums
// over the whole year, including employees whose withheld tax is zero.
func (r *PayrollRepository) ListWithholdingYear(ctx context.Context, year int) ([]model.WithholdingRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT
			pl.employee_id::text, u.full_name,
			SUM(pl.total_earnings - pl.per_diem)::float8,
			SUM(pl.tax_amount)::float8
		FROM payslips pl
		JOIN payroll_runs pr ON pr.id = pl.run_id AND pr.status <> 'voided'
		JOIN users u ON u.id = pl.employee_id
		WHERE pr.period_year = $1
		GROUP BY pl.employee_id, u.full_name
		ORDER BY u.full_name
	`, year)
	if err != nil {
		return nil, fmt.Errorf("list yearly withholding: %w", err)
	}
	return collectWithholdingRows(rows)
}

func collectWithholdingRows(rows pgx.Rows) ([]model.WithholdingRow, error) {
	defer rows.Close()
	out := make([]model.WithholdingRow, 0)
	for rows.Next() {
		var row model.WithholdingRow
		if err := rows.Scan(&row.EmployeeID, &row.EmployeeName, &row.Income, &row.Tax); err != nil {
			return nil, fmt.Errorf("scan withholding row: %w", err)
		}
		out = append(out, row)
	}
	return out, rows.Err()
}

// ListAnnualIncome returns the 50 ทวิ per-employee aggregates for a year.
// When employeeID is empty every paid employee is included; otherwise the
// result is scoped to that single employee (for the self-service view).
func (r *PayrollRepository) ListAnnualIncome(ctx context.Context, year int, employeeID string) ([]model.AnnualIncomeRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT
			pl.employee_id::text, u.full_name,
			SUM(pl.base_salary + pl.overtime + pl.shift_allowance +
				pl.commission + pl.bonus + pl.other_earnings)::float8,
			SUM(pl.per_diem)::float8,
			SUM(pl.tax_amount)::float8,
			SUM(pl.ss_employee)::float8,
			SUM(pl.pvd_employee)::float8,
			SUM(pl.other_deductions)::float8,
			COUNT(*)::int
		FROM payslips pl
		JOIN payroll_runs pr ON pr.id = pl.run_id AND pr.status <> 'voided'
		JOIN users u ON u.id = pl.employee_id
		WHERE pr.period_year = $1
		  AND (NULLIF($2, '')::uuid IS NULL OR pl.employee_id = NULLIF($2, '')::uuid)
		GROUP BY pl.employee_id, u.full_name
		ORDER BY u.full_name
	`, year, employeeID)
	if err != nil {
		return nil, fmt.Errorf("list annual income: %w", err)
	}
	defer rows.Close()
	out := make([]model.AnnualIncomeRow, 0)
	for rows.Next() {
		var row model.AnnualIncomeRow
		if err := rows.Scan(
			&row.EmployeeID, &row.EmployeeName, &row.TaxableIncome, &row.ExemptIncome,
			&row.TaxPaid, &row.SSEmployee, &row.PVDEmployee, &row.OtherDeduct, &row.MonthsPaid,
		); err != nil {
			return nil, fmt.Errorf("scan annual income row: %w", err)
		}
		out = append(out, row)
	}
	return out, rows.Err()
}
