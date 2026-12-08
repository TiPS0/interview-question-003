package model

import "time"

// DocumentStatus represents the lifecycle state of a document.
type DocumentStatus string

const (
	StatusPending  DocumentStatus = "PENDING"
	StatusApproved DocumentStatus = "APPROVED"
	StatusRejected DocumentStatus = "REJECTED"
)

// DecisionAction represents a user decision submitted for pending documents.
type DecisionAction string

const (
	ActionApprove DecisionAction = "APPROVE"
	ActionReject  DecisionAction = "REJECT"
)

// Document represents a single approval item in the system.
type Document struct {
	ID        int64          `json:"id"`
	Title     string         `json:"title"`
	Reason    string         `json:"reason"`
	Status    DocumentStatus `json:"status"`
	CreatedAt time.Time      `json:"createdAt"`
	UpdatedAt time.Time      `json:"updatedAt"`
}

// DocumentsResponse is the JSON payload returned by GET /api/documents.
type DocumentsResponse struct {
	Documents []Document `json:"documents"`
}

// DecisionRequest is the JSON payload accepted by POST /api/documents/decision.
type DecisionRequest struct {
	IDs    []int64        `json:"ids"`
	Action DecisionAction `json:"action"`
	Reason string         `json:"reason"`
}

// DecisionResponse is the JSON payload returned by POST /api/documents/decision.
type DecisionResponse struct {
	UpdatedCount int        `json:"updatedCount"`
	Documents    []Document `json:"documents"`
}

// ErrorResponse is the structured JSON error payload returned on 4xx/5xx responses.
type ErrorResponse struct {
	Error   string `json:"error"`
	Message string `json:"message"`
}
