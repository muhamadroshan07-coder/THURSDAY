# THURSDAY Supabase and Python API

## Dedicated project
Use only the Supabase project created under the **thursday server** organisation.
Never use the FORECASTRA project.

## Database migration
The initial schema is in:
\`supabase/migrations/20261129140000_thursday_initial_schema.sql\`

It creates:
- \`thursday_workspace\` for the existing app's task, note, message and memory records.
- \`calendar_events\` for the native THURSDAY calendar.
- \`calendar_reminders\` as the queue for a future reminder-delivery worker.
- \`thursday_profiles\` for preferences.

Every table has RLS and owner-only policies. The current frontend uses Supabase anonymous Auth; enable anonymous sign-ins in Supabase Authentication settings. Anonymous sessions are private to that browser profile and are not a recoverable account, so clearing browser storage can lose access to that identity.

Apply the migration only to the dedicated THURSDAY project, then verify the four tables and their RLS policies. Do not run it against FORECASTRA.

## Python backend configuration
Copy \`backend/.env.example\` to \`backend/.env\`, then fill:
- \`SUPABASE_URL\`: THURSDAY Project URL.
- \`SUPABASE_PUBLISHABLE_KEY\`: THURSDAY publishable key (\`sb_publishable_...\`).

The Python calendar API forwards the user's short-lived Supabase access token to PostgREST. It does not use a service-role or secret key. Postgres RLS remains the access-control boundary.

AI provider keys such as \`GROQ_API_KEY\` are entered in \`backend/.env\` for local use or in the private environment-variable settings of whichever Python host is chosen. They never belong in GitHub Pages files.

## Run locally on the Mac
From the THURSDAY repository root:
1. \`./setup.sh\`
2. Add the project URL and publishable key to \`backend/.env\`.
3. \`./run.sh\`
4. Open \`http://127.0.0.1:8000\`.

This runs while the Mac and terminal process are on. GitHub Pages alone cannot run Python.

## GitHub Pages and hosted Python API
The Pages workflow reads these repository Actions secrets:
- \`SUPABASE_URL\`
- \`SUPABASE_PUBLISHABLE_KEY\`
- \`THURSDAY_API_BASE_URL\` (the HTTPS base URL of a separately hosted FastAPI service)

The publishable key is designed for browser use and is protected by RLS; do not add a Supabase secret/service-role key to GitHub Pages. \`THURSDAY_API_BASE_URL\` stays empty until a Python host is selected and deployed. The API host must set the same Supabase URL and publishable key privately, and allow the GitHub Pages origin in \`THURSDAY_ALLOWED_ORIGINS\`.

## What is not active yet
- The schema migration has to be applied to the THURSDAY project.
- Python backend needs the THURSDAY Supabase settings.
- A permanently online GitHub Pages API needs a separately hosted Python service. Local FastAPI is not publicly reachable.
- \`calendar_reminders\` is storage only; reminder delivery needs a scheduler/worker.
