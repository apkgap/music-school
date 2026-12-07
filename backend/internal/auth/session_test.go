package auth

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestRequireActiveUser(t *testing.T) {
	tests := []struct {
		name   string
		role   string
		active bool
		err    error
		want   int
	}{
		{"active administrator", "admin", true, nil, http.StatusNoContent},
		{"disabled account", "admin", false, nil, http.StatusUnauthorized},
		{"role changed", "teacher", true, nil, http.StatusForbidden},
		{"account lookup unavailable", "", false, errors.New("test database unavailable"), http.StatusServiceUnavailable},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			load := func(context.Context, string) (string, bool, error) { return tt.role, tt.active, tt.err }
			handler := RequireActiveUser(load)(RequireRole("admin")(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(http.StatusNoContent)
			})))
			request := httptest.NewRequest(http.MethodGet, "/", nil)
			request = request.WithContext(WithClaims(request.Context(), Claims{UserID: "test-admin", Role: "admin"}))
			recorder := httptest.NewRecorder()
			handler.ServeHTTP(recorder, request)
			if recorder.Code != tt.want {
				t.Fatalf("status = %d, want %d", recorder.Code, tt.want)
			}
		})
	}
}

func TestSignAndVerifyToken(t *testing.T) {
	secret := "test-secret"
	tok, err := SignToken("user-123", "teacher", secret, time.Hour)
	if err != nil {
		t.Fatalf("SignToken failed: %v", err)
	}
	claims, err := VerifyToken(tok, secret)
	if err != nil {
		t.Fatalf("VerifyToken failed: %v", err)
	}
	if claims.UserID != "user-123" || claims.Role != "teacher" {
		t.Fatalf("unexpected claims: %+v", claims)
	}
	if _, err := VerifyToken(tok, "wrong-secret"); err == nil {
		t.Fatal("expected error with wrong secret")
	}
}

func TestRequireRoleMiddleware(t *testing.T) {
	secret := "test-secret"
	studentTok, _ := SignToken("stu-1", "student", secret, time.Hour)
	adminTok, _ := SignToken("adm-1", "admin", secret, time.Hour)

	handler := RequireAuth(secret)(RequireRole("admin", "teacher")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})))

	req1 := httptest.NewRequest(http.MethodGet, "/api/test", nil)
	req1.Header.Set("Authorization", "Bearer "+studentTok)
	rec1 := httptest.NewRecorder()
	handler.ServeHTTP(rec1, req1)
	if rec1.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for student, got %d", rec1.Code)
	}

	req2 := httptest.NewRequest(http.MethodGet, "/api/test", nil)
	req2.Header.Set("Authorization", "Bearer "+adminTok)
	rec2 := httptest.NewRecorder()
	handler.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusOK {
		t.Fatalf("expected 200 for admin, got %d", rec2.Code)
	}
}
