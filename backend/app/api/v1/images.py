"""Image generation, image/camera upload, provider configuration, and user-isolated image gallery endpoints."""

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.encryption import encrypt_secret, mask_secret
from app.core.rate_limit import chat_rate_limiter, rate_limit_dependency
from app.core.security import decode_access_token
from app.database.session import get_db
from app.models.multimodal import GeneratedImage
from app.models.provider import UserAPIKey
from app.models.user import User, UserSetting
from app.providers.image.provider_factory import (
    SUPPORTED_IMAGE_PROVIDER_SLUGS,
    create_image_provider,
    list_image_providers,
)
from app.schemas.auth import MessageResponse
from app.services.image_generation_service import generate_and_store_image

router = APIRouter(prefix="/images", tags=["Images & Gallery"])

ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


class ImageGenerateRequest(BaseModel):
    prompt: str = Field(..., min_length=2, max_length=4000)
    provider: Optional[str] = Field(default=None, max_length=40)
    model: Optional[str] = Field(default=None, max_length=120)
    size: Optional[str] = Field(default=None, max_length=30)
    quality: str = Field(default="standard")
    style: Optional[str] = Field(default="vivid")
    conversation_id: Optional[str] = None


class ImageProviderConnectRequest(BaseModel):
    provider: str = Field(..., max_length=40)
    api_key: str = Field(..., min_length=1, max_length=500)
    model: Optional[str] = Field(default=None, max_length=120)
    set_as_default: bool = True


class ImageItemResponse(BaseModel):
    id: str
    source_type: str
    provider: Optional[str] = None
    model: Optional[str] = None
    prompt: Optional[str] = None
    image_format: str
    image_dimensions: Optional[str] = None
    size_bytes: int
    generation_status: str
    file_url: str
    created_at: datetime


def _to_response(record: GeneratedImage) -> ImageItemResponse:
    return ImageItemResponse(
        id=record.id,
        source_type=record.source_type,
        provider=record.provider,
        model=record.model,
        prompt=record.prompt,
        image_format=record.image_format,
        image_dimensions=record.image_dimensions,
        size_bytes=record.size_bytes,
        generation_status=record.generation_status,
        file_url=f"/api/v1/images/{record.id}/file",
        created_at=record.created_at,
    )


@router.get("/providers")
def get_image_generation_providers(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return supported image generation providers and user connection/default status."""
    rows = (
        db.query(UserAPIKey)
        .filter(
            UserAPIKey.user_id == current_user.id,
            UserAPIKey.provider.in_(SUPPORTED_IMAGE_PROVIDER_SLUGS),
        )
        .all()
    )
    row_map = {r.provider: r for r in rows}
    setting = db.query(UserSetting).filter(UserSetting.user_id == current_user.id).first()
    active_provider = setting.image_provider if setting else "openai"

    providers = []
    for item in list_image_providers():
        conn = row_map.get(item["slug"])
        is_connected = bool(conn and conn.connection_status == "connected")
        providers.append(
            {
                **item,
                "connected": is_connected,
                "masked_key": conn.masked_key if conn else None,
                "connection_status": conn.connection_status if conn else "not_connected",
                "is_default": item["slug"] == active_provider,
            }
        )
    return {
        "providers": providers,
        "active_provider": active_provider,
        "active_model": setting.image_model if setting else "gpt-image-1",
        "active_size": setting.image_size if setting else "1024x1024",
    }


@router.post("/providers/connect")
async def connect_image_provider(
    payload: ImageProviderConnectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Validate and save an encrypted image-generation provider credential (API key or URL)."""
    slug = payload.provider.strip().lower()
    if slug not in SUPPORTED_IMAGE_PROVIDER_SLUGS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported image provider '{payload.provider}'.",
        )

    credential = payload.api_key.strip()
    adapter = create_image_provider(slug, credential)
    valid, status_code, message = await adapter.validate_connection()
    if not valid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=message)

    existing = (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == current_user.id, UserAPIKey.provider == slug)
        .first()
    )
    masked = credential if slug == "local_sd" else mask_secret(credential)
    encrypted = encrypt_secret(credential)
    now = datetime.now(timezone.utc)

    if existing:
        existing.encrypted_api_key = encrypted
        existing.masked_key = masked
        existing.connection_status = status_code
        existing.last_validated_at = now
        if payload.model:
            existing.selected_model = payload.model
    else:
        db.add(
            UserAPIKey(
                user_id=current_user.id,
                provider=slug,
                encrypted_api_key=encrypted,
                masked_key=masked,
                selected_model=payload.model or adapter.default_model,
                connection_status=status_code,
                last_validated_at=now,
            )
        )

    if payload.set_as_default:
        setting = db.query(UserSetting).filter(UserSetting.user_id == current_user.id).first()
        if not setting:
            setting = UserSetting(user_id=current_user.id, display_name=current_user.full_name)
            db.add(setting)
        setting.image_provider = slug
        setting.image_model = payload.model or adapter.default_model
        if setting.image_size not in adapter.supported_sizes:
            setting.image_size = adapter.supported_sizes[0]

    db.commit()
    return {
        "provider": slug,
        "connected": True,
        "masked_key": masked,
        "message": message,
    }


@router.delete("/providers/{provider}", response_model=MessageResponse)
def disconnect_image_provider(
    provider: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Remove a saved image-generation provider credential."""
    slug = provider.strip().lower()
    record = (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == current_user.id, UserAPIKey.provider == slug)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Provider connection not found.")
    db.delete(record)
    db.commit()
    return MessageResponse(message=f"{slug.upper()} image provider disconnected.")


@router.post(
    "/generate",
    response_model=ImageItemResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_dependency(chat_rate_limiter, "image_generate"))],
)
async def generate_image(
    payload: ImageGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate an image using the authenticated user's configured image provider."""
    record = await generate_and_store_image(
        db=db,
        user=current_user,
        prompt=payload.prompt,
        provider=payload.provider,
        model=payload.model,
        size=payload.size,
        quality=payload.quality,
        style=payload.style,
        conversation_id=payload.conversation_id,
    )
    return _to_response(record)


@router.post("/upload", response_model=ImageItemResponse, status_code=status.HTTP_201_CREATED)
async def upload_image(
    file: UploadFile = File(...),
    source_type: str = Form(default="uploaded"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload an image or camera snapshot (PNG, JPG, WEBP) scoped to the authenticated user."""
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Filename is required.")
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Allowed: PNG, JPG, JPEG, WEBP.",
        )

    settings = get_settings()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded image is empty.")
    if len(raw) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds {settings.MAX_UPLOAD_SIZE_MB} MB limit.",
        )

    img_dir = Path(settings.UPLOAD_DIR) / current_user.id / "images"
    img_dir.mkdir(parents=True, exist_ok=True)
    dest = img_dir / f"{uuid.uuid4().hex}{ext}"
    dest.write_bytes(raw)

    clean_source = source_type if source_type in ("uploaded", "camera") else "uploaded"
    record = GeneratedImage(
        user_id=current_user.id,
        source_type=clean_source,
        prompt=file.filename,
        image_storage_path=str(dest),
        image_format=ext.lstrip("."),
        size_bytes=len(raw),
        generation_status="completed",
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return _to_response(record)


@router.get("", response_model=List[ImageItemResponse])
def list_images(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List generated and uploaded images belonging to the authenticated user."""
    rows = (
        db.query(GeneratedImage)
        .filter(GeneratedImage.user_id == current_user.id)
        .order_by(GeneratedImage.created_at.desc())
        .all()
    )
    return [_to_response(r) for r in rows]


@router.get("/{image_id}/file")
def get_image_file(
    image_id: str,
    token: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    authorization: Optional[str] = Query(default=None, alias="auth"),
):
    """Serve a private user image after verifying JWT ownership."""
    raw_token = token or authorization
    if not raw_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
    payload = decode_access_token(raw_token)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token.")

    record = (
        db.query(GeneratedImage)
        .filter(GeneratedImage.id == image_id, GeneratedImage.user_id == payload["sub"])
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found.")

    path = Path(record.image_storage_path)
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image file missing.")

    media_type = "image/jpeg" if record.image_format in ("jpg", "jpeg") else f"image/{record.image_format}"
    return FileResponse(path=path, media_type=media_type)


@router.delete("/{image_id}", response_model=MessageResponse)
def delete_image(
    image_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a user-owned image record and its stored file."""
    record = (
        db.query(GeneratedImage)
        .filter(GeneratedImage.id == image_id, GeneratedImage.user_id == current_user.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found.")

    path = Path(record.image_storage_path)
    if path.exists():
        path.unlink(missing_ok=True)

    db.delete(record)
    db.commit()
    return MessageResponse(message="Image deleted.")
