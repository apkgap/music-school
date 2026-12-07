package handler

import (
	"encoding/json"
	"net/http"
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

type loginRequest struct {
	Identifier string `json:"identifier"`
	Password   string `json:"password"`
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

	token, err := auth.SignToken(user.ID, user.Role, h.jwtSecret, 24*time.Hour)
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
		MaxAge:   86400,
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
