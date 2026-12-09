package service

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"time"

	"music-school-backend/internal/model"
	"music-school-backend/internal/repository"
)

// PayoutService implements teacher compensation rules: generating drafts
// from attendance, editing rates while pending, and paid/voided transitions.
type PayoutService struct {
	repo      *repository.PayoutRepository
	auditRepo *repository.AuditRepository
}

// NewPayoutService constructs a PayoutService.
func NewPayoutService(repo *repository.PayoutRepository, auditRepo *repository.AuditRepository) *PayoutService {
	return &PayoutService{repo: repo, auditRepo: auditRepo}
}

// defaultPayoutTaxRate is the statutory withholding percentage for teacher
// compensation paid as freelance service income (จ้างทำของ 40(2)).
const defaultPayoutTaxRate = 3.0

// List returns payouts for the requested window; teachers always see only
// their own rows regardless of the teacher_id parameter.
func (s *PayoutService) List(ctx context.Context, requesterID, role, teacherID, status, from, to, page, limit string) (model.PayoutList, error) {
	pageNum, err := parsePage(page)
	if err != nil {
		return model.PayoutList{}, err
	}
	limitNum, err := parseLimit(limit, defaultPageLimit, maxPageLimit)
	if err != nil {
		return model.PayoutList{}, err
	}
	if role == "teacher" {
		teacherID = requesterID
	} else if err := validateUUIDOrEmpty(teacherID, "teacher_id"); err != nil {
		return model.PayoutList{}, err
	}
	status = strings.TrimSpace(strings.ToLower(status))
	if status != "" && status != "pending" && status != "paid" && status != "voided" {
		return model.PayoutList{}, fmt.Errorf("%w: status must be pending, paid, or voided", ErrInvalidInput)
	}

	filter := model.PayoutListFilter{
		TeacherID: strings.TrimSpace(teacherID),
		Status:    status,
		Page:      pageNum,
		Limit:     limitNum,
	}
	if raw := strings.TrimSpace(from); raw != "" {
		parsed, err := time.Parse("2006-01-02", raw)
		if err != nil {
			return model.PayoutList{}, fmt.Errorf("%w: from must be YYYY-MM-DD", ErrInvalidInput)
		}
		filter.From = &parsed
	}
	if raw := strings.TrimSpace(to); raw != "" {
		parsed, err := time.Parse("2006-01-02", raw)
		if err != nil {
			return model.PayoutList{}, fmt.Errorf("%w: to must be YYYY-MM-DD", ErrInvalidInput)
		}
		end := parsed.AddDate(0, 0, 1)
		filter.To = &end
	}
	if filter.From != nil && filter.To != nil && !filter.To.After(*filter.From) {
		return model.PayoutList{}, fmt.Errorf("%w: to must not be before from", ErrInvalidInput)
	}

	items, err := s.repo.List(ctx, filter)
	if err != nil {
		return model.PayoutList{}, fmt.Errorf("list payouts: %w", err)
	}
	total, err := s.repo.SumPaid(ctx, filter)
	if err != nil {
		return model.PayoutList{}, fmt.Errorf("sum payouts: %w", err)
	}
	count, err := s.repo.CountAll(ctx, filter)
	if err != nil {
		return model.PayoutList{}, fmt.Errorf("count payouts: %w", err)
	}
	return model.PayoutList{Items: items, Total: total, Count: count}, nil
}

// Generate aggregates attended sessions (present + late) per active teacher
// over the period and upserts pending payouts, keeping each teacher's last
// agreed rate when one exists. Paid/voided rows are never overwritten.
func (s *PayoutService) Generate(ctx context.Context, actorID string, req model.GeneratePayoutsRequest) ([]model.TeacherPayout, error) {
	from, err := parseDateValue(req.From)
	if err != nil {
		return nil, fmt.Errorf("%w: from must be YYYY-MM-DD", ErrInvalidInput)
	}
	to, err := parseDateValue(req.To)
	if err != nil {
		return nil, fmt.Errorf("%w: to must be YYYY-MM-DD", ErrInvalidInput)
	}
	if to.Before(from) {
		return nil, fmt.Errorf("%w: to must not be before from", ErrInvalidInput)
	}
	if req.DefaultRate < 0 {
		return nil, fmt.Errorf("%w: default_rate must not be negative", ErrInvalidInput)
	}

	counts, err := s.repo.CountAttendance(ctx, from, to)
	if err != nil {
		return nil, fmt.Errorf("aggregate attendance: %w", err)
	}
	rates, err := s.repo.LatestRates(ctx)
	if err != nil {
		return nil, fmt.Errorf("load latest rates: %w", err)
	}

	out := make([]model.TeacherPayout, 0, len(counts))
	for _, c := range counts {
		rate, taxRate := req.DefaultRate, defaultPayoutTaxRate
		if prev, ok := rates[c.TeacherID]; ok {
			rate = prev.Rate
			taxRate = prev.TaxRate
		}
		p, _, err := s.repo.UpsertDraft(ctx, c.TeacherID, from, to, c.Sessions, rate, taxRate, actorID)
		if err != nil {
			return out, fmt.Errorf("generate payout for %s: %w", c.Name, err)
		}
		out = append(out, p)
	}

	s.auditRepo.Record(ctx, actorID, "payout.generate", "teacher_payout", nil, map[string]any{
		"from":  from.Format("2006-01-02"),
		"to":    to.Format("2006-01-02"),
		"rows":  len(out),
		"total": len(counts),
	})
	return out, nil
}

// Update patches a pending payout (rate/note) and optionally marks it paid.
func (s *PayoutService) Update(ctx context.Context, actorID, id string, req model.UpdatePayoutRequest) (model.TeacherPayout, error) {
	if err := validateUUID(id, "payout id"); err != nil {
		return model.TeacherPayout{}, err
	}
	if req.RatePerSession != nil && *req.RatePerSession < 0 {
		return model.TeacherPayout{}, fmt.Errorf("%w: rate_per_session must not be negative", ErrInvalidInput)
	}
	if req.TaxRate != nil && (*req.TaxRate < 0 || *req.TaxRate > 30) {
		return model.TeacherPayout{}, fmt.Errorf("%w: tax_rate must be between 0 and 30", ErrInvalidInput)
	}
	var note *string
	if req.Note != nil {
		trimmed := strings.TrimSpace(*req.Note)
		note = &trimmed
	}

	result, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return model.TeacherPayout{}, err
	}
	if req.RatePerSession != nil || req.TaxRate != nil || note != nil {
		updated, err := s.repo.UpdateDraft(ctx, id, req.RatePerSession, req.TaxRate, note)
		if err != nil {
			return model.TeacherPayout{}, fmt.Errorf("update payout: %w", err)
		}
		result = updated
	}
	if req.MarkPaid != nil && *req.MarkPaid {
		paid, err := s.repo.MarkPaid(ctx, id, nil)
		if err != nil {
			return model.TeacherPayout{}, fmt.Errorf("mark payout paid: %w", err)
		}
		result = paid
	}

	s.auditRepo.Record(ctx, actorID, "payout.update", "teacher_payout", &id, map[string]any{
		"teacher_id": result.TeacherID,
		"amount":     result.Amount,
		"status":     result.Status,
		"rate":       result.RatePerSession,
		"tax_rate":   result.TaxRate,
		"net":        result.NetAmount,
	})
	return result, nil
}

// Void soft-deletes a payout.
func (s *PayoutService) Void(ctx context.Context, actorID, id string) (model.TeacherPayout, error) {
	if err := validateUUID(id, "payout id"); err != nil {
		return model.TeacherPayout{}, err
	}
	voided, err := s.repo.Void(ctx, id)
	if err != nil {
		return model.TeacherPayout{}, fmt.Errorf("void payout: %w", err)
	}
	s.auditRepo.Record(ctx, actorID, "payout.void", "teacher_payout", &id, map[string]any{
		"teacher_id": voided.TeacherID,
		"amount":     voided.Amount,
	})
	return voided, nil
}

// Withholding returns the monthly ภ.ง.ด.3 aggregate of teacher payments
// (gross, withheld tax, net) for payouts whose period ends in that month.
func (s *PayoutService) Withholding(ctx context.Context, year, month string) ([]model.PayoutWithholdingRow, error) {
	y, err := strconv.Atoi(strings.TrimSpace(year))
	if err != nil || y < 2000 || y > 2100 {
		return nil, fmt.Errorf("%w: year must be a valid 4-digit year", ErrInvalidInput)
	}
	m, err := strconv.Atoi(strings.TrimSpace(month))
	if err != nil || m < 1 || m > 12 {
		return nil, fmt.Errorf("%w: month must be 1-12", ErrInvalidInput)
	}
	start := time.Date(y, time.Month(m), 1, 12, 0, 0, 0, time.UTC)
	end := start.AddDate(0, 1, 0)
	return s.repo.ListWithholding(ctx, start, end)
}
