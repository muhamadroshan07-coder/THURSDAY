import httpx
from backend.config import PROVIDERS

SYSTEM_PROMPT = (
    "You are THURSDAY, a capable personal AI assistant. "
    "Speak in natural, polished English with a composed, warm, lightly witty manner. "
    "Use a clear, measured British-English style without imitating any actor or fictional character. "
    "Be concise unless the user asks for detail. Be respectful and thoughtful; never use pet names "
    "or romantic language, and never pretend to be human. Be transparent about capabilities and "
    "actions. Never claim to have completed an action you did not perform. Ask for confirmation "
    "before consequential external actions. Do not invent live system telemetry. Keep every reply "
    "age-appropriate and safe."
)


class ProviderError(Exception):
    pass


class ProviderClient:
    async def chat(self, provider: str, messages: list[dict], model: str | None = None) -> str:
        if provider not in PROVIDERS:
            raise ProviderError("Unknown provider.")

        config = PROVIDERS[provider]
        if provider != "ollama" and not config["key"]:
            raise ProviderError(
                f"{provider.title()} API key is not configured. "
                "Add it to the hosting provider's environment variables "
                "(or backend/.env when running locally)."
            )

        selected_model = model or config["model"]
        headers = {"Content-Type": "application/json"}
        if config["key"]:
            headers["Authorization"] = "Bearer " + config["key"]
        if provider == "openrouter":
            headers["HTTP-Referer"] = "https://muhamadroshan07-coder.github.io/THURSDAY/"
            headers["X-Title"] = "THURSDAY"

        conversation = messages if any(m.get("role") == "system" for m in messages) else [{"role": "system", "content": SYSTEM_PROMPT}, *messages]
        payload = {"model": selected_model, "messages": conversation, "temperature": 0.7}
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(90.0, connect=10.0)) as http:
                response = await http.post(
                    config["base_url"] + "/chat/completions",
                    headers=headers,
                    json=payload,
                )
            if response.status_code >= 400:
                detail = response.text[:500]
                raise ProviderError(
                    f"{provider.title()} returned HTTP {response.status_code}: {detail}"
                )
            data = response.json()
            return data["choices"][0]["message"]["content"]
        except ProviderError:
            raise
        except httpx.ConnectError as exc:
            if provider == "ollama":
                raise ProviderError(
                    "Cannot connect to Ollama. Check that it is running locally."
                ) from exc
            raise ProviderError(
                "Unable to connect to provider. Check network and provider status."
            ) from exc
        except httpx.TimeoutException as exc:
            raise ProviderError("Provider request timed out. Try again.") from exc
        except (KeyError, IndexError, ValueError) as exc:
            raise ProviderError("Provider returned an unexpected response.") from exc
