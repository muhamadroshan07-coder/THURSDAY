(() => {
"use strict";
const $ = (id) => document.getElementById(id);
const cfg = window.THURSDAY_CONFIG || {};
const DB_NAME = "THURSDAY_LOCAL_IDENTITY";
const STORE_NAME = "face_profile";
const PROFILE_KEY = "boss";
const MODEL_URL = "https://cdn.jsdelivr.net/gh/cgarciagl/face-api.js@0.22.2/weights";
const MATCH_LIMIT = 0.54;
const app = $("thursdayApp");
const gate = $("identityGate");
const video = $("faceVideo");

let supabase = null;
let resolveAuthReady;
let resolved = false;
let cameraStream = null;
let scanTimer = null;
let scanBusy = false;
let modelsReady = false;
let savedDescriptor = null;
let matchStreak = 0;
let dbPromise = null;
let isEnrolling = false;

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
function setButtons({camera=false,enroll=false,retry=false,reset=false}={}) {
  $("cameraButton").hidden = !camera;
  $("enrollFace").hidden = !enroll;
  $("retryFace").hidden = !retry;
  $("resetFace").hidden = !reset;
}
function openDatabase() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve,reject) => {
    if (!("indexedDB" in window)) return reject(new Error("This browser cannot store a local face profile."));
    const request = indexedDB.open(DB_NAME,1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open local face storage."));
  });
  return dbPromise;
}
async function readProfile() {
  const db = await openDatabase();
  return new Promise((resolve,reject) => {
    const tx=db.transaction(STORE_NAME,"readonly");
    const request=tx.objectStore(STORE_NAME).get(PROFILE_KEY);
    request.onsuccess=()=>resolve(request.result || null);
    request.onerror=()=>reject(request.error || new Error("Could not read the local face profile."));
  });
}
async function writeProfile(descriptor) {
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE_NAME,"readwrite");
    tx.objectStore(STORE_NAME).put({descriptor:Array.from(descriptor),createdAt:new Date().toISOString()},PROFILE_KEY);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error || new Error("Could not save the local face profile."));
  });
}
async function deleteProfile() {
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE_NAME,"readwrite");
    tx.objectStore(STORE_NAME).delete(PROFILE_KEY);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error || new Error("Could not reset the local face profile."));
  });
}
function stopCamera() {
  if(scanTimer) window.clearTimeout(scanTimer);
  scanTimer=null;
  if(cameraStream) cameraStream.getTracks().forEach(track=>track.stop());
  cameraStream=null;
  video.srcObject=null;
}
async function loadModels() {
  if(modelsReady) return;
  if(!window.faceapi) throw new Error("The face-matching library did not load. Refresh the page and try again.");
  status("PREPARING FAST ON-DEVICE FACE MATCHING…");
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
  ]);
  modelsReady=true;
}
async function startCamera() {
  if(cameraStream) return;
  if(!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera access requires HTTPS and a supported browser.");
  }
  status("REQUESTING CAMERA PERMISSION…");
  cameraStream=await navigator.mediaDevices.getUserMedia({
    audio:false,
    video:{facingMode:"user",width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}}
  });
  video.srcObject=cameraStream;
  await video.play();
  status("CAMERA READY · FAST LOCAL FACE CHECK ACTIVE…");
}
async function detectOneFace() {
  if(!modelsReady || video.readyState<2 || !video.videoWidth) return null;
  const detections=await faceapi
    .detectAllFaces(video,new faceapi.TinyFaceDetectorOptions({inputSize:224,scoreThreshold:0.5}))
    .withFaceLandmarks(true)
    .withFaceDescriptors();
  if(detections.length!==1) return {count:detections.length};
  return {count:1,descriptor:detections[0].descriptor};
}
function descriptorDistance(a,b) {
  if(!a || !b || a.length!==b.length) return Infinity;
  let sum=0;
  for(let i=0;i<a.length;i++) {
    const delta=a[i]-b[i];
    sum+=delta*delta;
  }
  return Math.sqrt(sum);
}
function delay(ms) { return new Promise(resolve=>window.setTimeout(resolve,ms)); }

async function ensureCloudSession() {
  if(!cfg.supabaseUrl || !cfg.supabasePublishableKey || !window.supabase?.createClient) {
    throw new Error("THURSDAY's cloud settings are missing. The face check passed, but the assistant session cannot start yet.");
  }
  if(!supabase) {
    supabase=window.supabase.createClient(cfg.supabaseUrl,cfg.supabasePublishableKey,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
    });
  }
  const {data,error}=await supabase.auth.getSession();
  if(error) throw error;
  if(!data.session) {
    const {data:authData,error:authError}=await supabase.auth.signInAnonymously();
    if(authError) throw authError;
    if(!authData.session) throw new Error("THURSDAY could not create its private local workspace session.");
  }
  return supabase;
}
async function unlock() {
  stopCamera();
  status("IDENTITY MATCHED · OPENING THURSDAY");
  $("authTitle").textContent="Access granted.";
  $("authMessage").textContent="Welcome home, Boss.";
  gate.classList.add("identity-success");
  window.THURSDAY_IDENTITY={displayName:"Boss"};
  try {
    await ensureCloudSession();
    window.THURSDAY_AUTH_CLIENT=supabase;
    window.setTimeout(()=>{
      gate.hidden=true;
      app.hidden=false;
      app.inert=false;
      app.setAttribute("aria-hidden","false");
      release(supabase);
      window.THURSDAY_UNLOCKED=true;
      window.dispatchEvent(new CustomEvent("thursday:unlocked"));
    },850);
  } catch(error) {
    status(error.message || "THURSDAY could not open its cloud session.",true);
    $("authTitle").textContent="Face recognised.";
    $("authMessage").textContent="Your face matched, but THURSDAY's cloud session is not available.";
    setButtons({retry:true,reset:Boolean(savedDescriptor)});
  }
}
async function scanLoop() {
  if(!cameraStream || !savedDescriptor || isEnrolling || scanBusy) return;
  scanBusy=true;
  try {
    const result=await detectOneFace();
    if(!result) {
      status("POSITION YOUR FACE IN THE CAMERA FRAME…");
      matchStreak=0;
    } else if(result.count===0) {
      status("LOOKING FOR YOUR FACE…");
      matchStreak=0;
    } else if(result.count>1) {
      status("PLEASE STAND ALONE IN THE CAMERA FRAME.");
      matchStreak=0;
    } else {
      const distance=descriptorDistance(savedDescriptor,result.descriptor);
      if(distance<=MATCH_LIMIT) {
        matchStreak++;
        status(matchStreak>=2?"FACE MATCH CONFIRMED…":"FACE MATCH FOUND · VERIFYING…");
        if(matchStreak>=2) {
          scanBusy=false;
          await unlock();
          return;
        }
      } else {
        matchStreak=0;
        status("FACE NOT RECOGNISED · TRY AGAIN OR RESET YOUR PROFILE.",true);
        setButtons({retry:true,reset:true});
      }
    }
  } catch(error) {
    status(error.message || "Face check failed. Please try again.",true);
  } finally {
    scanBusy=false;
    if(cameraStream && savedDescriptor && !isEnrolling && !gate.hidden) {
      scanTimer=window.setTimeout(scanLoop,250);
    }
  }
}
async function beginEnrollment() {
  if(!cameraStream) await startCamera();
  isEnrolling=true;
  setButtons();
  status("ENROLLING YOUR FACE · KEEP YOUR FACE IN FRAME…");
  const samples=[];
  try {
    for(let i=0;i<5;i++) {
      await delay(350);
      const result=await detectOneFace();
      if(!result || result.count!==1) {
        throw new Error(result?.count>1?"Only one face should be visible during enrolment.":"No clear face found. Look towards the camera and try again.");
      }
      samples.push(Array.from(result.descriptor));
    }
    const average=samples[0].map((_,index)=>samples.reduce((sum,row)=>sum+row[index],0)/samples.length);
    await writeProfile(average);
    savedDescriptor=average;
    isEnrolling=false;
    matchStreak=0;
    status("FACE PROFILE SAVED ON THIS DEVICE · CHECKING…");
    setButtons({reset:true});
    scanLoop();
  } catch(error) {
    isEnrolling=false;
    status(error.message || "Face enrolment failed. Please try again.",true);
    setButtons({enroll:true,retry:true});
  }
}
async function startOrRetry() {
  $("cameraButton").disabled=true;
  $("retryFace").disabled=true;
  try {
    await Promise.all([loadModels(),startCamera()]);
    if(savedDescriptor) {
      status("CAMERA READY · LOOKING FOR YOUR ENROLLED FACE…");
      setButtons({reset:true});
      scanLoop();
    } else {
      status("CAMERA READY · ENROL YOUR FACE ONCE.");
      setButtons({enroll:true});
    }
  } catch(error) {
    status(error.message || "Camera could not start.",true);
    setButtons({camera:true,retry:true,reset:Boolean(savedDescriptor)});
  } finally {
    $("cameraButton").disabled=false;
    $("retryFace").disabled=false;
  }
}
async function lock() {
  if(!supabase) return;
  window.THURSDAY_UNLOCKED=false;
  window.dispatchEvent(new CustomEvent("thursday:locked"));
  app.hidden=true;
  app.inert=true;
  app.setAttribute("aria-hidden","true");
  gate.hidden=false;
  gate.classList.remove("identity-success");
  $("authTitle").textContent="Welcome home, Boss.";
  $("authMessage").textContent="THURSDAY is checking your enrolled face on this device.";
  matchStreak=0;
  try {
    if(!savedDescriptor) savedDescriptor=(await readProfile())?.descriptor || null;
    await startOrRetry();
  } catch(error) {
    status(error.message || "Could not reopen the face check.",true);
    setButtons({camera:true,enroll:!savedDescriptor,reset:Boolean(savedDescriptor)});
  }
}
async function boot() {
  status("STARTING LOCAL FACE CHECK…");
  try {
    savedDescriptor=(await readProfile())?.descriptor || null;
    await startOrRetry();
    window.THURSDAY_LOCK=lock;
  } catch(error) {
    status(error.message || "THURSDAY face access could not start.",true);
    setButtons({camera:true,enroll:!savedDescriptor,reset:Boolean(savedDescriptor)});
  }
}
$("cameraButton").addEventListener("click",()=>startOrRetry());
$("retryFace").addEventListener("click",()=>startOrRetry());
$("enrollFace").addEventListener("click",()=>beginEnrollment());
$("resetFace").addEventListener("click",async()=>{
  if(!window.confirm("Delete the face profile stored on this browser and enrol your face again?")) return;
  try {
    await deleteProfile();
    savedDescriptor=null;
    matchStreak=0;
    status("LOCAL FACE PROFILE DELETED · ENROL YOUR FACE AGAIN.");
    setButtons({enroll:true});
  } catch(error) {
    status(error.message || "Could not reset the face profile.",true);
  }
});
$("lockButton")?.addEventListener("click",()=>lock().catch(error=>status(error.message,true)));
boot().catch(error=>{
  status(error.message || "THURSDAY face check could not start.",true);
  setButtons({camera:true,enroll:!savedDescriptor,reset:Boolean(savedDescriptor)});
});
})();