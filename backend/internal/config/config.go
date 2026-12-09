package config

import (
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

// Config holds all runtime configuration loaded from environment variables.
type Config struct {
	AppEnv             string
	AppPort            string
	DatabaseURL        string
	CORSAllowedOrigins []string
	UploadDir          string
	MaxRawUploadMB     int64
	TargetWebPSizeKB   int
	JWTSecret          string
}

// Load reads .env (if present) and parses required environment variables.
func Load() (*Config, error) {
	// Load .env from current dir or parent dir for local dev; ignore if missing.
	_ = godotenv.Load()
	_ = godotenv.Load(filepath.Join("..", ".env"))

	dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dbURL == "" {
		return nil, fmt.Errorf("DATABASE_URL is required")
	}

	appEnv := getEnvOrDefault("APP_ENV", "development")
	// PORT wins so serverless platforms (Vercel) that inject PORT bind correctly;
	// APP_PORT remains the local/docker default.
	appPort := getEnvOrDefault("PORT", "")
	if appPort == "" {
		appPort = getEnvOrDefault("APP_PORT", "8080")
	}
	uploadDir := filepath.Clean(getEnvOrDefault("UPLOAD_DIR", "./uploads"))

	corsRaw := getEnvOrDefault("CORS_ALLOWED_ORIGINS", "http://localhost:3000")
	var corsOrigins []string
	for _, origin := range strings.Split(corsRaw, ",") {
		trimmed := strings.TrimSpace(origin)
		if trimmed != "" {
			corsOrigins = append(corsOrigins, trimmed)
		}
	}

	maxRawMB, err := strconv.ParseInt(getEnvOrDefault("MAX_RAW_UPLOAD_MB", "10"), 10, 64)
	if err != nil || maxRawMB <= 0 {
		return nil, fmt.Errorf("invalid MAX_RAW_UPLOAD_MB: %w", err)
	}

	targetKB, err := strconv.Atoi(getEnvOrDefault("TARGET_WEBP_SIZE_KB", "50"))
	if err != nil || targetKB <= 0 {
		return nil, fmt.Errorf("invalid TARGET_WEBP_SIZE_KB: %w", err)
	}

	jwtSecret := getEnvOrDefault("JWT_SECRET", "music-school-dev-secret-change-in-prod")
	if appEnv == "production" && jwtSecret == "music-school-dev-secret-change-in-prod" {
		return nil, fmt.Errorf("JWT_SECRET is required in production")
	}

	return &Config{
		AppEnv:             appEnv,
		AppPort:            appPort,
		DatabaseURL:        dbURL,
		CORSAllowedOrigins: corsOrigins,
		UploadDir:          uploadDir,
		MaxRawUploadMB:     maxRawMB,
		TargetWebPSizeKB:   targetKB,
		JWTSecret:          jwtSecret,
	}, nil
}

func getEnvOrDefault(key, fallback string) string {
	if val := strings.TrimSpace(os.Getenv(key)); val != "" {
		return val
	}
	return fallback
}
