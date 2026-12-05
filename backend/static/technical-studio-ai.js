(() => {
"use strict";
const $ = id => document.getElementById(id);
let client = null;
let model = "openai/gpt-4o-mini";
async function getClient() {
  const config = window.THURSDAY_CONFIG || {};
  if (!config.supabaseUrl || !config.supabasePublishableKey || !window.supabase || !window.supabase.createClient) {
    throw new Error("THURSDAY cloud configuration is unavailable.");
  }
  if (!client) client = window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });
  const session = await client.auth.getSession();
  if (session.error) throw session.error;
  if (!session.data.session) {
    const auth = await client.auth.signInAnonymously();
    if (auth.error) throw auth.error;
  }
  const status = await client.functions.invoke("thursday-ai", {
    body: { action: "status" },
    headers: window.THURSDAY_AUTH_HEADERS ? window.THURSDAY_AUTH_HEADERS() : {}
  });
  if (status.error) throw status.error;
  if (!status.data.ok || !status.data.providers.openrouter.configured) throw new Error("OpenRouter is not configured in THURSDAY.");
  model = status.data.providers.openrouter.model || model;
  return client;
}
async function ask(prompt, label) {
  const supabase = await getClient();
  const result = await supabase.functions.invoke("thursday-ai", {
    body: { action: "chat", provider: "openrouter", model, language: "simple", messages: [{ role: "user", content: "THURSDAY Technical Studio: " + label + "\n\n" + String(prompt).slice(0, 11000) }] },
    headers: window.THURSDAY_AUTH_HEADERS ? window.THURSDAY_AUTH_HEADERS() : {}
  });
  if (result.error) throw result.error;
  if (!result.data.ok || !result.data.reply) throw new Error(result.data.error || "OpenRouter returned no response.");
  return { text: String(result.data.reply), model: result.data.model || model };
}
window.THURSDAY_TECHNICAL_AI = { ask };
window.addEventListener("load", () => getClient().catch(error => {
  const node = $("mlAiStatus");
  if (node) { node.textContent = "OPENROUTER NOT READY · " + error.message; node.dataset.state = "error"; }
}));
})();