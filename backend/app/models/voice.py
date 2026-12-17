"""CustomVoice ORM model for user-owned voice samples and cloned voice profiles."""

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text

from app.database.base import Base
from app.models.user import _utcnow, _uuid


class CustomVoice(Base):
    """User-owned custom voice recording and optional provider voice clone."""

    __tablename__ = "custom_voices"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(40), default="elevenlabs", nullable=False)
    provider_voice_id = Column(String(120), nullable=True)
    display_name = Column(String(120), nullable=False)
    sample_storage_path = Column(String(500), nullable=False)
    sample_format = Column(String(20), nullable=False)
    sample_size_bytes = Column(Integer, default=0, nullable=False)
    consent_confirmed = Column(Boolean, default=False, nullable=False)
    status = Column(String(30), default="uploaded", nullable=False)  # uploaded | cloned | failed
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)
