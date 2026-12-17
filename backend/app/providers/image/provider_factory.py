"""Factory for image generation providers."""

from typing import Dict, List, Type

from app.providers.base import ProviderError
from app.providers.image.base import BaseImageProvider
from app.providers.image.huggingface_image_provider import HuggingFaceImageProvider
from app.providers.image.local_sd_provider import LocalSDImageProvider
from app.providers.image.openai_image_provider import OpenAIImageProvider
from app.providers.image.stability_image_provider import StabilityImageProvider

_IMAGE_PROVIDERS: Dict[str, Type[BaseImageProvider]] = {
    "openai": OpenAIImageProvider,
    "huggingface": HuggingFaceImageProvider,
    "stability": StabilityImageProvider,
    "local_sd": LocalSDImageProvider,
}

SUPPORTED_IMAGE_PROVIDER_SLUGS = tuple(_IMAGE_PROVIDERS.keys())


def list_image_providers() -> List[Dict]:
    """Return metadata for supported image generation providers."""
    return [
        {
            "slug": "openai",
            "display_name": "OpenAI Images (gpt-image-1 / DALL-E 3)",
            "requires_api_key": True,
            "credential_label": "OpenAI API Key",
            "credential_placeholder": "sk-...",
            "docs_url": "https://platform.openai.com/api-keys",
            "models": ["gpt-image-1", "dall-e-3", "dall-e-2"],
            "default_model": OpenAIImageProvider.default_model,
            "sizes": OpenAIImageProvider.supported_sizes,
            "qualities": OpenAIImageProvider.supported_qualities,
            "styles": ["vivid", "natural"],
        },
        {
            "slug": "huggingface",
            "display_name": "Hugging Face Inference (FLUX / SDXL)",
            "requires_api_key": True,
            "credential_label": "Hugging Face Access Token",
            "credential_placeholder": "hf_...",
            "docs_url": "https://huggingface.co/settings/tokens",
            "models": [
                "black-forest-labs/FLUX.1-schnell",
                "stabilityai/stable-diffusion-xl-base-1.0",
            ],
            "default_model": HuggingFaceImageProvider.default_model,
            "sizes": HuggingFaceImageProvider.supported_sizes,
            "qualities": HuggingFaceImageProvider.supported_qualities,
            "styles": [],
        },
        {
            "slug": "stability",
            "display_name": "Stability AI (Stable Image Core / SD 3.5)",
            "requires_api_key": True,
            "credential_label": "Stability AI API Key",
            "credential_placeholder": "sk-...",
            "docs_url": "https://platform.stability.ai/account/keys",
            "models": ["stable-image-core", "sd3.5-large", "sd3.5-medium"],
            "default_model": StabilityImageProvider.default_model,
            "sizes": StabilityImageProvider.supported_sizes,
            "qualities": StabilityImageProvider.supported_qualities,
            "styles": [],
        },
        {
            "slug": "local_sd",
            "display_name": "Local Stable Diffusion (Automatic1111)",
            "requires_api_key": False,
            "credential_label": "Automatic1111 Server URL",
            "credential_placeholder": "http://127.0.0.1:7860",
            "docs_url": "https://github.com/AUTOMATIC1111/stable-diffusion-webui",
            "models": ["stable-diffusion"],
            "default_model": LocalSDImageProvider.default_model,
            "sizes": LocalSDImageProvider.supported_sizes,
            "qualities": LocalSDImageProvider.supported_qualities,
            "styles": [],
        },
    ]


def create_image_provider(slug: str, credential: str) -> BaseImageProvider:
    """Instantiate an image generation provider with decrypted BYOK credentials."""
    cls = _IMAGE_PROVIDERS.get((slug or "").lower())
    if not cls:
        supported = ", ".join(SUPPORTED_IMAGE_PROVIDER_SLUGS)
        raise ProviderError(
            "unsupported_image_provider",
            f"Provider '{slug}' does not support image generation. Supported providers: {supported}.",
            400,
        )
    return cls(credential=credential)
