/* THURSDAY Cyber Operations: honest browser diagnostics and authorised network guidance. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const el = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = String(value);
    return node;
  };
  const add = (parent, tag, cls, value) => { const node = el(tag, cls, value); parent.append(node); return node; };

  function build() {
    const pane = document.querySelector('[data-hand-pane="cyber"]');
    if (!pane || $("thursdayNetworkCentre")) return;
    const centre = el("section", "thursday-network-centre");
    centre.id = "thursdayNetworkCentre";
    const heading = add(centre, "div", "thursday-network-heading");
    const intro = add(heading, "div");
    add(intro, "span", "thursday-create-kicker", "NETWORK INTELLIGENCE / BROWSER-PERMITTED DATA");
    add(intro, "h3", "", "NETWORK & FIREWALL CENTRE");
    add(intro, "p", "", "Live browser connectivity diagnostics, THURSDAY service-origin visibility, and a secure checklist for your own Mac and Wi-Fi router.");
    add(heading, "span", "thursday-network-badge", "READ-ONLY");
    const grid = add(centre, "div", "thursday-network-metrics");
    [["CONNECTIVITY", "thursdayNetworkOnline"],["SECURE CONTEXT", "thursdayNetworkSecure"],["CONNECTION TYPE", "thursdayNetworkType"],["MAC FIREWALL", "thursdayMacFirewall"]].forEach(pair => {
      const card = add(grid, "article", "thursday-network-card");
      add(card, "small", "", pair[0]);
      const value = add(card, "strong", "", "CHECKING…"); value.id = pair[1];
      add(card, "span", "", pair[1] === "thursdayMacFirewall" ? "Cannot be read from this website" : "Browser-reported only");
    });
    const actions = add(centre, "div", "thursday-network-actions");
    const refresh = add(actions, "button", "thursday-network-primary", "REFRESH DIAGNOSTICS");
    refresh.type = "button";
    const status = add(actions, "span", "thursday-network-status", "Waiting for browser diagnostics…");
    status.id = "thursdayNetworkStatus";
    const originsCard = add(centre, "section", "thursday-network-subcard");
    add(originsCard, "h4", "", "THURSDAY WEB SERVICE ORIGINS");
    add(originsCard, "p", "", "These are web origins that this page has loaded or contacted according to browser performance entries. They are not nearby Wi-Fi networks, device names, IP scans or a list of connected people.");
    const origins = add(originsCard, "div", "thursday-network-origin-list");
    origins.id = "thursdayNetworkOrigins";
    const limits = add(centre, "section", "thursday-network-subcard");
    add(limits, "h4", "", "THURSDAY SERVER DEFENCE POLICY");
    add(limits, "p", "", "Configured application-layer controls in the THURSDAY API code. A browser page cannot independently verify the live server, hosting firewall, router or macOS firewall state.");
    const controls = [
      ["Origin checks", "Mutation requests from unapproved browser origins are rejected."],
      ["Request size", "API request bodies are limited to 1 MB."],
      ["Rate limits", "Chat: 12/min; status: 30/min; other API routes: 120/min per process. This is not a distributed WAF."],
      ["Response headers", "CSP, frame protection, MIME sniffing protection, referrer policy and HSTS on HTTPS."],
      ["Cache policy", "API responses use no-store so private responses are not cached."]
    ];
    const list = add(limits, "div", "thursday-network-checks");
    controls.forEach(item => {
      const row = add(list, "article", "thursday-network-check");
      add(row, "strong", "", item[0]); add(row, "span", "", item[1]);
    });
    const wifi = add(centre, "section", "thursday-network-subcard thursday-wifi-recovery");
    add(wifi, "h4", "", "FIND A SAVED WI-FI PASSWORD ON YOUR OWN MAC");
    add(wifi, "p", "", "THURSDAY cannot read Keychain or reveal passwords from nearby networks. On your Mac, macOS can show a saved Wi-Fi password after you authenticate as the account owner.");
    const steps = add(wifi, "ol", "thursday-wifi-steps");
    [
      "Open Applications → Utilities → Keychain Access.",
      "Choose the login keychain (or System if the network is stored there) and search for the exact Wi-Fi network name (SSID).",
      "Open the matching AirPort network password item and select Show password.",
      "Authenticate using your own Mac account when macOS asks. Only use credentials for a network you own or are authorised to manage."
    ].forEach(value => add(steps, "li", "", value));
    add(wifi, "p", "thursday-network-note", "Do not paste saved passwords into THURSDAY, GitHub, chat, screenshots or source code. If the item is not available, ask the network owner or administrator for access.");
    const macFirewall = add(centre, "section", "thursday-network-subcard");
    add(macFirewall, "h4", "", "VERIFY YOUR MACOS FIREWALL");
    add(macFirewall, "p", "", "The website cannot read or change this setting. On your own Mac, open Apple menu → System Preferences → Security & Privacy → Firewall. Unlock the settings with your Mac account, then turn the firewall on if it is off.");
    const firewallSteps = add(macFirewall, "ol", "thursday-wifi-steps");
    [
      "Open Firewall Options and review which apps are allowed to accept incoming connections.",
      "Remove exceptions you do not recognise or no longer need; keep exceptions for trusted apps you actively use.",
      "Enable stealth mode if the option is available, then lock the settings again."
    ].forEach(value => add(firewallSteps, "li", "", value));
    add(macFirewall, "p", "thursday-network-note", "These are manual steps, not a remotely executed change. macOS may display slightly different labels depending on the version.");

    const checklist = add(centre, "section", "thursday-network-subcard");
    add(checklist, "h4", "", "WI-FI ROUTER HARDENING CHECKLIST");
    const checklistGrid = add(checklist, "div", "thursday-router-checklist");
    [
      "Use WPA3-Personal where supported, or WPA2-AES. Avoid WEP and obsolete mixed modes.",
      "Disable WPS if it is not needed.",
      "Change the router administrator password from its default and keep it different from the Wi-Fi password.",
      "Install firmware updates from the router manufacturer.",
      "Use a separate guest network for visitors and untrusted smart devices.",
      "Use a long, unique Wi-Fi passphrase and share it only with people who need access."
    ].forEach(value => {
      const row = add(checklistGrid, "label", "thursday-router-item");
      const check = document.createElement("input"); check.type = "checkbox"; check.checked = false;
      const text = add(row, "span", "", value); row.prepend(check);
    });
    const note = add(centre, "p", "thursday-network-disclaimer", "Browser boundary: a normal website cannot enumerate macOS Wi-Fi SSIDs, inspect nearby devices, read saved Keychain passwords, or switch the Mac/router firewall. No scan has been performed and no network password has been retrieved.");
    pane.insertBefore(centre, pane.querySelector(".thursday-cyber-scope") || pane.firstChild);
    refresh.addEventListener("click", () => refreshDiagnostics(status, origins));
    refreshDiagnostics(status, origins);
  }

  function refreshDiagnostics(status, origins) {
    const online = navigator.onLine;
    const secure = window.isSecureContext === true && location.protocol === "https:";
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    $("thursdayNetworkOnline").textContent = online ? "ONLINE" : "OFFLINE";
    $("thursdayNetworkOnline").dataset.state = online ? "ok" : "warn";
    $("thursdayNetworkSecure").textContent = secure ? "HTTPS · SECURE" : "NOT VERIFIED";
    $("thursdayNetworkSecure").dataset.state = secure ? "ok" : "warn";
    $("thursdayNetworkType").textContent = connection ? [connection.effectiveType, connection.downlink ? connection.downlink + " Mb/s" : ""].filter(Boolean).join(" · ") : "NOT EXPOSED";
    $("thursdayMacFirewall").textContent = "MANUAL CHECK";
    $("thursdayMacFirewall").dataset.state = "warn";
    const entries = performance.getEntriesByType ? performance.getEntriesByType("resource") : [];
    const found = new Set([location.origin]);
    entries.forEach(entry => {
      try { const url = new URL(entry.name); if (url.protocol === "https:" || url.protocol === "http:") found.add(url.origin); } catch (_) {}
    });
    origins.replaceChildren();
    Array.from(found).sort().forEach(origin => add(origins, "span", "thursday-network-origin", origin));
    status.textContent = (online ? "Browser reports an internet connection." : "Browser reports no internet connection.") +
      " Connection details depend on browser support. No Wi-Fi scan was run.";
    status.dataset.state = online && secure ? "ok" : "warn";
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();