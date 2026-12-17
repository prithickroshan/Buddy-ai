"""Factory and registry for supported AI providers."""

from typing import Dict, List, Type

from app.providers.base import BaseAIProvider, ProviderError, ProviderMetadata
from app.providers.groq_provider import GROQ_METADATA, GroqProvider
from app.providers.ollama_provider import OLLAMA_METADATA, OllamaProvider
from app.providers.openai_provider import OPENAI_METADATA, OpenAIProvider

_PROVIDER_REGISTRY: Dict[str, Type[BaseAIProvider]] = {
    "groq": GroqProvider,
    "openai": OpenAIProvider,
    "ollama": OllamaProvider,
}

_PROVIDER_METADATA: Dict[str, ProviderMetadata] = {
    "groq": GROQ_METADATA,
    "openai": OPENAI_METADATA,
    "ollama": OLLAMA_METADATA,
}


def list_supported_providers() -> List[ProviderMetadata]:
    """Return metadata for all supported providers in display order."""
    return [_PROVIDER_METADATA["groq"], _PROVIDER_METADATA["openai"], _PROVIDER_METADATA["ollama"]]


def get_provider_metadata(slug: str) -> ProviderMetadata:
    """Return metadata for a single provider."""
    meta = _PROVIDER_METADATA.get(slug.lower())
    if not meta:
        raise ProviderError("unsupported_provider", f"Unsupported AI provider: {slug}", 400)
    return meta


def create_provider(slug: str, credential: str) -> BaseAIProvider:
    """Instantiate a provider adapter with the user's decrypted credential."""
    cls = _PROVIDER_REGISTRY.get(slug.lower())
    if not cls:
        raise ProviderError("unsupported_provider", f"Unsupported AI provider: {slug}", 400)
    return cls(credential=credential)
