"""Multimodal image storage metadata and provider capability models."""

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database.base import Base
from app.models.user import _utcnow, _uuid


class GeneratedImage(Base):
    """Metadata for user-generated and user-uploaded images (stored outside DB)."""

    __tablename__ = "generated_images"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    conversation_id = Column(
        String(36),
        ForeignKey("conversations.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    source_type = Column(String(20), default="generated", nullable=False)  # "generated" | "uploaded" | "camera"
    provider = Column(String(50), nullable=True)
    model = Column(String(120), nullable=True)
    prompt = Column(Text, nullable=True)
    image_storage_path = Column(String(500), nullable=False)
    image_format = Column(String(20), default="png", nullable=False)
    image_dimensions = Column(String(30), nullable=True)
    size_bytes = Column(Integer, default=0, nullable=False)
    generation_status = Column(String(30), default="completed", nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)


class ProviderCapability(Base):
    """Catalog of provider/model capabilities."""

    __tablename__ = "provider_capabilities"

    id = Column(String(36), primary_key=True, default=_uuid)
    provider = Column(String(50), nullable=False, index=True)
    model = Column(String(120), nullable=False, index=True)
    supports_text = Column(Boolean, default=True, nullable=False)
    supports_vision = Column(Boolean, default=False, nullable=False)
    supports_image_generation = Column(Boolean, default=False, nullable=False)
    supports_streaming = Column(Boolean, default=True, nullable=False)
    supports_tool_calling = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
