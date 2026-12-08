package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"example.com/interview-question-003/backend/internal/model"
	"example.com/interview-question-003/backend/internal/repository"
)

// ErrValidation indicates invalid client input for a document operation.
var ErrValidation = errors.New("validation error")

// DocumentService defines business operations for document approval.
type DocumentService interface {
	ListDocuments(ctx context.Context) ([]model.Document, error)
	ApplyDecision(ctx context.Context, req model.DecisionRequest) ([]model.Document, error)
}

type documentService struct {
	repo repository.DocumentRepository
}

// NewDocumentService creates a DocumentService backed by the given repository.
func NewDocumentService(repo repository.DocumentRepository) DocumentService {
	return &documentService{repo: repo}
}

// ListDocuments returns all documents ordered by id ASC.
func (s *documentService) ListDocuments(ctx context.Context) ([]model.Document, error) {
	return s.repo.ListAll(ctx)
}

// ApplyDecision validates the decision request and delegates atomic updates to the repository.
func (s *documentService) ApplyDecision(ctx context.Context, req model.DecisionRequest) ([]model.Document, error) {
	if len(req.IDs) == 0 {
		return nil, fmt.Errorf("%w: at least one document id is required", ErrValidation)
	}
	for _, id := range req.IDs {
		if id <= 0 {
			return nil, fmt.Errorf("%w: document ids must be positive integers", ErrValidation)
		}
	}

	var targetStatus model.DocumentStatus
	switch req.Action {
	case model.ActionApprove:
		targetStatus = model.StatusApproved
	case model.ActionReject:
		targetStatus = model.StatusRejected
	default:
		return nil, fmt.Errorf("%w: action must be APPROVE or REJECT", ErrValidation)
	}

	trimmedReason := strings.TrimSpace(req.Reason)
	if trimmedReason == "" {
		return nil, fmt.Errorf("%w: reason is required", ErrValidation)
	}

	return s.repo.ApplyDecision(ctx, req.IDs, targetStatus, trimmedReason)
}
