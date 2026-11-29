# THURSDAY Calendar

Native THURSDAY calendar module, with no external calendar provider.

- Month and week views
- Previous / next / today navigation
- Create, edit and delete events
- All-day and multi-day date blocks
- Personal, study, work, project and time-block categories
- Reminder preference saved with each event
- Local persistence in this browser

Current phase: frontend + localStorage. It does not sync across devices yet. Reminder preferences are stored but notifications are not yet delivered.

Files:
- backend/static/calendar-view.html
- backend/static/calendar.css
- backend/static/calendar.js
- docs/calendar-backend-contract.md

Next phase: dedicated THURSDAY Supabase database + authenticated Python FastAPI API. Never point this module at FORECASTRA.
