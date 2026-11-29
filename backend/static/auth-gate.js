(() => {
"use strict";
const $ = (id) => document.getElementById(id);
const cfg = window.THURSDAY_CONFIG || {};
const MARKER = "thursday.passkey.enrolled.v1";
const app = $("thursdayApp");
let supabase = null;
let resolveAuthReady;
let resolved = false;

window.THURSDAY_AUTH_READY = new Promise((resolve) => { resolveAuthReady = resolve; });

function release(client) {
  if (resolved) return;
  resolved = true;
  resolveAuthReady(client || null);
}
function status(message, isError = false) {
  const node = $("identityStatus");
  node.textContent = message;
  node.dataset.error = isError ? "true" : "false";
}
function showGate({title, message, signIn = false, setup = false, register = false, family = false} = {}) {
  $("authTitle").textContent = title || "Welcome back.";
  $("authMessage").textContent = message || "Authenticate with your device's secure passkey to continue.";
  $("passkeySignIn").hidden = !signIn;
  $("identitySetup").hidden = !setup;
  $("identityRegister").hidden = !register;
  $("familySetup").hidden = !family;
  $("passkeySignIn").disabled = false;
  $("sendIdentityVerification").disabled = false;
  $("registerIdentityPasskey").disabled = false;
}
function errorText(error) {
  const message = String(error?.message || error || "Something went wrong.");
  if (/manual.*link|identity.*link/i.test(message)) {
    return message + " — enable Manual identity linking in the THURSDAY Supabase Auth settings.";
  }
  if (/passkey_disabled/i.test(message)) {
    return "Passkeys are not enabled yet. Enable them in the THURSDAY Supabase Authentication → Passkeys settings.";
  }
  return message;
}
function displayName(user) {
  const name = user?.user_metadata?.display_name;
  return typeof name === "string" && name.trim() ? name.trim().slice(0, 40) : "Boss";
}
async function getSession() {
  const {data, error} = await supabase.auth.getSession();
  if (error) throw error;
  return data.session || null;
}
async function ensureAnonymousSession() {
  let session = await getSession();
  if (!session) {
    const {data, error} = await supabase.auth.signInAnonymously();
    if (error) throw error;
    session = data.session;
  }
  if (!session) throw new Error("Supabase did not create a setup session.");
  return session;
}
function unlock(user) {
  const name = displayName(user);
  window.THURSDAY_IDENTITY = {displayName: name, email: user?.email || null};
  $("identityGate").classList.add("identity-success");
  $("authTitle").textContent = "Access granted.";
  $("authMessage").textContent = "Welcome home, " + name + ".";
  status("IDENTITY VERIFIED · THURSDAY UNLOCKED");
  window.setTimeout(() => {
    $("identityGate").hidden = true;
    app.hidden = false;
    app.inert = false;
    app.setAttribute("aria-hidden", "false");
    release(supabase);
    window.dispatchEvent(new CustomEvent("thursday:unlocked"));
  }, 1050);
}
async function beginFamilySetup() {
  status("CREATING A SEPARATE FAMILY ACCOUNT…");
  await supabase.auth.signOut({scope: "local"});
  localStorage.removeItem(MARKER);
  const session = await ensureAnonymousSession();
  if (!session.user?.is_anonymous) {
    throw new Error("A separate setup session could not be created. Sign out of the current account and try again.");
  }
  showGate({
    title: "Set up a family member.",
    message: "They should complete this step themselves and use their own email and passkey.",
    setup: true,
    family: true
  });
  status("SEPARATE ACCOUNT · FAMILY MEMBER SETUP");
}
async function submitEmailVerification() {
  const name = $("identityName").value.trim();
  const email = $("identityEmail").value.trim();
  if (!name || !email) {
    status("ENTER A DISPLAY NAME AND EMAIL ADDRESS.", true);
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    status("ENTER A VALID EMAIL ADDRESS.", true);
    return;
  }
  const {data: sessionData, error: sessionError} = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session?.user?.is_anonymous) {
    throw new Error("This setup session is not anonymous. Use the passkey sign-in button for an existing account.");
  }
  $("sendIdentityVerification").disabled = true;
  status("SENDING EMAIL VERIFICATION…");
  const {error} = await supabase.auth.updateUser(
    {email, data: {display_name: name}},
    {emailRedirectTo: window.location.origin + window.location.pathname}
  );
  if (error) throw error;
  showGate({
    title: "Check your email.",
    message: "Open the verification message from Supabase on this same device/browser. Return here after verifying; THURSDAY will then let you register a passkey."
  });
  status("VERIFICATION EMAIL SENT · CHECK YOUR INBOX");
}
async function registerPasskey() {
  $("registerIdentityPasskey").disabled = true;
  status("WAITING FOR YOUR DEVICE'S SECURE AUTHENTICATOR…");
  const {data, error} = await supabase.auth.registerPasskey();
  if (error) throw error;
  const session = await getSession();
  if (!session?.user) throw new Error("Passkey registered, but the authenticated session could not be restored. Sign in with your new passkey.");
  localStorage.setItem(MARKER, "1");
  status(data?.friendly_name ? "REGISTERED · " + data.friendly_name.toUpperCase() : "PASSKEY REGISTERED");
  unlock(session.user);
}
async function signInWithPasskey() {
  $("passkeySignIn").disabled = true;
  status("REQUESTING PASSKEY…");
  const {data, error} = await supabase.auth.signInWithPasskey();
  if (error) throw error;
  if (!data?.user) throw new Error("Passkey authentication completed without a user session.");
  localStorage.setItem(MARKER, "1");
  unlock(data.user);
}
async function lock() {
  if (!supabase) return;
  app.hidden = true;
  app.inert = true;
  app.setAttribute("aria-hidden", "true");
  $("identityGate").hidden = false;
  $("identityGate").classList.remove("identity-success");
  await supabase.auth.signOut({scope: "local"});
  showGate({
    title: "THURSDAY is locked.",
    message: "Authenticate with your registered passkey to return to your private workspace.",
    signIn: true,
    family: true
  });
  status("LOCKED · PASSKEY REQUIRED");
}
async function boot() {
  if (!cfg.supabaseUrl || !cfg.supabasePublishableKey || !window.supabase?.createClient) {
    showGate({title: "Connection required.", message: "THURSDAY's Supabase configuration is missing. The site will remain locked until the GitHub Pages build receives the project's public URL and publishable key."});
    status("SUPABASE CONFIGURATION MISSING", true);
    $("familySetup").hidden = true;
    release(null);
    return;
  }
  supabase = window.supabase.createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      experimental: {passkey: true}
    }
  });
  window.THURSDAY_AUTH_CLIENT = supabase;
  window.THURSDAY_LOCK = lock;
  $("lockButton")?.addEventListener("click", () => lock().catch((error) => status(errorText(error), true)));

  const hasPasskeyOnThisBrowser = localStorage.getItem(MARKER) === "1";
  let session = await getSession();
  if (hasPasskeyOnThisBrowser) {
    if (session) await supabase.auth.signOut({scope: "local"});
    showGate({
      title: "Welcome back.",
      message: "Use the passkey registered to your THURSDAY account. Your device may verify with Face ID, Touch ID, fingerprint, or PIN.",
      signIn: true,
      family: true
    });
    status("PASSKEY REQUIRED · PRIVATE WORKSPACE LOCKED");
    return;
  }

  if (!session) session = await ensureAnonymousSession();
  const user = session.user;
  if (user?.is_anonymous || !user?.email_confirmed_at) {
    showGate({
      title: "Let's secure your THURSDAY.",
      message: "Choose a display name and verify an email first. This upgrades the existing private workspace before a passkey is registered.",
      signIn: true,
      setup: true,
      family: true
    });
    status("FIRST-TIME SETUP OR EXISTING PASSKEY SIGN-IN");
    return;
  }

  const {data: passkeys, error} = await supabase.auth.passkey.list();
  if (!error && Array.isArray(passkeys) && passkeys.length) {
    localStorage.setItem(MARKER, "1");
    await supabase.auth.signOut({scope: "local"});
    showGate({title: "Welcome back.", message: "Use your registered passkey to unlock THURSDAY.", signIn: true, family: true});
    status("PASSKEY REQUIRED · PRIVATE WORKSPACE LOCKED");
    return;
  }
  showGate({
    title: "One last step.",
    message: "Your email is verified. Register a device passkey to protect THURSDAY on future visits.",
    register: true,
    family: true
  });
  status("EMAIL VERIFIED · PASSKEY ENROLMENT READY");
}

$("sendIdentityVerification").addEventListener("click", () => {
  submitEmailVerification().catch((error) => status(errorText(error), true));
});
$("registerIdentityPasskey").addEventListener("click", () => {
  registerPasskey().catch((error) => {
    $("registerIdentityPasskey").disabled = false;
    status(errorText(error), true);
  });
});
$("passkeySignIn").addEventListener("click", () => {
  signInWithPasskey().catch((error) => {
    $("passkeySignIn").disabled = false;
    status(errorText(error), true);
  });
});
$("familySetup").addEventListener("click", () => {
  beginFamilySetup().catch((error) => status(errorText(error), true));
});

boot().catch((error) => {
  showGate({title: "THURSDAY could not start.", message: errorText(error)});
  status(errorText(error), true);
  release(null);
});
})();