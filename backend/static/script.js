(() => {
"use strict";
const $ = id => document.getElementById(id);
const cfg = window.THURSDAY_CONFIG || {};
const providerNames = {grok:"GROK · xAI",groq:"GROQ",openrouter:"OPENROUTER",nvidia:"NVIDIA",ollama:"OLLAMA"};
const MODEL_PREFERENCES_KEY = "thursday.ai.model-preferences.v1";
const fallbackModels = {
  grok:"grok-4.7",
  groq:"openai/gpt-oss-120b",
  openrouter:"meta-llama/llama-3.3-70b-instruct",
  nvidia:"deepseek-ai/deepseek-v4-flash"
};
const modelPreferences = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(MODEL_PREFERENCES_KEY) || "{}");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch (_) { return {}; }
})();
let providerStatus = {}, messages = [], apiOnline = false, busy = false;
let speakingEnabled = true, voiceSessionActive = false, recognition = null, listening = false;
let supabaseClient = null;
let uploadedDatasets = [];

function setState(state,label){
  document.body.dataset.state=state;
  if($("coreState"))$("coreState").textContent=label||state.toUpperCase();
  if($("orbStateLabel"))$("orbStateLabel").textContent=(label||state).toUpperCase();
}
function clock(){
  const now=new Date();
  if($("clockTime"))$("clockTime").textContent=now.toLocaleTimeString([],{hour12:false});
  const hour=now.getHours();
  const identityName=window.THURSDAY_IDENTITY?.displayName;
  if($("greetingText"))$("greetingText").textContent=identityName?`Welcome home, ${identityName}.`:hour<12?"Good morning.":hour<17?"Good afternoon.":"Good evening.";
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
function speakText(text,force=false){
  if((!speakingEnabled&&!force)||!("speechSynthesis" in window))return;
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
function defaultModelFor(provider){
  return String(providerStatus[provider]?.model || fallbackModels[provider] || "").trim();
}
function syncModelControl(){
  const input=$("modelSelect"), selector=$("providerSelect");
  if(!input||!selector)return;
  const provider=selector.value;
  const defaultModel=defaultModelFor(provider);
  const saved=typeof modelPreferences[provider]==="string"?modelPreferences[provider]:"";
  input.value=saved||defaultModel;
  input.placeholder=defaultModel||"Enter a model ID";
  input.title="Model ID for "+(providerNames[provider]||provider)+". Leave the provider default unchanged or enter another model ID supported by that provider.";
  const suggestions=$("modelSuggestions");
  if(suggestions){
    suggestions.replaceChildren();
    if(defaultModel){
      const option=document.createElement("option");
      option.value=defaultModel;
      suggestions.append(option);
    }
  }
}
function saveModelPreference(){
  const input=$("modelSelect"), selector=$("providerSelect");
  if(!input||!selector)return;
  const provider=selector.value;
  const value=input.value.trim();
  if(value && value!==defaultModelFor(provider))modelPreferences[provider]=value;
  else delete modelPreferences[provider];
  try{localStorage.setItem(MODEL_PREFERENCES_KEY,JSON.stringify(modelPreferences));}catch(_){}
}
function renderProviderStatus(){
  const list=$("providerStatusList");
  if(list){
    list.replaceChildren();
    Object.entries(providerStatus).forEach(([key,value])=>{
      const pill=document.createElement("span");
      pill.className="provider-pill "+(value?.configured?"ready":"missing");
      pill.textContent=providerNames[key]||key.toUpperCase();
      pill.title=value?.localOnly?"Local model route; it is not available through the hosted gateway.":value?.configured?"Provider key is stored server-side. A real request verifies provider authentication.":"No provider key is configured server-side.";
      list.append(pill);
    });
  }
  const ready=Object.entries(providerStatus).filter(([key,value])=>key!=="ollama"&&value?.configured).length;
  if($("providerSummary"))$("providerSummary").textContent=apiOnline?ready+" REMOTE ROUTES CONFIGURED":"NOT REACHABLE";
  if($("apiStatus"))$("apiStatus").textContent=apiOnline?"CONNECTED":"NOT CONNECTED";
  if($("apiDetail")&&apiOnline)$("apiDetail").textContent="Supabase Edge Function is responding. Provider keys stay on the server.";
  if($("connectionLabel"))$("connectionLabel").textContent=apiOnline?"CLOUD AI CONNECTED":"CLOUD AI OFFLINE";
  if($("railConnectionText"))$("railConnectionText").textContent=apiOnline?"AI + CLOUD ONLINE":"LOCAL SESSION";
}
async function checkStatus(){
  const client=await (window.THURSDAY_SUPABASE_READY||Promise.resolve(null));
  if(!client){
    apiOnline=false;providerStatus={};renderProviderStatus();
    if($("greetingSub"))$("greetingSub").textContent="The THURSDAY cloud session is not ready yet. Check the Supabase connection status below.";
    return;
  }
  try{
    const {data,error}=await client.functions.invoke("thursday-ai",{body:{action:"status"}});
    if(error){
      let detail=error.message||"The AI gateway could not be reached.";
      try{const body=await error.context?.json?.();if(body?.error)detail=body.error;}catch(_){}
      throw new Error(detail);
    }
    if(!data?.ok)throw new Error(data?.error||"The AI gateway returned an unexpected status.");
    providerStatus=data.providers||{};apiOnline=true;
    syncModelControl();
    if($("greetingSub"))$("greetingSub").textContent="I'm connected. What would you like to work on?";
  }catch(error){
    apiOnline=false;providerStatus={}; 
    if($("greetingSub"))$("greetingSub").textContent="Your cloud session is ready, but the THURSDAY AI gateway is not deployed or responding.";
    if($("apiDetail"))$("apiDetail").textContent=String(error.message||"AI gateway unavailable.")+" · Check the Supabase AI deployment.";
  }
  renderProviderStatus();
}
async function getCalendarContext(){
  const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||"Asia/Kolkata";
  let rawEvents=[];
  try{
    if(window.THURSDAY_CALENDAR?.refresh)await window.THURSDAY_CALENDAR.refresh();
    if(window.THURSDAY_CALENDAR?.getEvents)rawEvents=window.THURSDAY_CALENDAR.getEvents();
  }catch(error){console.warn("THURSDAY calendar context:",error?.message||error);}
  const nowDate=new Date();
  const todayStart=new Date(nowDate.getFullYear(),nowDate.getMonth(),nowDate.getDate());
  const tomorrowStart=new Date(nowDate.getFullYear(),nowDate.getMonth(),nowDate.getDate()+1);
  const dateKey=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
  const normalized=rawEvents.filter(event=>{
    const start=new Date(event.startAt).getTime(),end=new Date(event.endAt).getTime();
    return Number.isFinite(start)&&Number.isFinite(end)&&end>=start;
  }).map(event=>({
    title:String(event.title||"").slice(0,120),
    startAt:String(event.startAt||""),
    endAt:String(event.endAt||""),
    allDay:!!event.allDay,
    category:String(event.category||"personal"),
    reminderMinutes:Number(event.reminderMinutes)||0,
    notes:String(event.notes||"").slice(0,240)
  }));
  const todayEvents=normalized.filter(event=>{
    const start=new Date(event.startAt),end=new Date(event.endAt);
    return start<tomorrowStart&&end>=todayStart;
  }).slice(0,80);
  const now=nowDate.getTime();
  const events=normalized.filter(event=>{
    const start=new Date(event.startAt).getTime(),end=new Date(event.endAt).getTime();
    return end>=now-30*86400000&&start<=now+370*86400000;
  }).slice(0,80);
  return {
    calendar:"THURSDAY app calendar",
    todayDate:dateKey(nowDate),
    now:nowDate.toISOString(),
    timeZone:timezone,
    todayEvents,
    events
  };
}
function parseCalendarAction(reply){
  const marker="THURSDAY_CALENDAR_ACTION:";
  const position=reply.indexOf(marker);
  if(position<0)return null;
  const payload=reply.slice(position+marker.length).trim();
  const first=payload.indexOf("{"),last=payload.lastIndexOf("}");
  if(first<0||last<=first)throw new Error("THURSDAY returned an incomplete calendar action. Please ask again.");
  try{return JSON.parse(payload.slice(first,last+1));}
  catch(_){throw new Error("THURSDAY could not read the calendar action. Please rephrase the request.");}
}

function parseCsvRows(text){
  const rows=[];let row=[],value="",quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'&&quoted&&text[i+1]==='"'){value+='"';i++;}
    else if(c==='"')quoted=!quoted;
    else if(c===","&&!quoted){row.push(value);value="";}
    else if((c==="\n"||c==="\r")&&!quoted){
      if(c==="\r"&&text[i+1]==="\n")i++;
      row.push(value);value="";
      if(row.some(cell=>cell.trim()!==""))rows.push(row);
      row=[];
    }else value+=c;
  }
  row.push(value);if(row.some(cell=>cell.trim()!==""))rows.push(row);
  return rows;
}
function summarizeCsvFile(file,text){
  const rows=parseCsvRows(text);
  if(rows.length<2)throw new Error("The CSV needs a header row and at least one data row.");
  const headers=rows[0].map((h,i)=>(h.trim()||"column_"+(i+1)).slice(0,100));
  if(headers.length>100)throw new Error("This CSV has more than 100 columns.");
  const body=rows.slice(1);
  if(body.length>100000)throw new Error("This starter upload supports up to 100,000 data rows per CSV.");
  const columns=headers.map((name,index)=>{
    const vals=body.map(row=>(row[index]??"").trim());
    const nonempty=vals.filter(v=>v!=="");
    const nums=nonempty.map(Number);
    const numeric=nonempty.length>0&&nums.every(Number.isFinite);
    const stats=numeric?(()=>{
      const sorted=[...nums].sort((a,b)=>a-b);
      const sum=nums.reduce((a,b)=>a+b,0);
      const q=p=>sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*p))];
      return {count:nums.length,mean:Number((sum/nums.length).toFixed(4)),min:sorted[0],max:sorted[sorted.length-1],median:q(.5)};
    })():null;
    return {name,nonEmpty:nonempty.length,missing:body.length-nonempty.length,numeric,stats};
  });
  const sample=body.slice(0,8).map(row=>headers.map((_,i)=>(row[i]??"").slice(0,180)));
  const summary=[
    "CSV FILE: "+file.name,
    "DATA ROWS: "+body.length,
    "COLUMNS: "+headers.length,
    "COLUMN SUMMARY:",
    ...columns.map(c=>"- "+c.name+": "+(c.numeric?"numeric":"text/date")+", missing="+c.missing+(c.stats?", mean="+c.stats.mean+", min="+c.stats.min+", max="+c.stats.max+", median="+c.stats.median:"")),
    "SAMPLE ROWS (first "+sample.length+"):",
    JSON.stringify({headers,rows:sample})
  ].join("\n");
  return {fileName:file.name,summary:summary.slice(0,7000)};
}
function renderDatasetStatus(){
  const label=$("datasetAttachStatus"),clear=$("clearDatasetBtn");
  if(!label||!clear)return;
  label.textContent=uploadedDatasets.length
    ?uploadedDatasets.length+" CSV FILE"+(uploadedDatasets.length===1?"":"S")+" READY"
    :"NO DATASET ATTACHED";
  clear.hidden=!uploadedDatasets.length;
}
function initCsvAttachments(){
  const input=$("datasetCsvInput"),clear=$("clearDatasetBtn");
  if(!input||!clear)return;
  input.addEventListener("change",async()=>{
    const files=Array.from(input.files||[]);
    if(!files.length)return;
    try{
      const incoming=[];
      for(const file of files.slice(0,3)){
        if(file.size>5*1024*1024)throw new Error(file.name+" exceeds the 5 MB per-file limit.");
        const text=await file.text();
        incoming.push(summarizeCsvFile(file,text));
      }
      uploadedDatasets=incoming;
      renderDatasetStatus();
      if($("micHint"))$("micHint").textContent="CSV DATA READY · "+uploadedDatasets.length+" FILE(S) WILL BE INCLUDED WITH YOUR NEXT QUESTION";
    }catch(error){
      addMessage("assistant","I couldn't attach that CSV: "+error.message,true);
    }finally{input.value="";}
  });
  clear.addEventListener("click",()=>{
    uploadedDatasets=[];
    renderDatasetStatus();
    if($("micHint"))$("micHint").textContent="CSV ATTACHMENTS REMOVED";
  });
  renderDatasetStatus();
}

async function sendMessage(content){
  if(!content||busy)return;
  if(!supabaseClient||!apiOnline){
    addMessage("assistant","THURSDAY's cloud AI gateway is not connected yet. Check the System connections panel.",true);
    return;
  }
  const provider=$("providerSelect").value;
  if(!providerStatus[provider]?.configured){
    addMessage("assistant",provider==="ollama"?"Ollama is a local-only model and has not been bridged to this hosted website.":"This provider's private API key is not configured in the THURSDAY Supabase function.",true);
    return;
  }
  const model=($("modelSelect")?.value||"").trim()||providerStatus[provider]?.model||"";
  if(model && !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(model)){
    addMessage("assistant","That model ID contains unsupported characters. Use the model ID shown by your selected provider, Boss.",true);
    return;
  }
  saveModelPreference();
  busy=true;$("sendButton").disabled=true;
  messages.push({role:"user",content});addMessage("user",content);refreshCount();setState("thinking","THINKING");
  const waiting=addMessage("assistant","Thinking…");
  try{
    const calendarContext=await getCalendarContext();
    const {data,error}=await supabaseClient.functions.invoke("thursday-ai",{
      body:{action:"chat",provider,model,messages:messages.slice(-60),calendarContext,datasetContext:uploadedDatasets}
    });
    if(error){
      let detail=error.message||"AI request failed.";
      try{const body=await error.context?.json?.();if(body?.error)detail=body.error;}catch(_){}
      throw new Error(detail);
    }
    if(!data?.ok)throw new Error(data?.error||"The AI provider returned an unexpected response.");
    waiting.remove();
    let reply=String(data.reply||"The provider returned an empty response.");
    const action=parseCalendarAction(reply);
    if(action){
      reply=reply.slice(0,reply.indexOf("THURSDAY_CALENDAR_ACTION:")).trim();
      if(!window.THURSDAY_CALENDAR?.createEventFromAssistant)throw new Error("The THURSDAY calendar is not ready yet. Open Calendar and try again.");
      const result=await window.THURSDAY_CALENDAR.createEventFromAssistant(action);
      if(result.conflicts?.length){
        const conflictList=result.conflicts.slice(0,3).map(item=>item.title).join(", ");
        reply="I found a calendar conflict with "+conflictList+". I haven't added the new block. Choose another time or date, Boss.";
      }else if(result.success){
        const when=result.event.allDay
          ?new Date(result.event.startAt).toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"})+(result.event.startAt.slice(0,10)!==result.event.endAt.slice(0,10)?" to "+new Date(result.event.endAt).toLocaleDateString([],{month:"long",day:"numeric"}):" · all day")
          :new Date(result.event.startAt).toLocaleString([],{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
        const reminder=result.event.reminderMinutes?" Reminder set for "+result.event.reminderMinutes+" minutes before.":"";
        reply="Done, Boss. I've added "+result.event.title+" to your calendar for "+when+"."+reminder+" Open Calendar to review it.";
      }else{
        reply="I couldn't add that calendar block: "+(result.error||"please check the date and time")+".";
      }
    }
    messages.push({role:"assistant",content:reply});addMessage("assistant",reply);refreshCount();
    if($("micHint")&&data.model)$("micHint").textContent="MODEL · "+String(data.model).slice(0,100);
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
initCsvAttachments();
$("commandForm").addEventListener("submit",event=>{event.preventDefault();const value=$("messageInput").value.trim();if(!value)return;$("messageInput").value="";sendMessage(value);});
$("messageInput").addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();$("commandForm").requestSubmit();}});
$("clearBtn").addEventListener("click",()=>{
  messages=[];stopSpeech();
  $("chat").innerHTML='<div class="welcome-message"><span class="message-mark"><img src="static/thursday-icon.svg" alt="THURSDAY"></span><div><strong>New session.</strong><p>All clear. What shall we work on next?</p><small>YOUR CONVERSATION STAYS IN THIS BROWSER SESSION</small></div></div>';
  refreshCount();
});
$("speakToggle").addEventListener("click",()=>{
  speakingEnabled=!speakingEnabled;$("speakToggle").classList.toggle("active",speakingEnabled);
  $("speakToggle").setAttribute("aria-pressed",String(speakingEnabled));$("speakToggle").setAttribute("aria-checked",String(speakingEnabled));if(!speakingEnabled)stopSpeech();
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
$("refreshSystems").addEventListener("click",()=>{checkStatus();});
$("providerSelect").addEventListener("change",syncModelControl);
$("modelSelect").addEventListener("change",saveModelPreference);
syncModelControl();
async function initSupabase(){
  const gatedClient=await (window.THURSDAY_AUTH_READY||Promise.resolve(null));
  if(!gatedClient){
    $("supabaseStatus").textContent="LOCKED";
    $("supabaseDetail").textContent="Authenticate with your THURSDAY passkey to open this workspace.";
    window.THURSDAY_SUPABASE_READY=Promise.resolve(null);
    return null;
  }
  supabaseClient=gatedClient;
  window.THURSDAY_SUPABASE_CLIENT=supabaseClient;
  window.THURSDAY_SUPABASE_READY=Promise.resolve(supabaseClient);
  $("supabaseStatus").textContent="CONNECTED";
  $("supabaseDetail").textContent="Passkey-authenticated THURSDAY workspace. Cloud data remains protected by Supabase Auth and RLS.";
  $("railConnectionText").textContent="SECURE CLOUD SESSION";
  return supabaseClient;
}
let welcomeSpokenForUnlock=false;
window.addEventListener("thursday:unlocked",()=>{
  welcomeSpokenForUnlock=true;
  window.setTimeout(()=>speakText("Welcome home, Boss. THURSDAY is ready. What shall we work on today?",true),250);
});
window.addEventListener("thursday:locked",()=>{welcomeSpokenForUnlock=false;});
if(window.THURSDAY_UNLOCKED&&!welcomeSpokenForUnlock){
  welcomeSpokenForUnlock=true;
  window.setTimeout(()=>speakText("Welcome home, Boss. THURSDAY is ready. What shall we work on today?",true),450);
}
clock();window.setInterval(clock,1000);
window.THURSDAY_SUPABASE_READY=initSupabase();
window.THURSDAY_SUPABASE_READY.then(()=>checkStatus()).catch(()=>checkStatus());
window.setInterval(checkStatus,60000);
window.addEventListener("online",checkStatus);
window.addEventListener("offline",()=>{apiOnline=false;renderProviderStatus();});
})();
