package handler

import (
	"errors"
	"fmt"
	"net/http"

	"music-school-backend/internal/pkg/imageutil"
	"music-school-backend/internal/service"
)

// UploadHandler handles multipart image upload HTTP requests.
type UploadHandler struct {
	uploadSvc      *service.UploadService
	maxRawUploadMB int64
}

// NewUploadHandler constructs an UploadHandler.
func NewUploadHandler(uploadSvc *service.UploadService, maxRawUploadMB int64) *UploadHandler {
	return &UploadHandler{
		uploadSvc:      uploadSvc,
		maxRawUploadMB: maxRawUploadMB,
	}
}

// Upload handles POST /api/upload (multipart/form-data with field name "image").
func (h *UploadHandler) Upload(w http.ResponseWriter, r *http.Request) {
	maxBodyBytes := (h.maxRawUploadMB + 1) * 1024 * 1024
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)

	if err := r.ParseMultipartForm(h.maxRawUploadMB * 1024 * 1024); err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{
			Success: false,
			Error:   "invalid multipart form or file too large",
		})
		return
	}

	file, _, err := r.FormFile("image")
	if err != nil {
		writeJSON(w, http.StatusBadRequest, apiResponse{
			Success: false,
			Error:   `missing form file field "image"`,
		})
		return
	}
	defer file.Close()

	scheme := "http"
	if r.TLS != nil {
		scheme = "https"
	}
	baseURL := fmt.Sprintf("%s://%s", scheme, r.Host)

	result, err := h.uploadSvc.ProcessLessonImage(file, baseURL)
	if err != nil {
		switch {
		case errors.Is(err, imageutil.ErrUnsupportedMimeType):
			writeJSON(w, http.StatusUnsupportedMediaType, apiResponse{
				Success: false,
				Error:   err.Error(),
			})
		case errors.Is(err, imageutil.ErrFileTooLarge):
			writeJSON(w, http.StatusRequestEntityTooLarge, apiResponse{
				Success: false,
				Error:   err.Error(),
			})
		default:
			writeJSON(w, http.StatusInternalServerError, apiResponse{
				Success: false,
				Error:   "failed to process image",
			})
		}
		return
	}

	writeJSON(w, http.StatusCreated, apiResponse{
		Success: true,
		Data:    result,
	})
}
