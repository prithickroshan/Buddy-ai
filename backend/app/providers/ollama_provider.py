"""Ollama local model provider adapter."""

import json
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple
from urllib.parse import urlparse
import httpx

from app.providers.base import BaseAIProvider, ProviderError, ProviderMetadata, ProviderResult, map_http_error

OLLAMA_METADATA = ProviderMetadata(
    slug="ollama",
    display_name="Ollama (Local)",
    description="Run open-weight AI models privately on your own computer with Ollama.",
    requires_api_key=False,
    docs_url="https://ollama.com/download",
    default_base_url="http://localhost:11434",
    billing_note=(
        "Ollama runs locally and does not require a cloud API key. Your computer must "
        "remain running and reachable at the configured URL to serve requests."
    ),
    instructions=[
        "Download and install Ollama from ollama.com/download.",
        "Download a supported local model (e.g., `ollama pull llama3.2`).",
        "Start the Ollama service on your computer.",
        "Enter the local connection URL below (default: http://localhost:11434).",
        "Click Validate Connection to test it.",
    ],
    default_models=[
        "llama3.2",
        "llama3.1",
        "mistral",
        "qwen2.5-coder",
    ],
)


class OllamaProvider(BaseAIProvider):
    """Ollama provider implementation; credential stores the local server base URL."""

    slug = "ollama"
    default_model = "llama3.2"

    def _base_url(self) -> str:
        url = (self.credential or "http://localhost:11434").strip().rstrip("/")
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            raise ProviderError("invalid_url", "Please enter a valid Ollama URL (e.g. http://localhost:11434).", 400)
        return url

    async def validate_connection(self) -> Tuple[bool, str, str, List[str]]:
        try:
            base_url = self._base_url()
        except ProviderError as exc:
            return False, exc.status_code, exc.message, []

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(f"{base_url}/api/tags")
            if resp.status_code == 200:
                data = resp.json()
                models = [
                    m["name"]
                    for m in data.get("models", [])
                    if isinstance(m, dict) and m.get("name")
                ]
                return True, "connected", "Connected successfully", models or OLLAMA_METADATA.default_models
            err = map_http_error(resp.status_code, resp.text, "Ollama")
            return False, err.status_code, err.message, []
        except httpx.RequestError:
            return False, "network_error", "Network connection failed. Ensure Ollama is running.", []

    async def list_models(self) -> List[str]:
        valid, _, _, models = await self.validate_connection()
        return models if valid and models else OLLAMA_METADATA.default_models

    def _format_messages(self, messages: List[Dict]) -> List[Dict]:
        formatted = []
        for msg in messages:
            content = msg.get("content")
            if isinstance(content, list):
                text_parts = [p.get("text", "") for p in content if p.get("type") == "text"]
                images = []
                for p in content:
                    if p.get("type") == "image_url":
                        url = p.get("image_url", {}).get("url", "")
                        if "," in url:
                            images.append(url.split(",", 1)[1])
                entry = {"role": msg["role"], "content": "\n".join(text_parts)}
                if images:
                    entry["images"] = images
                formatted.append(entry)
            else:
                formatted.append(msg)
        return formatted

    async def generate_response(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        **kwargs: Any,
    ) -> ProviderResult:
        base_url = self._base_url()
        chosen_model = model or self.default_model
        payload = {
            "model": chosen_model,
            "messages": self._format_messages(messages),
            "stream": False,
        }
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                resp = await client.post(f"{base_url}/api/chat", json=payload)
        except httpx.RequestError as exc:
            raise ProviderError("network_error", "Network connection failed", 502) from exc

        if resp.status_code != 200:
            raise map_http_error(resp.status_code, resp.text, "Ollama")

        data = resp.json()
        content = data.get("message", {}).get("content", "")
        prompt_tokens = data.get("prompt_eval_count", 0) or 0
        completion_tokens = data.get("eval_count", 0) or 0
        return ProviderResult(
            content=content,
            model=data.get("model", chosen_model),
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=prompt_tokens + completion_tokens,
        )

    async def stream_response(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        **kwargs: Any,
    ) -> AsyncIterator[Dict[str, Any]]:
        base_url = self._base_url()
        chosen_model = model or self.default_model
        payload = {
            "model": chosen_model,
            "messages": self._format_messages(messages),
            "stream": True,
        }
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                async with client.stream("POST", f"{base_url}/api/chat", json=payload) as resp:
                    if resp.status_code != 200:
                        body = await resp.aread()
                        raise map_http_error(resp.status_code, body.decode("utf-8", errors="ignore"), "Ollama")
                    async for line in resp.aiter_lines():
                        if not line:
                            continue
                        try:
                            chunk = json.loads(line)
                        except json.JSONDecodeError:
                            continue
                        delta = chunk.get("message", {}).get("content")
                        if delta:
                            yield {"type": "delta", "content": delta}
                        if chunk.get("done"):
                            prompt_tokens = chunk.get("prompt_eval_count", 0) or 0
                            completion_tokens = chunk.get("eval_count", 0) or 0
                            yield {
                                "type": "usage",
                                "prompt_tokens": prompt_tokens,
                                "completion_tokens": completion_tokens,
                                "total_tokens": prompt_tokens + completion_tokens,
                            }
        except httpx.RequestError as exc:
            raise ProviderError("network_error", "Network connection failed", 502) from exc
