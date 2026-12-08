package model

import (
	"encoding/json"
	"time"
)

// AuditLog represents a single "who changed what, when" entry.
type AuditLog struct {
	ID        string          `json:"id"`
	ActorID   *string         `json:"actor_id,omitempty"`
	ActorName *string         `json:"actor_name,omitempty"`
	Action    string          `json:"action"`
	Entity    string          `json:"entity"`
	EntityID  *string         `json:"entity_id,omitempty"`
	Detail    json.RawMessage `json:"detail,omitempty"`
	CreatedAt time.Time       `json:"created_at"`
}

// AuditLogFilter captures the optional GET /api/audit-logs query parameters.
type AuditLogFilter struct {
	Entity string
	Actor  string
	From   *time.Time // inclusive
	To     *time.Time // exclusive
	Page   int
	Limit  int
}

// AuditLogList is the paginated audit log payload.
type AuditLogList struct {
	Items []AuditLog `json:"items"`
	Total int64      `json:"total"`
}
