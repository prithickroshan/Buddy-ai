"""Intelligent media resolution endpoint for images, generation, products, videos, and websites."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.v1.images import _to_response
from app.database.session import get_db
from app.models.user import User
from app.schemas.chat import MessageItemResponse
from app.services.image_generation_service import generate_image_in_conversation
from app.services.media_service import (
    classify_media_intent,
    fetch_website_preview,
    search_products,
    search_videos,
    search_wikimedia_images,
)

router = APIRouter(prefix="/media", tags=["Media"])


class MediaResolveRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    has_images: bool = False
    conversation_id: str | None = None


@router.post("/resolve")
async def resolve_media_request(
    payload: MediaResolveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Classify media intent and execute image search, generation, product, video, or website preview."""
    classified = classify_media_intent(payload.message, payload.has_images)
    intent = classified["intent"]
    query = classified["query"]

    if intent in ("none", "image_identify"):
        return {"intent": intent, "handled": False}

    if intent == "image_search":
        images = await search_wikimedia_images(query)
        if not images:
            return {
                "intent": intent,
                "handled": True,
                "message": f"No public images were found for '{query}'.",
                "items": [],
            }
        return {
            "intent": intent,
            "handled": True,
            "message": f"Here are images for **{query}**:",
            "items": images,
        }

    if intent == "image_generate":
        try:
            res = await generate_image_in_conversation(
                db=db,
                user=current_user,
                raw_message=payload.message,
                prompt=query,
                conversation_id=payload.conversation_id,
            )
            generated = _to_response(res["generated_image"])
            return {
                "intent": intent,
                "handled": True,
                "conversation_id": res["conversation"].id,
                "conversation_title": res["conversation"].title,
                "user_message": MessageItemResponse.model_validate(res["user_message"]).model_dump(mode="json"),
                "assistant_message": MessageItemResponse.model_validate(res["assistant_message"]).model_dump(mode="json"),
                "message": f"Generated image for **{generated.prompt}**:",
                "generated_image": generated.model_dump(mode="json"),
            }
        except Exception as exc:
            detail = getattr(exc, "detail", str(exc))
            return {
                "intent": intent,
                "handled": True,
                "error": detail,
                "message": detail,
            }

    if intent == "website_preview":
        preview = await fetch_website_preview(query)
        return {
            "intent": intent,
            "handled": True,
            "preview": preview,
            "message": preview.get("title") if preview.get("ok") else preview.get("error"),
        }

    if intent == "video_search":
        res = await search_videos(query)
        return {
            "intent": intent,
            "handled": True,
            "videos": res.get("videos", []),
            "message": res.get("message") or f"Videos for **{query}**:",
        }

    if intent == "product_search":
        res = await search_products(query)
        return {
            "intent": intent,
            "handled": True,
            "products": res.get("products", []),
            "message": res.get("message") or f"Products for **{query}**:",
        }

    return {"intent": "none", "handled": False}
