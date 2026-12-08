package database

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	maxConnectAttempts = 10
	connectBackoff     = 1 * time.Second
)

// ConnectWithRetry establishes a pgxpool connection with bounded retries for container startup races.
func ConnectWithRetry(ctx context.Context, databaseURL string) (*pgxpool.Pool, error) {
	var lastErr error

	for attempt := 1; attempt <= maxConnectAttempts; attempt++ {
		pool, err := pgxpool.New(ctx, databaseURL)
		if err == nil {
			if pingErr := pool.Ping(ctx); pingErr == nil {
				return pool, nil
			} else {
				lastErr = pingErr
				pool.Close()
			}
		} else {
			lastErr = err
		}

		log.Printf("database connection attempt %d/%d failed: %v", attempt, maxConnectAttempts, lastErr)
		if attempt == maxConnectAttempts {
			break
		}

		select {
		case <-ctx.Done():
			return nil, fmt.Errorf("database connection cancelled: %w", ctx.Err())
		case <-time.After(connectBackoff):
		}
	}

	return nil, fmt.Errorf("failed to connect to database after %d attempts: %w", maxConnectAttempts, lastErr)
}

// MigrateAndSeed creates the documents table if needed and seeds 10 mockup rows when empty.
func MigrateAndSeed(ctx context.Context, pool *pgxpool.Pool) error {
	const createTableSQL = `
CREATE TABLE IF NOT EXISTS documents (
	id SERIAL PRIMARY KEY,
	title VARCHAR(255) NOT NULL,
	reason TEXT NOT NULL DEFAULT '',
	status VARCHAR(20) NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`

	if _, err := pool.Exec(ctx, createTableSQL); err != nil {
		return fmt.Errorf("create documents table: %w", err)
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin seed transaction: %w", err)
	}
	defer func() {
		if rbErr := tx.Rollback(ctx); rbErr != nil && !errors.Is(rbErr, pgx.ErrTxClosed) {
			log.Printf("seed rollback failed: %v", rbErr)
		}
	}()

	var count int
	if err := tx.QueryRow(ctx, "SELECT COUNT(*) FROM documents").Scan(&count); err != nil {
		return fmt.Errorf("count documents: %w", err)
	}

	if count == 0 {
		type seedRow struct {
			title  string
			reason string
			status string
		}
		seeds := []seedRow{
			{title: "รายการที่ 1", reason: "", status: "PENDING"},
			{title: "รายการที่ 2", reason: "อนุมัติเอกสารเรียบร้อย", status: "APPROVED"},
			{title: "รายการที่ 3", reason: "ข้อมูลเอกสารไม่ครบถ้วน", status: "REJECTED"},
			{title: "รายการที่ 4", reason: "", status: "PENDING"},
			{title: "รายการที่ 5", reason: "", status: "PENDING"},
			{title: "รายการที่ 6", reason: "ตรวจสอบความถูกต้องแล้ว", status: "APPROVED"},
			{title: "รายการที่ 7", reason: "", status: "PENDING"},
			{title: "รายการที่ 8", reason: "เอกสารไม่ตรงตามเงื่อนไข", status: "REJECTED"},
			{title: "รายการที่ 9", reason: "", status: "PENDING"},
			{title: "รายการที่ 10", reason: "", status: "PENDING"},
		}

		const insertSQL = `INSERT INTO documents (title, reason, status) VALUES ($1, $2, $3)`
		for _, s := range seeds {
			if _, err := tx.Exec(ctx, insertSQL, s.title, s.reason, s.status); err != nil {
				return fmt.Errorf("seed document %q: %w", s.title, err)
			}
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit seed transaction: %w", err)
	}

	return nil
}
