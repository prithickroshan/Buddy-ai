# Buddy AI Deployment Guide

## Local Development (Windows PowerShell)

### 1. Backend
```powershell
cd "D:\Buddy ai\backend"
copy .env.example .env
# Edit .env with your DATABASE_URL, JWT_SECRET_KEY, and ENCRYPTION_KEY
.\.venv\Scripts\alembic upgrade head
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```powershell
cd "D:\Buddy ai\frontend"
copy .env.example .env.local
npm run dev
```

## Production Deployment

### Database (Neon PostgreSQL)
1. Create a Neon project and copy the connection string (`postgresql://...?sslmode=require`).
2. Set `DATABASE_URL` in Render to that Neon URL.
3. Run Alembic migrations: `alembic upgrade head`.

### Backend (Render)
- Root Directory: `backend`
- Build Command: `pip install -r requirements.txt && alembic upgrade head`
- Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Environment Variables:
  - `DATABASE_URL` (Neon PostgreSQL URL with `sslmode=require`)
  - `JWT_SECRET_KEY` (strong random 32+ char secret)
  - `ENCRYPTION_KEY` (base64url-encoded 32-byte key, separate from DB credentials)
  - `CORS_ORIGINS` (your Vercel frontend URL, e.g. `https://buddy-ai.vercel.app`)
- Health Check Path: `/health`

### Frontend (Vercel)
- Root Directory: `frontend`
- Framework Preset: `Next.js`
- Environment Variables:
  - `NEXT_PUBLIC_API_URL` (your Render backend URL, e.g. `https://buddy-ai-api.onrender.com`)
