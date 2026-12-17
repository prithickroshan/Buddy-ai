"""Secure file upload, validation, text extraction, and user-isolated management."""

import csv
import io
import os
import uuid
from pathlib import Path
from typing import List
from docx import Document
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pypdf import PdfReader
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.database.session import get_db
from app.models.user import User
from app.models.workspace import UploadedFile
from app.schemas.auth import MessageResponse
from app.schemas.workspace import UploadedFileResponse

router = APIRouter(prefix="/files", tags=["Files"])

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".csv", ".docx"}


def _extract_text(ext: str, raw_bytes: bytes) -> str:
    if ext == ".txt":
        return raw_bytes.decode("utf-8", errors="replace")
    if ext == ".csv":
        text = raw_bytes.decode("utf-8", errors="replace")
        reader = csv.reader(io.StringIO(text))
        rows = [", ".join(row) for row in reader]
        return "\n".join(rows)
    if ext == ".pdf":
        reader = PdfReader(io.BytesIO(raw_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n\n".join(pages).strip()
    if ext == ".docx":
        doc = Document(io.BytesIO(raw_bytes))
        return "\n".join(p.text for p in doc.paragraphs if p.text).strip()
    return ""


@router.post("/upload", response_model=UploadedFileResponse, status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload and parse a supported document (PDF, TXT, CSV, DOCX)."""
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Filename is required.")

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Allowed formats: PDF, TXT, CSV, DOCX.",
        )

    settings = get_settings()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size limit of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    try:
        extracted = _extract_text(ext, raw_bytes)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to parse the uploaded file. Please ensure it is not corrupted.",
        )

    user_dir = Path(settings.UPLOAD_DIR) / current_user.id
    user_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}{ext}"
    dest_path = user_dir / stored_name
    dest_path.write_bytes(raw_bytes)

    record = UploadedFile(
        user_id=current_user.id,
        original_filename=os.path.basename(file.filename),
        stored_filename=stored_name,
        file_type=ext.lstrip("."),
        size_bytes=len(raw_bytes),
        extracted_text=extracted[:50000],
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return UploadedFileResponse(
        id=record.id,
        original_filename=record.original_filename,
        file_type=record.file_type,
        size_bytes=record.size_bytes,
        preview_text=(record.extracted_text or "")[:300],
        created_at=record.created_at,
    )


@router.get("", response_model=List[UploadedFileResponse])
def list_files(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List files uploaded by the authenticated user."""
    records = (
        db.query(UploadedFile)
        .filter(UploadedFile.user_id == current_user.id)
        .order_by(UploadedFile.created_at.desc())
        .all()
    )
    return [
        UploadedFileResponse(
            id=r.id,
            original_filename=r.original_filename,
            file_type=r.file_type,
            size_bytes=r.size_bytes,
            preview_text=(r.extracted_text or "")[:300],
            created_at=r.created_at,
        )
        for r in records
    ]


@router.delete("/{file_id}", response_model=MessageResponse)
def delete_file(
    file_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a user's uploaded file."""
    record = (
        db.query(UploadedFile)
        .filter(
            UploadedFile.id == file_id,
            UploadedFile.user_id == current_user.id,
        )
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    settings = get_settings()
    file_path = Path(settings.UPLOAD_DIR) / current_user.id / record.stored_filename
    if file_path.exists():
        file_path.unlink(missing_ok=True)

    db.delete(record)
    db.commit()
    return MessageResponse(message="File deleted.")
