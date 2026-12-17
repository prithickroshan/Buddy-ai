"""Step-by-step autonomous task executor with pause, resume, cancellation, and verification."""

import json
from datetime import datetime, timezone
from typing import Any, Dict, List
from sqlalchemy.orm import Session

from app.agents.result_verifier import verify_step_result, verify_task_completion
from app.agents.task_state import TaskStatus
from app.models.agent import AgentTask, AgentTaskStep
from app.tools.registry import invoke_registered_tool


async def execute_task_steps(
    db: Session,
    *,
    task: AgentTask,
    confirmed: bool = False,
) -> AgentTask:
    """Execute pending steps for an AgentTask sequentially with verification."""
    state: Dict[str, Any] = json.loads(task.state_json or "{}")
    planned_steps: List[Dict[str, Any]] = state.get("planned_steps", [])
    step_results: List[Dict[str, Any]] = state.get("step_results", [])

    task.task_status = TaskStatus.RUNNING.value
    db.commit()

    db_steps = (
        db.query(AgentTaskStep)
        .filter(AgentTaskStep.task_id == task.id)
        .order_by(AgentTaskStep.step_number.asc())
        .all()
    )

    for idx, step_meta in enumerate(planned_steps):
        db.refresh(task)
        if task.task_status in (TaskStatus.CANCELLED.value, TaskStatus.PAUSED.value):
            return task

        db_step = db_steps[idx] if idx < len(db_steps) else None
        if db_step and db_step.status == "done":
            continue

        task.current_step = step_meta["title"]
        if db_step:
            db_step.status = "in_progress"
        db.commit()

        result = await invoke_registered_tool(
            db,
            tool_name=step_meta["tool_name"],
            user_id=task.user_id,
            task_id=task.id,
            params=step_meta.get("params", {}),
            confirmed=confirmed,
        )
        verified, detail = verify_step_result(result)

        if result.get("status") == "approval_required":
            task.task_status = TaskStatus.WAITING_FOR_CONFIRMATION.value
            task.confirmation_status = "pending"
            if db_step:
                db_step.status = "waiting_for_confirmation"
                db_step.detail = detail
            state["step_results"] = step_results
            task.state_json = json.dumps(state)
            db.commit()
            db.refresh(task)
            return task

        step_results.append(
            {
                "step_number": step_meta["step_number"],
                "tool_name": step_meta["tool_name"],
                "verified": verified,
                "detail": detail,
                "result": result,
            }
        )

        if not verified:
            if db_step:
                db_step.status = "failed"
                db_step.detail = detail
            task.task_status = TaskStatus.FAILED.value
            task.result_summary = detail
            state["step_results"] = step_results
            task.state_json = json.dumps(state)
            db.commit()
            db.refresh(task)
            return task

        if db_step:
            db_step.status = "done"
            db_step.detail = detail
        db.commit()

    all_ok, summary = verify_task_completion(step_results)
    task.task_status = TaskStatus.COMPLETED.value if all_ok else TaskStatus.FAILED.value
    task.result_summary = summary
    if all_ok:
        task.completed_at = datetime.now(timezone.utc)
    state["step_results"] = step_results
    task.state_json = json.dumps(state)
    db.commit()
    db.refresh(task)
    return task
