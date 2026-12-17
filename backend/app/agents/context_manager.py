"""User-scoped context retrieval for autonomous task planning and execution."""

from typing import Any, Dict
from sqlalchemy.orm import Session

from app.models.agent import ConnectedIntegration
from app.models.user import UserSetting
from app.models.workspace import UploadedFile, UserMemory


def gather_user_context(db: Session, user_id: str) -> Dict[str, Any]:
    """Retrieve user preferences, active memories, uploaded files, and connected integrations."""
    setting = db.query(UserSetting).filter(UserSetting.user_id == user_id).first()
    memories = []
    if not setting or setting.memory_enabled:
        rows = (
            db.query(UserMemory)
            .filter(UserMemory.user_id == user_id)
            .order_by(UserMemory.updated_at.desc())
            .limit(10)
            .all()
        )
        memories = [{"category": m.category, "content": m.content} for m in rows]

    files = (
        db.query(UploadedFile)
        .filter(UploadedFile.user_id == user_id)
        .order_by(UploadedFile.created_at.desc())
        .limit(5)
        .all()
    )
    integrations = (
        db.query(ConnectedIntegration)
        .filter(ConnectedIntegration.user_id == user_id, ConnectedIntegration.status == "connected")
        .all()
    )

    return {
        "preferred_provider": setting.preferred_provider if setting else None,
        "memories": memories,
        "uploaded_files": [{"id": f.id, "name": f.original_filename} for f in files],
        "integrations": [{"id": i.id, "provider": i.provider, "category": i.category} for i in integrations],
    }
