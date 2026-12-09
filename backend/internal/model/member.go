package model

// MemberRegistrationRequest is the single-form payload used to enrol a company
// member (สมัครสมาชิกบริษัท): login account details plus the payroll terms and
// the identity / address / emergency-contact data collected when hiring.
//
// Optional text fields are plain strings on purpose: an omitted field, an
// explicit null, or an empty string all mean "not supplied" and are stored as
// NULL by the repository.
type MemberRegistrationRequest struct {
	// Account (users)
	FullName string `json:"full_name"`
	Email    string `json:"email"`
	Username string `json:"username,omitempty"`
	Password string `json:"password"`
	Phone    string `json:"phone,omitempty"`
	Role     string `json:"role"` // staff | teacher | admin

	// Identity & address (employee_profiles, migration 015)
	NationalID            string `json:"national_id,omitempty"` // 13 digits
	BirthDate             string `json:"birth_date,omitempty"`  // YYYY-MM-DD
	Gender                string `json:"gender,omitempty"`      // male | female | other
	Address               string `json:"address,omitempty"`
	Subdistrict           string `json:"subdistrict,omitempty"`
	District              string `json:"district,omitempty"`
	Province              string `json:"province,omitempty"`
	PostalCode            string `json:"postal_code,omitempty"` // 5 digits
	EmergencyName         string `json:"emergency_name,omitempty"`
	EmergencyPhone        string `json:"emergency_phone,omitempty"`
	EmergencyRelationship string `json:"emergency_relationship,omitempty"`

	// Payroll terms (employee_profiles, migrations 013 + 014)
	PositionID     string  `json:"position_id,omitempty"`
	HireDate       string  `json:"hire_date"` // YYYY-MM-DD, required
	EmploymentType string  `json:"employment_type"`
	BaseSalary     float64 `json:"base_salary"`
	PVDRate        float64 `json:"pvd_rate"`
	Insured        bool    `json:"insured"`
	BankName       string  `json:"bank_name,omitempty"`
	BankAccount    string  `json:"bank_account,omitempty"`
	Notes          string  `json:"notes,omitempty"`
	DepSpouse      int     `json:"dep_spouse,omitempty"`
	DepChildren    int     `json:"dep_children,omitempty"`
	DepParents     int     `json:"dep_parents,omitempty"`
	AllowHousing   float64 `json:"allow_housing,omitempty"`
	AllowInsurance float64 `json:"allow_insurance,omitempty"`
	AllowEducation float64 `json:"allow_education,omitempty"`
	AllowOther     float64 `json:"allow_other,omitempty"`
}

// MemberRegistrationResult is what a successful enrolment returns: the created
// account together with the payroll profile written in the same transaction.
type MemberRegistrationResult struct {
	User     User            `json:"user"`
	Employee EmployeeProfile `json:"employee"`
}
