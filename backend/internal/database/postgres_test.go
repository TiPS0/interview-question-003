package database

import (
	"fmt"
	"math/rand/v2"
	"testing"
)

func TestBuildSeedRowsFullRange(t *testing.T) {
	rows := buildSeedRows(1, 50)
	if len(rows) != 50 {
		t.Fatalf("expected 50 rows, got %d", len(rows))
	}

	statusCounts := map[string]int{
		"PENDING":  0,
		"APPROVED": 0,
		"REJECTED": 0,
	}

	for i, row := range rows {
		expectedTitle := fmt.Sprintf("รายการที่ %d", i+1)
		if row.title != expectedTitle {
			t.Errorf("row %d: expected title %q, got %q", i, expectedTitle, row.title)
		}

		switch row.status {
		case "PENDING":
			if row.reason != "" {
				t.Errorf("row %d: expected empty reason for PENDING, got %q", i, row.reason)
			}
		case "APPROVED", "REJECTED":
			if row.reason == "" {
				t.Errorf("row %d: expected non-empty reason for %s", i, row.status)
			}
		default:
			t.Fatalf("row %d: unexpected status %q", i, row.status)
		}

		statusCounts[row.status]++
	}

	for _, status := range []string{"PENDING", "APPROVED", "REJECTED"} {
		if statusCounts[status] == 0 {
			t.Errorf("expected at least one row with status %s in 50-row seed", status)
		}
	}
}

func TestBuildSeedRowsPartialRange(t *testing.T) {
	rows := buildSeedRows(11, 50)
	if len(rows) != 40 {
		t.Fatalf("expected 40 rows, got %d", len(rows))
	}

	if rows[0].title != "รายการที่ 11" {
		t.Errorf("expected first title %q, got %q", "รายการที่ 11", rows[0].title)
	}
	if rows[len(rows)-1].title != "รายการที่ 50" {
		t.Errorf("expected last title %q, got %q", "รายการที่ 50", rows[len(rows)-1].title)
	}
}

func TestBuildSeedRowsDeterministic(t *testing.T) {
	rng := rand.New(rand.NewPCG(42, 50))
	rows := buildSeedRowsWithRand(1, 50, rng)
	if len(rows) != 50 {
		t.Fatalf("expected 50 rows, got %d", len(rows))
	}

	seen := map[string]bool{}
	for _, row := range rows {
		seen[row.status] = true
		if row.status == "PENDING" && row.reason != "" {
			t.Errorf("expected empty reason for PENDING, got %q", row.reason)
		}
		if (row.status == "APPROVED" || row.status == "REJECTED") && row.reason == "" {
			t.Errorf("expected non-empty reason for %s", row.status)
		}
	}

	for _, status := range []string{"PENDING", "APPROVED", "REJECTED"} {
		if !seen[status] {
			t.Errorf("expected status %s to be generated", status)
		}
	}
}

func TestBuildSeedRowsOutOfRange(t *testing.T) {
	if rows := buildSeedRows(51, 50); len(rows) != 0 {
		t.Errorf("expected 0 rows when startIndex > targetCount, got %d", len(rows))
	}
	if rows := buildSeedRows(0, 50); len(rows) != 0 {
		t.Errorf("expected 0 rows when startIndex < 1, got %d", len(rows))
	}
}
