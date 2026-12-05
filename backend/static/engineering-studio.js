(() => {
  "use strict";

  const STYLE_ID = "thursday-engineering-studio-style";
  const PANEL_ID = "thursdayEngineeringPlan";
  let latestPlan = null;

  const styles = `
    #${PANEL_ID}{margin:18px 0;padding:18px;border:1px solid rgba(71,201,239,.24);border-radius:18px;background:linear-gradient(145deg,rgba(4,21,38,.94),rgba(5,13,26,.92));color:#e7f7ff;box-shadow:0 12px 36px rgba(0,0,0,.22)}
    #${PANEL_ID} .eng-head{display:flex;justify-content:space-between;gap:14px;align-items:flex-start;flex-wrap:wrap}
    #${PANEL_ID} .eng-kicker{font-size:10px;letter-spacing:.18em;color:#69d9f4;font-weight:800}
    #${PANEL_ID} h3{font-size:17px;letter-spacing:.08em;margin:5px 0}
    #${PANEL_ID} p,#${PANEL_ID} li{font-size:12px;line-height:1.55;color:#bfd0dc}
    #${PANEL_ID} .eng-status{font-size:10px;letter-spacing:.1em;padding:6px 9px;border:1px solid rgba(112,214,243,.3);border-radius:999px;color:#9be9ff;background:rgba(23,110,143,.12)}
    #${PANEL_ID} .eng-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}
    #${PANEL_ID} .eng-card{min-width:0;border:1px solid rgba(135,184,211,.16);border-radius:12px;padding:12px;background:rgba(8,27,43,.62)}
    #${PANEL_ID} .eng-card h4{font-size:11px;letter-spacing:.1em;color:#8bdff3;margin:0 0 9px}
    #${PANEL_ID} .eng-card ul{margin:0;padding-left:17px}
    #${PANEL_ID} .eng-card li+li{margin-top:5px}
    #${PANEL_ID} .eng-wide{grid-column:1/-1}
    #${PANEL_ID} .eng-table-wrap{overflow-x:auto}
    #${PANEL_ID} table{width:100%;border-collapse:collapse;font-size:11px;min-width:480px}
    #${PANEL_ID} th,#${PANEL_ID} td{text-align:left;vertical-align:top;padding:8px;border-bottom:1px solid rgba(135,184,211,.14)}
    #${PANEL_ID} th{color:#8bdff3;font-weight:700}
    #${PANEL_ID} td{color:#c8d9e4}
    #${PANEL_ID} .eng-muted{color:#829baa}
    #${PANEL_ID} .eng-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
    #${PANEL_ID} button{border:1px solid rgba(94,201,235,.34);border-radius:9px;background:rgba(15,91,123,.24);color:#d9f7ff;padding:9px 11px;font-size:10px;letter-spacing:.07em;font-weight:800;cursor:pointer}
    #${PANEL_ID} button:hover{background:rgba(31,145,181,.3)}
    #${PANEL_ID} button:disabled{opacity:.38;cursor:not-allowed}
    #${PANEL_ID} a{color:#8be5ff;text-decoration:underline}
    #${PANEL_ID} .eng-warning{border-left:3px solid #dfa85a;padding:8px 10px;background:rgba(128,84,23,.12);margin:8px 0}
    #${PANEL_ID} .eng-good{color:#9ae3be}
    @media(max-width:680px){#${PANEL_ID} .eng-grid{grid-template-columns:1fr}#${PANEL_ID} .eng-wide{grid-column:auto}}
  `;

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = styles;
    document.head.append(style);
  }

  function ensurePanel() {
    let panel = document.getElementById(PANEL_ID);
    if (panel) return panel;
    const creator = document.querySelector('[data-hand-pane="creator"]');
    if (!creator) return null;
    panel = document.createElement("section");
    panel.id = PANEL_ID;
    panel.setAttribute("aria-live", "polite");
    panel.innerHTML = '<div class="eng-head"><div><span class="eng-kicker">THURSDAY LAB / ENGINEERING CO-PILOT</span><h3>ENGINEERING DESIGN REVIEW</h3><p>Describe a device in the main assistant. THURSDAY will turn the request into a component plan, connection map and enclosure brief.</p></div><span class="eng-status">AWAITING DESIGN</span></div><p class="eng-muted">No engineering plan has been generated in this session.</p>';
    panel.hidden = true;
    const creatorToolbar = creator.querySelector(".thursday-create-toolbar");
    if (creatorToolbar?.nextSibling) creator.insertBefore(panel, creatorToolbar.nextSibling);
    else creator.append(panel);
    return panel;
  }

  function textNode(tag, value, className) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = String(value ?? "");
    return el;
  }

  function safeArray(value, limit = 40) {
    return Array.isArray(value) ? value.slice(0, limit) : [];
  }

  function safeUrl(raw) {
    try {
      const url = new URL(String(raw || ""));
      return url.protocol === "https:" ? url.href : "";
    } catch (_) { return ""; }
  }

  function appendList(card, values, emptyText) {
    const list = document.createElement("ul");
    const entries = safeArray(values, 24);
    if (!entries.length) {
      list.append(textNode("li", emptyText || "None supplied.", "eng-muted"));
    } else {
      entries.forEach(item => {
        const label = typeof item === "string" ? item : (item?.name || item?.details || item?.question || JSON.stringify(item));
        list.append(textNode("li", label));
      });
    }
    card.append(list);
  }

  function addCard(grid, title, wide = false) {
    const card = document.createElement("section");
    card.className = "eng-card" + (wide ? " eng-wide" : "");
    card.append(textNode("h4", title));
    grid.append(card);
    return card;
  }

  function validatePlan(plan) {
    if (!plan || typeof plan !== "object" || Array.isArray(plan)) return false;
    if (!Array.isArray(plan.components) || plan.components.length > 24) return false;
    if (!Array.isArray(plan.connections) || plan.connections.length > 48) return false;
    return true;
  }

  function getDimensions(enclosure) {
    const dims = enclosure?.dimensionsMm;
    if (!dims || typeof dims !== "object") return null;
    const length = Number(dims.length);
    const width = Number(dims.width);
    const height = Number(dims.height);
    const wall = Number(enclosure.wallThicknessMm);
    if (![length, width, height, wall].every(Number.isFinite)) return null;
    if (length < 20 || width < 20 || height < 10 || length > 1000 || width > 1000 || height > 500 || wall < 0.8 || wall > 20) return null;
    if (wall * 2 >= Math.min(length, width) || wall >= height) return null;
    return { length, width, height, wall };
  }

  function generateOpenScad(enclosure) {
    const d = getDimensions(enclosure);
    if (!d) throw new Error("Valid enclosure dimensions are required.");
    const clearance = 0.25;
    const lidDepth = Math.max(2, Math.min(5, d.wall * 2));
    return `// THURSDAY Engineering Co-Pilot — enclosure concept
// Material requested: ${String(enclosure.material || "unspecified").replace(/[^a-zA-Z0-9 ._-]/g, "").slice(0, 50)}
// Dimensions are in millimetres. Confirm all board, connector, antenna and mounting measurements before fabrication.
// This is a parametric concept model, not a manufacturing certification.

$fn = 48;
case_length = ${d.length};
case_width = ${d.width};
case_height = ${d.height};
wall = ${d.wall};
lid_clearance = ${clearance};
lid_depth = ${lidDepth};

module tray() {
  difference() {
    cube([case_length, case_width, case_height]);
    translate([wall, wall, wall])
      cube([case_length - 2*wall, case_width - 2*wall, case_height]);
  }
}

module lid() {
  union() {
    cube([case_length, case_width, wall]);
    translate([wall + lid_clearance, wall + lid_clearance, -lid_depth])
      cube([case_length - 2*(wall + lid_clearance),
            case_width - 2*(wall + lid_clearance), lid_depth]);
  }
}

// Assembly layout: tray on the left, removable lid beside it.
tray();
translate([case_length + 8, 0, 0]) lid();
`;
  }

  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function componentName(plan, id) {
    const item = plan.components.find(part => String(part.id) === String(id));
    return item ? (item.name || item.type || item.id) : (id || "Unknown part");
  }

  function renderPlan(plan) {
    if (!validatePlan(plan)) return;
    latestPlan = plan;
    addStyles();
    const panel = ensurePanel();
    if (!panel) return;
    panel.replaceChildren();
    panel.hidden = false;

    const head = document.createElement("div");
    head.className = "eng-head";
    const intro = document.createElement("div");
    intro.append(
      textNode("span", "THURSDAY LAB / ENGINEERING CO-PILOT", "eng-kicker"),
      textNode("h3", plan.title || "Untitled engineering design"),
      textNode("p", plan.summary || "A first-pass engineering plan has been prepared.")
    );
    const status = textNode("span", String(plan.readiness || "DRAFT").replace(/_/g, " ").toUpperCase(), "eng-status");
    head.append(intro, status);
    panel.append(head);

    const grid = document.createElement("div");
    grid.className = "eng-grid";

    const bom = addCard(grid, "BILL OF MATERIALS");
    const componentList = safeArray(plan.components, 24);
    const bomList = document.createElement("ul");
    if (!componentList.length) bomList.append(textNode("li", "Components have not been specified.", "eng-muted"));
    componentList.forEach(part => {
      const qty = Math.max(1, Math.min(99, Number(part.quantity) || 1));
      const detail = [part.name || part.type || part.id, "×" + qty, part.exactModel || "Exact model not selected", part.purpose].filter(Boolean).join(" · ");
      bomList.append(textNode("li", detail));
    });
    bom.append(bomList);

    const power = addCard(grid, "POWER & ELECTRICAL");
    if (plan.power && typeof plan.power === "object") {
      appendList(power, [
        plan.power.sourceName || "Power source not specified",
        Number.isFinite(Number(plan.power.nominalVoltageV)) ? "Nominal voltage: " + plan.power.nominalVoltageV + " V" : "Voltage: not established",
        plan.power.notes || "Confirm the supply and protection requirements against the exact board documentation."
      ], "Power architecture not supplied.");
    } else appendList(power, [], "Power architecture not supplied.");

    const connections = addCard(grid, "CONNECTION MAP", true);
    const connectionRows = safeArray(plan.connections, 48);
    if (!connectionRows.length) {
      connections.append(textNode("p", "No connections have been specified yet.", "eng-muted"));
    } else {
      const wrap = document.createElement("div");
      wrap.className = "eng-table-wrap";
      const table = document.createElement("table");
      const thead = document.createElement("thead");
      const header = document.createElement("tr");
      ["FROM / PIN", "TO / PIN", "SIGNAL", "CHECK"].forEach(label => header.append(textNode("th", label)));
      thead.append(header);
      const tbody = document.createElement("tbody");
      connectionRows.forEach(link => {
        const tr = document.createElement("tr");
        tr.append(
          textNode("td", componentName(plan, link.fromId) + " / " + (link.fromPin || "pin TBD")),
          textNode("td", componentName(plan, link.toId) + " / " + (link.toPin || "pin TBD")),
          textNode("td", [link.signal || "unspecified", link.nominalVoltageV != null ? link.nominalVoltageV + " V" : ""].filter(Boolean).join(" · ")),
          textNode("td", String(link.verification || "unverified").replace(/_/g, " ").toUpperCase())
        );
        tbody.append(tr);
      });
      table.append(thead, tbody);
      wrap.append(table);
      connections.append(wrap);
    }

    const enclosure = plan.enclosure && typeof plan.enclosure === "object" ? plan.enclosure : {};
    const enclosureCard = addCard(grid, "ENCLOSURE & MECHANICAL FIT");
    const dims = enclosure.dimensionsMm;
    const dimensionText = dims && [dims.length, dims.width, dims.height].every(v => Number.isFinite(Number(v)))
      ? Number(dims.length) + " × " + Number(dims.width) + " × " + Number(dims.height) + " mm"
      : "Dimensions not established";
    appendList(enclosureCard, [
      "Shape: " + (enclosure.shape || "not specified"),
      "Material: " + (enclosure.material || "not selected"),
      "Outer size: " + dimensionText,
      "Wall thickness: " + (enclosure.wallThicknessMm ?? "not specified") + " mm",
      enclosure.mountingNotes || "Mounting points need measured board dimensions.",
      enclosure.connectorAccess || "Connector and cable access needs review."
    ]);

    const checks = addCard(grid, "ENGINEERING CHECKS");
    appendList(checks, safeArray(plan.checks, 24).map(item => {
      const state = item?.status ? "[" + String(item.status).toUpperCase() + "] " : "";
      return state + (item?.name || "Check") + " — " + (item?.details || "");
    }), "No checks supplied.");

    const assumptions = addCard(grid, "ASSUMPTIONS & OPEN QUESTIONS");
    appendList(assumptions, safeArray(plan.assumptions, 16), "No assumptions listed.");
    if (safeArray(plan.questions, 12).length) {
      const questionTitle = textNode("p", "Questions needed to finish the design:");
      questionTitle.style.fontWeight = "800";
      assumptions.append(questionTitle);
      appendList(assumptions, plan.questions, "No open questions.");
    }

    const warnings = safeArray(plan.warnings, 16);
    if (warnings.length) {
      const warningCard = addCard(grid, "SAFETY & LIMITATIONS", true);
      const warningBox = textNode("p", warnings.join(" "));
      warningBox.className = "eng-warning";
      warningCard.append(warningBox);
    }

    const sources = safeArray(plan.sources, 12);
    if (sources.length) {
      const sourceCard = addCard(grid, "REFERENCE SOURCES", true);
      const list = document.createElement("ul");
      sources.forEach(source => {
        const href = safeUrl(source?.url);
        const li = document.createElement("li");
        if (href) {
          const a = document.createElement("a");
          a.href = href;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = String(source.title || href).slice(0, 140);
          li.append(a);
        } else li.textContent = String(source?.title || "Source URL unavailable");
        list.append(li);
      });
      sourceCard.append(list);
    }

    panel.append(grid);
    const caveat = textNode("p", "Design status: " + String(plan.readiness || "draft") + ". This is an AI-generated concept, not an electrical simulation or certified design. Verify exact part numbers, pinouts, current limits, clearances and physical dimensions against manufacturer documentation before building.");
    caveat.className = "eng-warning";
    panel.append(caveat);

    const actions = document.createElement("div");
    actions.className = "eng-actions";
    const preview = textNode("button", "OPEN / REFRESH 3D PREVIEW");
    preview.type = "button";
    preview.addEventListener("click", () => window.THURSDAY_HANDS?.showEngineeringPlan?.(latestPlan));
    actions.append(preview);

    const jsonButton = textNode("button", "DOWNLOAD DESIGN JSON");
    jsonButton.type = "button";
    jsonButton.addEventListener("click", () => {
      const safeTitle = String(plan.title || "engineering-design").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "engineering-design";
      downloadFile(safeTitle + ".json", JSON.stringify(plan, null, 2), "application/json");
    });
    actions.append(jsonButton);

    const scadButton = textNode("button", "DOWNLOAD OPENSCAD ENCLOSURE CONCEPT");
    scadButton.type = "button";
    const validDimensions = !!getDimensions(enclosure);
    scadButton.disabled = !validDimensions;
    scadButton.title = validDimensions ? "Export a parametric enclosure concept." : "Add valid length, width, height and wall thickness before exporting.";
    scadButton.addEventListener("click", () => {
      try {
        const safeTitle = String(plan.title || "enclosure").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "enclosure";
        downloadFile(safeTitle + "-enclosure.scad", generateOpenScad(enclosure), "text/plain");
      } catch (error) { window.alert(error.message || "Could not generate the enclosure file."); }
    });
    actions.append(scadButton);
    panel.append(actions);

    const creator = panel.closest('[data-hand-pane="creator"]');
    if (creator) {
      creator.scrollTo?.({ top: 0, behavior: "smooth" });
    }
  }

  function init() {
    addStyles();
    ensurePanel();
    window.THURSDAY_ENGINEERING_STUDIO = { renderPlan, getLatestPlan: () => latestPlan };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
