# THURSDAY — AI Assistant Starter

A local-first macOS starter (Monterey 12.7.6+, Intel and Apple Silicon) with a cinematic dark chat UI and Python backend.

## Implemented
- Chat UI with glowing orb, provider selector, connection status.
- Groq, OpenRouter, NVIDIA endpoints using OpenAI-compatible HTTP API.
- Optional Ollama integration (local endpoint).
- API keys read from `backend/.env`; never committed.
- Local server binds to `127.0.0.1` by default.
- Clear backend errors and configurable model names.

## Planned (not implemented)
Voice recognition/response, wake phrase, double-clap, Supabase memory, Gmail/Calendar, reminders and recurring tasks, web research/background agents, Mac controls, gestures, and Reverse Engineering & Engineering Intelligence Laboratory.

THURSDAY does not read stored conversations aloud. This starter has no voice feature. Consequential integrations (email, calendar, files, desktop control) are not implemented.

## Requirements
macOS Monterey 12.7.6 or newer, Python 3.10+, internet for cloud providers. Ollama is optional and your existing installation/models are left untouched.

## Install
1. Open Terminal and `cd` into this project folder.
2. Run `./setup.sh`
3. Edit `backend/.env` and add the provider key(s) you intend to use.
4. Run `./run.sh`
5. Open http://127.0.0.1:8000

The scripts create a project-local `.venv`, install requirements and launch the server. No models or keys are bundled.

## Configuration
Copy `backend/.env.example` to `backend/.env` (setup does this if absent).
- `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `NVIDIA_API_KEY`
- `*_MODEL` to override defaults
- `OLLAMA_BASE_URL` and `OLLAMA_MODEL`
- `HOST` and `PORT`

Select provider in the UI. Ollama defaults to `http://127.0.0.1:11434`.

## Security notes
This is a local starter, not a hardened deployment. Do not expose the server publicly. Keep `.env` private. The API routes accept only local use; server binds loopback by default. No persistent chat history is saved. Avoid sharing sensitive prompts with cloud providers.
