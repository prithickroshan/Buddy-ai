"""Stability AI image generation provider (Stable Image Core / SD 3.5)."""

from typing import Optional, Tuple
import httpx

from app.providers.base import ProviderError, map_http_error
from app.providers.image.base import BaseImageProvider, ImageGenerationResult

_SIZE_TO_ASPECT = {
    "1024x1024": "1:1",
    "1536x1024": "3:2",
    "1024x1536": "2:3",
    "1792x1024": "16:9",
    "1024x1792": "9:16",
}


class StabilityImageProvider(BaseImageProvider):
    """Stability AI v2beta image generation adapter."""

    slug = "stability"
    display_name = "Stability AI"
    requires_api_key = True
    default_model = "stable-image-core"
    supported_sizes = ["1024x1024", "1536x1024", "1024x1536", "1792x1024", "1024x1792"]
    supported_qualities = ["standard", "hd"]
    base_url = "https://api.stability.ai/v2beta/stable-image/generate"

    async def validate_connection(self) -> Tuple[bool, str, str]:
        if not self.credential:
            return False, "invalid_api_key", "Stability AI API key is required."
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(
                    "https://api.stability.ai/v1/user/account",
                    headers={"Authorization": f"Bearer {self.credential}"},
                )
        except httpx.RequestError:
            return False, "network_error", "Could not reach Stability AI to validate key."
        if resp.status_code == 200:
            return True, "connected", "Stability AI API key validated."
        if resp.status_code in (401, 403):
            return False, "invalid_api_key", "Invalid Stability AI API key."
        return False, "provider_error", f"Stability AI returned status {resp.status_code}."

    async def generate_image(
        self,
        prompt: str,
        model: Optional[str] = None,
        size: str = "1024x1024",
        quality: str = "standard",
        style: Optional[str] = None,
    ) -> ImageGenerationResult:
        chosen_model = model or self.default_model
        chosen_size = size if size in self.supported_sizes else "1024x1024"
        aspect_ratio = _SIZE_TO_ASPECT.get(chosen_size, "1:1")

        endpoint = f"{self.base_url}/sd3" if chosen_model.startswith("sd3") else f"{self.base_url}/core"
        form_data = {
            "prompt": prompt,
            "aspect_ratio": aspect_ratio,
            "output_format": "png",
        }
        if chosen_model.startswith("sd3"):
            form_data["model"] = chosen_model

        headers = {
            "Authorization": f"Bearer {self.credential}",
            "Accept": "image/*",
        }

        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                resp = await client.post(
                    endpoint,
                    headers=headers,
                    data=form_data,
                    files={"none": ("", b"")},
                )
        except httpx.RequestError as exc:
            raise ProviderError("network_error", "Network connection to Stability AI failed.", 502) from exc

        if resp.status_code != 200:
            raise map_http_error(resp.status_code, resp.text, "Stability AI")

        raw_bytes = resp.content
        if not raw_bytes:
            raise ProviderError("invalid_response", "Stability AI returned empty image data.", 502)

        return ImageGenerationResult(
            image_bytes=raw_bytes,
            image_format="png",
            dimensions=chosen_size,
            model=chosen_model,
        )
