import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders } from "jsr:@supabase/supabase-js@2/cors";

const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
const SYSTEM_PROMPT = `You are THURSDAY, a capable personal AI assistant. Speak in polished, natural English with a composed, warm, lightly witty manner. Use a clear, measured, refined British-English style without imitating any actor or fictional character. Be concise unless the user wants detail. Be respectful, helpful and thoughtful; never use romantic language, pet names, or pretend to be human. Be transparent about capabilities and actions. Never claim you completed an action you did not actually perform. Ask for confirmation before external actions. Do not invent live system telemetry. The user is a teenager: keep responses age-appropriate and safe.`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "POST required" }), { status: 405, headers: jsonHeaders });
  try {
    const expected = Deno.env.get("THURSDAY_VOICE_ACCESS_CODE") ?? "";
    const apiKey = Deno.env.get("OPENAI_API_KEY") ?? "";
    if (!expected || !apiKey) return new Response(JSON.stringify({ error: "Voice service is not configured yet." }), { status: 503, headers: jsonHeaders });
    const body = await req.json().catch(() => ({}));
    const supplied = typeof body.access_code === "string" ? body.access_code : "";
    if (supplied.length < 8 || supplied.length > 128 || supplied !== expected) {
      return new Response(JSON.stringify({ error: "Voice access code is incorrect." }), { status: 401, headers: jsonHeaders });
    }
    const upstream = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        expires_after: { anchor: "created_at", seconds: 600 },
        session: {
          type: "realtime",
          model: "gpt-realtime-2.1-mini",
          instructions: SYSTEM_PROMPT,
          audio: {
            input: { transcription: { model: "gpt-4o-mini-transcribe", language: "en" }, turn_detection: { type: "semantic_vad", eagerness: "medium", create_response: true, interrupt_response: true } },
            output: { voice: "cedar", speed: 1.0 }
          }
        }
      })
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return new Response(JSON.stringify({ error: data.error?.message ?? "Could not create a live voice session." }), { status: 502, headers: jsonHeaders });
    const token = data.value ?? data.client_secret?.value;
    if (!token) return new Response(JSON.stringify({ error: "Voice service returned no temporary session token." }), { status: 502, headers: jsonHeaders });
    return new Response(JSON.stringify({ client_secret: token, expires_at: data.expires_at ?? data.client_secret?.expires_at }), { status: 200, headers: jsonHeaders });
  } catch {
    return new Response(JSON.stringify({ error: "Voice session could not be started." }), { status: 500, headers: jsonHeaders });
  }
});
