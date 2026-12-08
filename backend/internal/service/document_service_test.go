package service

import (
	"context"
	"errors"
	"testing"

	"example.com/interview-question-003/backend/internal/model"
	"example.com/interview-question-003/backend/internal/repository"
)

type mockDocumentRepo struct {
	listAllFn       func(ctx context.Context) ([]model.Document, error)
	applyDecisionFn func(ctx context.Context, ids []int64, status model.DocumentStatus, reason string) ([]model.Document, error)
}

func (m *mockDocumentRepo) ListAll(ctx context.Context) ([]model.Document, error) {
	return m.listAllFn(ctx)
}

func (m *mockDocumentRepo) ApplyDecision(
	ctx context.Context,
	ids []int64,
	status model.DocumentStatus,
	reason string,
) ([]model.Document, error) {
	return m.applyDecisionFn(ctx, ids, status, reason)
}

func TestListDocuments(t *testing.T) {
	expected := []model.Document{
		{ID: 1, Title: "รายการที่ 1", Status: model.StatusPending},
	}
	svc := NewDocumentService(&mockDocumentRepo{
		listAllFn: func(ctx context.Context) ([]model.Document, error) {
			return expected, nil
		},
	})

	docs, err := svc.ListDocuments(context.Background())
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(docs) != 1 || docs[0].ID != 1 {
		t.Fatalf("unexpected documents: %+v", docs)
	}
}

func TestApplyDecision_SuccessAndTrim(t *testing.T) {
	var capturedStatus model.DocumentStatus
	var capturedReason string

	svc := NewDocumentService(&mockDocumentRepo{
		applyDecisionFn: func(ctx context.Context, ids []int64, status model.DocumentStatus, reason string) ([]model.Document, error) {
			capturedStatus = status
			capturedReason = reason
			return []model.Document{
				{ID: 1, Title: "รายการที่ 1", Status: status, Reason: reason},
			}, nil
		},
	})

	updated, err := svc.ApplyDecision(context.Background(), model.DecisionRequest{
		IDs:    []int64{1},
		Action: model.ActionApprove,
		Reason: "  เอกสารครบถ้วน  ",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if capturedStatus != model.StatusApproved {
		t.Errorf("expected status %q, got %q", model.StatusApproved, capturedStatus)
	}
	if capturedReason != "เอกสารครบถ้วน" {
		t.Errorf("expected trimmed reason, got %q", capturedReason)
	}
	if len(updated) != 1 {
		t.Errorf("expected 1 updated document, got %d", len(updated))
	}
}

func TestApplyDecision_ValidationErrors(t *testing.T) {
	svc := NewDocumentService(&mockDocumentRepo{
		applyDecisionFn: func(ctx context.Context, ids []int64, status model.DocumentStatus, reason string) ([]model.Document, error) {
			t.Fatal("repository should not be called on validation error")
			return nil, nil
		},
	})

	cases := []struct {
		name string
		req  model.DecisionRequest
	}{
		{
			name: "empty ids",
			req:  model.DecisionRequest{IDs: []int64{}, Action: model.ActionApprove, Reason: "ok"},
		},
		{
			name: "non-positive id",
			req:  model.DecisionRequest{IDs: []int64{0}, Action: model.ActionApprove, Reason: "ok"},
		},
		{
			name: "invalid action",
			req:  model.DecisionRequest{IDs: []int64{1}, Action: "DELETE", Reason: "ok"},
		},
		{
			name: "blank reason",
			req:  model.DecisionRequest{IDs: []int64{1}, Action: model.ActionReject, Reason: "   \t\n  "},
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := svc.ApplyDecision(context.Background(), tc.req)
			if !errors.Is(err, ErrValidation) {
				t.Fatalf("expected ErrValidation, got %v", err)
			}
		})
	}
}

func TestApplyDecision_PropagatesConflict(t *testing.T) {
	svc := NewDocumentService(&mockDocumentRepo{
		applyDecisionFn: func(ctx context.Context, ids []int64, status model.DocumentStatus, reason string) ([]model.Document, error) {
			return nil, repository.ErrInvalidState
		},
	})

	_, err := svc.ApplyDecision(context.Background(), model.DecisionRequest{
		IDs:    []int64{2},
		Action: model.ActionReject,
		Reason: "ไม่ผ่านเกณฑ์",
	})
	if !errors.Is(err, repository.ErrInvalidState) {
		t.Fatalf("expected ErrInvalidState, got %v", err)
	}
}
