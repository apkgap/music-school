package handler

import (
	"encoding/json"
	"net/http"

	"music-school-backend/internal/model"
	"music-school-backend/internal/service"
)

// memberRegisterBodyLimit caps the registration payload: the form is large but
// never remotely close to this, so it also deflects abusive bodies.
const memberRegisterBodyLimit = 64 * 1024

// MemberHandler exposes company-member registration (สมัครสมาชิกบริษัท).
type MemberHandler struct {
	svc *service.MemberService
}

// NewMemberHandler constructs a MemberHandler.
func NewMemberHandler(svc *service.MemberService) *MemberHandler {
	return &MemberHandler{svc: svc}
}

// Register handles POST /api/members/register for admins: it creates the user
// account, the payroll employee profile and the opening salary-history row in
// one step and returns both records.
func (h *MemberHandler) Register(w http.ResponseWriter, r *http.Request) {
	var req model.MemberRegistrationRequest
	r.Body = http.MaxBytesReader(w, r.Body, memberRegisterBodyLimit)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{Success: false, Error: "invalid JSON"})
		return
	}
	created, err := h.svc.Register(r.Context(), actorID(r), req)
	if err != nil {
		handleServiceError(w, "register member", err)
		return
	}
	writeJSON(w, http.StatusCreated, apiResponse{Success: true, Data: created})
}
