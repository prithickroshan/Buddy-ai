"""Result verification before marking any autonomous task step as completed."""

from typing import Any, Dict, List


def verify_step_result(result: Dict[str, Any]) -> tuple[bool, str]:
    """Verify a tool execution result is genuinely successful."""
    if not isinstance(result, dict):
        return False, "Tool returned an invalid result format."
    status = result.get("status")
    if status == "approval_required":
        return False, result.get("message", "Explicit user approval required.")
    if status == "failed":
        return False, result.get("error", "Tool execution failed.")
    return True, "Verified"


def verify_task_completion(step_results: List[Dict[str, Any]]) -> tuple[bool, str]:
    """Verify all executed steps succeeded before marking task completed."""
    if not step_results:
        return False, "No steps were executed."
    for item in step_results:
        if not item.get("verified"):
            return False, item.get("detail", "One or more steps failed verification.")
    return True, f"All {len(step_results)} step(s) verified."
