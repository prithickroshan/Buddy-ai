"""Local Stable Diffusion (Automatic1111 WebUI API) image generation provider."""

import base64
from typing import Optional
import httpx

from app.providers.base import ProviderError
from app.providers.image.base import BaseImageProvider, ImageGenerationResult


class LocalSDImageProvider(BaseImageProvider):
    """Automatic1111 local image generation adapter; credential holds local URL."""

    slug = "local_sd"
    display_name = "Local Stable Diffusion"
    requires_api_key = False
    default_model = "stable-diffusion"
    supported_sizes = ["512x512", "768x768", "1024x1024"]
    supported_qualities = ["standard"]

    async def validate_connection(self):
        base_url = (self.credential or "http://127.0.0.1:7860").strip().rstrip("/")
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(f"{base_url}/sdapi/v1/sd-models")
        except httpx.RequestError:
            return False, "network_error", f"Could not reach Local Stable Diffusion at {base_url}."
        if resp.status_code == 200:
            return True, "connected", f"Connected to Local Stable Diffusion at {base_url}."
        return False, "provider_error", f"Local Stable Diffusion at {base_url} returned status {resp.status_code}."

    async def generate_image(
        self,
        prompt: str,
        model: Optional[str] = None,
        size: str = "512x512",
        quality: str = "standard",
        style: Optional[str] = None,
    ) -> ImageGenerationResult:
        base_url = (self.credential or "http://127.0.0.1:7860").strip().rstrip("/")
        w_str, h_str = (size.split("x") if "x" in size else ("512", "512"))
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                resp = await client.post(
                    f"{base_url}/sdapi/v1/txt2img",
                    json={"prompt": prompt, "width": int(w_str), "height": int(h_str), "steps": 24},
                )
        except httpx.RequestError as exc:
            raise ProviderError("network_error", "Could not reach local Stable Diffusion server.", 502) from exc

        if resp.status_code != 200:
            raise ProviderError("provider_error", "Local Stable Diffusion rejected the request.", 400)

        images = resp.json().get("images") or []
        if not images:
            raise ProviderError("invalid_response", "No image returned by local Stable Diffusion.", 502)

        return ImageGenerationResult(
            image_bytes=base64.b64decode(images[0]),
            image_format="png",
            dimensions=f"{w_str}x{h_str}",
            model=model or self.default_model,
        )
