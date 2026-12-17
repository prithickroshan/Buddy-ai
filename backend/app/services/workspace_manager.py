"""Isolated per-user, per-project filesystem workspace manager with path-traversal protection."""

import json
from pathlib import Path
from typing import Dict, List

from app.core.config import get_settings
from app.models.project import GeneratedProject
from app.services.project_builder import write_project_zip


class WorkspacePathError(Exception):
    """Raised when a file path attempts to escape the project workspace."""


def get_workspace_dir(user_id: str, project_id: str) -> Path:
    settings = get_settings()
    ws = Path(settings.UPLOAD_DIR).resolve() / user_id / "projects" / project_id / "workspace"
    ws.mkdir(parents=True, exist_ok=True)
    return ws


def safe_resolve_path(workspace_dir: Path, rel_path: str) -> Path:
    """Resolve a relative path strictly inside workspace_dir; reject traversal."""
    cleaned = (rel_path or "").strip().lstrip("/\\")
    if not cleaned or ".." in Path(cleaned).parts:
        raise WorkspacePathError("Invalid file path.")
    candidate = (workspace_dir / cleaned).resolve()
    if not candidate.is_relative_to(workspace_dir.resolve()):
        raise WorkspacePathError("Path escapes project workspace.")
    return candidate


def materialize_workspace(project: GeneratedProject) -> Path:
    """Ensure project files exist on disk in the isolated workspace."""
    ws = get_workspace_dir(project.user_id, project.id)
    files: Dict[str, str] = json.loads(project.files_json or "{}")
    for rel_path, content in files.items():
        target = safe_resolve_path(ws, rel_path)
        if not target.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding="utf-8")
    return ws


def list_workspace_files(project: GeneratedProject) -> List[str]:
    ws = materialize_workspace(project)
    result: List[str] = []
    for p in sorted(ws.rglob("*")):
        if p.is_file() and ".git" not in p.parts and "__pycache__" not in p.parts and "node_modules" not in p.parts:
            result.append(p.relative_to(ws).as_posix())
    return result


def read_workspace_file(project: GeneratedProject, rel_path: str) -> str:
    ws = materialize_workspace(project)
    target = safe_resolve_path(ws, rel_path)
    if not target.exists() or not target.is_file():
        raise FileNotFoundError(f"File '{rel_path}' not found.")
    return target.read_text(encoding="utf-8", errors="replace")


def write_workspace_file(project: GeneratedProject, rel_path: str, content: str) -> List[str]:
    ws = materialize_workspace(project)
    target = safe_resolve_path(ws, rel_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")

    # Sync files_json and project.zip
    files: Dict[str, str] = {}
    for p in sorted(ws.rglob("*")):
        if p.is_file() and ".git" not in p.parts and "__pycache__" not in p.parts and "node_modules" not in p.parts:
            rel = p.relative_to(ws).as_posix()
            files[rel] = p.read_text(encoding="utf-8", errors="replace")
    project.files_json = json.dumps(files)
    if project.zip_storage_path:
        write_project_zip(Path(project.zip_storage_path), files)
    return list(files.keys())
