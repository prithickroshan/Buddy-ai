"""SQLAlchemy engine and session management tuned for Neon PostgreSQL and SQLite."""

from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session

from app.core.config import get_settings


def build_engine(database_url: str):
    """Create SQLAlchemy engine with Neon-friendly pooling or SQLite config."""
    if database_url.startswith("sqlite"):
        return create_engine(
            database_url,
            pool_pre_ping=True,
            connect_args={"check_same_thread": False},
        )
    return create_engine(
        database_url,
        pool_size=5,
        max_overflow=10,
        pool_timeout=15,
        pool_recycle=300,
        pool_pre_ping=True,
        connect_args={"connect_timeout": 10},
    )


settings = get_settings()
engine = build_engine(settings.normalized_database_url)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
