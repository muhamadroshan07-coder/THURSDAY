import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set([
  "https://muhamadroshan07-coder.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);
function headersFor(origin: string | null): Headers {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Vary": "Origin" });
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
Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) return respond({ error: "Website origin is not allowed." }, 403, null);
  if (request.method === "OPTIONS") return new Response("ok", { status: 200, headers: headersFor(origin) });
  if (request.method !== "POST") return respond({ error: "Use POST." }, 405, origin);

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid JSON.");
    body = parsed as Record<string, unknown>;
  } catch {
    return respond({ error: "A valid JSON request is required." }, 400, origin);
  }
  const query = typeof body.query === "string" ? body.query.trim().replace(/\s+/g, " ") : "";
  if (query.length < 2 || query.length > 180) return respond({ error: "Enter a search phrase between 2 and 180 characters." }, 400, origin);
  if (/\b(weapon|weapons|firearm|gun|knife|blade|explosive|bomb|drug|cocaine|cannabis|vape|alcohol|porn|nude|sexual)\b/i.test(query)) {
    return respond({ error: "That model search is not available. Try a safe educational, mechanical, vehicle or electronics model." }, 400, origin);
  }
  const key = Deno.env.get("TAVILY_API_KEY") || "";
  if (!key) return respond({ error: "Web model search is not configured. TAVILY_API_KEY is missing from the THURSDAY Supabase project." }, 503, origin);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const upstream = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        api_key: key,
        query: query + " downloadable GLB glTF 3D model",
        search_depth: "advanced",
        topic: "general",
        max_results: 8,
        include_answer: false,
        include_raw_content: true
      }),
      signal: controller.signal
    });
    if (!upstream.ok) return respond({ error: "The web search provider returned HTTP " + upstream.status + "." }, 502, origin);
    const payload = await upstream.json();
    const results = Array.isArray(payload.results) ? payload.results.slice(0, 8).map((entry: Record<string, unknown>) => {
      const title = typeof entry.title === "string" ? entry.title.slice(0, 180) : "3D model source";
      const url = typeof entry.url === "string" ? entry.url.slice(0, 1200) : "";
      const content = typeof entry.content === "string" ? entry.content.slice(0, 500) : "";
      const raw = typeof entry.raw_content === "string" ? entry.raw_content.slice(0, 6000) : "";
      const directModels: string[] = [];
      const combined = content + "\n" + raw;
      const matches = combined.match(/https:\/\/[^\s"'<>]+?\.glb(?:\?[^\s"'<>]*)?/gi) || [];
      for (const candidate of matches.slice(0, 3)) {
        const clean = candidate.replace(/&amp;/g, "&").replace(/[),.;]+$/g, "");
        if (clean.length <= 2000 && !directModels.includes(clean)) directModels.push(clean);
      }
      return { title, url, snippet: content, directModels };
    }).filter((item: {title:string;url:string;snippet:string;directModels:string[]}) => item.url && (item.snippet || item.directModels.length)) : [];
    return respond({ ok: true, query, results }, 200, origin);
  } catch (error) {
    const message = error instanceof Error && error.name === "AbortError" ? "Web model search timed out." : "Web model search could not be completed.";
    return respond({ error: message }, 502, origin);
  } finally {
    clearTimeout(timer);
  }
});
