from pathlib import Path
import os
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

HOST = os.getenv("HOST", "127.0.0.1")
PORT = int(os.getenv("PORT", "8000"))

PROVIDERS = {
    "groq": {"base_url": "https://api.groq.com/openai/v1", "key": os.getenv("GROQ_API_KEY", ""), "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")},
    "openrouter": {"base_url": "https://openrouter.ai/api/v1", "key": os.getenv("OPENROUTER_API_KEY", ""), "model": os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct")},
    "nvidia": {"base_url": "https://integrate.api.nvidia.com/v1", "key": os.getenv("NVIDIA_API_KEY", ""), "model": os.getenv("NVIDIA_MODEL", "meta/llama-3.3-70b-instruct")},
    "ollama": {"base_url": os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434") + "/v1", "key": "", "model": os.getenv("OLLAMA_MODEL", "llama3.2")},
}
