"""Central UniversalAgent orchestrator."""

import json
from typing import Optional
from sqlalchemy.orm import Session

from app.agents.context_manager import gather_user_context
from app.agents.executor import execute_task_steps
from app.agents.planner import build_execution_plan
from app.agents.task_state import TERMINAL_STATES, TaskStatus
from app.models.agent import AgentTask, AgentTaskStep


async def run_universal_task(
    db: Session,
    *,
    user_id: str,
    goal: str,
    conversation_id: Optional[str] = None,
    confirmed: bool = False,
) -> AgentTask:
    """Plan, create persistent task state, execute tools, and verify completion."""
    context = gather_user_context(db, user_id)
    plan = build_execution_plan(goal, context)

    planned_steps = [
        {
            "step_number": s.step_number,
            "title": s.title,
            "tool_name": s.tool_name,
            "params": s.params,
        }
        for s in plan["steps"]
    ]

    task = AgentTask(
        user_id=user_id,
        conversation_id=conversation_id,
        task_type=plan["category"],
        task_status=TaskStatus.PLANNING.value,
        current_step=planned_steps[0]["title"] if planned_steps else "Planning",
        state_json=json.dumps({"goal": goal, "planned_steps": planned_steps, "step_results": []}),
    )
    db.add(task)
    db.flush()

    for s in planned_steps:
        db.add(
            AgentTaskStep(
                task_id=task.id,
                step_number=s["step_number"],
                title=s["title"],
                status="pending",
            )
        )
    db.commit()
    db.refresh(task)

    return await execute_task_steps(db, task=task, confirmed=confirmed)


def pause_universal_task(db: Session, task: AgentTask) -> AgentTask:
    if task.task_status not in TERMINAL_STATES:
        task.task_status = TaskStatus.PAUSED.value
        db.commit()
        db.refresh(task)
    return task


async def resume_universal_task(db: Session, task: AgentTask, confirmed: bool = False) -> AgentTask:
    if task.task_status in (TaskStatus.PAUSED.value, TaskStatus.WAITING_FOR_CONFIRMATION.value):
        return await execute_task_steps(db, task=task, confirmed=confirmed)
    return task
