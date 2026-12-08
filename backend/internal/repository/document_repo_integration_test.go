//go:build integration

package repository_test

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"
	"time"

	"example.com/interview-question-003/backend/internal/database"
	"example.com/interview-question-003/backend/internal/model"
	"example.com/interview-question-003/backend/internal/repository"
	"github.com/jackc/pgx/v5/pgxpool"
)

func setupTestRepo(t *testing.T) (*repository.PostgresDocumentRepository, *pgxpool.Pool) {
	t.Helper()

	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set; skipping PostgreSQL integration test")
	}
	if !strings.Contains(dsn, "_test") {
		t.Fatalf("refusing to run integration tests against non-test database URL: %s", dsn)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	pool, err := database.ConnectWithRetry(ctx, dsn)
	if err != nil {
		t.Fatalf("connect test database: %v", err)
	}
	t.Cleanup(pool.Close)

	if _, err := pool.Exec(ctx, "DROP TABLE IF EXISTS documents"); err != nil {
		t.Fatalf("reset documents table: %v", err)
	}
	if err := database.MigrateAndSeed(ctx, pool); err != nil {
		t.Fatalf("migrate and seed test database: %v", err)
	}

	return repository.NewPostgresDocumentRepository(pool), pool
}

func TestPostgresDocumentRepository_Integration(t *testing.T) {
	repo, _ := setupTestRepo(t)
	ctx := context.Background()

	docs, err := repo.ListAll(ctx)
	if err != nil {
		t.Fatalf("ListAll() error: %v", err)
	}
	if len(docs) != 10 {
		t.Fatalf("expected 10 seeded documents, got %d", len(docs))
	}

	// ID 1 is PENDING in seed data; approve it.
	updated, err := repo.ApplyDecision(ctx, []int64{1}, model.StatusApproved, "Integration test approval")
	if err != nil {
		t.Fatalf("ApplyDecision() error: %v", err)
	}
	if len(updated) != 1 || updated[0].Status != model.StatusApproved || updated[0].Reason != "Integration test approval" {
		t.Fatalf("unexpected updated document: %+v", updated)
	}

	// Re-deciding ID 1 (now APPROVED) must fail with ErrInvalidState.
	if _, err := repo.ApplyDecision(ctx, []int64{1, 4}, model.StatusRejected, "Should conflict"); !errors.Is(err, repository.ErrInvalidState) {
		t.Fatalf("expected ErrInvalidState, got %v", err)
	}

	// Verify ID 4 remained PENDING (transaction rolled back).
	afterConflict, err := repo.ListAll(ctx)
	if err != nil {
		t.Fatalf("ListAll() after conflict error: %v", err)
	}
	for _, d := range afterConflict {
		if d.ID == 4 && d.Status != model.StatusPending {
			t.Fatalf("expected document 4 to remain PENDING after rollback, got %s", d.Status)
		}
	}

	// Non-existent ID must fail with ErrNotFound.
	if _, err := repo.ApplyDecision(ctx, []int64{9999}, model.StatusApproved, "Missing"); !errors.Is(err, repository.ErrNotFound) {
		t.Fatalf("expected ErrNotFound, got %v", err)
	}
}
