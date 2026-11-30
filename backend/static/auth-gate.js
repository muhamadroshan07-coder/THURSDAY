(() => {
"use strict";

const $ = (id) => document.getElementById(id);
const cfg = window.THURSDAY_CONFIG || {};
const DB_NAME = "THURSDAY_PASSKEY_GATE";
const STORE_NAME = "credentials";
const PROFILE_KEY = "primary";
const RP_ID = window.location.hostname;
const app = $("thursdayApp");
const gate = $("identityGate");

let supabase = null;
let dbPromise = null;
let resolveAuthReady;
let resolved = false;
let savedCredential = null;
let busy = false;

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

function setButtons({create=false,unlock=false,remove=false}={}) {
  $("createPasskeyButton").hidden = !create;
  $("unlockPasskeyButton").hidden = !unlock;
  $("removePasskeyButton").hidden = !remove;
}

function setBusy(value) {
  busy = value;
  ["createPasskeyButton","unlockPasskeyButton","removePasskeyButton"].forEach((id) => {
    const button = $(id);
    if (button) button.disabled = value;
  });
}

function bytesToBase64Url(value) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}

function base64UrlToBytes(value) {
  const padded = String(value).replace(/-/g,"+").replace(/_/g,"/");
  const binary = atob(padded + "=".repeat((4 - padded.length % 4) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomBytes(length=32) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function concatBytes(...arrays) {
  const length = arrays.reduce((sum,array) => sum + array.length,0);
  const result = new Uint8Array(length);
  let offset = 0;
  arrays.forEach((array) => {
    result.set(array,offset);
    offset += array.length;
  });
  return result;
}

function openDatabase() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve,reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("This browser cannot store the passkey's public credential information."));
      return;
    }
    const request = indexedDB.open(DB_NAME,1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open local passkey storage."));
  });
  return dbPromise;
}

async function readCredential() {
  const db = await openDatabase();
  return new Promise((resolve,reject) => {
    const tx = db.transaction(STORE_NAME,"readonly");
    const request = tx.objectStore(STORE_NAME).get(PROFILE_KEY);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error("Could not read the saved passkey."));
  });
}

async function saveCredential(record) {
  const db = await openDatabase();
  return new Promise((resolve,reject) => {
    const tx = db.transaction(STORE_NAME,"readwrite");
    tx.objectStore(STORE_NAME).put(record,PROFILE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Could not save the passkey on this browser."));
    tx.onabort = () => reject(tx.error || new Error("Saving the passkey was interrupted."));
  });
}

async function deleteCredential() {
  const db = await openDatabase();
  return new Promise((resolve,reject) => {
    const tx = db.transaction(STORE_NAME,"readwrite");
    tx.objectStore(STORE_NAME).delete(PROFILE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Could not remove the saved passkey link."));
  });
}

function requirePasskeySupport() {
  if (!window.isSecureContext || !window.PublicKeyCredential || !navigator.credentials) {
    throw new Error("Passkeys are not available in this browser context. Open THURSDAY using its HTTPS website in a current browser.");
  }
  if (!crypto?.subtle) {
    throw new Error("Secure cryptography is unavailable. Update your browser and try again.");
  }
}

async function validateClientData(response,expectedType,challenge) {
  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(response.clientDataJSON));
  } catch (_) {
    throw new Error("The passkey response could not be read. Please try again.");
  }
  if (data.type !== expectedType ||
      data.challenge !== bytesToBase64Url(challenge) ||
      data.origin !== window.location.origin ||
      data.crossOrigin === true) {
    throw new Error("The passkey response did not match this THURSDAY website. Try again from the original tab.");
  }
  return new Uint8Array(response.clientDataJSON);
}

async function validateAuthenticatorData(authenticatorData) {
  const data = new Uint8Array(authenticatorData);
  if (data.length < 37) throw new Error("The device returned incomplete passkey verification data.");
  const expectedRpHash = new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(RP_ID)));
  for (let i = 0; i < 32; i += 1) {
    if (data[i] !== expectedRpHash[i]) throw new Error("This passkey belongs to a different website.");
  }
  const flags = data[32];
  const userPresent = (flags & 0x01) !== 0;
  const userVerified = (flags & 0x04) !== 0;
  if (!userPresent || !userVerified) {
    throw new Error("Your device did not confirm local user verification. Try again and complete its Touch ID, Windows Hello, or PIN prompt.");
  }
  const signCount = new DataView(data.buffer,data.byteOffset + 33,4).getUint32(0,false);
  return {data,signCount};
}

function derEcdsaToRaw(signature) {
  const bytes = new Uint8Array(signature);
  let offset = 0;
  const readLength = () => {
    let length = bytes[offset++];
    if (length & 0x80) {
      const count = length & 0x7f;
      if (!count || count > 2 || offset + count > bytes.length) throw new Error("Unsupported passkey signature format.");
      length = 0;
      for (let i = 0; i < count; i += 1) length = (length << 8) | bytes[offset++];
    }
    return length;
  };
  if (bytes[offset++] !== 0x30) throw new Error("The passkey signature format was not recognised.");
  const sequenceLength = readLength();
  if (offset + sequenceLength !== bytes.length || bytes[offset++] !== 0x02) throw new Error("The passkey signature was incomplete.");
  let rLength = readLength();
  let r = bytes.slice(offset,offset + rLength);
  offset += rLength;
  if (bytes[offset++] !== 0x02) throw new Error("The passkey signature was incomplete.");
  let sLength = readLength();
  let s = bytes.slice(offset,offset + sLength);
  offset += sLength;
  if (offset !== bytes.length) throw new Error("The passkey signature contained unexpected data.");
  if (r.length > 32 && r[0] === 0) r = r.slice(1);
  if (s.length > 32 && s[0] === 0) s = s.slice(1);
  if (!r.length || !s.length || r.length > 32 || s.length > 32) throw new Error("The passkey signature size was not supported.");
  const raw = new Uint8Array(64);
  raw.set(r,32-r.length);
  raw.set(s,64-s.length);
  return raw;
}

async function ensureCloudSession() {
  if (!cfg.supabaseUrl || !cfg.supabasePublishableKey || !window.supabase?.createClient) {
    throw new Error("THURSDAY's cloud settings are missing. The passkey worked, but the assistant session cannot start yet.");
  }
  if (!supabase) {
    supabase = window.supabase.createClient(cfg.supabaseUrl,cfg.supabasePublishableKey,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
    });
  }
  const {data,error} = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) {
    const {data:authData,error:authError} = await supabase.auth.signInAnonymously();
    if (authError) throw authError;
    if (!authData.session) throw new Error("THURSDAY could not create its private workspace session.");
  }
  return supabase;
}

async function completeUnlock() {
  status("PASSKEY VERIFIED · OPENING THURSDAY…");
  $("authTitle").textContent = "Access granted.";
  $("authMessage").textContent = "Your device verified your passkey.";
  gate.classList.add("identity-success");
  window.THURSDAY_IDENTITY = {displayName:"Boss"};
  try {
    await ensureCloudSession();
    window.THURSDAY_AUTH_CLIENT = supabase;
    window.setTimeout(() => {
      gate.hidden = true;
      app.hidden = false;
      app.inert = false;
      app.setAttribute("aria-hidden","false");
      release(supabase);
      window.THURSDAY_UNLOCKED = true;
      window.dispatchEvent(new CustomEvent("thursday:unlocked"));
    },250);
  } catch (error) {
    status(error.message || "THURSDAY could not open its cloud session.",true);
    $("authTitle").textContent = "Passkey verified.";
    $("authMessage").textContent = "The device check passed, but the THURSDAY cloud session is unavailable.";
    setButtons({unlock:true,remove:Boolean(savedCredential)});
  }
}

async function createPasskey() {
  if (busy) return;
  setBusy(true);
  try {
    requirePasskeySupport();
    status("OPENING YOUR DEVICE'S PASSKEY SETUP…");
    const challenge = randomBytes(32);
    const userId = randomBytes(16);
    const credential = await navigator.credentials.create({
      publicKey:{
        challenge,
        rp:{name:"THURSDAY",id:RP_ID},
        user:{
          id:userId,
          name:"boss@thursday.local",
          displayName:"THURSDAY user"
        },
        pubKeyCredParams:[{type:"public-key",alg:-7}],
        timeout:60000,
        attestation:"none",
        authenticatorSelection:{
          residentKey:"required",
          requireResidentKey:true,
          userVerification:"required"
        }
      }
    });
    if (!credential || credential.type !== "public-key") throw new Error("Your device did not create a passkey.");
    const response = credential.response;
    const clientData = await validateClientData(response,"webauthn.create",challenge);
    const authDataRaw = typeof response.getAuthenticatorData === "function"
      ? response.getAuthenticatorData()
      : null;
    if (!authDataRaw) throw new Error("This browser cannot read the passkey verification result. Please update it and try again.");
    const authData = await validateAuthenticatorData(authDataRaw);
    const publicKey = typeof response.getPublicKey === "function" ? response.getPublicKey() : null;
    const publicKeyAlgorithm = typeof response.getPublicKeyAlgorithm === "function" ? response.getPublicKeyAlgorithm() : null;
    if (!publicKey || publicKeyAlgorithm !== -7) {
      throw new Error("This browser did not expose a supported passkey public key. Update your browser or use a modern Chrome, Edge, or Safari version.");
    }
    await saveCredential({
      credentialId:bytesToBase64Url(credential.rawId),
      publicKey:bytesToBase64Url(publicKey),
      userId:bytesToBase64Url(userId),
      signCount:authData.signCount,
      createdAt:new Date().toISOString(),
      rpId:RP_ID,
      origin:window.location.origin,
      format:"webauthn-es256-v1"
    });
    savedCredential = await readCredential();
    await completeUnlock();
  } catch (error) {
    status(explainPasskeyError(error),true);
    if (savedCredential) setButtons({unlock:true,remove:true});
    else setButtons({create:true});
  } finally {
    setBusy(false);
  }
}

function explainPasskeyError(error) {
  if (error?.name === "NotAllowedError") return "Passkey setup was cancelled or timed out. Select Create Passkey and complete the device prompt.";
  if (error?.name === "InvalidStateError") return "A passkey may already exist on this device. Try Verify with Passkey.";
  if (error?.name === "NotSupportedError") return "This device or browser does not support the requested passkey type.";
  if (error?.name === "SecurityError") return "The passkey request was blocked for this website. Open THURSDAY on its HTTPS address.";
  return error?.message || "Passkey setup failed. Please try again.";
}

async function unlockWithPasskey() {
  if (busy) return;
  setBusy(true);
  try {
    requirePasskeySupport();
    if (!savedCredential || savedCredential.rpId !== RP_ID || savedCredential.origin !== window.location.origin) {
      throw new Error("No passkey is linked to this browser for this THURSDAY address. Create a passkey first.");
    }
    status("WAITING FOR YOUR DEVICE TO VERIFY THE PASSKEY…");
    const challenge = randomBytes(32);
    const credential = await navigator.credentials.get({
      publicKey:{
        challenge,
        rpId:RP_ID,
        allowCredentials:[{
          type:"public-key",
          id:base64UrlToBytes(savedCredential.credentialId)
        }],
        userVerification:"required",
        timeout:60000
      }
    });
    if (!credential || credential.type !== "public-key" ||
        bytesToBase64Url(credential.rawId) !== savedCredential.credentialId) {
      throw new Error("The selected passkey did not match the THURSDAY credential saved in this browser.");
    }
    const response = credential.response;
    const clientData = await validateClientData(response,"webauthn.get",challenge);
    const authData = await validateAuthenticatorData(response.authenticatorData);
    if (response.userHandle && bytesToBase64Url(response.userHandle) !== savedCredential.userId) {
      throw new Error("The passkey returned a different THURSDAY user identity.");
    }
    const clientDataHash = new Uint8Array(await crypto.subtle.digest("SHA-256",clientData));
    const signedData = concatBytes(authData.data,clientDataHash);
    const publicKey = await crypto.subtle.importKey(
      "spki",
      base64UrlToBytes(savedCredential.publicKey),
      {name:"ECDSA",namedCurve:"P-256"},
      false,
      ["verify"]
    );
    const rawSignature = derEcdsaToRaw(response.signature);
    const valid = await crypto.subtle.verify(
      {name:"ECDSA",hash:"SHA-256"},
      publicKey,
      rawSignature,
      signedData
    );
    if (!valid) throw new Error("Passkey signature verification failed. Try again with the saved passkey.");
    const newSignCount = authData.signCount;
    if (savedCredential.signCount && newSignCount && newSignCount <= savedCredential.signCount) {
      throw new Error("This passkey response could not be confirmed as fresh. Retry the device prompt.");
    }
    savedCredential.signCount = Math.max(savedCredential.signCount || 0,newSignCount || 0);
    await saveCredential(savedCredential);
    await completeUnlock();
  } catch (error) {
    status(explainPasskeyError(error),true);
    setButtons({unlock:Boolean(savedCredential),create:!savedCredential,remove:Boolean(savedCredential)});
  } finally {
    setBusy(false);
  }
}

async function lock() {
  window.THURSDAY_UNLOCKED = false;
  window.dispatchEvent(new CustomEvent("thursday:locked"));
  app.hidden = true;
  app.inert = true;
  app.setAttribute("aria-hidden","true");
  gate.hidden = false;
  gate.classList.remove("identity-success");
  $("authTitle").textContent = "Welcome back.";
  $("authMessage").textContent = "Verify with the passkey saved for this browser.";
  setButtons({unlock:Boolean(savedCredential),create:!savedCredential,remove:Boolean(savedCredential)});
  status(savedCredential ? "THURSDAY IS LOCKED · PASSKEY READY." : "NO PASSKEY IS LINKED TO THIS BROWSER.");
}

async function boot() {
  try {
    requirePasskeySupport();
    savedCredential = await readCredential();
    if (savedCredential && (savedCredential.rpId !== RP_ID || savedCredential.origin !== window.location.origin)) {
      savedCredential = null;
    }
    if (savedCredential) {
      $("authTitle").textContent = "Welcome back.";
      $("authMessage").textContent = "Use your device passkey to open THURSDAY. Your browser may ask for Touch ID, Windows Hello, a PIN, or another saved passkey.";
      setButtons({unlock:true,remove:true});
      status("PASSKEY FOUND · READY FOR DEVICE VERIFICATION.");
    } else {
      $("authTitle").textContent = "Set up your passkey.";
      $("authMessage").textContent = "Create a passkey with your device or password manager. THURSDAY will not use your camera.";
      setButtons({create:true});
      status("NO PASSKEY LINKED · CREATE ONE TO CONTINUE.");
    }
  } catch (error) {
    $("authTitle").textContent = "Passkeys unavailable.";
    $("authMessage").textContent = "Open THURSDAY in a current browser on its HTTPS website to use a passkey.";
    status(explainPasskeyError(error),true);
    setButtons();
  }
  window.THURSDAY_LOCK = lock;
}

$("createPasskeyButton").addEventListener("click",createPasskey);
$("unlockPasskeyButton").addEventListener("click",unlockWithPasskey);
$("removePasskeyButton").addEventListener("click",async () => {
  if (busy || !savedCredential) return;
  const confirmed = window.confirm("Remove THURSDAY's saved passkey link from this browser? This does not delete the passkey from your Apple, Google, Microsoft, or password-manager account.");
  if (!confirmed) return;
  try {
    await deleteCredential();
    savedCredential = null;
    status("PASSKEY LINK REMOVED FROM THIS BROWSER.");
    $("authTitle").textContent = "Set up your passkey.";
    $("authMessage").textContent = "Create a passkey with your device or password manager. THURSDAY will not use your camera.";
    setButtons({create:true});
  } catch (error) {
    status(error.message || "Could not remove the saved passkey link.",true);
  }
});

$("lockButton")?.addEventListener("click",() => lock().catch(error => status(error.message,true)));
boot().catch((error) => {
  status(explainPasskeyError(error),true);
  setButtons({create:true});
});
})();