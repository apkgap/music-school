package imageutil

import (
	"bytes"
	"errors"
	"fmt"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/gen2brain/webp"
	"github.com/google/uuid"
	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"
)

const (
	MaxImageWidth  = 8192
	MaxImageHeight = 8192
	MaxImagePixels = 25_000_000
)

var (
	ErrUnsupportedMimeType     = errors.New("unsupported image type: only jpeg, png, and webp are allowed")
	ErrFileTooLarge            = errors.New("uploaded file exceeds maximum allowed size")
	ErrImageDimensionsTooLarge = errors.New("image dimensions or pixel count exceed maximum allowed limits")
)

var allowedMimeTypes = map[string]bool{
	"image/jpeg": true,
	"image/png":  true,
	"image/webp": true,
}

// SavedImage represents the result of converting and saving a WebP image.
type SavedImage struct {
	Filename     string
	RelativePath string
	SizeBytes    int64
}

// SaveAsCompressedWebP validates an uploaded image stream, converts it to .webp,
// iteratively compresses/resizes it to stay within targetSizeKB, and writes it
// safely under baseUploadDir/subDir.
func SaveAsCompressedWebP(
	r io.Reader,
	baseUploadDir string,
	subDir string,
	maxRawBytes int64,
	targetSizeKB int,
) (*SavedImage, error) {
	// Read up to maxRawBytes + 1 to detect oversized uploads without unbounded memory use.
	limited := io.LimitReader(r, maxRawBytes+1)
	rawData, err := io.ReadAll(limited)
	if err != nil {
		return nil, fmt.Errorf("read uploaded image: %w", err)
	}
	if int64(len(rawData)) > maxRawBytes {
		return nil, ErrFileTooLarge
	}
	if len(rawData) == 0 {
		return nil, fmt.Errorf("empty image file")
	}

	mimeType := http.DetectContentType(rawData)
	if !allowedMimeTypes[mimeType] {
		return nil, ErrUnsupportedMimeType
	}

	cfg, _, err := image.DecodeConfig(bytes.NewReader(rawData))
	if err != nil {
		return nil, fmt.Errorf("decode image config: %w", err)
	}
	if cfg.Width <= 0 || cfg.Height <= 0 ||
		cfg.Width > MaxImageWidth || cfg.Height > MaxImageHeight ||
		int64(cfg.Width)*int64(cfg.Height) > MaxImagePixels {
		return nil, ErrImageDimensionsTooLarge
	}

	srcImg, _, err := image.Decode(bytes.NewReader(rawData))
	if err != nil {
		return nil, fmt.Errorf("decode image: %w", err)
	}

	// Cap initial maximum dimension to 1280px to keep output crisp and compact.
	workingImg := fitWithinMaxDim(srcImg, 1280)
	targetBytes := targetSizeKB * 1024

	encoded, err := compressToTargetWebP(workingImg, targetBytes)
	if err != nil {
		return nil, fmt.Errorf("compress to webp: %w", err)
	}

	cleanSubDir := sanitizeSubDir(subDir)
	destDir := filepath.Clean(filepath.Join(baseUploadDir, cleanSubDir))
	if err := os.MkdirAll(destDir, 0o755); err != nil {
		return nil, fmt.Errorf("create upload directory: %w", err)
	}

	filename := uuid.NewString() + ".webp"
	fullPath := filepath.Join(destDir, filename)

	// Guard against directory traversal.
	cleanBase := filepath.Clean(baseUploadDir)
	if !strings.HasPrefix(fullPath, cleanBase+string(filepath.Separator)) && fullPath != cleanBase {
		return nil, fmt.Errorf("invalid destination path")
	}

	if err := os.WriteFile(fullPath, encoded, 0o644); err != nil {
		return nil, fmt.Errorf("write webp file: %w", err)
	}

	relPath := filepath.ToSlash(filepath.Join(cleanSubDir, filename))
	return &SavedImage{
		Filename:     filename,
		RelativePath: relPath,
		SizeBytes:    int64(len(encoded)),
	}, nil
}

func compressToTargetWebP(img image.Image, targetBytes int) ([]byte, error) {
	qualities := []int{82, 70, 58, 45, 35, 25}
	current := img
	var best []byte

	for attempt := 0; attempt < 5; attempt++ {
		for _, q := range qualities {
			var buf bytes.Buffer
			if err := webp.Encode(&buf, current, webp.Options{Quality: q}); err != nil {
				return nil, err
			}
			best = buf.Bytes()
			if len(best) <= targetBytes {
				return best, nil
			}
		}

		// Downscale by 25% if still larger than targetBytes.
		bounds := current.Bounds()
		nextW := int(float64(bounds.Dx()) * 0.75)
		nextH := int(float64(bounds.Dy()) * 0.75)
		if nextW < 160 || nextH < 160 {
			break
		}
		current = resizeImage(current, nextW, nextH)
	}

	return best, nil
}

func fitWithinMaxDim(img image.Image, maxDim int) image.Image {
	bounds := img.Bounds()
	w, h := bounds.Dx(), bounds.Dy()
	if w <= maxDim && h <= maxDim {
		return img
	}

	if w >= h {
		newH := maxInt(1, (h*maxDim)/w)
		return resizeImage(img, maxDim, newH)
	}
	newW := maxInt(1, (w*maxDim)/h)
	return resizeImage(img, newW, maxDim)
}

func resizeImage(src image.Image, width, height int) image.Image {
	dst := image.NewRGBA(image.Rect(0, 0, width, height))
	draw.CatmullRom.Scale(dst, dst.Bounds(), src, src.Bounds(), draw.Over, nil)
	return dst
}

func sanitizeSubDir(subDir string) string {
	cleaned := filepath.Clean(strings.TrimSpace(subDir))
	cleaned = strings.TrimPrefix(cleaned, string(filepath.Separator))
	if cleaned == "." || cleaned == "" || strings.Contains(cleaned, "..") {
		return ""
	}
	return cleaned
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}
