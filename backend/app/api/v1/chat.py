"""Chat generation and streaming endpoints."""

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.rate_limit import chat_rate_limiter, rate_limit_dependency
from app.database.session import get_db
from app.models.user import User
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.chat_service import run_chat, stream_chat_events

router = APIRouter(prefix="/chat", tags=["Chat"])


@router.post(
    "",
    response_model=ChatResponse,
    dependencies=[Depends(rate_limit_dependency(chat_rate_limiter, "chat"))],
)
async def chat_completion(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Send a chat message using the authenticated user's BYOK provider connection."""
    return await run_chat(db, current_user, payload)


@router.post(
    "/stream",
    dependencies=[Depends(rate_limit_dependency(chat_rate_limiter, "chat_stream"))],
)
async def chat_stream(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Stream a chat response via Server-Sent Events (SSE)."""
    return StreamingResponse(
        stream_chat_events(db, current_user, payload),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
