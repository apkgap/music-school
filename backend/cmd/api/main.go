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
	auditRepo := repository.NewAuditRepository(pool)
	holidayRepo := repository.NewHolidayRepository(pool)
	schoolSvc := service.NewSchoolService(schoolRepo, scheduleRepo, auditRepo, holidayRepo)
	schoolHandler := handler.NewSchoolHandler(schoolSvc)
	authHandler := handler.NewAuthHandler(schoolSvc, cfg.JWTSecret, cfg.AppEnv == "production")

	paymentRepo := repository.NewPaymentRepository(pool)
	paymentSvc := service.NewPaymentService(paymentRepo, auditRepo)
	paymentHandler := handler.NewPaymentHandler(paymentSvc)

	payoutRepo := repository.NewPayoutRepository(pool)
	payoutSvc := service.NewPayoutService(payoutRepo, auditRepo)
	payoutHandler := handler.NewPayoutHandler(payoutSvc)

	payrollRepo := repository.NewPayrollRepository(pool)
	payrollSvc := service.NewPayrollService(payrollRepo, auditRepo)
	payrollHandler := handler.NewPayrollHandler(payrollSvc)

	memberRepo := repository.NewMemberRepository(pool)
	memberSvc := service.NewMemberService(memberRepo, auditRepo)
	memberHandler := handler.NewMemberHandler(memberSvc)

	holidaySvc := service.NewHolidayService(holidayRepo, auditRepo)
	holidayHandler := handler.NewHolidayHandler(holidaySvc)

	auditSvc := service.NewAuditService(auditRepo)
	auditLogHandler := handler.NewAuditLogHandler(auditSvc)

	reportRepo := repository.NewReportRepository(pool)
	reportSvc := service.NewReportService(reportRepo)
	reportHandler := handler.NewReportHandler(reportSvc)

	analyticsRepo := repository.NewAnalyticsRepository(pool)
	analyticsSvc := service.NewAnalyticsService(analyticsRepo)
	analyticsHandler := handler.NewAnalyticsHandler(analyticsSvc)

	dashboardRepo := repository.NewDashboardRepository(pool)
	dashboardSvc := service.NewDashboardService(dashboardRepo)
	dashboardHandler := handler.NewDashboardHandler(dashboardSvc)

	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(middleware.Compress(5, "application/json", "text/csv", "text/plain"))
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
	loginLimiter := auth.NewLoginRateLimiter(time.Minute, 10)
	r.Route("/api", func(r chi.Router) {
		r.With(loginLimiter.Middleware).Post("/auth/login", authHandler.Login)
		r.With(loginLimiter.Middleware).Post("/auth/forgot-password", authHandler.ForgotPassword)
		r.With(loginLimiter.Middleware).Post("/auth/reset-password", authHandler.ResetPassword)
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
			admin := r.With(auth.RequireRole("admin"))
			staff := r.With(auth.RequireRole("admin", "teacher"))

			r.Get("/auth/me", authHandler.Me)
			r.Post("/auth/change-password", authHandler.ChangePassword)
			r.Post("/upload", uploadHandler.Upload)
			r.Get("/bootstrap", schoolHandler.Bootstrap)
			r.Get("/users", schoolHandler.ListUsers)
			admin.Post("/users", schoolHandler.CreateUser)
			admin.Put("/users/{id}", schoolHandler.UpdateUser)
			admin.Delete("/users/{id}", schoolHandler.DeleteUser)
			admin.Put("/users/{id}/password", schoolHandler.SetUserPassword)
			r.Get("/teachers", schoolHandler.ListTeachers)
			r.Get("/teachers/{id}", schoolHandler.GetTeacher)
			admin.Post("/teachers", schoolHandler.CreateTeacher)
			admin.Put("/teachers/{id}", schoolHandler.UpdateTeacher)
			r.Get("/students", schoolHandler.ListStudents)
			admin.Post("/students", schoolHandler.CreateStudent)
			r.Get("/students/{id}", schoolHandler.GetStudent)
			admin.Put("/students/{id}", schoolHandler.UpdateStudent)
			r.Get("/courses", schoolHandler.ListCourses)
			admin.Post("/courses", schoolHandler.CreateCourse)
			admin.Put("/courses/{id}", schoolHandler.UpdateCourse)
			admin.Delete("/courses/{id}", schoolHandler.DeleteCourse)
			r.Get("/rooms", schoolHandler.ListRooms)
			admin.Post("/rooms", schoolHandler.CreateRoom)
			admin.Put("/rooms/{id}", schoolHandler.UpdateRoom)
			admin.Delete("/rooms/{id}", schoolHandler.DeleteRoom)
			r.Get("/branches", schoolHandler.ListBranches)
			admin.Post("/branches", schoolHandler.CreateBranch)
			admin.Put("/branches/{id}", schoolHandler.UpdateBranch)
			admin.Delete("/branches/{id}", schoolHandler.DeleteBranch)
			r.Get("/specialties", schoolHandler.ListSpecialties)
			admin.Post("/specialties", schoolHandler.CreateSpecialty)
			admin.Put("/specialties/{id}", schoolHandler.UpdateSpecialty)
			admin.Delete("/specialties/{id}", schoolHandler.DeleteSpecialty)
			r.Get("/packages", schoolHandler.ListPackages)
			staff.Post("/packages", schoolHandler.CreatePackage)
			staff.Post("/packages/with-schedules", schoolHandler.CreatePackageWithSchedules)
			admin.Put("/packages/{id}", schoolHandler.UpdatePackage)
			admin.Delete("/packages/{id}", schoolHandler.CancelPackage)
			admin.Get("/students/{studentId}/packages/{packageId}/plan", schoolHandler.GetPackagePlan)
			admin.Patch("/students/{studentId}/packages/{packageId}/plan", schoolHandler.UpdatePackagePlan)
			r.Get("/enrollments", schoolHandler.ListEnrollments)
			r.Get("/attendance", schoolHandler.ListAttendance)
			staff.Patch("/attendance/{id}", schoolHandler.UpdateAttendance)
			r.Get("/lesson-logs", schoolHandler.ListLessonLogs)
			staff.Post("/lesson-logs", schoolHandler.CreateLessonLog)
			staff.Put("/lesson-logs/{id}", schoolHandler.UpdateLessonLog)
			staff.Delete("/lesson-logs/{id}", schoolHandler.DeleteLessonLog)
			r.Get("/schedules", scheduleHandler.List)
			staff.Post("/schedules", schoolHandler.CreateSchedules)
			staff.Put("/schedules/{id}", schoolHandler.UpdateSchedule)
			staff.Patch("/schedules/{id}/cancel", schoolHandler.CancelSchedule)
			staff.Post("/schedules/{id}/attendance/bulk", scheduleHandler.BulkCheckIn)
			staff.Get("/payments", paymentHandler.List)
			staff.Post("/payments", paymentHandler.Create)
			admin.Delete("/payments/{id}", paymentHandler.Void)
			staff.Get("/teacher-payouts", payoutHandler.List)
			admin.Get("/teacher-payouts/wht", payoutHandler.Withholding)
			admin.Post("/teacher-payouts/generate", payoutHandler.Generate)
			admin.Patch("/teacher-payouts/{id}", payoutHandler.Update)
			admin.Delete("/teacher-payouts/{id}", payoutHandler.Void)
			staff.Get("/positions", payrollHandler.ListPositions)
			admin.Post("/positions", payrollHandler.CreatePosition)
			admin.Put("/positions/{id}", payrollHandler.UpdatePosition)
			admin.Delete("/positions/{id}", payrollHandler.DeletePosition)
			admin.Get("/employees", payrollHandler.ListEmployees)
			admin.Post("/employees", payrollHandler.UpsertEmployee)
			admin.Delete("/employees/{userId}", payrollHandler.DeleteEmployee)
			admin.Post("/members/register", memberHandler.Register)
			admin.Get("/payroll/runs", payrollHandler.ListRuns)
			admin.Post("/payroll/runs", payrollHandler.CreateRun)
			admin.Get("/payroll/runs/{id}", payrollHandler.GetRun)
			admin.Post("/payroll/runs/{id}/generate", payrollHandler.Generate)
			admin.Post("/payroll/runs/{id}/action", payrollHandler.RunAction)
			admin.Patch("/payroll/payslips/{id}", payrollHandler.UpdatePayslip)
			r.Get("/payroll/my-payslips", payrollHandler.MyPayslips)
			admin.Get("/employees/{userId}/salary-history", payrollHandler.SalaryHistory)
			admin.Get("/payroll/reports/social-security", payrollHandler.ReportSocial)
			admin.Get("/payroll/reports/withholding", payrollHandler.ReportWithholding)
			admin.Get("/payroll/reports/annual-income", payrollHandler.ReportAnnual)
			r.Get("/payroll/my-annual-income", payrollHandler.MyAnnual)
			r.Get("/holidays", holidayHandler.List)
			admin.Post("/holidays", holidayHandler.Create)
			admin.Put("/holidays/{id}", holidayHandler.Update)
			admin.Delete("/holidays/{id}", holidayHandler.Delete)
			staff.Get("/reports/summary", reportHandler.Summary)
			staff.Get("/reports/attendance", reportHandler.Attendance)
			staff.Get("/analytics/students", analyticsHandler.Students)
			staff.Get("/analytics/finance", analyticsHandler.Finance)
			admin.Get("/analytics/staff", analyticsHandler.Staff)
			staff.Get("/analytics/enrollment-heatmap", dashboardHandler.EnrollmentHeatmap)
			staff.Get("/analytics/schedule-heatmap", dashboardHandler.ScheduleHeatmap)
			admin.Get("/audit-logs", auditLogHandler.List)
		})
	})

	// Static file server for uploaded images: GET /uploads/{subpath}
	// Paths are UUID-named and written once, so they are immutable and safe
	// to cache aggressively; HTML/JSON still revalidate normally.
	fileServer := http.FileServer(http.Dir(cfg.UploadDir))
	r.Handle("/uploads/*", http.StripPrefix("/uploads/", http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		fileServer.ServeHTTP(w, req)
	})))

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
