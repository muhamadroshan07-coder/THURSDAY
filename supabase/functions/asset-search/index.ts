import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set([
  "https://muhamadroshan07-coder.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

const ALLOWED_IMAGE_HOSTS = new Set([
  "images.unsplash.com","images.pexels.com","upload.wikimedia.org","cdn.pixabay.com","img.freepik.com",
  "images.cars.com","media.ed.edmunds-media.com","imgd.aeplcdn.com","cdn.motor1.com","cdn.carbuzz.com","images.hgmsites.net",
]);
function safeImageUrl(value: unknown): string {
  if (typeof value !== "string" || value.length > 2400) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return "";
    return ALLOWED_IMAGE_HOSTS.has(url.hostname.toLowerCase()) ? url.href : "";
  } catch { return ""; }
}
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
  const mode = body.mode === "images" ? "images" : "models";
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
        query: mode === "images" ? query : query + " downloadable GLB glTF 3D model",
        search_depth: "advanced",
        topic: "general",
        max_results: 8,
        include_answer: false,
        include_raw_content: mode !== "images",
        include_images: mode === "images",
        include_image_descriptions: mode === "images"
      }),
      signal: controller.signal
    });
    if (!upstream.ok) return respond({ error: "The web search provider returned HTTP " + upstream.status + "." }, 502, origin);
    const payload = await upstream.json();
    if (mode === "images") {
      const images: {url:string;description:string;sourceUrl:string}[] = [];
      const seen = new Set<string>();
      const addImage = (candidate: unknown, fallbackSource = "") => {
        const item = candidate && typeof candidate === "object" ? candidate as Record<string, unknown> : {};
        const url = safeImageUrl(typeof candidate === "string" ? candidate : item.url);
        if (!url || seen.has(url)) return;
        seen.add(url);
        const description = typeof item.description === "string" ? item.description.slice(0, 240) : query + " image";
        const sourceUrl = typeof item.source_url === "string" && /^https:\/\//i.test(item.source_url) ? item.source_url.slice(0,1200)
          : typeof item.sourceUrl === "string" && /^https:\/\//i.test(item.sourceUrl) ? item.sourceUrl.slice(0,1200) : fallbackSource;
        images.push({url,description,sourceUrl});
      };
      if (Array.isArray(payload.images)) payload.images.forEach((item: unknown) => addImage(item));
      if (Array.isArray(payload.results)) payload.results.slice(0,8).forEach((entry: Record<string,unknown>) => {
        const source=typeof entry.url==="string"&&/^https:\/\//i.test(entry.url)?entry.url.slice(0,1200):"";
        if(Array.isArray(entry.images))entry.images.forEach((item:unknown)=>addImage(item,source));
      });
      return respond({ok:true,mode,query,images:images.slice(0,12)},200,origin);
    }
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
