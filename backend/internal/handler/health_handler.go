package handler

import (
	"context"
	"log"
	"net/http"
	"time"
)

// DBPinger verifies database connectivity.
type DBPinger interface {
	Ping(ctx context.Context) error
}

type HealthResponse struct {
	Status    string `json:"status"`
	Service   string `json:"service"`
	Timestamp string `json:"timestamp"`
}

// HealthHandler handles health check requests.
type HealthHandler struct {
	db DBPinger
}

// NewHealthHandler creates a HealthHandler backed by the given database pinger.
func NewHealthHandler(db DBPinger) *HealthHandler {
	return &HealthHandler{db: db}
}

// Health handles GET /api/health.
func (h *HealthHandler) Health(w http.ResponseWriter, r *http.Request) {
	if h.db == nil {
		writeJSON(w, http.StatusServiceUnavailable, HealthResponse{
			Status:    "unavailable",
			Service:   "example.com/interview-question-003-api",
			Timestamp: time.Now().UTC().Format(time.RFC3339),
		})
		return
	}

	pingCtx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()

	if err := h.db.Ping(pingCtx); err != nil {
		log.Printf("health check db ping failed: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, HealthResponse{
			Status:    "unavailable",
			Service:   "example.com/interview-question-003-api",
			Timestamp: time.Now().UTC().Format(time.RFC3339),
		})
		return
	}

	writeJSON(w, http.StatusOK, HealthResponse{
		Status:    "ok",
		Service:   "example.com/interview-question-003-api",
		Timestamp: time.Now().UTC().Format(time.RFC3339),
	})
}
