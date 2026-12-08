package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"music-school-backend/internal/model"
)

// HolidayRepository handles PostgreSQL persistence for school holidays.
type HolidayRepository struct {
	pool *pgxpool.Pool
}

// NewHolidayRepository constructs a HolidayRepository.
func NewHolidayRepository(pool *pgxpool.Pool) *HolidayRepository {
	return &HolidayRepository{pool: pool}
}

// List returns holidays ordered by date, optionally bounded by from/to (YYYY-MM-DD, inclusive).
func (r *HolidayRepository) List(ctx context.Context, from, to string) ([]model.Holiday, error) {
	const q = `
		SELECT id::text, TO_CHAR(holiday_date, 'YYYY-MM-DD'), name, note
		FROM holidays
		WHERE ($1 = '' OR holiday_date >= $1::date)
		  AND ($2 = '' OR holiday_date <= $2::date)
		ORDER BY holiday_date ASC
	`
	rows, err := r.pool.Query(ctx, q, from, to)
	if err != nil {
		return nil, fmt.Errorf("list holidays: %w", err)
	}
	defer rows.Close()

	out := make([]model.Holiday, 0)
	for rows.Next() {
		var h model.Holiday
		if err := rows.Scan(&h.ID, &h.HolidayDate, &h.Name, &h.Note); err != nil {
			return nil, fmt.Errorf("scan holiday: %w", err)
		}
		out = append(out, h)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate holiday rows: %w", err)
	}
	return out, nil
}

// Create inserts a holiday; the UNIQUE holiday_date constraint surfaces as a
// 23505 pgx error which handlers map to HTTP 409.
func (r *HolidayRepository) Create(ctx context.Context, req model.UpsertHolidayRequest) (model.Holiday, error) {
	const q = `
		INSERT INTO holidays (holiday_date, name, note)
		VALUES ($1::date, $2, NULLIF($3, ''))
		RETURNING id::text, TO_CHAR(holiday_date, 'YYYY-MM-DD'), name, note
	`
	var h model.Holiday
	err := r.pool.QueryRow(ctx, q, req.HolidayDate, req.Name, strings.TrimSpace(derefString(req.Note))).
		Scan(&h.ID, &h.HolidayDate, &h.Name, &h.Note)
	if err != nil {
		return model.Holiday{}, fmt.Errorf("create holiday: %w", err)
	}
	return h, nil
}

// Update replaces a holiday's fields, keeping the id stable.
func (r *HolidayRepository) Update(ctx context.Context, id string, req model.UpsertHolidayRequest) (model.Holiday, error) {
	const q = `
		UPDATE holidays
		SET holiday_date = $2::date,
		    name = $3,
		    note = NULLIF($4, '')
		WHERE id = $1::uuid
		RETURNING id::text, TO_CHAR(holiday_date, 'YYYY-MM-DD'), name, note
	`
	var h model.Holiday
	err := r.pool.QueryRow(ctx, q, id, req.HolidayDate, req.Name, strings.TrimSpace(derefString(req.Note))).
		Scan(&h.ID, &h.HolidayDate, &h.Name, &h.Note)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.Holiday{}, pgx.ErrNoRows
		}
		return model.Holiday{}, fmt.Errorf("update holiday: %w", err)
	}
	return h, nil
}

// GetByID returns a single holiday; pgx.ErrNoRows when unknown.
func (r *HolidayRepository) GetByID(ctx context.Context, id string) (model.Holiday, error) {
	const q = `
		SELECT id::text, TO_CHAR(holiday_date, 'YYYY-MM-DD'), name, note
		FROM holidays
		WHERE id = $1::uuid
	`
	var h model.Holiday
	err := r.pool.QueryRow(ctx, q, id).Scan(&h.ID, &h.HolidayDate, &h.Name, &h.Note)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.Holiday{}, pgx.ErrNoRows
		}
		return model.Holiday{}, fmt.Errorf("get holiday: %w", err)
	}
	return h, nil
}

// Delete removes a holiday by id.
func (r *HolidayRepository) Delete(ctx context.Context, id string) error {
	tag, err := r.pool.Exec(ctx, `DELETE FROM holidays WHERE id = $1::uuid`, id)
	if err != nil {
		return fmt.Errorf("delete holiday: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// HolidayDates returns the subset of the provided YYYY-MM-DD dates that are marked
// as school holidays. Used to block scheduling lessons on closure days.
func (r *HolidayRepository) HolidayDates(ctx context.Context, dates []string) ([]string, error) {
	if len(dates) == 0 {
		return nil, nil
	}
	const q = `
		SELECT TO_CHAR(holiday_date, 'YYYY-MM-DD')
		FROM holidays
		WHERE holiday_date::text = ANY($1::text[])
		ORDER BY holiday_date ASC
	`
	rows, err := r.pool.Query(ctx, q, dates)
	if err != nil {
		return nil, fmt.Errorf("check holiday dates: %w", err)
	}
	defer rows.Close()

	blocked := make([]string, 0)
	for rows.Next() {
		var d string
		if err := rows.Scan(&d); err != nil {
			return nil, fmt.Errorf("scan holiday date: %w", err)
		}
		blocked = append(blocked, d)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate holiday date rows: %w", err)
	}
	return blocked, nil
}
