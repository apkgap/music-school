package main

import (
	"context"
	"flag"
	"log"
	"path/filepath"

	"music-school-backend/internal/config"
	"music-school-backend/internal/database"
)

func main() {
	includeSeeds := flag.Bool("seed", false, "include dev seed SQL files")
	dir := flag.String("dir", filepath.Join("..", "migrations"), "path to migrations directory")
	flag.Parse()

	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("config error: %v", err)
	}

	ctx := context.Background()
	pool, err := database.NewPostgresPool(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database connection error: %v", err)
	}
	defer pool.Close()

	applied, err := database.RunMigrations(ctx, pool, *dir, *includeSeeds)
	if err != nil {
		log.Fatalf("migration error: %v", err)
	}
	log.Printf("applied %d migration(s): %v", len(applied), applied)
}
