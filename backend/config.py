from pathlib import Path
import os
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

HOST = os.getenv("HOST", "127.0.0.1")
PORT = int(os.getenv("PORT", "8000"))

# Translate known retired model defaults while preserving custom model
# overrides from the local environment file.
_RETIRED_MODELS = {
    ("groq", "llama-3.3-70b-versatile"): "openai/gpt-oss-120b",
    ("nvidia", "meta/llama-3.3-70b-instruct"): "deepseek-ai/deepseek-v4-flash",
}


def _model(provider: str, env_name: str, default: str) -> str:
    configured = os.getenv(env_name, "").strip()
    if not configured:
        return default
    return _RETIRED_MODELS.get((provider, configured), configured)


PROVIDERS = {
    "groq": {
        "base_url": "https://api.groq.com/openai/v1",
        "key": os.getenv("GROQ_API_KEY", ""),
        "model": _model("groq", "GROQ_MODEL", "openai/gpt-oss-120b"),
    },
    "openrouter": {
        "base_url": "https://openrouter.ai/api/v1",
        "key": os.getenv("OPENROUTER_API_KEY", ""),
        "model": os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct"),
    },
    "nvidia": {
        "base_url": "https://integrate.api.nvidia.com/v1",
        "key": os.getenv("NVIDIA_API_KEY", ""),
        "model": _model("nvidia", "NVIDIA_MODEL", "deepseek-ai/deepseek-v4-flash"),
    },
    "ollama": {
        "base_url": os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434") + "/v1",
        "key": "",
        "model": os.getenv("OLLAMA_MODEL", "llama3.2"),
    },
}

SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_PUBLISHABLE_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip()
