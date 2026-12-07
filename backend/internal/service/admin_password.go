package service

import (
	"context"
	"errors"
	"fmt"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

func (s *SchoolService) SetLocalAdminPassword(ctx context.Context, email string, password []byte) error {
	if !utf8.Valid(password) || utf8.RuneCount(password) < 12 || len(password) > 72 {
		return fmt.Errorf("use at least 12 characters and at most 72 UTF-8 bytes")
	}
	hash, err := bcrypt.GenerateFromPassword(password, bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("could not prepare password")
	}
	err = s.repo.SetAdminPassword(ctx, email, string(hash))
	if errors.Is(err, pgx.ErrNoRows) {
		return fmt.Errorf("no active administrator matches that email")
	}
	if err != nil {
		return fmt.Errorf("could not save administrator password")
	}
	return nil
}
