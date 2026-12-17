"""Provider-independent voice cloning & TTS service with ElevenLabs adapter."""

from abc import ABC, abstractmethod
from typing import Tuple
import httpx


class VoiceProviderError(Exception):
    """Safe user-facing voice provider error."""

    def __init__(self, message: str, http_status: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.http_status = http_status


class BaseVoiceCloningProvider(ABC):
    """Abstract interface for voice cloning & custom TTS providers."""

    slug: str

    def __init__(self, api_key: str) -> None:
        self.api_key = api_key.strip()

    @abstractmethod
    async def validate_key(self) -> Tuple[bool, str]:
        """Validate provider API key."""

    @abstractmethod
    async def create_cloned_voice(
        self, name: str, audio_bytes: bytes, filename: str, content_type: str
    ) -> str:
        """Create a cloned voice and return the provider voice ID."""

    @abstractmethod
    async def synthesize_speech(self, voice_id: str, text: str) -> bytes:
        """Synthesize speech audio (MP3 bytes) using the cloned voice."""

    @abstractmethod
    async def delete_voice(self, voice_id: str) -> None:
        """Delete a cloned voice from the provider."""


class ElevenLabsVoiceProvider(BaseVoiceCloningProvider):
    """ElevenLabs Instant Voice Cloning & TTS adapter using user BYOK xi-api-key."""

    slug = "elevenlabs"
    base_url = "https://api.elevenlabs.io/v1"

    def _headers(self) -> dict:
        return {"xi-api-key": self.api_key}

    async def validate_key(self) -> Tuple[bool, str]:
        if not self.api_key:
            return False, "API key is required."
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(f"{self.base_url}/user", headers=self._headers())
            if resp.status_code == 200:
                return True, "Connected successfully"
            if resp.status_code == 401:
                return False, "Invalid ElevenLabs API key."
            return False, f"ElevenLabs returned HTTP {resp.status_code}."
        except httpx.RequestError:
            return False, "Network connection failed."

    async def create_cloned_voice(
        self, name: str, audio_bytes: bytes, filename: str, content_type: str
    ) -> str:
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(
                    f"{self.base_url}/voices/add",
                    headers=self._headers(),
                    data={"name": name},
                    files={"files": (filename, audio_bytes, content_type)},
                )
        except httpx.RequestError as exc:
            raise VoiceProviderError("Network connection failed while cloning voice.", 502) from exc

        if resp.status_code == 401:
            raise VoiceProviderError("Invalid ElevenLabs API key.", 401)
        if resp.status_code in (402, 403):
            raise VoiceProviderError(
                "Your ElevenLabs plan does not permit voice cloning or has insufficient quota.",
                402,
            )
        if resp.status_code != 200:
            raise VoiceProviderError(
                "ElevenLabs rejected the voice cloning request. Check audio quality and plan limits.",
                400,
            )

        voice_id = resp.json().get("voice_id")
        if not voice_id:
            raise VoiceProviderError("ElevenLabs did not return a voice ID.", 502)
        return voice_id

    async def synthesize_speech(self, voice_id: str, text: str) -> bytes:
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    f"{self.base_url}/text-to-speech/{voice_id}",
                    headers={**self._headers(), "Content-Type": "application/json", "Accept": "audio/mpeg"},
                    json={"text": text[:2500], "model_id": "eleven_multilingual_v2"},
                )
        except httpx.RequestError as exc:
            raise VoiceProviderError("Network connection failed during speech synthesis.", 502) from exc

        if resp.status_code != 200:
            raise VoiceProviderError("Custom voice synthesis failed.", 400)
        return resp.content

    async def delete_voice(self, voice_id: str) -> None:
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                await client.delete(f"{self.base_url}/voices/{voice_id}", headers=self._headers())
        except httpx.RequestError:
            pass


def get_voice_provider(slug: str, api_key: str) -> BaseVoiceCloningProvider:
    if slug.lower() == "elevenlabs":
        return ElevenLabsVoiceProvider(api_key)
    raise VoiceProviderError(f"Voice cloning is not supported by provider '{slug}'.", 400)
