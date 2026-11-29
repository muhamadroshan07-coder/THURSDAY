(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const STORAGE_KEY = "thursday.calendar.events.v1";
  const REMINDERS_KEY = "thursday.calendar.reminders-fired.v1";
  const today = new Date();
  const state = {
    events: [],
    current: new Date(today.getFullYear(), today.getMonth(), 1),
    selected: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    mode: "month",
    editing: null,
    search: "",
    category: "all"
  };
  const categories = ["personal", "study", "work", "project", "block"];
  const categoryLabels = {personal:"Personal",study:"Study",work:"Work",project:"Project",block:"Time block"};

  // Cloud-first storage when the THURSDAY FastAPI and Supabase session are configured.
  // Local storage remains a fallback so calendar entries remain visible offline.
  const CalendarStore = {
    async client() {
      if (window.THURSDAY_SUPABASE_READY) await window.THURSDAY_SUPABASE_READY;
      return window.THURSDAY_SUPABASE_CLIENT || null;
    },
    async request(path, options = {}) {
      const client = await this.client();
      const sessionResult = await client?.auth.getSession();
      const token = sessionResult?.data?.session?.access_token;
      const apiBase = (window.THURSDAY_CONFIG?.apiBaseUrl || (location.hostname.endsWith("github.io") ? "" : location.origin)).replace(/\\/$/, "");
      if (!client || !token || !apiBase) throw new Error("Cloud calendar is not configured.");
      const response = await fetch(apiBase + path, {
        ...options,
        headers: {
          "Authorization": "Bearer " + token,
          "Content-Type": "application/json",
          ...(options.headers || {})
        }
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.detail || "Calendar API request failed.");
      return body;
    },
    fromCloud(row) {
      const local = value => {
        const d = new Date(value);
        const pad = n => String(n).padStart(2,"0");
        return pad(d.getFullYear())+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"T"+pad(d.getHours())+":"+pad(d.getMinutes());
      };
      return {
        id: row.id, title: row.title, startAt: local(row.start_at), endAt: local(row.end_at),
        allDay: !!row.all_day, category: row.category, reminderMinutes: row.reminder_minutes || 0,
        notes: row.notes || "", createdAt: row.created_at, updatedAt: row.updated_at
      };
    },
    toCloud(record) {
      return {
        id: record.id,
        title: record.title,
        start_at: new Date(record.startAt).toISOString(),
        end_at: new Date(record.endAt).toISOString(),
        all_day: !!record.allDay,
        category: record.category,
        reminder_minutes: Number(record.reminderMinutes) || 0,
        notes: record.notes || ""
      };
    },
    async list() {
      try {
        const result = await this.request("/api/calendar/events");
        const cloud = (result.events || []).map(row => this.fromCloud(row));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cloud));
        return cloud;
      } catch (error) {
        try {
          const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
          if (Array.isArray(value)) return value;
        } catch (_) {}
        return [];
      }
    },
    async save(record) {
      try {
        const result = await this.request("/api/calendar/events", {
          method: "POST", body: JSON.stringify(this.toCloud(record))
        });
        const saved = this.fromCloud(result.event);
        const items = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        const index = items.findIndex(item => item.id === saved.id);
        if (index < 0) items.push(saved); else items[index] = saved;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        return saved;
      } catch (error) {
        const items = await this.localList();
        const index = items.findIndex(item => item.id === record.id);
        if (index < 0) items.push(record); else items[index] = record;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        if (window.THURSDAY_CONFIG?.apiBaseUrl) throw error;
        return record;
      }
    },
    async localList() {
      try {
        const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        return Array.isArray(value) ? value : [];
      } catch (_) { return []; }
    },
    async remove(id) {
      try {
        await this.request("/api/calendar/events/" + encodeURIComponent(id), {method:"DELETE"});
        const items = await this.localList();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items.filter(item => item.id !== id)));
      } catch (error) {
        if (window.THURSDAY_CONFIG?.apiBaseUrl) throw error;
        const items = await this.localList();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items.filter(item => item.id !== id)));
      }
    }
  };

  const dateKey = date => [
    date.getFullYear(),
    String(date.getMonth()+1).padStart(2,"0"),
    String(date.getDate()).padStart(2,"0")
  ].join("-");

  function parseDateKey(value) {
    const parts = String(value || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(part => !Number.isFinite(part))) return null;
    const result = new Date(parts[0],parts[1]-1,parts[2]);
    return result.getFullYear() === parts[0] && result.getMonth() === parts[1]-1 && result.getDate() === parts[2] ? result : null;
  }

  const addDays = (date, amount) => {
    const result = new Date(date.getFullYear(),date.getMonth(),date.getDate());
    result.setDate(result.getDate()+amount);
    return result;
  };
  const startOfWeek = date => addDays(date,-date.getDay());
  const formatDate = (date, options) => new Intl.DateTimeFormat(undefined,options || {weekday:"long",month:"long",day:"numeric"}).format(date);

  function parseLocalDateTime(value) {
    if (!value || typeof value !== "string") return null;
    const parts = value.split("T");
    const date = parseDateKey(parts[0]);
    if (!date) return null;
    const time = (parts[1] || "00:00").split(":").map(Number);
    if (time.length < 2 || !Number.isFinite(time[0]) || !Number.isFinite(time[1]) || time[0] < 0 || time[0] > 23 || time[1] < 0 || time[1] > 59) return null;
    date.setHours(time[0],time[1],0,0);
    return date;
  }

  const eventStart = event => parseLocalDateTime(event && event.startAt);
  const eventEnd = event => parseLocalDateTime(event && event.endAt);
  const eventOccursOn = (event,date) => !!(eventStart(event) && eventEnd(event) && dateKey(eventStart(event)) <= dateKey(date) && dateKey(eventEnd(event)) >= dateKey(date));
  const sortedEvents = items => [...items].sort((a,b) => (eventStart(a)?.getTime() || 0) - (eventStart(b)?.getTime() || 0));
  const element = (tag,cls,text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function eventMatches(event) {
    if (state.category !== "all" && event.category !== state.category) return false;
    if (!state.search) return true;
    const query = state.search.toLocaleLowerCase();
    return [event.title,event.notes,categoryLabels[event.category] || ""].join(" ").toLocaleLowerCase().includes(query);
  }
  function visibleEvents() {
    return sortedEvents(state.events.filter(eventMatches));
  }
  function setSaveStatus(message,error) {
    $("calendarSaveStatus").querySelector("span").textContent = message;
    $("calendarSaveStatus").style.color = error ? "#ff9cab" : "";
  }

  function periodDates() {
    if (state.mode === "week") {
      const first = startOfWeek(state.current);
      return Array.from({length:7},(_,index)=>addDays(first,index));
    }
    const first = startOfWeek(new Date(state.current.getFullYear(),state.current.getMonth(),1));
    return Array.from({length:42},(_,index)=>addDays(first,index));
  }

  function renderSummary() {
    const todayKey = dateKey(new Date());
    const year = state.current.getFullYear();
    const month = state.current.getMonth();
    const first = dateKey(new Date(year,month,1));
    const last = dateKey(new Date(year,month+1,0));
    const upcoming = state.events.filter(event => eventEnd(event) && dateKey(eventEnd(event)) >= todayKey).length;
    const inMonth = state.events.filter(event => eventStart(event) && eventEnd(event) && dateKey(eventStart(event)) <= last && dateKey(eventEnd(event)) >= first).length;
    const selected = state.events.filter(event => eventOccursOn(event,state.selected));
    $("calendarUpcomingCount").textContent = String(upcoming);
    $("calendarMonthCount").textContent = String(inMonth);
    $("calendarSelectedCount").textContent = String(selected.length);
    $("calendarSelectedLabel").textContent = formatDate(state.selected,{month:"short",day:"numeric"});
    $("calendarDayEventCount").textContent = selected.length + (selected.length === 1 ? " EVENT" : " EVENTS");
  }

  function renderGrid() {
    const grid = $("calendarGrid");
    grid.replaceChildren();
    const dates = periodDates();
    const todayKey = dateKey(new Date());
    const selectedKey = dateKey(state.selected);

    $("calendarWeekdays").hidden = state.mode === "agenda";
    grid.hidden = state.mode === "agenda";
    $("calendarAgendaFeed").hidden = state.mode !== "agenda";

    if (state.mode === "month") {
      $("calendarPeriodLabel").textContent = formatDate(state.current,{month:"long",year:"numeric"});
      $("calendarBoardTitle").textContent = "Monthly overview";
    } else if (state.mode === "week") {
      $("calendarPeriodLabel").textContent = formatDate(dates[0],{month:"short",day:"numeric"}) + " – " + formatDate(dates[6],{month:"short",day:"numeric",year:"numeric"});
      $("calendarBoardTitle").textContent = "Weekly overview";
    } else {
      $("calendarPeriodLabel").textContent = "Your upcoming schedule";
      $("calendarBoardTitle").textContent = "Agenda · next 60 days";
      renderAgendaFeed();
      return;
    }

    dates.forEach(date => {
      const k = dateKey(date);
      const events = sortedEvents(state.events.filter(event => eventMatches(event) && eventOccursOn(event,date)));
      const cell = element("div","calendar-day");
      cell.setAttribute("role","gridcell");
      if (k === selectedKey) cell.classList.add("selected");
      if (k === todayKey) cell.classList.add("today");
      if (state.mode === "month" && date.getMonth() !== state.current.getMonth()) cell.classList.add("outside");

      const top = element("div","calendar-day-top");
      const number = element("button","calendar-day-number",String(date.getDate()));
      number.type = "button";
      number.setAttribute("aria-label","Select "+formatDate(date));
      number.addEventListener("click",() => selectDate(date));
      const add = element("button","calendar-day-add","＋");
      add.type = "button";
      add.setAttribute("aria-label","Create event on "+formatDate(date));
      add.addEventListener("click",() => openForm(null,date));
      top.append(number,add);
      cell.append(top);

      const chips = element("div","calendar-day-events");
      events.slice(0,3).forEach(event => {
        const chip = element("button","calendar-event-chip "+(categories.includes(event.category)?event.category:"personal"),event.title);
        chip.type = "button";
        chip.title = "Edit "+event.title;
        chip.addEventListener("click",() => openForm(event));
        chips.append(chip);
      });
      if (events.length > 3) chips.append(element("span","calendar-more-events","+"+(events.length-3)+" more"));
      cell.append(chips);
      cell.addEventListener("dblclick",() => openForm(null,date));
      cell.addEventListener("click",event => {
        if (event.target.closest("button")) return;
        selectDate(date);
      });
      grid.append(cell);
    });
  }

  function selectDate(date) {
    state.selected = new Date(date.getFullYear(),date.getMonth(),date.getDate());
    if (state.mode === "month" && date.getMonth() !== state.current.getMonth()) state.current = new Date(date.getFullYear(),date.getMonth(),1);
    render();
  }

  function timeLabel(event,day) {
    if (event.allDay) return "All day";
    const start = eventStart(event), end = eventEnd(event);
    if (!start || !end) return "Time not set";
    const clock = value => value.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
    return (dateKey(start) === dateKey(day) ? clock(start) : "Continues") + " – " + (dateKey(end) === dateKey(day) ? clock(end) : "Until end date");
  }

  function renderDayAgenda() {
    $("calendarAgendaDate").textContent = formatDate(state.selected,{weekday:"long",month:"short",day:"numeric"});
    const list = $("calendarAgendaList");
    list.replaceChildren();
    const events = sortedEvents(state.events.filter(event => eventMatches(event) && eventOccursOn(event,state.selected)));
    $("calendarEmptyNote").hidden = events.length > 0;
    events.forEach(event => {
      const item = element("button","calendar-agenda-item "+(categories.includes(event.category)?event.category:"personal"));
      item.type = "button";
      item.append(element("strong","",event.title));
      item.append(element("small","",timeLabel(event,state.selected)+" · "+(categoryLabels[event.category] || "Personal")));
      if (event.notes) item.append(element("p","",event.notes));
      item.addEventListener("click",() => openForm(event));
      list.append(item);
    });
  }

  function renderAgendaFeed() {
    const feed = $("calendarAgendaFeed");
    feed.replaceChildren();
    const today = new Date();
    today.setHours(0,0,0,0);
    const limit = addDays(today,60);
    const upcoming = visibleEvents().filter(event => eventEnd(event) && dateKey(eventEnd(event)) >= dateKey(today) && dateKey(eventStart(event)) <= dateKey(limit));
    if (!upcoming.length) {
      feed.append(element("div","calendar-feed-empty","No matching events in the next 60 days. Create an event to start planning."));
      return;
    }
    const groups = new Map();
    upcoming.forEach(event => {
      const day = dateKey(eventStart(event));
      if (!groups.has(day)) groups.set(day,[]);
      groups.get(day).push(event);
    });
    groups.forEach((events,dayKey) => {
      const date = parseDateKey(dayKey);
      const row = element("div","calendar-feed-date");
      row.append(element("div","calendar-feed-date-label",formatDate(date,{weekday:"short",month:"short",day:"numeric"})));
      const stack = element("div","calendar-feed-events");
      events.forEach(event => {
        const item = element("button","calendar-feed-item "+(categories.includes(event.category)?event.category:"personal"));
        item.type = "button";
        item.append(element("span","calendar-feed-time",event.allDay?"ALL DAY":timeLabel(event,date)));
        const copy = element("span","calendar-feed-copy");
        copy.append(element("strong","",event.title));
        copy.append(element("small","",(categoryLabels[event.category] || "Personal")+(event.notes?" · "+event.notes:"")));
        item.append(copy);
        item.addEventListener("click",() => openForm(event));
        stack.append(item);
      });
      row.append(stack);
      feed.append(row);
    });
  }

  function render() {
    document.querySelectorAll("[data-calendar-mode]").forEach(button => {
      const active = button.dataset.calendarMode === state.mode;
      button.classList.toggle("active",active);
      button.setAttribute("aria-pressed",String(active));
    });
    renderGrid();
    renderDayAgenda();
    renderSummary();
  }

  function showCalendar(visible) {
    $("calendarView").hidden = !visible;
    if (visible) {
      $("heroView").hidden = true;
      $("conversationView").hidden = true;
      document.querySelector(".context-rail")?.setAttribute("hidden","");
      document.querySelector(".main-view")?.classList.add("calendar-main-view");
      render();
    } else {
      $("heroView").hidden = false;
      $("conversationView").hidden = false;
      document.querySelector(".context-rail")?.removeAttribute("hidden");
      document.querySelector(".main-view")?.classList.remove("calendar-main-view");
    }
  }

  function updateTimeFields() {
    const allDay = $("calendarEventAllDay").checked;
    $("calendarTimeFields").hidden = allDay;
    $("calendarEventStartTime").required = !allDay;
    $("calendarEventEndTime").required = !allDay;
  }

  function openForm(event,date) {
    date = date || state.selected;
    state.editing = event ? event.id : null;
    $("calendarModalTitle").textContent = event ? "Edit event" : "Create event";
    $("calendarEventId").value = event ? event.id : "";
    $("calendarEventTitle").value = event ? event.title : "";
    $("calendarEventDate").value = dateKey(event ? eventStart(event) : date);
    $("calendarEventEndDate").value = dateKey(event ? eventEnd(event) : date);
    $("calendarEventAllDay").checked = !!(event && event.allDay);
    const start = event ? eventStart(event) : null;
    const end = event ? eventEnd(event) : null;
    $("calendarEventStartTime").value = start ? [String(start.getHours()).padStart(2,"0"),String(start.getMinutes()).padStart(2,"0")].join(":") : "09:00";
    $("calendarEventEndTime").value = end ? [String(end.getHours()).padStart(2,"0"),String(end.getMinutes()).padStart(2,"0")].join(":") : "10:00";
    $("calendarEventCategory").value = event && categories.includes(event.category) ? event.category : "personal";
    $("calendarEventReminder").value = String(event ? event.reminderMinutes : 15);
    $("calendarEventNotes").value = event ? (event.notes || "") : "";
    $("calendarDeleteButton").hidden = !event;
    $("calendarFormError").textContent = "";
    updateTimeFields();
    $("calendarModal").hidden = false;
    $("calendarEventTitle").focus();
  }

  function closeForm() {
    $("calendarModal").hidden = true;
    state.editing = null;
  }

  function makeEventRecord() {
    const title = $("calendarEventTitle").value.trim();
    const startDate = $("calendarEventDate").value;
    const endDate = $("calendarEventEndDate").value;
    const allDay = $("calendarEventAllDay").checked;
    const startTime = allDay ? "00:00" : $("calendarEventStartTime").value;
    const endTime = allDay ? "23:59" : $("calendarEventEndTime").value;
    if (!title) throw new Error("Enter a title for this event.");
    if (title.length > 120) throw new Error("Event titles must be 120 characters or fewer.");
    if (!parseDateKey(startDate) || !parseDateKey(endDate) || endDate < startDate) throw new Error("Choose valid start and end dates.");
    if (!startTime || !endTime) throw new Error("Choose both a start and end time.");
    const start = parseLocalDateTime(startDate+"T"+startTime);
    const end = parseLocalDateTime(endDate+"T"+endTime);
    if (!start || !end || end <= start) throw new Error("The end must be after the start.");
    if (!allDay && startDate !== endDate) throw new Error("Timed events must be on one date. Use an all-day block for multiple dates.");
    const old = state.events.find(item => item.id === state.editing);
    return {
      id: old ? old.id : (window.crypto?.randomUUID ? window.crypto.randomUUID() : "evt-"+Date.now()+"-"+Math.random().toString(36).slice(2)),
      title,
      startAt:startDate+"T"+startTime,
      endAt:endDate+"T"+endTime,
      allDay,
      category:$("calendarEventCategory").value,
      reminderMinutes:Number($("calendarEventReminder").value) || 0,
      notes:$("calendarEventNotes").value.trim(),
      createdAt:old ? old.createdAt : new Date().toISOString(),
      updatedAt:new Date().toISOString()
    };
  }

  async function saveEvent(event) {
    event.preventDefault();
    try {
      const record = makeEventRecord();
      setSaveStatus("SAVING…");
      await CalendarStore.save(record);
      state.events = await CalendarStore.list();
      state.selected = parseDateKey($("calendarEventDate").value) || state.selected;
      state.current = new Date(state.selected.getFullYear(),state.selected.getMonth(),1);
      closeForm();
      render();
      setSaveStatus("SAVED ON THIS DEVICE");
      checkReminders();
    } catch (error) {
      $("calendarFormError").textContent = error.message || "The event could not be saved.";
      setSaveStatus("SAVE FAILED",true);
    }
  }

  async function deleteEvent() {
    if (!state.editing) return;
    const item = state.events.find(event => event.id === state.editing);
    if (!item || !window.confirm('Delete "'+item.title+'" from your THURSDAY calendar?')) return;
    try {
      setSaveStatus("SAVING…");
      await CalendarStore.remove(state.editing);
      state.events = await CalendarStore.list();
      closeForm();
      render();
      setSaveStatus("SAVED ON THIS DEVICE");
    } catch (error) {
      $("calendarFormError").textContent = "The event could not be deleted.";
      setSaveStatus("SAVE FAILED",true);
    }
  }

  function movePeriod(direction) {
    if (state.mode === "month" || state.mode === "agenda") {
      state.current = new Date(state.current.getFullYear(),state.current.getMonth()+direction,1);
      state.selected = new Date(state.current.getFullYear(),state.current.getMonth(),1);
    } else {
      state.current = addDays(state.current,direction*7);
      state.selected = startOfWeek(state.current);
    }
    render();
  }

  async function enableReminders() {
    if (!("Notification" in window)) {
      $("calendarReminderStatus").textContent = "Notifications are not supported in this browser.";
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        $("calendarReminderStatus").textContent = "Enabled · while THURSDAY is open";
        $("calendarReminderButton").textContent = "Enabled";
        checkReminders();
      } else {
        $("calendarReminderStatus").textContent = "Permission not granted. You can enable it in browser settings.";
      }
    } catch (_) {
      $("calendarReminderStatus").textContent = "Could not request notification permission.";
    }
  }

  function checkReminders() {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    let fired = [];
    try { fired = JSON.parse(localStorage.getItem(REMINDERS_KEY) || "[]"); } catch (_) {}
    const now = Date.now();
    let changed = false;
    state.events.forEach(event => {
      const start = eventStart(event);
      const minutes = Number(event.reminderMinutes) || 0;
      if (!start || !minutes || start.getTime() < now-120000) return;
      const notifyAt = start.getTime() - minutes*60000;
      const stamp = event.id+"|"+event.updatedAt;
      if (now >= notifyAt && now < notifyAt+60000 && !fired.includes(stamp)) {
        try {
          new Notification("THURSDAY · "+event.title,{body:"Starting "+(event.allDay?"today":start.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})),tag:stamp});
          fired.push(stamp);changed=true;
        } catch (_) {}
      }
    });
    if (changed) localStorage.setItem(REMINDERS_KEY,JSON.stringify(fired.slice(-500)));
  }

  function escapeICS(value) {
    return String(value || "").replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
  }
  function toICSDate(date) {
    return date.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
  }
  function exportCalendar() {
    const events = sortedEvents(state.events);
    if (!events.length) {
      $("calendarReminderStatus").textContent = "Create an event before exporting your calendar.";
      return;
    }
    const lines = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//THURSDAY//Personal Calendar//EN","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
    events.forEach(event => {
      const start = eventStart(event), end = eventEnd(event);
      if (!start || !end) return;
      lines.push("BEGIN:VEVENT","UID:"+escapeICS(event.id)+"@thursday.local","DTSTAMP:"+toICSDate(new Date()),"SUMMARY:"+escapeICS(event.title));
      if (event.allDay) {
        const exclusiveEnd = addDays(end,1);
        const fmtICS = date => dateKey(date).replace(/-/g,"");
        lines.push("DTSTART;VALUE=DATE:"+fmtICS(start),"DTEND;VALUE=DATE:"+fmtICS(exclusiveEnd));
      } else {
        lines.push("DTSTART:"+toICSDate(start),"DTEND:"+toICSDate(end));
      }
      if (event.notes) lines.push("DESCRIPTION:"+escapeICS(event.notes));
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")],{type:"text/calendar;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;link.download="thursday-calendar.ics";
    document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
  }

  async function init() {
    state.events = (await CalendarStore.list()).filter(event =>
      event && typeof event.id === "string" && typeof event.title === "string" && eventStart(event) && eventEnd(event) && eventEnd(event) > eventStart(event)
    );
    $("calendarAddButton").addEventListener("click",() => openForm(null,state.selected));
    $("calendarAgendaAdd").addEventListener("click",() => openForm(null,state.selected));
    $("calendarEmptyAdd").addEventListener("click",() => openForm(null,state.selected));
    $("calendarPrev").addEventListener("click",() => movePeriod(-1));
    $("calendarNext").addEventListener("click",() => movePeriod(1));
    $("calendarToday").addEventListener("click",() => {
      const date = new Date();
      state.current = new Date(date.getFullYear(),date.getMonth(),1);
      state.selected = new Date(date.getFullYear(),date.getMonth(),date.getDate());
      render();
    });
    document.querySelectorAll("[data-calendar-mode]").forEach(button => {
      button.addEventListener("click",() => {
        state.mode = button.dataset.calendarMode;
        state.current = new Date(state.selected.getFullYear(),state.selected.getMonth(),state.selected.getDate());
        render();
      });
    });
    $("calendarSearch").addEventListener("input",event => {state.search=event.target.value.trim();render();});
    $("calendarCategoryFilter").addEventListener("change",event => {state.category=event.target.value;render();});
    $("calendarEventForm").addEventListener("submit",saveEvent);
    $("calendarModalClose").addEventListener("click",closeForm);
    $("calendarCancelButton").addEventListener("click",closeForm);
    $("calendarDeleteButton").addEventListener("click",deleteEvent);
    $("calendarEventAllDay").addEventListener("change",updateTimeFields);
    $("calendarModal").addEventListener("click",event => {if(event.target === $("calendarModal"))closeForm();});
    $("calendarReminderButton").addEventListener("click",enableReminders);
    $("calendarExportButton").addEventListener("click",exportCalendar);
    document.addEventListener("keydown",event => {if(event.key==="Escape" && !$("calendarModal").hidden)closeForm();});
    document.querySelectorAll('.rail-link[data-view]').forEach(button => {
      button.addEventListener("click",() => showCalendar(button.dataset.view === "calendar"));
    });
    if ("Notification" in window && Notification.permission === "granted") {
      $("calendarReminderStatus").textContent = "Enabled · while THURSDAY is open";
      $("calendarReminderButton").textContent = "Enabled";
    }
    $("calendarView").hidden = true;
    render();
    checkReminders();
    window.setInterval(checkReminders,30000);
  }

  window.THURSDAY_CALENDAR = {
    open:() => document.querySelector('.rail-link[data-view="calendar"]')?.click(),
    refresh:async() => {state.events=await CalendarStore.list();render();}
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init);
  else init();
})();