"""Authenticated calendar API for THURSDAY.

The user's Supabase access token is forwarded to PostgREST. No service-role
or secret API key is used here, so database RLS remains the authorization layer.
"""
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.config import SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL

router = APIRouter(prefix="/api/calendar", tags=["calendar"])


class CalendarEventInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID | None = None
    title: str = Field(min_length=1, max_length=120)
    start_at: datetime
    end_at: datetime
    all_day: bool = False
    category: Literal["personal", "study", "work", "project", "block"] = "personal"
    reminder_minutes: int = Field(default=0, ge=0, le=10080)
    notes: str = Field(default="", max_length=1200)

    @model_validator(mode="after")
    def validate_interval(self):
        if self.start_at.tzinfo is None or self.end_at.tzinfo is None:
            raise ValueError("Event dates must include a timezone.")
        if self.end_at <= self.start_at:
            raise ValueError("Event end must be after its start.")
        return self


def _auth_headers(authorization: str | None) -> dict[str, str]:
    if not SUPABASE_URL or not SUPABASE_PUBLISHABLE_KEY:
        raise HTTPException(
            status_code=503,
            detail="THURSDAY Supabase settings are not configured on the Python backend.",
        )
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="A THURSDAY Supabase session is required.")
    return {
        "apikey": SUPABASE_PUBLISHABLE_KEY,
        "Authorization": authorization,
        "Accept": "application/json",
        "Content-Type": "application/json",
    }


async def _database_request(
    method: str,
    *,
    authorization: str | None,
    params: dict | None = None,
    payload: dict | None = None,
) -> list[dict]:
    headers = _auth_headers(authorization)
    url = SUPABASE_URL.rstrip("/") + "/rest/v1/calendar_events"
    if method in {"POST", "PATCH", "DELETE"}:
        headers["Prefer"] = "return=representation"
    if method == "POST":
        headers["Prefer"] = "resolution=merge-duplicates,return=representation"
        params = dict(params or {})
        params["on_conflict"] = "id"

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.request(
                method, url, headers=headers, params=params, json=payload
            )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Could not reach the THURSDAY database.") from exc

    if response.status_code in (401, 403):
        raise HTTPException(
            status_code=response.status_code,
            detail="Supabase rejected this session or its database permissions.",
        )
    if response.status_code >= 400:
        raise HTTPException(
            status_code=502,
            detail="The THURSDAY database rejected the calendar request.",
        )
    if not response.content:
        return []
    try:
        result = response.json()
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="The database returned an invalid response.") from exc
    return result if isinstance(result, list) else []


@router.get("/health")
async def calendar_health():
    return {
        "configured": bool(SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY),
        "authentication": "Supabase session required",
        "authorization": "Postgres RLS",
    }


@router.get("/events")
async def list_events(authorization: str | None = Header(default=None)):
    rows = await _database_request(
        "GET",
        authorization=authorization,
        params={"select": "*", "order": "start_at.asc"},
    )
    return {"events": rows}


@router.post("/events")
async def upsert_event(
    event: CalendarEventInput,
    authorization: str | None = Header(default=None),
):
    rows = await _database_request(
        "POST",
        authorization=authorization,
        payload={key: value for key, value in event.model_dump(mode="json").items() if value is not None},
    )
    if not rows:
        raise HTTPException(status_code=502, detail="The calendar event was not returned after saving.")
    return {"event": rows[0]}


@router.patch("/events/{event_id}")
async def update_event(
    event_id: UUID,
    event: CalendarEventInput,
    authorization: str | None = Header(default=None),
):
    rows = await _database_request(
        "PATCH",
        authorization=authorization,
        params={"id": "eq." + str(event_id)},
        payload={**event.model_dump(mode="json"), "updated_at": datetime.now(timezone.utc).isoformat()},
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Calendar event not found.")
    return {"event": rows[0]}


@router.delete("/events/{event_id}")
async def delete_event(
    event_id: UUID,
    authorization: str | None = Header(default=None),
):
    rows = await _database_request(
        "DELETE",
        authorization=authorization,
        params={"id": "eq." + str(event_id), "select": "id"},
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Calendar event not found.")
    return {"deleted": True}
