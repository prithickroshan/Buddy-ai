"""Provider, BYOK connection, validation, and model listing schemas."""

from datetime import datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class ProviderInstruction(BaseModel):
    step: int
    text: str


class ProviderInfoResponse(BaseModel):
    slug: str
    display_name: str
    description: str
    requires_api_key: bool
    docs_url: str
    billing_note: Optional[str] = None
    default_base_url: Optional[str] = None
    instructions: List[str]
    default_models: List[str]


class ProviderConnectRequest(BaseModel):
    provider: str = Field(..., pattern="^(groq|openai|ollama)$")
    api_key: str = Field(..., min_length=1, max_length=500)
    selected_model: Optional[str] = Field(default=None, max_length=120)


class ProviderValidateRequest(BaseModel):
    provider: str = Field(..., pattern="^(groq|openai|ollama)$")
    api_key: Optional[str] = Field(default=None, max_length=500)


class ProviderKeyUpdateRequest(BaseModel):
    api_key: str = Field(..., min_length=1, max_length=500)
    selected_model: Optional[str] = Field(default=None, max_length=120)


class ProviderConnectionResponse(BaseModel):
    id: str
    provider: str
    masked_key: str
    selected_model: Optional[str] = None
    connection_status: str
    last_validated_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ProviderValidationResponse(BaseModel):
    provider: str
    valid: bool
    status_code: str
    message: str
    models: List[str] = []


class ModelInfoResponse(BaseModel):
    id: str
    name: str
    provider: str
    capabilities: Dict[str, bool] = {}
