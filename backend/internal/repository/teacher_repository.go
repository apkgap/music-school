package repository

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
	"music-school-backend/internal/model"
)

func (r *SchoolRepository) GetTeacher(ctx context.Context, id string) (model.TeacherWithProfile, error) {
	const query = `
		SELECT u.id::text, u.username, u.email, u.full_name, u.phone, u.avatar_url,
		       u.role, u.specialty, u.is_active, u.created_at, u.updated_at, p.details
		FROM users u LEFT JOIN teacher_profiles p ON p.user_id = u.id
		WHERE u.id = $1::uuid AND u.role = 'teacher'`
	var result model.TeacherWithProfile
	u := &result.User
	err := r.pool.QueryRow(ctx, query, id).Scan(&u.ID, &u.Username, &u.Email, &u.FullName, &u.Phone,
		&u.AvatarURL, &u.Role, &u.Specialty, &u.IsActive, &u.CreatedAt, &u.UpdatedAt, &result.Profile)
	if err != nil {
		return model.TeacherWithProfile{}, fmt.Errorf("get teacher: %w", err)
	}
	return result, nil
}

func (r *SchoolRepository) BeginTeacherSave(ctx context.Context) (pgx.Tx, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin teacher save: %w", err)
	}
	return tx, nil
}

func (r *SchoolRepository) SaveTeacherUser(ctx context.Context, tx pgx.Tx, id string, req model.UpsertUserRequest) (model.User, error) {
	if id == "" {
		return createUser(ctx, tx, req)
	}
	var userID string
	if err := tx.QueryRow(ctx, "SELECT id::text FROM users WHERE id = $1::uuid AND role = 'teacher' FOR UPDATE", id).Scan(&userID); err != nil {
		return model.User{}, fmt.Errorf("lock teacher: %w", err)
	}
	return updateUser(ctx, tx, id, req)
}

func (r *SchoolRepository) SaveTeacherProfile(ctx context.Context, tx pgx.Tx, id string, profile model.TeacherProfile) error {
	const query = `
		INSERT INTO teacher_profiles (user_id, details) VALUES ($1::uuid, $2::jsonb)
		ON CONFLICT (user_id) DO UPDATE SET details = EXCLUDED.details, updated_at = NOW()`
	if _, err := tx.Exec(ctx, query, id, profile); err != nil {
		return fmt.Errorf("save teacher profile: %w", err)
	}
	return nil
}
