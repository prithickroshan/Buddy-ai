"""Usage analytics endpoints scoped to the authenticated user."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.models.workspace import UsageLog
from app.schemas.workspace import UsageLogResponse, UsageSummaryResponse

router = APIRouter(prefix="/usage", tags=["Usage"])


@router.get("", response_model=UsageSummaryResponse)
def get_usage_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return request count, token usage, and recent usage logs for the authenticated user."""
    logs = (
        db.query(UsageLog)
        .filter(UsageLog.user_id == current_user.id)
        .order_by(UsageLog.created_at.desc())
        .limit(100)
        .all()
    )

    by_provider = {}
    total_tokens = 0
    for log in logs:
        total_tokens += log.total_tokens
        entry = by_provider.setdefault(log.provider, {"requests": 0, "tokens": 0})
        entry["requests"] += 1
        entry["tokens"] += log.total_tokens

    return UsageSummaryResponse(
        total_requests=len(logs),
        total_tokens=total_tokens,
        by_provider=by_provider,
        recent_logs=[UsageLogResponse.model_validate(item) for item in logs[:25]],
    )
