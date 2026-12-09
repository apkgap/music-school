package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"music-school-backend/internal/model"
)

// ErrMemberEmailTaken signals a registration email already belongs to an account.
var ErrMemberEmailTaken = errors.New("member email already in use")

// ErrMemberUsernameTaken signals a registration username already belongs to an account.
var ErrMemberUsernameTaken = errors.New("member username already in use")

// memberSalaryReason is the reason stamped on the opening salary-history row of
// a newly registered member.
const memberSalaryReason = "สมัครสมาชิก / เริ่มงาน"

// MemberRepository registers company members. A member is three rows — a users
// account, an employee_profiles payroll record and the first
// employee_salary_history entry — so they are always written together inside a
// single transaction; a half-created member must never be possible.
type MemberRepository struct {
	pool *pgxpool.Pool
}

// NewMemberRepository constructs a MemberRepository.
func NewMemberRepository(pool *pgxpool.Pool) *MemberRepository {
	return &MemberRepository{pool: pool}
}

// EmailTaken reports whether an email is already registered (case-insensitive).
// It lets the service answer "email in use" before spending time on bcrypt.
func (r *MemberRepository) EmailTaken(ctx context.Context, email string) (bool, error) {
	var taken bool
	if err := r.pool.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM users WHERE LOWER(email) = LOWER($1))
	`, email).Scan(&taken); err != nil {
		return false, fmt.Errorf("check member email: %w", err)
	}
	return taken, nil
}

// PositionExists reports whether a job title id is present.
func (r *MemberRepository) PositionExists(ctx context.Context, id string) (bool, error) {
	var found bool
	if err := r.pool.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM positions WHERE id = $1::uuid)
	`, id).Scan(&found); err != nil {
		return false, fmt.Errorf("check position exists: %w", err)
	}
	return found, nil
}

// Register inserts the account, the payroll profile and the opening salary
// history row in one pgx.Tx. passwordHash must already be a bcrypt hash and
// actorID (possibly empty) records who registered the member. On success it
// returns the created user plus the profile as read back through the standard
// employee projection.
func (r *MemberRepository) Register(ctx context.Context, req model.MemberRegistrationRequest, passwordHash, actorID string) (model.MemberRegistrationResult, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return model.MemberRegistrationResult{}, fmt.Errorf("begin member registration: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	const qUser = `
		INSERT INTO users (username, email, password_hash, full_name, phone, role, is_active)
		VALUES (NULLIF($1, ''), $2, $3, $4, NULLIF($5, ''), $6, TRUE)
		RETURNING id::text, username, email, full_name, phone, avatar_url, role, specialty, is_active, created_at, updated_at
	`
	var u model.User
	if err := tx.QueryRow(ctx, qUser,
		req.Username, req.Email, passwordHash, req.FullName, req.Phone, req.Role,
	).Scan(
		&u.ID, &u.Username, &u.Email, &u.FullName, &u.Phone, &u.AvatarURL,
		&u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt,
	); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			if pgErr.ConstraintName == "users_username_key" {
				return model.MemberRegistrationResult{}, fmt.Errorf("%w: %s", ErrMemberUsernameTaken, req.Username)
			}
			return model.MemberRegistrationResult{}, fmt.Errorf("%w: %s", ErrMemberEmailTaken, req.Email)
		}
		return model.MemberRegistrationResult{}, fmt.Errorf("create member user: %w", err)
	}

	const qEmployee = `
		INSERT INTO employee_profiles (
			user_id, position_id, hire_date, base_salary, employment_type,
			pvd_rate, insured, bank_name, bank_account, notes,
			dep_spouse, dep_children, dep_parents,
			allow_housing, allow_insurance, allow_education, allow_other,
			national_id, birth_date, gender, address,
			subdistrict, district, province, postal_code,
			emergency_name, emergency_phone, emergency_relationship
		) VALUES (
			$1::uuid, NULLIF($2, '')::uuid, $3::date, $4, $5,
			$6, $7, NULLIF($8, ''), NULLIF($9, ''), NULLIF($10, ''),
			$11, $12, $13,
			$14, $15, $16, $17,
			NULLIF($18, ''), NULLIF($19, '')::date, NULLIF($20, ''), NULLIF($21, ''),
			NULLIF($22, ''), NULLIF($23, ''), NULLIF($24, ''), NULLIF($25, ''),
			NULLIF($26, ''), NULLIF($27, ''), NULLIF($28, '')
		)
	`
	if _, err := tx.Exec(ctx, qEmployee,
		u.ID, req.PositionID, req.HireDate, req.BaseSalary, req.EmploymentType,
		req.PVDRate, req.Insured, req.BankName, req.BankAccount, req.Notes,
		req.DepSpouse, req.DepChildren, req.DepParents,
		req.AllowHousing, req.AllowInsurance, req.AllowEducation, req.AllowOther,
		req.NationalID, req.BirthDate, req.Gender, req.Address,
		req.Subdistrict, req.District, req.Province, req.PostalCode,
		req.EmergencyName, req.EmergencyPhone, req.EmergencyRelationship,
	); err != nil {
		return model.MemberRegistrationResult{}, fmt.Errorf("create employee profile: %w", err)
	}

	// The opening history row mirrors the profile: effective from the hire date,
	// attributed to the acting admin when there is one.
	const qHistory = `
		INSERT INTO employee_salary_history (user_id, base_salary, effective_from, reason, changed_by)
		VALUES ($1::uuid, $2, $3::date, $4, NULLIF($5, '')::uuid)
	`
	if _, err := tx.Exec(ctx, qHistory, u.ID, req.BaseSalary, req.HireDate, memberSalaryReason, actorID); err != nil {
		return model.MemberRegistrationResult{}, fmt.Errorf("record initial salary history: %w", err)
	}

	var e model.EmployeeProfile
	row := tx.QueryRow(ctx, employeeSelect+` WHERE ep.user_id = $1::uuid`, u.ID)
	if e, err = scanEmployee(row.Scan); err != nil {
		return model.MemberRegistrationResult{}, fmt.Errorf("load new employee profile: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return model.MemberRegistrationResult{}, fmt.Errorf("commit member registration: %w", err)
	}
	return model.MemberRegistrationResult{User: u, Employee: e}, nil
}
