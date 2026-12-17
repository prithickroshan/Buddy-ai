"""Authorized railway provider interface and HTTP adapter (never invents fake trains)."""

import os
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional
import httpx


class RailwayProviderError(Exception):
    """Error raised when a live railway provider fails or is unconfigured."""


class BaseRailwayProvider(ABC):
    """Abstract interface for authorized railway search & booking integrations."""

    provider_name: str

    @abstractmethod
    async def search_trains(
        self,
        origin: str,
        destination: str,
        travel_date: str,
        preferred_time: Optional[str] = None,
        travel_class: Optional[str] = None,
        quota: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Return live train schedules from the authorized provider."""

    @abstractmethod
    async def check_availability(
        self, train_number: str, origin: str, destination: str, travel_date: str, travel_class: str, quota: str
    ) -> Dict[str, Any]:
        """Return real seat availability."""

    @abstractmethod
    async def get_fare(
        self, train_number: str, origin: str, destination: str, travel_class: str, quota: str, passengers: int
    ) -> Dict[str, Any]:
        """Return actual fare breakdown."""

    @abstractmethod
    async def create_booking(self, booking_payload: Dict[str, Any]) -> Dict[str, Any]:
        """Submit authorized booking to the provider and return provider response."""

    @abstractmethod
    async def verify_booking(self, booking_reference: str) -> Dict[str, Any]:
        """Verify live booking status / PNR with the provider."""


class AuthorizedHttpRailwayProvider(BaseRailwayProvider):
    """HTTP adapter for an authorized railway API (configured via RAILWAY_API_BASE_URL & RAILWAY_API_KEY)."""

    provider_name = "Authorized Railway Partner API"

    def __init__(self, base_url: str, api_key: str) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key

    def _headers(self) -> Dict[str, str]:
        return {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}

    async def search_trains(
        self,
        origin: str,
        destination: str,
        travel_date: str,
        preferred_time: Optional[str] = None,
        travel_class: Optional[str] = None,
        quota: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                f"{self.base_url}/trains/search",
                headers=self._headers(),
                json={
                    "origin": origin,
                    "destination": destination,
                    "travel_date": travel_date,
                    "preferred_time": preferred_time,
                    "travel_class": travel_class,
                    "quota": quota,
                },
            )
        if resp.status_code != 200:
            raise RailwayProviderError(f"Railway search failed (HTTP {resp.status_code}).")
        return resp.json().get("trains", [])

    async def check_availability(
        self, train_number: str, origin: str, destination: str, travel_date: str, travel_class: str, quota: str
    ) -> Dict[str, Any]:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                f"{self.base_url}/trains/availability",
                headers=self._headers(),
                json={
                    "train_number": train_number,
                    "origin": origin,
                    "destination": destination,
                    "travel_date": travel_date,
                    "travel_class": travel_class,
                    "quota": quota,
                },
            )
        if resp.status_code != 200:
            raise RailwayProviderError(f"Availability check failed (HTTP {resp.status_code}).")
        return resp.json()

    async def get_fare(
        self, train_number: str, origin: str, destination: str, travel_class: str, quota: str, passengers: int
    ) -> Dict[str, Any]:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                f"{self.base_url}/trains/fare",
                headers=self._headers(),
                json={
                    "train_number": train_number,
                    "origin": origin,
                    "destination": destination,
                    "travel_class": travel_class,
                    "quota": quota,
                    "passengers": passengers,
                },
            )
        if resp.status_code != 200:
            raise RailwayProviderError(f"Fare lookup failed (HTTP {resp.status_code}).")
        return resp.json()

    async def create_booking(self, booking_payload: Dict[str, Any]) -> Dict[str, Any]:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                f"{self.base_url}/trains/book",
                headers=self._headers(),
                json=booking_payload,
            )
        if resp.status_code not in (200, 201):
            raise RailwayProviderError(f"Booking submission failed (HTTP {resp.status_code}).")
        return resp.json()

    async def verify_booking(self, booking_reference: str) -> Dict[str, Any]:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(
                f"{self.base_url}/trains/bookings/{booking_reference}",
                headers=self._headers(),
            )
        if resp.status_code != 200:
            raise RailwayProviderError(f"Booking verification failed (HTTP {resp.status_code}).")
        return resp.json()


def get_railway_provider() -> Optional[BaseRailwayProvider]:
    """Return an authorized railway provider if configured, otherwise None."""
    base_url = os.getenv("RAILWAY_API_BASE_URL", "").strip()
    api_key = os.getenv("RAILWAY_API_KEY", "").strip()
    if base_url and api_key:
        return AuthorizedHttpRailwayProvider(base_url=base_url, api_key=api_key)
    return None
