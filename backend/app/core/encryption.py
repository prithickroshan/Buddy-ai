"""Authenticated AES-256-GCM encryption for user-supplied API keys."""

import base64
import hashlib
import os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.core.config import get_settings


class SecretDecryptionError(Exception):
    """Safe error raised when a stored API key cannot be decrypted."""


def _derive_aes_key(raw_key: str) -> bytes:
    """Return a 32-byte key from a base64url-encoded secret or passphrase."""
    cleaned = raw_key.strip()
    try:
        padded = cleaned + "=" * (-len(cleaned) % 4)
        decoded = base64.urlsafe_b64decode(padded.encode("ascii"))
        if len(decoded) == 32:
            return decoded
    except Exception:
        pass
    return hashlib.sha256(cleaned.encode("utf-8")).digest()


def _get_cipher() -> AESGCM:
    settings = get_settings()
    if not settings.ENCRYPTION_KEY:
        raise SecretDecryptionError("Encryption configuration is missing.")
    key_bytes = _derive_aes_key(settings.ENCRYPTION_KEY)
    return AESGCM(key_bytes)


def encrypt_secret(plaintext: str) -> str:
    """Encrypt a plaintext API key using AES-256-GCM with a random 96-bit nonce."""
    if not plaintext:
        raise ValueError("Cannot encrypt an empty secret.")
    cipher = _get_cipher()
    nonce = os.urandom(12)
    ciphertext = cipher.encrypt(nonce, plaintext.encode("utf-8"), None)
    return base64.urlsafe_b64encode(nonce + ciphertext).decode("ascii")


def decrypt_secret(token: str) -> str:
    """Decrypt an AES-256-GCM encrypted API key. Never exposes raw details on failure."""
    if not token:
        raise SecretDecryptionError("Stored credential is empty.")
    try:
        raw = base64.urlsafe_b64decode(token.encode("ascii"))
        if len(raw) < 13:
            raise SecretDecryptionError("Stored credential format is invalid.")
        nonce, ciphertext = raw[:12], raw[12:]
        cipher = _get_cipher()
        plaintext_bytes = cipher.decrypt(nonce, ciphertext, None)
        return plaintext_bytes.decode("utf-8")
    except SecretDecryptionError:
        raise
    except Exception as exc:
        raise SecretDecryptionError(
            "Unable to decrypt stored provider credential. Please reconnect your API key."
        ) from exc


def mask_secret(secret: str, provider: str = "") -> str:
    """Return a safe masked representation of a secret for UI display."""
    if not secret:
        return ""
    if provider == "ollama" and secret.startswith(("http://", "https://")):
        return secret
    if len(secret) <= 8:
        return "•" * len(secret)
    return f"{secret[:4]}••••{secret[-4:]}"
