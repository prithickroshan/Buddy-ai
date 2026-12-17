"""Groq AI provider adapter (OpenAI-compatible REST API)."""

import json
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple
import httpx

from app.providers.base import BaseAIProvider, ProviderError, ProviderMetadata, ProviderResult, map_http_error

GROQ_METADATA = ProviderMetadata(
    slug="groq",
    display_name="Groq",
    description="Ultra-fast AI inference powered by Groq LPU hardware.",
    requires_api_key=True,
    docs_url="https://console.groq.com/keys",
    billing_note="Usage is governed by your Groq account plan and rate limits.",
    instructions=[
        "Open the Groq Console (console.groq.com/keys).",
        "Sign in or create a Groq account.",
        "Navigate to API Keys.",
        "Create a new API key.",
        "Copy the key.",
        "Return to Buddy AI and paste it into the secure input field.",
    ],
    default_models=[
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
        "mixtral-8x7b-32768",
        "gemma2-9b-it",
    ],
)


class GroqProvider(BaseAIProvider):
    """Groq provider implementation using user-supplied API key."""

    slug = "groq"
    default_model = "llama-3.3-70b-versatile"
    base_url = "https://api.groq.com/openai/v1"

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
                models = sorted(
                    m["id"]
                    for m in data.get("data", [])
                    if isinstance(m, dict) and m.get("id") and "whisper" not in m["id"].lower()
                )
                return True, "connected", "Connected successfully", models or GROQ_METADATA.default_models
            err = map_http_error(resp.status_code, resp.text, "Groq")
            return False, err.status_code, err.message, []
        except httpx.RequestError:
            return False, "network_error", "Network connection failed", []

    async def list_models(self) -> List[str]:
        valid, _, _, models = await self.validate_connection()
        return models if valid and models else GROQ_METADATA.default_models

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
            "temperature": kwargs.get("temperature", 0.7),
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
            raise map_http_error(resp.status_code, resp.text, "Groq")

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
            "temperature": kwargs.get("temperature", 0.7),
            "stream": True,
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
                        raise map_http_error(resp.status_code, body.decode("utf-8", errors="ignore"), "Groq")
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
                        delta = chunk.get("choices", [{}])[0].get("delta", {}).get("content")
                        if delta:
                            yield {"type": "delta", "content": delta}
                        x_groq = chunk.get("x_groq", {}).get("usage") or chunk.get("usage")
                        if x_groq:
                            yield {
                                "type": "usage",
                                "prompt_tokens": x_groq.get("prompt_tokens", 0),
                                "completion_tokens": x_groq.get("completion_tokens", 0),
                                "total_tokens": x_groq.get("total_tokens", 0),
                            }
        except httpx.RequestError as exc:
            raise ProviderError("network_error", "Network connection failed", 502) from exc
