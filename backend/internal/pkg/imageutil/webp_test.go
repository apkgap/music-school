package imageutil

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"testing"
)

func TestSaveAsCompressedWebP_ValidPNG(t *testing.T) {
	img := image.NewRGBA(image.Rect(0, 0, 64, 64))
	img.Set(10, 10, color.RGBA{R: 27, G: 132, B: 255, A: 255})
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatalf("encode png: %v", err)
	}

	dir := t.TempDir()
	saved, err := SaveAsCompressedWebP(&buf, dir, "lessons", 5*1024*1024, 50)
	if err != nil {
		t.Fatalf("SaveAsCompressedWebP failed: %v", err)
	}
	if saved.SizeBytes <= 0 {
		t.Fatalf("expected positive size, got %d", saved.SizeBytes)
	}
}
