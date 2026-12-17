"""AIProvider catalog and UserAPIKey (encrypted BYOK credentials) models."""

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database.base import Base
from app.models.user import _utcnow, _uuid


class AIProvider(Base):
    """Supported AI provider metadata."""

    __tablename__ = "ai_providers"

    id = Column(String(36), primary_key=True, default=_uuid)
    slug = Column(String(50), unique=True, nullable=False, index=True)
    display_name = Column(String(100), nullable=False)
    description = Column(Text, nullable=False)
    requires_api_key = Column(Boolean, default=True, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    docs_url = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)


class UserAPIKey(Base):
    """Encrypted per-user AI provider connection."""

    __tablename__ = "user_api_keys"
    __table_args__ = (
        UniqueConstraint("user_id", "provider", name="uq_user_provider"),
    )

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(50), nullable=False, index=True)
    encrypted_api_key = Column(Text, nullable=False)
    masked_key = Column(String(120), nullable=False)
    selected_model = Column(String(120), nullable=True)
    connection_status = Column(String(40), default="connected", nullable=False)
    last_validated_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    user = relationship("User", back_populates="api_keys")
