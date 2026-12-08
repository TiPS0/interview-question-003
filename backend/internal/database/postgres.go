package database

import (
	"context"
	"errors"
	"fmt"
	"log"
	"math/rand/v2"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	maxConnectAttempts = 10
	connectBackoff     = 1 * time.Second
	targetSeedCount    = 50
)

type seedRow struct {
	title  string
	reason string
	status string
}

var approvedReasons = []string{
	"อนุมัติเอกสารเรียบร้อย",
	"ตรวจสอบความถูกต้องแล้ว",
	"เอกสารครบถ้วนตามระเบียบ",
	"ผ่านการตรวจสอบจากหัวหน้างาน",
	"ข้อมูลถูกต้องและสมบูรณ์",
}

var rejectedReasons = []string{
	"ข้อมูลเอกสารไม่ครบถ้วน",
	"เอกสารไม่ตรงตามเงื่อนไข",
	"ลายเซ็นผู้มีอำนาจไม่ครบถ้วน",
	"ยอดเงินในเอกสารไม่ตรงกับใบแนบ",
	"เอกสารหมดอายุ กรุณาส่งใหม่",
}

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

// MigrateAndSeed creates the documents table if needed and seeds up to 50 mockup rows.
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

	if count < targetSeedCount {
		seeds := buildSeedRows(count+1, targetSeedCount)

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

// buildSeedRows generates mockup document rows from startIndex through targetCount inclusive.
func buildSeedRows(startIndex, targetCount int) []seedRow {
	rng := rand.New(rand.NewPCG(uint64(time.Now().UnixNano()), uint64(targetCount)))
	return buildSeedRowsWithRand(startIndex, targetCount, rng)
}

func buildSeedRowsWithRand(startIndex, targetCount int, rng *rand.Rand) []seedRow {
	if startIndex < 1 || startIndex > targetCount {
		return nil
	}

	rows := make([]seedRow, 0, targetCount-startIndex+1)
	for i := startIndex; i <= targetCount; i++ {
		var status string
		var reason string

		switch rng.IntN(4) {
		case 0, 1:
			status = "PENDING"
		case 2:
			status = "APPROVED"
			reason = approvedReasons[rng.IntN(len(approvedReasons))]
		case 3:
			status = "REJECTED"
			reason = rejectedReasons[rng.IntN(len(rejectedReasons))]
		}

		rows = append(rows, seedRow{
			title:  fmt.Sprintf("รายการที่ %d", i),
			reason: reason,
			status: status,
		})
	}

	return rows
}
