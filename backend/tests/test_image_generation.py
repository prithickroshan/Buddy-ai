"""Tests for dedicated image generation service, multi-provider architecture, and chat persistence."""

import base64
from typing import Optional, Tuple

from app.providers.image.base import BaseImageProvider, ImageGenerationResult
from app.providers.image.provider_factory import create_image_provider, list_image_providers
from app.services.image_generation_service import is_image_generation_intent

# 1x1 valid PNG bytes
_TINY_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
)


class MockImageProvider(BaseImageProvider):
    slug = "huggingface"
    display_name = "Mock Image Provider"
    requires_api_key = True
    default_model = "black-forest-labs/FLUX.1-schnell"
    supported_sizes = ["1024x1024", "768x768"]
    supported_qualities = ["standard", "hd"]

    async def validate_connection(self) -> Tuple[bool, str, str]:
        if "invalid" in self.credential:
            return False, "invalid_api_key", "Invalid image provider key"
        return True, "connected", "Image provider validated."

    async def generate_image(
        self,
        prompt: str,
        model: Optional[str] = None,
        size: str = "1024x1024",
        quality: str = "standard",
        style: Optional[str] = None,
    ) -> ImageGenerationResult:
        return ImageGenerationResult(
            image_bytes=_TINY_PNG,
            image_format="png",
            dimensions=size,
            model=model or self.default_model,
        )


def _register_and_login(client, email: str):
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "Img Tester", "password": "StrongPass123!"},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["access_token"]


def test_natural_language_image_intent_detection():
    assert is_image_generation_intent("Generate an image of a cyberpunk cat")[0] is True
    assert is_image_generation_intent("Can you draw a futuristic skyline at sunset?")[0] is True
    assert is_image_generation_intent("/imagine a cozy cabin in the snowy mountains")[0] is True
    assert is_image_generation_intent("Create a logo for a coffee shop")[0] is True
    assert is_image_generation_intent("Paint a watercolor portrait of a fox")[0] is True

    # Non-image prompts must NOT be treated as image generation
    assert is_image_generation_intent("Generate a SQL query for users table")[0] is False
    assert is_image_generation_intent("Create a Python function to sort a list")[0] is False
    assert is_image_generation_intent("Draw a mermaid flowchart for auth")[0] is False
    assert is_image_generation_intent("Generate an image of a dragon", has_images=True)[0] is False


def test_configurable_image_provider_factory():
    providers = list_image_providers()
    slugs = {p["slug"] for p in providers}
    assert {"openai", "huggingface", "stability", "local_sd"}.issubset(slugs)

    for slug in slugs:
        adapter = create_image_provider(slug, "test-credential")
        assert adapter.slug == slug


def test_image_provider_settings_and_chat_persistence(client, monkeypatch):
    monkeypatch.setattr(
        "app.api.v1.images.create_image_provider",
        lambda slug, cred: MockImageProvider(cred),
    )
    monkeypatch.setattr(
        "app.services.image_generation_service.create_image_provider",
        lambda slug, cred: MockImageProvider(cred),
    )

    def _fail_if_text_llm_called(*args, **kwargs):
        raise AssertionError("Text LLM (Groq) must NOT be called for image generation requests!")

    monkeypatch.setattr("app.services.chat_service.create_provider", _fail_if_text_llm_called)

    token = _register_and_login(client, "imguser@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Connect Hugging Face image provider via /images/providers/connect
    conn_resp = client.post(
        "/api/v1/images/providers/connect",
        headers=headers,
        json={
            "provider": "huggingface",
            "api_key": "hf_valid_test_token_12345",
            "model": "black-forest-labs/FLUX.1-schnell",
            "set_as_default": True,
        },
    )
    assert conn_resp.status_code == 200, conn_resp.text
    assert conn_resp.json()["connected"] is True

    # 2. Verify /images/providers reflects connected & default state
    prov_resp = client.get("/api/v1/images/providers", headers=headers)
    assert prov_resp.status_code == 200
    prov_data = prov_resp.json()
    assert prov_data["active_provider"] == "huggingface"
    hf_entry = next(p for p in prov_data["providers"] if p["slug"] == "huggingface")
    assert hf_entry["connected"] is True
    assert hf_entry["is_default"] is True

    # 3. Generate an image via natural-language /media/resolve (as ChatWorkspace does)
    media_resp = client.post(
        "/api/v1/media/resolve",
        headers=headers,
        json={"message": "Generate an image of a neon cyber city", "has_images": False},
    )
    assert media_resp.status_code == 200, media_resp.text
    media_data = media_resp.json()
    assert media_data["handled"] is True
    assert media_data["intent"] == "image_generate"
    assert media_data["conversation_id"]
    assert media_data["generated_image"]["provider"] == "huggingface"
    conv_id = media_data["conversation_id"]
    img_id = media_data["generated_image"]["id"]

    # 4. Also test direct /api/v1/chat natural-language routing (must NOT call Groq)
    chat_resp = client.post(
        "/api/v1/chat",
        headers=headers,
        json={"conversation_id": conv_id, "message": "Draw a glowing crystal forest"},
    )
    assert chat_resp.status_code == 200, chat_resp.text
    chat_data = chat_resp.json()
    assert chat_data["assistant_message"]["generated_image"] is not None
    assert chat_data["assistant_message"]["generated_image"]["provider"] == "huggingface"

    # 5. Verify conversation history persists both generated images
    conv_detail = client.get(f"/api/v1/conversations/{conv_id}", headers=headers)
    assert conv_detail.status_code == 200, conv_detail.text
    msgs = conv_detail.json()["messages"]
    assert len(msgs) == 4
    assistant_msgs = [m for m in msgs if m["role"] == "assistant"]
    assert all(m["generated_image"] is not None for m in assistant_msgs)

    # 6. Verify image file is downloadable with token
    file_resp = client.get(f"/api/v1/images/{img_id}/file?token={token}")
    assert file_resp.status_code == 200
    assert file_resp.content == _TINY_PNG
