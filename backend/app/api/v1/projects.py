"""Technology Selection Wizard & Project Generator API endpoints."""

import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.agents.dev_agent import run_dev_agent_instruction
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.database.session import get_db
from app.models.project import GeneratedProject
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.services.app_architect import analyze_project_requirements
from app.services.project_builder import (
    generate_project_files,
    optimize_stack_recommendations,
    write_project_zip,
)
from app.services.terminal_service import run_workspace_command
from app.services.workspace_manager import (
    WorkspacePathError,
    list_workspace_files,
    materialize_workspace,
    read_workspace_file,
    write_workspace_file,
)

router = APIRouter(prefix="/projects", tags=["Project Builder"])


class ProjectGenerateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    project_type: str = Field(..., min_length=2, max_length=60)
    description: str = Field(default="", max_length=4000)
    stack: Dict[str, Any]


class StackOptimizeRequest(BaseModel):
    project_type: str = Field(..., min_length=2, max_length=60)
    description: str = Field(default="", max_length=4000)
    stack: Dict[str, Any]


class FileSaveRequest(BaseModel):
    path: str = Field(..., min_length=1, max_length=300)
    content: str


class TerminalExecRequest(BaseModel):
    command: str = Field(..., min_length=1, max_length=300)


class DevAgentRequest(BaseModel):
    instruction: str = Field(..., min_length=2, max_length=4000)
    active_file: Optional[str] = None


class GeneratedProjectResponse(BaseModel):
    id: str
    name: str
    project_type: str
    stack: Dict[str, Any]
    files: Dict[str, str] = {}
    download_url: str
    status: str
    created_at: datetime


def _to_response(record: GeneratedProject, include_files: bool = False) -> GeneratedProjectResponse:
    files_data = json.loads(record.files_json or "{}") if include_files else {}
    return GeneratedProjectResponse(
        id=record.id,
        name=record.name,
        project_type=record.project_type,
        stack=json.loads(record.stack_json or "{}"),
        files=files_data if isinstance(files_data, dict) else {},
        download_url=f"/api/v1/projects/{record.id}/download",
        status=record.status,
        created_at=record.created_at,
    )


@router.post("/analyze")
def analyze_project(
    payload: StackOptimizeRequest,
    current_user: User = Depends(get_current_user),
):
    """Analyze natural-language requirements into roles, pages, DB tables, and API modules."""
    return analyze_project_requirements(
        name="Project",
        project_type=payload.project_type,
        description=payload.description,
        stack=payload.stack,
    )


@router.post("/optimize")
def optimize_stack(
    payload: StackOptimizeRequest,
    current_user: User = Depends(get_current_user),
):
    """Return Buddy AI stack optimization suggestions without silently altering user choices."""
    return optimize_stack_recommendations(payload.project_type, payload.stack)


@router.post("/generate", response_model=GeneratedProjectResponse, status_code=status.HTTP_201_CREATED)
def generate_project(
    payload: ProjectGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Scaffold a project strictly preserving the user's chosen technology stack."""
    files = generate_project_files(
        payload.name.strip(),
        payload.project_type,
        payload.stack,
        description=payload.description.strip(),
    )
    project_id = str(uuid.uuid4())

    settings = get_settings()
    zip_path = Path(settings.UPLOAD_DIR) / current_user.id / "projects" / project_id / "project.zip"
    write_project_zip(zip_path, files)

    record = GeneratedProject(
        id=project_id,
        user_id=current_user.id,
        name=payload.name.strip(),
        project_type=payload.project_type,
        stack_json=json.dumps(payload.stack),
        files_json=json.dumps(files),
        zip_storage_path=str(zip_path),
        status="generated",
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return _to_response(record, include_files=True)


@router.get("", response_model=List[GeneratedProjectResponse])
def list_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(GeneratedProject)
        .filter(GeneratedProject.user_id == current_user.id)
        .order_by(GeneratedProject.created_at.desc())
        .all()
    )
    return [_to_response(r, include_files=False) for r in rows]


@router.get("/{project_id}", response_model=GeneratedProjectResponse)
def get_project(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = (
        db.query(GeneratedProject)
        .filter(GeneratedProject.id == project_id, GeneratedProject.user_id == current_user.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return _to_response(record, include_files=True)


@router.get("/{project_id}/download")
def download_project(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = (
        db.query(GeneratedProject)
        .filter(GeneratedProject.id == project_id, GeneratedProject.user_id == current_user.id)
        .first()
    )
    if not record or not record.zip_storage_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project archive not found.")
    zip_path = Path(record.zip_storage_path)
    if not zip_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project archive missing.")
    return FileResponse(
        path=zip_path,
        media_type="application/zip",
        filename=f"{record.name.lower().replace(' ', '-')}.zip",
    )


@router.delete("/{project_id}", response_model=MessageResponse)
def delete_project(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = (
        db.query(GeneratedProject)
        .filter(GeneratedProject.id == project_id, GeneratedProject.user_id == current_user.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if record.zip_storage_path:
        Path(record.zip_storage_path).unlink(missing_ok=True)
    db.delete(record)
    db.commit()
    return MessageResponse(message="Project deleted.")


def _get_user_project(db: Session, user_id: str, project_id: str) -> GeneratedProject:
    record = (
        db.query(GeneratedProject)
        .filter(GeneratedProject.id == project_id, GeneratedProject.user_id == user_id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return record


@router.get("/{project_id}/files")
def get_project_files_tree(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = _get_user_project(db, current_user.id, project_id)
    return {"files": list_workspace_files(record)}


@router.get("/{project_id}/files/content")
def get_project_file_content(
    project_id: str,
    path: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = _get_user_project(db, current_user.id, project_id)
    try:
        return {"path": path, "content": read_workspace_file(record, path)}
    except WorkspacePathError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.put("/{project_id}/files/content")
def save_project_file_content(
    project_id: str,
    payload: FileSaveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = _get_user_project(db, current_user.id, project_id)
    try:
        updated_files = write_workspace_file(record, payload.path, payload.content)
        db.commit()
        return {"path": payload.path, "files": updated_files}
    except WorkspacePathError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.post("/{project_id}/terminal")
def execute_project_terminal(
    project_id: str,
    payload: TerminalExecRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = _get_user_project(db, current_user.id, project_id)
    ws = materialize_workspace(record)
    try:
        return run_workspace_command(
            db, user_id=current_user.id, workspace_dir=ws, command=payload.command
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.post("/{project_id}/agent")
async def invoke_project_dev_agent(
    project_id: str,
    payload: DevAgentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = _get_user_project(db, current_user.id, project_id)
    return await run_dev_agent_instruction(
        db,
        user_id=current_user.id,
        project=record,
        instruction=payload.instruction,
        active_file=payload.active_file,
    )


@router.get("/{project_id}/preview", response_class=HTMLResponse)
def preview_project_html(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = _get_user_project(db, current_user.id, project_id)
    files = list_workspace_files(record)
    if "frontend/index.html" in files:
        return HTMLResponse(read_workspace_file(record, "frontend/index.html"))
    stack = json.loads(record.stack_json or "{}")
    return HTMLResponse(
        f"<!doctype html><html><body style='font-family:sans-serif;background:#090d16;color:#f8fafc;padding:2rem'>"
        f"<h1>{record.name}</h1><p>Type: {record.project_type}</p>"
        f"<p>Stack: {stack.get('frontendFramework')} + {stack.get('backendFramework')} + {stack.get('databaseEngine')}</p>"
        f"<h3>Generated Files ({len(files)})</h3><ul>"
        + "".join(f"<li>{f}</li>" for f in files)
        + "</ul></body></html>"
    )
