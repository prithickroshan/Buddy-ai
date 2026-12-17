"""Model capability detection for text, vision, image generation, streaming, and tool calling."""

from typing import Dict


def get_model_capabilities(provider: str, model: str) -> Dict[str, bool]:
    """Return capability flags for a given provider and model ID."""
    p = (provider or "").lower()
    m = (model or "").lower()

    if p == "openai":
        is_image_gen = any(k in m for k in ("dall-e", "gpt-image"))
        is_vision = not is_image_gen and any(
            k in m for k in ("gpt-4o", "gpt-4.1", "gpt-4-turbo", "o1", "o3", "o4", "vision")
        )
        return {
            "text": not is_image_gen,
            "vision": is_vision,
            "image_generation": is_image_gen,
            "streaming": not is_image_gen,
            "tool_calling": not is_image_gen,
        }

    if p == "groq":
        is_vision = any(k in m for k in ("vision", "llama-4-scout", "llama-4-maverick"))
        return {
            "text": True,
            "vision": is_vision,
            "image_generation": False,
            "streaming": True,
            "tool_calling": any(k in m for k in ("llama-3.3", "llama-3.1", "mixtral", "gemma2", "llama-4")),
        }

    if p == "ollama":
        is_vision = any(k in m for k in ("llava", "vision", "moondream", "bakllava", "minicpm-v"))
        return {
            "text": True,
            "vision": is_vision,
            "image_generation": False,
            "streaming": True,
            "tool_calling": any(k in m for k in ("llama3.1", "llama3.2", "qwen2.5", "mistral")),
        }

    return {
        "text": True,
        "vision": False,
        "image_generation": False,
        "streaming": False,
        "tool_calling": False,
    }
