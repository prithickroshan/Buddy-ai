"""Location-aware discovery and intelligent recommendation service."""

import math
import os
import re
from typing import Any, Dict, List, Optional, Tuple
import httpx

CATEGORY_TAGS = {
    "hotels": ('"tourism"~"hotel|hostel|guest_house|motel"', "hotel"),
    "restaurants": ('"amenity"~"restaurant|cafe|fast_food"', "restaurant"),
    "attractions": ('"tourism"~"attraction|museum|viewpoint|theme_park"', "tourist attraction"),
    "shopping": ('"shop"~"mall|supermarket|department_store"', "shopping mall"),
    "hospitals": ('"amenity"~"hospital|clinic|pharmacy"', "hospital pharmacy"),
    "ev_charging": ('"amenity"~"fuel|charging_station"', "petrol station EV charging"),
    "gyms": ('"leisure"~"fitness_centre|sports_centre"', "gym fitness centre"),
    "entertainment": ('"amenity"~"cinema|theatre|arts_centre"', "entertainment"),
    "transport": ('"amenity"~"bus_station|taxi|ferry_terminal"', "transit station"),
}


def detect_location_intent(message: str) -> Dict[str, Any]:
    """Detect nearby/city place discovery & follow-up comparison intents."""
    text = (message or "").strip()
    lowered = text.lower()

    if any(k in lowered for k in ("which is cheapest", "cheapest", "lowest price", "which is closest", "closest", "nearest", "better-rated", "higher rated", "which one is better")):
        return {"is_location": True, "is_followup": True, "query": text}

    category = None
    for cat, keywords in [
        ("hotels", ("hotel", "hotels", "stay", "accommodation", "resort", "lodge")),
        ("restaurants", ("restaurant", "restaurants", "cafe", "cafes", "food", "eat", "dinner", "lunch")),
        ("attractions", ("tourist", "attraction", "attractions", "places to visit", "museum")),
        ("shopping", ("mall", "malls", "shopping", "store", "stores")),
        ("hospitals", ("hospital", "hospitals", "pharmacy", "pharmacies", "clinic")),
        ("ev_charging", ("petrol", "gas station", "ev charging", "charging station")),
        ("gyms", ("gym", "gyms", "fitness")),
        ("entertainment", ("cinema", "movie", "theater", "theatre", "entertainment")),
        ("transport", ("bus station", "taxi", "metro", "transport")),
    ]:
        if any(kw in lowered for kw in keywords):
            category = cat
            break

    if not category:
        return {"is_location": False}

    near_me = any(k in lowered for k in ("near me", "nearby", "around me", "close to me"))
    near_prev = any(k in lowered for k in ("near that", "near the hotel", "near it", "around there"))

    city_match = re.search(
        r"\b(?:in|around|at|near)\s+([A-Z][a-zA-Z\s]{1,30})(?:\s+(?:under|below|for|with|on)|[.,!?]|$)",
        text,
    )
    city = city_match.group(1).strip() if city_match and not near_me and not near_prev else None

    budget_match = re.search(r"(?:under|below|max|budget)\s*[₹$€]?\s*(\d[\d,]*)", lowered)
    budget = int(budget_match.group(1).replace(",", "")) if budget_match else None

    preference = "best_rated"
    if "cheap" in lowered or "budget" in lowered or budget:
        preference = "budget"
    elif "closest" in lowered or "nearest" in lowered or near_me:
        preference = "closest"
    elif "luxury" in lowered:
        preference = "luxury"
    elif "family" in lowered:
        preference = "family_friendly"

    return {
        "is_location": True,
        "is_followup": False,
        "category": category,
        "near_me": near_me,
        "near_prev": near_prev,
        "city": city,
        "budget": budget,
        "preference": preference,
        "query": text,
    }


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


async def geocode_city(city: str) -> Optional[Tuple[float, float, str]]:
    """Resolve city/area name to coordinates via OpenStreetMap Nominatim."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params={"q": city, "format": "json", "limit": 1},
                headers={"User-Agent": "BuddyAI-Location/1.0"},
            )
        if resp.status_code != 200:
            return None
        data = resp.json()
        if not data:
            return None
        return float(data[0]["lat"]), float(data[0]["lon"]), data[0].get("display_name", city)
    except Exception:
        return None


async def search_places_google(
    query: str, lat: float, lng: float, radius_m: int, api_key: str
) -> List[Dict[str, Any]]:
    """Search places via Google Maps Places API (New)."""
    headers = {
        "X-Goog-Api-Key": api_key,
        "X-Goog-FieldMask": (
            "places.id,places.displayName,places.formattedAddress,places.location,"
            "places.rating,places.userRatingCount,places.priceLevel,"
            "places.regularOpeningHours,places.websiteUri,places.internationalPhoneNumber,places.googleMapsUri"
        ),
        "Content-Type": "application/json",
    }
    body = {
        "textQuery": query,
        "locationBias": {"circle": {"center": {"latitude": lat, "longitude": lng}, "radius": float(radius_m)}},
        "maxResultCount": 8,
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post("https://places.googleapis.com/v1/places:searchText", headers=headers, json=body)
    if resp.status_code != 200:
        return []
    out = []
    for p in resp.json().get("places", []):
        loc = p.get("location", {})
        plat, plng = loc.get("latitude"), loc.get("longitude")
        dist = _haversine_km(lat, lng, plat, plng) if plat is not None and plng is not None else None
        out.append(
            {
                "id": p.get("id"),
                "name": p.get("displayName", {}).get("text", "Unknown"),
                "address": p.get("formattedAddress", ""),
                "lat": plat,
                "lng": plng,
                "distance_km": dist,
                "rating": p.get("rating"),
                "review_count": p.get("userRatingCount"),
                "price_level": p.get("priceLevel"),
                "opening_hours": (p.get("regularOpeningHours") or {}).get("weekdayDescriptions", [None])[0],
                "phone": p.get("internationalPhoneNumber"),
                "website": p.get("websiteUri"),
                "maps_url": p.get("googleMapsUri") or f"https://www.google.com/maps/search/?api=1&query={plat},{plng}",
                "source": "Google Places",
            }
        )
    return out


async def search_places_osm(
    category: str, lat: float, lng: float, radius_m: int
) -> List[Dict[str, Any]]:
    """Search nearby places using OpenStreetMap Overpass API (never fabricates ratings or prices)."""
    osm_filter, _ = CATEGORY_TAGS.get(category, ('"amenity"~"restaurant|cafe"', "place"))
    query = f"[out:json][timeout:15];(node[{osm_filter}](around:{radius_m},{lat},{lng}););out body 12;"
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                "https://overpass-api.de/api/interpreter",
                data={"data": query},
                headers={"User-Agent": "BuddyAI-Location/1.0"},
            )
        if resp.status_code != 200:
            return []
        elements = resp.json().get("elements", [])
    except Exception:
        return []

    results = []
    for el in elements:
        tags = el.get("tags", {})
        name = tags.get("name")
        if not name:
            continue
        plat, plng = el.get("lat"), el.get("lon")
        dist = _haversine_km(lat, lng, plat, plng) if plat is not None and plng is not None else None
        addr_parts = [tags.get("addr:street"), tags.get("addr:city")]
        results.append(
            {
                "id": str(el.get("id")),
                "name": name,
                "address": ", ".join(p for p in addr_parts if p) or "Address listed on map",
                "lat": plat,
                "lng": plng,
                "distance_km": dist,
                "rating": None,
                "review_count": None,
                "price_level": None,
                "opening_hours": tags.get("opening_hours"),
                "phone": tags.get("phone"),
                "website": tags.get("website"),
                "maps_url": f"https://www.google.com/maps/search/?api=1&query={plat},{plng}",
                "source": "OpenStreetMap",
            }
        )
    return results


def rank_places(
    places: List[Dict[str, Any]], preference: str, unit: str = "km"
) -> List[Dict[str, Any]]:
    """Rank discovered places and attach transparent recommendation reasons."""
    if preference == "closest":
        sorted_places = sorted(places, key=lambda x: x.get("distance_km") if x.get("distance_km") is not None else 9999)
    else:
        sorted_places = sorted(
            places,
            key=lambda x: (
                -(x.get("rating") or 0),
                x.get("distance_km") if x.get("distance_km") is not None else 9999,
            ),
        )

    for idx, p in enumerate(sorted_places):
        d = p.get("distance_km")
        if d is not None:
            p["distance_display"] = f"{round(d * 0.621371, 2)} mi" if unit == "miles" else f"{d} km"
        else:
            p["distance_display"] = None

        reasons = []
        if idx == 0:
            reasons.append("Top match")
        if p.get("rating"):
            reasons.append(f"Rated {p['rating']}/5")
        if p.get("distance_display"):
            reasons.append(f"{p['distance_display']} away")
        p["recommendation_reason"] = " • ".join(reasons) or f"Discovered via {p.get('source')}"

    return sorted_places
