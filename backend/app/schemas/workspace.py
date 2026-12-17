"""User settings, memory, file upload, and usage schemas."""

from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class UserSettingResponse(BaseModel):
    display_name: Optional[str] = None
    theme: str
    language: str
    preferred_provider: Optional[str] = None
    preferred_model: Optional[str] = None
    stream_responses: bool
    system_prompt: Optional[str] = None
    voice_enabled: bool
    voice_mode: str = "standard"
    custom_voice_id: Optional[str] = None
    voice_name: Optional[str] = None
    voice_speed: float
    continuous_conversation: bool = True
    short_silence_ms: int = 1400
    response_delay_ms: int = 2200
    inactivity_reminder_sec: int = 150
    image_provider: str = "openai"
    image_model: str = "gpt-image-1"
    image_size: str = "1024x1024"
    location_enabled: bool = False
    default_location: Optional[str] = None
    search_radius_km: int = 5
    distance_unit: str = "km"
    memory_enabled: bool

    model_config = {"from_attributes": True}


class UserSettingUpdateRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, max_length=120)
    theme: Optional[str] = Field(default=None, pattern="^(dark|light)$")
    language: Optional[str] = Field(default=None, max_length=20)
    preferred_provider: Optional[str] = Field(default=None, pattern="^(groq|openai|ollama)$")
    preferred_model: Optional[str] = Field(default=None, max_length=120)
    stream_responses: Optional[bool] = None
    system_prompt: Optional[str] = Field(default=None, max_length=4000)
    voice_enabled: Optional[bool] = None
    voice_mode: Optional[str] = Field(default=None, pattern="^(standard|custom)$")
    custom_voice_id: Optional[str] = Field(default=None, max_length=36)
    voice_name: Optional[str] = Field(default=None, max_length=120)
    voice_speed: Optional[float] = Field(default=None, ge=0.5, le=2.0)
    continuous_conversation: Optional[bool] = None
    short_silence_ms: Optional[int] = Field(default=None, ge=500, le=5000)
    response_delay_ms: Optional[int] = Field(default=None, ge=800, le=8000)
    inactivity_reminder_sec: Optional[int] = Field(default=None, ge=30, le=600)
    image_provider: Optional[str] = Field(default=None, pattern="^(openai|huggingface|stability|local_sd)$")
    image_model: Optional[str] = Field(default=None, max_length=80)
    image_size: Optional[str] = Field(default=None, max_length=30)
    location_enabled: Optional[bool] = None
    default_location: Optional[str] = Field(default=None, max_length=160)
    search_radius_km: Optional[int] = Field(default=None, ge=1, le=50)
    distance_unit: Optional[str] = Field(default=None, pattern="^(km|miles)$")
    memory_enabled: Optional[bool] = None


class MemoryCreateRequest(BaseModel):
    category: str = Field(default="preference", max_length=50)
    content: str = Field(..., min_length=1, max_length=2000)


class MemoryUpdateRequest(BaseModel):
    category: Optional[str] = Field(default=None, max_length=50)
    content: Optional[str] = Field(default=None, min_length=1, max_length=2000)


class MemoryResponse(BaseModel):
    id: str
    category: str
    content: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class UploadedFileResponse(BaseModel):
    id: str
    original_filename: str
    file_type: str
    size_bytes: int
    preview_text: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class UsageLogResponse(BaseModel):
    id: str
    provider: str
    model: str
    prompt_tokens: int
    completion_tokens: int
    total_tokens: int
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class UsageSummaryResponse(BaseModel):
    total_requests: int
    total_tokens: int
    by_provider: dict
    recent_logs: List[UsageLogResponse]
