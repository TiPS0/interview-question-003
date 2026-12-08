package handler

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"example.com/interview-question-003/backend/internal/model"
	"example.com/interview-question-003/backend/internal/repository"
	"example.com/interview-question-003/backend/internal/service"
)

type mockRepo struct {
	listAllFn       func(ctx context.Context) ([]model.Document, error)
	applyDecisionFn func(ctx context.Context, ids []int64, status model.DocumentStatus, reason string) ([]model.Document, error)
}

func (m *mockRepo) ListAll(ctx context.Context) ([]model.Document, error) {
	return m.listAllFn(ctx)
}

func (m *mockRepo) ApplyDecision(
	ctx context.Context,
	ids []int64,
	status model.DocumentStatus,
	reason string,
) ([]model.Document, error) {
	return m.applyDecisionFn(ctx, ids, status, reason)
}

func TestDocumentHandler_ListDocuments_OK(t *testing.T) {
	h := NewDocumentHandler(service.NewDocumentService(&mockRepo{
		listAllFn: func(ctx context.Context) ([]model.Document, error) {
			return []model.Document{
				{ID: 1, Title: "รายการที่ 1", Status: model.StatusPending},
			}, nil
		},
	}))

	req := httptest.NewRequest(http.MethodGet, "/api/documents", nil)
	rec := httptest.NewRecorder()

	h.ListDocuments(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", rec.Code)
	}

	var resp model.DocumentsResponse
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if len(resp.Documents) != 1 || resp.Documents[0].ID != 1 {
		t.Fatalf("unexpected documents: %+v", resp.Documents)
	}
}

func TestDocumentHandler_ApplyDecision_OK(t *testing.T) {
	h := NewDocumentHandler(service.NewDocumentService(&mockRepo{
		applyDecisionFn: func(ctx context.Context, ids []int64, status model.DocumentStatus, reason string) ([]model.Document, error) {
			return []model.Document{
				{ID: 1, Title: "รายการที่ 1", Status: status, Reason: reason},
			}, nil
		},
	}))

	body := `{"ids":[1],"action":"APPROVE","reason":"เอกสารครบถ้วน"}`
	req := httptest.NewRequest(http.MethodPost, "/api/documents/decision", bytes.NewBufferString(body))
	rec := httptest.NewRecorder()

	h.ApplyDecision(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d (body=%s)", rec.Code, rec.Body.String())
	}

	var resp model.DecisionResponse
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if resp.UpdatedCount != 1 || len(resp.Documents) != 1 {
		t.Fatalf("unexpected response: %+v", resp)
	}
}

func TestDocumentHandler_ApplyDecision_BadRequest(t *testing.T) {
	h := NewDocumentHandler(service.NewDocumentService(&mockRepo{
		applyDecisionFn: func(ctx context.Context, ids []int64, status model.DocumentStatus, reason string) ([]model.Document, error) {
			t.Fatal("repository should not be called on 400")
			return nil, nil
		},
	}))

	cases := []struct {
		name string
		body string
	}{
		{name: "blank reason", body: `{"ids":[1],"action":"APPROVE","reason":"   "}`},
		{name: "empty ids", body: `{"ids":[],"action":"REJECT","reason":"ไม่ผ่าน"}`},
		{name: "invalid action", body: `{"ids":[1],"action":"UNKNOWN","reason":"ok"}`},
		{name: "malformed json", body: `{bad json`},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/documents/decision", bytes.NewBufferString(tc.body))
			rec := httptest.NewRecorder()

			h.ApplyDecision(rec, req)

			if rec.Code != http.StatusBadRequest {
				t.Fatalf("expected status 400, got %d (body=%s)", rec.Code, rec.Body.String())
			}

			var errResp model.ErrorResponse
			if err := json.NewDecoder(rec.Body).Decode(&errResp); err != nil {
				t.Fatalf("decode error response: %v", err)
			}
			if errResp.Error == "" || errResp.Message == "" {
				t.Errorf("expected structured error response, got %+v", errResp)
			}
		})
	}
}

func TestDocumentHandler_ApplyDecision_Conflict(t *testing.T) {
	h := NewDocumentHandler(service.NewDocumentService(&mockRepo{
		applyDecisionFn: func(ctx context.Context, ids []int64, status model.DocumentStatus, reason string) ([]model.Document, error) {
			return nil, repository.ErrInvalidState
		},
	}))

	body := `{"ids":[2],"action":"APPROVE","reason":"อนุมัติ"}`
	req := httptest.NewRequest(http.MethodPost, "/api/documents/decision", bytes.NewBufferString(body))
	rec := httptest.NewRecorder()

	h.ApplyDecision(rec, req)

	if rec.Code != http.StatusConflict {
		t.Fatalf("expected status 409, got %d (body=%s)", rec.Code, rec.Body.String())
	}
}

func TestDocumentHandler_ApplyDecision_NotFound(t *testing.T) {
	h := NewDocumentHandler(service.NewDocumentService(&mockRepo{
		applyDecisionFn: func(ctx context.Context, ids []int64, status model.DocumentStatus, reason string) ([]model.Document, error) {
			return nil, repository.ErrNotFound
		},
	}))

	body := `{"ids":[999],"action":"APPROVE","reason":"อนุมัติ"}`
	req := httptest.NewRequest(http.MethodPost, "/api/documents/decision", bytes.NewBufferString(body))
	rec := httptest.NewRecorder()

	h.ApplyDecision(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected status 404, got %d (body=%s)", rec.Code, rec.Body.String())
	}

	var errResp model.ErrorResponse
	if err := json.NewDecoder(rec.Body).Decode(&errResp); err != nil {
		t.Fatalf("decode error response: %v", err)
	}
	if errResp.Error != "not_found" {
		t.Errorf("expected error code 'not_found', got %q", errResp.Error)
	}
}

func TestDocumentHandler_ListDocuments_InternalError(t *testing.T) {
	h := NewDocumentHandler(service.NewDocumentService(&mockRepo{
		listAllFn: func(ctx context.Context) ([]model.Document, error) {
			return nil, errors.New("db down")
		},
	}))

	req := httptest.NewRequest(http.MethodGet, "/api/documents", nil)
	rec := httptest.NewRecorder()

	h.ListDocuments(rec, req)

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("expected status 500, got %d", rec.Code)
	}
}
