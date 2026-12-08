package handler

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"music-school-backend/internal/auth"
	"music-school-backend/internal/service"
)

// AuthHandler handles login, logout, and session inspection.
type AuthHandler struct {
	svc       *service.SchoolService
	jwtSecret string
	isProd    bool
}

// NewAuthHandler constructs an AuthHandler.
func NewAuthHandler(svc *service.SchoolService, jwtSecret string, isProd bool) *AuthHandler {
	return &AuthHandler{
		svc:       svc,
		jwtSecret: jwtSecret,
		isProd:    isProd,
	}
}

const (
	sessionTTLDefault  = 24 * time.Hour
	sessionTTLRemember = 30 * 24 * time.Hour
)

type loginRequest struct {
	Identifier string `json:"identifier"`
	Password   string `json:"password"`
	Remember   bool   `json:"remember"`
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	r.Body = http.MaxBytesReader(w, r.Body, 8*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	user, err := h.svc.AuthenticateUser(r.Context(), req.Identifier, req.Password)
	if err != nil {
		writeJSON(w, http.StatusUnauthorized, apiResponse{Success: false, Error: err.Error()})
		return
	}

	ttl := sessionTTLDefault
	if req.Remember {
		ttl = sessionTTLRemember
	}
	token, err := auth.SignToken(user.ID, user.Role, h.jwtSecret, ttl)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, apiResponse{Success: false, Error: "failed to issue session"})
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     auth.SessionCookieName,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   h.isProd,
		MaxAge:   int(ttl.Seconds()),
	})

	writeJSON(w, http.StatusOK, apiResponse{
		Success: true,
		Data: map[string]any{
			"user":  user,
			"token": token,
		},
	})
}

func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     auth.SessionCookieName,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   h.isProd,
		MaxAge:   -1,
	})
	writeJSON(w, http.StatusOK, apiResponse{Success: true})
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	claims, ok := auth.ClaimsFromContext(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, apiResponse{Success: false, Error: "authentication required"})
		return
	}
	user, err := h.svc.GetUserByID(r.Context(), claims.UserID)
	if err != nil || !user.IsActive {
		writeJSON(w, http.StatusUnauthorized, apiResponse{Success: false, Error: "session user not found"})
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true, Data: user})
}

type changePasswordRequest struct {
	CurrentPassword string `json:"current_password"`
	NewPassword     string `json:"new_password"`
}

// ChangePassword handles POST /api/auth/change-password for any authenticated user.
func (h *AuthHandler) ChangePassword(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.ClaimsFromContext(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, apiResponse{Success: false, Error: "authentication required"})
		return
	}
	var req changePasswordRequest
	r.Body = http.MaxBytesReader(w, r.Body, 8*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	if strings.TrimSpace(req.CurrentPassword) == "" {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "current_password is required"})
		return
	}
	if err := h.svc.ChangePassword(r.Context(), claims.UserID, req.CurrentPassword, req.NewPassword); err != nil {
		switch {
		case errors.Is(err, service.ErrInvalidInput):
			writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: err.Error()})
		case errors.Is(err, service.ErrInvalidCredentials):
			writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "current password is incorrect"})
		default:
			log.Printf("change password error: %v", err)
			writeJSON(w, http.StatusInternalServerError, apiResponse{Success: false, Error: "failed to change password"})
		}
		return
	}
	writeJSON(w, http.StatusOK, apiResponse{Success: true})
}

type forgotPasswordRequest struct {
	Email string `json:"email"`
}

// ForgotPassword handles the unauthenticated POST /api/auth/forgot-password.
// It always answers with success to avoid user enumeration. Outside production
// the raw reset token is surfaced in the response for manual flows; in
// production it would only travel through an email channel and data stays null.
func (h *AuthHandler) ForgotPassword(w http.ResponseWriter, r *http.Request) {
	var req forgotPasswordRequest
	r.Body = http.MaxBytesReader(w, r.Body, 8*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	token, err := h.svc.CreatePasswordResetToken(r.Context(), req.Email)
	if err != nil {
		log.Printf("forgot password error: %v", err)
		// Fail open to keep the response indistinguishable between known and unknown emails.
		writeJSON(w, http.StatusOK, apiResponse{Success: true})
		return
	}
	payload := apiResponse{Success: true}
	if !h.isProd && token != "" {
		payload.Data = map[string]any{"reset_token": token}
	}
	writeJSON(w, http.StatusOK, payload)
}

type resetPasswordRequest struct {
	Token       string `json:"token"`
	NewPassword string `json:"new_password"`
}

// ResetPassword handles the unauthenticated POST /api/auth/reset-password.
func (h *AuthHandler) ResetPassword(w http.ResponseWriter, r *http.Request) {
	var req resetPasswordRequest
	r.Body = http.MaxBytesReader(w, r.Body, 8*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	if err := h.svc.ResetPasswordWithToken(r.Context(), req.Token, req.NewPassword); err != nil {
		switch {
		case errors.Is(err, service.ErrInvalidInput):
			writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: err.Error()})
		case errors.Is(err, service.ErrInvalidResetToken):
			writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid or expired password reset token"})
		default:
			log.Printf("reset password error: %v", err)
			writeJSON(w, http.StatusInternalServerError, apiResponse{Success: false, Error: "failed to reset password"})
		}
		return
	}
	// The raw token is intentionally never echoed or logged here.
	writeJSON(w, http.StatusOK, apiResponse{Success: true})
}
