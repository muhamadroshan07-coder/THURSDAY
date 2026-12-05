(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  function initJarvisOpening() {
    const standby = $("thursdayStandby");
    if (!standby) return;
    document.body.classList.add("jarvis-hud-active");
    standby.hidden = false;

    // The opening screen stays deliberately minimal: central orb, orbital graphics and status.
    const orb = $("thursdayCentreOrb");
    if (orb && !orb.querySelector(".jarvis-orbit-svg")) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "jarvis-orbit-svg");
      svg.setAttribute("viewBox", "0 0 240 240");
      svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = '<defs><linearGradient id="thursdayArcGradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6cb8e8" stop-opacity=".12"/><stop offset=".5" stop-color="#c9edff" stop-opacity=".92"/><stop offset="1" stop-color="#398dd0" stop-opacity=".16"/></linearGradient></defs><circle class="jarvis-orbit-ticks" cx="120" cy="120" r="111" stroke-dasharray="1 5.4"/><circle class="jarvis-orbit-ticks" cx="120" cy="120" r="99" stroke-dasharray="5 15" opacity=".35"/><circle class="jarvis-orbit-arc arc-a" cx="120" cy="120" r="105"/><circle class="jarvis-orbit-arc arc-b" cx="120" cy="120" r="94"/><circle class="jarvis-orbit-arc arc-c" cx="120" cy="120" r="115"/><g class="jarvis-orbit-dots"><circle cx="15" cy="120" r="1.4"/><circle cx="225" cy="120" r="1.2"/><circle cx="120" cy="15" r="1.1"/><circle cx="120" cy="225" r="1.3"/></g>';
      orb.append(svg);
    }

    window.THURSDAY_INTERFACE = {
      open: (tab = "assistant") => {
        window.THURSDAY_HANDS?.open?.();
        window.THURSDAY_HANDS?.showTab?.(tab);
      },
      showInterface: () => {
        standby.hidden = false;
        document.body.classList.add("jarvis-hud-active");
      }
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initJarvisOpening, { once: true });
  else initJarvisOpening();
})();
