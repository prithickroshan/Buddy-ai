"""Personal memory CRUD endpoints scoped to the authenticated user."""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.models.workspace import UserMemory
from app.schemas.auth import MessageResponse
from app.schemas.workspace import MemoryCreateRequest, MemoryResponse, MemoryUpdateRequest

router = APIRouter(prefix="/memories", tags=["Memories"])


@router.get("", response_model=List[MemoryResponse])
def list_memories(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List personal memories belonging to the authenticated user."""
    return (
        db.query(UserMemory)
        .filter(UserMemory.user_id == current_user.id)
        .order_by(UserMemory.updated_at.desc())
        .all()
    )


@router.post("", response_model=MemoryResponse, status_code=status.HTTP_201_CREATED)
def create_memory(
    payload: MemoryCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new personal memory entry."""
    memory = UserMemory(
        user_id=current_user.id,
        category=payload.category.strip(),
        content=payload.content.strip(),
    )
    db.add(memory)
    db.commit()
    db.refresh(memory)
    return memory


@router.put("/{memory_id}", response_model=MemoryResponse)
def update_memory(
    memory_id: str,
    payload: MemoryUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update an existing personal memory entry."""
    memory = (
        db.query(UserMemory)
        .filter(UserMemory.id == memory_id, UserMemory.user_id == current_user.id)
        .first()
    )
    if not memory:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found.")

    if payload.category is not None:
        memory.category = payload.category.strip()
    if payload.content is not None:
        memory.content = payload.content.strip()
    db.commit()
    db.refresh(memory)
    return memory


@router.delete("/{memory_id}", response_model=MessageResponse)
def delete_memory(
    memory_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a personal memory entry."""
    memory = (
        db.query(UserMemory)
        .filter(UserMemory.id == memory_id, UserMemory.user_id == current_user.id)
        .first()
    )
    if not memory:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found.")

    db.delete(memory)
    db.commit()
    return MessageResponse(message="Memory deleted.")
