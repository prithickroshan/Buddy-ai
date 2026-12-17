"""Chat and conversation schemas."""

from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field, computed_field


class ConversationCreateRequest(BaseModel):
    title: Optional[str] = Field(default="New Chat", max_length=200)
    provider: Optional[str] = Field(default=None, max_length=50)
    model: Optional[str] = Field(default=None, max_length=120)


class ConversationUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    is_pinned: Optional[bool] = None
    is_archived: Optional[bool] = None
    provider: Optional[str] = Field(default=None, max_length=50)
    model: Optional[str] = Field(default=None, max_length=120)


class MessageImageResponse(BaseModel):
    id: str
    source_type: str
    provider: Optional[str] = None
    model: Optional[str] = None
    prompt: Optional[str] = None
    image_format: str
    image_dimensions: Optional[str] = None
    size_bytes: int
    generation_status: str
    created_at: datetime

    model_config = {"from_attributes": True}

    @computed_field
    @property
    def file_url(self) -> str:
        return f"/api/v1/images/{self.id}/file"


class MessageItemResponse(BaseModel):
    id: str
    conversation_id: str
    role: str
    content: str
    provider: Optional[str] = None
    model: Optional[str] = None
    token_count: Optional[int] = None
    image_id: Optional[str] = None
    generated_image: Optional[MessageImageResponse] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ConversationResponse(BaseModel):
    id: str
    title: str
    provider: Optional[str] = None
    model: Optional[str] = None
    is_pinned: bool
    is_archived: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ConversationDetailResponse(ConversationResponse):
    messages: List[MessageItemResponse] = []


class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str = Field(..., min_length=1, max_length=32000)
    provider: Optional[str] = Field(default=None, pattern="^(groq|openai|ollama)$")
    model: Optional[str] = Field(default=None, max_length=120)
    file_ids: List[str] = []
    image_ids: List[str] = []
    regenerate: bool = False
    edit_message_id: Optional[str] = None


class ChatResponse(BaseModel):
    conversation_id: str
    conversation_title: str
    user_message: MessageItemResponse
    assistant_message: MessageItemResponse
    provider: str
    model: str
