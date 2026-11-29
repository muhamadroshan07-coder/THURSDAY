# THURSDAY — AI Assistant

THURSDAY is a local-first macOS assistant with a browser interface and a Python FastAPI runtime.

## Public website — GitHub Pages

https://muhamadroshan07-coder.github.io/THURSDAY/

GitHub Pages publishes the static interface from this repository. It does not run a persistent Python server or store private AI provider credentials. In website-only mode, the interface, browser speech, local notes and reminders remain available. Online AI chat and Google account integration require the local Python API on your Mac.

## Run the Python assistant locally

1. Open Terminal and enter the THURSDAY project folder.
2. Run `./setup.sh`.
3. Add provider keys to `backend/.env`.
4. Run `./run.sh`.
5. Open http://127.0.0.1:8000.

The local Python API supports Groq, OpenRouter, NVIDIA and Ollama. Keep provider keys in `backend/.env`; never commit them or put them in browser JavaScript.

## GitHub Actions and Supabase

The Pages workflow can inject only the Supabase project URL and public publishable key from GitHub Actions secrets. Never use a Supabase service-role key in browser code.

The optional manually triggered Supabase workflow expects:
- `SUPABASE_ACCESS_TOKEN`
- `SUPABASE_PROJECT_REF`
- `SUPABASE_DB_PASSWORD`
- `OPENAI_API_KEY` (optional realtime voice Edge Function)
- `THURSDAY_VOICE_ACCESS_CODE`

Only use credentials from a dedicated THURSDAY Supabase project, not FORECASTRA.

## Python analysis

The local Python API can run analysis using your Mac's available CPU and memory. GitHub Pages does not execute Python server code. A browser-based Python laboratory can be added separately and will use each visitor's device resources.

## Security

Keep credentials private, rotate any key that may have been exposed, and avoid sending sensitive information to external AI providers.
