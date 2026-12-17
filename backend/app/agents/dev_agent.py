"""AI Software Development Agent that modifies existing project files and runs tests safely."""

import json
import re
from typing import Any, Dict, List
from sqlalchemy.orm import Session

from app.core.encryption import SecretDecryptionError, decrypt_secret
from app.models.project import GeneratedProject
from app.models.provider import UserAPIKey
from app.providers.provider_factory import create_provider
from app.services.terminal_service import run_workspace_command
from app.services.workspace_manager import (
    WorkspacePathError,
    list_workspace_files,
    materialize_workspace,
    read_workspace_file,
    write_workspace_file,
)


async def run_dev_agent_instruction(
    db: Session,
    *,
    user_id: str,
    project: GeneratedProject,
    instruction: str,
    active_file: str | None = None,
) -> Dict[str, Any]:
    """Understand a coding instruction, modify existing files or run tests, and verify."""
    ws = materialize_workspace(project)
    files = list_workspace_files(project)
    lowered = (instruction or "").lower()

    # 1. Run tests if requested
    if any(k in lowered for k in ("run test", "run pytest", "execute test")):
        cmd = "pytest" if any(f.endswith(".py") for f in files) else "npm test"
        term = run_workspace_command(db, user_id=user_id, workspace_dir=ws, command=cmd)
        return {
            "action": "terminal",
            "modified_files": [],
            "terminal": term,
            "reply": (
                f"Executed `{cmd}` (exit code {term['exit_code']} in {term['duration_ms']}ms).\n\n"
                f"```\n{term['stdout'] or term['stderr']}\n```"
            ),
        }

    # 2. Check for connected BYOK AI provider for intelligent file modification
    conn = (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == user_id, UserAPIKey.connection_status == "connected")
        .first()
    )
    if not conn:
        return {
            "action": "info",
            "modified_files": [],
            "reply": (
                "Connect an AI provider (Groq, OpenAI, or Ollama) in Settings -> AI Providers "
                "to apply natural-language code edits, or edit files directly in the code editor."
            ),
        }

    target_file = active_file if active_file in files else (
        "frontend/app/page.js" if "frontend/app/page.js" in files else (files[0] if files else "README.md")
    )
    current_content = read_workspace_file(project, target_file) if target_file in files else ""

    try:
        secret = decrypt_secret(conn.encrypted_api_key)
    except SecretDecryptionError as exc:
        return {"action": "error", "modified_files": [], "reply": str(exc)}

    adapter = create_provider(conn.provider, secret)
    prompt_messages = [
        {
            "role": "system",
            "content": (
                "You are Buddy AI's Software Development Agent. Modify ONLY the requested file "
                "to satisfy the user's instruction while preserving existing functionality. "
                "Return valid JSON ONLY with keys: file_path, content, explanation."
            ),
        },
        {
            "role": "user",
            "content": (
                f"Project: {project.name} ({project.project_type})\n"
                f"Available files: {', '.join(files[:25])}\n"
                f"Target file: {target_file}\n"
                f"Current content:\n```\n{current_content[:6000]}\n```\n\n"
                f"Instruction: {instruction}"
            ),
        },
    ]

    try:
        res = await adapter.generate_response(prompt_messages, model=conn.selected_model)
        raw = res.content.strip()
        json_match = re.search(r"\{[\s\S]*\}", raw)
        parsed = json.loads(json_match.group(0) if json_match else raw)
        edit_path = parsed.get("file_path") or target_file
        new_content = parsed.get("content")
        explanation = parsed.get("explanation") or f"Updated {edit_path}."
        if not isinstance(new_content, str):
            raise ValueError("Missing updated file content.")
        write_workspace_file(project, edit_path, new_content)
        db.commit()
        return {
            "action": "edit_file",
            "modified_files": [edit_path],
            "reply": explanation,
        }
    except WorkspacePathError as exc:
        return {"action": "error", "modified_files": [], "reply": str(exc)}
    except Exception as exc:
        return {
            "action": "error",
            "modified_files": [],
            "reply": f"Could not apply automated edit: {exc}",
        }
