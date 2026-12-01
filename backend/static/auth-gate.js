(() => {
"use strict";
const $ = (id) => document.getElementById(id);
const cfg = window.THURSDAY_CONFIG || {};
const app = $("thursdayApp"), gate = $("identityGate");
const TOKEN_KEY = "thursday.password-session.v1";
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
  window.THURSDAY_UNLOCKED = true; window.THURSDAY_AUTH_CLIENT = supabase; release(supabase);
  try{window.postMessage({source:"THURSDAY_PAGE",type:"SESSION_STATUS",active:true},location.origin);}catch(_){}
  window.dispatchEvent(new CustomEvent("thursday:unlocked"));
}
async function validateSavedSession() {
  const token = sessionToken(); if (!token) return false;
  const { data, error } = await supabase.functions.invoke("thursday-ai", { body: { action: "status" }, headers: { "x-thursday-session": token } });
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
    status("PASSWORD VERIFIED · OPENING THURSDAY…");
    $("authTitle").textContent = "Access granted."; $("authMessage").textContent = "Your password was verified by the THURSDAY server.";
    gate.classList.add("identity-success"); window.setTimeout(revealApp,180);
  } catch (error) {
    $("passwordInput").value = ""; status(error.message || "Could not verify the password. Try again.",true); $("passwordInput").focus();
  } finally { setBusy(false); }
}
async function lock() {
  clearSessionToken(); window.THURSDAY_UNLOCKED = false;
  try{window.postMessage({source:"THURSDAY_PAGE",type:"SESSION_STATUS",active:false},location.origin);}catch(_){}
  window.dispatchEvent(new CustomEvent("thursday:locked"));
  app.hidden = true; app.inert = true; app.setAttribute("aria-hidden","true"); gate.hidden = false; gate.classList.remove("identity-success");
  $("authTitle").textContent = "Welcome back."; $("authMessage").textContent = "Enter your THURSDAY password to continue.";
  $("passwordInput").value = ""; status("THURSDAY IS LOCKED · PASSWORD REQUIRED."); $("passwordInput").focus();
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
  if (EMBEDDED_MODE) showEmbeddedConnectionState("Reusing your saved THURSDAY session and connecting to the Supabase backend…");
  try {
    await restoreEmbeddedSession();
    await ensureCloudSession();
    if (await validateSavedSession()) { status("SESSION VERIFIED · OPENING THURSDAY…"); revealApp(); return; }
    if (EMBEDDED_MODE) {
      showEmbeddedConnectionState("Sign in once on the THURSDAY homepage. This floating orb will then connect automatically without asking for your password here.", true);
      release(null);
      return;
    }
    $("authTitle").textContent = "Welcome back."; $("authMessage").textContent = "Enter your THURSDAY password to open your workspace.";
    status("PRIVATE ACCESS · PASSWORD REQUIRED."); $("passwordInput").focus();
  } catch (error) {
    if (EMBEDDED_MODE) {
      showEmbeddedConnectionState("THURSDAY could not reach its secure cloud session. Check your connection and sign in on the homepage once if this is your first use.", true);
      release(null);
    } else {
      status(error.message || "THURSDAY could not connect to Supabase.",true);
    }
  }
  window.THURSDAY_LOCK = lock;
}
$("passwordLoginButton").addEventListener("click",login);
$("passwordInput").addEventListener("keydown",(event)=>{ if(event.key==="Enter") login(); });
$("lockButton")?.addEventListener("click",()=>lock().catch((error)=>status(error.message,true)));
window.THURSDAY_LOCK = lock; boot();
})();