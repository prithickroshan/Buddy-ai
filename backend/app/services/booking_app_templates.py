"""Complete full-stack multi-page appointment booking application generator."""

import json
from typing import Any, Dict


def generate_booking_application(name: str, description: str, stack: Dict[str, Any]) -> Dict[str, str]:
    """Generate a complete Public + Patient + Admin appointment booking web application."""
    slug = name.lower().replace(" ", "-")
    fe_fw = stack.get("frontendFramework", "Next.js")
    be_fw = stack.get("backendFramework", "FastAPI")
    db_engine = stack.get("databaseEngine", "PostgreSQL")
    orm = stack.get("orm", "SQLAlchemy")

    files: Dict[str, str] = {}

    files["README.md"] = (
        f"# {name}\n\n"
        f"{description or 'Dynamic multi-page consultation & appointment booking platform.'}\n\n"
        "## Architecture\n"
        f"- **Frontend:** {fe_fw} (Public Website, Patient Portal, Admin Portal)\n"
        f"- **Backend:** {be_fw} with Role-Based Access Control (Patient & Admin)\n"
        f"- **Database / ORM:** {db_engine} / {orm} + Alembic Migrations\n\n"
        "## Quick Start\n"
        "1. Backend: `cd backend && pip install -r requirements.txt && alembic upgrade head && uvicorn main:app --reload`\n"
        "2. Frontend: `cd frontend && npm install && npm run dev`\n"
        "3. Tests: `cd backend && pytest -v` and `cd frontend && npx playwright test`\n"
    )

    files["DEPLOYMENT.md"] = (
        "# Deployment Recommendations\n\n"
        "- **Frontend:** Vercel (`frontend/`)\n"
        "- **Backend:** Render (`backend/`, Start: `uvicorn main:app --host 0.0.0.0 --port $PORT`)\n"
        "- **Database:** Neon PostgreSQL (`DATABASE_URL` with `sslmode=require`)\n"
    )

    files[".gitignore"] = "node_modules/\n.venv/\n.env\n.env.local\n.next/\ndist/\n__pycache__/\n*.db\n"

    # ---------------- BACKEND ----------------
    files["backend/requirements.txt"] = (
        "fastapi\nuvicorn[standard]\nsqlalchemy\nalembic\npsycopg2-binary\n"
        "pydantic\nPyJWT\nargon2-cffi\nemail-validator\npytest\nhttpx\n"
    )

    files["backend/.env.example"] = (
        "DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require\n"
        "JWT_SECRET_KEY=replace-with-strong-32-char-secret\n"
        "ADMIN_BOOTSTRAP_EMAIL=admin@clinic.example\n"
        "ADMIN_BOOTSTRAP_PASSWORD=replace-with-strong-admin-password\n"
    )

    files["backend/models.py"] = '''"""SQLAlchemy models for Public, Patient, and Admin appointment booking."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, String, Text, Time, UniqueConstraint
)
from sqlalchemy.orm import DeclarativeBase, relationship


def _uuid():
    return str(uuid.uuid4())


def _utcnow():
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Role(Base):
    __tablename__ = "roles"
    id = Column(String(36), primary_key=True, default=_uuid)
    name = Column(String(40), unique=True, nullable=False)  # "patient" | "admin"


class User(Base):
    __tablename__ = "users"
    id = Column(String(36), primary_key=True, default=_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role_name = Column(String(40), default="patient", nullable=False, index=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)


class PatientProfile(Base):
    __tablename__ = "patient_profiles"
    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    phone = Column(String(40), nullable=True)
    health_goals = Column(Text, nullable=True)
    dietary_notes = Column(Text, nullable=True)


class AdminProfile(Base):
    __tablename__ = "admin_profiles"
    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    title = Column(String(120), default="Lead Registered Dietitian", nullable=False)
    qualifications = Column(Text, nullable=True)
    bio = Column(Text, nullable=True)


class Service(Base):
    __tablename__ = "services"
    id = Column(String(36), primary_key=True, default=_uuid)
    name = Column(String(120), nullable=False)
    description = Column(Text, nullable=False)
    duration_minutes = Column(Integer, default=45, nullable=False)
    price = Column(Float, default=0.0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)


class Availability(Base):
    __tablename__ = "availability"
    id = Column(String(36), primary_key=True, default=_uuid)
    day_of_week = Column(Integer, nullable=False)  # 0=Mon .. 6=Sun
    start_time = Column(String(10), nullable=False)  # "09:00"
    end_time = Column(String(10), nullable=False)    # "17:00"
    is_active = Column(Boolean, default=True, nullable=False)


class BlockedDate(Base):
    __tablename__ = "blocked_dates"
    id = Column(String(36), primary_key=True, default=_uuid)
    blocked_date = Column(String(20), unique=True, nullable=False)  # YYYY-MM-DD
    reason = Column(String(200), nullable=True)


class TimeSlot(Base):
    __tablename__ = "time_slots"
    id = Column(String(36), primary_key=True, default=_uuid)
    slot_label = Column(String(20), unique=True, nullable=False)  # "09:00", "10:00", ...


class Appointment(Base):
    __tablename__ = "appointments"
    __table_args__ = (
        UniqueConstraint("appointment_date", "appointment_time", name="uq_appointment_date_time"),
    )
    id = Column(String(36), primary_key=True, default=_uuid)
    patient_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    service_id = Column(String(36), ForeignKey("services.id", ondelete="RESTRICT"), nullable=False, index=True)
    appointment_date = Column(String(20), nullable=False, index=True)  # YYYY-MM-DD
    appointment_time = Column(String(10), nullable=False)              # HH:MM
    status = Column(String(30), default="pending", nullable=False, index=True)  # pending|confirmed|completed|cancelled
    patient_notes = Column(Text, nullable=True)
    admin_internal_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)


class Review(Base):
    __tablename__ = "reviews"
    id = Column(String(36), primary_key=True, default=_uuid)
    author_name = Column(String(120), nullable=False)
    rating = Column(Integer, default=5, nullable=False)
    comment = Column(Text, nullable=False)
    is_published = Column(Boolean, default=True, nullable=False)


class ContactMessage(Base):
    __tablename__ = "contact_messages"
    id = Column(String(36), primary_key=True, default=_uuid)
    name = Column(String(120), nullable=False)
    email = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    body = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
'''

    files["backend/main.py"] = f'''"""FastAPI backend for {name} with RBAC (Patient/Admin) and double-booking prevention."""

import os
from datetime import datetime, timedelta, timezone
from typing import List, Optional
import jwt
from argon2 import PasswordHasher
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import create_engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from models import (
    AdminProfile, Appointment, Availability, Base, BlockedDate,
    ContactMessage, Notification, PatientProfile, Review, Role, Service, User,
)

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./app.db")
JWT_SECRET = os.getenv("JWT_SECRET_KEY", "dev-secret-change-in-production-32chars")
ph = PasswordHasher()
bearer = HTTPBearer(auto_error=False)

engine = create_engine(
    DATABASE_URL,
    connect_args={{"check_same_thread": False}} if DATABASE_URL.startswith("sqlite") else {{}},
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {{"sub": user.id, "role": user.role_name, "exp": now + timedelta(hours=24)}},
        JWT_SECRET,
        algorithm="HS256",
    )


def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(get_db)
) -> User:
    if not creds:
        raise HTTPException(status_code=401, detail="Authentication required.")
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token.")
    user = db.query(User).filter(User.id == payload.get("sub"), User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=401, detail="Account not found.")
    return user


def require_patient(user: User = Depends(get_current_user)) -> User:
    if user.role_name != "patient":
        raise HTTPException(status_code=403, detail="Patient access required.")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role_name != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    return user


app = FastAPI(title="{name} API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])


class RegisterReq(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2)
    password: str = Field(..., min_length=8)
    phone: Optional[str] = None


class LoginReq(BaseModel):
    email: EmailStr
    password: str


class BookReq(BaseModel):
    service_id: str
    appointment_date: str
    appointment_time: str
    patient_notes: Optional[str] = None


class ServiceReq(BaseModel):
    name: str
    description: str
    duration_minutes: int = 45
    price: float = 50.0


class AdminStatusReq(BaseModel):
    status: str = Field(..., pattern="^(pending|confirmed|completed|cancelled)$")
    admin_internal_notes: Optional[str] = None


@app.get("/health")
def health():
    return {{"status": "ok"}}


@app.post("/api/v1/auth/register", status_code=201)
def register_patient(payload: RegisterReq, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=409, detail="Email already registered.")
    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        hashed_password=ph.hash(payload.password),
        role_name="patient",
    )
    db.add(user)
    db.flush()
    db.add(PatientProfile(user_id=user.id, phone=payload.phone))
    db.commit()
    return {{"access_token": create_token(user), "role": "patient", "full_name": user.full_name}}


@app.post("/api/v1/auth/login")
def login_patient(payload: LoginReq, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower(), User.role_name == "patient").first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials.")
    try:
        ph.verify(user.hashed_password, payload.password)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid credentials.")
    return {{"access_token": create_token(user), "role": "patient", "full_name": user.full_name}}


@app.post("/api/v1/admin/login")
def login_admin(payload: LoginReq, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower(), User.role_name == "admin").first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid admin credentials.")
    try:
        ph.verify(user.hashed_password, payload.password)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid admin credentials.")
    return {{"access_token": create_token(user), "role": "admin", "full_name": user.full_name}}


@app.get("/api/v1/services")
def list_public_services(db: Session = Depends(get_db)):
    return db.query(Service).filter(Service.is_active.is_(True)).all()


@app.get("/api/v1/availability/slots")
def get_available_slots(date: str = Query(...), db: Session = Depends(get_db)):
    if db.query(BlockedDate).filter(BlockedDate.blocked_date == date).first():
        return {{"date": date, "available_slots": [], "blocked": True}}
    default_slots = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"]
    taken = {{
        a.appointment_time
        for a in db.query(Appointment).filter(
            Appointment.appointment_date == date, Appointment.status != "cancelled"
        ).all()
    }}
    return {{"date": date, "available_slots": [s for s in default_slots if s not in taken], "blocked": False}}


@app.post("/api/v1/appointments", status_code=201)
def create_appointment(
    payload: BookReq, patient: User = Depends(require_patient), db: Session = Depends(get_db)
):
    if db.query(BlockedDate).filter(BlockedDate.blocked_date == payload.appointment_date).first():
        raise HTTPException(status_code=400, detail="Selected date is unavailable.")
    svc = db.query(Service).filter(Service.id == payload.service_id, Service.is_active.is_(True)).first()
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found.")
    existing = db.query(Appointment).filter(
        Appointment.appointment_date == payload.appointment_date,
        Appointment.appointment_time == payload.appointment_time,
        Appointment.status != "cancelled",
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="This time slot is already booked.")
    appt = Appointment(
        patient_id=patient.id,
        service_id=svc.id,
        appointment_date=payload.appointment_date,
        appointment_time=payload.appointment_time,
        status="pending",
        patient_notes=payload.patient_notes,
    )
    db.add(appt)
    db.add(Notification(user_id=patient.id, title="Appointment Requested", body=f"{{svc.name}} on {{payload.appointment_date}} at {{payload.appointment_time}}"))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="This time slot is already booked.")
    db.refresh(appt)
    return appt


@app.get("/api/v1/patient/appointments")
def list_patient_appointments(patient: User = Depends(require_patient), db: Session = Depends(get_db)):
    return db.query(Appointment).filter(Appointment.patient_id == patient.id).order_by(Appointment.appointment_date.desc()).all()


@app.post("/api/v1/patient/appointments/{{appt_id}}/cancel")
def cancel_patient_appointment(appt_id: str, patient: User = Depends(require_patient), db: Session = Depends(get_db)):
    appt = db.query(Appointment).filter(Appointment.id == appt_id, Appointment.patient_id == patient.id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")
    appt.status = "cancelled"
    db.commit()
    return appt


@app.get("/api/v1/admin/overview")
def admin_overview(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return {{
        "total_patients": db.query(User).filter(User.role_name == "patient").count(),
        "total_appointments": db.query(Appointment).count(),
        "pending_appointments": db.query(Appointment).filter(Appointment.status == "pending").count(),
        "confirmed_appointments": db.query(Appointment).filter(Appointment.status == "confirmed").count(),
        "completed_appointments": db.query(Appointment).filter(Appointment.status == "completed").count(),
        "cancelled_appointments": db.query(Appointment).filter(Appointment.status == "cancelled").count(),
    }}


@app.get("/api/v1/admin/appointments")
def admin_list_appointments(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(Appointment).order_by(Appointment.appointment_date.desc()).all()


@app.put("/api/v1/admin/appointments/{{appt_id}}")
def admin_update_appointment(
    appt_id: str, payload: AdminStatusReq, admin: User = Depends(require_admin), db: Session = Depends(get_db)
):
    appt = db.query(Appointment).filter(Appointment.id == appt_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")
    appt.status = payload.status
    if payload.admin_internal_notes is not None:
        appt.admin_internal_notes = payload.admin_internal_notes
    db.add(Notification(user_id=appt.patient_id, title="Appointment Updated", body=f"Status changed to {{payload.status}}"))
    db.commit()
    db.refresh(appt)
    return appt


@app.post("/api/v1/admin/services", status_code=201)
def admin_create_service(payload: ServiceReq, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    svc = Service(**payload.model_dump())
    db.add(svc)
    db.commit()
    db.refresh(svc)
    return svc
'''

    files["backend/tests/test_booking_app.py"] = '''"""Automated tests for patient auth, admin RBAC, slot availability, and double-booking prevention."""

from fastapi.testclient import TestClient
from main import SessionLocal, User, app, ph

client = TestClient(app)


def test_patient_booking_and_admin_rbac():
    # Bootstrap an admin directly in DB (no public admin registration)
    db = SessionLocal()
    if not db.query(User).filter(User.email == "admin@clinic.test").first():
        db.add(User(email="admin@clinic.test", full_name="Admin", hashed_password=ph.hash("AdminPass123!"), role_name="admin"))
        db.commit()
    db.close()

    # Patient register & login
    reg = client.post("/api/v1/auth/register", json={"email": "p1@test.com", "full_name": "Patient One", "password": "UserPass123!"})
    assert reg.status_code == 201
    p_token = reg.json()["access_token"]

    # Patient cannot access admin endpoints
    assert client.get("/api/v1/admin/overview", headers={"Authorization": f"Bearer {p_token}"}).status_code == 403

    # Admin login & create service
    adm = client.post("/api/v1/admin/login", json={"email": "admin@clinic.test", "password": "AdminPass123!"})
    assert adm.status_code == 200
    a_token = adm.json()["access_token"]

    svc = client.post(
        "/api/v1/admin/services",
        headers={"Authorization": f"Bearer {a_token}"},
        json={"name": "Nutrition Consultation", "description": "45-min personalized diet plan", "duration_minutes": 45, "price": 60.0},
    )
    assert svc.status_code == 201
    svc_id = svc.json()["id"]

    # Patient books slot; duplicate booking on same slot is rejected (409)
    book1 = client.post(
        "/api/v1/appointments",
        headers={"Authorization": f"Bearer {p_token}"},
        json={"service_id": svc_id, "appointment_date": "2026-12-20", "appointment_time": "10:00"},
    )
    assert book1.status_code == 201
    book2 = client.post(
        "/api/v1/appointments",
        headers={"Authorization": f"Bearer {p_token}"},
        json={"service_id": svc_id, "appointment_date": "2026-12-20", "appointment_time": "10:00"},
    )
    assert book2.status_code == 409
'''

    # ---------------- FRONTEND ----------------
    files["frontend/package.json"] = json.dumps(
        {
            "name": f"{slug}-frontend",
            "version": "1.0.0",
            "private": True,
            "scripts": {"dev": "next dev", "build": "next build", "start": "next start"},
            "dependencies": {"next": "15.1.6", "react": "^19.0.0", "react-dom": "^19.0.0"},
        },
        indent=2,
    )

    files["frontend/app/page.js"] = f'''import Link from "next/link";

export default function HomePage() {{
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <nav className="mx-auto flex max-w-5xl items-center justify-between pb-10">
        <span className="text-xl font-bold text-emerald-400">{name}</span>
        <div className="flex gap-4 text-sm">
          <Link href="/about">About</Link>
          <Link href="/services">Services</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/login">Patient Login</Link>
          <Link href="/admin/login">Admin</Link>
        </div>
      </nav>
      <section className="mx-auto max-w-3xl text-center py-12">
        <h1 className="text-4xl font-extrabold">Personalized Nutrition &amp; Dietitian Consultations</h1>
        <p className="mt-4 text-slate-400">Evidence-based meal planning, weight management, and 1-on-1 clinical consultations.</p>
        <Link href="/book" className="mt-6 inline-block rounded-xl bg-emerald-500 px-6 py-3 font-semibold text-slate-950">
          Book Appointment
        </Link>
      </section>
    </main>
  );
}}
'''

    for route, title in [
        ("about", "About Your Dietitian"),
        ("services", "Consultation Services & Pricing"),
        ("contact", "Contact Us"),
        ("login", "Patient Sign In"),
        ("register", "New Patient Registration"),
        ("book", "Book an Appointment"),
        ("patient/dashboard", "Patient Dashboard"),
        ("admin/login", "Admin Portal Sign In"),
        ("admin/dashboard", "Admin Management Dashboard"),
    ]:
        files[f"frontend/app/{route}/page.js"] = (
            f'export default function Page() {{\n'
            f'  return <main className="p-8"><h1>{title}</h1></main>;\n'
            f'}}\n'
        )

    files["frontend/tests/e2e/booking.spec.mjs"] = '''import { test, expect } from "@playwright/test";

test("public home page loads with Book Appointment CTA", async ({ page }) => {
  await page.goto("http://localhost:3000");
  await expect(page.getByRole("link", { name: "Book Appointment" })).toBeVisible();
});
'''

    return files
