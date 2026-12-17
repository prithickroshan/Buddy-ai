"""Stateful multi-turn train booking agent orchestrating the 11 modular railway tools."""

import json
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.models.agent import AgentTask, AgentTaskStep
from app.tools.travel.railway_tools import (
    PassengerDetailsInput,
    RailwaySearchInput,
    TrainSelectionInput,
    execute_booking_authentication,
    execute_booking_confirmation,
    execute_booking_summary,
    execute_booking_verification,
    execute_passenger_details,
    execute_payment_authorization,
    execute_railway_search,
    execute_ticket_booking,
    execute_train_selection,
)

WORD_NUMBERS = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
}

BOOKING_STEPS = [
    "Understanding request",
    "Collecting journey details",
    "Searching real train options",
    "Waiting for train selection",
    "Collecting passenger details",
    "Preparing booking summary",
    "Waiting for final confirmation",
    "Executing authorized booking",
    "Verifying booking result",
]


def detect_train_booking_intent(text: str) -> bool:
    lowered = (text or "").lower()
    return any(
        kw in lowered
        for kw in ("book a train", "train ticket", "book train", "train from", "railway ticket")
    )


def _init_steps(db: Session, task: AgentTask) -> None:
    for idx, title in enumerate(BOOKING_STEPS, start=1):
        db.add(
            AgentTaskStep(
                task_id=task.id,
                step_number=idx,
                title=title,
                status="in_progress" if idx == 1 else "pending",
            )
        )
    db.flush()


def _set_step_status(db: Session, task: AgentTask, active_index: int, status_override: Optional[str] = None) -> None:
    steps = (
        db.query(AgentTaskStep)
        .filter(AgentTaskStep.task_id == task.id)
        .order_by(AgentTaskStep.step_number.asc())
        .all()
    )
    for step in steps:
        if step.step_number < active_index:
            step.status = "done"
        elif step.step_number == active_index:
            step.status = status_override or "in_progress"
            task.current_step = step.title
        else:
            step.status = "pending"


def _extract_slots(text: str, state: Dict[str, Any]) -> Dict[str, Any]:
    cleaned = (text or "").strip()
    lowered = cleaned.lower()
    awaiting = state.get("awaiting_slot")

    # Route pattern: "from X to Y"
    route_match = re.search(
        r"\bfrom\s+([a-zA-Z\s]{2,30}?)\s+to\s+([a-zA-Z\s]{2,30}?)(?:\s+(?:on|tomorrow|today|next|for|in|\d)|[.,!?]|$)",
        cleaned,
        re.IGNORECASE,
    )
    if route_match:
        state["origin"] = route_match.group(1).strip().title()
        state["destination"] = route_match.group(2).strip().title()

    # Date patterns
    if "tomorrow" in lowered:
        state["travel_date"] = "tomorrow"
    elif "today" in lowered:
        state["travel_date"] = "today"
    else:
        iso_date = re.search(r"\b(\d{4}-\d{2}-\d{2})\b", cleaned)
        slash_date = re.search(r"\b(\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)\b", cleaned)
        if iso_date:
            state["travel_date"] = iso_date.group(1)
        elif slash_date:
            state["travel_date"] = slash_date.group(1)

    # Passenger count
    pax_match = re.search(r"\b(\d+)\s*(?:adult|adults|passenger|passengers|ticket|tickets|people)?\b", lowered)
    if pax_match and ("passenger" in lowered or "adult" in lowered or "ticket" in lowered or awaiting == "passenger_count"):
        count = int(pax_match.group(1))
        if 1 <= count <= 6:
            state["passenger_count"] = count
    else:
        for word, num in WORD_NUMBERS.items():
            if re.search(rf"\b{word}\b", lowered) and (
                "adult" in lowered or "passenger" in lowered or "ticket" in lowered or awaiting == "passenger_count"
            ):
                state["passenger_count"] = num
                break

    # Time preference
    for t_pref in ("morning", "afternoon", "evening", "night", "any time", "anytime"):
        if t_pref in lowered:
            state["preferred_time"] = t_pref
            break

    # Class preference
    cls_match = re.search(r"\b(1A|2A|3A|3E|CC|EC|SL|2S)\b", cleaned, re.IGNORECASE)
    if cls_match:
        state["travel_class"] = cls_match.group(1).upper()

    # Direct single-slot answers
    if awaiting == "origin" and not state.get("origin") and len(cleaned.split()) <= 4:
        state["origin"] = cleaned.strip(" .,!?").title()
    elif awaiting == "destination" and not state.get("destination") and len(cleaned.split()) <= 4:
        state["destination"] = cleaned.strip(" .,!?").title()
    elif awaiting == "travel_date" and not state.get("travel_date"):
        state["travel_date"] = cleaned.strip(" .,!?")
    elif awaiting == "preferred_time" and not state.get("preferred_time"):
        state["preferred_time"] = cleaned.strip(" .,!?").lower()

    return state


def _next_missing_search_question(state: Dict[str, Any]) -> Optional[tuple[str, str]]:
    if not state.get("origin"):
        return "origin", "Sure! Where would you like to travel from?"
    if not state.get("destination"):
        return "destination", "Where would you like to go?"
    if not state.get("travel_date"):
        return "travel_date", "What date would you like to travel?"
    if not state.get("passenger_count"):
        return "passenger_count", "How many passengers are travelling?"
    if not state.get("preferred_time"):
        return "preferred_time", "Would you prefer morning, afternoon, evening, or any time?"
    return None


async def handle_train_booking_turn(
    db: Session,
    *,
    user_id: str,
    message: str,
    conversation_id: Optional[str] = None,
    task_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Process one conversational turn in a persistent train-booking agent task."""
    task: Optional[AgentTask] = None
    if task_id:
        task = db.query(AgentTask).filter(AgentTask.id == task_id, AgentTask.user_id == user_id).first()
    elif conversation_id:
        task = (
            db.query(AgentTask)
            .filter(
                AgentTask.user_id == user_id,
                AgentTask.conversation_id == conversation_id,
                AgentTask.task_type == "train_booking",
                AgentTask.task_status.in_(["planning", "running", "waiting_for_input", "waiting_for_confirmation"]),
            )
            .order_by(AgentTask.created_at.desc())
            .first()
        )

    if not task:
        task = AgentTask(
            user_id=user_id,
            conversation_id=conversation_id,
            task_type="train_booking",
            task_status="planning",
            state_json="{}",
        )
        db.add(task)
        db.flush()
        _init_steps(db, task)

    state: Dict[str, Any] = json.loads(task.state_json or "{}")
    state = _extract_slots(message, state)

    missing = _next_missing_search_question(state)
    if missing:
        slot, question = missing
        state["awaiting_slot"] = slot
        task.task_status = "waiting_for_input"
        task.state_json = json.dumps(state)
        _set_step_status(db, task, 2, "in_progress")
        db.commit()
        db.refresh(task)
        return {"task": task, "state": state, "reply": question}

    # All search details collected -> run real-time railway search
    state["awaiting_slot"] = None
    _set_step_status(db, task, 3, "in_progress")
    search_result = await execute_railway_search(
        db,
        user_id=user_id,
        task_id=task.id,
        params=RailwaySearchInput(
            origin=state["origin"],
            destination=state["destination"],
            travel_date=state["travel_date"],
            preferred_time=state.get("preferred_time"),
            travel_class=state.get("travel_class"),
            quota=state.get("quota") or "GN",
        ),
    )

    state["search_result"] = search_result
    if not search_result.get("live_provider_connected"):
        task.task_status = "waiting_for_input"
        _set_step_status(db, task, 3, "waiting_for_input")
        task.result_summary = search_result.get("message")
        task.state_json = json.dumps(state)
        db.commit()
        db.refresh(task)
        reply = (
            f"I have your journey details: **{state['origin']} → {state['destination']}** "
            f"on **{state['travel_date']}** for **{state['passenger_count']} passenger(s)** "
            f"({state.get('preferred_time', 'any time')}).\n\n"
            f"{search_result.get('message')}\n\n"
            f"Verified official portal: {search_result.get('official_booking_url')}"
        )
        return {"task": task, "state": state, "reply": reply}

    trains = search_result.get("trains", [])
    if not trains:
        task.task_status = "waiting_for_input"
        task.state_json = json.dumps(state)
        db.commit()
        db.refresh(task)
        return {
            "task": task,
            "state": state,
            "reply": "No trains were returned by the railway provider for that route and date.",
        }

    task.task_status = "waiting_for_input"
    _set_step_status(db, task, 4, "waiting_for_input")
    task.state_json = json.dumps(state)
    db.commit()
    db.refresh(task)
    return {
        "task": task,
        "state": state,
        "reply": f"I found {len(trains)} train(s) from {state['origin']} to {state['destination']}. Please select a train and class to continue.",
    }


def select_train_for_task(
    db: Session, *, user_id: str, task: AgentTask, selection: TrainSelectionInput
) -> Dict[str, Any]:
    state: Dict[str, Any] = json.loads(task.state_json or "{}")
    selected = execute_train_selection(db, user_id=user_id, task_id=task.id, selection=selection)
    state["selected_train"] = selected
    state["awaiting_slot"] = "passengers"
    task.task_status = "waiting_for_input"
    _set_step_status(db, task, 5, "waiting_for_input")
    task.state_json = json.dumps(state)
    db.commit()
    db.refresh(task)
    return {"task": task, "state": state}


def submit_passengers_for_task(
    db: Session,
    *,
    user_id: str,
    task: AgentTask,
    details: PassengerDetailsInput,
    provider_authenticated: bool = True,
) -> Dict[str, Any]:
    state: Dict[str, Any] = json.loads(task.state_json or "{}")
    pax_res = execute_passenger_details(db, user_id=user_id, task_id=task.id, details=details)
    state["passengers"] = pax_res["passengers"]

    auth_res = execute_booking_authentication(
        db, user_id=user_id, task_id=task.id, provider_authenticated=provider_authenticated
    )
    state["provider_authenticated"] = auth_res["provider_authenticated"]

    summary = execute_booking_summary(db, user_id=user_id, task_id=task.id, state=state)
    state["booking_summary"] = summary

    task.task_status = "waiting_for_confirmation"
    task.confirmation_status = "pending_booking"
    _set_step_status(db, task, 7, "waiting_for_confirmation")
    task.state_json = json.dumps(state)
    db.commit()
    db.refresh(task)
    return {"task": task, "state": state}


async def confirm_and_execute_booking(
    db: Session,
    *,
    user_id: str,
    task: AgentTask,
    confirm_booking: bool,
    authorize_payment: bool,
) -> Dict[str, Any]:
    state: Dict[str, Any] = json.loads(task.state_json or "{}")

    conf = execute_booking_confirmation(db, user_id=user_id, task_id=task.id, confirmed=confirm_booking)
    if not conf["confirmed"]:
        return {"task": task, "state": state, "result": {"status": "blocked", "message": conf["message"]}}
    state["booking_confirmed"] = True

    pay = execute_payment_authorization(
        db,
        user_id=user_id,
        task_id=task.id,
        booking_confirmed=True,
        payment_authorized=authorize_payment,
    )
    if not pay["authorized"]:
        task.confirmation_status = "booking_confirmed"
        task.state_json = json.dumps(state)
        db.commit()
        return {"task": task, "state": state, "result": {"status": "blocked", "message": pay["message"]}}

    state["payment_authorized"] = True
    task.confirmation_status = "payment_authorized"
    _set_step_status(db, task, 8, "in_progress")

    booking_res = await execute_ticket_booking(db, user_id=user_id, task_id=task.id, state=state)
    state["booking_result"] = booking_res

    if booking_res.get("booking_reference") or booking_res.get("pnr"):
        _set_step_status(db, task, 9, "in_progress")
        ref = booking_res.get("booking_reference") or booking_res.get("pnr")
        ver = await execute_booking_verification(db, user_id=user_id, task_id=task.id, booking_reference=ref)
        state["verification_result"] = ver
        status_val = ver.get("status", "pending")
        task.task_status = "completed" if status_val == "confirmed" else "failed" if status_val == "failed" else "waiting_for_input"
        if task.task_status == "completed":
            _set_step_status(db, task, 9, "done")
            task.completed_at = datetime.now(timezone.utc)
        task.result_summary = f"Booking status: {status_val} (Ref/PNR: {ref})"
    else:
        task.task_status = "waiting_for_input" if booking_res.get("status") == "provider_unconfigured" else "failed"
        task.result_summary = booking_res.get("message")

    task.state_json = json.dumps(state)
    db.commit()
    db.refresh(task)
    return {"task": task, "state": state, "result": booking_res}
