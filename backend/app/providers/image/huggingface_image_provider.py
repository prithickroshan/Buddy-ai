"""Hugging Face Inference API image generation provider (FLUX / SDXL)."""

from typing import Optional, Tuple
import httpx

from app.providers.base import ProviderError, map_http_error
from app.providers.image.base import BaseImageProvider, ImageGenerationResult


class HuggingFaceImageProvider(BaseImageProvider):
    """Hugging Face Inference API adapter using user-supplied HF access token."""

    slug = "huggingface"
    display_name = "Hugging Face Inference"
    requires_api_key = True
    default_model = "black-forest-labs/FLUX.1-schnell"
    supported_sizes = ["1024x1024", "768x768", "1024x768", "768x1024"]
    supported_qualities = ["standard", "hd"]
    base_url = "https://router.huggingface.co/hf-inference/models"

    async def validate_connection(self) -> Tuple[bool, str, str]:
        if not self.credential:
            return False, "invalid_api_key", "Hugging Face token is required."
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(
                    "https://huggingface.co/api/whoami-v2",
                    headers={"Authorization": f"Bearer {self.credential}"},
                )
        except httpx.RequestError:
            return False, "network_error", "Could not reach Hugging Face to validate token."
        if resp.status_code == 200:
            return True, "connected", "Hugging Face token validated."
        if resp.status_code in (401, 403):
            return False, "invalid_api_key", "Invalid Hugging Face access token."
        return False, "provider_error", f"Hugging Face returned status {resp.status_code}."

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
        w_str, h_str = chosen_size.split("x")

        payload = {
            "inputs": prompt,
            "parameters": {
                "width": int(w_str),
                "height": int(h_str),
                "num_inference_steps": 8 if "schnell" in chosen_model.lower() else 28,
            },
        }
        headers = {
            "Authorization": f"Bearer {self.credential}",
            "Content-Type": "application/json",
            "Accept": "image/png",
        }

        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                resp = await client.post(
                    f"{self.base_url}/{chosen_model}",
                    headers=headers,
                    json=payload,
                )
        except httpx.RequestError as exc:
            raise ProviderError("network_error", "Network connection to Hugging Face failed.", 502) from exc

        if resp.status_code != 200:
            raise map_http_error(resp.status_code, resp.text, "Hugging Face Image")

        content_type = resp.headers.get("content-type", "").lower()
        raw_bytes = resp.content
        if not raw_bytes or "json" in content_type:
            raise ProviderError(
                "invalid_response",
                "Hugging Face did not return image bytes. The model may still be loading.",
                502,
            )

        fmt = "jpeg" if "jpeg" in content_type or "jpg" in content_type else "png"
        return ImageGenerationResult(
            image_bytes=raw_bytes,
            image_format=fmt,
            dimensions=chosen_size,
            model=chosen_model,
        )
