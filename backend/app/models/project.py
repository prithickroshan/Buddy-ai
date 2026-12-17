"""GeneratedProject ORM model for Buddy AI Website & App Builder."""

from sqlalchemy import Column, DateTime, ForeignKey, String, Text

from app.database.base import Base
from app.models.user import _utcnow, _uuid


class GeneratedProject(Base):
    """User-owned generated application metadata and stack configuration."""

    __tablename__ = "generated_projects"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    project_type = Column(String(60), nullable=False)
    stack_json = Column(Text, nullable=False)
    files_json = Column(Text, default="[]", nullable=False)
    zip_storage_path = Column(String(500), nullable=True)
    status = Column(String(30), default="generated", nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)
