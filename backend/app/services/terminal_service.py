"""Restricted, allowlisted terminal execution service for isolated project workspaces."""

import shlex
import subprocess
import sys
import time
from pathlib import Path
from typing import Dict, List
from sqlalchemy.orm import Session

from app.agents.permission_manager import record_audit_log

FORBIDDEN_TOKENS = (";", "&&", "||", "|", ">", "<", "`", "$(", "\n", "\r")

ALLOWED_PREFIXES = (
    "pytest",
    "python -m pytest",
    "npm test",
    "npm run build",
    "git init",
    "git status",
    "git diff",
)


def validate_command(command: str) -> List[str]:
    """Validate command against strict allowlist; blocks arbitrary shell execution."""
    raw = (command or "").strip()
    if not raw:
        raise ValueError("Command cannot be empty.")
    if any(tok in raw for tok in FORBIDDEN_TOKENS):
        raise ValueError("Shell chaining or redirection operators are not permitted.")

    lowered = raw.lower()
    if not any(lowered == p or lowered.startswith(p + " ") for p in ALLOWED_PREFIXES):
        raise ValueError(
            "Command not in allowlist. Allowed commands: pytest, python -m pytest, "
            "npm test, npm run build, git init, git status, git diff."
        )

    parts = shlex.split(raw)
    # Map python/pytest to current virtualenv interpreter for reliability
    if parts[0].lower() == "pytest":
        parts = [sys.executable, "-m", "pytest", *parts[1:]]
    elif parts[0].lower() == "python":
        parts[0] = sys.executable
    return parts


def run_workspace_command(
    db: Session,
    *,
    user_id: str,
    workspace_dir: Path,
    command: str,
    timeout_sec: int = 30,
) -> Dict:
    """Execute an allowlisted command inside workspace_dir and audit-log it."""
    argv = validate_command(command)
    start = time.perf_counter()
    try:
        proc = subprocess.run(
            argv,
            cwd=str(workspace_dir),
            capture_output=True,
            text=True,
            timeout=timeout_sec,
            shell=False,
        )
        duration_ms = round((time.perf_counter() - start) * 1000, 1)
        status_str = "success" if proc.returncode == 0 else "failed"
        record_audit_log(
            db,
            user_id=user_id,
            task_id=None,
            tool_name="terminal_exec",
            input_summary=command[:200],
            output_summary=f"exit={proc.returncode} ({duration_ms}ms)",
            status=status_str,
        )
        return {
            "command": command,
            "exit_code": proc.returncode,
            "stdout": proc.stdout[-8000:],
            "stderr": proc.stderr[-4000:],
            "duration_ms": duration_ms,
        }
    except subprocess.TimeoutExpired:
        record_audit_log(
            db,
            user_id=user_id,
            task_id=None,
            tool_name="terminal_exec",
            input_summary=command[:200],
            output_summary=f"Timed out after {timeout_sec}s",
            status="timeout",
        )
        return {
            "command": command,
            "exit_code": -1,
            "stdout": "",
            "stderr": f"Command timed out after {timeout_sec}s.",
            "duration_ms": timeout_sec * 1000,
        }
    except FileNotFoundError as exc:
        return {
            "command": command,
            "exit_code": -1,
            "stdout": "",
            "stderr": f"Executable not found: {exc}",
            "duration_ms": 0.0,
        }
