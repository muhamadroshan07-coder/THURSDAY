(() => {
const $ = (id) => document.getElementById(id);
const API_BASE = (window.THURSDAY_API_BASE || (location.hostname === "muhamadroshan07-coder.github.io" ? "https://thursday-api-muhamadroshan07.onrender.com" : "")).replace(/\/$/, "");
const providerNames = {groq:"GROQ",openrouter:"OPENROUTER",nvidia:"NVIDIA",ollama:"OLLAMA"};
let providerStatus = {};
let messages = [];
let tasks = load("thursday.tasks", [
  {id:1,text:"Connect an AI provider",done:false},
  {id:2,text:"Review the THURSDAY workspace",done:false},
  {id:3,text:"Add first project reminder",done:false}
]);
let activityCount = 0;
let apiOnline = false;

function load(key,fallback){try{const v=localStorage.getItem(key);return v?JSON.parse(v):fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
function addLog(code,message){const log=$("activityLog");if(!log)return;const row=document.createElement("div");row.className="log-entry";const time=document.createElement("time");time.textContent=new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});const b=document.createElement("b");b.textContent=code;const p=document.createElement("p");p.textContent=message;row.append(time,b,p);log.prepend(row);while(log.children.length>7)log.lastElementChild.remove();activityCount++}
function updateClock(){const now=new Date();$("clockTime").textContent=now.toLocaleTimeString([],{hour12:false});$("clockDate").textContent=now.toLocaleDateString([],{weekday:"short",day:"2-digit",month:"short",year:"numeric"}).toUpperCase()+" · LOCAL";$("timezoneValue").textContent=Intl.DateTimeFormat().resolvedOptions().timeZone||"LOCAL";$("displayValue").textContent=window.innerWidth+" × "+window.innerHeight;$("footerTimezone").textContent=Intl.DateTimeFormat().resolvedOptions().timeZone||"LOCAL";const h=now.getHours();$("greetingText").textContent=h<12?"Good morning.":h<17?"Good afternoon.":"Good evening."}
function renderTasks(){const list=$("taskList");list.replaceChildren();tasks.forEach(task=>{const row=document.createElement("label");row.className="task-item"+(task.done?" done":"");const check=document.createElement("input");check.type="checkbox";check.checked=task.done;check.addEventListener("change",()=>{task.done=check.checked;save("thursday.tasks",tasks);renderTasks()});const span=document.createElement("span");span.textContent=task.text;const del=document.createElement("button");del.type="button";del.textContent="×";del.setAttribute("aria-label","Delete reminder");del.addEventListener("click",()=>{tasks=tasks.filter(t=>t.id!==task.id);save("thursday.tasks",tasks);renderTasks();addLog("TASK","Reminder removed.")});row.append(check,span,del);list.append(row)});const done=tasks.filter(t=>t.done).length;$("taskCount").textContent=String(tasks.length).padStart(2,"0");$("taskProgress").style.width=(tasks.length?done/tasks.length*100:0)+"%"}
$("taskForm").addEventListener("submit",e=>{e.preventDefault();const text=$("taskInput").value.trim();if(!text)return;tasks.push({id:Date.now(),text,done:false});save("thursday.tasks",tasks);$("taskInput").value="";renderTasks();addLog("TASK","New reminder added.")});
const note=$("workspaceNote");note.value=load("thursday.note","");$("noteCount").textContent=note.value.length+" / 3000";note.addEventListener("input",()=>{save("thursday.note",note.value);$("noteCount").textContent=note.value.length+" / 3000";$("noteStatus").textContent="SAVED"});
function setStatus(text,ok){$("statusText")?.replaceChildren(document.createTextNode(text));$("networkState").textContent=ok?"API LINKED":"LOCAL MODE";$("networkBadge").textContent=ok?"API ONLINE":"API OFFLINE";$("networkBadge").style.color=ok?"var(--accent)":"var(--warn)";$("systemStateText").textContent=ok?"API CONNECTION ACTIVE":"WAITING FOR API";$("coreSession").textContent=ok?"REMOTE API REACHABLE":"LOCAL SESSION ONLY"}
function renderProviders(){const list=$("providerList");list.querySelectorAll(".provider-row").forEach(row=>{const name=row.dataset.provider;const ready=!!providerStatus[name]?.configured;row.classList.toggle("ready",ready);row.classList.toggle("selected",name===$("providerSelect").value);row.querySelector(".provider-status").textContent=name==="ollama"?(ready?"LOCAL READY":"LOCAL ONLY"):ready?"READY":"KEY REQUIRED"});const count=Object.values(providerStatus).filter(x=>x?.configured).length;$("providerCount").textContent=count+" / 4 READY";const selected=providerStatus[$("providerSelect").value];$("chatBadge").textContent=selected?.configured?"UPLINK READY":"STANDBY";$("coreValue").textContent=selected?.configured?"ONLINE":"READY";$("coreCaption").textContent=selected?.configured?"PROVIDER AVAILABLE":"SELECT AN AI PROVIDER"}
async function checkStatus(){try{const response=await fetch(API_BASE+"/api/status",{method:"GET",headers:{Accept:"application/json"}});if(!response.ok)throw new Error("API returned "+response.status);const data=await response.json();providerStatus=data.providers||{};apiOnline=true;setStatus("API ONLINE",true);$("greetingSub").textContent="API is reachable. Choose a configured provider to begin.";addLog("API","Backend status received.");}catch{apiOnline=false;providerStatus={};setStatus("LOCAL ONLY",false);$("greetingSub").textContent="The dashboard is running. Hosted assistant API has not responded yet.";addLog("API","Backend is offline or not deployed. Dashboard remains available locally.");}renderProviders()}
function setProvider(name){$("providerSelect").value=name;renderProviders();const provider=providerStatus[name];$("coreValue").textContent=provider?.configured?"ONLINE":"READY";$("coreCaption").textContent=provider?.configured?"PROVIDER AVAILABLE":name==="ollama"?"LOCAL MAC CONNECTION":"PROVIDER KEY NEEDED";addLog("ROUTE",providerNames[name]+" selected.");}
$("providerSelect").addEventListener("change",()=>setProvider($("providerSelect").value));
$("providerList").addEventListener("click",e=>{const row=e.target.closest("[data-provider]");if(row)setProvider(row.dataset.provider)});
function appendMessage(role,content,extra=""){const welcome=$("chat").querySelector(".chat-welcome");if(welcome)welcome.remove();const el=document.createElement("div");el.className="message "+role+(extra?" "+extra:"");el.textContent=content;$("chat").append(el);$("chat").scrollTop=$("chat").scrollHeight;return el}
function refreshMessageCount(){$("messageCounter").textContent=messages.length+" MESSAGES THIS SESSION"}
$("clearBtn").addEventListener("click",()=>{messages=[];$("chat").innerHTML='<div class="chat-welcome"><strong>Session cleared.</strong><p>THURSDAY is ready for a new command.</p></div>';refreshMessageCount();addLog("COMMS","Conversation cleared from this browser session.")});
$("commandForm").addEventListener("submit",async e=>{e.preventDefault();const content=$("messageInput").value.trim();if(!content||$("sendButton").disabled)return;if(!apiOnline){appendMessage("assistant","The THURSDAY API is not reachable yet. The dashboard is available, but chat needs the Python backend deployed and its provider key configured.","error");addLog("COMMS","Message not sent: API offline.");return}const route=$("providerSelect").value;if(!providerStatus[route]?.configured){appendMessage("assistant",route==="ollama"?"Ollama is a local Mac service. This hosted page cannot reach your Mac's Ollama instance.":"This provider is not configured on the backend yet. Add its API key in the hosting service's private environment settings.","error");return}const send=$("sendButton");send.disabled=true;$("messageInput").value="";messages.push({role:"user",content});appendMessage("user",content);const waiting=appendMessage("assistant","THURSDAY is processing…","typing");refreshMessageCount();addLog("COMMS","Command sent through "+providerNames[route]+".");try{const response=await fetch(API_BASE+"/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider:route,messages,model:$("modelInput").value.trim()||null})});let data={};try{data=await response.json()}catch{}if(!response.ok)throw new Error(data.detail||"Request failed with HTTP "+response.status);waiting.remove();messages.push({role:"assistant",content:data.reply});appendMessage("assistant",data.reply);refreshMessageCount();$("coreValue").textContent="ACTIVE";$("coreCaption").textContent="RESPONSE RECEIVED";addLog("AI","Response received from "+providerNames[route]+".")}catch(err){waiting.remove();messages.pop();appendMessage("assistant","Connection error: "+err.message,"error");refreshMessageCount();addLog("ERR","Provider request failed.")}finally{send.disabled=false;$("messageInput").focus()}});
$("messageInput").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("commandForm").requestSubmit()}});
const viewInfo={overview:["THURSDAY SYSTEMS / OVERVIEW","Good evening.","Your workspace is ready. Choose a provider to begin."],workshop:["THURSDAY SYSTEMS / WORKSHOP","Workshop ready.","Capture ideas and keep your active reminders in view."],fleet:["THURSDAY SYSTEMS / FLEET","Provider fleet.","Select a connected AI route and check its configuration."],comms:["THURSDAY SYSTEMS / COMMS","Command channel.","Send a message through a configured provider."],security:["THURSDAY SYSTEMS / SECURITY","Security posture.","Review how this starter handles keys, sessions, and requests."]};
document.querySelectorAll(".nav-tab").forEach(tab=>tab.addEventListener("click",()=>{document.querySelectorAll(".nav-tab").forEach(t=>t.classList.toggle("active",t===tab));const key=tab.dataset.view;const info=viewInfo[key];$("viewEyebrow").textContent=info[0];$("greetingText").textContent=info[1];$("greetingSub").textContent=info[2];const targets={overview:"comms-panel",workshop:"workshop-panel",fleet:"fleet-panel",comms:"comms-panel",security:"security-panel"};$(targets[key]).scrollIntoView({behavior:"smooth",block:"center"});addLog("NAV",key.toUpperCase()+" view selected.")}));
document.querySelectorAll(".palette-btn").forEach(btn=>btn.addEventListener("click",()=>{const palette=btn.dataset.palette;document.documentElement.dataset.palette=palette;document.querySelectorAll(".palette-btn").forEach(b=>b.classList.toggle("active",b===btn));save("thursday.palette",palette)}));
const palette=load("thursday.palette","cyan");document.documentElement.dataset.palette=palette;document.querySelectorAll(".palette-btn").forEach(b=>b.classList.toggle("active",b.dataset.palette===palette));
$("runtimeValue").textContent=/Mac/.test(navigator.platform)?"MAC / BROWSER":navigator.platform.toUpperCase().slice(0,16)||"BROWSER";$("sessionValue").textContent="ACTIVE";$("coreSession").textContent="LOCAL SESSION READY";
renderTasks();updateClock();setInterval(updateClock,1000);checkStatus();setInterval(checkStatus,60000);

/* Futuristic deck telemetry and quick operations */
function updateTelemetry(){
 const now=new Date();
 const clock=document.getElementById("telemetryClock");
 const resolution=document.getElementById("telemetryResolution");
 const cores=document.getElementById("telemetryCores");
 const network=document.getElementById("telemetryNetwork");
 if(clock)clock.textContent=now.toLocaleTimeString([],{hour12:false});
 if(resolution)resolution.textContent=window.innerWidth+" × "+window.innerHeight;
 if(cores)cores.textContent=navigator.hardwareConcurrency?String(navigator.hardwareConcurrency)+" LOGICAL":"NOT EXPOSED";
 if(network)network.textContent=navigator.onLine?"BROWSER ONLINE":"OFFLINE";
}
window.addEventListener("resize",updateTelemetry,{passive:true});
window.addEventListener("online",()=>{updateTelemetry();addLog("NET","Browser network connection restored.")});
window.addEventListener("offline",()=>{updateTelemetry();addLog("NET","Browser reports offline status.")});
document.querySelectorAll("[data-action]").forEach(button=>button.addEventListener("click",()=>{
 const action=button.dataset.action;
 const targets={command:"messageInput",notes:"workspaceNote",tasks:"taskInput"};
 if(targets[action]){
  const element=$(targets[action]);element?.focus();element?.scrollIntoView({behavior:"smooth",block:"center"});
 }else if(action==="repository"){
  window.open("https://github.com/muhamadroshan07-coder/THURSDAY","_blank","noopener,noreferrer");
 }
 addLog("OPS",action.toUpperCase()+" quick operation activated.");
}));
document.addEventListener("keydown",event=>{
 if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){
  event.preventDefault();$("messageInput")?.focus();addLog("KEY","Command channel focused.");
 }
 if(event.key==="Escape"&&document.activeElement===$("messageInput")){$("messageInput").blur()}
});
updateTelemetry();


/* Adaptive THURSDAY mode controls — presentation and navigation only */
const coreModes={
 overview:{label:"ADAPTIVE OVERVIEW DISPLAY",readout:"CORE SYSTEMS NOMINAL · AWAITING INPUT",target:"comms-panel",greeting:"THURSDAY overview.",sub:"Your command deck is ready. Select a workspace or issue a command."},
 diagnostics:{label:"SYSTEM DIAGNOSTICS DISPLAY",readout:"DEVICE TELEMETRY · CONNECTION STATUS · LOCAL CHECKS",target:"conditions-panel",greeting:"Diagnostics view.",sub:"Review browser-reported device details and backend connectivity."},
 workshop:{label:"ENGINEERING WORKSPACE DISPLAY",readout:"NOTES · TASKS · PROJECT WORKSPACE",target:"workshop-panel",greeting:"Workshop view.",sub:"Your notes and reminders are ready for project work."},
 research:{label:"INTELLIGENCE & RESEARCH DISPLAY",readout:"AI ROUTE REQUIRED · NO COMMAND SENT",target:"comms-panel",greeting:"Research channel ready.",sub:"Choose a configured provider, then describe the research you want."}
};
document.querySelectorAll("[data-core-mode]").forEach(button=>button.addEventListener("click",()=>{
 const key=button.dataset.coreMode;
 const mode=coreModes[key];
 if(!mode)return;
 document.querySelectorAll("[data-core-mode]").forEach(item=>item.classList.toggle("active",item===button));
 $("modeDescription").textContent=mode.label;
 $("modeReadout").textContent=mode.readout;
 $("greetingText").textContent=mode.greeting;
 $("greetingSub").textContent=mode.sub;
 $(mode.target)?.scrollIntoView({behavior:"smooth",block:"center"});
 if(key==="research")$("messageInput")?.focus({preventScroll:true});
 addLog("MODE",key.toUpperCase()+" interface mode activated.");
}));

})();