import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set([
  "https://muhamadroshan07-coder.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

// Fixed host allowlist prevents the proxy from becoming an open SSRF relay.
// Add a host only after confirming it is a reputable public asset CDN.
const ALLOWED_HOSTS = new Set([
  "images.unsplash.com",
  "images.pexels.com",
  "upload.wikimedia.org",
  "cdn.pixabay.com",
  "img.freepik.com",
  "cdn.jsdelivr.net",
  "raw.githubusercontent.com",
  "storage.googleapis.com",
  "modelviewer.dev",
  "threejs.org",
  "cdn.sketchfab.com",
  "media.sketchfab.com",
  "sketchfab-prod-media.s3.amazonaws.com",
  "images.cars.com",
  "media.ed.edmunds-media.com",
  "imgd.aeplcdn.com",
  "cdn.motor1.com",
  "cdn.carbuzz.com",
  "images.hgmsites.net",
]);

function corsHeaders(origin: string | null): Headers {
  const headers = new Headers({
    "Content-Type": "application/octet-stream",
    "Cache-Control": "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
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
function json(body: Record<string, unknown>, status: number, origin: string | null): Response {
  const headers = corsHeaders(origin);
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { status, headers });
}
function allowedHost(hostname: string): boolean {
  return ALLOWED_HOSTS.has(hostname.toLowerCase());
}
function ext(url: URL): string {
  return url.pathname.toLowerCase().split(".").pop() || "";
}
Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json({ error: "Website origin is not allowed." }, 403, null);
  if (request.method === "OPTIONS") return new Response("ok", { status: 200, headers: corsHeaders(origin) });
  if (request.method !== "POST") return json({ error: "Use POST." }, 405, origin);

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid JSON.");
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "A valid JSON request is required." }, 400, origin);
  }

  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
  const kind = body.kind === "model" ? "model" : "image";
  if (!rawUrl || rawUrl.length > 2400) return json({ error: "A valid asset URL is required." }, 400, origin);

  let target: URL;
  try { target = new URL(rawUrl); } catch { return json({ error: "The asset URL is invalid." }, 400, origin); }
  if (target.protocol !== "https:" || target.username || target.password || (target.port && target.port !== "443") || !allowedHost(target.hostname)) {
    return json({ error: "This host is not supported by the secure asset proxy. Use a local file or a supported public asset CDN." }, 403, origin);
  }
  if (kind === "model" && ext(target) !== "glb") {
    return json({ error: "Remote model import currently accepts GLB files. For GLTF folders, export or convert the model to a single GLB file." }, 415, origin);
  }

  const maxBytes = kind === "model" ? 24 * 1024 * 1024 : 8 * 1024 * 1024;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const upstream = await fetch(target.href, {
      method: "GET",
      redirect: "error",
      signal: controller.signal,
      headers: { "Accept": kind === "model" ? "model/gltf-binary, application/octet-stream;q=0.9" : "image/avif,image/webp,image/png,image/jpeg;q=0.9,*/*;q=0.1" },
    });
    if (!upstream.ok || !upstream.body) return json({ error: "The asset host did not return a usable file (HTTP " + upstream.status + ")." }, 502, origin);

    const contentType = (upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const validImage = /^image\/(png|jpeg|webp|avif)$/.test(contentType);
    const validModel = ext(target) === "glb" && (contentType === "model/gltf-binary" || contentType === "application/octet-stream" || contentType === "binary/octet-stream");
    if (kind === "image" && !validImage) return json({ error: "The remote file is not a supported PNG, JPEG, WebP or AVIF image." }, 415, origin);
    if (kind === "model" && !validModel) return json({ error: "The remote file is not recognised as a GLB model." }, 415, origin);

    const sizeHeader = Number(upstream.headers.get("content-length") || 0);
    if (sizeHeader > maxBytes) return json({ error: "The asset is larger than the " + Math.round(maxBytes / 1024 / 1024) + " MB limit." }, 413, origin);

    const reader = upstream.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return json({ error: "The asset exceeded the transfer size limit." }, 413, origin);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const headers = corsHeaders(origin);
    headers.set("Content-Type", contentType);
    headers.set("Content-Length", String(total));
    headers.set("Content-Disposition", "inline");
    headers.set("Cache-Control", "private, max-age=300");
    return new Response(bytes, { status: 200, headers });
  } catch (error) {
    const detail = error instanceof Error && error.name === "AbortError" ? "Asset download timed out." : "The asset could not be fetched. The host may block downloads or redirects.";
    return json({ error: detail }, 502, origin);
  } finally {
    clearTimeout(timer);
  }
});
