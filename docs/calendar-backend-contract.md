# THURSDAY Calendar backend contract

## Current stage
The website calendar uses browser localStorage. It is not synced across devices, and saved reminder preferences do not yet trigger operating-system notifications.

## Target architecture
GitHub Pages calendar UI → THURSDAY Python FastAPI backend → dedicated THURSDAY Supabase project. Never use the FORECASTRA project. Never expose a Supabase service-role/secret key in browser code.

## Event table
Create `calendar_events` with:
- `id uuid primary key`
- `user_id uuid not null` referencing the chosen THURSDAY identity model
- `title text not null` (1–120 characters)
- `start_at timestamptz not null`
- `end_at timestamptz not null`
- `all_day boolean not null default false`
- `category text not null`
- `reminder_minutes integer not null default 0`
- `notes text`
- `created_at timestamptz`, `updated_at timestamptz`

Enable RLS and owner-scoped SELECT, INSERT, UPDATE and DELETE policies. UPDATE needs both USING and WITH CHECK. Derive user ownership from a verified session/JWT; never trust a client-supplied user_id.

## FastAPI routes
- GET /api/calendar/events?from=ISO&to=ISO
- POST /api/calendar/events
- PATCH /api/calendar/events/{event_id}
- DELETE /api/calendar/events/{event_id}
- GET /api/calendar/health

Validate date ranges, ownership, event length, and category on the server. Keep Supabase server credentials in backend environment variables.

## Local migration
The browser key is `thursday.calendar.events.v1`. Records contain id, title, startAt, endAt, allDay, category, reminderMinutes, notes, createdAt and updatedAt. Add an explicit import flow after authentication; do not silently overwrite cloud records.

## Reminder delivery
A saved reminder preference is not an active alert. Implement browser notifications while the page is open or a server-side scheduled delivery later; do not promise reminders while the site is closed until tested.
