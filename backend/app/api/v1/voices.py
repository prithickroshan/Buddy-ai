"""Custom voice upload, cloning, synthesis, and management endpoints."""

import uuid
from datetime import datetime
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.encryption import SecretDecryptionError, decrypt_secret, encrypt_secret, mask_secret
from app.core.security import decode_access_token
from app.database.session import get_db
from app.models.provider import UserAPIKey
from app.models.user import User, UserSetting
from app.models.voice import CustomVoice
from app.schemas.auth import MessageResponse
from app.services.voice_service import VoiceProviderError, get_voice_provider

router = APIRouter(prefix="/voices", tags=["Custom Voices"])

ALLOWED_AUDIO_EXTS = {".wav", ".mp3", ".m4a", ".webm", ".ogg"}
MAX_AUDIO_MB = 10


class VoiceProviderKeyRequest(BaseModel):
    provider: str = Field(default="elevenlabs", pattern="^(elevenlabs)$")
    api_key: str = Field(..., min_length=4, max_length=500)


class SpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2500)


class CustomVoiceResponse(BaseModel):
    id: str
    provider: str
    provider_voice_id: Optional[str] = None
    display_name: str
    sample_format: str
    sample_size_bytes: int
    consent_confirmed: bool
    status: str
    error_message: Optional[str] = None
    sample_url: str
    created_at: datetime


def _to_response(v: CustomVoice) -> CustomVoiceResponse:
    return CustomVoiceResponse(
        id=v.id,
        provider=v.provider,
        provider_voice_id=v.provider_voice_id,
        display_name=v.display_name,
        sample_format=v.sample_format,
        sample_size_bytes=v.sample_size_bytes,
        consent_confirmed=v.consent_confirmed,
        status=v.status,
        error_message=v.error_message,
        sample_url=f"/api/v1/voices/{v.id}/sample",
        created_at=v.created_at,
    )


@router.get("")
def list_custom_voices(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List the user's custom voices and ElevenLabs BYOK connection status."""
    voices = (
        db.query(CustomVoice)
        .filter(CustomVoice.user_id == current_user.id)
        .order_by(CustomVoice.created_at.desc())
        .all()
    )
    conn = (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == current_user.id, UserAPIKey.provider == "elevenlabs")
        .first()
    )
    return {
        "voices": [_to_response(v) for v in voices],
        "provider_connected": bool(conn and conn.connection_status == "connected"),
        "masked_key": conn.masked_key if conn else None,
    }


@router.post("/provider-key")
async def connect_voice_provider_key(
    payload: VoiceProviderKeyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Validate and store encrypted ElevenLabs API key for voice cloning."""
    adapter = get_voice_provider(payload.provider, payload.api_key)
    valid, msg = await adapter.validate_key()
    if not valid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    encrypted = encrypt_secret(payload.api_key.strip())
    masked = mask_secret(payload.api_key.strip(), payload.provider)
    conn = (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == current_user.id, UserAPIKey.provider == payload.provider)
        .first()
    )
    if conn:
        conn.encrypted_api_key = encrypted
        conn.masked_key = masked
        conn.connection_status = "connected"
    else:
        conn = UserAPIKey(
            user_id=current_user.id,
            provider=payload.provider,
            encrypted_api_key=encrypted,
            masked_key=masked,
            connection_status="connected",
        )
        db.add(conn)
    db.commit()
    return {"connected": True, "masked_key": masked, "message": msg}


@router.delete("/provider-key", response_model=MessageResponse)
def disconnect_voice_provider_key(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conn = (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == current_user.id, UserAPIKey.provider == "elevenlabs")
        .first()
    )
    if conn:
        db.delete(conn)
        db.commit()
    return MessageResponse(message="Voice provider key removed.")


@router.post("/upload", response_model=CustomVoiceResponse, status_code=status.HTTP_201_CREATED)
async def upload_voice_sample(
    file: UploadFile = File(...),
    display_name: str = Form(..., min_length=2, max_length=120),
    consent_confirmed: bool = Form(...),
    provider: str = Form(default="elevenlabs"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload or record a user voice sample after explicit ownership/consent confirmation."""
    if not consent_confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must confirm that you own this voice or have explicit permission to use it.",
        )

    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Audio filename is required.")
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_AUDIO_EXTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported audio format. Allowed: WAV, MP3, M4A, WEBM, OGG.",
        )

    raw = await file.read()
    if len(raw) < 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Audio sample is too short or empty.",
        )
    if len(raw) > MAX_AUDIO_MB * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Audio sample exceeds {MAX_AUDIO_MB} MB limit.",
        )

    settings = get_settings()
    voice_dir = Path(settings.UPLOAD_DIR) / current_user.id / "voices"
    voice_dir.mkdir(parents=True, exist_ok=True)
    dest = voice_dir / f"{uuid.uuid4().hex}{ext}"
    dest.write_bytes(raw)

    record = CustomVoice(
        user_id=current_user.id,
        provider=provider,
        display_name=display_name.strip(),
        sample_storage_path=str(dest),
        sample_format=ext.lstrip("."),
        sample_size_bytes=len(raw),
        consent_confirmed=True,
        status="uploaded",
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return _to_response(record)


@router.post("/{voice_id}/clone", response_model=CustomVoiceResponse)
async def clone_voice(
    voice_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Clone an uploaded voice sample using the user's connected voice-cloning provider."""
    record = (
        db.query(CustomVoice)
        .filter(CustomVoice.id == voice_id, CustomVoice.user_id == current_user.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Voice profile not found.")

    conn = (
        db.query(UserAPIKey)
        .filter(
            UserAPIKey.user_id == current_user.id,
            UserAPIKey.provider == record.provider,
            UserAPIKey.connection_status == "connected",
        )
        .first()
    )
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please connect your ElevenLabs API key in Voice Settings to clone this voice.",
        )

    try:
        secret = decrypt_secret(conn.encrypted_api_key)
    except SecretDecryptionError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    path = Path(record.sample_storage_path)
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Audio sample file missing.")

    adapter = get_voice_provider(record.provider, secret)
    try:
        remote_id = await adapter.create_cloned_voice(
            name=record.display_name,
            audio_bytes=path.read_bytes(),
            filename=path.name,
            content_type=f"audio/{record.sample_format}",
        )
        record.provider_voice_id = remote_id
        record.status = "cloned"
        record.error_message = None
        db.commit()
        db.refresh(record)
        return _to_response(record)
    except VoiceProviderError as exc:
        record.status = "failed"
        record.error_message = exc.message
        db.commit()
        raise HTTPException(status_code=exc.http_status, detail=exc.message)


@router.post("/{voice_id}/speak")
async def speak_with_custom_voice(
    voice_id: str,
    payload: SpeakRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Synthesize speech audio using the user's cloned voice."""
    record = (
        db.query(CustomVoice)
        .filter(CustomVoice.id == voice_id, CustomVoice.user_id == current_user.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Voice not found.")
    if not record.provider_voice_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Voice is not cloned yet. Falling back to standard voice.",
        )

    conn = (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == current_user.id, UserAPIKey.provider == record.provider)
        .first()
    )
    if not conn:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Voice provider key missing.")

    secret = decrypt_secret(conn.encrypted_api_key)
    adapter = get_voice_provider(record.provider, secret)
    try:
        audio_bytes = await adapter.synthesize_speech(record.provider_voice_id, payload.text)
        return Response(content=audio_bytes, media_type="audio/mpeg")
    except VoiceProviderError as exc:
        raise HTTPException(status_code=exc.http_status, detail=exc.message)


@router.get("/{voice_id}/sample")
def get_voice_sample(
    voice_id: str,
    token: str = Query(...),
    db: Session = Depends(get_db),
):
    """Serve a user's private uploaded audio sample after JWT verification."""
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token.")
    record = (
        db.query(CustomVoice)
        .filter(CustomVoice.id == voice_id, CustomVoice.user_id == payload["sub"])
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Voice sample not found.")
    path = Path(record.sample_storage_path)
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sample file missing.")
    return FileResponse(path=path, media_type=f"audio/{record.sample_format}")


@router.post("/{voice_id}/default")
def set_default_custom_voice(
    voice_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = (
        db.query(CustomVoice)
        .filter(CustomVoice.id == voice_id, CustomVoice.user_id == current_user.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Voice not found.")

    setting = db.query(UserSetting).filter(UserSetting.user_id == current_user.id).first()
    if setting:
        setting.voice_mode = "custom"
        setting.custom_voice_id = record.id
        db.commit()
    return {"voice_mode": "custom", "custom_voice_id": record.id}


@router.delete("/{voice_id}", response_model=MessageResponse)
async def delete_custom_voice(
    voice_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = (
        db.query(CustomVoice)
        .filter(CustomVoice.id == voice_id, CustomVoice.user_id == current_user.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Voice not found.")

    if record.provider_voice_id:
        conn = (
            db.query(UserAPIKey)
            .filter(UserAPIKey.user_id == current_user.id, UserAPIKey.provider == record.provider)
            .first()
        )
        if conn:
            try:
                secret = decrypt_secret(conn.encrypted_api_key)
                await get_voice_provider(record.provider, secret).delete_voice(record.provider_voice_id)
            except Exception:
                pass

    Path(record.sample_storage_path).unlink(missing_ok=True)
    db.delete(record)

    setting = db.query(UserSetting).filter(UserSetting.user_id == current_user.id).first()
    if setting and setting.custom_voice_id == voice_id:
        setting.voice_mode = "standard"
        setting.custom_voice_id = None

    db.commit()
    return MessageResponse(message="Custom voice deleted.")
