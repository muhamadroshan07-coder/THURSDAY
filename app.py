from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from backend.providers import ProviderClient, ProviderError
from backend.config import PROVIDERS

app = FastAPI(title="THURSDAY", version="0.1.0")
static_dir = Path(__file__).resolve().parent / "static"
app.mount("/static", StaticFiles(directory=static_dir), name="static")
client = ProviderClient()

class ChatRequest(BaseModel):
    provider: str = Field(default="groq")
    messages: list[dict] = Field(min_length=1)
    model: str | None = None

@app.get("/", response_class=HTMLResponse)
async def home():
    return (static_dir / "index.html").read_text(encoding="utf-8")

@app.get("/api/status")
async def status():
    return {"status": "ready", "providers": {
        name: {"configured": bool(cfg["key"]) if name != "ollama" else True, "model": cfg["model"]}
        for name, cfg in PROVIDERS.items()
    }}

@app.post("/api/chat")
async def chat(request: ChatRequest):
    if request.provider not in PROVIDERS:
        raise HTTPException(status_code=400, detail="Unsupported provider.")
    if not request.messages or len(request.messages) > 60:
        raise HTTPException(status_code=400, detail="Message history must contain 1–60 messages.")
    for msg in request.messages:
        if not isinstance(msg, dict) or msg.get("role") not in ("user", "assistant", "system") or not isinstance(msg.get("content"), str):
            raise HTTPException(status_code=400, detail="Invalid message format.")
    try:
        reply = await client.chat(request.provider, request.messages, request.model)
        return {"reply": reply, "provider": request.provider}
    except ProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
