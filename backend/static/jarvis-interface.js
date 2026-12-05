(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  function addHud() {
    const standby = $("thursdayStandby");
    if (!standby) return;
    document.body.classList.add("jarvis-hud-active");
    standby.hidden = false;
    if ($("thursdayHandPanel")) $("thursdayHandPanel").dataset.interface = "jarvis-hud";
    if (standby.querySelector(".jarvis-hud-layout")) return;

    const layout = document.createElement("div");
    layout.className = "jarvis-hud-layout";
    layout.innerHTML = `
      <div class="jarvis-hud-column jarvis-hud-column-left">
        <section class="jarvis-hud-card">
          <div class="jarvis-hud-label"><span>01 / SYSTEM CORE</span><span>● ONLINE</span></div>
          <div class="jarvis-hud-value">THURSDAY AI</div>
          <div class="jarvis-hud-sub">VOICE · REASONING · VISION · WORKSPACE</div>
          <div class="jarvis-hud-meter"><i></i></div>
        </section>
        <section class="jarvis-hud-card">
          <div class="jarvis-hud-label"><span>02 / ACTIVE CHANNEL</span><span>LIVE</span></div>
          <div class="jarvis-hud-value" id="jarvisHudVoiceState">VOICE STANDBY</div>
          <div class="jarvis-hud-sub">Microphone permission is requested only when you activate voice.</div>
        </section>
        <section class="jarvis-hud-card">
          <div class="jarvis-hud-label"><span>03 / COMMAND INPUT</span></div>
          <div class="jarvis-hud-value">NATURAL LANGUAGE</div>
          <div class="jarvis-hud-sub">Describe an idea, a task or a device. THURSDAY will interpret the request and plan the next steps.</div>
          <button class="jarvis-hud-action" type="button" data-jarvis-tab="assistant"><span>OPEN ASSISTANT</span><span>↗</span></button>
        </section>
      </div>
      <div></div>
      <div class="jarvis-hud-column jarvis-hud-column-right">
        <section class="jarvis-hud-card">
          <div class="jarvis-hud-label"><span>LOCAL TIME</span><span>● SYNC</span></div>
          <div class="jarvis-hud-clock" id="jarvisHudClock">--:--:--</div>
          <div class="jarvis-hud-sub" id="jarvisHudDate">Synchronising local time</div>
        </section>
        <section class="jarvis-hud-card">
          <div class="jarvis-hud-label"><span>04 / WORKSPACES</span></div>
          <button class="jarvis-hud-action" type="button" data-jarvis-tab="creator"><span>ENGINEERING / 3D CREATOR</span><span>↗</span></button>
          <button class="jarvis-hud-action" type="button" data-jarvis-tab="study"><span>STUDY COMMAND</span><span>↗</span></button>
          <button class="jarvis-hud-action" type="button" data-jarvis-tab="disk"><span>LOCAL DISK EXPLORER</span><span>↗</span></button>
          <button class="jarvis-hud-action" type="button" data-jarvis-tab="history"><span>MEMORY / HISTORY</span><span>↗</span></button>
        </section>
        <section class="jarvis-hud-card">
          <div class="jarvis-hud-label"><span>05 / DESIGN DIRECTIVE</span></div>
          <div class="jarvis-hud-value">UNDERSTAND → PLAN → BUILD</div>
          <div class="jarvis-hud-sub">Concepts, circuit plans, component research and enclosure design — with verification status shown clearly.</div>
        </section>
      </div>`;
    standby.insertBefore(layout, standby.querySelector("#thursdayCentreOrb"));

    const openTab = (name) => {
      window.THURSDAY_HANDS?.open?.();
      window.THURSDAY_HANDS?.showTab?.(name);
    };
    layout.querySelectorAll("[data-jarvis-tab]").forEach(button => {
      button.addEventListener("click", () => openTab(button.dataset.jarvisTab || "assistant"));
    });

    const clock = $("jarvisHudClock");
    const date = $("jarvisHudDate");
    const updateClock = () => {
      const now = new Date();
      if (clock) clock.textContent = new Intl.DateTimeFormat("en-GB", {hour:"2-digit", minute:"2-digit", second:"2-digit"}).format(now);
      if (date) date.textContent = new Intl.DateTimeFormat("en-GB", {weekday:"long", day:"2-digit", month:"long", year:"numeric"}).format(now);
    };
    updateClock();
    window.setInterval(updateClock, 1000);

    const voice = $("voiceState");
    const voiceText = $("jarvisHudVoiceState");
    if (voice && voiceText) {
      const observer = new MutationObserver(() => {
        voiceText.textContent = voice.textContent || "VOICE STANDBY";
      });
      observer.observe(voice, {childList:true, subtree:true, characterData:true});
      voiceText.textContent = voice.textContent || "VOICE STANDBY";
    }

    window.THURSDAY_JARVIS = {
      open: (tab = "assistant") => openTab(tab),
      showInterface: () => { standby.hidden = false; document.body.classList.add("jarvis-hud-active"); },
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addHud, {once:true});
  else addHud();
})();
