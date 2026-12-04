(() => {
"use strict";
const $ = (id) => document.getElementById(id);
const cfg = window.THURSDAY_CONFIG || {};
const app = $("thursdayApp"), gate = $("identityGate");
const TOKEN_KEY = "thursday.password-session.v1";
let privatePromptResolve = null;
const EMBEDDED_MODE = new URLSearchParams(location.search).get("embedded") === "1";
let supabase = null, busy = false, released = false, resolveAuthReady;
window.THURSDAY_AUTH_READY = new Promise((resolve) => { resolveAuthReady = resolve; });
function release(client) { if (released) return; released = true; resolveAuthReady(client || null); }
function status(message, isError = false) { const node = $("identityStatus"); node.textContent = message; node.dataset.error = isError ? "true" : "false"; }
function showEmbeddedConnectionState(message, isError = false) {
  if (!EMBEDDED_MODE) return;
  $("authTitle").textContent = isError ? "Reconnect THURSDAY." : "Connecting to THURSDAY.";
  $("authMessage").textContent = message;
  const hiddenControls = [gate.querySelector(".password-symbol"), gate.querySelector(".password-label"), $("passwordInput"), $("passwordLoginButton")];
  hiddenControls.forEach(node => { if (node) node.hidden = true; });
  const privacy = gate.querySelector(".identity-privacy");
  if (privacy) privacy.textContent = "The floating orb uses your saved, server-verified THURSDAY session. Your password is never sent to the browser extension.";
  status(isError ? "SECURE SESSION NOT AVAILABLE." : "CONNECTING TO SUPABASE…", isError);
}
function setBusy(value) { busy = value; $("passwordLoginButton").disabled = value; $("passwordInput").disabled = value; }
function sessionToken() { try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch (_) { return ""; } }
function clearSessionToken() { try { sessionStorage.removeItem(TOKEN_KEY); } catch (_) {} }
window.THURSDAY_AUTH_HEADERS = () => { const token = sessionToken(); return token ? { "x-thursday-session": token } : {}; };
window.THURSDAY_PRIVATE_UNLOCKED = false;
async function ensureCloudSession() {
  if (!cfg.supabaseUrl || !cfg.supabasePublishableKey || !window.supabase?.createClient) throw new Error("THURSDAY's Supabase website settings are missing. Refresh after the website deployment finishes.");
  if (!supabase) supabase = window.supabase.createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  const { data, error } = await supabase.auth.getSession(); if (error) throw error;
  if (!data.session) {
    const { data: authData, error: authError } = await supabase.auth.signInAnonymously();
    if (authError) throw authError;
    if (!authData.session) throw new Error("THURSDAY could not start its private cloud session. Check that anonymous sign-ins are enabled in Supabase Auth.");
  }
  return supabase;
}
function revealApp() {
  gate.hidden = true; app.hidden = false; app.inert = false; app.setAttribute("aria-hidden","false");
  window.THURSDAY_UNLOCKED = true; window.THURSDAY_AUTH_CLIENT = supabase;
  window.THURSDAY_SUPABASE_CLIENT = supabase; window.THURSDAY_PRIVATE_UNLOCKED = Boolean(sessionToken());
  release(supabase);
  try{window.postMessage({source:"THURSDAY_PAGE",type:"SESSION_STATUS",active:true},location.origin);}catch(_){}
  window.dispatchEvent(new CustomEvent("thursday:unlocked"));
}
function closePrivatePrompt(unlocked) {
  gate.hidden = true; gate.classList.remove("identity-success");
  const resolve = privatePromptResolve; privatePromptResolve = null;
  if (resolve) resolve(Boolean(unlocked));
}
window.THURSDAY_REQUIRE_PRIVATE = async function() {
  if (await validateSavedSession()) { window.THURSDAY_PRIVATE_UNLOCKED = true; return true; }
  if (EMBEDDED_MODE) return false;
  if (privatePromptResolve) return false;
  gate.hidden = false; gate.classList.remove("identity-success");
  $("authTitle").textContent = "Private space.";
  $("authMessage").textContent = "Enter your password to open your private calendar and saved conversations. THURSDAY chat stays available without it.";
  $("identityStatus").textContent = "PRIVATE CONTENT LOCKED.";
  $("passwordInput").value = ""; $("passwordInput").focus();
  return await new Promise(resolve => { privatePromptResolve = resolve; });
};
async function validateSavedSession() {
  const token = sessionToken(); if (!token) return false;
  const { data, error } = await supabase.functions.invoke("thursday-ai", { body: { action: "private-status" }, headers: { "x-thursday-session": token } });
  if (error || !data?.ok) {
    clearSessionToken();
    try { window.postMessage({source:"THURSDAY_PAGE",type:"SESSION_STATUS",active:false},location.origin); } catch (_) {}
    return false;
  }
  return true;
}
async function login() {
  if (EMBEDDED_MODE) { showEmbeddedConnectionState("Open the THURSDAY homepage and sign in once. The orb will then reuse that secure session automatically.", true); return; }
  if (busy) return;
  const password = $("passwordInput").value;
  if (!password) { status("ENTER YOUR PASSWORD TO CONTINUE.",true); $("passwordInput").focus(); return; }
  setBusy(true); status("VERIFYING PASSWORD SECURELY…");
  try {
    await ensureCloudSession();
    const { data, error } = await supabase.functions.invoke("thursday-ai", { body: { action: "login", password } });
    $("passwordInput").value = "";
    if (error) {
      let message = error.message || "Password verification failed.";
      try { const body = await error.context?.json?.(); if (body?.error) message = body.error; } catch (_) {}
      throw new Error(message);
    }
    if (!data?.ok || !data.sessionToken) throw new Error(data?.error || "The server did not issue a THURSDAY session.");
    sessionStorage.setItem(TOKEN_KEY,data.sessionToken);
    window.THURSDAY_PRIVATE_UNLOCKED = true;
    status("PRIVATE SPACE UNLOCKED.");
    closePrivatePrompt(true);
    window.dispatchEvent(new CustomEvent("thursday:private-unlocked"));
  } catch (error) {
    $("passwordInput").value = ""; status(error.message || "Could not verify the password. Try again.",true); $("passwordInput").focus();
  } finally { setBusy(false); }
}
async function lock() {
  clearSessionToken(); window.THURSDAY_PRIVATE_UNLOCKED = false;
  window.dispatchEvent(new CustomEvent("thursday:private-locked"));
  closePrivatePrompt(false); status("PRIVATE SPACE LOCKED.");
}
async function restoreEmbeddedSession(){
  if(new URLSearchParams(location.search).get("embedded")!=="1")return;
  const existing=sessionToken();if(existing)return;
  const token=await new Promise(resolve=>{
    let settled=false;
    const finish=value=>{if(settled)return;settled=true;window.removeEventListener("message",onMessage);clearTimeout(timer);resolve(value||"");};
    const onMessage=event=>{
      if(event.source!==window||event.origin!==location.origin)return;
      const message=event.data;
      if(message?.source==="THURSDAY_EXTENSION"&&message.type==="EMBEDDED_AUTH_SESSION")finish(String(message.token||""));
    };
    const timer=window.setTimeout(()=>finish(""),1800);
    window.addEventListener("message",onMessage);
    window.postMessage({source:"THURSDAY_PAGE",type:"REQUEST_EMBEDDED_AUTH_SESSION"},location.origin);
  });
  if(token){try{sessionStorage.setItem(TOKEN_KEY,token);}catch(_){}}
}
async function boot() {
  try {
    await restoreEmbeddedSession();
    await ensureCloudSession();
    revealApp();
    status("THURSDAY READY · PRIVATE AREAS LOCKED.");
  } catch (error) {
    gate.hidden = false;
    $("authTitle").textContent = "Cloud connection unavailable.";
    $("authMessage").textContent = "THURSDAY could not connect to Supabase. Check your connection and reload.";
    status(error.message || "THURSDAY could not connect to Supabase.",true);
    release(null);
  }
  window.THURSDAY_LOCK = lock;
}
$("passwordLoginButton").addEventListener("click",login);
$("passwordInput").addEventListener("keydown",(event)=>{ if(event.key==="Enter") login(); });
$("privateCancelButton")?.addEventListener("click",()=>closePrivatePrompt(false));
$("lockButton")?.addEventListener("click",()=>lock().catch((error)=>status(error.message,true)));
window.THURSDAY_LOCK = lock; boot();
})();