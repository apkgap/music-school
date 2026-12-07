package main

import (
	"bufio"
	"context"
	"flag"
	"fmt"
	"log"
	"os"
	"strings"

	"golang.org/x/crypto/bcrypt"

	"music-school-backend/internal/config"
	"music-school-backend/internal/database"
)

func main() {
	email := flag.String("email", "", "email or username of the user")
	password := flag.String("password", "", "new password (if omitted, reads from stdin)")
	flag.Parse()

	cleanEmail := strings.TrimSpace(*email)
	if cleanEmail == "" {
		log.Fatal("-email is required")
	}

	pwd := *password
	if pwd == "" {
		fmt.Print("Enter new password: ")
		reader := bufio.NewReader(os.Stdin)
		line, err := reader.ReadString('\n')
		if err != nil {
			log.Fatalf("read password: %v", err)
		}
		pwd = strings.TrimRight(line, "\r\n")
	}
	if len(pwd) < 6 {
		log.Fatal("password must be at least 6 characters")
	}

	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("config error: %v", err)
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(pwd), bcrypt.DefaultCost)
	if err != nil {
		log.Fatalf("hash password: %v", err)
	}

	ctx := context.Background()
	pool, err := database.NewPostgresPool(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database connection error: %v", err)
	}
	defer pool.Close()

	tag, err := pool.Exec(
		ctx,
		`UPDATE users SET password_hash = $2 WHERE LOWER(email) = LOWER($1) OR LOWER(COALESCE(username, '')) = LOWER($1)`,
		cleanEmail,
		string(hash),
	)
	if err != nil {
		log.Fatalf("update password: %v", err)
	}
	if tag.RowsAffected() == 0 {
		log.Fatalf("user not found: %s", cleanEmail)
	}
	log.Printf("password updated successfully for %s", cleanEmail)
}
