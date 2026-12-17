"""Authentication endpoints: register, login, current user, logout, password change, delete account."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.rate_limit import auth_rate_limiter, rate_limit_dependency
from app.core.security import create_access_token, hash_password, verify_password
from app.database.session import get_db
from app.models.provider import UserAPIKey
from app.models.user import Subscription, User, UserSetting
from app.schemas.auth import (
    MessageResponse,
    PasswordChangeRequest,
    TokenResponse,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _build_user_response(db: Session, user: User) -> UserResponse:
    has_provider = (
        db.query(UserAPIKey.id)
        .filter(
            UserAPIKey.user_id == user.id,
            UserAPIKey.connection_status == "connected",
        )
        .first()
        is not None
    )
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        is_active=user.is_active,
        has_connected_provider=has_provider,
        created_at=user.created_at,
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_dependency(auth_rate_limiter, "auth_register"))],
)
def register(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    """Register a new Buddy AI user and create default settings and subscription."""
    normalized_email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=normalized_email,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.flush()

    db.add(UserSetting(user_id=user.id, display_name=user.full_name))
    db.add(Subscription(user_id=user.id, plan_name="byok_free", status="active"))
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id)
    return TokenResponse(access_token=token, user=_build_user_response(db, user))


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit_dependency(auth_rate_limiter, "auth_login"))],
)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    """Authenticate a user with email and password."""
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated.",
        )

    token = create_access_token(subject=user.id)
    return TokenResponse(access_token=token, user=_build_user_response(db, user))


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Return the authenticated user's profile and provider readiness."""
    return _build_user_response(db, current_user)


@router.post("/logout", response_model=MessageResponse)
def logout(current_user: User = Depends(get_current_user)):
    """Acknowledge logout; client clears its bearer token."""
    return MessageResponse(message="Logged out successfully.")


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update the authenticated user's password."""
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return MessageResponse(message="Password updated successfully.")


@router.delete("/account", response_model=MessageResponse)
def delete_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Permanently delete the authenticated user and all associated data."""
    db.delete(current_user)
    db.commit()
    return MessageResponse(message="Your account and all associated data have been deleted.")
