"""Eleven modular, permission-checked, audit-logged railway booking tools."""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.agents.permission_manager import check_permission, record_audit_log
from app.tools.travel.railway_provider import RailwayProviderError, get_railway_provider

IRCTC_OFFICIAL_URL = "https://www.irctc.co.in/nget/train-search"


class RailwaySearchInput(BaseModel):
    origin: str = Field(..., min_length=2)
    destination: str = Field(..., min_length=2)
    travel_date: str = Field(..., min_length=4)
    preferred_time: Optional[str] = None
    travel_class: Optional[str] = None
    quota: Optional[str] = "GN"


class TrainSelectionInput(BaseModel):
    train_number: str
    train_name: str
    travel_class: str
    departure_time: Optional[str] = None
    arrival_time: Optional[str] = None
    duration: Optional[str] = None
    fare_per_passenger: Optional[float] = None
    availability_status: Optional[str] = None


class PassengerItem(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    age: int = Field(..., ge=1, le=120)
    gender: str = Field(..., pattern="^(M|F|O|Male|Female|Other)$")
    berth_preference: Optional[str] = None


class PassengerDetailsInput(BaseModel):
    passengers: List[PassengerItem] = Field(..., min_length=1, max_length=6)


async def execute_railway_search(
    db: Session, *, user_id: str, task_id: str, params: RailwaySearchInput
) -> Dict[str, Any]:
    """Tool: railway_search (Level 1 - Low Risk)."""
    provider = get_railway_provider()
    if not provider:
        out = {
            "live_provider_connected": False,
            "trains": [],
            "official_booking_url": IRCTC_OFFICIAL_URL,
            "message": (
                "No authorized live railway API is configured (IRCTC B2B/PSP API credentials "
                "are required for live schedules and fares). Use the verified official IRCTC link "
                "below to check live trains and complete your booking."
            ),
        }
        record_audit_log(
            db,
            user_id=user_id,
            task_id=task_id,
            tool_name="railway_search",
            input_summary=f"{params.origin} -> {params.destination} on {params.travel_date}",
            output_summary="No authorized live railway provider configured; returned official link.",
            status="unconfigured",
        )
        return out

    try:
        trains = await provider.search_trains(
            origin=params.origin,
            destination=params.destination,
            travel_date=params.travel_date,
            preferred_time=params.preferred_time,
            travel_class=params.travel_class,
            quota=params.quota,
        )
        out = {
            "live_provider_connected": True,
            "provider_name": provider.provider_name,
            "trains": trains,
            "official_booking_url": IRCTC_OFFICIAL_URL,
        }
        record_audit_log(
            db,
            user_id=user_id,
            task_id=task_id,
            tool_name="railway_search",
            input_summary=f"{params.origin} -> {params.destination} on {params.travel_date}",
            output_summary=f"Found {len(trains)} trains from {provider.provider_name}.",
            status="success",
        )
        return out
    except RailwayProviderError as exc:
        record_audit_log(
            db,
            user_id=user_id,
            task_id=task_id,
            tool_name="railway_search",
            input_summary=f"{params.origin} -> {params.destination}",
            output_summary=str(exc),
            status="failed",
        )
        return {
            "live_provider_connected": True,
            "error": str(exc),
            "trains": [],
            "official_booking_url": IRCTC_OFFICIAL_URL,
        }


async def execute_railway_availability(
    db: Session,
    *,
    user_id: str,
    task_id: str,
    train_number: str,
    origin: str,
    destination: str,
    travel_date: str,
    travel_class: str,
    quota: str = "GN",
) -> Dict[str, Any]:
    """Tool: railway_availability (Level 1 - Low Risk)."""
    provider = get_railway_provider()
    if not provider:
        return {"live_provider_connected": False, "availability": None}
    res = await provider.check_availability(
        train_number, origin, destination, travel_date, travel_class, quota
    )
    record_audit_log(
        db,
        user_id=user_id,
        task_id=task_id,
        tool_name="railway_availability",
        input_summary=f"{train_number} {travel_class}",
        output_summary=str(res.get("status", "checked")),
        status="success",
    )
    return {"live_provider_connected": True, **res}


async def execute_railway_fare(
    db: Session,
    *,
    user_id: str,
    task_id: str,
    train_number: str,
    origin: str,
    destination: str,
    travel_class: str,
    quota: str,
    passengers: int,
) -> Dict[str, Any]:
    """Tool: railway_fare (Level 1 - Low Risk)."""
    provider = get_railway_provider()
    if not provider:
        return {"live_provider_connected": False, "fare": None}
    res = await provider.get_fare(
        train_number, origin, destination, travel_class, quota, passengers
    )
    record_audit_log(
        db,
        user_id=user_id,
        task_id=task_id,
        tool_name="railway_fare",
        input_summary=f"{train_number} {travel_class} x{passengers}",
        output_summary=f"total={res.get('total_fare')}",
        status="success",
    )
    return {"live_provider_connected": True, **res}


def execute_train_selection(
    db: Session, *, user_id: str, task_id: str, selection: TrainSelectionInput
) -> Dict[str, Any]:
    """Tool: train_selection (Level 2 - Moderate Risk)."""
    data = selection.model_dump()
    record_audit_log(
        db,
        user_id=user_id,
        task_id=task_id,
        tool_name="train_selection",
        input_summary=f"{selection.train_number} ({selection.travel_class})",
        output_summary="Train selected.",
        status="success",
    )
    return data


def execute_passenger_details(
    db: Session, *, user_id: str, task_id: str, details: PassengerDetailsInput
) -> Dict[str, Any]:
    """Tool: passenger_details (Level 2 - Moderate Risk). Never logs passenger PII."""
    passengers = [p.model_dump() for p in details.passengers]
    record_audit_log(
        db,
        user_id=user_id,
        task_id=task_id,
        tool_name="passenger_details",
        input_summary=f"{len(passengers)} passenger(s) validated",
        output_summary="Passenger details validated.",
        status="success",
    )
    return {"passengers": passengers}


def execute_booking_authentication(
    db: Session, *, user_id: str, task_id: str, provider_authenticated: bool
) -> Dict[str, Any]:
    """Tool: booking_authentication (Level 2 - Moderate Risk)."""
    status_str = "authenticated" if provider_authenticated else "auth_required"
    record_audit_log(
        db,
        user_id=user_id,
        task_id=task_id,
        tool_name="booking_authentication",
        input_summary="Check provider auth state",
        output_summary=status_str,
        status="success" if provider_authenticated else "waiting_for_auth",
    )
    return {"provider_authenticated": provider_authenticated, "status": status_str}


def execute_booking_summary(db: Session, *, user_id: str, task_id: str, state: Dict[str, Any]) -> Dict[str, Any]:
    """Tool: booking_summary (Level 1 - Low Risk)."""
    train = state.get("selected_train") or {}
    passengers = state.get("passengers") or []
    fare_per = train.get("fare_per_passenger")
    count = len(passengers) or int(state.get("passenger_count") or 1)
    total_fare = round(fare_per * count, 2) if isinstance(fare_per, (int, float)) else None

    summary = {
        "origin": state.get("origin"),
        "destination": state.get("destination"),
        "travel_date": state.get("travel_date"),
        "train_number": train.get("train_number"),
        "train_name": train.get("train_name"),
        "travel_class": train.get("travel_class") or state.get("travel_class"),
        "departure_time": train.get("departure_time"),
        "arrival_time": train.get("arrival_time"),
        "passenger_count": count,
        "passengers": passengers,
        "total_fare": total_fare,
        "booking_provider": state.get("booking_provider") or "IRCTC / Authorized Partner",
    }
    record_audit_log(
        db,
        user_id=user_id,
        task_id=task_id,
        tool_name="booking_summary",
        input_summary=f"Train {summary['train_number']}",
        output_summary="Booking summary prepared.",
        status="success",
    )
    return summary


def execute_booking_confirmation(
    db: Session, *, user_id: str, task_id: str, confirmed: bool
) -> Dict[str, Any]:
    """Tool: booking_confirmation (Level 3 - High Risk)."""
    ok, msg = check_permission("booking_confirmation", booking_confirmed=confirmed)
    record_audit_log(
        db,
        user_id=user_id,
        task_id=task_id,
        tool_name="booking_confirmation",
        input_summary=f"confirmed={confirmed}",
        output_summary=msg,
        status="success" if ok else "blocked",
    )
    return {"confirmed": ok, "message": msg}


def execute_payment_authorization(
    db: Session, *, user_id: str, task_id: str, booking_confirmed: bool, payment_authorized: bool
) -> Dict[str, Any]:
    """Tool: payment_authorization (Level 3 - High Risk)."""
    ok, msg = check_permission(
        "payment_authorization",
        booking_confirmed=booking_confirmed,
        payment_authorized=payment_authorized,
    )
    record_audit_log(
        db,
        user_id=user_id,
        task_id=task_id,
        tool_name="payment_authorization",
        input_summary=f"payment_authorized={payment_authorized}",
        output_summary=msg,
        status="success" if ok else "blocked",
    )
    return {"authorized": ok, "message": msg}


async def execute_ticket_booking(
    db: Session,
    *,
    user_id: str,
    task_id: str,
    state: Dict[str, Any],
) -> Dict[str, Any]:
    """Tool: ticket_booking (Level 3 - High Risk). Requires live provider + explicit confirmations."""
    ok, msg = check_permission(
        "ticket_booking",
        booking_confirmed=bool(state.get("booking_confirmed")),
        payment_authorized=bool(state.get("payment_authorized")),
    )
    if not ok:
        record_audit_log(
            db,
            user_id=user_id,
            task_id=task_id,
            tool_name="ticket_booking",
            input_summary="Attempted booking without full authorization",
            output_summary=msg,
            status="blocked",
        )
        return {"status": "blocked", "message": msg}

    provider = get_railway_provider()
    if not provider:
        record_audit_log(
            db,
            user_id=user_id,
            task_id=task_id,
            tool_name="ticket_booking",
            input_summary="No live railway API configured",
            output_summary="Returned verified IRCTC official link",
            status="unconfigured",
        )
        return {
            "status": "provider_unconfigured",
            "message": (
                "Direct automated booking requires an authorized IRCTC PSP/B2B API connection. "
                "Please complete final payment and booking on the official IRCTC portal."
            ),
            "official_booking_url": IRCTC_OFFICIAL_URL,
        }

    try:
        res = await provider.create_booking(
            {
                "origin": state.get("origin"),
                "destination": state.get("destination"),
                "travel_date": state.get("travel_date"),
                "train": state.get("selected_train"),
                "passengers": state.get("passengers"),
            }
        )
        record_audit_log(
            db,
            user_id=user_id,
            task_id=task_id,
            tool_name="ticket_booking",
            input_summary=f"Train {state.get('selected_train', {}).get('train_number')}",
            output_summary=f"Provider status={res.get('status')}",
            status="success",
        )
        return res
    except RailwayProviderError as exc:
        record_audit_log(
            db,
            user_id=user_id,
            task_id=task_id,
            tool_name="ticket_booking",
            input_summary="Booking submission",
            output_summary=str(exc),
            status="failed",
        )
        return {"status": "failed", "message": str(exc)}


async def execute_booking_verification(
    db: Session, *, user_id: str, task_id: str, booking_reference: str
) -> Dict[str, Any]:
    """Tool: booking_verification (Level 1 - Low Risk)."""
    provider = get_railway_provider()
    if not provider:
        return {
            "verified": False,
            "status": "provider_unconfigured",
            "message": "No live railway provider configured to verify PNR.",
        }
    try:
        res = await provider.verify_booking(booking_reference)
        record_audit_log(
            db,
            user_id=user_id,
            task_id=task_id,
            tool_name="booking_verification",
            input_summary=f"ref={booking_reference}",
            output_summary=f"status={res.get('status')}",
            status="success",
        )
        return res
    except RailwayProviderError as exc:
        return {"verified": False, "status": "failed", "message": str(exc)}
