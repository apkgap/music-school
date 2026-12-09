package model

import "time"

// TeacherPayout is one compensation record for a teacher covering a pay
// period; sessions/rate/amount are captured at generation time.
type TeacherPayout struct {
	ID             string     `json:"id"`
	TeacherID      string     `json:"teacher_id"`
	TeacherName    string     `json:"teacher_name"`
	PeriodFrom     string     `json:"period_from"` // YYYY-MM-DD
	PeriodTo       string     `json:"period_to"`   // YYYY-MM-DD
	SessionsCount  int        `json:"sessions_count"`
	RatePerSession float64    `json:"rate_per_session"`
	Amount         float64    `json:"amount"`
	TaxRate        float64    `json:"tax_rate"`
	TaxAmount      float64    `json:"tax_amount"`
	NetAmount      float64    `json:"net_amount"`
	Status         string     `json:"status"` // pending | paid | voided
	PaidAt         *time.Time `json:"paid_at,omitempty"`
	Note           *string    `json:"note,omitempty"`
	RecordedBy     *string    `json:"recorded_by,omitempty"`
	RecordedByName *string    `json:"recorded_by_name,omitempty"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
}

// GeneratePayoutsRequest is the body of POST /api/teacher-payouts/generate.
type GeneratePayoutsRequest struct {
	From        string  `json:"from"` // YYYY-MM-DD inclusive
	To          string  `json:"to"`   // YYYY-MM-DD inclusive
	DefaultRate float64 `json:"default_rate"`
}

// UpdatePayoutRequest patches a draft payout: correct its rate, attach a
// note, and/or mark it paid.
type UpdatePayoutRequest struct {
	RatePerSession *float64 `json:"rate_per_session,omitempty"`
	TaxRate        *float64 `json:"tax_rate,omitempty"`
	Note           *string  `json:"note,omitempty"`
	MarkPaid       *bool    `json:"mark_paid,omitempty"`
}

// PayoutWithholdingRow is one teacher's aggregated ภ.ง.ด.3 line for a month.
type PayoutWithholdingRow struct {
	TeacherID   string  `json:"teacher_id"`
	TeacherName string  `json:"teacher_name"`
	PayoutCount int     `json:"payout_count"`
	Gross       float64 `json:"gross"`
	Tax         float64 `json:"tax"`
	Net         float64 `json:"net"`
}

// PayoutListFilter captures the optional GET /api/teacher-payouts params.
type PayoutListFilter struct {
	TeacherID string
	Status    string
	From      *time.Time // payout period overlaps window start (inclusive)
	To        *time.Time // payout period overlaps window end (exclusive)
	Page      int
	Limit     int
}

// PayoutList is the paginated payouts payload; Total sums non-voided
// amounts and Count is every row matching the filter.
type PayoutList struct {
	Items []TeacherPayout `json:"items"`
	Total float64         `json:"total"`
	Count int64           `json:"count"`
}
