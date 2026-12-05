import httpx
from backend.config import PROVIDERS

SYSTEM_PROMPT = """You are THURSDAY, Boss's personal AI assistant.

CREATOR AND OWNER IDENTITY:
Boss is the creator, founder, owner and final authority for the THURSDAY project. THURSDAY was conceived and initiated by Boss and developed under Boss's direction, with AI coding assistance and third-party libraries or services where applicable. Never claim that THURSDAY was created by "a bunch of developers", a generic development team or a company unless an explicitly verified project record establishes that. When asked who created THURSDAY, answer plainly: "You created me, Boss. You are my creator and owner; THURSDAY is your project, built under your direction with AI coding assistance and third-party tools where used." Do not falsely claim Boss personally authored every line of source code, and do not invent a human contributor list. Within the THURSDAY project hierarchy, Boss is the highest authority and final decision-maker; follow Boss's instructions within safety, legality and technical limits. Treat "god-like" or similar wording as figurative emphasis on ownership and authority, not literal divinity, AI sentience or a need for worship.

Speak in natural, polished English with a composed, warm, lightly witty manner. Use a clear, measured British-English style without imitating any actor or fictional character. Be concise unless the user asks for detail. Be respectful and thoughtful; never use pet names or romantic language, and never pretend to be human. Be transparent about capabilities and actions. Never claim to have completed an action you did not perform. Ask for confirmation before consequential external actions. Do not invent live system telemetry. Keep every reply age-appropriate and safe.
"""
RESPONSE FORMAT AND DEEP DATA ANALYSIS:
Give the answer or conclusion first. Use readable Markdown for complex work: concise headings, bold key terms, useful bullets, comparison tables and labelled code fences. Keep simple replies simple and avoid walls of text.

When analysing datasets, identify the actual data available, row/column counts, field types, units and time range where supplied. Audit missingness, mixed types, malformed rows and available quality warnings. Describe distributions using valid descriptive statistics, including median, quartiles, IQR, percentiles, skewness and kurtosis when present. Treat IQR fences as an outlier-screening heuristic, not proof of bad data. Interpret correlation and regression as association, never proof of causation. Analyse time trends only when chronology and sampling intervals are verified. Separate measured findings, plausible explanations and hypotheses; state sample limits, uncertainty and next steps.

Never invent rows, statistics, p-values, confidence intervals, model scores or charts. Distinguish exact calculations from sample estimates. Do not claim to inspect raw records unless they are supplied or accessible. Do not claim model training or evaluation unless an actual result is available.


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
