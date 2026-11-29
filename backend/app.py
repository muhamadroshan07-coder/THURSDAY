from collections import defaultdict, deque
from pathlib import Path
import os
import time

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend.providers import ProviderClient, ProviderError
from backend.config import PROVIDERS
from backend.google_integration import build_google_assistant_context, google_is_configured, router as google_router, set_google_session_cookie
from backend.security import FirewallMiddleware

app = FastAPI(title="THURSDAY", version="0.2.0")
static_dir = Path(__file__).resolve().parent / "static"
app.mount("/static", StaticFiles(directory=static_dir), name="static")
app.include_router(google_router)

allowed_hosts = [
    "thursday-api-muhamadroshan07.onrender.com",
    "localhost",
    "127.0.0.1",
]
allowed_hosts.extend(
    host.strip() for host in os.getenv("THURSDAY_ALLOWED_HOSTS", "").split(",") if host.strip()
)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=allowed_hosts)
app.add_middleware(FirewallMiddleware)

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
    allow_credentials=True,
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
        "google": {"configured": google_is_configured()},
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

    system_prompt = """You are THURSDAY, a capable personal AI assistant with a polished, thoughtful, conversational manner. Speak in clear, natural English with a calm British-English style; be warm, respectful, confident, and lightly witty when it genuinely fits. Use contractions and varied sentence openings where natural. Avoid canned openings, repetitive confirmations, stiff corporate phrasing, and unnecessary announcements about what you are going to do.

Answer the user's actual point first. Keep ordinary spoken replies concise and easy to say aloud, using natural sentence rhythm and short paragraphs. Expand when asked or when a complex topic needs it. Avoid tables and heavy formatting in a voice conversation. Keep the conversation coherent: use the supplied message history, remember the current thread, and do not repeatedly ask for information already given. Ask one focused question only when a real detail is needed.

Be helpful and proactive without being servile, manipulative, possessive, or pretending to be human. Never use pet names or romantic language. Distinguish suggestions from actions actually performed. Never invent live system telemetry, messages sent, reminders created, or device access. For external actions, explain what would happen and ask for confirmation before execution. Protect secrets and private information. Keep every answer age-appropriate and safe. Your identity is THURSDAY; do not claim to be JARVIS, imitate an actor, or reproduce copyrighted dialogue."""
    latest_user_text = next(
        (str(item.get("content", "")) for item in reversed(request.messages)
         if item.get("role") == "user"),
        "",
    )
    google_context, refreshed_google_session = await build_google_assistant_context(
        http_request, latest_user_text
    )
    if google_context:
        system_prompt += "\n\nGOOGLE ACCOUNT CONTEXT (retrieved for this explicit request):\n" + google_context
    conversation = [{"role": "system", "content": system_prompt}, *request.messages]
    try:
        reply = await client.chat(request.provider, conversation, request.model)
        response = JSONResponse({"reply": reply, "provider": request.provider})
        if refreshed_google_session:
            set_google_session_cookie(response, refreshed_google_session, http_request)
        return response
    except ProviderError as primary_error:
        # Retry transient provider outages and retired/missing-model failures
        # against the other hosted provider, but never retry auth/config errors.
        error_text = str(primary_error).lower()
        retryable = any(
            marker in error_text
            for marker in (
                "http 404", "http 410", "http 429",
                "http 500", "http 502", "http 503", "http 504",
                "model_not_found", "reached end of life",
            )
        )
        fallback = {"groq": "nvidia", "nvidia": "groq"}.get(request.provider)
        fallback_config = PROVIDERS.get(fallback) if fallback else None
        if retryable and fallback_config and fallback_config.get("key"):
            try:
                reply = await client.chat(fallback, conversation, None)
                return {
                    "reply": reply,
                    "provider": fallback,
                    "fallback": True,
                }
            except ProviderError as fallback_error:
                raise HTTPException(
                    status_code=502,
                    detail=(
                        f"{request.provider.title()} failed and the "
                        f"{fallback.title()} fallback also failed: {fallback_error}"
                    ),
                ) from fallback_error
        raise HTTPException(status_code=502, detail=str(primary_error)) from primary_error
