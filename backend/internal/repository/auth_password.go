package repository

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"

	"music-school-backend/internal/model"
)

// GetUserAuthByID fetches a user plus its password_hash by UUID.
func (r *SchoolRepository) GetUserAuthByID(ctx context.Context, id string) (model.User, string, error) {
	const q = `
		SELECT id::text, username, email, password_hash, full_name, phone, avatar_url, role, specialty, is_active, created_at, updated_at
		FROM users
		WHERE id = $1::uuid
	`
	var u model.User
	var passwordHash string
	err := r.pool.QueryRow(ctx, q, id).Scan(
		&u.ID, &u.Username, &u.Email, &passwordHash, &u.FullName, &u.Phone, &u.AvatarURL, &u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt,
	)
	if err != nil {
		return model.User{}, "", fmt.Errorf("get user auth by id: %w", err)
	}
	return u, passwordHash, nil
}

// FindUserIDByEmail returns the user id matching an email (case-insensitive).
func (r *SchoolRepository) FindUserIDByEmail(ctx context.Context, email string) (string, error) {
	var id string
	err := r.pool.QueryRow(ctx, `SELECT id::text FROM users WHERE LOWER(email) = LOWER($1)`, email).Scan(&id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", pgx.ErrNoRows
		}
		return "", fmt.Errorf("find user by email: %w", err)
	}
	return id, nil
}

// UpdateUserPassword stores a new bcrypt hash for the given user.
func (r *SchoolRepository) UpdateUserPassword(ctx context.Context, userID, passwordHash string) error {
	tag, err := r.pool.Exec(ctx, `UPDATE users SET password_hash = $2 WHERE id = $1::uuid`, userID, passwordHash)
	if err != nil {
		return fmt.Errorf("update user password: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// CreatePasswordResetToken stores the sha256 hash of a reset token with an expiry.
func (r *SchoolRepository) CreatePasswordResetToken(ctx context.Context, userID, tokenHash string, expiresAt time.Time) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
		VALUES ($1::uuid, $2, $3::timestamptz)
	`, userID, tokenHash, expiresAt)
	if err != nil {
		return fmt.Errorf("create password reset token: %w", err)
	}
	return nil
}

// ApplyPasswordReset consumes one reset token transactionally: it verifies the
// token is unused and unexpired, sets the new bcrypt hash, marks the token used,
// and revokes all other outstanding tokens for that user. It returns the user id
// that was reset.
func (r *SchoolRepository) ApplyPasswordReset(ctx context.Context, tokenHash, passwordHash string, now time.Time) (string, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return "", fmt.Errorf("begin password reset: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var tokenID, userID string
	err = tx.QueryRow(ctx, `
		SELECT id::text, user_id::text
		FROM password_reset_tokens
		WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2::timestamptz
	`, tokenHash, now).Scan(&tokenID, &userID)
	if err != nil {
		return "", err // pgx.ErrNoRows bubbles up for invalid/expired tokens
	}

	if _, err := tx.Exec(ctx, `UPDATE users SET password_hash = $2 WHERE id = $1::uuid`, userID, passwordHash); err != nil {
		return "", fmt.Errorf("set new password: %w", err)
	}
	if _, err := tx.Exec(ctx, `UPDATE password_reset_tokens SET used_at = $3::timestamptz WHERE id = $1::uuid AND used_at IS NULL`, tokenID, now); err != nil {
		return "", fmt.Errorf("consume reset token: %w", err)
	}
	if _, err := tx.Exec(ctx, `
		UPDATE password_reset_tokens
		SET used_at = $2::timestamptz
		WHERE user_id = $1::uuid AND id <> $3::uuid AND used_at IS NULL
	`, userID, now, tokenID); err != nil {
		return "", fmt.Errorf("revoke other reset tokens: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return "", fmt.Errorf("commit password reset: %w", err)
	}
	return userID, nil
}
