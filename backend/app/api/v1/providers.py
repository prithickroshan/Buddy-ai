"""Provider catalog, BYOK connection, validation, and model listing endpoints."""

import asyncio
import time
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.encryption import SecretDecryptionError, decrypt_secret, encrypt_secret, mask_secret
from app.core.rate_limit import provider_rate_limiter, rate_limit_dependency
from app.database.session import get_db
from app.models.provider import UserAPIKey
from app.models.user import User, UserSetting
from app.providers.capabilities import get_model_capabilities
from app.providers.provider_factory import create_provider, get_provider_metadata, list_supported_providers
from app.schemas.auth import MessageResponse
from app.schemas.provider import (
    ModelInfoResponse,
    ProviderConnectRequest,
    ProviderConnectionResponse,
    ProviderInfoResponse,
    ProviderKeyUpdateRequest,
    ProviderValidateRequest,
    ProviderValidationResponse,
)

router = APIRouter(tags=["Providers & Models"])

# Short-lived in-memory cache for per-user model lists: (user_id, provider) -> (expires_at, models)
_MODEL_CACHE: Dict[Tuple[str, str], Tuple[float, List[str]]] = {}
_MODEL_CACHE_TTL_SEC = 300.0


def invalidate_model_cache(user_id: str, provider: Optional[str] = None) -> None:
    if provider:
        _MODEL_CACHE.pop((user_id, provider), None)
    else:
        for key in list(_MODEL_CACHE.keys()):
            if key[0] == user_id:
                _MODEL_CACHE.pop(key, None)


@router.get("/providers", response_model=List[ProviderInfoResponse])
def get_supported_providers():
    """Return all supported AI providers and their BYOK setup instructions."""
    return [
        ProviderInfoResponse(
            slug=meta.slug,
            display_name=meta.display_name,
            description=meta.description,
            requires_api_key=meta.requires_api_key,
            docs_url=meta.docs_url,
            billing_note=meta.billing_note,
            default_base_url=meta.default_base_url,
            instructions=meta.instructions,
            default_models=meta.default_models,
        )
        for meta in list_supported_providers()
    ]


@router.get("/providers/connections", response_model=List[ProviderConnectionResponse])
def get_user_connections(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the authenticated user's connected providers without exposing secrets."""
    return (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == current_user.id)
        .order_by(UserAPIKey.created_at.asc())
        .all()
    )


@router.post(
    "/providers/validate",
    response_model=ProviderValidationResponse,
    dependencies=[Depends(rate_limit_dependency(provider_rate_limiter, "provider_validate"))],
)
async def validate_provider_connection(
    payload: ProviderValidateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Validate a submitted API key or a previously saved key against the live provider."""
    credential = (payload.api_key or "").strip()
    saved_record: Optional[UserAPIKey] = None

    if not credential:
        saved_record = (
            db.query(UserAPIKey)
            .filter(
                UserAPIKey.user_id == current_user.id,
                UserAPIKey.provider == payload.provider,
            )
            .first()
        )
        if not saved_record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No saved connection found for this provider. Please provide an API key.",
            )
        try:
            credential = decrypt_secret(saved_record.encrypted_api_key)
        except SecretDecryptionError as exc:
            saved_record.connection_status = "error"
            db.commit()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    adapter = create_provider(payload.provider, credential)
    valid, status_code, message, models = await adapter.validate_connection()

    if saved_record:
        saved_record.connection_status = "connected" if valid else status_code
        if valid:
            saved_record.last_validated_at = datetime.now(timezone.utc)
        db.commit()

    return ProviderValidationResponse(
        provider=payload.provider,
        valid=valid,
        status_code=status_code,
        message=message,
        models=models,
    )


@router.post(
    "/providers/connect",
    response_model=ProviderConnectionResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_dependency(provider_rate_limiter, "provider_connect"))],
)
async def connect_provider(
    payload: ProviderConnectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Validate an API key against the provider, then encrypt and store it."""
    credential = payload.api_key.strip()
    adapter = create_provider(payload.provider, credential)
    valid, status_code, message, models = await adapter.validate_connection()

    if not valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=message,
        )

    meta = get_provider_metadata(payload.provider)
    chosen_model = payload.selected_model or (models[0] if models else meta.default_models[0])
    encrypted = encrypt_secret(credential)
    masked = mask_secret(credential, payload.provider)
    now = datetime.now(timezone.utc)

    record = (
        db.query(UserAPIKey)
        .filter(
            UserAPIKey.user_id == current_user.id,
            UserAPIKey.provider == payload.provider,
        )
        .first()
    )
    if record:
        record.encrypted_api_key = encrypted
        record.masked_key = masked
        record.selected_model = chosen_model
        record.connection_status = "connected"
        record.last_validated_at = now
    else:
        record = UserAPIKey(
            user_id=current_user.id,
            provider=payload.provider,
            encrypted_api_key=encrypted,
            masked_key=masked,
            selected_model=chosen_model,
            connection_status="connected",
            last_validated_at=now,
        )
        db.add(record)

    setting = db.query(UserSetting).filter(UserSetting.user_id == current_user.id).first()
    if setting and not setting.preferred_provider:
        setting.preferred_provider = payload.provider
        setting.preferred_model = chosen_model

    db.commit()
    db.refresh(record)
    invalidate_model_cache(current_user.id, payload.provider)
    return record


@router.put(
    "/providers/{provider}/key",
    response_model=ProviderConnectionResponse,
    dependencies=[Depends(rate_limit_dependency(provider_rate_limiter, "provider_update"))],
)
async def replace_provider_key(
    provider: str,
    payload: ProviderKeyUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Validate and replace an existing provider API key."""
    record = (
        db.query(UserAPIKey)
        .filter(
            UserAPIKey.user_id == current_user.id,
            UserAPIKey.provider == provider,
        )
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provider connection not found.",
        )

    credential = payload.api_key.strip()
    adapter = create_provider(provider, credential)
    valid, _, message, models = await adapter.validate_connection()
    if not valid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=message)

    record.encrypted_api_key = encrypt_secret(credential)
    record.masked_key = mask_secret(credential, provider)
    if payload.selected_model:
        record.selected_model = payload.selected_model
    elif not record.selected_model and models:
        record.selected_model = models[0]
    record.connection_status = "connected"
    record.last_validated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(record)
    invalidate_model_cache(current_user.id, provider)
    return record


@router.delete("/providers/{provider}", response_model=MessageResponse)
def delete_provider_connection(
    provider: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete the user's provider connection and its encrypted key."""
    record = (
        db.query(UserAPIKey)
        .filter(
            UserAPIKey.user_id == current_user.id,
            UserAPIKey.provider == provider,
        )
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provider connection not found.",
        )

    db.delete(record)

    setting = db.query(UserSetting).filter(UserSetting.user_id == current_user.id).first()
    if setting and setting.preferred_provider == provider:
        remaining = (
            db.query(UserAPIKey)
            .filter(UserAPIKey.user_id == current_user.id, UserAPIKey.provider != provider)
            .first()
        )
        setting.preferred_provider = remaining.provider if remaining else None
        setting.preferred_model = remaining.selected_model if remaining else None

    db.commit()
    invalidate_model_cache(current_user.id, provider)
    return MessageResponse(message=f"{provider.capitalize()} connection removed.")


@router.get("/models", response_model=List[ModelInfoResponse])
async def list_available_models(
    provider: Optional[str] = Query(default=None),
    refresh: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return available models for the authenticated user's connected providers (cached + concurrent)."""
    query = db.query(UserAPIKey).filter(
        UserAPIKey.user_id == current_user.id,
        UserAPIKey.connection_status == "connected",
    )
    if provider:
        query = query.filter(UserAPIKey.provider == provider)

    connections = query.all()
    if not connections:
        return []

    now = time.monotonic()

    async def _fetch_conn_models(conn: UserAPIKey) -> Tuple[str, List[str]]:
        cache_key = (current_user.id, conn.provider)
        if not refresh:
            cached = _MODEL_CACHE.get(cache_key)
            if cached and cached[0] > now:
                return conn.provider, cached[1]
        try:
            secret = decrypt_secret(conn.encrypted_api_key)
            adapter = create_provider(conn.provider, secret)
            models = await adapter.list_models()
        except SecretDecryptionError:
            return conn.provider, []
        except Exception:
            models = get_provider_metadata(conn.provider).default_models
        _MODEL_CACHE[cache_key] = (now + _MODEL_CACHE_TTL_SEC, models)
        return conn.provider, models

    fetched = await asyncio.gather(*[_fetch_conn_models(c) for c in connections])

    results: List[ModelInfoResponse] = []
    for prov_slug, models in fetched:
        for model_id in models:
            results.append(
                ModelInfoResponse(
                    id=model_id,
                    name=model_id,
                    provider=prov_slug,
                    capabilities=get_model_capabilities(prov_slug, model_id),
                )
            )

    return results
