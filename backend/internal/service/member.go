package service

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

const (
	memberDateLayout = "2006-01-02"
	// bcrypt itself refuses passwords longer than 72 bytes, so the limit is
	// surfaced as a friendly validation error instead of a server failure.
	memberMinPasswordRunes = 8
	memberMaxPasswordBytes = 72
)

// MemberService enrols company members. One submission creates the login
// account, the payroll employee profile and the opening salary-history row;
// validation lives here, atomicity lives in the repository.
type MemberService struct {
	repo      *repository.MemberRepository
	auditRepo *repository.AuditRepository
}

// NewMemberService constructs a MemberService.
func NewMemberService(repo *repository.MemberRepository, auditRepo *repository.AuditRepository) *MemberService {
	return &MemberService{repo: repo, auditRepo: auditRepo}
}

// invalidMember wraps a Thai language message as a bad-request error.
func invalidMember(format string, args ...any) error {
	return fmt.Errorf("%w: %s", ErrInvalidInput, fmt.Sprintf(format, args...))
}

// memberDigitsOnly reports whether value is exactly n ASCII digits.
func memberDigitsOnly(value string, n int) bool {
	if len(value) != n {
		return false
	}
	for _, r := range value {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

func validMemberDate(value string) bool {
	_, err := time.Parse(memberDateLayout, value)
	return err == nil
}

// memberEmailLooksValid is a deliberately light sanity check: the email is the
// login identifier, so an obvious typo should not reach the database.
func memberEmailLooksValid(value string) bool {
	at := strings.Index(value, "@")
	if at <= 0 || at == len(value)-1 {
		return false
	}
	domain := value[at+1:]
	return strings.Contains(domain, ".") && !strings.HasPrefix(domain, ".") && !strings.HasSuffix(domain, ".")
}

// normalizeMember trims and lowercases everything the payload carries.
func normalizeMember(req *model.MemberRegistrationRequest) {
	req.FullName = strings.TrimSpace(req.FullName)
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	req.Username = strings.TrimSpace(req.Username)
	req.Phone = strings.TrimSpace(req.Phone)
	req.Role = strings.ToLower(strings.TrimSpace(req.Role))
	req.NationalID = strings.TrimSpace(req.NationalID)
	req.BirthDate = strings.TrimSpace(req.BirthDate)
	req.Gender = strings.ToLower(strings.TrimSpace(req.Gender))
	req.Address = strings.TrimSpace(req.Address)
	req.Subdistrict = strings.TrimSpace(req.Subdistrict)
	req.District = strings.TrimSpace(req.District)
	req.Province = strings.TrimSpace(req.Province)
	req.PostalCode = strings.TrimSpace(req.PostalCode)
	req.EmergencyName = strings.TrimSpace(req.EmergencyName)
	req.EmergencyPhone = strings.TrimSpace(req.EmergencyPhone)
	req.EmergencyRelationship = strings.TrimSpace(req.EmergencyRelationship)
	req.PositionID = strings.ToLower(strings.TrimSpace(req.PositionID))
	req.HireDate = strings.TrimSpace(req.HireDate)
	req.EmploymentType = strings.ToLower(strings.TrimSpace(req.EmploymentType))
	req.BankName = strings.TrimSpace(req.BankName)
	req.BankAccount = strings.TrimSpace(req.BankAccount)
	req.Notes = strings.TrimSpace(req.Notes)
}

// validateMember enforces the registration rules; it is the single place where
// a member form is allowed or refused, and every message is Thai-facing.
func (s *MemberService) validateMember(ctx context.Context, req *model.MemberRegistrationRequest) error {
	if req.FullName == "" || req.Email == "" {
		return invalidMember("กรุณากรอกชื่อ-นามสกุลและอีเมล")
	}
	if !memberEmailLooksValid(req.Email) {
		return invalidMember("รูปแบบอีเมลไม่ถูกต้อง")
	}
	switch req.Role {
	case "staff", "teacher", "admin":
	default:
		return invalidMember("บทบาทต้องเป็น staff, teacher หรือ admin เท่านั้น")
	}
	if utf8.RuneCountInString(req.Password) < memberMinPasswordRunes {
		return invalidMember("รหัสผ่านต้องมีอย่างน้อย %d ตัวอักษร", memberMinPasswordRunes)
	}
	if len(req.Password) > memberMaxPasswordBytes {
		return invalidMember("รหัสผ่านต้องยาวไม่เกิน %d ตัวอักษร", memberMaxPasswordBytes)
	}
	if req.BaseSalary <= 0 {
		return invalidMember("เงินเดือนฐานต้องมากกว่า 0")
	}
	switch req.EmploymentType {
	case "full_time", "part_time", "contract":
	default:
		return invalidMember("ประเภทการจ้างต้องเป็น full_time, part_time หรือ contract")
	}
	if req.PVDRate != 0 && (req.PVDRate < 2 || req.PVDRate > 15) {
		return invalidMember("อัตรากองทุนสำรองเลี้ยงชีพต้องเป็น 0 หรือระหว่าง 2-15 เปอร์เซ็นต์")
	}
	if req.HireDate == "" {
		return invalidMember("กรุณากรอกวันเริ่มงาน (YYYY-MM-DD)")
	}
	if !validMemberDate(req.HireDate) {
		return invalidMember("วันเริ่มงานต้องเป็นรูปแบบ YYYY-MM-DD")
	}
	if req.BirthDate != "" && !validMemberDate(req.BirthDate) {
		return invalidMember("วันเกิดต้องเป็นรูปแบบ YYYY-MM-DD")
	}
	if req.NationalID != "" && !memberDigitsOnly(req.NationalID, 13) {
		return invalidMember("เลขประจำตัวประชาชนต้องเป็นตัวเลข 13 หลัก")
	}
	if req.PostalCode != "" && !memberDigitsOnly(req.PostalCode, 5) {
		return invalidMember("รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก")
	}
	switch req.Gender {
	case "", "male", "female", "other":
	default:
		return invalidMember("เพศต้องเป็น male, female หรือ other")
	}
	if req.PositionID != "" {
		if _, err := uuid.Parse(req.PositionID); err != nil {
			return invalidMember("ไม่พบตำแหน่งงานที่เลือก")
		}
		exists, err := s.repo.PositionExists(ctx, req.PositionID)
		if err != nil {
			return fmt.Errorf("check member position: %w", err)
		}
		if !exists {
			return invalidMember("ไม่พบตำแหน่งงานที่เลือก")
		}
	}
	if req.DepSpouse < 0 || req.DepSpouse > 1 {
		return invalidMember("จำนวนคู่สมรสที่ลดหย่อนต้องอยู่ระหว่าง 0-1")
	}
	if req.DepChildren < 0 || req.DepChildren > 10 {
		return invalidMember("จำนวนบุตรที่ลดหย่อนต้องอยู่ระหว่าง 0-10")
	}
	if req.DepParents < 0 || req.DepParents > 10 {
		return invalidMember("จำนวนบิดามารดาที่ลดหย่อนต้องอยู่ระหว่าง 0-10")
	}
	for _, a := range []struct {
		name  string
		value float64
	}{
		{"ค่าที่พัก", req.AllowHousing},
		{"ค่าเบี้ยประกัน", req.AllowInsurance},
		{"ค่าเล่าเรียน", req.AllowEducation},
		{"ค่าอื่น ๆ", req.AllowOther},
	} {
		if a.value < 0 {
			return invalidMember("%sต้องมากกว่าหรือเท่ากับ 0", a.name)
		}
	}
	return nil
}

// Register validates the form, hashes the password with bcrypt and creates the
// account, the payroll profile and the opening salary-history row atomically.
func (s *MemberService) Register(ctx context.Context, actorID string, req model.MemberRegistrationRequest) (model.MemberRegistrationResult, error) {
	normalizeMember(&req)
	if err := s.validateMember(ctx, &req); err != nil {
		return model.MemberRegistrationResult{}, err
	}

	taken, err := s.repo.EmailTaken(ctx, req.Email)
	if err != nil {
		return model.MemberRegistrationResult{}, err
	}
	if taken {
		return model.MemberRegistrationResult{}, invalidMember("อีเมลนี้ถูกใช้งานแล้ว")
	}

	passwordHash, err := hashPassword(req.Password)
	if err != nil {
		return model.MemberRegistrationResult{}, err
	}

	created, err := s.repo.Register(ctx, req, passwordHash, actorID)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrMemberEmailTaken):
			return model.MemberRegistrationResult{}, invalidMember("อีเมลนี้ถูกใช้งานแล้ว")
		case errors.Is(err, repository.ErrMemberUsernameTaken):
			return model.MemberRegistrationResult{}, invalidMember("ชื่อผู้ใช้นี้ถูกใช้งานแล้ว")
		default:
			return model.MemberRegistrationResult{}, fmt.Errorf("register member: %w", err)
		}
	}

	userID := created.User.ID
	s.auditRepo.Record(ctx, actorID, "member.register", "user", &userID, map[string]any{
		"email":       created.User.Email,
		"role":        created.User.Role,
		"base_salary": created.Employee.BaseSalary,
	})
	return created, nil
}
