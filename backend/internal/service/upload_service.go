package service

import (
	"fmt"
	"io"
	"strings"

	"music-school-backend/internal/pkg/imageutil"
)

// UploadResult represents the processed image metadata returned by UploadService.
type UploadResult struct {
	Filename     string `json:"filename"`
	RelativePath string `json:"relative_path"`
	URL          string `json:"url"`
	SizeBytes    int64  `json:"size_bytes"`
}

// UploadService coordinates image validation, WebP compression, and storage.
type UploadService struct {
	uploadDir        string
	maxRawUploadMB   int64
	targetWebPSizeKB int
}

// NewUploadService constructs an UploadService from runtime configuration.
func NewUploadService(uploadDir string, maxRawUploadMB int64, targetWebPSizeKB int) *UploadService {
	return &UploadService{
		uploadDir:        uploadDir,
		maxRawUploadMB:   maxRawUploadMB,
		targetWebPSizeKB: targetWebPSizeKB,
	}
}

// ProcessLessonImage converts an uploaded image stream to compressed WebP (~50KB)
// and stores it in the configured upload directory.
func (s *UploadService) ProcessLessonImage(r io.Reader, baseURL string) (*UploadResult, error) {
	maxBytes := s.maxRawUploadMB * 1024 * 1024
	saved, err := imageutil.SaveAsCompressedWebP(
		r,
		s.uploadDir,
		"lessons",
		maxBytes,
		s.targetWebPSizeKB,
	)
	if err != nil {
		return nil, fmt.Errorf("process lesson image: %w", err)
	}

	trimmedBase := strings.TrimRight(baseURL, "/")
	publicURL := fmt.Sprintf("%s/uploads/%s", trimmedBase, strings.TrimLeft(saved.RelativePath, "/"))

	return &UploadResult{
		Filename:     saved.Filename,
		RelativePath: saved.RelativePath,
		URL:          publicURL,
		SizeBytes:    saved.SizeBytes,
	}, nil
}
