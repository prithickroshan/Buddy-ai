"""Architecture classifier that derives roles, pages, DB entities, and APIs from project requirements."""

from typing import Any, Dict, List


def analyze_project_requirements(
    name: str,
    project_type: str,
    description: str = "",
    stack: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    """Analyze user project description and type into a structured full-stack blueprint."""
    lowered = f"{name} {project_type} {description}".lower()

    is_booking = (
        project_type in ("booking_appointment", "appointment_system")
        or any(
            kw in lowered
            for kw in (
                "appointment",
                "book",
                "booking",
                "dietitian",
                "consultation",
                "clinic",
                "doctor",
                "patient",
                "salon",
                "reservation",
            )
        )
    )

    if is_booking:
        domain = "dietitian" if "dietitian" in lowered or "nutrition" in lowered else "consultation"
        return {
            "archetype": "booking_appointment",
            "summary": (
                f"Dynamic multi-page {domain} appointment & consultation platform with "
                "separate Public, Patient, and Admin portals."
            ),
            "roles": ["public", "patient", "admin"],
            "pages": {
                "public": ["Home", "About", "Services", "Contact", "Login", "Register", "Book Appointment"],
                "patient": ["Patient Dashboard", "Upcoming & Past Appointments", "Profile & Notifications"],
                "admin": [
                    "Admin Login (/admin/login)",
                    "Admin Dashboard (/admin/dashboard)",
                    "Appointments Manager",
                    "Patients Manager",
                    "Services Manager",
                    "Availability & Blocked Dates",
                    "Reviews & Contact Messages",
                ],
            },
            "database_tables": [
                "users",
                "roles",
                "patient_profiles",
                "admin_profiles",
                "services",
                "appointments",
                "availability",
                "blocked_dates",
                "time_slots",
                "reviews",
                "contact_messages",
                "notifications",
            ],
            "api_modules": [
                "auth (patient register/login/forgot-password)",
                "admin auth (role-protected /admin/login)",
                "services CRUD",
                "availability & slot validation",
                "appointments (book, reschedule, cancel, overlap protection)",
                "admin management & analytics",
                "reviews, notifications & contact messages",
            ],
        }

    if project_type in ("website", "portfolio", "landing_page") and (stack or {}).get(
        "backendFramework"
    ) == "No separate backend":
        return {
            "archetype": "static_website",
            "summary": "Fast static multi-section website with responsive layout.",
            "roles": ["public"],
            "pages": {"public": ["Home", "About", "Contact"]},
            "database_tables": [],
            "api_modules": [],
        }

    return {
        "archetype": "fullstack_web",
        "summary": "Dynamic full-stack web application with authentication, database, and user dashboard.",
        "roles": ["public", "user", "admin"],
        "pages": {
            "public": ["Home", "Login", "Register"],
            "user": ["Dashboard", "Profile & Settings"],
            "admin": ["Admin Dashboard"],
        },
        "database_tables": ["users", "roles", "items"],
        "api_modules": ["auth", "users", "core_resources", "admin"],
    }
