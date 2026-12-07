package service

import (
	"context"

	"music-school-backend/internal/repository"
)

// HealthService orchestrates system health checks.
type HealthService struct {
	repo *repository.HealthRepository
}

// NewHealthService constructs a HealthService.
func NewHealthService(repo *repository.HealthRepository) *HealthService {
	return &HealthService{repo: repo}
}

// CheckDatabase verifies the database connection is alive.
func (s *HealthService) CheckDatabase(ctx context.Context) error {
	return s.repo.Ping(ctx)
}
