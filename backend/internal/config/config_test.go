package config

import (
	"os"
	"testing"
)

func TestPortPreference(t *testing.T) {
	t.Setenv("DATABASE_URL", "postgres://u:p@localhost:5432/db?sslmode=disable")
	t.Setenv("PORT", "9999")
	t.Setenv("APP_PORT", "8081")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("load: %v", err)
	}
	if cfg.AppPort != "9999" {
		t.Fatalf("PORT should win over APP_PORT, got %s", cfg.AppPort)
	}

	os.Unsetenv("PORT")
	cfg, err = Load()
	if err != nil {
		t.Fatalf("load without PORT: %v", err)
	}
	if cfg.AppPort != "8081" {
		t.Fatalf("APP_PORT fallback failed, got %s", cfg.AppPort)
	}

	os.Unsetenv("APP_PORT")
	cfg, err = Load()
	if err != nil {
		t.Fatalf("load with neither: %v", err)
	}
	if cfg.AppPort != "8080" {
		t.Fatalf("default port should be 8080, got %s", cfg.AppPort)
	}
}
