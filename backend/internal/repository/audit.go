package repository

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"

	"music-school-backend/internal/model"
)

// AuditRepository writes and reads the audit_logs table.
type AuditRepository struct {
	pool *pgxpool.Pool
}

// NewAuditRepository constructs an AuditRepository.
func NewAuditRepository(pool *pgxpool.Pool) *AuditRepository {
	return &AuditRepository{pool: pool}
}

// Record stores one audit entry on a best-effort basis: failures are logged to
// the standard logger and never propagate to the caller. Detail payloads must
// never contain passwords or tokens.
func (r *AuditRepository) Record(ctx context.Context, actorID, action, entity string, entityID *string, detail map[string]any) {
	if r == nil {
		return
	}
	var detailJSON []byte
	if detail != nil {
		raw, err := json.Marshal(detail)
		if err != nil {
			log.Printf("audit: marshal detail for %s failed: %v", action, err)
			return
		}
		detailJSON = raw
	}
	var trimmedEntityID *string
	if entityID != nil && strings.TrimSpace(*entityID) != "" {
		id := strings.TrimSpace(*entityID)
		trimmedEntityID = &id
	}
	var detailText any
	if detailJSON != nil {
		detailText = string(detailJSON)
	}
	_, err := r.pool.Exec(ctx, `
		INSERT INTO audit_logs (actor_id, action, entity, entity_id, detail)
		VALUES (NULLIF($1, '')::uuid, $2, $3, $4::uuid, $5::jsonb)
	`, strings.TrimSpace(actorID), action, entity, trimmedEntityID, detailText)
	if err != nil {
		log.Printf("audit: record %s on %s failed: %v", action, entity, err)
	}
}

// ListAuditLogs returns a paginated audit trail filtered by entity, actor, and date window.
func (r *AuditRepository) ListAuditLogs(ctx context.Context, f model.AuditLogFilter) ([]model.AuditLog, int64, error) {
	where := `
		WHERE ($1 = '' OR a.entity = $1)
		  AND ($2 = '' OR a.actor_id::text = $2
		       OR COALESCE(u.full_name, '') ILIKE '%' || $2 || '%'
		       OR COALESCE(u.email, '') ILIKE '%' || $2 || '%')
		  AND ($3::timestamptz IS NULL OR a.created_at >= $3::timestamptz)
		  AND ($4::timestamptz IS NULL OR a.created_at < $4::timestamptz)
	`
	var total int64
	if err := r.pool.QueryRow(ctx, `
		SELECT COUNT(*)
		FROM audit_logs a
		LEFT JOIN users u ON u.id = a.actor_id
		`+where, f.Entity, f.Actor, f.From, f.To).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("count audit logs: %w", err)
	}

	q := `
		SELECT a.id::text, a.actor_id::text, u.full_name, a.action, a.entity, a.entity_id::text,
		       COALESCE(a.detail::text, ''), a.created_at
		FROM audit_logs a
		LEFT JOIN users u ON u.id = a.actor_id
		` + where + `
		ORDER BY a.created_at DESC, a.id DESC
		LIMIT $5 OFFSET $6
	`
	rows, err := r.pool.Query(ctx, q, f.Entity, f.Actor, f.From, f.To, f.Limit, (f.Page-1)*f.Limit)
	if err != nil {
		return nil, 0, fmt.Errorf("list audit logs: %w", err)
	}
	defer rows.Close()

	out := make([]model.AuditLog, 0)
	for rows.Next() {
		var entry model.AuditLog
		var detailText string
		if err := rows.Scan(&entry.ID, &entry.ActorID, &entry.ActorName, &entry.Action, &entry.Entity,
			&entry.EntityID, &detailText, &entry.CreatedAt); err != nil {
			return nil, 0, fmt.Errorf("scan audit log: %w", err)
		}
		if detailText != "" {
			entry.Detail = json.RawMessage(detailText)
		}
		out = append(out, entry)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, fmt.Errorf("iterate audit log rows: %w", err)
	}
	return out, total, nil
}
