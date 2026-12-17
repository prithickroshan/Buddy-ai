"""Dedicated image-generation service separating image creation from text LLMs."""

import re
import uuid
from pathlib import Path
from typing import Any, Dict, Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.encryption import SecretDecryptionError, decrypt_secret
from app.models.chat import Conversation, Message
from app.models.multimodal import GeneratedImage
from app.models.provider import UserAPIKey
from app.models.user import User, UserSetting
from app.models.workspace import UsageLog
from app.providers.base import ProviderError
from app.providers.image.provider_factory import (
    SUPPORTED_IMAGE_PROVIDER_SLUGS,
    create_image_provider,
    list_image_providers,
)

_NON_IMAGE_EXCLUSIONS = re.compile(
    r"\b(code|script|function|class|component|sql|query|json|yaml|xml|html|css|"
    r"table|list|summary|report|essay|email|poem|story|password|token|key|"
    r"mermaid|flowchart|chart|graph|regex|test|unit test|api|endpoint|schema|"
    r"plan|schedule|roadmap|markdown|csv|spreadsheet)\b",
    re.IGNORECASE,
)

_EXPLICIT_IMAGE_PHRASES = (
    "generate an image",
    "generate image",
    "generate a picture",
    "generate picture",
    "generate a photo",
    "generate photo",
    "generate artwork",
    "generate an artwork",
    "generate a logo",
    "generate logo",
    "generate a poster",
    "generate an illustration",
    "create an image",
    "create image",
    "create a picture",
    "create a photo",
    "create a logo",
    "create a poster",
    "create an illustration",
    "create artwork",
    "create an artwork",
    "make an image",
    "make a picture",
    "make a photo",
    "make a realistic",
    "render an image",
    "render a ",
    "design a logo",
    "design a poster",
    "design an icon",
    "design a banner",
    "design a wallpaper",
    "paint a ",
    "paint an ",
    "paint me ",
    "sketch a ",
    "sketch an ",
    "sketch me ",
    "draw a ",
    "draw an ",
    "draw me ",
    "illustrate ",
    "/imagine ",
)

_IMAGE_VERB_NOUN_RE = re.compile(
    r"\b(?:generate|create|make|draw|paint|sketch|render|design|illustrate|produce|craft|imagine)\s+"
    r"(?:me\s+)?(?:an?|some|the)?\s*(?:[\w-]+\s+){0,3}"
    r"(?:image|picture|photo|photograph|portrait|illustration|artwork|art|painting|drawing|sketch|"
    r"logo|poster|icon|avatar|wallpaper|banner|scene|graphic|3d\s+render|cartoon|anime|concept\s+art|digital\s+art)\b",
    re.IGNORECASE,
)

_LEAD_STRIP_RE = re.compile(
    r"^(?:(?:can\s+you|could\s+you|would\s+you|please|buddy(?:\s+ai)?)\s+)*"
    r"(?:/imagine\s+|"
    r"(?:generate|create|make|render|produce|craft)\s+(?:me\s+)?(?:an?|the)?\s*"
    r"(?:new\s+|realistic\s+)?(?:image|picture|photo|photograph|artwork|illustration)\s*(?:of|showing|depicting|with|for)?\s*)",
    re.IGNORECASE,
)


def is_image_generation_intent(message: str, has_images: bool = False) -> Tuple[bool, str]:
    """Detect whether a natural-language prompt asks to generate an image.

    Returns (is_image_intent, cleaned_prompt).
    """
    if has_images:
        return False, message

    text = (message or "").strip()
    if not text:
        return False, ""

    lowered = text.lower()
    if _NON_IMAGE_EXCLUSIONS.search(lowered) and not any(
        p in lowered for p in ("generate an image", "generate image", "create an image", "create image", "/imagine")
    ):
        return False, text

    matched = any(phrase in lowered for phrase in _EXPLICIT_IMAGE_PHRASES) or bool(_IMAGE_VERB_NOUN_RE.search(text))
    if not matched:
        return False, text

    cleaned = _LEAD_STRIP_RE.sub("", text).strip(" :.-")
    return True, cleaned or text


def _get_provider_meta(slug: str) -> Dict[str, Any]:
    for item in list_image_providers():
        if item["slug"] == slug:
            return item
    return {}


def resolve_image_provider_config(
    db: Session,
    user: User,
    requested_provider: Optional[str] = None,
    requested_model: Optional[str] = None,
    requested_size: Optional[str] = None,
) -> Tuple[str, str, str, str]:
    """Resolve (provider_slug, credential, model, size) for image generation."""
    setting = db.query(UserSetting).filter(UserSetting.user_id == user.id).first()

    connected_rows = (
        db.query(UserAPIKey)
        .filter(
            UserAPIKey.user_id == user.id,
            UserAPIKey.provider.in_(SUPPORTED_IMAGE_PROVIDER_SLUGS),
            UserAPIKey.connection_status == "connected",
        )
        .all()
    )
    connected_map = {row.provider: row for row in connected_rows}

    target_provider = (requested_provider or "").strip().lower() or None
    if not target_provider:
        preferred = (setting.image_provider if setting and setting.image_provider else None)
        if preferred and (preferred in connected_map or preferred == "local_sd"):
            target_provider = preferred
        elif connected_rows:
            # Prefer OpenAI if connected, otherwise first connected image provider
            target_provider = "openai" if "openai" in connected_map else connected_rows[0].provider
        else:
            target_provider = preferred or "openai"

    if target_provider not in SUPPORTED_IMAGE_PROVIDER_SLUGS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported image provider '{target_provider}'.",
        )

    meta = _get_provider_meta(target_provider)
    conn = connected_map.get(target_provider)

    if target_provider == "local_sd":
        if conn:
            try:
                secret = decrypt_secret(conn.encrypted_api_key)
            except SecretDecryptionError as exc:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        else:
            secret = "http://127.0.0.1:7860"
    else:
        if not conn:
            display_name = meta.get("display_name", target_provider.upper())
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"No connected {display_name} key found for image generation. "
                    "Please configure your image provider key in Settings -> Image Generation."
                ),
            )
        try:
            secret = decrypt_secret(conn.encrypted_api_key)
        except SecretDecryptionError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    valid_models = meta.get("models") or []
    chosen_model = requested_model
    if not chosen_model and setting and setting.image_provider == target_provider and setting.image_model in valid_models:
        chosen_model = setting.image_model
    if not chosen_model:
        chosen_model = meta.get("default_model") or (valid_models[0] if valid_models else "gpt-image-1")

    valid_sizes = meta.get("sizes") or ["1024x1024"]
    chosen_size = requested_size or (setting.image_size if setting else None) or valid_sizes[0]
    if chosen_size not in valid_sizes:
        chosen_size = valid_sizes[0]

    return target_provider, secret, chosen_model, chosen_size


async def generate_and_store_image(
    db: Session,
    user: User,
    prompt: str,
    provider: Optional[str] = None,
    model: Optional[str] = None,
    size: Optional[str] = None,
    quality: str = "standard",
    style: Optional[str] = None,
    conversation_id: Optional[str] = None,
) -> GeneratedImage:
    """Generate an image via the configured provider, store it on disk, and log DB records."""
    clean_prompt = (prompt or "").strip()
    if len(clean_prompt) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a descriptive prompt for image generation.",
        )

    target_provider, secret, chosen_model, chosen_size = resolve_image_provider_config(
        db=db,
        user=user,
        requested_provider=provider,
        requested_model=model,
        requested_size=size,
    )

    import sys
    from app.providers.image import provider_factory as _pf

    factory_fn = create_image_provider
    if factory_fn is _pf.create_image_provider:
        images_mod = sys.modules.get("app.api.v1.images")
        if images_mod and getattr(images_mod, "create_image_provider", None) is not _pf.create_image_provider:
            factory_fn = images_mod.create_image_provider

    adapter = factory_fn(target_provider, secret)
    try:
        result = await adapter.generate_image(
            prompt=clean_prompt,
            model=chosen_model,
            size=chosen_size,
            quality=quality,
            style=style,
        )
    except ProviderError as exc:
        db.add(
            UsageLog(
                user_id=user.id,
                provider=target_provider,
                model=chosen_model,
                status=exc.status_code,
            )
        )
        db.commit()
        raise HTTPException(status_code=exc.http_status, detail=exc.message)

    settings = get_settings()
    img_dir = Path(settings.UPLOAD_DIR) / user.id / "images"
    img_dir.mkdir(parents=True, exist_ok=True)
    dest = img_dir / f"{uuid.uuid4().hex}.{result.image_format}"
    dest.write_bytes(result.image_bytes)

    record = GeneratedImage(
        user_id=user.id,
        conversation_id=conversation_id,
        source_type="generated",
        provider=target_provider,
        model=result.model,
        prompt=clean_prompt,
        image_storage_path=str(dest),
        image_format=result.image_format,
        image_dimensions=result.dimensions,
        size_bytes=len(result.image_bytes),
        generation_status="completed",
    )
    db.add(record)
    db.add(
        UsageLog(
            user_id=user.id,
            provider=target_provider,
            model=result.model,
            status="image_generated",
        )
    )
    db.commit()
    db.refresh(record)
    return record


async def generate_image_in_conversation(
    db: Session,
    user: User,
    raw_message: str,
    prompt: str,
    conversation_id: Optional[str] = None,
    provider: Optional[str] = None,
    model: Optional[str] = None,
    size: Optional[str] = None,
    quality: str = "standard",
    style: Optional[str] = None,
    existing_user_msg: Optional[Message] = None,
) -> Dict[str, Any]:
    """Generate an image and persist both user and assistant messages in conversation history."""
    conversation: Optional[Conversation] = None
    if conversation_id:
        conversation = (
            db.query(Conversation)
            .filter(Conversation.id == conversation_id, Conversation.user_id == user.id)
            .first()
        )
        if not conversation:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    elif existing_user_msg:
        conversation = (
            db.query(Conversation)
            .filter(Conversation.id == existing_user_msg.conversation_id, Conversation.user_id == user.id)
            .first()
        )

    cleaned_title = " ".join(raw_message.strip().split())
    derived_title = cleaned_title[:57] + "..." if len(cleaned_title) > 60 else (cleaned_title or "Generated Image")

    if not conversation:
        conversation = Conversation(
            user_id=user.id,
            title=derived_title,
        )
        db.add(conversation)
        db.flush()
    elif conversation.title == "New Chat":
        conversation.title = derived_title

    if existing_user_msg:
        user_msg = existing_user_msg
    else:
        user_msg = Message(
            conversation_id=conversation.id,
            user_id=user.id,
            role="user",
            content=raw_message.strip(),
        )
        db.add(user_msg)
        db.flush()

    db.commit()
    db.refresh(conversation)
    db.refresh(user_msg)

    record = await generate_and_store_image(
        db=db,
        user=user,
        prompt=prompt,
        provider=provider,
        model=model,
        size=size,
        quality=quality,
        style=style,
        conversation_id=conversation.id,
    )

    assistant_msg = Message(
        conversation_id=conversation.id,
        user_id=user.id,
        role="assistant",
        content=f"Generated image for **{record.prompt}**:",
        provider=record.provider,
        model=record.model,
        image_id=record.id,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return {
        "conversation": conversation,
        "user_message": user_msg,
        "assistant_message": assistant_msg,
        "generated_image": record,
    }
