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

// ErrPaymentNotFound signals that no payment row exists for the given id.
var ErrPaymentNotFound = errors.New("payment not found")

// PaymentRepository handles PostgreSQL persistence for billing payments.
type PaymentRepository struct {
	pool *pgxpool.Pool
}

// NewPaymentRepository constructs a PaymentRepository.
func NewPaymentRepository(pool *pgxpool.Pool) *PaymentRepository {
	return &PaymentRepository{pool: pool}
}

const paymentSelect = `
	SELECT
		p.id::text,
		p.student_id::text,
		st.full_name,
		p.package_id::text,
		p.amount::float8,
		p.method,
		p.status,
		p.description,
		p.paid_at,
		p.recorded_by::text,
		rb.full_name,
		p.voided_at
	FROM payments p
	JOIN users st ON st.id = p.student_id
	LEFT JOIN users rb ON rb.id = p.recorded_by
`

func scanPayment(scan func(dest ...any) error) (model.Payment, error) {
	var p model.Payment
	err := scan(
		&p.ID, &p.StudentID, &p.StudentName, &p.PackageID, &p.Amount, &p.Method,
		&p.Status, &p.Description, &p.PaidAt, &p.RecordedBy, &p.RecordedByName, &p.VoidedAt,
	)
	if err != nil {
		return model.Payment{}, fmt.Errorf("scan payment: %w", err)
	}
	return p, nil
}

// List returns a page of payments matching the filter (voided rows included).
func (r *PaymentRepository) List(ctx context.Context, f model.PaymentListFilter) ([]model.Payment, error) {
	q := paymentSelect + `
		WHERE ($1 = '' OR p.student_id::text = $1)
		  AND ($2 = '' OR p.package_id::text = $2)
		  AND ($3::timestamptz IS NULL OR p.paid_at >= $3::timestamptz)
		  AND ($4::timestamptz IS NULL OR p.paid_at < $4::timestamptz)
		  AND ($5 = '' OR st.full_name ILIKE '%' || $5 || '%' OR st.email ILIKE '%' || $5 || '%')
		ORDER BY p.paid_at DESC, p.created_at DESC
		LIMIT $6 OFFSET $7
	`
	rows, err := r.pool.Query(ctx, q, f.StudentID, f.PackageID, f.From, f.To, f.Query, f.Limit, (f.Page-1)*f.Limit)
	if err != nil {
		return nil, fmt.Errorf("list payments: %w", err)
	}
	defer rows.Close()

	out := make([]model.Payment, 0)
	for rows.Next() {
		p, err := scanPayment(rows.Scan)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate payment rows: %w", err)
	}
	return out, nil
}

// CountAll returns every payment row matching the filter, voided included,
// so list pages can show an accurate total page count.
func (r *PaymentRepository) CountAll(ctx context.Context, f model.PaymentListFilter) (int64, error) {
	const q = `
		SELECT COUNT(*)
		FROM payments p
		JOIN users st ON st.id = p.student_id
		WHERE ($1 = '' OR p.student_id::text = $1)
		  AND ($2 = '' OR p.package_id::text = $2)
		  AND ($3::timestamptz IS NULL OR p.paid_at >= $3::timestamptz)
		  AND ($4::timestamptz IS NULL OR p.paid_at < $4::timestamptz)
		  AND ($5 = '' OR st.full_name ILIKE '%' || $5 || '%' OR st.email ILIKE '%' || $5 || '%')
	`
	var total int64
	if err := r.pool.QueryRow(ctx, q, f.StudentID, f.PackageID, f.From, f.To, f.Query).Scan(&total); err != nil {
		return 0, fmt.Errorf("count payments: %w", err)
	}
	return total, nil
}

// SumPaid returns the total amount of non-voided payments matching the same filters.
func (r *PaymentRepository) SumPaid(ctx context.Context, f model.PaymentListFilter) (float64, error) {
	const q = `
		SELECT COALESCE(SUM(p.amount)::float8, 0)
		FROM payments p
		JOIN users st ON st.id = p.student_id
		WHERE ($1 = '' OR p.student_id::text = $1)
		  AND ($2 = '' OR p.package_id::text = $2)
		  AND ($3::timestamptz IS NULL OR p.paid_at >= $3::timestamptz)
		  AND ($4::timestamptz IS NULL OR p.paid_at < $4::timestamptz)
		  AND ($5 = '' OR st.full_name ILIKE '%' || $5 || '%' OR st.email ILIKE '%' || $5 || '%')
		  AND p.status <> 'voided'
	`
	var total float64
	if err := r.pool.QueryRow(ctx, q, f.StudentID, f.PackageID, f.From, f.To, f.Query).Scan(&total); err != nil {
		return 0, fmt.Errorf("sum payments: %w", err)
	}
	return total, nil
}

// Create inserts a new paid payment row and returns it with joined names.
func (r *PaymentRepository) Create(ctx context.Context, req model.CreatePaymentRequest, paidAt any, recordedBy string) (model.Payment, error) {
	const q = `
		WITH inserted AS (
			INSERT INTO payments (student_id, package_id, amount, method, description, status, paid_at, recorded_by)
			VALUES (
				$1::uuid,
				NULLIF($2, '')::uuid,
				$3,
				$4,
				NULLIF($5, ''),
				'paid',
				COALESCE($6::timestamptz, NOW()),
				NULLIF($7, '')::uuid
			)
			RETURNING *
		)
		SELECT
			i.id::text,
			i.student_id::text,
			st.full_name,
			i.package_id::text,
			i.amount::float8,
			i.method,
			i.status,
			i.description,
			i.paid_at,
			i.recorded_by::text,
			rb.full_name,
			i.voided_at
		FROM inserted i
		JOIN users st ON st.id = i.student_id
		LEFT JOIN users rb ON rb.id = i.recorded_by
	`
	row := r.pool.QueryRow(ctx, q,
		req.StudentID,
		packageIDText(req.PackageID),
		req.Amount,
		req.Method,
		strings.TrimSpace(derefString(req.Description)),
		paidAt,
		recordedBy,
	)
	return scanPayment(row.Scan)
}

// GetByID returns a single payment with joined names.
func (r *PaymentRepository) GetByID(ctx context.Context, id string) (model.Payment, error) {
	row := r.pool.QueryRow(ctx, paymentSelect+` WHERE p.id = $1::uuid`, id)
	return scanPayment(row.Scan)
}

// Void soft-deletes a payment by marking it voided with the current timestamp.
func (r *PaymentRepository) Void(ctx context.Context, id string) (model.Payment, error) {
	tag, err := r.pool.Exec(ctx, `
		UPDATE payments
		SET status = 'voided', voided_at = NOW()
		WHERE id = $1::uuid AND status = 'paid'
	`, id)
	if err != nil {
		return model.Payment{}, fmt.Errorf("void payment: %w", err)
	}
	if tag.RowsAffected() == 0 {
		var exists bool
		if err := r.pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM payments WHERE id = $1::uuid)`, id).Scan(&exists); err != nil {
			return model.Payment{}, fmt.Errorf("check payment existence: %w", err)
		}
		if !exists {
			return model.Payment{}, ErrPaymentNotFound
		}
		return model.Payment{}, fmt.Errorf("%w: payment is already voided", ErrConflict)
	}
	return r.GetByID(ctx, id)
}

// GetUserRole returns the role of a user id; pgx.ErrNoRows when the user is unknown.
func (r *PaymentRepository) GetUserRole(ctx context.Context, id string) (string, error) {
	var role string
	if err := r.pool.QueryRow(ctx, `SELECT role FROM users WHERE id = $1::uuid`, id).Scan(&role); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", pgx.ErrNoRows
		}
		return "", fmt.Errorf("get user role: %w", err)
	}
	return role, nil
}

func packageIDText(packageID *string) string {
	if packageID == nil {
		return ""
	}
	return strings.TrimSpace(*packageID)
}

func derefString(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}
