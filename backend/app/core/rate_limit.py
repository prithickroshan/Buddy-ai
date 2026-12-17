"""Lightweight sliding-window in-memory rate limiter for API protection."""

import time
from collections import defaultdict, deque
from threading import Lock
from fastapi import HTTPException, Request, status


class RateLimiter:
    """Sliding-window rate limiter keyed by client IP + bucket."""

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            q = self._hits[key]
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= self.max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please wait a moment and try again.",
                )
            q.append(now)


auth_rate_limiter = RateLimiter(max_requests=20, window_seconds=60)
provider_rate_limiter = RateLimiter(max_requests=20, window_seconds=60)
chat_rate_limiter = RateLimiter(max_requests=40, window_seconds=60)


def rate_limit_dependency(limiter: RateLimiter, bucket: str):
    """Return a FastAPI dependency enforcing rate limits per client IP."""

    def _dependency(request: Request) -> None:
        client_host = request.client.host if request.client else "unknown"
        limiter.check(f"{bucket}:{client_host}")

    return _dependency
