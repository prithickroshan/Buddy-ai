"""FastAPI application entrypoint for Buddy AI."""

import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_v1_router
from app.core.config import get_settings
from app.database.session import SessionLocal, engine
from app.models.provider import AIProvider
from app.providers.provider_factory import list_supported_providers


def ensure_schema_columns() -> None:
    """Ensure lightweight additive columns exist on local SQLite databases."""
    try:
        if engine.dialect.name != "sqlite":
            return
        with engine.begin() as conn:
            cols = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(messages)").fetchall()}
            if cols and "image_id" not in cols:
                conn.exec_driver_sql("ALTER TABLE messages ADD COLUMN image_id VARCHAR(36)")
    except Exception:
        pass


def seed_supported_providers() -> None:
    """Ensure the ai_providers catalog table contains supported providers."""
    try:
        db = SessionLocal()
        for meta in list_supported_providers():
            exists = db.query(AIProvider).filter(AIProvider.slug == meta.slug).first()
            if not exists:
                db.add(
                    AIProvider(
                        slug=meta.slug,
                        display_name=meta.display_name,
                        description=meta.description,
                        requires_api_key=meta.requires_api_key,
                        docs_url=meta.docs_url,
                    )
                )
        db.commit()
    except Exception:
        # Tables may not exist yet before Alembic migrations run
        pass
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_schema_columns()
    seed_supported_providers()
    yield


settings = get_settings()

app = FastAPI(
    title="Buddy AI API",
    description="Your AI. Your Voice. Your Buddy. Multi-user BYOK AI assistant platform.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_v1_router)


@app.middleware("http")
async def add_timing_header(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.2f}"
    return response


@app.get("/health", tags=["Health"])
def health_check():
    """Render/load-balancer health check endpoint."""
    return {"status": "ok", "service": "buddy-ai-backend"}
