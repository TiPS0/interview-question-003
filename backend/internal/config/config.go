package config

import "os"

// Config holds runtime configuration loaded from environment variables.
type Config struct {
	Port          string
	AllowedOrigin string
	DatabaseURL   string
}

// Load reads configuration from environment variables with sensible local defaults.
func Load() Config {
	return Config{
		Port:          getEnv("PORT", "8080"),
		AllowedOrigin: getEnv("ALLOWED_ORIGIN", "http://localhost:4200"),
		DatabaseURL:   getEnv("DATABASE_URL", "postgres://appuser:apppassword@localhost:5432/document_approval?sslmode=disable"),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
