"""Task classification and multi-step planning engine."""

from dataclasses import dataclass
from typing import Any, Dict, List


@dataclass
class PlannedStep:
    step_number: int
    title: str
    tool_name: str
    params: Dict[str, Any]


def classify_intent(goal: str) -> str:
    lowered = (goal or "").lower()
    if any(k in lowered for k in ("train", "flight", "hotel", "bus", "travel")):
        return "travel"
    if any(k in lowered for k in ("document", "pdf", "docx", "file", "summarize")):
        return "documents"
    if any(k in lowered for k in ("app", "website", "project", "scaffold", "code", "build")):
        return "coding"
    if any(k in lowered for k in ("research", "search", "compare", "report")):
        return "research"
    return "productivity"


def build_execution_plan(goal: str, context: Dict[str, Any]) -> Dict[str, Any]:
    """Create a structured multi-step execution plan for a natural-language goal."""
    category = classify_intent(goal)
    steps: List[PlannedStep] = [
        PlannedStep(
            step_number=1,
            title="Analyze goal and user context",
            tool_name="task_outline",
            params={"goal": goal},
        )
    ]

    if category == "documents":
        steps.append(
            PlannedStep(
                step_number=2,
                title="Inspect user uploaded documents",
                tool_name="document_inventory",
                params={},
            )
        )
    elif category == "coding":
        steps.append(
            PlannedStep(
                step_number=2,
                title="Generate project scaffold preview",
                tool_name="project_scaffold_preview",
                params={"name": "Buddy Project", "project_type": "fullstack_web"},
            )
        )
    else:
        steps.append(
            PlannedStep(
                step_number=2,
                title="Prepare structured action plan",
                tool_name="task_outline",
                params={"goal": goal},
            )
        )

    return {"category": category, "steps": steps}
