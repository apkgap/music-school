package repository

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"music-school-backend/internal/model"
)

// ErrPayoutNotFound signals that no teacher_payouts row exists for an id.
var ErrPayoutNotFound = errors.New("teacher payout not found")

// PayoutRepository handles PostgreSQL persistence for teacher payouts.
type PayoutRepository struct {
	pool *pgxpool.Pool
}

// NewPayoutRepository constructs a PayoutRepository.
func NewPayoutRepository(pool *pgxpool.Pool) *PayoutRepository {
	return &PayoutRepository{pool: pool}
}

const payoutSelect = `
	SELECT
		tp.id::text,
		tp.teacher_id::text,
		t.full_name,
		to_char(tp.period_from, 'YYYY-MM-DD'),
		to_char(tp.period_to, 'YYYY-MM-DD'),
		tp.sessions_count,
		tp.rate_per_session::float8,
		tp.amount::float8,
		tp.tax_rate::float8,
		tp.tax_amount::float8,
		tp.net_amount::float8,
		tp.status,
		tp.paid_at,
		tp.note,
		tp.recorded_by::text,
		rb.full_name,
		tp.created_at,
		tp.updated_at
	FROM teacher_payouts tp
	JOIN users t ON t.id = tp.teacher_id
	LEFT JOIN users rb ON rb.id = tp.recorded_by
`

const payoutWhere = `
	WHERE ($1 = '' OR tp.teacher_id::text = $1)
	  AND ($2 = '' OR tp.status = $2)
	  AND ($3::date IS NULL OR tp.period_to >= $3::date)
	  AND ($4::date IS NULL OR tp.period_from < $4::date)
`

func scanPayout(scan func(dest ...any) error) (model.TeacherPayout, error) {
	var p model.TeacherPayout
	err := scan(
		&p.ID, &p.TeacherID, &p.TeacherName, &p.PeriodFrom, &p.PeriodTo,
		&p.SessionsCount, &p.RatePerSession, &p.Amount,
		&p.TaxRate, &p.TaxAmount, &p.NetAmount, &p.Status,
		&p.PaidAt, &p.Note, &p.RecordedBy, &p.RecordedByName,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		return model.TeacherPayout{}, fmt.Errorf("scan payout: %w", err)
	}
	return p, nil
}

// payoutFilterArgs converts a filter into the positional args shared by
// List/CountAll/SumPaid.
func payoutFilterArgs(f model.PayoutListFilter) []any {
	return []any{f.TeacherID, f.Status, f.From, f.To}
}

// List returns a page of payouts matching the filter.
func (r *PayoutRepository) List(ctx context.Context, f model.PayoutListFilter) ([]model.TeacherPayout, error) {
	q := payoutSelect + payoutWhere + `
		ORDER BY tp.period_to DESC, t.full_name ASC
		LIMIT $5 OFFSET $6
	`
	rows, err := r.pool.Query(ctx, q, append(payoutFilterArgs(f), f.Limit, (f.Page-1)*f.Limit)...)
	if err != nil {
		return nil, fmt.Errorf("list payouts: %w", err)
	}
	defer rows.Close()

	out := make([]model.TeacherPayout, 0)
	for rows.Next() {
		p, err := scanPayout(rows.Scan)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate payout rows: %w", err)
	}
	return out, nil
}

// CountAll returns every payout row matching the filter, voided included.
func (r *PayoutRepository) CountAll(ctx context.Context, f model.PayoutListFilter) (int64, error) {
	const q = `SELECT COUNT(*) FROM teacher_payouts tp` + payoutWhere
	var total int64
	if err := r.pool.QueryRow(ctx, q, payoutFilterArgs(f)...).Scan(&total); err != nil {
		return 0, fmt.Errorf("count payouts: %w", err)
	}
	return total, nil
}

// SumPaid returns the total amount of non-voided payouts matching the filter.
func (r *PayoutRepository) SumPaid(ctx context.Context, f model.PayoutListFilter) (float64, error) {
	const q = `
		SELECT COALESCE(SUM(tp.amount)::float8, 0)
		FROM teacher_payouts tp
	` + payoutWhere + ` AND tp.status <> 'voided'
	`
	var total float64
	if err := r.pool.QueryRow(ctx, q, payoutFilterArgs(f)...).Scan(&total); err != nil {
		return 0, fmt.Errorf("sum payouts: %w", err)
	}
	return total, nil
}

// TeacherSessions is one aggregated row of attended sessions per teacher.
type TeacherSessions struct {
	TeacherID string
	Name      string
	Sessions  int
}

// CountAttendance aggregates present+late attendance rows whose schedule
// date falls in [from, to] for every active teacher.
func (r *PayoutRepository) CountAttendance(ctx context.Context, from, to time.Time) ([]TeacherSessions, error) {
	const q = `
		SELECT
			a.teacher_id::text,
			MAX(u.full_name),
			COUNT(*)::int
		FROM attendance_logs a
		JOIN schedules s ON s.id = a.schedule_id
		JOIN users u ON u.id = a.teacher_id AND u.role = 'teacher' AND u.is_active
		WHERE a.status IN ('present', 'late')
		  AND s.scheduled_date >= $1::date
		  AND s.scheduled_date < $2::date
		GROUP BY a.teacher_id
		ORDER BY 3 DESC, 2 ASC
	`
	rows, err := r.pool.Query(ctx, q, from.Format("2006-01-02"), to.AddDate(0, 0, 1).Format("2006-01-02"))
	if err != nil {
		return nil, fmt.Errorf("count teacher attendance: %w", err)
	}
	defer rows.Close()

	out := make([]TeacherSessions, 0)
	for rows.Next() {
		var ts TeacherSessions
		if err := rows.Scan(&ts.TeacherID, &ts.Name, &ts.Sessions); err != nil {
			return nil, fmt.Errorf("scan teacher sessions: %w", err)
		}
		out = append(out, ts)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate teacher session rows: %w", err)
	}
	return out, nil
}

// PayoutRate carries a teacher's last agreed per-session rate and withholding
// tax percentage so regenerated drafts inherit the previously agreed terms.
type PayoutRate struct {
	Rate    float64
	TaxRate float64
}

// LatestRates returns each teacher's most recent non-voided per-session rate
// and tax rate so regenerated drafts keep the previously agreed terms.
func (r *PayoutRepository) LatestRates(ctx context.Context) (map[string]PayoutRate, error) {
	const q = `
		SELECT DISTINCT ON (teacher_id) teacher_id::text,
		       rate_per_session::float8, tax_rate::float8
		FROM teacher_payouts
		WHERE status <> 'voided'
		ORDER BY teacher_id, period_to DESC, updated_at DESC
	`
	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("latest payout rates: %w", err)
	}
	defer rows.Close()

	out := make(map[string]PayoutRate)
	for rows.Next() {
		var id string
		var pr PayoutRate
		if err := rows.Scan(&id, &pr.Rate, &pr.TaxRate); err != nil {
			return nil, fmt.Errorf("scan latest payout rate: %w", err)
		}
		out[id] = pr
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate latest payout rates: %w", err)
	}
	return out, nil
}

// ListWithholding aggregates non-voided payouts whose period ends within the
// given calendar month into one ภ.ง.ด.3 line per teacher.
func (r *PayoutRepository) ListWithholding(ctx context.Context, monthStart, monthEnd time.Time) ([]model.PayoutWithholdingRow, error) {
	const q = `
		SELECT
			tp.teacher_id::text,
			t.full_name,
			COUNT(*)::int,
			COALESCE(SUM(tp.amount)::float8, 0),
			COALESCE(SUM(tp.tax_amount)::float8, 0),
			COALESCE(SUM(tp.net_amount)::float8, 0)
		FROM teacher_payouts tp
		JOIN users t ON t.id = tp.teacher_id
		WHERE tp.status <> 'voided'
		  AND tp.period_to >= $1::date
		  AND tp.period_to < $2::date
		GROUP BY tp.teacher_id, t.full_name
		ORDER BY t.full_name
	`
	rows, err := r.pool.Query(ctx, q, monthStart.Format("2006-01-02"), monthEnd.Format("2006-01-02"))
	if err != nil {
		return nil, fmt.Errorf("list payout withholding: %w", err)
	}
	defer rows.Close()

	out := make([]model.PayoutWithholdingRow, 0)
	for rows.Next() {
		var row model.PayoutWithholdingRow
		if err := rows.Scan(&row.TeacherID, &row.TeacherName, &row.PayoutCount, &row.Gross, &row.Tax, &row.Net); err != nil {
			return nil, fmt.Errorf("scan withholding row: %w", err)
		}
		out = append(out, row)
	}
	return out, rows.Err()
}

// UpsertDraft inserts a pending payout or refreshes an existing pending row
// for the same teacher/period; paid or voided rows are never touched.
func (r *PayoutRepository) UpsertDraft(ctx context.Context, teacherID string, from, to time.Time, sessions int, rate, taxRate float64, recordedBy string) (model.TeacherPayout, bool, error) {
	const q = `
		INSERT INTO teacher_payouts (
			teacher_id, period_from, period_to, sessions_count,
			rate_per_session, amount, tax_rate, tax_amount, net_amount,
			status, recorded_by
		) VALUES (
			$1::uuid, $2::date, $3::date, $4::int, $5::numeric,
			ROUND($4::int * $5::numeric, 2),
			$6::numeric,
			ROUND(ROUND($4::int * $5::numeric, 2) * $6::numeric / 100, 2),
			ROUND($4::int * $5::numeric, 2) - ROUND(ROUND($4::int * $5::numeric, 2) * $6::numeric / 100, 2),
			'pending', NULLIF($7, '')::uuid
		)
		ON CONFLICT (teacher_id, period_from, period_to) DO UPDATE
		SET sessions_count = EXCLUDED.sessions_count,
		    rate_per_session = EXCLUDED.rate_per_session,
		    amount = EXCLUDED.amount,
		    tax_rate = EXCLUDED.tax_rate,
		    tax_amount = EXCLUDED.tax_amount,
		    net_amount = EXCLUDED.net_amount,
		    updated_at = NOW()
		WHERE teacher_payouts.status = 'pending'
		RETURNING (xmax = 0) AS is_new
	`
	var isNew bool
	err := r.pool.QueryRow(ctx, q, teacherID,
		from.Format("2006-01-02"), to.Format("2006-01-02"), sessions, rate, taxRate, recordedBy,
	).Scan(&isNew)
	if errors.Is(err, pgx.ErrNoRows) {
		// Conflict hit a paid/voided row: leave history untouched.
		existing, getErr := r.GetByPeriod(ctx, teacherID, from, to)
		return existing, false, getErr
	}
	if err != nil {
		return model.TeacherPayout{}, false, fmt.Errorf("upsert payout draft: %w", err)
	}
	created, err := r.GetByPeriod(ctx, teacherID, from, to)
	return created, isNew, err
}

// GetByPeriod returns the payout row for a teacher and exact period.
func (r *PayoutRepository) GetByPeriod(ctx context.Context, teacherID string, from, to time.Time) (model.TeacherPayout, error) {
	row := r.pool.QueryRow(ctx, payoutSelect+`
		WHERE tp.teacher_id = $1::uuid AND tp.period_from = $2::date AND tp.period_to = $3::date
	`, teacherID, from.Format("2006-01-02"), to.Format("2006-01-02"))
	p, err := scanPayout(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.TeacherPayout{}, ErrPayoutNotFound
	}
	return p, err
}

// GetByID returns a single payout with joined names.
func (r *PayoutRepository) GetByID(ctx context.Context, id string) (model.TeacherPayout, error) {
	row := r.pool.QueryRow(ctx, payoutSelect+` WHERE tp.id = $1::uuid`, id)
	p, err := scanPayout(row.Scan)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.TeacherPayout{}, ErrPayoutNotFound
	}
	return p, err
}

// UpdateDraft adjusts the rate, withholding tax rate and/or note of a
// pending payout, recomputing amount/tax/net from the stored session count.
func (r *PayoutRepository) UpdateDraft(ctx context.Context, id string, rate, taxRate *float64, note *string) (model.TeacherPayout, error) {
	const q = `
		UPDATE teacher_payouts
		SET rate_per_session = COALESCE($2::numeric, rate_per_session),
		    amount = CASE WHEN $2::numeric IS NULL THEN amount
		                  ELSE ROUND(sessions_count * $2::numeric, 2) END,
		    tax_rate = COALESCE($4::numeric, tax_rate),
		    tax_amount = ROUND(CASE WHEN $2::numeric IS NULL THEN amount
		                            ELSE ROUND(sessions_count * $2::numeric, 2) END
		                     * COALESCE($4::numeric, tax_rate) / 100, 2),
		    net_amount = (CASE WHEN $2::numeric IS NULL THEN amount
		                       ELSE ROUND(sessions_count * $2::numeric, 2) END)
		                 - ROUND(CASE WHEN $2::numeric IS NULL THEN amount
		                              ELSE ROUND(sessions_count * $2::numeric, 2) END
		                       * COALESCE($4::numeric, tax_rate) / 100, 2),
		    note = COALESCE($3, note),
		    updated_at = NOW()
		WHERE id = $1::uuid AND status = 'pending'
		RETURNING id::text
	`
	var updatedID string
	err := r.pool.QueryRow(ctx, q, id, rate, note, taxRate).Scan(&updatedID)
	if errors.Is(err, pgx.ErrNoRows) {
		current, getErr := r.GetByID(ctx, id)
		if getErr != nil {
			return model.TeacherPayout{}, getErr
		}
		return current, fmt.Errorf("%w: payout already paid or voided", ErrConflict)
	}
	if err != nil {
		return model.TeacherPayout{}, fmt.Errorf("update payout draft: %w", err)
	}
	return r.GetByID(ctx, id)
}

// MarkPaid finalises a pending payout and stamps the payment time.
func (r *PayoutRepository) MarkPaid(ctx context.Context, id string, note *string) (model.TeacherPayout, error) {
	const q = `
		UPDATE teacher_payouts
		SET status = 'paid', paid_at = NOW(),
		    note = COALESCE($2, note),
		    updated_at = NOW()
		WHERE id = $1::uuid AND status = 'pending'
		RETURNING id::text
	`
	var updatedID string
	err := r.pool.QueryRow(ctx, q, id, note).Scan(&updatedID)
	if errors.Is(err, pgx.ErrNoRows) {
		current, getErr := r.GetByID(ctx, id)
		if getErr != nil {
			return model.TeacherPayout{}, getErr
		}
		return current, fmt.Errorf("%w: payout is not pending", ErrConflict)
	}
	if err != nil {
		return model.TeacherPayout{}, fmt.Errorf("mark payout paid: %w", err)
	}
	return r.GetByID(ctx, id)
}

// Void soft-deletes a payout regardless of prior pending/paid state.
func (r *PayoutRepository) Void(ctx context.Context, id string) (model.TeacherPayout, error) {
	tag, err := r.pool.Exec(ctx, `
		UPDATE teacher_payouts
		SET status = 'voided', updated_at = NOW()
		WHERE id = $1::uuid AND status <> 'voided'
	`, id)
	if err != nil {
		return model.TeacherPayout{}, fmt.Errorf("void payout: %w", err)
	}
	if tag.RowsAffected() == 0 {
		if _, getErr := r.GetByID(ctx, id); getErr != nil {
			return model.TeacherPayout{}, getErr
		}
		return model.TeacherPayout{}, fmt.Errorf("%w: payout is already voided", ErrConflict)
	}
	return r.GetByID(ctx, id)
}
