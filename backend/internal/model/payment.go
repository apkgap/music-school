package model

import "time"

// Payment represents a billing record collected from a student.
type Payment struct {
	ID             string     `json:"id"`
	StudentID      string     `json:"student_id"`
	StudentName    string     `json:"student_name"`
	PackageID      *string    `json:"package_id,omitempty"`
	Amount         float64    `json:"amount"`
	Method         string     `json:"method"`
	Status         string     `json:"status"`
	Description    *string    `json:"description,omitempty"`
	PaidAt         time.Time  `json:"paid_at"`
	RecordedBy     *string    `json:"recorded_by,omitempty"`
	RecordedByName *string    `json:"recorded_by_name,omitempty"`
	VoidedAt       *time.Time `json:"voided_at,omitempty"`
}

// CreatePaymentRequest represents payload to record a payment.
type CreatePaymentRequest struct {
	StudentID   string  `json:"student_id"`
	PackageID   *string `json:"package_id,omitempty"`
	Amount      float64 `json:"amount"`
	Method      string  `json:"method"`
	Description *string `json:"description,omitempty"`
	PaidAt      *string `json:"paid_at,omitempty"` // RFC3339 or YYYY-MM-DD; defaults to now
}

// PaymentListFilter captures the optional GET /api/payments query parameters.
type PaymentListFilter struct {
	StudentID string
	PackageID string
	From      *time.Time // inclusive
	To        *time.Time // exclusive
	Query     string
	Page      int
	Limit     int
}

// PaymentList is the paginated payments payload; Total sums non-voided
// payments and Count is every row matching the filter (voided included).
type PaymentList struct {
	Items []Payment `json:"items"`
	Total float64   `json:"total"`
	Count int64     `json:"count"`
}
