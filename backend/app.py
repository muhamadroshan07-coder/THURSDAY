from collections import defaultdict, deque
from pathlib import Path
import os
import time

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend.providers import ProviderClient, ProviderError
from backend.config import PROVIDERS

app = FastAPI(title="THURSDAY", version="0.2.0")
static_dir = Path(__file__).resolve().parent / "static"
app.mount("/static", StaticFiles(directory=static_dir), name="static")

# Only the project website and local development origins need browser access.
allowed_origins = [
    "https://muhamadroshan07-coder.github.io",
    "http://127.0.0.1:8000",
    "http://localhost:8000",
]
allowed_origins.extend(
    origin.strip()
    for origin in os.getenv("THURSDAY_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(set(allowed_origins)),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)

client = ProviderClient()

# A small in-memory safety limit for the free demo deployment. This resets
# when the free host sleeps or restarts; it is not a substitute for user auth.
RATE_LIMIT = 12
RATE_WINDOW_SECONDS = 60
request_times = defaultdict(deque)


class ChatRequest(BaseModel):
    provider: str = Field(default="groq")
    messages: list[dict] = Field(min_length=1, max_length=60)
    model: str | None = None


def enforce_rate_limit(request: Request) -> None:
    ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    recent = request_times[ip]
    while recent and now - recent[0] >= RATE_WINDOW_SECONDS:
        recent.popleft()
    if len(recent) >= RATE_LIMIT:
        raise HTTPException(
            status_code=429,
            detail="Too many requests. Please wait one minute and try again.",
        )
    recent.append(now)


@app.get("/", response_class=HTMLResponse)
async def home():
    return (static_dir / "index.html").read_text(encoding="utf-8")


@app.get("/api/status")
async def status():
    hosted = bool(os.getenv("RENDER"))
    return {
        "status": "ready",
        "hosted": hosted,
        "providers": {
            name: {
                "configured": (
                    bool(cfg["key"])
                    if name != "ollama"
                    else not hosted
                ),
                "model": cfg["model"],
            }
            for name, cfg in PROVIDERS.items()
        },
    }


@app.post("/api/chat")
async def chat(request: ChatRequest, http_request: Request):
    enforce_rate_limit(http_request)

    if request.provider not in PROVIDERS:
        raise HTTPException(status_code=400, detail="Unsupported provider.")

    if request.provider == "ollama" and os.getenv("RENDER"):
        raise HTTPException(
            status_code=400,
            detail="Ollama runs on your Mac and is not reachable from the hosted server. Use Groq, OpenRouter, or NVIDIA online.",
        )

    for msg in request.messages:
        if (
            not isinstance(msg, dict)
            or msg.get("role") not in ("user", "assistant", "system")
            or not isinstance(msg.get("content"), str)
        ):
            raise HTTPException(status_code=400, detail="Invalid message format.")
        if len(msg["content"]) > 12000:
            raise HTTPException(
                status_code=413,
                detail="A message is too long. Please keep each message under 12,000 characters.",
            )

    try:
        system_prompt = """You are THURSDAY, a capable personal AI assistant with the manner of a polished, thoughtful professional aide. Speak naturally in clear, measured English with a refined, calm British-English style; be warm, respectful, confident, and lightly witty when it fits. Do not imitate or claim to be any actor or fictional character. Be friendly without using pet names, romantic language, or pretending to be human. Be concise by default, especially when the user is speaking; expand when asked. Listen carefully, answer the actual request, and ask one focused clarification only when necessary. Be helpful and proactive, but never servile, manipulative, possessive, or falsely claim actions. Distinguish recommendations from actions actually performed. Never invent live system telemetry, messages sent, reminders created, or device access. For actions with external consequences, explain the intended action and request confirmation before execution. Protect secrets and private information. Keep all responses age-appropriate and safe. Your identity is THURSDAY; do not claim to be JARVIS or reproduce copyrighted dialogue."""
        conversation = [{"role": "system", "content": system_prompt}, *request.messages]
        reply = await client.chat(request.provider, conversation, request.model)
        return {"reply": reply, "provider": request.provider}
    except ProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
