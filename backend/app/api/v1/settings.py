"""User settings endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User, UserSetting
from app.schemas.workspace import UserSettingResponse, UserSettingUpdateRequest

router = APIRouter(prefix="/settings", tags=["Settings"])


def _get_or_create_settings(db: Session, user: User) -> UserSetting:
    setting = db.query(UserSetting).filter(UserSetting.user_id == user.id).first()
    if not setting:
        setting = UserSetting(user_id=user.id, display_name=user.full_name)
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


@router.get("", response_model=UserSettingResponse)
def get_settings_endpoint(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the authenticated user's settings."""
    return _get_or_create_settings(db, current_user)


@router.put("", response_model=UserSettingResponse)
def update_settings_endpoint(
    payload: UserSettingUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update the authenticated user's settings."""
    setting = _get_or_create_settings(db, current_user)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(setting, field, value)
    db.commit()
    db.refresh(setting)
    return setting
