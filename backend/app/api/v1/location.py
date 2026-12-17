"""Location-aware discovery and recommendation endpoints."""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import os
from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User, UserSetting
from app.services.location_service import (
    CATEGORY_TAGS,
    detect_location_intent,
    geocode_city,
    rank_places,
    search_places_google,
    search_places_osm,
)

router = APIRouter(prefix="/location", tags=["Location Recommendations"])


class LocationRecommendRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    lat: Optional[float] = None
    lng: Optional[float] = None
    manual_location: Optional[str] = None
    previous_places: List[Dict[str, Any]] = []
    previous_center: Optional[Dict[str, float]] = None


@router.post("/recommend")
async def recommend_places(
    payload: LocationRecommendRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Discover and rank nearby or city-based places with transparent attribution."""
    intent = detect_location_intent(payload.message)
    if not intent.get("is_location"):
        return {"handled": False}

    setting = db.query(UserSetting).filter(UserSetting.user_id == current_user.id).first()
    unit = setting.distance_unit if setting else "km"
    radius_m = ((setting.search_radius_km if setting else 5) or 5) * 1000

    # Follow-up comparison on previously returned places
    if intent.get("is_followup") and payload.previous_places:
        lowered = payload.message.lower()
        pref = "closest" if ("closest" in lowered or "nearest" in lowered) else "best_rated"
        ranked = rank_places(list(payload.previous_places), pref, unit)
        top = ranked[0]
        return {
            "handled": True,
            "followup": True,
            "places": ranked,
            "message": f"Based on the options shown, **{top['name']}** stands out ({top.get('recommendation_reason')}).",
        }

    lat, lng = payload.lat, payload.lng
    location_label = payload.manual_location or intent.get("city") or (setting.default_location if setting else None)

    if intent.get("near_prev") and payload.previous_center:
        lat = payload.previous_center.get("lat")
        lng = payload.previous_center.get("lng")
        location_label = "the selected place"
    elif intent.get("city"):
        geo = await geocode_city(intent["city"])
        if geo:
            lat, lng, location_label = geo
    elif (lat is None or lng is None) and location_label:
        geo = await geocode_city(location_label)
        if geo:
            lat, lng, location_label = geo

    if lat is None or lng is None:
        return {
            "handled": True,
            "needs_location": True,
            "ask_permission": bool(intent.get("near_me")),
            "category": intent.get("category"),
            "message": "Which city or area should I search in?",
            "places": [],
        }

    category = intent.get("category", "restaurants")
    _, query_label = CATEGORY_TAGS.get(category, ("", category))
    gmaps_key = os.getenv("GOOGLE_MAPS_API_KEY", "").strip()

    places: List[Dict[str, Any]] = []
    if gmaps_key:
        places = await search_places_google(f"{query_label} in {location_label or ''}", lat, lng, radius_m, gmaps_key)
    if not places:
        places = await search_places_osm(category, lat, lng, radius_m)

    ranked = rank_places(places, intent.get("preference", "best_rated"), unit)
    hotel_note = ""
    if category == "hotels":
        hotel_note = (
            " Note: These are discovered hotels (not live confirmed room inventory). "
            "Share your check-in/check-out dates, guests, and budget to narrow options."
        )

    return {
        "handled": True,
        "needs_location": False,
        "category": category,
        "center": {"lat": lat, "lng": lng, "label": location_label or "Your Location"},
        "places": ranked,
        "message": (
            f"Found {len(ranked)} {query_label} option(s) near **{location_label or 'your location'}**.{hotel_note}"
            if ranked
            else f"No {query_label} results were returned near {location_label or 'that location'}."
        ),
    }
