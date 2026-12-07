package repository

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

// HealthRepository handles low-level database health checks.
type HealthRepository struct {
	pool *pgxpool.Pool
}

// NewHealthRepository constructs a HealthRepository.
func NewHealthRepository(pool *pgxpool.Pool) *HealthRepository {
	return &HealthRepository{pool: pool}
}

// Ping verifies PostgreSQL connectivity.
func (r *HealthRepository) Ping(ctx context.Context) error {
	if err := r.pool.Ping(ctx); err != nil {
		return fmt.Errorf("postgres ping failed: %w", err)
	}
	return nil
}
