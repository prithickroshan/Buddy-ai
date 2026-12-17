"""User, UserSetting, Subscription, and ToolPermission ORM models."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database.base import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    """Registered Buddy AI user account."""

    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    settings = relationship("UserSetting", back_populates="user", uselist=False, cascade="all, delete-orphan")
    api_keys = relationship("UserAPIKey", back_populates="user", cascade="all, delete-orphan")
    conversations = relationship("Conversation", back_populates="user", cascade="all, delete-orphan")
    memories = relationship("UserMemory", back_populates="user", cascade="all, delete-orphan")
    uploaded_files = relationship("UploadedFile", back_populates="user", cascade="all, delete-orphan")
    usage_logs = relationship("UsageLog", back_populates="user", cascade="all, delete-orphan")
    subscription = relationship("Subscription", back_populates="user", uselist=False, cascade="all, delete-orphan")
    tool_permissions = relationship("ToolPermission", back_populates="user", cascade="all, delete-orphan")


class UserSetting(Base):
    """Per-user application, chat, voice, and privacy preferences."""

    __tablename__ = "user_settings"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    display_name = Column(String(120), nullable=True)
    theme = Column(String(20), default="dark", nullable=False)
    language = Column(String(20), default="en", nullable=False)
    preferred_provider = Column(String(50), nullable=True)
    preferred_model = Column(String(120), nullable=True)
    stream_responses = Column(Boolean, default=True, nullable=False)
    system_prompt = Column(Text, nullable=True)
    voice_enabled = Column(Boolean, default=False, nullable=False)
    voice_mode = Column(String(20), default="standard", nullable=False)  # standard | custom
    custom_voice_id = Column(String(36), nullable=True)
    voice_name = Column(String(120), nullable=True)
    voice_speed = Column(Float, default=1.0, nullable=False)
    continuous_conversation = Column(Boolean, default=True, nullable=False)
    short_silence_ms = Column(Integer, default=1400, nullable=False)
    response_delay_ms = Column(Integer, default=2200, nullable=False)
    inactivity_reminder_sec = Column(Integer, default=150, nullable=False)
    image_provider = Column(String(40), default="openai", nullable=False)
    image_model = Column(String(80), default="gpt-image-1", nullable=False)
    image_size = Column(String(30), default="1024x1024", nullable=False)
    location_enabled = Column(Boolean, default=False, nullable=False)
    default_location = Column(String(160), nullable=True)
    search_radius_km = Column(Integer, default=5, nullable=False)
    distance_unit = Column(String(10), default="km", nullable=False)
    memory_enabled = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    user = relationship("User", back_populates="settings")


class Subscription(Base):
    """User plan metadata (Buddy AI is BYOK; free tier by default)."""

    __tablename__ = "subscriptions"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    plan_name = Column(String(50), default="byok_free", nullable=False)
    status = Column(String(30), default="active", nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    user = relationship("User", back_populates="subscription")


class ToolPermission(Base):
    """Per-user tool/capability permission flags (voice, file upload, web/memory)."""

    __tablename__ = "tool_permissions"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    tool_name = Column(String(80), nullable=False)
    is_enabled = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    user = relationship("User", back_populates="tool_permissions")
