"""Autonomous agent task endpoints and audit log access."""

import json
from datetime import datetime
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.agents.agent import pause_universal_task, resume_universal_task, run_universal_task
from app.agents.train_booking_agent import (
    confirm_and_execute_booking,
    handle_train_booking_turn,
    select_train_for_task,
    submit_passengers_for_task,
)
from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.agent import AgentExecutionLog, AgentTask, ConnectedIntegration
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.tools.registry import tool_registry
from app.tools.travel.railway_tools import PassengerDetailsInput, TrainSelectionInput

router = APIRouter(prefix="/agents", tags=["Autonomous Agents"])


class TrainBookingMessageRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    conversation_id: Optional[str] = None
    task_id: Optional[str] = None


class ConfirmBookingRequest(BaseModel):
    confirm_booking: bool
    authorize_payment: bool


class ExecuteUniversalTaskRequest(BaseModel):
    goal: str = Field(..., min_length=2, max_length=2000)
    conversation_id: Optional[str] = None
    confirmed: bool = False


class AgentStepResponse(BaseModel):
    step_number: int
    title: str
    status: str
    detail: Optional[str] = None

    model_config = {"from_attributes": True}


class AgentTaskResponse(BaseModel):
    id: str
    task_type: str
    task_status: str
    current_step: str
    confirmation_status: str
    result_summary: Optional[str] = None
    state: Dict[str, Any] = {}
    steps: List[AgentStepResponse] = []
    created_at: datetime
    updated_at: datetime


def _serialize_task(task: AgentTask) -> AgentTaskResponse:
    return AgentTaskResponse(
        id=task.id,
        task_type=task.task_type,
        task_status=task.task_status,
        current_step=task.current_step,
        confirmation_status=task.confirmation_status,
        result_summary=task.result_summary,
        state=json.loads(task.state_json or "{}"),
        steps=[AgentStepResponse.model_validate(s) for s in task.steps],
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


def _get_user_task(db: Session, user_id: str, task_id: str) -> AgentTask:
    task = db.query(AgentTask).filter(AgentTask.id == task_id, AgentTask.user_id == user_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent task not found.")
    return task


@router.get("/tasks", response_model=List[AgentTaskResponse])
def list_agent_tasks(
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tasks = (
        db.query(AgentTask)
        .filter(AgentTask.user_id == current_user.id)
        .order_by(AgentTask.updated_at.desc())
        .limit(limit)
        .all()
    )
    return [_serialize_task(t) for t in tasks]


@router.get("/tasks/{task_id}", response_model=AgentTaskResponse)
def get_agent_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _serialize_task(_get_user_task(db, current_user.id, task_id))


@router.post("/train-booking/message")
async def train_booking_message(
    payload: TrainBookingMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    res = await handle_train_booking_turn(
        db,
        user_id=current_user.id,
        message=payload.message,
        conversation_id=payload.conversation_id,
        task_id=payload.task_id,
    )
    return {
        "reply": res["reply"],
        "task": _serialize_task(res["task"]),
    }


@router.post("/tasks/{task_id}/select-train")
def select_train(
    task_id: str,
    payload: TrainSelectionInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_user_task(db, current_user.id, task_id)
    res = select_train_for_task(db, user_id=current_user.id, task=task, selection=payload)
    return {"task": _serialize_task(res["task"])}


@router.post("/tasks/{task_id}/passengers")
def submit_passengers(
    task_id: str,
    payload: PassengerDetailsInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_user_task(db, current_user.id, task_id)
    res = submit_passengers_for_task(db, user_id=current_user.id, task=task, details=payload)
    return {"task": _serialize_task(res["task"])}


@router.post("/tasks/{task_id}/confirm")
async def confirm_booking(
    task_id: str,
    payload: ConfirmBookingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_user_task(db, current_user.id, task_id)
    res = await confirm_and_execute_booking(
        db,
        user_id=current_user.id,
        task=task,
        confirm_booking=payload.confirm_booking,
        authorize_payment=payload.authorize_payment,
    )
    return {
        "result": res["result"],
        "task": _serialize_task(res["task"]),
    }


@router.post("/tasks/{task_id}/cancel")
def cancel_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_user_task(db, current_user.id, task_id)
    task.task_status = "cancelled"
    task.result_summary = "Cancelled by user."
    db.commit()
    db.refresh(task)
    return {"task": _serialize_task(task)}


@router.get("/audit-logs")
def get_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(AgentExecutionLog)
        .filter(AgentExecutionLog.user_id == current_user.id)
        .order_by(AgentExecutionLog.created_at.desc())
        .limit(limit)
        .all()
    )
    return logs


@router.get("/tools")
def list_registered_tools(current_user: User = Depends(get_current_user)):
    """List registered autonomous agent tools and their risk/permission metadata."""
    return {"tools": tool_registry.list_public()}


@router.post("/execute", response_model=AgentTaskResponse, status_code=status.HTTP_201_CREATED)
async def execute_universal_task(
    payload: ExecuteUniversalTaskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Plan, execute, and verify a universal autonomous task."""
    task = await run_universal_task(
        db,
        user_id=current_user.id,
        goal=payload.goal.strip(),
        conversation_id=payload.conversation_id,
        confirmed=payload.confirmed,
    )
    return _serialize_task(task)


@router.post("/tasks/{task_id}/pause", response_model=AgentTaskResponse)
def pause_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_user_task(db, current_user.id, task_id)
    return _serialize_task(pause_universal_task(db, task))


@router.post("/tasks/{task_id}/resume", response_model=AgentTaskResponse)
async def resume_task(
    task_id: str,
    confirmed: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_user_task(db, current_user.id, task_id)
    updated = await resume_universal_task(db, task, confirmed=confirmed)
    return _serialize_task(updated)


@router.get("/integrations")
def list_integrations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(ConnectedIntegration)
        .filter(ConnectedIntegration.user_id == current_user.id)
        .order_by(ConnectedIntegration.created_at.desc())
        .all()
    )


@router.delete("/integrations/{integration_id}", response_model=MessageResponse)
def revoke_integration(
    integration_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(ConnectedIntegration)
        .filter(ConnectedIntegration.id == integration_id, ConnectedIntegration.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Integration not found.")
    db.delete(row)
    db.commit()
    return MessageResponse(message="Integration revoked.")
