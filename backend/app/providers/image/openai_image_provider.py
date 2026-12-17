"""OpenAI image generation provider using user-supplied BYOK OpenAI API key."""

import base64
from typing import Optional
import httpx

from app.providers.base import ProviderError, map_http_error
from app.providers.image.base import BaseImageProvider, ImageGenerationResult


class OpenAIImageProvider(BaseImageProvider):
    """OpenAI DALL-E / gpt-image-1 image generation adapter."""

    slug = "openai"
    display_name = "OpenAI Images"
    requires_api_key = True
    default_model = "gpt-image-1"
    supported_sizes = ["1024x1024", "1536x1024", "1024x1536", "1792x1024", "1024x1792"]
    supported_qualities = ["standard", "hd", "high", "medium", "low"]
    base_url = "https://api.openai.com/v1"

    async def validate_connection(self):
        if not self.credential:
            return False, "invalid_api_key", "OpenAI API key is required."
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(
                    f"{self.base_url}/models",
                    headers={"Authorization": f"Bearer {self.credential}"},
                )
        except httpx.RequestError:
            return False, "network_error", "Could not reach OpenAI to validate key."
        if resp.status_code == 200:
            return True, "connected", "OpenAI API key validated."
        if resp.status_code in (401, 403):
            return False, "invalid_api_key", "Invalid OpenAI API key."
        return False, "provider_error", f"OpenAI returned status {resp.status_code}."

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

        payload = {
            "model": chosen_model,
            "prompt": prompt,
            "n": 1,
            "size": chosen_size,
        }
        if chosen_model == "dall-e-3":
            payload["response_format"] = "b64_json"
            payload["quality"] = "hd" if quality == "hd" else "standard"
            if style in ("vivid", "natural"):
                payload["style"] = style
        elif chosen_model == "dall-e-2":
            payload["response_format"] = "b64_json"
            payload["size"] = "1024x1024"
        else:
            # gpt-image-1 uses output_format / quality (low|medium|high)
            payload["quality"] = quality if quality in ("low", "medium", "high") else "medium"

        headers = {
            "Authorization": f"Bearer {self.credential}",
            "Content-Type": "application/json",
        }

        try:
            async with httpx.AsyncClient(timeout=90.0) as client:
                resp = await client.post(
                    f"{self.base_url}/images/generations",
                    headers=headers,
                    json=payload,
                )
        except httpx.RequestError as exc:
            raise ProviderError("network_error", "Network connection failed", 502) from exc

        if resp.status_code != 200:
            raise map_http_error(resp.status_code, resp.text, "OpenAI Image")

        data = resp.json()
        items = data.get("data") or []
        if not items or not items[0].get("b64_json"):
            raise ProviderError(
                "invalid_response",
                "Image provider returned an empty image payload.",
                502,
            )

        raw_bytes = base64.b64decode(items[0]["b64_json"])
        if not raw_bytes:
            raise ProviderError("invalid_response", "Generated image data was empty.", 502)

        return ImageGenerationResult(
            image_bytes=raw_bytes,
            image_format="png",
            dimensions=chosen_size,
            model=chosen_model,
            revised_prompt=items[0].get("revised_prompt"),
        )
