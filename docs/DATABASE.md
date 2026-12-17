# Buddy AI Database Schema

Managed via Alembic (`backend/migrations/`).

## Tables
- `users`: Account credentials (Argon2id `hashed_password`), email, full name.
- `user_settings`: Theme, language, preferred provider/model, streaming toggle, voice settings, memory toggle.
- `ai_providers`: Supported provider catalog (`groq`, `openai`, `ollama`).
- `user_api_keys`: Per-user encrypted BYOK credentials (`encrypted_api_key`, `masked_key`, `selected_model`, `connection_status`, `last_validated_at`) with unique constraint `(user_id, provider)`.
- `conversations`: User-owned chat threads (`is_pinned`, `is_archived`, `provider`, `model`).
- `messages`: Ordered chat messages (`role`, `content`, `token_count`).
- `user_memories`: User-controlled structured personal memories.
- `uploaded_files`: File metadata and extracted text (`.pdf`, `.txt`, `.csv`, `.docx`).
- `usage_logs`: Per-request token and status metadata (no secrets).
- `subscriptions`: Plan metadata (`byok_free`).
- `tool_permissions`: Per-user capability flags.
