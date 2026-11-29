(() => {
"use strict";
const $=id=>document.getElementById(id);
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};

// Conversation recall stays on this device; no messages are sent anywhere by this module.
const chat=$("chat");
const historyKey="thursday.localConversation.v1";
function restoreConversation(){
  const saved=read(historyKey,[]);
  if(!Array.isArray(saved)||!saved.length)return;
  const welcome=chat.querySelector(".welcome-message");if(welcome)welcome.remove();
  saved.slice(-80).forEach(item=>{
    const row=document.createElement("div");row.className="message-row "+(item.role==="user"?"user":"assistant");
    const avatar=document.createElement("span");avatar.className="message-avatar "+(item.role==="user"?"user-avatar":"assistant-avatar");
    avatar.textContent=item.role==="user"?"YOU":"T";
    const bubble=document.createElement("div");bubble.className="message-bubble";bubble.textContent=String(item.text||"");
    row.append(avatar,bubble);chat.append(row);
  });
  chat.scrollTop=chat.scrollHeight;
}
function saveConversation(){
  const rows=[...chat.querySelectorAll(".message-row")].map(row=>({role:row.classList.contains("user")?"user":"assistant",text:row.querySelector(".message-bubble")?.textContent||""})).filter(x=>x.text);
  if(rows.length)write(historyKey,rows.slice(-80));
}
restoreConversation();
if(window.MutationObserver){new MutationObserver(saveConversation).observe(chat,{childList:true,subtree:true,characterData:true})}

// Private, editable memory cards.
const drawer=$("workspaceDrawer"),drawerHead=$("drawerTitle");
const memoryPane=document.createElement("section");memoryPane.id="localMemoryPane";memoryPane.className="drawer-pane";memoryPane.hidden=true;
memoryPane.innerHTML='<p class="drawer-description">A private collection of facts and notes saved only in this browser. Add information deliberately; nothing is uploaded by this memory panel.</p><form id="memoryForm" class="drawer-add"><input id="memoryInput" maxlength="500" placeholder="Save a useful detail…" aria-label="Memory detail"><button type="submit">SAVE</button></form><input id="memorySearch" maxlength="100" placeholder="Search saved memory…" aria-label="Search memories" style="width:100%;margin:10px 0;padding:10px;background:#07131b;color:inherit;border:1px solid var(--line);border-radius:8px"><div id="memoryList" class="task-list"></div><p class="drawer-description" id="memoryCount"></p>';
drawer.append(memoryPane);
const memoryNav=document.createElement("button");memoryNav.type="button";memoryNav.className="rail-link";memoryNav.dataset.view="local-memory";memoryNav.innerHTML='<i>✧</i><span><b>Local Memory</b><small>Saved on this device</small></span>';
const memorySection=document.querySelector(".rail-section:nth-of-type(2)");if(memorySection)memorySection.append(memoryNav);
function memories(){return read("thursday.localMemories.v1",[])}
function renderMemories(){
 const query=($("memorySearch")?.value||"").trim().toLowerCase(),all=memories(),list=$("memoryList");if(!list)return;list.replaceChildren();
 all.filter(m=>m.text.toLowerCase().includes(query)).forEach(m=>{const row=document.createElement("div");row.className="task-item";const text=document.createElement("span");text.textContent=m.text;const del=document.createElement("button");del.type="button";del.textContent="×";del.setAttribute("aria-label","Delete memory");del.addEventListener("click",()=>{write("thursday.localMemories.v1",memories().filter(x=>x.id!==m.id));renderMemories()});row.append(text,del);list.append(row)});
 $("memoryCount").textContent=all.length+" saved memories · local browser only";
}
document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>{memoryPane.hidden=true},true));
function openMemory(){
 document.body.classList.add("drawer-open");drawer.setAttribute("aria-hidden","false");drawerHead.textContent="Local Memory";
 $("tasksPane").hidden=true;$("notesPane").hidden=true;memoryPane.hidden=false;renderMemories();$("memoryInput").focus();
}
memoryNav.addEventListener("click",openMemory);
document.querySelectorAll('.rail-link[data-view="memory"]').forEach(b=>b.addEventListener("click",e=>{e.stopImmediatePropagation();openMemory()},true));
$("memoryForm").addEventListener("submit",e=>{e.preventDefault();const text=$("memoryInput").value.trim();if(!text)return;const all=memories();all.unshift({id:crypto.randomUUID?.()||String(Date.now()),text,created_at:new Date().toISOString()});write("thursday.localMemories.v1",all.slice(0,200));$("memoryInput").value="";renderMemories()});
$("memorySearch").addEventListener("input",renderMemories);
$("closeDrawer").addEventListener("click",()=>{memoryPane.hidden=true});

// Reminders: optional due date/time and opt-in browser notifications.
const form=$("taskForm"),taskInput=$("taskInput");
const due=document.createElement("input");due.type="datetime-local";due.id="taskDueAt";due.setAttribute("aria-label","Optional reminder date and time");due.style.cssText="width:100%;margin:8px 0;padding:10px;background:#07131b;color:inherit;border:1px solid var(--line);border-radius:8px";due.title="Optional date and time";
form.insertBefore(due,form.querySelector("button"));
const notify=document.createElement("button");notify.type="button";notify.className="quiet-button";notify.textContent="ENABLE REMINDER NOTIFICATIONS";notify.style.margin="10px 0";
const pane=$("tasksPane");pane.insertBefore(notify,pane.querySelector("#taskList"));
notify.addEventListener("click",async()=>{if(!("Notification"in window)){notify.textContent="BROWSER NOTIFICATIONS UNSUPPORTED";return}const permission=await Notification.requestPermission();notify.textContent=permission==="granted"?"NOTIFICATIONS ENABLED": "NOTIFICATIONS NOT ENABLED"});
let reminderItems=read("thursday.tasks",[]);
function renderReminderItems(){
 const list=$("taskList");if(!list)return;list.replaceChildren();
 reminderItems.forEach(t=>{
  const row=document.createElement("label");row.className="task-item"+(t.done?" done":"");
  const cb=document.createElement("input");cb.type="checkbox";cb.checked=!!t.done;cb.addEventListener("change",()=>{t.done=cb.checked;t.updated_at=new Date().toISOString();write("thursday.tasks",reminderItems);renderReminderItems()});
  const wrap=document.createElement("span");wrap.style.flex="1";wrap.textContent=t.text;
  if(t.due_at){const meta=document.createElement("small");meta.style.cssText="display:block;color:var(--muted);font-size:10px;margin-top:4px";meta.textContent="DUE "+new Date(t.due_at).toLocaleString();wrap.append(meta)}
  const del=document.createElement("button");del.type="button";del.textContent="×";del.setAttribute("aria-label","Delete reminder");del.addEventListener("click",()=>{reminderItems=reminderItems.filter(x=>x.id!==t.id);write("thursday.tasks",reminderItems);renderReminderItems()});
  row.append(cb,wrap,del);list.append(row);
 });
 const summary=$("taskSummary");if(summary)summary.textContent=reminderItems.filter(t=>!t.done).length+" open tasks";
}
form.addEventListener("submit",e=>{
 e.preventDefault();e.stopImmediatePropagation();
 const text=taskInput.value.trim();if(!text)return;
 const t={id:Date.now(),text,done:false,due_at:due.value?new Date(due.value).toISOString():null,notified:false,updated_at:new Date().toISOString()};
 reminderItems.push(t);write("thursday.tasks",reminderItems);taskInput.value="";due.value="";renderReminderItems();
},true);
renderReminderItems();
function checkDue(){
 if(!("Notification"in window)||Notification.permission!=="granted")return;
 const now=Date.now();let changed=false;
 reminderItems.forEach(t=>{if(!t.done&&t.due_at&&!t.notified&&new Date(t.due_at).getTime()<=now){try{new Notification("THURSDAY reminder",{body:t.text,tag:"thursday-"+t.id})}catch{}t.notified=true;changed=true}});
 if(changed)write("thursday.tasks",reminderItems);
}
setInterval(checkDue,30000);checkDue();

// Local voice dictation still works on GitHub Pages without a server.
// It transcribes into the composer; sending to an online AI still needs a configured AI service.
const mic=$("micButton"),hint=$("micHint"),input=$("messageInput"),locale=document.createElement("select");
locale.id="voiceLocale";locale.setAttribute("aria-label","Speech recognition language");
locale.innerHTML='<option value="en-IN">ENGLISH · INDIA</option><option value="en-GB">ENGLISH · UK</option><option value="ta-IN">TAMIL</option><option value="hi-IN">HINDI</option>';
locale.style.cssText="max-width:155px;padding:7px;background:#0b1c25;color:var(--text);border:1px solid var(--line);border-radius:8px;font-size:10px";
const composerTools=document.querySelector(".composer-tools");if(composerTools)composerTools.append(locale);
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SR&&mic){
 let recognizer=null,active=false;
 mic.addEventListener("click",e=>{
  e.preventDefault();e.stopImmediatePropagation();
  if(active){active=false;try{recognizer?.stop()}catch{}mic.classList.remove("listening","session-active");mic.querySelector(".mic-label").textContent="START VOICE DICTATION";$("voiceState").textContent="VOICE STANDBY";hint.textContent="DICTATION STOPPED";return}
  recognizer=new SR();recognizer.lang=locale.value;recognizer.interimResults=true;recognizer.continuous=false;active=true;
  recognizer.onresult=ev=>{let finalText="";for(let i=ev.resultIndex;i<ev.results.length;i++)if(ev.results[i].isFinal)finalText+=ev.results[i][0].transcript;if(finalText.trim()){input.value=(input.value?input.value+" ":"")+finalText.trim();input.focus();hint.textContent="TRANSCRIPTION READY · REVIEW AND SEND WHEN READY"}};
  recognizer.onerror=ev=>{hint.textContent="VOICE INPUT: "+String(ev.error||"ERROR").toUpperCase()};
  recognizer.onend=()=>{active=false;mic.classList.remove("listening","session-active");mic.querySelector(".mic-label").textContent="START VOICE DICTATION";$("voiceState").textContent="VOICE STANDBY"};
  mic.classList.add("listening","session-active");mic.querySelector(".mic-label").textContent="STOP DICTATION";$("voiceState").textContent="DICTATION ACTIVE";hint.textContent="LISTENING · TRANSCRIPT WILL APPEAR IN THE MESSAGE BOX";
  try{recognizer.start()}catch(err){active=false;hint.textContent="MICROPHONE COULD NOT START · CHECK PERMISSION"}
 },true);
}
})();