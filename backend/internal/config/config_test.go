package config

import "testing"

func TestLoad_Defaults(t *testing.T) {
	t.Setenv("PORT", "")
	t.Setenv("ALLOWED_ORIGIN", "")
	t.Setenv("DATABASE_URL", "")

	cfg := Load()

	if cfg.Port != "8080" {
		t.Fatalf("expected default Port 8080, got %q", cfg.Port)
	}
	if cfg.AllowedOrigin != "http://localhost:4200" {
		t.Fatalf("expected default AllowedOrigin http://localhost:4200, got %q", cfg.AllowedOrigin)
	}
	wantDB := "postgres://appuser:apppassword@localhost:5432/document_approval?sslmode=disable"
	if cfg.DatabaseURL != wantDB {
		t.Fatalf("expected default DatabaseURL %q, got %q", wantDB, cfg.DatabaseURL)
	}
}

func TestLoad_EnvOverrides(t *testing.T) {
	t.Setenv("PORT", "9090")
	t.Setenv("ALLOWED_ORIGIN", "https://example.com")
	t.Setenv("DATABASE_URL", "postgres://custom:pass@db:5432/customdb?sslmode=require")

	cfg := Load()

	if cfg.Port != "9090" {
		t.Fatalf("expected Port 9090, got %q", cfg.Port)
	}
	if cfg.AllowedOrigin != "https://example.com" {
		t.Fatalf("expected AllowedOrigin https://example.com, got %q", cfg.AllowedOrigin)
	}
	if cfg.DatabaseURL != "postgres://custom:pass@db:5432/customdb?sslmode=require" {
		t.Fatalf("unexpected DatabaseURL %q", cfg.DatabaseURL)
	}
}
