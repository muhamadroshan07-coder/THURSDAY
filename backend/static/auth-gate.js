(() => {
"use strict";
const $ = (id) => document.getElementById(id);
const cfg = window.THURSDAY_CONFIG || {};
const DB_NAME = "THURSDAY_LOCAL_IDENTITY";
const STORE_NAME = "face_profile";
const PROFILE_KEY = "boss";
const MODEL_URL = "https://cdn.jsdelivr.net/gh/cgarciagl/face-api.js@0.22.2/weights";
const MATCH_LIMIT = 0.54;
const EYE_OPEN_EAR_MIN = 0.16;
const ENROLL_SAMPLE_COUNT = 9;
const REQUIRED_MATCH_FRAMES = 3;
const FACE_DETECTOR_SIZE = 160;
const SCAN_INTERVAL_MS = 80;
const ENROLL_SAMPLE_DELAY_MS = 240;
const qualityCanvas = document.createElement("canvas");
qualityCanvas.width = 32;
qualityCanvas.height = 24;
const qualityContext = qualityCanvas.getContext("2d",{willReadFrequently:true});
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
let modelsPromise = null;
let detectorOptions = null;
let faceCheckStartedAt = 0;
let prefetchedDetection = null;
let savedDescriptor = null;
let savedTemplates = [];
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
async function writeProfile(descriptor,templates) {
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE_NAME,"readwrite");
    // Store numeric face descriptors only. Camera frames are never written.
    tx.objectStore(STORE_NAME).put({
      descriptor:Array.from(descriptor),
      templates:templates.map(item=>Array.from(item)),
      createdAt:new Date().toISOString(),
      profileVersion:2
    },PROFILE_KEY);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error || new Error("Could not save the local face profile."));
  });
}
function restoreProfile(profile) {
  savedDescriptor=Array.isArray(profile?.descriptor)?profile.descriptor:null;
  savedTemplates=Array.isArray(profile?.templates)&&profile.templates.length
    ?profile.templates.filter(item=>Array.isArray(item)&&item.length===128)
    :(savedDescriptor?[savedDescriptor]:[]);
  if(!savedDescriptor&&savedTemplates.length){
    savedDescriptor=savedTemplates[0];
  }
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
  if(modelsPromise) return modelsPromise;
  if(!window.faceapi) throw new Error("The face-matching library did not load. Refresh the page and try again.");
  modelsPromise=(async()=>{
    status("LOADING FACE MODELS · OPTIMIZED LOCAL MATCHING…");
    detectorOptions = new faceapi.TinyFaceDetectorOptions({inputSize:FACE_DETECTOR_SIZE,scoreThreshold:0.55});
    const nets=[
      faceapi.nets.tinyFaceDetector,
      faceapi.nets.faceLandmark68TinyNet,
      faceapi.nets.faceRecognitionNet
    ];
    await Promise.all(nets.map(net=>net.isLoaded?Promise.resolve():net.loadFromUri(MODEL_URL)));
    modelsReady=true;
  })();
  try {
    await modelsPromise;
  } catch(error) {
    modelsPromise=null;
    throw error;
  }
}
async function startCamera() {
  if(cameraStream) return;
  if(!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera access requires HTTPS and a supported browser.");
  }
  status("REQUESTING CAMERA PERMISSION…");
  cameraStream=await navigator.mediaDevices.getUserMedia({
    audio:false,
    video:{facingMode:{ideal:"user"},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}}
  });
  video.srcObject=cameraStream;
  await video.play();
  status("CAMERA READY · FAST LOCAL FACE CHECK ACTIVE…");
}
async function detectOneFace() {
  if(!modelsReady || video.readyState<2 || !video.videoWidth) return null;
  const detections=await faceapi
    .detectAllFaces(video,detectorOptions || new faceapi.TinyFaceDetectorOptions({inputSize:FACE_DETECTOR_SIZE,scoreThreshold:0.55}))
    .withFaceLandmarks(true)
    .withFaceDescriptors();
  if(detections.length!==1) return {count:detections.length};
  const item=detections[0];
  const box=item.detection.box;
  const eyes=inspectEyes(item.landmarks,box);
  return {
    count:1,
    descriptor:item.descriptor,
    box,
    score:item.detection.score,
    eyes
  };
}
function pointDistance(a,b) {
  return Math.hypot(a.x-b.x,a.y-b.y);
}
function measureEye(points,faceBox) {
  if(!Array.isArray(points)||points.length!==6||points.some(point=>!Number.isFinite(point?.x)||!Number.isFinite(point?.y))) {
    return {visible:false,open:false,ear:0,centerX:0};
  }
  const width=pointDistance(points[0],points[3]);
  if(!width) return {visible:false,open:false,ear:0,centerX:0};
  const ear=(pointDistance(points[1],points[5])+pointDistance(points[2],points[4]))/(2*width);
  const centerX=points.reduce((sum,point)=>sum+point.x,0)/points.length;
  const centerY=points.reduce((sum,point)=>sum+point.y,0)/points.length;
  const insideFrame=points.every(point=>point.x>=0&&point.y>=0&&point.x<=video.videoWidth&&point.y<=video.videoHeight);
  const insideFace=points.every(point=>
    point.x>=faceBox.x-faceBox.width*0.08&&
    point.x<=faceBox.x+faceBox.width*1.08&&
    point.y>=faceBox.y-faceBox.height*0.08&&
    point.y<=faceBox.y+faceBox.height*0.58
  );
  const visible=insideFrame&&insideFace&&width>=faceBox.width*0.035&&width<=faceBox.width*0.34;
  return {visible,open:visible&&ear>=EYE_OPEN_EAR_MIN,ear,centerX,centerY};
}
function inspectEyes(landmarks,faceBox) {
  const positions=landmarks?.positions||[];
  if(positions.length<48||!faceBox) return {visible:false,open:false};
  const left=measureEye(positions.slice(36,42),faceBox);
  const right=measureEye(positions.slice(42,48),faceBox);
  const separated=left.visible&&right.visible&&Math.abs(left.centerX-right.centerX)>=faceBox.width*0.12;
  return {
    visible:Boolean(separated),
    open:Boolean(separated&&left.open&&right.open),
    leftEar:left.ear,
    rightEar:right.ear
  };
}
async function warmUpFaceDetection() {
  // Run one real camera frame through the models while they are fresh.
  // Reuse its result as the first scan so warm-up does not add a wasted scan.
  const deadline=Date.now()+1200;
  while(video.readyState<2 && Date.now()<deadline) await delay(60);
  if(video.readyState>=2 && video.videoWidth) {
    status("CAMERA READY · OPTIMIZING FIRST FACE SCAN…");
    prefetchedDetection=await detectOneFace();
  }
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
function frameQuality(result) {
  if(!result || result.count!==1) return {ok:false,message:"Keep only one face in the camera frame."};
  const box=result.box;
  const width=video.videoWidth,height=video.videoHeight;
  if(!box||!width||!height) return {ok:false,message:"Camera is still focusing. Hold still for a moment."};
  if(result.score<0.55) return {ok:false,message:"Face not clear yet. Move into better light and face the camera."};
  if(!result.eyes?.visible) return {ok:false,message:"Both eyes are not clearly visible. Face the camera and move hair or objects away from your eyes."};
  if(!result.eyes.open) return {ok:false,message:"Please open both eyes and look towards the camera."};
  if(box.width<width*0.18 || box.height<height*0.20)
    return {ok:false,message:"Move a little closer so your face fills more of the frame."};
  const cx=(box.x+box.width/2)/width;
  const cy=(box.y+box.height/2)/height;
  if(cx<0.18||cx>0.82||cy<0.16||cy>0.86)
    return {ok:false,message:"Centre your face inside the camera guide."};
  try{
    if(qualityContext){
      qualityContext.drawImage(video,0,0,qualityCanvas.width,qualityCanvas.height);
      const pixels=qualityContext.getImageData(0,0,qualityCanvas.width,qualityCanvas.height).data;
      let total=0;
      for(let i=0;i<pixels.length;i+=4){
        total+=0.2126*pixels[i]+0.7152*pixels[i+1]+0.0722*pixels[i+2];
      }
      const brightness=total/(pixels.length/4);
      if(brightness<34)return {ok:false,message:"The camera looks too dark. Turn on a light in front of you."};
      if(brightness>232)return {ok:false,message:"The image is too bright. Avoid strong light directly behind you."};
    }
  }catch(_){}
  return {ok:true,message:"Face position and lighting look good."};
}
function averageDescriptors(samples) {
  if(!samples.length)throw new Error("No face samples were captured.");
  return samples[0].map((_,index)=>samples.reduce((sum,row)=>sum+row[index],0)/samples.length);
}
function profileDistance(descriptor) {
  const candidates=(savedTemplates.length?savedTemplates:(savedDescriptor?[savedDescriptor]:[]))
    .map(item=>descriptorDistance(item,descriptor)).filter(Number.isFinite).sort((a,b)=>a-b);
  if(!candidates.length)return Infinity;
  const closest=candidates.slice(0,Math.min(2,candidates.length));
  return closest.reduce((sum,value)=>sum+value,0)/closest.length;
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
  const verifiedIn = faceCheckStartedAt ? Math.max(0,Math.round((Date.now()-faceCheckStartedAt)/100)/10) : null;
  status("FACE VERIFIED"+(verifiedIn===null?"":" IN "+verifiedIn+"s")+" · OPENING THURSDAY");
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
    const result=prefetchedDetection!==null
      ?(prefetchedDetection===false?null:prefetchedDetection)
      :await detectOneFace();
    prefetchedDetection=false;
    if(!result) {
      status("CAMERA STARTING · POSITION YOUR FACE IN THE GUIDE…");
      matchStreak=0;
    } else if(result.count===0) {
      status("NO FACE FOUND · LOOK TOWARDS THE CAMERA.");
      matchStreak=0;
    } else if(result.count>1) {
      status("MORE THAN ONE FACE FOUND · PLEASE SCAN ALONE.");
      matchStreak=0;
    } else {
      const quality=frameQuality(result);
      if(!quality.ok){
        status(quality.message);
        matchStreak=0;
      }else{
        const distance=profileDistance(result.descriptor);
        if(distance<=MATCH_LIMIT){
          matchStreak++;
          status(matchStreak>=REQUIRED_MATCH_FRAMES
            ?"FACE + EYES VERIFIED · OPENING THURSDAY…"
            :"FACE + EYES FOUND · CHECKING CONSISTENCY "+matchStreak+"/"+REQUIRED_MATCH_FRAMES);
          if(matchStreak>=REQUIRED_MATCH_FRAMES){
            scanBusy=false;
            await unlock();
            return;
          }
        }else{
          matchStreak=0;
          status("THAT FACE DIDN'T MATCH THE SAVED PROFILE. TRY AGAIN IN GOOD LIGHT.");
          setButtons({retry:true,reset:true});
        }
      }
    }
  }catch(error){
    matchStreak=0;
    status(error.message || "Face check failed. Please try again.",true);
  }finally{
    scanBusy=false;
    if(cameraStream && savedDescriptor && !isEnrolling && !gate.hidden){
      scanTimer=window.setTimeout(scanLoop,SCAN_INTERVAL_MS);
    }
  }
}
async function beginEnrollment() {
  if(!cameraStream) await startCamera();
  isEnrolling=true;
  setButtons();
  status("ENROLLING · KEEP BOTH EYES OPEN, VISIBLE AND YOUR FACE CENTRED…");
  const samples=[];
  try{
    for(let i=0;i<ENROLL_SAMPLE_COUNT;i++){
      await delay(ENROLL_SAMPLE_DELAY_MS);
      const result=await detectOneFace();
      if(!result || result.count!==1){
        throw new Error(result?.count>1
          ?"Only one face should be visible during enrolment."
          :"No clear face found. Centre your face and improve the lighting.");
      }
      const quality=frameQuality(result);
      if(!quality.ok)throw new Error(quality.message+" Then select Register again.");
      samples.push(Array.from(result.descriptor));
      status("ENROLLING YOUR FACE · SAMPLE "+(i+1)+"/"+ENROLL_SAMPLE_COUNT);
    }
    const average=averageDescriptors(samples);
    const deviations=samples.map(sample=>descriptorDistance(average,sample)).sort((a,b)=>a-b);
    const medianDeviation=deviations[Math.floor(deviations.length/2)];
    if(medianDeviation>0.48)
      throw new Error("Your face changed too much between samples. Keep your head facing the camera and enrol again.");
    // Keep a few local templates to handle small natural changes in expression and angle.
    const templates=samples.filter((_,index)=>index%2===0);
    await writeProfile(average,templates);
    savedDescriptor=average;
    savedTemplates=templates;
    isEnrolling=false;
    matchStreak=0;
    status("FACE PROFILE SAVED ON THIS DEVICE · VERIFYING MATCH…");
    setButtons({reset:true});
    scanLoop();
  }catch(error){
    isEnrolling=false;
    status(error.message || "Face enrolment failed. Please try again.",true);
    setButtons({enroll:true,retry:true,reset:Boolean(savedDescriptor)});
  }
}
async function startOrRetry() {
  faceCheckStartedAt=Date.now();
  $("cameraButton").disabled=true;
  $("retryFace").disabled=true;
  try {
    await Promise.all([loadModels(),startCamera()]);
    await warmUpFaceDetection();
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
    if(!savedDescriptor) restoreProfile(await readProfile());
    await startOrRetry();
  } catch(error) {
    status(error.message || "Could not reopen the face check.",true);
    setButtons({camera:true,enroll:!savedDescriptor,reset:Boolean(savedDescriptor)});
  }
}
async function boot() {
  status("STARTING LOCAL FACE CHECK…");
  try {
    restoreProfile(await readProfile());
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
    savedTemplates=[];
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