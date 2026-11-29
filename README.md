# THURSDAY — AI Assistant Starter

A local-first macOS starter (Monterey 12.7.6+, Intel and Apple Silicon) with a cinematic dark chat UI and Python FastAPI backend.

## Deploy the online API

The GitHub Pages site is only the static frontend. The Python API runs separately as a Render Web Service.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/muhamadroshan07-coder/THURSDAY)

The repository includes a `render.yaml` Blueprint for a free Python web service in Singapore. During setup, connect GitHub and keep the service on the **Free** plan. Render will build the FastAPI app and deploy it from `main`.

Add your private provider API keys in Render's Blueprint environment-variable form or the service's Environment page:
- `GROQ_API_KEY`
- `OPENROUTER_API_KEY`
- `NVIDIA_API_KEY`

Never put these keys in GitHub files or frontend JavaScript. Model names are configurable with `GROQ_MODEL`, `OPENROUTER_MODEL`, and `NVIDIA_MODEL`.

The Pages frontend is configured to call `https://thursday-api-muhamadroshan07.onrender.com`. If Render assigns a different service URL, update the `defaultApiBase` value in `backend/static/script.js` and push the change to GitHub.

**Free-host note:** Render free web services sleep after 15 minutes without traffic and can take about a minute to wake up. This is suitable for testing, not reliable always-on production use. See [Render's free instance limits](https://render.com/docs/free).

## GitHub Actions configuration

The Pages workflow reads these repository Actions secrets and injects them into the generated browser config at deployment time:
- `SUPABASE_URL` — THURSDAY's dedicated Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY` — that project's public publishable key. Never use a service-role key here.

The workflow now reports whether each name is present in the Actions run summary without displaying either value. The site can still deploy when these are absent, but Supabase-backed memory and live-voice setup will remain unavailable.

The separate, manually triggered Supabase workflow expects:
- `SUPABASE_ACCESS_TOKEN`
- `SUPABASE_PROJECT_REF`
- `SUPABASE_DB_PASSWORD`
- `OPENAI_API_KEY` (used only by the realtime voice Edge Function)
- `THURSDAY_VOICE_ACCESS_CODE`

Do not run that backend workflow until the secrets point to a dedicated THURSDAY Supabase project. It applies the THURSDAY schema and deploys the voice function.

Groq, OpenRouter, and NVIDIA API keys belong in the Render service's environment because Render hosts the Python chat API. Adding them only as GitHub Actions secrets does not configure that running Render service. Never publish provider keys in the Pages config.

## Current capabilities
- GitHub Pages serves the static THURSDAY interface; the FastAPI chat API runs separately on Render.
- Text chat supports Groq, OpenRouter and NVIDIA through OpenAI-compatible APIs.
- Ollama is intended for local Mac use; a hosted browser page cannot reach a Mac's localhost Ollama service.
- The website includes browser speech output, an optional spoken page greeting, and a live-voice connection UI.
- Live voice depends on a separately deployed Supabase Edge Function, a dedicated THURSDAY Supabase project, and the required private GitHub Actions secrets. A successful Pages deployment alone does not deploy that function.
- Notes and reminders are stored in the browser; optional Supabase workspace sync is available when its project and schema are configured.
- The focus companion is opt-in. Camera preview stays local to the browser session and is not recorded or uploaded; it provides timed check-ins, not face, emotion, sleep or health analysis.
- Provider API keys stay on the backend and must never be placed in frontend JavaScript or committed to GitHub.

## Not yet implemented
Wake phrase, double-clap activation, Gmail, Google Calendar, background reminders, web research agents, Mac controls, gesture control, and the Reverse Engineering & Engineering Intelligence Laboratory.

## Run locally
1. Open Terminal and `cd` into this project folder.
2. Run `./setup.sh`.
3. Edit `backend/.env` and add the provider key(s) you intend to use.
4. Run `./run.sh`.
5. Open http://127.0.0.1:8000.

The scripts create a project-local `.venv`, install requirements and launch the server. No models or keys are bundled.

## Security notes
This is a starter/demo, not a hardened public service. Keep provider keys in the host's secret environment variables. The rate limiter is basic and resets when the free service restarts. Avoid sending sensitive prompts to cloud providers.
