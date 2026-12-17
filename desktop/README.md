# Buddy AI Desktop (Tauri Plan)

The `frontend/` Next.js application is structured to remain decoupled from server-only secrets so it can be packaged in a future Windows desktop release using **Tauri**:

- All secrets and provider API keys live exclusively on the FastAPI backend (`backend/`).
- The frontend communicates with the backend strictly via `NEXT_PUBLIC_API_URL` REST and SSE endpoints.
- Voice features use standard Web Speech APIs with graceful fallbacks.
- When ready for Tauri, initialize Tauri in this `desktop/` directory pointing to the static export or hosted frontend URL.
