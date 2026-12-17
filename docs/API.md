# Buddy AI API Reference (`/api/v1`)

## Authentication
- `POST /api/v1/auth/register` — Register a new user
- `POST /api/v1/auth/login` — Authenticate and receive JWT bearer token
- `GET /api/v1/auth/me` — Get current user profile and `has_connected_provider`
- `POST /api/v1/auth/logout` — Logout acknowledgement
- `POST /api/v1/auth/change-password` — Update password
- `DELETE /api/v1/auth/account` — Permanently delete user account

## Providers & Models (BYOK)
- `GET /api/v1/providers` — List supported providers (`groq`, `openai`, `ollama`) & setup instructions
- `POST /api/v1/providers/connect` — Validate & save encrypted provider credential
- `GET /api/v1/providers/connections` — List user's connected providers (masked keys only)
- `POST /api/v1/providers/validate` — Validate a submitted or saved provider credential
- `PUT /api/v1/providers/{provider}/key` — Validate & replace an existing key
- `DELETE /api/v1/providers/{provider}` — Remove a provider connection & encrypted key
- `GET /api/v1/models` — List available models for the user's connected providers

## Chat & Conversations
- `POST /api/v1/chat` — Send chat message (non-streaming)
- `POST /api/v1/chat/stream` — Stream chat response via SSE
- `GET /api/v1/conversations` — List user conversations (supports `?search=`)
- `POST /api/v1/conversations` — Create conversation
- `GET /api/v1/conversations/{id}` — Get conversation with ordered messages
- `PUT /api/v1/conversations/{id}` — Rename, pin, archive, or update model
- `DELETE /api/v1/conversations/{id}` — Delete conversation

## Settings, Files, Memories & Usage
- `GET /api/v1/settings` / `PUT /api/v1/settings` — Manage user preferences
- `POST /api/v1/files/upload` / `GET /api/v1/files` / `DELETE /api/v1/files/{id}` — Manage PDF/TXT/CSV/DOCX uploads
- `GET /api/v1/memories` / `POST /api/v1/memories` / `PUT /api/v1/memories/{id}` / `DELETE /api/v1/memories/{id}`
- `GET /api/v1/usage` — Request counts, token totals, and recent logs
- `GET /health` — Service health check
