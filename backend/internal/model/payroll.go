package model

import "time"

// Position is a customisable job title for school staff (ตำแหน่งงาน).
type Position struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Description *string   `json:"description,omitempty"`
	IsActive    bool      `json:"is_active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// PositionRequest creates or updates a position.
type PositionRequest struct {
	Name        string  `json:"name"`
	Description *string `json:"description,omitempty"`
	IsActive    *bool   `json:"is_active,omitempty"`
}

// EmployeeProfile links a user account to their salary terms.
type EmployeeProfile struct {
	ID             string  `json:"id"`
	UserID         string  `json:"user_id"`
	FullName       string  `json:"full_name"`
	Email          string  `json:"email"`
	Phone          *string `json:"phone,omitempty"`
	PositionID     *string `json:"position_id,omitempty"`
	PositionName   *string `json:"position_name,omitempty"`
	HireDate       string  `json:"hire_date"`
	BaseSalary     float64 `json:"base_salary"`
	EmploymentType string  `json:"employment_type"`
	PVDRate        float64 `json:"pvd_rate"`
	Insured        bool    `json:"insured"`
	BankName       *string `json:"bank_name,omitempty"`
	BankAccount    *string `json:"bank_account,omitempty"`
	Notes          *string `json:"notes,omitempty"`
	UserActive     bool    `json:"user_is_active"`

	DepSpouse      int     `json:"dep_spouse"`
	DepChildren    int     `json:"dep_children"`
	DepParents     int     `json:"dep_parents"`
	AllowHousing   float64 `json:"allow_housing"`
	AllowInsurance float64 `json:"allow_insurance"`
	AllowEducation float64 `json:"allow_education"`
	AllowOther     float64 `json:"allow_other"`

	NationalID            *string `json:"national_id,omitempty"`
	BirthDate             *string `json:"birth_date,omitempty"`
	Gender                *string `json:"gender,omitempty"`
	Address               *string `json:"address,omitempty"`
	Subdistrict           *string `json:"subdistrict,omitempty"`
	District              *string `json:"district,omitempty"`
	Province              *string `json:"province,omitempty"`
	PostalCode            *string `json:"postal_code,omitempty"`
	EmergencyName         *string `json:"emergency_name,omitempty"`
	EmergencyPhone        *string `json:"emergency_phone,omitempty"`
	EmergencyRelationship *string `json:"emergency_relationship,omitempty"`

	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

// UpsertEmployeeRequest creates or updates an employee profile.
type UpsertEmployeeRequest struct {
	UserID         string   `json:"user_id"`
	PositionID     *string  `json:"position_id,omitempty"`
	HireDate       *string  `json:"hire_date,omitempty"` // YYYY-MM-DD
	BaseSalary     float64  `json:"base_salary"`
	EmploymentType string   `json:"employment_type"`
	PVDRate        float64  `json:"pvd_rate"`
	Insured        bool     `json:"insured"`
	BankName       *string  `json:"bank_name,omitempty"`
	BankAccount    *string  `json:"bank_account,omitempty"`
	Notes          *string  `json:"notes,omitempty"`

	DepSpouse      *int     `json:"dep_spouse,omitempty"`
	DepChildren    *int     `json:"dep_children,omitempty"`
	DepParents     *int     `json:"dep_parents,omitempty"`
	AllowHousing   *float64 `json:"allow_housing,omitempty"`
	AllowInsurance *float64 `json:"allow_insurance,omitempty"`
	AllowEducation *float64 `json:"allow_education,omitempty"`
	AllowOther     *float64 `json:"allow_other,omitempty"`

	SalaryEffectiveFrom *string `json:"salary_effective_from,omitempty"` // YYYY-MM-DD; defaults today
	SalaryReason        *string `json:"salary_reason,omitempty"`

	NationalID            *string `json:"national_id,omitempty"`
	BirthDate             *string `json:"birth_date,omitempty"`
	Gender                *string `json:"gender,omitempty"`
	Address               *string `json:"address,omitempty"`
	Subdistrict           *string `json:"subdistrict,omitempty"`
	District              *string `json:"district,omitempty"`
	Province              *string `json:"province,omitempty"`
	PostalCode            *string `json:"postal_code,omitempty"`
	EmergencyName         *string `json:"emergency_name,omitempty"`
	EmergencyPhone        *string `json:"emergency_phone,omitempty"`
	EmergencyRelationship *string `json:"emergency_relationship,omitempty"`
}

// SalaryChange is one effective-dated entry in an employee's salary history.
type SalaryChange struct {
	ID            string    `json:"id"`
	BaseSalary    float64   `json:"base_salary"`
	EffectiveFrom string    `json:"effective_from"`
	Reason        *string   `json:"reason,omitempty"`
	ChangedByName *string   `json:"changed_by_name,omitempty"`
	CreatedAt     time.Time `json:"created_at"`
}

// PayrollRun is one monthly payroll cycle with aggregated totals.
type PayrollRun struct {
	ID             string     `json:"id"`
	PeriodYear     int        `json:"period_year"`
	PeriodMonth    int        `json:"period_month"`
	PayDate        string     `json:"pay_date"`
	Status         string     `json:"status"` // draft | approved | paid | voided
	Note           *string    `json:"note,omitempty"`
	CreatedByName  *string    `json:"created_by_name,omitempty"`
	ApprovedAt     *time.Time `json:"approved_at,omitempty"`
	PaidAt         *time.Time `json:"paid_at,omitempty"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`

	EmployeeCount   int     `json:"employee_count"`
	TotalEarnings   float64 `json:"total_earnings"`
	TotalDeductions float64 `json:"total_deductions"`
	TotalNet        float64 `json:"total_net"`
	TotalTax        float64 `json:"total_tax"`
	SSEmployee      float64 `json:"ss_employee_total"`
	SSEmployer      float64 `json:"ss_employer_total"`
	PVDEmployee     float64 `json:"pvd_employee_total"`
	PVDEmployer     float64 `json:"pvd_employer_total"`
	EmployerCost    float64 `json:"employer_cost"`
}

// PayrollRunRequest opens a run for a period.
type PayrollRunRequest struct {
	PeriodYear  int    `json:"period_year"`
	PeriodMonth int    `json:"period_month"`
	PayDate     string `json:"pay_date"` // YYYY-MM-DD
	Note        *string `json:"note,omitempty"`
}

// UpdateRunRequest moves a run through its lifecycle.
type UpdateRunRequest struct {
	Action string  `json:"action"` // approve | mark_paid | void | reopen
	Note   *string `json:"note,omitempty"`
}

// Payslip is one employee's computed slip inside a run.
type Payslip struct {
	ID           string  `json:"id"`
	RunID        string  `json:"run_id"`
	EmployeeID   string  `json:"employee_id"`
	EmployeeName string  `json:"employee_name"`
	PositionName *string `json:"position_name,omitempty"`

	BaseSalary     float64 `json:"base_salary"`
	Overtime       float64 `json:"overtime"`
	ShiftAllowance float64 `json:"shift_allowance"`
	Commission     float64 `json:"commission"`
	Bonus          float64 `json:"bonus"`
	PerDiem        float64 `json:"per_diem"`
	OtherEarnings  float64 `json:"other_earnings"`
	TotalEarnings  float64 `json:"total_earnings"`

	SSEmployee     float64 `json:"ss_employee"`
	PVDEmployee    float64 `json:"pvd_employee"`
	TaxAmount      float64 `json:"tax_amount"`
	OtherDeductions float64 `json:"other_deductions"`
	TotalDeductions float64 `json:"total_deductions"`
	NetPay         float64 `json:"net_pay"`

	SSEmployer  float64 `json:"ss_employer"`
	PVDEmployer float64 `json:"pvd_employer"`

	YTDRegular float64 `json:"ytd_regular"`
	YTDSpecial float64 `json:"ytd_special"`
	YTDTax     float64 `json:"ytd_tax"`
	PeriodIndex int   `json:"period_index"`
	Note       *string `json:"note,omitempty"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

// UpdatePayslipRequest edits the variable components of a draft slip; the
// statutory amounts are always recomputed by the service layer.
type UpdatePayslipRequest struct {
	Overtime        *float64 `json:"overtime,omitempty"`
	ShiftAllowance  *float64 `json:"shift_allowance,omitempty"`
	Commission      *float64 `json:"commission,omitempty"`
	Bonus           *float64 `json:"bonus,omitempty"`
	PerDiem         *float64 `json:"per_diem,omitempty"`
	OtherEarnings   *float64 `json:"other_earnings,omitempty"`
	OtherDeductions *float64 `json:"other_deductions,omitempty"`
	Note            *string  `json:"note,omitempty"`
}

// SSReportRow is one line of the monthly สปส.1-10 contribution filing.
type SSReportRow struct {
	EmployeeID   string  `json:"employee_id"`
	EmployeeName string  `json:"employee_name"`
	WageActual   float64 `json:"wage_actual"`
	WageBase     float64 `json:"wage_base"`
	SSEmployee   float64 `json:"ss_employee"`
	SSEmployer   float64 `json:"ss_employer"`
}

// SSReport is the monthly สปส.1-10 filing payload: one row per employee of
// the period's non-voided run plus that run's status (nil when the period
// has no payroll run yet).
type SSReport struct {
	Rows      []SSReportRow `json:"rows"`
	RunStatus *string       `json:"run_status"`
}

// WithholdingRow is one line of the ภ.ง.ด.1 / ภ.ง.ด.1ก filing.
type WithholdingRow struct {
	EmployeeID   string  `json:"employee_id"`
	EmployeeName string  `json:"employee_name"`
	Income       float64 `json:"income"`
	Tax          float64 `json:"tax"`
}

// AnnualIncomeRow is the 50 ทวิ aggregate of one employee for a year.
type AnnualIncomeRow struct {
	EmployeeID    string  `json:"employee_id"`
	EmployeeName  string  `json:"employee_name"`
	TaxableIncome float64 `json:"taxable_income"`
	ExemptIncome  float64 `json:"exempt_income"` // per diem reimbursements
	TaxPaid       float64 `json:"tax_paid"`
	SSEmployee    float64 `json:"ss_employee"`
	PVDEmployee   float64 `json:"pvd_employee"`
	OtherDeduct   float64 `json:"other_deductions"`
	MonthsPaid    int     `json:"months_paid"`
}
