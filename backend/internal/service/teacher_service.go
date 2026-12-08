package service

import (
	"context"
	"fmt"
	"net/mail"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"music-school-backend/internal/model"
)

var teacherPhonePattern = regexp.MustCompile(`^[0-9+(). \-]{3,30}$`)

func (s *SchoolService) GetTeacher(ctx context.Context, id string) (model.TeacherWithProfile, error) {
	if err := validateUUID(id, "teacher id"); err != nil {
		return model.TeacherWithProfile{}, err
	}
	return s.repo.GetTeacher(ctx, id)
}

func (s *SchoolService) SaveTeacher(ctx context.Context, actorID string, id string, req model.SaveTeacherRequest) (model.TeacherWithProfile, error) {
	if id != "" {
		if err := validateUUID(id, "teacher id"); err != nil {
			return model.TeacherWithProfile{}, err
		}
	}
	req.Role = "teacher"
	req.FullName = strings.TrimSpace(req.FullName)
	req.Email = strings.TrimSpace(req.Email)
	if req.Profile == nil || req.FullName == "" || utf8.RuneCountInString(req.FullName) > 150 || !validTeacherEmail(req.Email) {
		return model.TeacherWithProfile{}, fmt.Errorf("%w: valid full name, email and profile are required", ErrInvalidInput)
	}
	if req.Specialty != nil {
		specialty := strings.TrimSpace(*req.Specialty)
		if utf8.RuneCountInString(specialty) > 100 {
			return model.TeacherWithProfile{}, fmt.Errorf("%w: specialty must be at most 100 characters", ErrInvalidInput)
		}
		req.Specialty = &specialty
	}
	if err := validateTeacherProfile(req.Profile, req.Phone); err != nil {
		return model.TeacherWithProfile{}, err
	}

	tx, err := s.repo.BeginTeacherSave(ctx)
	if err != nil {
		return model.TeacherWithProfile{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	user, err := s.repo.SaveTeacherUser(ctx, tx, id, req.UpsertUserRequest)
	if err != nil {
		return model.TeacherWithProfile{}, err
	}
	if err := s.repo.SaveTeacherProfile(ctx, tx, user.ID, *req.Profile); err != nil {
		return model.TeacherWithProfile{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return model.TeacherWithProfile{}, fmt.Errorf("commit teacher save: %w", err)
	}
	action := "user.create"
	if id != "" {
		action = "user.update"
	}
	s.auditRepo.Record(ctx, actorID, action, "user", &user.ID, map[string]any{
		"email": user.Email,
		"role":  user.Role,
	})
	return model.TeacherWithProfile{User: user, Profile: req.Profile}, nil
}

func validTeacherEmail(value string) bool {
	address, err := mail.ParseAddress(value)
	return err == nil && address.Address == value && len(value) <= 255
}

func validateTeacherProfile(profile *model.TeacherProfile, phone *string) error {
	for _, field := range []*string{
		&profile.Nickname,
		&profile.StaffCode,
		&profile.StartDate,
		&profile.Branch,
		&profile.AlternatePhone,
		&profile.WorkEmail,
		&profile.LineID,
		&profile.LineURL,
		&profile.FacebookURL,
		&profile.InstagramURL,
		&profile.TikTokURL,
		&profile.YouTubeURL,
		&profile.WebsiteURL,
		&profile.Address,
		&profile.Subdistrict,
		&profile.District,
		&profile.Province,
		&profile.PostalCode,
		&profile.Country,
		&profile.EmergencyName,
		&profile.EmergencyRelation,
		&profile.EmergencyPhone,
		&profile.Instruments,
		&profile.Levels,
		&profile.AgeGroups,
		&profile.ClassFormats,
		&profile.Languages,
		&profile.Education,
		&profile.Certifications,
		&profile.Experience,
		&profile.Bio,
		&profile.Availability,
		&profile.EmploymentType,
		&profile.Coordinator,
		&profile.Notes,
	} {
		*field = strings.TrimSpace(*field)
		if utf8.RuneCountInString(*field) > 2000 {
			return fmt.Errorf("%w: profile fields must be at most 2000 characters", ErrInvalidInput)
		}
	}
	for _, field := range []*string{phone, &profile.AlternatePhone, &profile.EmergencyPhone} {
		if field == nil {
			continue
		}
		*field = strings.TrimSpace(*field)
		if *field != "" && !teacherPhonePattern.MatchString(*field) {
			return fmt.Errorf("%w: invalid contact phone", ErrInvalidInput)
		}
	}
	for _, value := range []string{profile.LineURL, profile.FacebookURL, profile.InstagramURL, profile.TikTokURL, profile.YouTubeURL, profile.WebsiteURL} {
		if value == "" {
			continue
		}
		parsed, err := url.ParseRequestURI(value)
		if err != nil || parsed.Hostname() == "" || parsed.User != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") {
			return fmt.Errorf("%w: social links must be valid HTTP or HTTPS URLs", ErrInvalidInput)
		}
	}
	if profile.WorkEmail != "" && !validTeacherEmail(profile.WorkEmail) {
		return fmt.Errorf("%w: invalid contact email", ErrInvalidInput)
	}
	if profile.StartDate != "" {
		if _, err := time.Parse("2006-01-02", profile.StartDate); err != nil {
			return fmt.Errorf("%w: invalid start date", ErrInvalidInput)
		}
	}
	if utf8.RuneCountInString(profile.PostalCode) > 20 {
		return fmt.Errorf("%w: invalid postal code", ErrInvalidInput)
	}
	if len(profile.CertificateImages) > 20 {
		return fmt.Errorf("%w: maximum 20 certificate images allowed", ErrInvalidInput)
	}
	cleanedCerts := make([]string, 0, len(profile.CertificateImages))
	for _, imgPath := range profile.CertificateImages {
		clean := strings.TrimSpace(imgPath)
		if clean == "" {
			continue
		}
		if len(clean) > 300 || strings.Contains(clean, "..") {
			return fmt.Errorf("%w: invalid certificate image path", ErrInvalidInput)
		}
		cleanedCerts = append(cleanedCerts, clean)
	}
	profile.CertificateImages = cleanedCerts
	return nil
}
