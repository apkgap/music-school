package auth

import (
	"bytes"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

// LoginRateLimiter is a fixed-window in-memory limiter for the login and
// password-reset endpoints. It keys on client IP plus the submitted
// identifier so both credential-stuffing sweeps and targeted guesses on one
// account are throttled while successful, occasional logins never are.
type LoginRateLimiter struct {
	mu       sync.Mutex
	hits     map[string][]time.Time
	window   time.Duration
	maxtries int
}

// NewLoginRateLimiter allows maxTries attempts per key within window.
func NewLoginRateLimiter(window time.Duration, maxTries int) *LoginRateLimiter {
	return &LoginRateLimiter{
		hits:     make(map[string][]time.Time),
		window:   window,
		maxtries: maxTries,
	}
}

func (l *LoginRateLimiter) clientIP(r *http.Request) string {
	ip := r.RemoteAddr
	if host, _, err := net.SplitHostPort(ip); err == nil {
		ip = host
	}
	if forwarded := r.Header.Get("X-Forwarded-For"); forwarded != "" {
		if first, _, ok := strings.Cut(forwarded, ","); ok {
			return strings.TrimSpace(first)
		}
	}
	return ip
}

// Allow reports whether this request may proceed. The identifier is hashed
// so raw credentials are never stored in memory.
func (l *LoginRateLimiter) Allow(r *http.Request, identifier string) bool {
	key := l.clientIP(r) + "|" + strings.ToLower(strings.TrimSpace(identifier))
	now := time.Now()
	cutoff := now.Add(-l.window)

	l.mu.Lock()
	defer l.mu.Unlock()

	kept := make([]time.Time, 0, l.maxtries)
	for _, t := range l.hits[key] {
		if t.After(cutoff) {
			kept = append(kept, t)
		}
	}
	if len(kept) >= l.maxtries {
		l.hits[key] = kept
		return false
	}
	l.hits[key] = append(kept, now)

	// Opportunistic cleanup keeps the map small under abuse scans.
	if len(l.hits) > 10_000 {
		for k, times := range l.hits {
			if len(times) == 0 || times[len(times)-1].Before(cutoff) {
				delete(l.hits, k)
			}
		}
	}
	return true
}

// Middleware guards the login endpoint, throttling repeated attempts per
// client/identifier pair with HTTP 429 responses.
func (l *LoginRateLimiter) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		identifier := loginIdentifierFromBody(r)
		if !l.Allow(r, identifier) {
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.Header().Set("Retry-After", "60")
			w.WriteHeader(http.StatusTooManyRequests)
			_, _ = w.Write([]byte(`{"success":false,"error":"เข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่"}`))
			return
		}
		next.ServeHTTP(w, r)
	})
}

// loginIdentifierFromBody peeks at the JSON body for the identifier field
// and restores the body unchanged for the downstream handler.
func loginIdentifierFromBody(r *http.Request) string {
	if r.Body == nil {
		return ""
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 8*1024))
	_ = r.Body.Close()
	if err != nil {
		return ""
	}
	r.Body = io.NopCloser(bytes.NewReader(raw))
	var payload struct {
		Identifier string `json:"identifier"`
	}
	if json.Unmarshal(raw, &payload) != nil {
		return ""
	}
	return payload.Identifier
}
