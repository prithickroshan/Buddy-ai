"""Centralized, extensible tool registry with schemas, risk levels, timeouts, and retry policies."""

import asyncio
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable, Dict, List, Optional
from sqlalchemy.orm import Session

from app.agents.permission_manager import RiskLevel, check_permission, record_audit_log
from app.models.workspace import UploadedFile
from app.services.project_builder import generate_project_files


@dataclass
class ToolDefinition:
    """Metadata and execution policy for a registered Buddy AI tool."""

    name: str
    category: str
    description: str
    input_schema: Dict[str, Any]
    output_schema: Dict[str, Any]
    required_permissions: List[str]
    risk_level: RiskLevel
    timeout_seconds: float = 20.0
    max_retries: int = 1
    verification_strategy: str = "non_empty_result"
    handler: Optional[Callable[..., Awaitable[Dict[str, Any]]]] = field(default=None, repr=False)


class ToolRegistry:
    """Registry of all validated, permission-controlled Buddy AI tools."""

    def __init__(self) -> None:
        self._tools: Dict[str, ToolDefinition] = {}

    def register(self, tool: ToolDefinition) -> None:
        self._tools[tool.name] = tool

    def get(self, name: str) -> Optional[ToolDefinition]:
        return self._tools.get(name)

    def list_public(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": t.name,
                "category": t.category,
                "description": t.description,
                "risk_level": t.risk_level.value,
                "required_permissions": t.required_permissions,
                "timeout_seconds": t.timeout_seconds,
                "max_retries": t.max_retries,
                "verification_strategy": t.verification_strategy,
            }
            for t in self._tools.values()
        ]


async def _tool_task_outline(db: Session, *, user_id: str, task_id: str, params: Dict[str, Any]) -> Dict[str, Any]:
    goal = (params.get("goal") or "").strip()
    return {
        "status": "success",
        "goal": goal,
        "notes": f"Structured workflow initialized for: {goal}",
    }


async def _tool_document_read(db: Session, *, user_id: str, task_id: str, params: Dict[str, Any]) -> Dict[str, Any]:
    files = (
        db.query(UploadedFile)
        .filter(UploadedFile.user_id == user_id)
        .order_by(UploadedFile.created_at.desc())
        .limit(5)
        .all()
    )
    return {
        "status": "success",
        "file_count": len(files),
        "files": [
            {"id": f.id, "name": f.original_filename, "type": f.file_type, "chars": len(f.extracted_text or "")}
            for f in files
        ],
    }


async def _tool_project_preview(db: Session, *, user_id: str, task_id: str, params: Dict[str, Any]) -> Dict[str, Any]:
    name = params.get("name") or "Buddy App"
    project_type = params.get("project_type") or "fullstack_web"
    stack = params.get("stack") or {
        "frontendFramework": "Next.js",
        "frontendLanguage": "TypeScript",
        "backendFramework": "FastAPI",
        "backendLanguage": "Python",
        "databaseEngine": "PostgreSQL",
        "orm": "SQLAlchemy",
        "stylingFramework": "Tailwind CSS",
    }
    files = generate_project_files(name, project_type, stack)
    return {"status": "success", "file_count": len(files), "file_paths": list(files.keys())}


def build_default_registry() -> ToolRegistry:
    registry = ToolRegistry()

    registry.register(
        ToolDefinition(
            name="task_outline",
            category="productivity",
            description="Create a structured, actionable plan for a natural-language goal.",
            input_schema={"goal": "string"},
            output_schema={"status": "string", "goal": "string"},
            required_permissions=[],
            risk_level=RiskLevel.LEVEL_1_LOW,
            timeout_seconds=10.0,
            max_retries=0,
            handler=_tool_task_outline,
        )
    )
    registry.register(
        ToolDefinition(
            name="document_inventory",
            category="documents",
            description="Inspect the authenticated user's uploaded documents.",
            input_schema={},
            output_schema={"status": "string", "file_count": "integer"},
            required_permissions=["files:read"],
            risk_level=RiskLevel.LEVEL_1_LOW,
            timeout_seconds=10.0,
            max_retries=1,
            handler=_tool_document_read,
        )
    )
    registry.register(
        ToolDefinition(
            name="project_scaffold_preview",
            category="coding",
            description="Generate a compatible project file tree preview.",
            input_schema={"name": "string", "project_type": "string"},
            output_schema={"status": "string", "file_paths": "array"},
            required_permissions=[],
            risk_level=RiskLevel.LEVEL_2_MODERATE,
            timeout_seconds=15.0,
            max_retries=0,
            handler=_tool_project_preview,
        )
    )

    # Register modular travel tools in catalog
    for name, risk, desc in [
        ("railway_search", RiskLevel.LEVEL_1_LOW, "Search authorized railway schedules."),
        ("railway_availability", RiskLevel.LEVEL_1_LOW, "Check real seat availability."),
        ("railway_fare", RiskLevel.LEVEL_1_LOW, "Calculate actual railway fares."),
        ("train_selection", RiskLevel.LEVEL_2_MODERATE, "Select a train and travel class."),
        ("passenger_details", RiskLevel.LEVEL_2_MODERATE, "Validate passenger details."),
        ("booking_authentication", RiskLevel.LEVEL_2_MODERATE, "Verify provider authentication."),
        ("booking_summary", RiskLevel.LEVEL_1_LOW, "Prepare final booking summary."),
        ("booking_confirmation", RiskLevel.LEVEL_3_HIGH, "Obtain explicit booking confirmation."),
        ("payment_authorization", RiskLevel.LEVEL_3_HIGH, "Obtain explicit payment authorization."),
        ("ticket_booking", RiskLevel.LEVEL_3_HIGH, "Submit authorized ticket booking."),
        ("booking_verification", RiskLevel.LEVEL_1_LOW, "Verify PNR / booking reference."),
    ]:
        registry.register(
            ToolDefinition(
                name=name,
                category="travel",
                description=desc,
                input_schema={},
                output_schema={},
                required_permissions=[],
                risk_level=risk,
            )
        )

    return registry


tool_registry = build_default_registry()


async def invoke_registered_tool(
    db: Session,
    *,
    tool_name: str,
    user_id: str,
    task_id: str,
    params: Dict[str, Any],
    confirmed: bool = False,
) -> Dict[str, Any]:
    """Execute a registered tool with permission enforcement, timeout, retry, and audit logging."""
    tool = tool_registry.get(tool_name)
    if not tool or not tool.handler:
        return {"status": "failed", "error": f"Tool '{tool_name}' is not executable."}

    permitted, reason = check_permission(
        tool_name, booking_confirmed=confirmed, payment_authorized=confirmed
    )
    if not permitted or (tool.risk_level == RiskLevel.LEVEL_3_HIGH and not confirmed):
        record_audit_log(
            db,
            user_id=user_id,
            task_id=task_id,
            tool_name=tool_name,
            input_summary=str(params)[:200],
            output_summary="Blocked pending explicit user approval.",
            status="blocked",
        )
        return {"status": "approval_required", "message": reason}

    attempts = tool.max_retries + 1
    last_err = ""
    for _ in range(attempts):
        try:
            result = await asyncio.wait_for(
                tool.handler(db, user_id=user_id, task_id=task_id, params=params),
                timeout=tool.timeout_seconds,
            )
            record_audit_log(
                db,
                user_id=user_id,
                task_id=task_id,
                tool_name=tool_name,
                input_summary=str(params)[:200],
                output_summary=str(result.get("status", "success")),
                status="success",
            )
            return result
        except asyncio.TimeoutError:
            last_err = f"Tool '{tool_name}' timed out after {tool.timeout_seconds}s."
        except Exception as exc:
            last_err = str(exc)

    record_audit_log(
        db,
        user_id=user_id,
        task_id=task_id,
        tool_name=tool_name,
        input_summary=str(params)[:200],
        output_summary=last_err,
        status="failed",
    )
    return {"status": "failed", "error": last_err}
