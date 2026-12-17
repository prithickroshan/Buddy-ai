"""Base interface for AI image generation providers."""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import List, Optional, Tuple


@dataclass
class ImageGenerationResult:
    """Normalized image generation output."""

    image_bytes: bytes
    image_format: str
    dimensions: str
    model: str
    revised_prompt: Optional[str] = None


class BaseImageProvider(ABC):
    """Abstract base class for image generation providers."""

    slug: str
    display_name: str
    requires_api_key: bool = True
    default_model: str
    supported_sizes: List[str]
    supported_qualities: List[str]

    def __init__(self, credential: str) -> None:
        self.credential = (credential or "").strip()

    async def validate_connection(self) -> Tuple[bool, str, str]:
        """Verify credentials or endpoint reachability. Returns (valid, status_code, message)."""
        if self.requires_api_key and not self.credential:
            return False, "invalid_api_key", "API key is required."
        return True, "connected", f"{self.display_name} credentials saved."

    @abstractmethod
    async def generate_image(
        self,
        prompt: str,
        model: Optional[str] = None,
        size: str = "1024x1024",
        quality: str = "standard",
        style: Optional[str] = None,
    ) -> ImageGenerationResult:
        """Generate an image from a text prompt and return validated bytes."""
