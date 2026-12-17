"""Centralized 3-level permission manager and audit logger for autonomous agent tools."""

from enum import Enum
from typing import Dict
from sqlalchemy.orm import Session

from app.models.agent import AgentExecutionLog


class RiskLevel(str, Enum):
    LEVEL_1_LOW = "level_1_low"
    LEVEL_2_MODERATE = "level_2_moderate"
    LEVEL_3_HIGH = "level_3_high"


TOOL_RISK_MAP: Dict[str, RiskLevel] = {
    "railway_search": RiskLevel.LEVEL_1_LOW,
    "railway_availability": RiskLevel.LEVEL_1_LOW,
    "railway_fare": RiskLevel.LEVEL_1_LOW,
    "booking_summary": RiskLevel.LEVEL_1_LOW,
    "booking_verification": RiskLevel.LEVEL_1_LOW,
    "train_selection": RiskLevel.LEVEL_2_MODERATE,
    "passenger_details": RiskLevel.LEVEL_2_MODERATE,
    "booking_authentication": RiskLevel.LEVEL_2_MODERATE,
    "booking_confirmation": RiskLevel.LEVEL_3_HIGH,
    "payment_authorization": RiskLevel.LEVEL_3_HIGH,
    "ticket_booking": RiskLevel.LEVEL_3_HIGH,
}


def get_tool_risk_level(tool_name: str) -> RiskLevel:
    """Return the risk classification for a registered tool (defaults to HIGH for safety)."""
    return TOOL_RISK_MAP.get(tool_name, RiskLevel.LEVEL_3_HIGH)


def check_permission(
    tool_name: str,
    *,
    booking_confirmed: bool = False,
    payment_authorized: bool = False,
) -> tuple[bool, str]:
    """Verify whether a tool is permitted to execute given explicit user confirmations."""
    risk = get_tool_risk_level(tool_name)
    if risk in (RiskLevel.LEVEL_1_LOW, RiskLevel.LEVEL_2_MODERATE):
        return True, "Permitted"

    if tool_name == "booking_confirmation" and not booking_confirmed:
        return False, "Explicit user booking confirmation is required."
    if tool_name == "payment_authorization" and not payment_authorized:
        return False, "Explicit user payment authorization is required."
    if tool_name == "ticket_booking" and (not booking_confirmed or not payment_authorized):
        return False, "Both booking confirmation and payment authorization are required before booking."

    return True, "Authorized"


def record_audit_log(
    db: Session,
    *,
    user_id: str,
    task_id: str | None,
    tool_name: str,
    input_summary: str,
    output_summary: str,
    status: str,
) -> None:
    """Persist an audit log entry without storing sensitive credentials or card numbers."""
    db.add(
        AgentExecutionLog(
            user_id=user_id,
            task_id=task_id,
            tool_name=tool_name,
            risk_level=get_tool_risk_level(tool_name).value,
            input_summary=input_summary[:500],
            output_summary=output_summary[:500],
            status=status,
        )
    )
    db.commit()
