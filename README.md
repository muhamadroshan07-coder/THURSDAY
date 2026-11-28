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

## Implemented
- Chat UI with glowing orb, provider selector, connection status.
- Groq, OpenRouter, NVIDIA endpoints using OpenAI-compatible HTTP API.
- Optional Ollama integration for local Mac use only.
- API keys read from server environment variables or `backend/.env`; never committed.
- FastAPI endpoints: `/api/status` and `/api/chat`.
- Browser CORS allowlist for the published site and local development.
- Basic per-IP request throttling and message-size validation.

## Planned (not implemented)
Voice recognition/response, wake phrase, double-clap, Supabase memory, Gmail/Calendar, reminders and recurring tasks, web research/background agents, Mac controls, gestures, and Reverse Engineering & Engineering Intelligence Laboratory.

THURSDAY does not read stored conversations aloud. This starter has no voice feature. Consequential integrations (email, calendar, files, desktop control) are not implemented.

## Run locally
1. Open Terminal and `cd` into this project folder.
2. Run `./setup.sh`.
3. Edit `backend/.env` and add the provider key(s) you intend to use.
4. Run `./run.sh`.
5. Open http://127.0.0.1:8000.

The scripts create a project-local `.venv`, install requirements and launch the server. No models or keys are bundled.

## Security notes
This is a starter/demo, not a hardened public service. Keep provider keys in the host's secret environment variables. The rate limiter is basic and resets when the free service restarts. Avoid sending sensitive prompts to cloud providers.
