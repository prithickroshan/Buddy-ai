"""Base classes and shared types for multi-provider AI architecture."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple


class ProviderError(Exception):
    """Safe, user-facing provider error without leaking secrets or raw payloads."""

    def __init__(self, status_code: str, message: str, http_status: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.http_status = http_status


@dataclass
class ProviderResult:
    """Normalized non-streaming completion result."""

    content: str
    model: str
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0


@dataclass
class ProviderMetadata:
    """Static metadata and setup instructions for a supported AI provider."""

    slug: str
    display_name: str
    description: str
    requires_api_key: bool
    docs_url: str
    instructions: List[str]
    default_models: List[str]
    billing_note: Optional[str] = None
    default_base_url: Optional[str] = None


def map_http_error(status_code: int, body_text: str = "", provider_name: str = "Provider") -> ProviderError:
    """Map provider HTTP status codes to safe, consistent Buddy AI error messages."""
    lowered = body_text.lower()
    if status_code == 401:
        return ProviderError("invalid_api_key", "Invalid API key", 400)
    if status_code == 403:
        return ProviderError("auth_failed", "Provider authentication failed", 400)
    if status_code == 402 or "insufficient_quota" in lowered or "quota" in lowered or "billing" in lowered:
        return ProviderError("insufficient_quota", "Insufficient provider credits or quota", 402)
    if status_code == 429:
        return ProviderError("rate_limit_exceeded", "Rate limit exceeded", 429)
    if status_code >= 500:
        return ProviderError("service_unavailable", "Provider service unavailable", 503)
    return ProviderError("provider_error", f"{provider_name} rejected the request. Please check your configuration.", 400)


class BaseAIProvider(ABC):
    """Abstract interface implemented by every AI provider adapter."""

    slug: str
    default_model: str

    def __init__(self, credential: str) -> None:
        self.credential = credential.strip()

    @abstractmethod
    async def validate_connection(self) -> Tuple[bool, str, str, List[str]]:
        """Verify credentials against the live provider.

        Returns (valid, status_code, message, available_models).
        """

    @abstractmethod
    async def list_models(self) -> List[str]:
        """Return available model IDs for this provider connection."""

    @abstractmethod
    async def generate_response(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        **kwargs: Any,
    ) -> ProviderResult:
        """Generate a complete response."""

    @abstractmethod
    async def stream_response(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        **kwargs: Any,
    ) -> AsyncIterator[Dict[str, Any]]:
        """Yield incremental text chunks and final usage metadata."""
