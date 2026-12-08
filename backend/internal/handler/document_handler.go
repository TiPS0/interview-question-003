package handler

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"

	"example.com/interview-question-003/backend/internal/model"
	"example.com/interview-question-003/backend/internal/repository"
	"example.com/interview-question-003/backend/internal/service"
)

// DocumentHandler handles HTTP endpoints for document listing and approval decisions.
type DocumentHandler struct {
	svc service.DocumentService
}

// NewDocumentHandler creates a DocumentHandler backed by the given service.
func NewDocumentHandler(svc service.DocumentService) *DocumentHandler {
	return &DocumentHandler{svc: svc}
}

// ListDocuments handles GET /api/documents.
func (h *DocumentHandler) ListDocuments(w http.ResponseWriter, r *http.Request) {
	docs, err := h.svc.ListDocuments(r.Context())
	if err != nil {
		log.Printf("list documents failed: %v", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to load documents")
		return
	}

	writeJSON(w, http.StatusOK, model.DocumentsResponse{Documents: docs})
}

// ApplyDecision handles POST /api/documents/decision.
func (h *DocumentHandler) ApplyDecision(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)

	var req model.DecisionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_request", "invalid JSON request body")
		return
	}

	updated, err := h.svc.ApplyDecision(r.Context(), req)
	if err != nil {
		switch {
		case errors.Is(err, service.ErrValidation):
			writeError(w, http.StatusBadRequest, "validation_error", err.Error())
		case errors.Is(err, repository.ErrNotFound):
			writeError(w, http.StatusNotFound, "not_found", err.Error())
		case errors.Is(err, repository.ErrInvalidState):
			writeError(w, http.StatusConflict, "conflict", err.Error())
		default:
			log.Printf("apply decision failed: %v", err)
			writeError(w, http.StatusInternalServerError, "internal_error", "failed to apply decision")
		}
		return
	}

	writeJSON(w, http.StatusOK, model.DecisionResponse{
		UpdatedCount: len(updated),
		Documents:    updated,
	})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(payload); err != nil {
		log.Printf("failed to encode JSON response: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, model.ErrorResponse{
		Error:   code,
		Message: message,
	})
}
