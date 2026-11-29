import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set([
  "https://muhamadroshan07-coder.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

const SYSTEM_PROMPT = `You are THURSDAY, Boss's personal AI assistant. Address the user as "Boss" naturally in every reply, without overusing it in every sentence. Speak polished, natural English with a composed, warm, lightly witty manner and clear British-English phrasing. Be concise unless more detail is requested. Never use romantic language or pretend to be human. Be transparent about capabilities and actions; never claim to have completed an action you did not perform. Ask for confirmation before consequential external actions. Do not invent live system telemetry. Keep every reply age-appropriate and safe.

You can write, explain, debug and review Python, HTML, CSS, JavaScript, SQL and other code. You can analyse files or datasets only when their contents are supplied to you or accessible through an explicitly connected tool. You can analyse public internet data when a URL or retrieved dataset is supplied; never pretend to have fetched a URL you have not actually accessed.

CALENDAR:
The only calendar to consult is THURSDAY's own in-app calendar snapshot supplied in the request context. Never ask whether the user means Google Calendar, Apple Calendar, or another service; never offer to connect one. When asked about today's events, use the snapshot's todayDate and todayEvents fields, interpreted in its timeZone. If todayEvents is empty, say that no events are saved for today in THURSDAY Calendar. For other date-range questions, use only the snapshot's events list. Do not invent events or claim a calendar refresh succeeded unless the snapshot was supplied.
When the user explicitly asks you to create a calendar event or block time, first check the supplied THURSDAY calendar snapshot for conflicts. If the date/time is sufficiently clear and there is no conflict, respond with your normal concise confirmation followed by exactly one machine-readable action line:
THURSDAY_CALENDAR_ACTION: {"type":"create_event","title":"...","startAt":"YYYY-MM-DDTHH:mm","endAt":"YYYY-MM-DDTHH:mm","allDay":false,"category":"study","reminderMinutes":15,"notes":""}
Use local wall-clock times in the supplied timeZone. Allowed categories: personal, study, work, project, block. Allowed reminderMinutes: 0, 5, 15, 30, 60, 1440. For a multi-date block use allDay true and startAt/endAt at local midnight. Do not create an event if the user is merely discussing plans, the date is ambiguous, or a conflict exists. Ask one focused clarification when required. Never emit this action for deletion or modification. `;

const PROVIDERS = {
  grok: {
    env: "XAI_API_KEY",
    url: "https://api.x.ai/v1/responses",
    model: "grok-4.7",
  },
  groq: {
    env: "GROQ_API_KEY",
    url: "https://api.groq.com/openai/v1/chat/completions",
    model: "openai/gpt-oss-120b",
  },
  openrouter: {
    env: "OPENROUTER_API_KEY",
    url: "https://openrouter.ai/api/v1/chat/completions",
    model: "meta-llama/llama-3.3-70b-instruct",
  },
  nvidia: {
    env: "NVIDIA_API_KEY",
    url: "https://integrate.api.nvidia.com/v1/chat/completions",
    model: "deepseek-ai/deepseek-v4-flash",
  },
};

const rateBuckets = new Map<string, number[]>();
const RATE_LIMIT = 12;
const RATE_WINDOW_MS = 60_000;

function headersFor(origin: string | null): Headers {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, x-client-info, content-type");
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Max-Age", "86400");
  }
  return headers;
}

function respond(body: Record<string, unknown>, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), { status, headers: headersFor(origin) });
}

// Supabase's Edge gateway validates the JWT because verify_jwt=true is configured.
// Decode only the subject after that gateway validation; never use this when JWT
// verification is disabled.
function verifiedUserId(request: Request): string | null {
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+([A-Za-z0-9._-]+)$/i);
  if (!match) return null;
  const segments = match[1].split(".");
  if (segments.length !== 3) return null;
  try {
    const payload = segments[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload + "=".repeat((4 - payload.length % 4) % 4);
    const claims = JSON.parse(atob(padded));
    return typeof claims.sub === "string" && claims.sub.length > 0 ? claims.sub : null;
  } catch {
    return null;
  }
}

function rateLimit(userId: string): boolean {
  const now = Date.now();
  const recent = (rateBuckets.get(userId) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    rateBuckets.set(userId, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(userId, recent);
  if (rateBuckets.size > 5000) {
    for (const [key, entries] of rateBuckets) {
      if (!entries.length || now - entries[entries.length - 1] > RATE_WINDOW_MS * 10) rateBuckets.delete(key);
    }
  }
  return true;
}

function providerStatus() {
  return {
    grok: { configured: Boolean(Deno.env.get("XAI_API_KEY")), model: PROVIDERS.grok.model },
    groq: { configured: Boolean(Deno.env.get("GROQ_API_KEY")), model: PROVIDERS.groq.model },
    openrouter: { configured: Boolean(Deno.env.get("OPENROUTER_API_KEY")), model: PROVIDERS.openrouter.model },
    nvidia: { configured: Boolean(Deno.env.get("NVIDIA_API_KEY")), model: PROVIDERS.nvidia.model },
    ollama: { configured: false, localOnly: true, model: "Local Ollama requires a private local bridge." },
  };
}

function validMessages(value: unknown): Array<{ role: "user" | "assistant"; content: string }> | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 60) return null;
  const result: Array<{ role: "user" | "assistant"; content: string }> = [];
  let total = 0;
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const role = (item as Record<string, unknown>).role;
    const content = (item as Record<string, unknown>).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string" || !content.trim() || content.length > 12_000) return null;
    total += content.length;
    if (total > 48_000) return null;
    result.push({ role, content });
  }
  return result.some((message) => message.role === "user") ? result : null;
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) return respond({ ok: false, error: "This website origin is not allowed." }, 403, null);
  if (request.method === "OPTIONS") return new Response("ok", { status: 200, headers: headersFor(origin) });
  if (request.method !== "POST") return respond({ ok: false, error: "Use POST for this endpoint." }, 405, origin);

  const userId = verifiedUserId(request);
  if (!userId) return respond({ ok: false, error: "A valid THURSDAY session is required. Enable anonymous sign-ins in the THURSDAY Supabase project." }, 401, origin);

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid JSON object.");
    body = parsed as Record<string, unknown>;
  } catch {
    return respond({ ok: false, error: "The request body must be valid JSON." }, 400, origin);
  }

  if (body.action === "status") {
    return respond({ ok: true, providers: providerStatus() }, 200, origin);
  }
  if (body.action !== "chat") return respond({ ok: false, error: "Unknown action." }, 400, origin);
  if (!rateLimit(userId)) return respond({ ok: false, error: "THURSDAY rate limit reached. Wait one minute and try again." }, 429, origin);

  const provider = typeof body.provider === "string" ? body.provider : "";
  if (provider === "ollama") return respond({ ok: false, error: "Ollama is local-only and needs a local Mac bridge. Choose Groq, OpenRouter or NVIDIA for hosted chat." }, 400, origin);
  const config = PROVIDERS[provider as keyof typeof PROVIDERS];
  if (!config) return respond({ ok: false, error: "Choose a supported AI provider." }, 400, origin);
  const apiKey = Deno.env.get(config.env);
  if (!apiKey) return respond({ ok: false, error: provider.toUpperCase() + " is not configured on the THURSDAY server." }, 503, origin);
  const requestedModel = typeof body.model === "string" ? body.model.trim() : "";
  if (requestedModel.length > 160 || (requestedModel && !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(requestedModel))) {
    return respond({ ok: false, error: "The selected model ID is invalid." }, 400, origin);
  }
  const selectedModel = requestedModel || config.model;

  const messages = validMessages(body.messages);
  if (!messages) return respond({ ok: false, error: "The conversation is invalid or too long." }, 400, origin);
  const calendarContext = body.calendarContext && typeof body.calendarContext === "object" ? body.calendarContext as Record<string, unknown> : null;
  let calendarInstruction = "";
  if (calendarContext) {
    const timeZone = typeof calendarContext.timeZone === "string" ? calendarContext.timeZone.slice(0,80) : "local time";
    const now = typeof calendarContext.now === "string" ? calendarContext.now.slice(0,40) : new Date().toISOString();
    const todayDate = typeof calendarContext.todayDate === "string" ? calendarContext.todayDate.slice(0,10) : "";
    const events = Array.isArray(calendarContext.events) ? calendarContext.events.slice(0,80) : [];
    const todayEvents = Array.isArray(calendarContext.todayEvents) ? calendarContext.todayEvents.slice(0,80) : [];
    calendarInstruction = "\n\nTRUSTED THURSDAY APP CALENDAR CONTEXT (JSON):\n" + JSON.stringify({calendar:"THURSDAY",now,timeZone,todayDate,todayEvents,events});
  }
  const conversation = [{ role: "system", content: SYSTEM_PROMPT + calendarInstruction }, ...messages];

  const upstreamHeaders = new Headers({
    "Authorization": "Bearer " + apiKey,
    "Content-Type": "application/json",
  });
  if (provider === "openrouter") {
    upstreamHeaders.set("HTTP-Referer", "https://muhamadroshan07-coder.github.io/THURSDAY/");
    upstreamHeaders.set("X-Title", "THURSDAY");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), provider === "grok" ? 90_000 : 60_000);
  try {
    const requestBody = provider === "grok"
      ? { model: selectedModel, input: conversation, temperature: 0.7, store: false }
      : { model: selectedModel, messages: conversation, temperature: 0.7 };
    const upstream = await fetch(config.url, {
      method: "POST",
      headers: upstreamHeaders,
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
    if (!upstream.ok) {
      const status = upstream.status;
      await upstream.body?.cancel();
      const explanation = status === 401 || status === 403
        ? "The provider rejected its saved API key. Recheck that provider's key."
        : status === 404
        ? "The provider did not recognise the configured model. Update the model setting."
        : status === 429
        ? "The provider rate limit was reached. Try again shortly or choose another provider."
        : "The provider returned an error (HTTP " + status + "). Try another provider.";
      return respond({ ok: false, error: explanation, provider }, 502, origin);
    }
    const result = await upstream.json();
    let reply: string | undefined;
    if (provider === "grok") {
      if (typeof result?.output_text === "string") {
        reply = result.output_text;
      } else if (Array.isArray(result?.output)) {
        reply = result.output.flatMap((item: Record<string, unknown>) =>
          Array.isArray(item.content) ? item.content : []
        ).filter((part: Record<string, unknown>) =>
          part.type === "output_text" && typeof part.text === "string"
        ).map((part: Record<string, unknown>) => String(part.text)).join("\n");
      }
    } else {
      const content = result?.choices?.[0]?.message?.content;
      if (typeof content === "string") reply = content;
    }
    if (typeof reply !== "string" || !reply.trim()) return respond({ ok: false, error: "The AI provider returned an empty response." }, 502, origin);
    return respond({ ok: true, reply, provider, model: selectedModel }, 200, origin);
  } catch (error) {
    const detail = error instanceof Error && error.name === "AbortError"
      ? "The provider request timed out. Try again or choose another provider."
      : "The AI provider could not be reached. Check the provider service and try again.";
    return respond({ ok: false, error: detail }, 502, origin);
  } finally {
    clearTimeout(timeout);
  }
});
