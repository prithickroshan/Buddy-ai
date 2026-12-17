"""OpenAI provider adapter."""

import json
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple
import httpx

from app.providers.base import BaseAIProvider, ProviderError, ProviderMetadata, ProviderResult, map_http_error

OPENAI_METADATA = ProviderMetadata(
    slug="openai",
    display_name="OpenAI",
    description="GPT-4o and reasoning models via your personal OpenAI API key.",
    requires_api_key=True,
    docs_url="https://platform.openai.com/api-keys",
    billing_note=(
        "API usage may be billed separately by OpenAI. ChatGPT Plus/Pro subscriptions "
        "do not automatically include OpenAI API credits."
    ),
    instructions=[
        "Sign in to your OpenAI account (platform.openai.com/api-keys).",
        "Open the API Keys page.",
        "Create a new secret key.",
        "Copy the key.",
        "Return to Buddy AI and connect it.",
    ],
    default_models=[
        "gpt-4o-mini",
        "gpt-4o",
        "gpt-4.1-mini",
        "o3-mini",
    ],
)


class OpenAIProvider(BaseAIProvider):
    """OpenAI provider implementation using user-supplied API key."""

    slug = "openai"
    default_model = "gpt-4o-mini"
    base_url = "https://api.openai.com/v1"

    def _headers(self) -> Dict[str, str]:
        return {
            "Authorization": f"Bearer {self.credential}",
            "Content-Type": "application/json",
        }

    async def validate_connection(self) -> Tuple[bool, str, str, List[str]]:
        if not self.credential:
            return False, "invalid_api_key", "Invalid API key", []
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(f"{self.base_url}/models", headers=self._headers())
            if resp.status_code == 200:
                data = resp.json()
                chat_prefixes = ("gpt-", "o1", "o3", "o4", "chatgpt-")
                models = sorted(
                    m["id"]
                    for m in data.get("data", [])
                    if isinstance(m, dict) and m.get("id", "").startswith(chat_prefixes)
                )
                return True, "connected", "Connected successfully", models or OPENAI_METADATA.default_models
            err = map_http_error(resp.status_code, resp.text, "OpenAI")
            return False, err.status_code, err.message, []
        except httpx.RequestError:
            return False, "network_error", "Network connection failed", []

    async def list_models(self) -> List[str]:
        valid, _, _, models = await self.validate_connection()
        return models if valid and models else OPENAI_METADATA.default_models

    async def generate_response(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        **kwargs: Any,
    ) -> ProviderResult:
        chosen_model = model or self.default_model
        payload = {
            "model": chosen_model,
            "messages": messages,
            "stream": False,
        }
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(
                    f"{self.base_url}/chat/completions",
                    headers=self._headers(),
                    json=payload,
                )
        except httpx.RequestError as exc:
            raise ProviderError("network_error", "Network connection failed", 502) from exc

        if resp.status_code != 200:
            raise map_http_error(resp.status_code, resp.text, "OpenAI")

        data = resp.json()
        content = data["choices"][0]["message"]["content"]
        usage = data.get("usage", {})
        return ProviderResult(
            content=content,
            model=data.get("model", chosen_model),
            prompt_tokens=usage.get("prompt_tokens", 0),
            completion_tokens=usage.get("completion_tokens", 0),
            total_tokens=usage.get("total_tokens", 0),
        )

    async def stream_response(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        **kwargs: Any,
    ) -> AsyncIterator[Dict[str, Any]]:
        chosen_model = model or self.default_model
        payload = {
            "model": chosen_model,
            "messages": messages,
            "stream": True,
            "stream_options": {"include_usage": True},
        }
        try:
            async with httpx.AsyncClient(timeout=90.0) as client:
                async with client.stream(
                    "POST",
                    f"{self.base_url}/chat/completions",
                    headers=self._headers(),
                    json=payload,
                ) as resp:
                    if resp.status_code != 200:
                        body = await resp.aread()
                        raise map_http_error(resp.status_code, body.decode("utf-8", errors="ignore"), "OpenAI")
                    async for line in resp.aiter_lines():
                        if not line or not line.startswith("data: "):
                            continue
                        chunk_str = line[6:].strip()
                        if chunk_str == "[DONE]":
                            break
                        try:
                            chunk = json.loads(chunk_str)
                        except json.JSONDecodeError:
                            continue
                        choices = chunk.get("choices", [])
                        if choices:
                            delta = choices[0].get("delta", {}).get("content")
                            if delta:
                                yield {"type": "delta", "content": delta}
                        usage = chunk.get("usage")
                        if usage:
                            yield {
                                "type": "usage",
                                "prompt_tokens": usage.get("prompt_tokens", 0),
                                "completion_tokens": usage.get("completion_tokens", 0),
                                "total_tokens": usage.get("total_tokens", 0),
                            }
        except httpx.RequestError as exc:
            raise ProviderError("network_error", "Network connection failed", 502) from exc
