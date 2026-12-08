package repository

import (
	"context"
	"errors"
	"fmt"
	"log"

	"example.com/interview-question-003/backend/internal/model"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	// ErrNotFound is returned when one or more requested document IDs do not exist.
	ErrNotFound = errors.New("one or more documents not found")
	// ErrInvalidState is returned when any target document is not in PENDING status.
	ErrInvalidState = errors.New("one or more documents are not in PENDING status")
)

// DocumentRepository defines persistence operations for documents.
type DocumentRepository interface {
	ListAll(ctx context.Context) ([]model.Document, error)
	ApplyDecision(ctx context.Context, ids []int64, status model.DocumentStatus, reason string) ([]model.Document, error)
}

// PostgresDocumentRepository implements DocumentRepository backed by PostgreSQL.
type PostgresDocumentRepository struct {
	pool *pgxpool.Pool
}

// NewPostgresDocumentRepository creates a repository backed by the provided pgx pool.
func NewPostgresDocumentRepository(pool *pgxpool.Pool) *PostgresDocumentRepository {
	return &PostgresDocumentRepository{pool: pool}
}

// ListAll returns all documents ordered by id ASC.
func (r *PostgresDocumentRepository) ListAll(ctx context.Context) ([]model.Document, error) {
	const query = `
		SELECT id, title, reason, status, created_at, updated_at
		FROM documents
		ORDER BY id ASC`

	rows, err := r.pool.Query(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("query documents: %w", err)
	}
	defer rows.Close()

	docs := make([]model.Document, 0)
	for rows.Next() {
		var doc model.Document
		if err := rows.Scan(&doc.ID, &doc.Title, &doc.Reason, &doc.Status, &doc.CreatedAt, &doc.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan document: %w", err)
		}
		docs = append(docs, doc)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate documents: %w", err)
	}

	return docs, nil
}

// ApplyDecision atomically updates all specified PENDING documents inside a transaction.
func (r *PostgresDocumentRepository) ApplyDecision(
	ctx context.Context,
	ids []int64,
	status model.DocumentStatus,
	reason string,
) ([]model.Document, error) {
	uniqueIDs := deduplicateIDs(ids)

	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin decision transaction: %w", err)
	}
	defer func() {
		if rbErr := tx.Rollback(ctx); rbErr != nil && !errors.Is(rbErr, pgx.ErrTxClosed) {
			log.Printf("decision rollback failed: %v", rbErr)
		}
	}()

	const lockQuery = `SELECT id, status FROM documents WHERE id = ANY($1) FOR UPDATE`
	rows, err := tx.Query(ctx, lockQuery, uniqueIDs)
	if err != nil {
		return nil, fmt.Errorf("lock target documents: %w", err)
	}

	lockedStatuses := make(map[int64]model.DocumentStatus, len(uniqueIDs))
	for rows.Next() {
		var id int64
		var currentStatus model.DocumentStatus
		if err := rows.Scan(&id, &currentStatus); err != nil {
			rows.Close()
			return nil, fmt.Errorf("scan locked document: %w", err)
		}
		lockedStatuses[id] = currentStatus
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, fmt.Errorf("iterate locked documents: %w", err)
	}
	rows.Close()

	if len(lockedStatuses) != len(uniqueIDs) {
		return nil, ErrNotFound
	}

	for _, id := range uniqueIDs {
		if lockedStatuses[id] != model.StatusPending {
			return nil, ErrInvalidState
		}
	}

	const updateQuery = `
		UPDATE documents
		SET status = $1, reason = $2, updated_at = NOW()
		WHERE id = ANY($3)`
	if _, err := tx.Exec(ctx, updateQuery, status, reason, uniqueIDs); err != nil {
		return nil, fmt.Errorf("update documents: %w", err)
	}

	const selectUpdatedQuery = `
		SELECT id, title, reason, status, created_at, updated_at
		FROM documents
		WHERE id = ANY($1)
		ORDER BY id ASC`
	updatedRows, err := tx.Query(ctx, selectUpdatedQuery, uniqueIDs)
	if err != nil {
		return nil, fmt.Errorf("query updated documents: %w", err)
	}
	defer updatedRows.Close()

	updated := make([]model.Document, 0, len(uniqueIDs))
	for updatedRows.Next() {
		var doc model.Document
		if err := updatedRows.Scan(&doc.ID, &doc.Title, &doc.Reason, &doc.Status, &doc.CreatedAt, &doc.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan updated document: %w", err)
		}
		updated = append(updated, doc)
	}
	if err := updatedRows.Err(); err != nil {
		return nil, fmt.Errorf("iterate updated documents: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit decision transaction: %w", err)
	}

	return updated, nil
}

func deduplicateIDs(ids []int64) []int64 {
	seen := make(map[int64]struct{}, len(ids))
	result := make([]int64, 0, len(ids))
	for _, id := range ids {
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		result = append(result, id)
	}
	return result
}
