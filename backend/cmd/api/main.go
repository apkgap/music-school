package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/jackc/pgx/v5"

	"music-school-backend/internal/auth"
	"music-school-backend/internal/config"
	"music-school-backend/internal/database"
	"music-school-backend/internal/handler"
	"music-school-backend/internal/repository"
	"music-school-backend/internal/service"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("config error: %v", err)
	}

	// Ensure upload directory exists.
	if err := os.MkdirAll(filepath.Clean(cfg.UploadDir), 0o755); err != nil {
		log.Fatalf("create upload dir: %v", err)
	}

	ctx := context.Background()
	pool, err := database.NewPostgresPool(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database connection error: %v", err)
	}
	defer pool.Close()

	// Wire 3-layer dependencies: Repository -> Service -> Handler.
	healthRepo := repository.NewHealthRepository(pool)
	healthSvc := service.NewHealthService(healthRepo)
	healthHandler := handler.NewHealthHandler(healthSvc)

	uploadSvc := service.NewUploadService(cfg.UploadDir, cfg.MaxRawUploadMB, cfg.TargetWebPSizeKB)
	uploadHandler := handler.NewUploadHandler(uploadSvc, cfg.MaxRawUploadMB)

	scheduleRepo := repository.NewScheduleRepository(pool)
	scheduleSvc := service.NewScheduleService(scheduleRepo)
	scheduleHandler := handler.NewScheduleHandler(scheduleSvc)

	schoolRepo := repository.NewSchoolRepository(pool)
	schoolSvc := service.NewSchoolService(schoolRepo, scheduleRepo)
	schoolHandler := handler.NewSchoolHandler(schoolSvc)
	authHandler := handler.NewAuthHandler(schoolSvc, cfg.JWTSecret, cfg.AppEnv == "production")

	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   cfg.CORSAllowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	// Health & API routes
	r.Get("/health", healthHandler.Check)
	r.Route("/api", func(r chi.Router) {
		r.Post("/auth/login", authHandler.Login)
		r.Post("/auth/logout", authHandler.Logout)
		r.Group(func(r chi.Router) {
			r.Use(auth.RequireAuth(cfg.JWTSecret))
			r.Use(auth.RequireActiveUser(func(ctx context.Context, id string) (string, bool, error) {
				user, err := schoolSvc.GetUserByID(ctx, id)
				if errors.Is(err, pgx.ErrNoRows) {
					return "", false, nil
				}
				return user.Role, user.IsActive, err
			}))
			r.Get("/auth/me", authHandler.Me)
			r.Post("/upload", uploadHandler.Upload)
			r.Get("/bootstrap", schoolHandler.Bootstrap)
			r.Get("/users", schoolHandler.ListUsers)
			admin := r.With(auth.RequireRole("admin"))
			r.Get("/teachers", schoolHandler.ListTeachers)
			r.Get("/teachers/{id}", schoolHandler.GetTeacher)
			admin.Post("/teachers", schoolHandler.CreateTeacher)
			admin.Put("/teachers/{id}", schoolHandler.UpdateTeacher)
			r.Get("/students", schoolHandler.ListStudents)
			admin.Post("/students", schoolHandler.CreateStudent)
			r.Get("/students/{id}", schoolHandler.GetStudent)
			admin.Put("/students/{id}", schoolHandler.UpdateStudent)
			admin.Post("/users", schoolHandler.CreateUser)
			admin.Put("/users/{id}", schoolHandler.UpdateUser)
			admin.Delete("/users/{id}", schoolHandler.DeleteUser)
			r.Get("/courses", schoolHandler.ListCourses)
			r.Post("/courses", schoolHandler.CreateCourse)
			r.Put("/courses/{id}", schoolHandler.UpdateCourse)
			r.Delete("/courses/{id}", schoolHandler.DeleteCourse)
			r.Get("/rooms", schoolHandler.ListRooms)
			r.Post("/rooms", schoolHandler.CreateRoom)
			r.Put("/rooms/{id}", schoolHandler.UpdateRoom)
			r.Delete("/rooms/{id}", schoolHandler.DeleteRoom)
			r.Get("/branches", schoolHandler.ListBranches)
			admin.Post("/branches", schoolHandler.CreateBranch)
			admin.Put("/branches/{id}", schoolHandler.UpdateBranch)
			admin.Delete("/branches/{id}", schoolHandler.DeleteBranch)
			r.Get("/specialties", schoolHandler.ListSpecialties)
			admin.Post("/specialties", schoolHandler.CreateSpecialty)
			admin.Put("/specialties/{id}", schoolHandler.UpdateSpecialty)
			admin.Delete("/specialties/{id}", schoolHandler.DeleteSpecialty)
			r.Get("/packages", schoolHandler.ListPackages)
			r.Post("/packages", schoolHandler.CreatePackage)
			r.Post("/packages/with-schedules", schoolHandler.CreatePackageWithSchedules)
			admin.Get("/students/{studentId}/packages/{packageId}/plan", schoolHandler.GetPackagePlan)
			admin.Patch("/students/{studentId}/packages/{packageId}/plan", schoolHandler.UpdatePackagePlan)
			r.Get("/enrollments", schoolHandler.ListEnrollments)
			r.Get("/attendance", schoolHandler.ListAttendance)
			r.Get("/lesson-logs", schoolHandler.ListLessonLogs)
			r.Post("/lesson-logs", schoolHandler.CreateLessonLog)
			r.Delete("/lesson-logs/{id}", schoolHandler.DeleteLessonLog)
			r.Get("/schedules", scheduleHandler.List)
			r.Post("/schedules", schoolHandler.CreateSchedules)
			r.Put("/schedules/{id}", schoolHandler.UpdateSchedule)
			r.Patch("/schedules/{id}/cancel", schoolHandler.CancelSchedule)
			r.Post("/schedules/{id}/attendance/bulk", scheduleHandler.BulkCheckIn)
		})
	})

	// Static file server for uploaded images: GET /uploads/{subpath}
	fileServer := http.FileServer(http.Dir(cfg.UploadDir))
	r.Handle("/uploads/*", http.StripPrefix("/uploads/", fileServer))

	srv := &http.Server{
		Addr:              ":" + cfg.AppPort,
		Handler:           r,
		ReadHeaderTimeout: 10 * time.Second,
	}

	// Graceful shutdown
	go func() {
		log.Printf("music-school backend listening on http://localhost:%s (uploads: %s)", cfg.AppPort, cfg.UploadDir)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server error: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("graceful shutdown error: %v", err)
	}
	log.Println("server stopped")
}
