import httpx
from backend.config import PROVIDERS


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

        payload = {"model": selected_model, "messages": messages, "temperature": 0.7}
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
