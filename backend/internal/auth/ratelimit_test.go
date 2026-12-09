package auth

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestLoginRateLimiterBlocksAfterMaxTries(t *testing.T) {
	limiter := NewLoginRateLimiter(time.Minute, 3)
	noop := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusOK) })
	handler := limiter.Middleware(noop)

	newReq := func(identifier string) *http.Request {
		body, _ := json.Marshal(map[string]string{"identifier": identifier, "password": "x"})
		req := httptest.NewRequest(http.MethodPost, "/api/auth/login", strings.NewReader(string(body)))
		req.RemoteAddr = "10.0.0.1:1234"
		return req
	}

	for i := 0; i < 3; i++ {
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, newReq("user@test.com"))
		if rec.Code != http.StatusOK {
			t.Fatalf("attempt %d: got %d, want 200", i+1, rec.Code)
		}
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, newReq("user@test.com"))
	if rec.Code != http.StatusTooManyRequests {
		t.Fatalf("4th attempt: got %d, want 429", rec.Code)
	}

	other := httptest.NewRecorder()
	handler.ServeHTTP(other, newReq("someone-else@test.com"))
	if other.Code != http.StatusOK {
		t.Fatalf("different identifier: got %d, want 200", other.Code)
	}
}

func TestLoginRateLimiterWindowExpiry(t *testing.T) {
	limiter := NewLoginRateLimiter(50*time.Millisecond, 1)
	newReq := httptest.NewRequest(http.MethodPost, "/api/auth/login", strings.NewReader(`{"identifier":"a@b.c"}`))
	newReq.RemoteAddr = "10.0.0.2:1"
	if !limiter.Allow(newReq, "a@b.c") {
		t.Fatal("first attempt should be allowed")
	}
	time.Sleep(70 * time.Millisecond)
	if !limiter.Allow(newReq, "a@b.c") {
		t.Fatal("attempt after window should be allowed")
	}
}
