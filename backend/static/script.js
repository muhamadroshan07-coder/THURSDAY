(() => {
"use strict";
const $ = id => document.getElementById(id);
const cfg = window.THURSDAY_CONFIG || {};
const onPages = location.hostname.endsWith("github.io");
const API_BASE = String(cfg.apiBaseUrl || (onPages ? "" : location.origin)).trim().replace(/\/$/, "");
const providerNames = {groq:"GROQ",openrouter:"OPENROUTER",nvidia:"NVIDIA",ollama:"OLLAMA"};
let providerStatus = {}, messages = [], apiOnline = false, busy = false;
let speakingEnabled = true, voiceSessionActive = false, recognition = null, listening = false;
let supabaseClient = null;

function setState(state,label){
  document.body.dataset.state=state;
  if($("coreState"))$("coreState").textContent=label||state.toUpperCase();
  if($("orbStateLabel"))$("orbStateLabel").textContent=(label||state).toUpperCase();
}
function clock(){
  const now=new Date();
  if($("clockTime"))$("clockTime").textContent=now.toLocaleTimeString([],{hour12:false});
  const hour=now.getHours();
  if($("greetingText"))$("greetingText").textContent=hour<12?"Good morning.":hour<17?"Good afternoon.":"Good evening.";
}
function addMessage(role,text,error=false){
  const chat=$("chat"),welcome=chat.querySelector(".welcome-message");
  if(welcome)welcome.remove();
  const row=document.createElement("div");row.className="message-row "+role+(error?" error":"");
  const avatar=document.createElement("span");avatar.className="message-avatar "+(role==="assistant"?"assistant-avatar":"user-avatar");
  if(role==="assistant"){const img=document.createElement("img");img.src="static/thursday-icon.svg";img.alt="THURSDAY";avatar.append(img);}
  else avatar.textContent="YOU";
  const bubble=document.createElement("div");bubble.className="message-bubble";bubble.textContent=text;
  row.append(avatar,bubble);chat.append(row);
  if(role==="assistant"&&!error){
    const tools=document.createElement("div");tools.className="message-tools";
    const play=document.createElement("button");play.type="button";play.textContent="▶ PLAY";play.addEventListener("click",()=>speakText(text));
    const copy=document.createElement("button");copy.type="button";copy.textContent="COPY";copy.addEventListener("click",()=>navigator.clipboard?.writeText(text));
    tools.append(play,copy);chat.append(tools);
  }
  chat.scrollTop=chat.scrollHeight;
  return row;
}
function refreshCount(){if($("messageCounter"))$("messageCounter").textContent=messages.length+" MESSAGES";}
function speakText(text){
  if(!speakingEnabled||!("speechSynthesis" in window))return;
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.rate=.96;utterance.pitch=1;utterance.volume=1;
  const voices=window.speechSynthesis.getVoices();
  const voice=voices.find(v=>/^en-GB/i.test(v.lang)&&/sonia|daniel|kate|natural|premium|enhanced/i.test(v.name))||
    voices.find(v=>/^en-GB/i.test(v.lang))||voices.find(v=>/^en-IN/i.test(v.lang));
  if(voice)utterance.voice=voice;
  utterance.onstart=()=>{setState("speaking","SPEAKING");if($("voiceState"))$("voiceState").textContent="SPEAKING";if($("stopSpeakingBtn"))$("stopSpeakingBtn").disabled=false;};
  const finish=()=>{if($("stopSpeakingBtn"))$("stopSpeakingBtn").disabled=true;if(voiceSessionActive){setState("listening","LISTENING");if($("voiceState"))$("voiceState").textContent="LISTENING";window.setTimeout(resumeVoice,450);}else{setState("idle","READY");if($("voiceState"))$("voiceState").textContent="VOICE STANDBY";}};
  utterance.onend=finish;utterance.onerror=finish;window.speechSynthesis.speak(utterance);
}
function stopSpeech(){
  if("speechSynthesis" in window)window.speechSynthesis.cancel();
  if($("stopSpeakingBtn"))$("stopSpeakingBtn").disabled=true;
  setState(voiceSessionActive?"listening":"idle",voiceSessionActive?"LISTENING":"READY");
}
function renderProviderStatus(){
  const list=$("providerStatusList");
  if(list){
    list.replaceChildren();
    Object.entries(providerStatus).forEach(([key,value])=>{
      const pill=document.createElement("span");
      pill.className="provider-pill "+(value?.configured?"ready":"missing");
      pill.textContent=providerNames[key]||key.toUpperCase();
      pill.title=value?.configured?"Key/configuration is present on the backend":"No key/configuration reported by the backend";
      list.append(pill);
    });
  }
  const ready=Object.values(providerStatus).filter(p=>p?.configured).length;
  if($("providerSummary"))$("providerSummary").textContent=apiOnline?ready+" ROUTES CONFIGURED":"NOT REACHABLE";
  if($("apiStatus"))$("apiStatus").textContent=apiOnline?"CONNECTED":"NOT CONNECTED";
  if($("apiDetail")&&apiOnline)$("apiDetail").textContent="Python API responded successfully at "+API_BASE;
  else if($("apiDetail")&&!API_BASE)$("apiDetail").textContent="Add THURSDAY_API_BASE_URL to the Pages build and deploy the Python backend separately.";
  if($("connectionLabel"))$("connectionLabel").textContent=apiOnline?"SYSTEM CONNECTED":(API_BASE?"API OFFLINE":"WEBSITE ONLY");
  if($("railConnectionText"))$("railConnectionText").textContent=apiOnline?"AI API ONLINE":"LOCAL SESSION";
}
async function checkStatus(){
  if(!API_BASE){
    apiOnline=false;providerStatus={};renderProviderStatus();
    if($("greetingSub"))$("greetingSub").textContent="The website is online. Connect the separate THURSDAY AI backend to start conversations.";
    return;
  }
  try{
    const response=await fetch(API_BASE+"/api/status",{headers:{Accept:"application/json"},cache:"no-store"});
    if(!response.ok)throw new Error("API returned HTTP "+response.status);
    const data=await response.json();
    providerStatus=data.providers||{};apiOnline=true;
    if($("greetingSub"))$("greetingSub").textContent="I'm connected. What would you like to work on?";
  }catch(error){
    apiOnline=false;providerStatus={};
    if($("greetingSub"))$("greetingSub").textContent="The website is open, but the AI backend is not responding.";
    if($("apiDetail"))$("apiDetail").textContent=String(error.message||"Could not reach the backend.")+" · Check backend URL, CORS and hosting status.";
  }
  renderProviderStatus();
}
async function sendMessage(content){
  if(!content||busy)return;
  if(!apiOnline){addMessage("assistant","AI chat is not connected yet. The website is hosted, but the separate Python API is not reachable.",true);return;}
  const provider=$("providerSelect").value;
  if(!providerStatus[provider]?.configured){addMessage("assistant",provider==="ollama"?"Ollama is a local model route and is not available from this hosted site.":"This provider has no API key configured on the Python backend.",true);return;}
  busy=true;$("sendButton").disabled=true;
  messages.push({role:"user",content});addMessage("user",content);refreshCount();setState("thinking","THINKING");
  const waiting=addMessage("assistant","Thinking…");
  try{
    const response=await fetch(API_BASE+"/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider,messages,model:null})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.detail||"Request failed ("+response.status+")");
    waiting.remove();
    const reply=String(data.reply||"The provider returned an empty response.");
    messages.push({role:"assistant",content:reply});addMessage("assistant",reply);refreshCount();
    if(data.provider&&providerNames[data.provider]&&data.provider!==provider&&$("micHint"))$("micHint").textContent="RESPONSE ROUTED THROUGH "+providerNames[data.provider];
    if(speakingEnabled)speakText(reply);else setState("idle","READY");
  }catch(error){
    waiting.remove();messages.pop();addMessage("assistant","I couldn't complete that request: "+error.message,true);refreshCount();setState("idle","READY");
  }finally{
    busy=false;$("sendButton").disabled=false;
    if(voiceSessionActive&&!window.speechSynthesis?.speaking)window.setTimeout(resumeVoice,400);
  }
}
function resumeVoice(){
  if(!voiceSessionActive||busy||listening||!recognition)return;
  if("speechSynthesis" in window&&window.speechSynthesis.speaking)return;
  try{recognition.start();}catch(_){}
}
function stopVoice(){
  voiceSessionActive=false;
  if(listening){try{recognition.stop();}catch(_){}}
  stopSpeech();
  if($("micButton")){$("micButton").classList.remove("listening","session-active");$("micButton").setAttribute("aria-pressed","false");$("micButton").querySelector(".mic-label").textContent="START VOICE SESSION";}
  if($("voiceState"))$("voiceState").textContent="VOICE STANDBY";
  if($("voiceWave"))$("voiceWave").classList.remove("active");
  if($("micHint"))$("micHint").textContent="VOICE SESSION ENDED";
  setState("idle","READY");
}
function toggleVoice(){
  if(!recognition){$("micHint").textContent="VOICE INPUT IS NOT SUPPORTED IN THIS BROWSER.";return;}
  if(voiceSessionActive){stopVoice();return;}
  voiceSessionActive=true;speakingEnabled=true;
  $("speakToggle").classList.add("active");$("speakToggle").setAttribute("aria-pressed","true");
  $("micButton").classList.add("session-active");$("micButton").setAttribute("aria-pressed","true");
  $("micButton").querySelector(".mic-label").textContent="END VOICE SESSION";
  $("voiceState").textContent="STARTING MICROPHONE";
  $("micHint").textContent="MICROPHONE REQUEST · SPEAK WHEN THE GLOBE SHOWS LISTENING";
  if("speechSynthesis" in window)window.speechSynthesis.cancel();
  try{recognition.start();}catch(error){voiceSessionActive=false;$("micHint").textContent="MICROPHONE IS ALREADY ACTIVE · TRY AGAIN";}
}
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SpeechRecognition){
  recognition=new SpeechRecognition();recognition.lang="en-IN";recognition.interimResults=true;recognition.continuous=true;
  recognition.onstart=()=>{
    listening=true;$("micButton").classList.add("listening","session-active");
    $("micButton").setAttribute("aria-pressed","true");$("voiceState").textContent="LISTENING";
    $("micHint").textContent="LISTENING · SPEAK NATURALLY · THURSDAY WILL REPLY";
    $("voiceWave").classList.add("active");setState("listening","LISTENING");
  };
  recognition.onresult=event=>{
    let finalText="",interim="";
    for(let i=event.resultIndex;i<event.results.length;i++){
      if(event.results[i].isFinal)finalText+=event.results[i][0].transcript;else interim+=event.results[i][0].transcript;
    }
    if(interim)$("micHint").textContent="HEARING · "+interim.slice(0,100);
    if(finalText.trim()){
      $("messageInput").value=finalText.trim();
      $("micHint").textContent=apiOnline?"SENDING YOUR MESSAGE TO THURSDAY…":"TRANSCRIPTION READY · BACKEND NOT CONNECTED, REVIEW AND SEND LATER";
      recognition.stop();
      if(apiOnline)$("commandForm").requestSubmit();else voiceSessionActive=false;
    }
  };
  recognition.onerror=event=>{
    if(event.error==="not-allowed"||event.error==="service-not-allowed"){
      voiceSessionActive=false;$("voiceState").textContent="VOICE STANDBY";
      $("micHint").textContent="MICROPHONE PERMISSION DENIED · ALLOW ACCESS IN YOUR BROWSER";
      setState("idle","READY");
    }else if(event.error!=="aborted"&&event.error!=="no-speech")$("micHint").textContent="VOICE INPUT ERROR · "+String(event.error||"TRY AGAIN").toUpperCase();
  };
  recognition.onend=()=>{
    listening=false;$("micButton").classList.remove("listening");$("voiceWave").classList.remove("active");
    if(voiceSessionActive&&!busy&&!("speechSynthesis" in window&&window.speechSynthesis.speaking)){
      $("micButton").classList.add("session-active");$("micButton").querySelector(".mic-label").textContent="END VOICE SESSION";
      $("voiceState").textContent="VOICE SESSION ACTIVE";window.setTimeout(resumeVoice,450);
    }else if(!voiceSessionActive){
      $("micButton").classList.remove("session-active");$("micButton").setAttribute("aria-pressed","false");
      $("micButton").querySelector(".mic-label").textContent="START VOICE SESSION";
      if($("voiceState").textContent!=="SPEAKING")$("voiceState").textContent="VOICE STANDBY";
      if(document.body.dataset.state==="listening")setState("idle","READY");
    }
  };
}else{$("micButton").disabled=true;$("micHint").textContent="VOICE INPUT REQUIRES A SUPPORTED BROWSER";}
$("micButton").addEventListener("click",toggleVoice);
$("voiceStatus").addEventListener("click",toggleVoice);
$("coreWrap").addEventListener("click",toggleVoice);
$("coreWrap").addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();toggleVoice();}});
$("commandForm").addEventListener("submit",event=>{event.preventDefault();const value=$("messageInput").value.trim();if(!value)return;$("messageInput").value="";sendMessage(value);});
$("messageInput").addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();$("commandForm").requestSubmit();}});
$("clearBtn").addEventListener("click",()=>{
  messages=[];stopSpeech();
  $("chat").innerHTML='<div class="welcome-message"><span class="message-mark"><img src="static/thursday-icon.svg" alt="THURSDAY"></span><div><strong>New session.</strong><p>All clear. What shall we work on next?</p><small>YOUR CONVERSATION STAYS IN THIS BROWSER SESSION</small></div></div>';
  refreshCount();
});
$("speakToggle").addEventListener("click",()=>{
  speakingEnabled=!speakingEnabled;$("speakToggle").classList.toggle("active",speakingEnabled);
  $("speakToggle").setAttribute("aria-pressed",String(speakingEnabled));if(!speakingEnabled)stopSpeech();
});
$("stopSpeakingBtn").addEventListener("click",stopSpeech);
$("greetingButton").addEventListener("click",()=>{
  const hour=new Date().getHours(),period=hour<12?"morning":hour<17?"afternoon":"evening";
  speakText("Hello. Good "+period+". THURSDAY is ready. What would you like to work on?");
});
document.querySelectorAll("[data-prompt]").forEach(button=>button.addEventListener("click",()=>sendMessage(button.dataset.prompt)));
document.querySelectorAll(".rail-link[data-view]").forEach(button=>button.addEventListener("click",()=>{
  document.querySelectorAll(".rail-link[data-view]").forEach(item=>item.classList.toggle("active",item===button));
  const view=button.dataset.view;
  if(view==="systems")$("systemsView").scrollIntoView({behavior:"smooth",block:"center"});
  else if(view==="conversation")$("conversationView").scrollIntoView({behavior:"smooth",block:"center"});
  else if(view==="home")window.scrollTo({top:0,behavior:"smooth"});
}));
$("refreshSystems").addEventListener("click",()=>{checkStatus();initSupabase();});
async function initSupabase(){
  if(!cfg.supabaseUrl||!cfg.supabasePublishableKey||!window.supabase?.createClient){
    $("supabaseStatus").textContent="NOT CONFIGURED";
    $("supabaseDetail").textContent="The Pages build did not receive the THURSDAY Supabase URL and publishable key.";
    window.THURSDAY_SUPABASE_READY=Promise.resolve(null);return null;
  }
  try{
    if(!supabaseClient)supabaseClient=window.supabase.createClient(cfg.supabaseUrl,cfg.supabasePublishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
    let result=await supabaseClient.auth.getSession(),session=result.data?.session;
    if(!session){
      const auth=await supabaseClient.auth.signInAnonymously();
      if(auth.error)throw auth.error;session=auth.data.session;
    }
    if(!session)throw new Error("Supabase did not return a session.");
    window.THURSDAY_SUPABASE_CLIENT=supabaseClient;
    window.THURSDAY_SUPABASE_READY=Promise.resolve(supabaseClient);
    $("supabaseStatus").textContent="CONNECTED";
    $("supabaseDetail").textContent="Authenticated THURSDAY session ready for RLS-protected calendar access.";
    $("railConnectionText").textContent=apiOnline?"AI API + CLOUD":"CLOUD SESSION";
    return supabaseClient;
  }catch(error){
    window.THURSDAY_SUPABASE_READY=Promise.resolve(null);
    $("supabaseStatus").textContent="SYNC ERROR";
    $("supabaseDetail").textContent=String(error.message||"Supabase connection failed.")+" · Check anonymous sign-in and RLS.";
    console.warn("THURSDAY Supabase:",error.message);return null;
  }
}
clock();window.setInterval(clock,1000);
checkStatus();window.setInterval(checkStatus,60000);
window.THURSDAY_SUPABASE_READY=initSupabase();
window.addEventListener("online",checkStatus);
window.addEventListener("offline",()=>{apiOnline=false;renderProviderStatus();});
})();
