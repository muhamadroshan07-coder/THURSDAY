(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const KEY = "thursday.calendar.events.v1";
  const now = new Date();
  const state = {
    events: [],
    current: new Date(now.getFullYear(), now.getMonth(), 1),
    selected: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    mode: "month",
    editing: null
  };
  const categories = ["personal", "study", "work", "project", "block"];
  const labels = {personal:"Personal",study:"Study",work:"Work",project:"Project",block:"Time block"};

  // Replace this adapter with the THURSDAY Python API in the backend stage.
  const CalendarStore = {
    async list() {
      try {
        const value = JSON.parse(localStorage.getItem(KEY) || "[]");
        return Array.isArray(value) ? value : [];
      } catch (_) { return []; }
    },
    async save(record) {
      const items = await this.list();
      const index = items.findIndex(item => item.id === record.id);
      if (index < 0) items.push(record); else items[index] = record;
      localStorage.setItem(KEY, JSON.stringify(items));
    },
    async remove(id) {
      const items = await this.list();
      localStorage.setItem(KEY, JSON.stringify(items.filter(item => item.id !== id)));
    }
  };

  const key = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  const fromKey = value => {
    const p = String(value || "").split("-").map(Number);
    return p.length === 3 && p.every(Number.isFinite) ? new Date(p[0],p[1]-1,p[2]) : null;
  };
  const plusDays = (d,n) => { const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()+n);return x; };
  const weekStart = d => plusDays(d,-d.getDay());
  const fmt = (d,opt) => new Intl.DateTimeFormat(undefined,opt || {weekday:"long",month:"long",day:"numeric"}).format(d);
  const parseLocal = value => {
    if (!value) return null;
    const p = String(value).split("T"), d=fromKey(p[0]);
    if (!d) return null;
    const t=(p[1] || "00:00").split(":").map(Number);
    d.setHours(t[0]||0,t[1]||0,0,0); return d;
  };
  const start = e => parseLocal(e && e.startAt);
  const end = e => parseLocal(e && e.endAt);
  const onDay = (e,d) => !!(start(e)&&end(e)&&key(start(e))<=key(d)&&key(end(e))>=key(d));
  const sorted = items => [...items].sort((a,b)=>start(a)-start(b));
  const el = (tag,cls,txt) => {const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};

  function status(text,error) {
    const node=$("calendarSaveStatus");
    node.lastChild.textContent=" "+text;
    node.style.color=error?"#ff9cab":"";
  }
  function viewDates() {
    if(state.mode==="week") {
      const first=weekStart(state.current);
      return Array.from({length:7},(_,i)=>plusDays(first,i));
    }
    const first=weekStart(new Date(state.current.getFullYear(),state.current.getMonth(),1));
    return Array.from({length:42},(_,i)=>plusDays(first,i));
  }
  function renderStats() {
    const todayKey=key(new Date()), y=state.current.getFullYear(),m=state.current.getMonth();
    $("calendarUpcomingCount").textContent=String(state.events.filter(e=>end(e)&&key(end(e))>=todayKey).length);
    const first=key(new Date(y,m,1)),last=key(new Date(y,m+1,0));
    $("calendarMonthCount").textContent=String(state.events.filter(e=>start(e)&&end(e)&&key(start(e))<=last&&key(end(e))>=first).length);
    $("calendarSelectedLabel").textContent=fmt(state.selected,{month:"short",day:"numeric"});
  }
  function renderGrid() {
    const grid=$("calendarGrid");grid.replaceChildren();
    const dates=viewDates(), todayKey=key(new Date()), selectedKey=key(state.selected);
    $("calendarWeekdays").hidden=false;
    if(state.mode==="month") $("calendarPeriodLabel").textContent=fmt(state.current,{month:"long",year:"numeric"});
    else $("calendarPeriodLabel").textContent=fmt(dates[0],{month:"short",day:"numeric"})+" – "+fmt(dates[6],{month:"short",day:"numeric",year:"numeric"});
    dates.forEach(date=>{
      const k=key(date), events=sorted(state.events.filter(e=>onDay(e,date)));
      const cell=el("button","calendar-day");cell.type="button";cell.dataset.date=k;
      cell.setAttribute("aria-label",fmt(date)+"; "+events.length+" events");
      if(k===selectedKey)cell.classList.add("selected");
      if(k===todayKey)cell.classList.add("today");
      if(state.mode==="month"&&date.getMonth()!==state.current.getMonth())cell.classList.add("outside");
      cell.append(el("span","calendar-day-number",String(date.getDate())));
      const chips=el("span","calendar-day-events");
      events.slice(0,3).forEach(e=>chips.append(el("span","calendar-event-chip "+(categories.includes(e.category)?e.category:"personal"),e.title)));
      if(events.length>3)chips.append(el("span","calendar-more-events","+"+(events.length-3)+" more"));
      cell.append(chips);
      cell.addEventListener("click",()=>{
        state.selected=date;
        if(state.mode==="month"&&date.getMonth()!==state.current.getMonth())state.current=new Date(date.getFullYear(),date.getMonth(),1);
        render();
      });
      cell.addEventListener("dblclick",()=>openForm(null,date));
      grid.append(cell);
    });
  }
  function timeLabel(e,d) {
    if(e.allDay)return "All day";
    const s=start(e),t=end(e);if(!s||!t)return "Time not set";
    const clock=x=>x.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
    return (key(s)===key(d)?clock(s):"Continues")+" – "+(key(t)===key(d)?clock(t):"Until end date");
  }
  function renderAgenda() {
    $("calendarAgendaDate").textContent=fmt(state.selected,{weekday:"long",month:"short",day:"numeric"});
    const list=$("calendarAgendaList");list.replaceChildren();
    const events=sorted(state.events.filter(e=>onDay(e,state.selected)));
    $("calendarEmptyNote").hidden=events.length>0;
    events.forEach(e=>{
      const item=el("button","calendar-agenda-item "+(categories.includes(e.category)?e.category:"personal"));
      item.type="button";item.append(el("strong","",e.title));
      item.append(el("small","",timeLabel(e,state.selected)+" · "+(labels[e.category]||"Personal")));
      if(e.notes)item.append(el("p","",e.notes));
      item.addEventListener("click",()=>openForm(e));list.append(item);
    });
  }
  function render() {
    document.querySelectorAll("[data-calendar-mode]").forEach(b=>{
      const active=b.dataset.calendarMode===state.mode;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));
    });
    renderGrid();renderAgenda();renderStats();
  }
  function showCalendar(visible) {
    $("calendarView").hidden=!visible;
    if(visible){
      $("heroView").hidden=true;$("conversationView").hidden=true;
      document.querySelector(".context-rail")?.setAttribute("hidden","");
      document.querySelector(".main-view")?.classList.add("calendar-main-view");render();
    } else {
      $("heroView").hidden=false;$("conversationView").hidden=false;
      document.querySelector(".context-rail")?.removeAttribute("hidden");
      document.querySelector(".main-view")?.classList.remove("calendar-main-view");
    }
  }
  function updateTimeFields() {
    const all=$("calendarEventAllDay").checked;
    $("calendarTimeFields").hidden=all;
    $("calendarEventStartTime").required=!all;$("calendarEventEndTime").required=!all;
  }
  function openForm(event,date) {
    date=date||state.selected;state.editing=event?event.id:null;
    $("calendarModalTitle").textContent=event?"Edit event":"Create event";
    $("calendarEventId").value=event?event.id:"";$("calendarEventTitle").value=event?event.title:"";
    $("calendarEventDate").value=key(event?start(event):date);
    $("calendarEventEndDate").value=key(event?end(event):date);
    $("calendarEventAllDay").checked=!!(event&&event.allDay);
    $("calendarEventStartTime").value=event&&start(event)?[String(start(event).getHours()).padStart(2,"0"),String(start(event).getMinutes()).padStart(2,"0")].join(":"):"09:00";
    $("calendarEventEndTime").value=event&&end(event)?[String(end(event).getHours()).padStart(2,"0"),String(end(event).getMinutes()).padStart(2,"0")].join(":"):"10:00";
    $("calendarEventCategory").value=event&&categories.includes(event.category)?event.category:"personal";
    $("calendarEventReminder").value=String(event?event.reminderMinutes:15);
    $("calendarEventNotes").value=event?(event.notes||""):"";
    $("calendarDeleteButton").hidden=!event;$("calendarFormError").textContent="";
    updateTimeFields();$("calendarModal").hidden=false;$("calendarEventTitle").focus();
  }
  function closeForm() {$("calendarModal").hidden=true;state.editing=null;}
  function makeRecord() {
    const title=$("calendarEventTitle").value.trim(),sd=$("calendarEventDate").value,ed=$("calendarEventEndDate").value;
    const allDay=$("calendarEventAllDay").checked;
    const st=allDay?"00:00":$("calendarEventStartTime").value,et=allDay?"23:59":$("calendarEventEndTime").value;
    if(!title)throw Error("Please enter an event title.");
    if(!sd||!ed||ed<sd)throw Error("Please choose valid start and end dates.");
    if(!st||!et)throw Error("Please choose both start and end times.");
    const s=parseLocal(sd+"T"+st),t=parseLocal(ed+"T"+et);
    if(!s||!t||t<=s)throw Error("The end must be after the start.");
    if(!allDay&&sd!==ed)throw Error("Timed events must be on the same date. Use an all-day block for multiple dates.");
    const old=state.events.find(e=>e.id===state.editing);
    return {id:old?old.id:(crypto.randomUUID?crypto.randomUUID():"evt-"+Date.now()),title,startAt:sd+"T"+st,endAt:ed+"T"+et,allDay,category:$("calendarEventCategory").value,reminderMinutes:Number($("calendarEventReminder").value)||0,notes:$("calendarEventNotes").value.trim(),createdAt:old?old.createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
  }
  async function save(e) {
    e.preventDefault();
    try {
      const record=makeRecord();status("SAVING…");await CalendarStore.save(record);
      state.events=await CalendarStore.list();state.selected=fromKey($("calendarEventDate").value)||state.selected;
      closeForm();render();status("SAVED ON THIS DEVICE");
    } catch(err) {$("calendarFormError").textContent=err.message||"Could not save event.";status("SAVE FAILED",true);}
  }
  async function removeEvent() {
    if(!state.editing)return;
    const item=state.events.find(e=>e.id===state.editing);
    if(!item||!confirm('Delete "'+item.title+'" from your THURSDAY calendar?'))return;
    try {status("SAVING…");await CalendarStore.remove(state.editing);state.events=await CalendarStore.list();closeForm();render();status("SAVED ON THIS DEVICE");}
    catch(_) {$("calendarFormError").textContent="Could not delete this event.";status("SAVE FAILED",true);}
  }
  function move(direction) {
    if(state.mode==="month"){state.current=new Date(state.current.getFullYear(),state.current.getMonth()+direction,1);state.selected=new Date(state.current);}
    else {state.current=plusDays(state.current,direction*7);state.selected=weekStart(state.current);}
    render();
  }
  async function init() {
    state.events=(await CalendarStore.list()).filter(e=>e&&typeof e.id==="string"&&typeof e.title==="string"&&start(e)&&end(e)&&end(e)>start(e));
    $("calendarAddButton").addEventListener("click",()=>openForm(null,state.selected));
    $("calendarAgendaAdd").addEventListener("click",()=>openForm(null,state.selected));
    $("calendarPrev").addEventListener("click",()=>move(-1));$("calendarNext").addEventListener("click",()=>move(1));
    $("calendarToday").addEventListener("click",()=>{const d=new Date();state.current=new Date(d.getFullYear(),d.getMonth(),1);state.selected=new Date(d.getFullYear(),d.getMonth(),d.getDate());render();});
    document.querySelectorAll("[data-calendar-mode]").forEach(b=>b.addEventListener("click",()=>{state.mode=b.dataset.calendarMode==="week"?"week":"month";state.current=new Date(state.selected);render();}));
    $("calendarEventForm").addEventListener("submit",save);$("calendarModalClose").addEventListener("click",closeForm);$("calendarCancelButton").addEventListener("click",closeForm);$("calendarDeleteButton").addEventListener("click",removeEvent);$("calendarEventAllDay").addEventListener("change",updateTimeFields);
    $("calendarModal").addEventListener("click",e=>{if(e.target===$("calendarModal"))closeForm();});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("calendarModal").hidden)closeForm();});
    document.querySelectorAll('.rail-link[data-view]').forEach(b=>b.addEventListener("click",()=>showCalendar(b.dataset.view==="calendar")));
    $("calendarView").hidden=true;render();
  }
  window.THURSDAY_CALENDAR={open:()=>document.querySelector('.rail-link[data-view="calendar"]')?.click(),refresh:async()=>{state.events=await CalendarStore.list();render();}};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();