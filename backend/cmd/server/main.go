package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"example.com/interview-question-003/backend/internal/config"
	"example.com/interview-question-003/backend/internal/database"
	"example.com/interview-question-003/backend/internal/handler"
	"example.com/interview-question-003/backend/internal/middleware"
	"example.com/interview-question-003/backend/internal/repository"
	"example.com/interview-question-003/backend/internal/service"
)

func main() {
	cfg := config.Load()

	startupCtx, cancelStartup := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancelStartup()

	pool, err := database.ConnectWithRetry(startupCtx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database connection failed: %v", err)
	}
	defer pool.Close()

	if err := database.MigrateAndSeed(startupCtx, pool); err != nil {
		log.Fatalf("database migration and seed failed: %v", err)
	}

	docRepo := repository.NewPostgresDocumentRepository(pool)
	docService := service.NewDocumentService(docRepo)
	docHandler := handler.NewDocumentHandler(docService)
	healthHandler := handler.NewHealthHandler(pool)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", healthHandler.Health)
	mux.HandleFunc("GET /api/documents", docHandler.ListDocuments)
	mux.HandleFunc("POST /api/documents/decision", docHandler.ApplyDecision)

	httpHandler := middleware.Recover(
		middleware.Logging(
			middleware.CORS(cfg.AllowedOrigin, mux),
		),
	)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           httpHandler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		log.Printf("Go API server listening on http://localhost:%s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server error: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	shutdownCtx, cancelShutdown := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancelShutdown()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Fatalf("graceful shutdown failed: %v", err)
	}
	log.Println("server stopped cleanly")
}
