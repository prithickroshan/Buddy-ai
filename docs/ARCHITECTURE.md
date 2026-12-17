# Buddy AI Architecture

## Overview
Buddy AI is a multi-user **Bring Your Own API Key (BYOK)** AI assistant platform:

- **Frontend (`frontend/`)**: Next.js App Router (JavaScript/JSX + Tailwind CSS). Communicates with the backend via REST and Server-Sent Events (SSE). Never stores or receives plaintext provider API keys after saving.
- **Backend (`backend/`)**: FastAPI + SQLAlchemy + Alembic. Enforces JWT authentication, rate limiting, user-level data isolation, AES-256-GCM encryption for provider credentials, and a pluggable multi-provider AI abstraction layer.
- **Database**: PostgreSQL (Neon-compatible with SSL) managed via Alembic migrations.

## Multi-Provider BYOK Flow
1. User registers or logs in -> receives a signed JWT bearer token.
2. First-time users without a connected provider are routed to `/onboarding/provider`.
3. User submits their Groq key, OpenAI key, or Ollama local server URL.
4. Backend `POST /api/v1/providers/connect` validates the credential against the live provider (`GET /models` or `GET /api/tags`).
5. On success, the backend encrypts the credential with AES-256-GCM (`ENCRYPTION_KEY`) and stores only `encrypted_api_key` + `masked_key` in `user_api_keys`.
6. On chat (`/api/v1/chat` or `/api/v1/chat/stream`), the backend loads the authenticated user's connection, decrypts the credential in memory, calls the selected provider adapter, persists messages, and logs token usage.
