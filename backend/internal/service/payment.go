package service

import (
	"context"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

var validPaymentMethods = map[string]bool{
	"cash":     true,
	"transfer": true,
	"card":     true,
	"other":    true,
}

// PaymentService implements billing rules for payments.
type PaymentService struct {
	repo      *repository.PaymentRepository
	auditRepo *repository.AuditRepository
}

// NewPaymentService constructs a PaymentService.
func NewPaymentService(repo *repository.PaymentRepository, auditRepo *repository.AuditRepository) *PaymentService {
	return &PaymentService{repo: repo, auditRepo: auditRepo}
}

// List returns payments with student/package/date/text filters plus the
// non-voided running total.
func (s *PaymentService) List(ctx context.Context, studentID, packageID, from, to, query, page, limit string) (model.PaymentList, error) {
	pageNum, err := parsePage(page)
	if err != nil {
		return model.PaymentList{}, err
	}
	limitNum, err := parseLimit(limit, defaultPageLimit, maxPageLimit)
	if err != nil {
		return model.PaymentList{}, err
	}
	if err := validateUUIDOrEmpty(studentID, "student_id"); err != nil {
		return model.PaymentList{}, err
	}
	if err := validateUUIDOrEmpty(packageID, "package_id"); err != nil {
		return model.PaymentList{}, err
	}

	filter := model.PaymentListFilter{
		StudentID: strings.TrimSpace(studentID),
		PackageID: strings.TrimSpace(packageID),
		Query:     strings.TrimSpace(query),
		Page:      pageNum,
		Limit:     limitNum,
	}
	if raw := strings.TrimSpace(from); raw != "" {
		parsed, err := time.Parse("2006-01-02", raw)
		if err != nil {
			return model.PaymentList{}, fmt.Errorf("%w: from must be YYYY-MM-DD", ErrInvalidInput)
		}
		filter.From = &parsed
	}
	if raw := strings.TrimSpace(to); raw != "" {
		parsed, err := time.Parse("2006-01-02", raw)
		if err != nil {
			return model.PaymentList{}, fmt.Errorf("%w: to must be YYYY-MM-DD", ErrInvalidInput)
		}
		end := parsed.AddDate(0, 0, 1)
		filter.To = &end
	}
	if filter.From != nil && filter.To != nil && !filter.To.After(*filter.From) {
		return model.PaymentList{}, fmt.Errorf("%w: to must not be before from", ErrInvalidInput)
	}

	items, err := s.repo.List(ctx, filter)
	if err != nil {
		return model.PaymentList{}, fmt.Errorf("list payments: %w", err)
	}
	total, err := s.repo.SumPaid(ctx, filter)
	if err != nil {
		return model.PaymentList{}, fmt.Errorf("sum payments: %w", err)
	}
	count, err := s.repo.CountAll(ctx, filter)
	if err != nil {
		return model.PaymentList{}, fmt.Errorf("count payments: %w", err)
	}
	return model.PaymentList{Items: items, Total: total, Count: count}, nil
}

// Create records a new payment for a student and writes an audit entry.
func (s *PaymentService) Create(ctx context.Context, actorID string, req model.CreatePaymentRequest) (model.Payment, error) {
	if err := validateUUID(req.StudentID, "student_id"); err != nil {
		return model.Payment{}, err
	}
	if req.PackageID != nil && strings.TrimSpace(*req.PackageID) != "" {
		if err := validateUUID(*req.PackageID, "package_id"); err != nil {
			return model.Payment{}, err
		}
	}
	if req.Amount <= 0 {
		return model.Payment{}, fmt.Errorf("%w: amount must be positive", ErrInvalidInput)
	}
	req.Method = strings.ToLower(strings.TrimSpace(req.Method))
	if req.Method == "" {
		req.Method = "cash"
	}
	if !validPaymentMethods[req.Method] {
		return model.Payment{}, fmt.Errorf("%w: method must be one of cash, transfer, card, other", ErrInvalidInput)
	}

	role, err := s.repo.GetUserRole(ctx, req.StudentID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return model.Payment{}, fmt.Errorf("%w: student not found", ErrInvalidInput)
		}
		return model.Payment{}, fmt.Errorf("resolve student role: %w", err)
	}
	if role != "student" {
		return model.Payment{}, fmt.Errorf("%w: payments can only be recorded for students", ErrInvalidInput)
	}

	var paidAt any
	if req.PaidAt != nil && strings.TrimSpace(*req.PaidAt) != "" {
		parsed, err := parseDateValue(*req.PaidAt)
		if err != nil {
			return model.Payment{}, err
		}
		paidAt = parsed
	}

	created, err := s.repo.Create(ctx, req, paidAt, actorID)
	if err != nil {
		return model.Payment{}, fmt.Errorf("create payment: %w", err)
	}
	s.auditRepo.Record(ctx, actorID, "payment.create", "payment", &created.ID, map[string]any{
		"student_id": created.StudentID,
		"package_id": created.PackageID,
		"amount":     created.Amount,
		"method":     created.Method,
	})
	return created, nil
}

// Void soft-deletes a payment and writes an audit entry.
func (s *PaymentService) Void(ctx context.Context, actorID, id string) (model.Payment, error) {
	if err := validateUUID(id, "payment id"); err != nil {
		return model.Payment{}, err
	}
	voided, err := s.repo.Void(ctx, id)
	if err != nil {
		return model.Payment{}, fmt.Errorf("void payment: %w", err)
	}
	log.Printf("payment voided: id=%s by=%s", voided.ID, actorID)
	s.auditRepo.Record(ctx, actorID, "payment.void", "payment", &voided.ID, map[string]any{
		"student_id": voided.StudentID,
		"amount":     voided.Amount,
	})
	return voided, nil
}

func validateUUIDOrEmpty(id, field string) error {
	if strings.TrimSpace(id) == "" {
		return nil
	}
	return validateUUID(id, field)
}
