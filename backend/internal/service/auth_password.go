package service

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

const (
	passwordResetTTL = time.Hour
	minPasswordRunes = 8
	maxPasswordBytes = 72
	resetTokenBytes  = 32
)

var (
	// ErrInvalidCredentials is returned when the current password does not match.
	ErrInvalidCredentials = errors.New("current password is incorrect")
	// ErrInvalidResetToken is returned for unknown, used, or expired reset tokens.
	ErrInvalidResetToken = errors.New("invalid or expired password reset token")
)

func validateNewPassword(password string) error {
	if utf8.RuneCountInString(password) < minPasswordRunes {
		return fmt.Errorf("%w: password must be at least %d characters", ErrInvalidInput, minPasswordRunes)
	}
	if len(password) > maxPasswordBytes {
		return fmt.Errorf("%w: password must be at most %d bytes", ErrInvalidInput, maxPasswordBytes)
	}
	return nil
}

func hashPassword(password string) (string, error) {
	hashBytes, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", fmt.Errorf("hash password: %w", err)
	}
	return string(hashBytes), nil
}

func hashResetToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// ChangePassword verifies the current password and stores a new bcrypt hash.
func (s *SchoolService) ChangePassword(ctx context.Context, userID, currentPassword, newPassword string) error {
	if err := validateUUID(userID, "user id"); err != nil {
		return err
	}
	if err := validateNewPassword(newPassword); err != nil {
		return err
	}
	_, currentHash, err := s.repo.GetUserAuthByID(ctx, userID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("%w: user not found", ErrInvalidInput)
		}
		return fmt.Errorf("load user auth: %w", err)
	}
	if err := bcrypt.CompareHashAndPassword([]byte(currentHash), []byte(currentPassword)); err != nil {
		return ErrInvalidCredentials
	}
	newHash, err := hashPassword(newPassword)
	if err != nil {
		return err
	}
	if err := s.repo.UpdateUserPassword(ctx, userID, newHash); err != nil {
		return fmt.Errorf("change password: %w", err)
	}
	log.Printf("password changed: user_id=%s", userID)
	s.auditRepo.Record(ctx, userID, "auth.password_change", "user", &userID, nil)
	return nil
}

// CreatePasswordResetToken issues a single-use reset token for the account that
// owns the email. Unknown emails silently return an empty token so callers never
// leak whether an address exists. The raw token is returned once and only its
// sha256 hash is stored; the value itself is never logged.
func (s *SchoolService) CreatePasswordResetToken(ctx context.Context, email string) (string, error) {
	cleanEmail := strings.TrimSpace(email)
	if cleanEmail == "" {
		return "", fmt.Errorf("%w: email is required", ErrInvalidInput)
	}
	log.Printf("password reset requested: email=%s", cleanEmail)

	userID, err := s.repo.FindUserIDByEmail(ctx, cleanEmail)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", nil // respond as if the email was accepted
		}
		return "", fmt.Errorf("find user by email: %w", err)
	}

	raw := make([]byte, resetTokenBytes)
	if _, err := rand.Read(raw); err != nil {
		return "", fmt.Errorf("generate reset token: %w", err)
	}
	token := hex.EncodeToString(raw)

	if err := s.repo.CreatePasswordResetToken(ctx, userID, hashResetToken(token), time.Now().Add(passwordResetTTL)); err != nil {
		return "", fmt.Errorf("store reset token: %w", err)
	}
	return token, nil
}

// ResetPasswordWithToken consumes a valid reset token and sets a new password.
func (s *SchoolService) ResetPasswordWithToken(ctx context.Context, token, newPassword string) error {
	token = strings.TrimSpace(token)
	if token == "" {
		return fmt.Errorf("%w: token is required", ErrInvalidInput)
	}
	if err := validateNewPassword(newPassword); err != nil {
		return err
	}
	newHash, err := hashPassword(newPassword)
	if err != nil {
		return err
	}
	userID, err := s.repo.ApplyPasswordReset(ctx, hashResetToken(token), newHash, time.Now().UTC())
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrInvalidResetToken
		}
		return fmt.Errorf("apply password reset: %w", err)
	}
	log.Printf("password reset completed: user_id=%s", userID)
	s.auditRepo.Record(ctx, userID, "auth.password_reset", "user", &userID, map[string]any{"source": "token"})
	return nil
}

// AdminSetPassword lets an administrator assign a new password to any account.
func (s *SchoolService) AdminSetPassword(ctx context.Context, actorID, userID, newPassword string) error {
	if err := validateUUID(userID, "user id"); err != nil {
		return err
	}
	if err := validateNewPassword(newPassword); err != nil {
		return err
	}
	if _, err := s.repo.GetUserByID(ctx, userID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("%w: user not found", ErrInvalidInput)
		}
		return fmt.Errorf("get user: %w", err)
	}
	newHash, err := hashPassword(newPassword)
	if err != nil {
		return err
	}
	if err := s.repo.UpdateUserPassword(ctx, userID, newHash); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("%w: user not found", ErrInvalidInput)
		}
		return fmt.Errorf("set user password: %w", err)
	}
	log.Printf("admin set password: actor=%s target=%s", actorID, userID)
	s.auditRepo.Record(ctx, actorID, "user.password_reset", "user", &userID, nil)
	return nil
}
