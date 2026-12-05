(() => {
"use strict";
const ROOT="thursdayCreatorCopilot";
const PART_TYPES=new Set(["v8-engine","car-model","car-chassis","transmission","gearbox","differential","driveshaft","cooling-system","radiator","fuel-system","exhaust-system","intake-system","engine-mounts","ecu","suspension","brake-system","alternator","starter-motor","jet-engine","piston-engine","electric-motor","hydraulic-actuator","gyroscope","robot-arm","wind-turbine","sensor-array","battery","esp32","mcu","arduino-uno","arduino-nano","arduino-mega","raspberry-pi-pico","sensor","temperature","humidity","distance","motion","light","led","oled","lcd","servo","dc-motor","stepper-motor","relay","resistor","capacitor","diode","mosfet","breadboard"]);
const SHAPES=new Set(["box","cylinder","sphere","torus","cone"]);
let panel,review=null,busy=false;
const css=[
'#thursdayCreatorCopilot{position:absolute;z-index:1200;inset:54px 12px 38px;display:flex;justify-content:center;padding:clamp(8px,2vw,24px);background:rgba(0,5,12,.84);backdrop-filter:blur(16px);overflow:auto}',
'#thursdayCreatorCopilot[hidden]{display:none!important}',
'#thursdayCreatorCopilot .cc-window{display:flex;flex-direction:column;width:min(1500px,100%);max-height:100%;border:1px solid rgba(104,221,244,.3);border-radius:16px;background:linear-gradient(145deg,rgba(5,24,39,.98),rgba(2,9,19,.98));color:#e4f8ff;overflow:hidden}',
'#thursdayCreatorCopilot .cc-head,#thursdayCreatorCopilot .cc-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid rgba(117,213,237,.17);background:rgba(3,17,30,.92)}',
'#thursdayCreatorCopilot .cc-head h2{font:600 18px "Space Grotesk",sans-serif;letter-spacing:1px;margin:4px 0;color:#e8fbff}',
'#thursdayCreatorCopilot .cc-head p,#thursdayCreatorCopilot .cc-help{font-size:9px;line-height:1.5;color:#88aebe;margin:4px 0}',
'#thursdayCreatorCopilot .cc-kicker,#thursdayCreatorCopilot .cc-label{font:700 9px "Space Grotesk",sans-serif;letter-spacing:1.5px;color:#72d8f1}',
'#thursdayCreatorCopilot button{border:1px solid rgba(102,205,232,.3);border-radius:8px;padding:9px 12px;background:rgba(18,91,119,.28);color:#d9f8ff;font:700 9px "Space Grotesk",sans-serif;letter-spacing:.5px;cursor:pointer}',
'#thursdayCreatorCopilot button:disabled{opacity:.38;cursor:not-allowed}',
'#thursdayCreatorCopilot .cc-grid{display:grid;grid-template-columns:minmax(300px,.78fr) minmax(0,1.22fr);gap:12px;padding:12px;flex:1;min-height:0;overflow:hidden}',
'#thursdayCreatorCopilot .cc-card{min-width:0;min-height:0;border:1px solid rgba(113,191,216,.18);border-radius:12px;background:rgba(4,18,30,.76);overflow:hidden}',
'#thursdayCreatorCopilot .cc-input{display:flex;flex-direction:column;gap:9px;padding:12px;overflow:auto}',
'#thursdayCreatorCopilot .cc-field{display:grid;gap:5px}',
'#thursdayCreatorCopilot .cc-field label{font:700 8px "Space Grotesk",sans-serif;letter-spacing:1px;color:#9fc5d2}',
'#thursdayCreatorCopilot input[type=text],#thursdayCreatorCopilot textarea{width:100%;box-sizing:border-box;border:1px solid rgba(112,195,220,.23);border-radius:8px;padding:10px;background:rgba(0,7,15,.8);color:#e7faff;font:11px/1.55 "DM Sans",sans-serif}',
'#thursdayCreatorCopilot textarea{min-height:100px;resize:vertical}',
'#thursdayCreatorCopilot #ccSpecs{min-height:60px}',
'#thursdayCreatorCopilot .cc-actions{display:flex;gap:7px;flex-wrap:wrap}',
'#thursdayCreatorCopilot .cc-primary{background:linear-gradient(135deg,rgba(11,130,161,.42),rgba(39,90,137,.45));border-color:rgba(93,220,247,.6)}',
'#thursdayCreatorCopilot .cc-inventory{display:grid;gap:5px;max-height:130px;overflow:auto;padding:8px;border:1px solid rgba(110,199,220,.13);border-radius:8px}',
'#thursdayCreatorCopilot .cc-inventory-row{display:flex;justify-content:space-between;gap:8px;color:#c4e1ea;font-size:9px}',
'#thursdayCreatorCopilot .cc-review{display:flex;flex-direction:column;min-height:0;overflow:hidden}',
'#thursdayCreatorCopilot .cc-review-head{display:flex;justify-content:space-between;gap:10px;padding:11px;border-bottom:1px solid rgba(112,197,220,.14)}',
'#thursdayCreatorCopilot .cc-status{font:700 8px "Space Grotesk",sans-serif;color:#91ddec;letter-spacing:.8px}',
'#thursdayCreatorCopilot .cc-results{padding:12px;overflow:auto;min-height:0}',
'#thursdayCreatorCopilot .cc-empty{display:grid;place-items:center;min-height:200px;text-align:center;color:#7d9daa;font-size:11px;line-height:1.7;padding:20px}',
'#thursdayCreatorCopilot .cc-summary{padding:12px;border-left:3px solid #4dd1ec;border-radius:7px;background:rgba(27,117,145,.13);margin-bottom:10px}',
'#thursdayCreatorCopilot .cc-summary h3{font:600 15px "Space Grotesk",sans-serif;margin:0 0 6px;color:#effcff}',
'#thursdayCreatorCopilot .cc-summary p,#thursdayCreatorCopilot .cc-section p,#thursdayCreatorCopilot .cc-section li{font-size:10px;line-height:1.6;color:#c4dce5}',
'#thursdayCreatorCopilot .cc-pill{display:inline-block;margin:0 6px 8px 0;padding:5px 8px;border-radius:99px;background:rgba(14,79,100,.23);border:1px solid rgba(117,209,230,.22);color:#9de6f5;font:700 8px "Space Grotesk",sans-serif}',
'#thursdayCreatorCopilot .cc-section{margin:10px 0;padding:10px;border:1px solid rgba(110,191,214,.14);border-radius:9px}',
'#thursdayCreatorCopilot .cc-section h4{font:700 9px "Space Grotesk",sans-serif;letter-spacing:1px;color:#8edced;margin:0 0 8px}',
'#thursdayCreatorCopilot .cc-row{display:grid;grid-template-columns:minmax(100px,.42fr) minmax(0,1fr);gap:8px;padding:8px 0;border-top:1px solid rgba(111,194,218,.12)}',
'#thursdayCreatorCopilot .cc-row:first-of-type{border-top:0}',
'#thursdayCreatorCopilot .cc-part{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:8px;align-items:start;padding:8px;border:1px solid rgba(108,191,214,.15);border-radius:8px;margin:6px 0;background:rgba(1,11,20,.45)}',
'#thursdayCreatorCopilot .cc-part strong{display:block;color:#e0f7fc;font-size:10px}',
'#thursdayCreatorCopilot .cc-part small{display:block;color:#89aab9;font-size:9px;line-height:1.5;margin-top:3px}',
'#thursdayCreatorCopilot .cc-part-tag{font:700 7px "Space Grotesk",sans-serif;color:#8fdcec;text-align:right}',
'#thursdayCreatorCopilot .cc-part-off{opacity:.55}',
'#thursdayCreatorCopilot .cc-footer{border-top:1px solid rgba(112,197,220,.14);border-bottom:0}',
'#thursdayCreatorCopilot .cc-fitment{border:1px solid rgba(87,204,229,.25);border-radius:10px;padding:10px;background:rgba(2,19,32,.62)}',
'#thursdayCreatorCopilot .cc-fitment summary{cursor:pointer;color:#9cecff;font:700 9px "Space Grotesk",sans-serif;letter-spacing:1px;padding:3px 0 8px}',
'#thursdayCreatorCopilot .cc-fit-selects{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}',
'#thursdayCreatorCopilot .cc-fit-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:8px 0}',
'#thursdayCreatorCopilot .cc-fitment label{display:grid;gap:4px;color:#9fc5d2;font:700 8px "Space Grotesk",sans-serif;letter-spacing:.3px;min-width:0}',
'#thursdayCreatorCopilot .cc-fitment input[type=number],#thursdayCreatorCopilot .cc-fitment input[type=text],#thursdayCreatorCopilot .cc-fitment select{width:100%;min-width:0;box-sizing:border-box;border:1px solid rgba(112,195,220,.23);border-radius:7px;padding:8px;background:rgba(0,7,15,.88);color:#e7faff;font:10px "DM Sans",sans-serif}',
'#thursdayCreatorCopilot .cc-fit-subtitle{margin-top:10px;color:#72d8f1;font:700 8px "Space Grotesk",sans-serif;letter-spacing:1px}',
'#thursdayCreatorCopilot .cc-solver{margin-top:10px;padding:10px;border:1px solid rgba(73,198,229,.3);border-radius:10px;background:linear-gradient(140deg,rgba(5,31,47,.82),rgba(2,11,22,.92))}',
'#thursdayCreatorCopilot .cc-solver h4{margin:0 0 7px;color:#8fe8fa;font:700 10px "Space Grotesk",sans-serif;letter-spacing:1px}',
'#thursdayCreatorCopilot .cc-solver-intro{margin:0 0 9px;color:#b9d6e0;font:10px/1.6 "DM Sans",sans-serif}',
'#thursdayCreatorCopilot .cc-solver-diagnosis{margin:7px 0;padding:8px;border-left:2px solid rgba(255,177,95,.72);background:rgba(56,33,14,.22);color:#d7e9ef;font:10px/1.6 "DM Sans",sans-serif}',
'#thursdayCreatorCopilot .cc-solver-option{margin:8px 0;padding:9px;border:1px solid rgba(112,195,220,.2);border-radius:8px;background:rgba(0,8,17,.68)}',
'#thursdayCreatorCopilot .cc-solver-option h5{margin:0 0 5px;color:#e2faff;font:700 9px "Space Grotesk",sans-serif;letter-spacing:.5px}',
'#thursdayCreatorCopilot .cc-solver-option p{margin:3px 0 8px;color:#a9c5d0;font:9px/1.55 "DM Sans",sans-serif}',
'#thursdayCreatorCopilot .cc-solver-actions{display:flex;gap:6px;flex-wrap:wrap}',
'#thursdayCreatorCopilot .cc-solver-actions button{font-size:8px;padding:8px 9px}',
'#thursdayCreatorCopilot .cc-solver-note{color:#8faeba;font:9px/1.5 "DM Sans",sans-serif;margin-top:8px}',
'#thursdayCreatorCopilot .cc-fit-status-guide{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:9px 0}',
'#thursdayCreatorCopilot .cc-fit-status-card{border:1px solid rgba(125,159,180,.22);border-radius:8px;padding:8px;background:rgba(0,8,17,.68)}',
'#thursdayCreatorCopilot .cc-fit-status-card b{display:block;font:700 9px "Space Grotesk",sans-serif;letter-spacing:.7px;margin-bottom:4px}',
'#thursdayCreatorCopilot .cc-fit-status-card p{margin:0;color:#a9c2ce;font:9px/1.5 "DM Sans",sans-serif}',
'#thursdayCreatorCopilot .cc-fit-status-fail{border-color:rgba(248,110,110,.45);background:rgba(100,20,29,.18)}',
'#thursdayCreatorCopilot .cc-fit-status-fail b{color:#ff9c9c}',
'#thursdayCreatorCopilot .cc-fit-status-warn{border-color:rgba(239,190,91,.4);background:rgba(90,62,13,.16)}',
'#thursdayCreatorCopilot .cc-fit-status-warn b{color:#ffd78e}',
'#thursdayCreatorCopilot .cc-fit-status-pass{border-color:rgba(83,210,154,.38);background:rgba(14,79,53,.16)}',
'#thursdayCreatorCopilot .cc-fit-status-pass b{color:#83e4bc}',
'#thursdayCreatorCopilot .cc-fit-status-live{margin-bottom:9px;padding:10px;border:1px solid rgba(112,195,220,.23);border-radius:8px;background:rgba(0,8,17,.86)}',
'#thursdayCreatorCopilot .cc-fit-status-live b{display:block;font:700 11px "Space Grotesk",sans-serif;letter-spacing:.7px;margin-bottom:4px}',
'#thursdayCreatorCopilot .cc-fit-status-live p{margin:0;color:#c4dce5;font:10px/1.55 "DM Sans",sans-serif}',
'@media(max-width:600px){#thursdayCreatorCopilot .cc-fit-status-guide{grid-template-columns:1fr}}',
'#thursdayCreatorCopilot .cc-fit-result{margin-top:9px;padding:9px;border:1px solid rgba(112,195,220,.2);border-radius:8px;background:rgba(0,8,17,.8);color:#cce8ef;font:10px/1.6 "DM Sans",sans-serif;white-space:normal}',
'#thursdayCreatorCopilot .cc-fit-result .cc-fit-pass{color:#83e4bc}',
'#thursdayCreatorCopilot .cc-fit-result .cc-fit-fail{color:#ff9c9c}',
'#thursdayCreatorCopilot .cc-fit-result .cc-fit-warn{color:#ffd78e}',
'#thursdayCreatorCopilot .cc-fit-result ul{padding-left:17px;margin:6px 0}',
'@media(max-width:600px){#thursdayCreatorCopilot .cc-fit-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#thursdayCreatorCopilot .cc-fit-selects{grid-template-columns:1fr}}',
'@media(max-width:900px){#thursdayCreatorCopilot{inset:48px 7px 34px;padding:6px}#thursdayCreatorCopilot .cc-grid{grid-template-columns:1fr;grid-template-rows:auto minmax(260px,1fr);overflow:auto}#thursdayCreatorCopilot .cc-review{min-height:320px}}',
'@media(max-width:600px){#thursdayCreatorCopilot{inset:42px 4px 28px;padding:4px}#thursdayCreatorCopilot .cc-head p{display:none}#thursdayCreatorCopilot .cc-row{grid-template-columns:1fr;gap:3px}}'
].join("\n");
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;}
function styles(){if(document.getElementById("thursday-creator-copilot-style"))return;const s=document.createElement("style");s.id="thursday-creator-copilot-style";s.textContent=css;document.head.append(s);}
function buildMarkup(){
 const host=document.getElementById("thursdayHandPanel"),toolbar=document.querySelector('[data-hand-pane="creator"] .thursday-create-toolbar');
 if(!host||!toolbar||document.getElementById(ROOT))return;
 const open=document.createElement("button");open.type="button";open.id="thursdayCreatorCopilotOpen";open.textContent="ENGINEERING CO-PILOT";open.title="Analyse your idea and current Creator parts";
 const holo=document.createElement("button");holo.type="button";holo.id="thursdayCreatorHologramToggle";holo.textContent="HOLOGRAM: OFF";holo.setAttribute("aria-pressed","false");
 toolbar.insertBefore(open,document.getElementById("thursdayMechanicalGuideToggle")||null);
 toolbar.insertBefore(holo,document.getElementById("thursdayMechanicalGuideToggle")||null);
 host.insertAdjacentHTML("beforeend",
 '<section id="thursdayCreatorCopilot" role="dialog" aria-modal="true" aria-label="Creator engineering co-pilot" hidden><div class="cc-window">' +
 '<header class="cc-head"><div><span class="cc-kicker">THURSDAY / USER-DIRECTED ENGINEERING</span><h2>ENGINEERING CO-PILOT</h2><p>You define the machine. THURSDAY analyses your design and waits for your approval before adding anything.</p></div><div><button type="button" id="ccRefreshInventory">REFRESH INVENTORY</button> <button type="button" id="ccClose" aria-label="Close">×</button></div></header>' +
 '<div class="cc-user-control"><b>DESIGN AUTHORITY: YOU</b><span>·</span><span>No automatic part insertion or redesign</span></div><div class="cc-grid">' +
 '<section class="cc-card cc-input"><div class="cc-label">01 / YOUR IDEA & TARGET</div>' +
 '<div class="cc-field"><label for="ccIdea">WHAT DO YOU WANT TO CREATE?</label><textarea id="ccIdea" maxlength="3000" placeholder="Example: I want a V8 engine concept and want to study how it could integrate into a car. Tell me what other systems would be needed."></textarea></div>' +
 '<div class="cc-field"><label for="ccVehicle">TARGET VEHICLE / MACHINE</label><input id="ccVehicle" type="text" maxlength="180" placeholder="Make, model, year, platform, or leave unknown"></div>' +
 '<div class="cc-field"><label for="ccSpecs">KNOWN SPECIFICATIONS / CONSTRAINTS (OPTIONAL)</label><textarea id="ccSpecs" maxlength="1500" placeholder="Known dimensions, mass, manufacturer data, clearances, goals or questions. Do not guess values."></textarea></div>' +
 '<div class="cc-actions"><button type="button" class="cc-primary" id="ccAnalyzeIdea">ANALYSE MY IDEA</button><button type="button" id="ccAnalyzeAssembly">CHECK CURRENT ASSEMBLY</button></div>' +
 '<p class="cc-help">An idea review creates a proposal only. An assembly review reads the objects you have actually placed. Neither action changes your scene.</p>' +
 '<details class="cc-fitment" id="ccPhysicalFitment"><summary>02 / UNIVERSAL OBJECT FITMENT CHECK</summary>' +
 '<p class="cc-help">Check any two objects in your Creator scene: engines, motors, gearboxes, batteries, electronics, robot parts, structures, imported models or custom concepts. Choose the component and the host / available space. Enter real-world dimensions in the selected unit, using manufacturer documents or a qualified technician as the source.</p>' +
 '<div class="cc-fit-status-guide" aria-label="Fitment result status guide">' +
 '<div class="cc-fit-status-card cc-fit-status-fail"><b>FAIL</b><p>Dimensional interference or spacing mismatch.</p></div>' +
 '<div class="cc-fit-status-card cc-fit-status-warn"><b>INSUFFICIENT DATA</b><p>More measurements are required or incomplete.</p></div>' +
 '</div>' +
 '<div class="cc-fit-selects"><label>COMPONENT / OBJECT TO PLACE<select id="ccFitComponent"><option value="">Select an object in the scene</option></select></label><label>HOST / TARGET OBJECT OR SPACE<select id="ccFitTarget"><option value="">Select a different object in the scene</option></select></label></div>' +
 '<div class="cc-fit-subtitle">COMPONENT MAXIMUM EXTERNAL ENVELOPE</div><div class="cc-fit-grid">' +
 '<label>Length<input id="ccFitComponentLength" type="number" min="0.001" max="10000" step="0.1" placeholder="Length"></label><label>Width<input id="ccFitComponentWidth" type="number" min="0.001" max="10000" step="0.1" placeholder="Width"></label><label>Height<input id="ccFitComponentHeight" type="number" min="0.001" max="10000" step="0.1" placeholder="Height"></label></div>' +
 '<div class="cc-fit-grid"><label>Measurement unit<select id="ccFitUnits"><option value="mm">Millimetres · mm</option><option value="cm">Centimetres · cm</option><option value="m">Metres · m</option><option value="in">Inches · in</option></select></label><label>Required clearance per side<input id="ccFitClearance" type="number" min="0" max="10000" step="0.1" placeholder="Clearance"></label><label>Dimension source<input id="ccFitSource" type="text" maxlength="240" placeholder="Manufacturer document / reference"></label></div>' +
 '<div class="cc-fit-subtitle">HOST / TARGET USABLE CLEAR ENVELOPE</div><div class="cc-fit-grid">' +
 '<label>Usable length<input id="ccFitHostLength" type="number" min="0.001" max="10000" step="0.1" placeholder="Length"></label><label>Usable width<input id="ccFitHostWidth" type="number" min="0.001" max="10000" step="0.1" placeholder="Width"></label><label>Usable height<input id="ccFitHostHeight" type="number" min="0.001" max="10000" step="0.1" placeholder="Height"></label></div>' +
 '<div class="cc-fit-grid"><label>Component orientation<select id="ccFitOrientation"><option value="normal">0° · no in-plane rotation</option><option value="rotate90">90° · rotate in plane</option></select></label><div></div><div></div></div>' +
 '<div class="cc-fit-subtitle">OPTIONAL · MOUNT / CONNECTOR / INTERFACE PATTERN SPACING</div><div class="cc-fit-grid">' +
 '<label>Component X-axis spacing<input id="ccFitObjectAxisX" type="number" min="0.001" max="10000" step="0.1" placeholder="Centre spacing"></label><label>Host X-axis spacing<input id="ccFitTargetAxisX" type="number" min="0.001" max="10000" step="0.1" placeholder="Centre spacing"></label><label>Component Y-axis spacing<input id="ccFitObjectAxisY" type="number" min="0.001" max="10000" step="0.1" placeholder="Centre spacing"></label><label>Host Y-axis spacing<input id="ccFitTargetAxisY" type="number" min="0.001" max="10000" step="0.1" placeholder="Centre spacing"></label><label>Allowed spacing difference<input id="ccFitPatternTolerance" type="number" min="0" max="10000" step="0.1" placeholder="Tolerance"></label></div>' +
 '<p class="cc-help">The optional pattern check compares two X/Y centre-to-centre spacings. It is a simple geometry check only; it does not validate connector type, pinout, voltage, polarity, threads, fasteners, material strength or load ratings.</p>' +
 '<div class="cc-actions"><button type="button" class="cc-primary" id="ccRunPhysicalFitment">RUN OBJECT FITMENT CHECK</button><button type="button" id="ccClearPhysicalFitment">CLEAR MEASUREMENTS</button></div>' +
 '<div class="cc-fit-result" id="ccPhysicalFitmentResult" aria-live="polite">No object fitment check has been run.</div>' +
 '<div id="ccProblemSolver" aria-live="polite"></div></details>' +
 '<div class="cc-label">03 / COMPLETE SCENE INVENTORY</div><div class="cc-inventory" id="ccInventory"><span class="cc-help">No parts in the workbench yet.</span></div>' +
 '<div class="cc-actions"><button type="button" id="ccArrange">ARRANGE VEHICLE CONCEPT</button><button type="button" id="ccHologram">TOGGLE HOLOGRAM VIEW</button></div><p class="cc-help">Arrangement is an optional visual layout only, not a measured physical-fit calculation.</p></section>' +
 '<section class="cc-card cc-review"><div class="cc-review-head"><span class="cc-label">04 / ENGINEERING REVIEW</span><span class="cc-status" id="ccStatus">AWAITING YOUR IDEA</span></div>' +
 '<div class="cc-results" id="ccResults"><div class="cc-empty"><div><strong>READY WHEN YOU ARE</strong>Describe your idea or add components to Creator, then request an analysis. THURSDAY separates known facts, assumptions, unknowns and engineering dependencies.</div></div></div>' +
 '<footer class="cc-footer"><p class="cc-help">Educational concept review only · No roadworthiness, physical-fit or safety certification.</p><button type="button" class="cc-primary" id="ccAddApproved" disabled>ADD CHECKED ITEMS TO 3D SCENE</button></footer></section>' +
 '</div></div></section>');
 panel=document.getElementById(ROOT);wire();refreshInventory();
 window.THURSDAY_CREATOR_COPILOT={open:show,close,analyseIdea:()=>run("ANALYSE_MY_IDEA"),analyseAssembly:()=>run("CHECK_CURRENT_ASSEMBLY"),refreshInventory,checkPhysicalFitment:runPhysicalFitment,clearPhysicalFitment};
}
function api(){if(!window.THURSDAY_HANDS)throw new Error("Creator's 3D workbench is not ready. Reopen Creator and try again.");return window.THURSDAY_HANDS;}
function show(){if(!panel)return;panel.hidden=false;refreshInventory();document.getElementById("ccIdea")?.focus({preventScroll:true});}
function close(){if(panel)panel.hidden=true;}
function refreshInventory(){
 const host=document.getElementById("ccInventory");if(!host)return;let items=[];try{items=api().getSceneInventory?.()||[];}catch(_){}
 host.replaceChildren();
 if(!items.length)host.append(el("span","cc-help","No parts in the workbench yet. Add your own components from the Creator library."));
 else items.forEach(item=>{const row=el("div","cc-inventory-row");row.append(el("span","",item.name||item.type),el("span","",String(item.type||"model").toUpperCase()));host.append(row);});
 refreshFitmentSelectors(items);
}
function refreshFitmentSelectors(items){
 const component=document.getElementById("ccFitComponent"),target=document.getElementById("ccFitTarget");if(!component||!target)return;
 const previousComponent=component.value,previousTarget=target.value;
 const fill=select=>{
  select.replaceChildren(new Option("Select an object in the scene",""));
  items.filter(item=>item.id).forEach(item=>select.add(new Option((item.name||item.type)+" · "+String(item.type||"object").replace(/-/g," ").toUpperCase(),item.id)));
 };
 fill(component);fill(target);
 const ids=items.filter(item=>item.id).map(item=>item.id);
 component.value=ids.includes(previousComponent)?previousComponent:(ids[0]||"");
 const targetCandidate=ids.includes(previousTarget)&&previousTarget!==component.value?previousTarget:ids.find(id=>id!==component.value)||"";
 target.value=targetCandidate;
}
function fitmentUnitFactor(){
 const unit=document.getElementById("ccFitUnits")?.value||"mm";
 return ({mm:1,cm:10,m:1000,in:25.4})[unit]||1;
}
function readFitmentMm(id,label,optional=false,allowZero=false){
 const node=document.getElementById(id),raw=String(node?.value??"").trim();
 if(!raw)return optional?{value:null,error:null}:{value:null,error:label+" is required."};
 const entered=Number(raw),factor=fitmentUnitFactor(),value=entered*factor,min=allowZero?0:Number.EPSILON;
 if(!Number.isFinite(entered)||!Number.isFinite(value)||entered<min||entered>10000||value>10000000)return {value:null,error:label+" must be a valid "+(allowZero?"non-negative":"positive")+" measurement in the selected unit."};
 return {value,error:null};
}

function renderFitmentStatus(host,status,description,kind){
 const box=el("div","cc-fit-status-live cc-fit-status-"+kind);
 box.append(el("b","",status),el("p","",description));host.append(box);return box;
}
function fitmentLine(parent,label,value,kind=""){
 const p=el("p",kind?"cc-fit-"+kind:"",label+": "+value);parent.append(p);
}
function runPhysicalFitment(){
 const host=document.getElementById("ccPhysicalFitmentResult");if(!host)return;
 host.replaceChildren();
 const solverHost=document.getElementById("ccProblemSolver");if(solverHost)solverHost.replaceChildren();
 let inventory=[];try{inventory=api().getSceneInventory?.()||[];}catch(_){}
 const component=inventory.find(item=>item.id===document.getElementById("ccFitComponent")?.value);
 const target=inventory.find(item=>item.id===document.getElementById("ccFitTarget")?.value);
 if(!component||!target||component.id===target.id){
  renderFitmentStatus(host,"INSUFFICIENT DATA","Select two different objects from the current Creator scene before running the check.","warn");
  fitmentLine(host,"RESULT","Choose a component and a different host / target object.","warn");
  renderSolverMissing(solverHost,"THURSDAY cannot calculate a fitment solution until both objects are selected.",["Select a component / object to place.","Select a different host / target object or available space."]);
  return;
 }
 const fields=[
  ["ccFitComponentLength","Component length"],["ccFitComponentWidth","Component width"],["ccFitComponentHeight","Component height"],
  ["ccFitHostLength","Host usable length"],["ccFitHostWidth","Host usable width"],["ccFitHostHeight","Host usable height"],
  ["ccFitClearance","Required clearance per side"]
 ];
 const measurements=Object.fromEntries(fields.map(([id,label])=>[id,readFitmentMm(id,label,false,id==="ccFitClearance")]));
 const errors=fields.map(([id,label])=>measurements[id].error).filter(Boolean);
 if(errors.length){
  renderFitmentStatus(host,"INSUFFICIENT DATA","More measurements are required or incomplete. Enter the component and host dimensions, plus the required clearance.","warn");
  const list=document.createElement("ul");errors.forEach(error=>list.append(el("li","",error)));host.append(list);
  renderSolverMissing(solverHost,"These exact inputs are missing or invalid. Supply source dimensions to unlock diagnosis and corrective calculations.",errors);
  return;
 }
 const m=Object.fromEntries(Object.entries(measurements).map(([id,item])=>[id,item.value]));
 const rotate=document.getElementById("ccFitOrientation")?.value==="rotate90";
 const axes=[
  {name:"Host X axis",component:rotate?m.ccFitComponentWidth:m.ccFitComponentLength,host:m.ccFitHostLength},
  {name:"Host Y axis",component:rotate?m.ccFitComponentLength:m.ccFitComponentWidth,host:m.ccFitHostWidth},
  {name:"Host Z axis",component:m.ccFitComponentHeight,host:m.ccFitHostHeight}
 ];
 const clearance=m.ccFitClearance;
 const checks=axes.map(axis=>({name:axis.name,component:axis.component,host:axis.host,required:axis.component+2*clearance,margin:(axis.host-axis.component)/2,pass:(axis.host-axis.component)/2>=clearance}));
 const envelopePass=checks.every(item=>item.pass);
 const patternIds=[
  ["ccFitObjectAxisX","Component X-axis spacing"],
  ["ccFitTargetAxisX","Host X-axis spacing"],
  ["ccFitObjectAxisY","Component Y-axis spacing"],
  ["ccFitTargetAxisY","Host Y-axis spacing"],
  ["ccFitPatternTolerance","Allowed pattern-spacing difference"]
 ];
 const patternRead=patternIds.map(([id,label])=>({id,label,...readFitmentMm(id,label,true,id==="ccFitPatternTolerance")}));
 const patternEntered=patternRead.some(item=>String(document.getElementById(item.id)?.value||"").trim());
 const patternComplete=patternRead.every(item=>item.value!==null&&!item.error);
 const patternErrors=patternRead.filter(item=>item.error).map(item=>item.error);
 let patternStatus="NOT CHECKED",patternPass=null;
 if(patternEntered){
  if(!patternComplete){
   patternStatus="INSUFFICIENT DATA";
   if(!patternErrors.length)patternErrors.push("Complete both component and host X/Y centre spacings plus the tolerance, or clear all pattern fields to skip this optional check.");
  }else{
   const tolerance=patternRead.find(item=>item.id==="ccFitPatternTolerance").value;
   const xDifference=Math.abs(patternRead[0].value-patternRead[1].value),yDifference=Math.abs(patternRead[2].value-patternRead[3].value);
   patternPass=xDifference<=tolerance&&yDifference<=tolerance;
   patternStatus=patternPass?"PATTERN SPACING MATCH":"PATTERN SPACING MISMATCH";
  }
 }
 const source=String(document.getElementById("ccFitSource")?.value||"").trim();
 const summary=el("strong","",envelopePass?"OBJECT ENVELOPE CHECK: PASS":"OBJECT ENVELOPE CHECK: FAIL");
 host.append(summary);
 fitmentLine(host,"COMPONENT",component.name||component.type);
 fitmentLine(host,"HOST / TARGET",target.name||target.type);
 fitmentLine(host,"ORIENTATION",rotate?"90° in-plane rotation":"0° · no in-plane rotation");
 const list=document.createElement("ul");
 checks.forEach(item=>{
  const state=item.pass?"PASS":"FAIL";
  const detail=item.name+": component "+item.component.toFixed(1)+" mm; host space "+item.host.toFixed(1)+" mm; required "+item.required.toFixed(1)+" mm; available clearance per side "+item.margin.toFixed(1)+" mm — "+state;
  list.append(el("li",item.pass?"cc-fit-pass":"cc-fit-fail",detail));
 });
 host.append(list);
 fitmentLine(host,"MOUNT / CONNECTOR PATTERN",patternStatus,patternPass===false?"fail":patternStatus==="INSUFFICIENT DATA"?"warn":patternPass===true?"pass":"warn");
 if(patternErrors.length){const patternList=document.createElement("ul");patternErrors.forEach(error=>patternList.append(el("li","",error)));host.append(patternList);}
 if(patternPass===true||patternPass===false){
  const tolerance=patternRead.find(item=>item.id==="ccFitPatternTolerance").value;
  fitmentLine(host,"PATTERN DIFFERENCES","X: "+Math.abs(patternRead[0].value-patternRead[1].value).toFixed(1)+" mm; Y: "+Math.abs(patternRead[2].value-patternRead[3].value).toFixed(1)+" mm; allowed "+tolerance.toFixed(1)+" mm",patternPass?"pass":"fail");
 }
 const overall=!envelopePass?"FAIL — OBJECT ENVELOPE INTERFERENCE":
  patternStatus==="INSUFFICIENT DATA"?"INSUFFICIENT DATA — INTERFACE PATTERN INCOMPLETE":
  patternPass===false?"FAIL — INTERFACE PATTERN SPACING MISMATCH":
  patternPass===true?"PRELIMINARY PASS — ENVELOPE AND PATTERN SPACING":
  "PRELIMINARY PASS — ENVELOPE ONLY";
 const isFail=!envelopePass||patternPass===false;
 const isInsufficient=!isFail&&patternStatus==="INSUFFICIENT DATA";
 const status=isFail?"FAIL":isInsufficient?"INSUFFICIENT DATA":"PRELIMINARY PASS";
 const description=isFail?"Dimensional interference or spacing mismatch.":
  isInsufficient?"More measurements are required or incomplete.":
  "The entered envelope and completed optional spacing checks pass. This is not full engineering compatibility certification.";
 renderFitmentStatus(host,status,description,isFail?"fail":isInsufficient?"warn":"pass");
 host.append(el("p","cc-fit-"+(isFail?"fail":isInsufficient?"warn":"pass"),"OVERALL SCREEN: "+overall));
 fitmentLine(host,"DIMENSION SOURCE",source||"Not recorded — dimensions are not traced to a source","warn");
 const caveats=[
  "This universal check works with any two scene objects, but it uses only the rectangular dimensions entered here; it does not convert the Creator's arbitrary visual units into real-world measurements.",
  "A preliminary pass means only that the entered bounding envelope and any completed pattern-spacing checks meet these simple calculations. It is not proof that the objects can be assembled or function together.",
  "Detailed CAD collision, irregular shapes, alignment offsets, connector and pin compatibility, electrical ratings, fluid ports, threads, fasteners, material strength, thermal limits, vibration, loads and service access are not validated."
 ];
 const notes=document.createElement("ul");caveats.forEach(note=>notes.append(el("li","",note)));host.append(notes);
 if(solverHost){
  renderEngineeringProblemSolver(solverHost,{
   checks,patternStatus,
   pattern:patternPass===false?[patternRead[0].value,patternRead[1].value,patternRead[2].value,patternRead[3].value]:null,
   rotate,
   clearance,
   dimensions:{
    length:rotate?m.ccFitComponentWidth:m.ccFitComponentLength,
    width:rotate?m.ccFitComponentLength:m.ccFitComponentWidth,
    height:m.ccFitComponentHeight,
    hostLength:m.ccFitHostLength,hostWidth:m.ccFitHostWidth,hostHeight:m.ccFitHostHeight,
    patternX:patternPass===false?[patternRead[0].value,patternRead[1].value]:null,
    patternY:patternPass===false?[patternRead[2].value,patternRead[3].value]:null
   }
  });
 }
}
function renderSolverMissing(host,title,details){
 if(!host)return;
 host.replaceChildren();
 const box=el("section","cc-solver");
 box.append(el("h4","","ENGINEERING PROBLEM SOLVER / INPUT DIAGNOSIS"));
 box.append(el("p","cc-solver-intro",title));
 if(Array.isArray(details)&&details.length){
  const list=document.createElement("ul");
  details.forEach(item=>list.append(el("li","",item)));
  box.append(list);
 }
 box.append(el("p","cc-solver-note","The solver will calculate alternatives only after these source measurements or object selections are supplied. It will not guess real-world dimensions."));
 const retry=el("button","","RECHECK AFTER ENTERING THE MISSING DATA");
 retry.type="button";retry.addEventListener("click",runPhysicalFitment);
 const actions=el("div","cc-solver-actions");actions.append(retry);box.append(actions);
 host.append(box);
}
function toDisplayedUnit(mm){
 const factor=fitmentUnitFactor();return Number((mm/factor).toFixed(3));
}
function setFitmentMeasurement(id,mm){
 const input=document.getElementById(id);if(input)input.value=String(toDisplayedUnit(mm));
}
function makeEnvelopeConcept(name,componentDims,hostDims,description){
 const max=Math.max(...componentDims,...hostDims,1),scale=3.15/max;
 const h=hostDims.map(v=>Math.max(.12,v*scale)),p=componentDims.map(v=>Math.max(.08,v*scale));
 const bar=.055,primitives=[];
 const add=(label,size,position,color)=>primitives.push({shape:"box",name:label,size,position,rotation:[0,0,0],color});
 const hx=h[0]/2,hy=h[1]/2,hz=h[2]/2;
 for(const y of [-hy,hy])for(const z of [-hz,hz])add("Host X rail",[h[0],bar,bar],[0,y,z],"42c9ed");
 for(const x of [-hx,hx])for(const z of [-hz,hz])add("Host Y rail",[bar,h[1],bar],[x,0,z],"42c9ed");
 for(const x of [-hx,hx])for(const y of [-hy,hy])add("Host Z rail",[bar,bar,h[2]],[x,y,0],"42c9ed");
 add("Component envelope",p,[0,0,0],"ffad62");
 return {name,description:description+" Cyan frame = proposed host envelope; amber block = component bounding envelope. This is a visual concept only, not a CAD fitment validation.",primitives};
}
function makeAdapterConcept(xSpacing,ySpacing){
 const max=Math.max(xSpacing,ySpacing,1),scale=2.5/max,x=Math.max(.3,xSpacing*scale),z=Math.max(.3,ySpacing*scale);
 const plateX=Math.min(3.3,x+1),plateZ=Math.min(3.3,z+1),px=Math.min(x/2,plateX/2-.12),pz=Math.min(z/2,plateZ/2-.12);
 const primitives=[
  {shape:"box",name:"Interface adapter concept plate",size:[plateX,.12,plateZ],position:[0,0,0],rotation:[0,0,0],color:"42c9ed"}
 ];
 for(const a of [-1,1])for(const b of [-1,1])primitives.push({
  shape:"box",name:"Interface reference pad",size:[.14,.08,.14],position:[a*px,.1,b*pz],rotation:[0,0,0],color:"ffad62"
 });
 return {name:"Universal interface adapter concept",description:"A conceptual bridge showing the target X/Y interface pattern. Pad markers are not drilled holes or specified fasteners; real connector, structural, material and load data are still required.",primitives};
}
function solverOption(host,{id,title,description,apply,model}){
 const card=el("div","cc-solver-option");card.append(el("h5","",title),el("p","",description));
 const actions=el("div","cc-solver-actions");
 if(typeof apply==="function"){
  const button=el("button","","USE PROPOSED MEASUREMENTS & RECHECK");button.type="button";button.id="ccSolver"+id+"Apply";
  button.addEventListener("click",()=>{apply();runPhysicalFitment();});
  actions.append(button);
 }
 if(model){
  const button=el("button","","ADD 3D CONCEPT TO SCENE");button.type="button";button.id="ccSolver"+id+"Add";
  button.addEventListener("click",async()=>{
   button.disabled=true;button.textContent="CREATING USER-APPROVED CONCEPT…";
   try{
    const part=await api().addGeneratedModel(model);
    if(!part)throw new Error("Creator did not add the concept model.");
    button.textContent="CONCEPT ADDED";refreshInventory();
   }catch(error){button.disabled=false;button.textContent="ADD 3D CONCEPT TO SCENE";card.append(el("p","cc-solver-note",error.message||"Could not create the concept model."));}
  });
  actions.append(button);
 }
 if(actions.children.length)card.append(actions);
 host.append(card);
}
function renderEngineeringProblemSolver(host,report){
 if(!host)return;
 host.replaceChildren();
 const box=el("section","cc-solver");
 box.append(el("h4","","ENGINEERING PROBLEM SOLVER / DIAGNOSIS"));
 const failures=report.checks.filter(item=>!item.pass);
 const patternFailed=report.patternStatus==="PATTERN SPACING MISMATCH";
 const patternIncomplete=report.patternStatus==="INSUFFICIENT DATA";
 const intro=failures.length||patternFailed?
  "THURSDAY found measurable conflicts. The calculations below identify the minimum envelope changes and available conceptual alternatives.":
  patternIncomplete?"The main object envelope passes, but the optional interface pattern is incomplete.":
  "No dimensional conflict was found in the supplied measurements. The result remains limited to the checks listed here.";
 box.append(el("p","cc-solver-intro",intro));
 if(failures.length){
  const diagnosis=el("div","cc-solver-diagnosis");
  diagnosis.append(el("b","","DIMENSIONAL DIAGNOSIS"));
  const list=document.createElement("ul");
  failures.forEach(item=>{
   const shortfall=Math.max(0,item.required-item.host);
   list.append(el("li","",item.name+": component "+item.component.toFixed(1)+" mm, required envelope "+item.required.toFixed(1)+" mm, available host "+item.host.toFixed(1)+" mm. Host is short by "+shortfall.toFixed(1)+" mm."));
  });
  diagnosis.append(list);box.append(diagnosis);
 }
 if(patternFailed){
  const xDiff=Math.abs(report.pattern[0]-report.pattern[1]),yDiff=Math.abs(report.pattern[2]-report.pattern[3]);
  box.append(el("div","cc-solver-diagnosis","INTERFACE DIAGNOSIS · X spacing differs by "+xDiff.toFixed(1)+" mm; Y spacing differs by "+yDiff.toFixed(1)+" mm."));
 }
 let options=0;
 const d=report.dimensions,clearance=report.clearance,nextOrientation=!report.rotate;
 const rotateChecks=[
  {component:d.width,host:d.hostLength},
  {component:d.length,host:d.hostWidth},
  {component:d.height,host:d.hostHeight}
 ].map(item=>({pass:(item.host-item.component)/2>=clearance}));
 if(failures.length&&rotateChecks.every(item=>item.pass)){
  const rotatedDims=[d.width,d.length,d.height];
  solverOption(box,{
   id:"Rotate",title:"ALTERNATIVE 1 · ROTATE THE COMPONENT 90°",
   description:"The swapped length/width orientation meets the entered host envelope and requested per-side clearance. This is a dimensional alternative only; confirm orientation, connections and service access separately.",
   apply:()=>{const select=document.getElementById("ccFitOrientation");if(select)select.value=nextOrientation?"rotate90":"normal";},
   model:makeEnvelopeConcept("90-degree rotated envelope concept",rotatedDims,[d.hostLength,d.hostWidth,d.hostHeight],"Illustrates the component in the alternative in-plane orientation.")
  });options++;
 }
 if(failures.length){
  const hostDims=[Math.max(d.hostLength,d.length+2*clearance),Math.max(d.hostWidth,d.width+2*clearance),Math.max(d.hostHeight,d.height+2*clearance)];
  const hostChanged=hostDims.some((v,i)=>v>[d.hostLength,d.hostWidth,d.hostHeight][i]+.001);
  if(hostChanged){
   const increments=hostDims.map((v,i)=>Math.max(0,v-[d.hostLength,d.hostWidth,d.hostHeight][i]));
   solverOption(box,{
    id:"Host",title:"ALTERNATIVE · INCREASE THE AVAILABLE HOST ENVELOPE",
    description:"Minimum proposed usable host envelope: "+hostDims.map(v=>v.toFixed(1)).join(" × ")+" mm. Increase needed by X/Y/Z: "+increments.map(v=>v.toFixed(1)).join(" / ")+" mm. This is a design-space change, not an instruction to modify a real structure.",
    apply:()=>{setFitmentMeasurement("ccFitHostLength",hostDims[0]);setFitmentMeasurement("ccFitHostWidth",hostDims[1]);setFitmentMeasurement("ccFitHostHeight",hostDims[2]);},
    model:makeEnvelopeConcept("Expanded host envelope concept",[d.length,d.width,d.height],hostDims,"Illustrates the minimum rectangular host envelope calculated to include the component and clearance.")
   });options++;
  }
  const maxComponent=[d.hostLength-2*clearance,d.hostWidth-2*clearance,d.hostHeight-2*clearance];
  const resized=[Math.min(d.length,maxComponent[0]),Math.min(d.width,maxComponent[1]),Math.min(d.height,maxComponent[2])];
  if(maxComponent.every(v=>v>0)&&resized.some((v,i)=>v<[d.length,d.width,d.height][i]-.001)){
   solverOption(box,{
    id:"Component",title:"ALTERNATIVE · REDESIGN THE COMPONENT ENVELOPE",
    description:"Maximum rectangular component envelope for the current host and clearance: "+maxComponent.map(v=>v.toFixed(1)).join(" × ")+" mm. Proposed envelope: "+resized.map(v=>v.toFixed(1)).join(" × ")+" mm. This is a concept redesign constraint, not a suggestion to cut, grind or alter a real component.",
    apply:()=>{setFitmentMeasurement("ccFitComponentLength",report.rotate?resized[1]:resized[0]);setFitmentMeasurement("ccFitComponentWidth",report.rotate?resized[0]:resized[1]);setFitmentMeasurement("ccFitComponentHeight",resized[2]);},
    model:makeEnvelopeConcept("Reduced component envelope concept",resized,[d.hostLength,d.hostWidth,d.hostHeight],"Illustrates a proposed smaller bounding envelope inside the existing host space.")
   });options++;
  }
 }
 if(patternFailed){
  const x=d.patternX,y=d.patternY;
  solverOption(box,{
   id:"Adapter",title:"ALTERNATIVE · EXPLORE AN INTERFACE ADAPTER CONCEPT",
   description:"A visual bridge can illustrate how two different X/Y spacing patterns might be represented. The current spacing mismatch is not corrected by this model; detailed connector, hole, fastener, material and load specifications are still needed.",
   model:makeAdapterConcept(x[1],y[1])
  });options++;
 }
 if(!options){
  const message=patternIncomplete?"Complete all five interface-pattern fields or clear them to skip that optional check. No adapter geometry can be justified from incomplete spacing data.":
   failures.length?"No alternative orientation or positive component envelope can meet the current measurements. Revisit the design constraints or provide more accurate dimensions.":
   "No corrective alternative is needed for the checks completed.";
  box.append(el("p","cc-solver-note",message));
 }
 box.append(el("p","cc-solver-note","All proposed measurement changes affect this fitment calculation only. They do not resize, move, modify or certify the original Creator object. Generated concepts are separate visual references and require your explicit approval before insertion."));
 host.append(box);
}
function clearPhysicalFitment(){
 document.querySelectorAll("#ccPhysicalFitment input").forEach(input=>input.value="");
 const orientation=document.getElementById("ccFitOrientation");if(orientation)orientation.value="normal";
 const units=document.getElementById("ccFitUnits");if(units)units.value="mm";
 const result=document.getElementById("ccPhysicalFitmentResult");if(result)result.textContent="Measurements cleared. No object fitment check has been run.";
 const solver=document.getElementById("ccProblemSolver");if(solver)solver.replaceChildren();
}
function makePrompt(mode,ctx){
 return [
 "THURSDAY_CREATOR_ENGINEERING_REVIEW_REQUEST",
 "You are THURSDAY's careful mechanical and systems-engineering co-pilot inside a user-directed 3D Creator. The user is the designer and final decision-maker. Never act autonomously. Do not claim you changed the 3D scene.",
 "Return ONE valid JSON object only, without markdown fences. Required keys: title, executiveSummary, verdict (CONCEPTUALLY_PLAUSIBLE|CONDITIONAL|CONFLICTS_FOUND|INSUFFICIENT_DATA), confidence (LOW|MEDIUM), fitAssessment, compatibility (array of {system,status:COMPATIBLE|CONDITIONAL|UNKNOWN|CONFLICT,reason,dataNeeded}), recommendedParts (array of {name,type,quantity,importance,purpose}), customModels (array of {name,description,primitives}), missingSystems (array of {name,importance,reason}), risksAndConstraints (string array), assumptions (string array), verificationNeeded (string array).",
 "Allowed component types: "+Array.from(PART_TYPES).sort().join(", ")+". Use only exact types from this list. Use type:null for anything not in the library.",
 "customModels: max 2 models, max 32 primitives each. Each primitive must use shape box|cylinder|sphere|torus|cone, name, size:[x,y,z], position:[x,y,z], rotation:[x,y,z], color as six hex digits. These are approximate educational visuals in arbitrary workbench units, not CAD-grade geometry. No code, scripts or URLs in the specification.",
 "Engineering review should adapt to the actual objects and domain in the scene: mechanical assemblies, engines and motors, structures, robotics, electronics and PCBs, enclosures, sensors, actuators, batteries and power systems, thermal management, connectors, wiring, fluids, mounts, clearances, structural interfaces, controls, maintenance and serviceability. Do not force a vehicle-engine interpretation onto unrelated objects.",
 "Never claim physical fitment unless reliable matching dimensions, mounting details and manufacturer specifications are supplied. With missing data, state UNKNOWN or CONDITIONAL and name the exact measurements/specifications required. A visual overlap is not a dimensional fit check.",
 "Do not invent horsepower, torque, dimensions, weights, temperatures, gear ratios, clearances, performance, material grades or test results. Separate known inventory from recommendations and assumptions.",
 "Educational virtual concept review only, not instructions for physically installing, modifying or operating a real vehicle. No step-by-step installation instructions, tuning maps, bypass instructions or roadworthiness claims.",
 "REQUEST MODE: "+mode,
 "USER IDEA: "+(ctx.idea||"Not supplied"),
 "TARGET VEHICLE / MACHINE: "+(ctx.vehicle||"Not supplied"),
 "USER-SUPPLIED SPECIFICATIONS: "+(ctx.specs||"Not supplied"),
 "ACTUAL CURRENT SCENE INVENTORY JSON: "+JSON.stringify(ctx.inventory||[]).slice(0,9000),
 "For ANALYSE_MY_IDEA, propose parts and optional visual models but leave all of them unadded until the user explicitly approves individual items. For CHECK_CURRENT_ASSEMBLY, review only the placed inventory, interfaces, missing systems and unresolved fitment data. Make the reasoning specific and understandable to a school engineering learner."
 ].join("\n\n");
}
function parseReply(reply){
 const text=String(reply||"").trim().replace(/^\u0060\u0060\u0060(?:json)?\s*/i,"").replace(/\s*\u0060\u0060\u0060$/,"").trim();
 const start=text.indexOf("{"),end=text.lastIndexOf("}");
 if(start<0||end<=start)return {raw:text};
 try{const result=JSON.parse(text.slice(start,end+1));return result&&typeof result==="object"&&!Array.isArray(result)?result:{raw:text};}catch(_){return {raw:text};}
}
async function request(mode){
 if(busy)return;
 const controller=api(),idea=document.getElementById("ccIdea")?.value.trim()||"",vehicle=document.getElementById("ccVehicle")?.value.trim()||"",specs=document.getElementById("ccSpecs")?.value.trim()||"",inventory=controller.getSceneInventory?.()||[];
 if(mode==="ANALYSE_MY_IDEA"&&!idea)throw new Error("Describe your idea first. THURSDAY will analyse the idea you provide.");
 if(mode==="CHECK_CURRENT_ASSEMBLY"&&!inventory.length)throw new Error("Add at least one component to the 3D workbench before checking the assembly.");
 if(!window.THURSDAY_UNLOCKED||!window.THURSDAY_SUPABASE_CLIENT)throw new Error("THURSDAY's cloud AI session is not ready. Refresh and check AI connections.");
 const provider=document.getElementById("providerSelect")?.value||"openrouter";
 const models={openrouter:"openai/gpt-4o-mini",groq:"llama-3.3-70b-versatile",aimlapi:"gpt-4o",requesty:"openai/gpt-4.1-mini",vercel:"openai/gpt-4o-mini"};
 const model=document.getElementById("modelSelect")?.value?.trim()||models[provider]||models.openrouter;
 const status=document.getElementById("ccStatus"),results=document.getElementById("ccResults");
 busy=true;review=null;document.getElementById("ccAddApproved").disabled=true;setBusy(true);status.textContent="THINKING THROUGH YOUR DESIGN…";
 results.replaceChildren(el("div","cc-empty","Reviewing your brief, visible components, system interfaces and unknowns…"));
 try{
  const response=await window.THURSDAY_SUPABASE_CLIENT.functions.invoke("thursday-ai",{body:{action:"chat",provider,model,language:"english",messages:[{role:"user",content:makePrompt(mode,{idea,vehicle,specs,inventory})}]},headers:window.THURSDAY_AUTH_HEADERS?.()||{}});
  if(response.error){let message=response.error.message||"Engineering review failed.";try{const data=await response.error.context?.json?.();if(data?.error)message=data.error;}catch(_){}throw new Error(message);}
  if(!response.data?.ok||!response.data.reply)throw new Error(response.data?.error||"The selected AI provider returned no engineering review.");
  review=parseReply(response.data.reply);render(review);status.textContent=review.raw?"TEXT REVIEW · NO ADDABLE PLAN":"REVIEW READY · AWAITING YOUR APPROVAL";refreshInventory();
 }catch(error){status.textContent="REVIEW FAILED";results.replaceChildren(el("div","cc-empty",error.message||"The review could not be completed."));}
 finally{busy=false;setBusy(false);updateAdd();}
}
function setBusy(value){["ccAnalyzeIdea","ccAnalyzeAssembly","ccRefreshInventory","ccArrange","ccHologram","thursdayCreatorCopilotOpen"].forEach(id=>{const b=document.getElementById(id);if(b)b.disabled=Boolean(value);});}
function section(title,items){
 if(!Array.isArray(items)||!items.length)return null;
 const block=el("section","cc-section");block.append(el("h4","",title));const list=document.createElement("ul");
 items.slice(0,30).forEach(item=>list.append(el("li","",typeof item==="string"?item:JSON.stringify(item))));
 block.append(list);return block;
}
function addPartChoices(host,items){
 if(!Array.isArray(items)||!items.length)return;
 const block=el("section","cc-section");block.append(el("h4","","PROPOSED COMPONENTS · SELECT WHAT YOU WANT"));
 items.slice(0,30).forEach((item,index)=>{
  if(!item||typeof item!=="object")return;
  const type=PART_TYPES.has(String(item.type||""))?String(item.type):"",qty=Math.max(1,Math.min(8,Number(item.quantity)||1));
  const row=el("label","cc-part"+(type?"":" cc-part-off")),check=document.createElement("input");
  check.type="checkbox";check.checked=false;check.disabled=!type;check.dataset.partIndex=String(index);check.addEventListener("change",updateAdd);
  const description=document.createElement("span");description.append(el("strong","",item.name||item.type||"Suggested system"),el("small","",item.purpose||""));
  row.append(check,description,el("span","cc-part-tag",(type?type:"NO MODEL")+" ×"+qty));block.append(row);
 });
 host.append(block);
}
function addModelChoices(host,items){
 if(!Array.isArray(items)||!items.length)return;
 const block=el("section","cc-section");block.append(el("h4","","CUSTOM HOLOGRAM CONCEPTS · USER APPROVAL REQUIRED"));
 items.slice(0,2).forEach((item,index)=>{
  const primitives=Array.isArray(item?.primitives)?item.primitives.filter(p=>p&&SHAPES.has(String(p.shape||"box"))).slice(0,32):[];
  const row=el("label","cc-part"+(primitives.length?"":" cc-part-off")),check=document.createElement("input");
  check.type="checkbox";check.checked=false;check.disabled=!primitives.length;check.dataset.modelIndex=String(index);check.addEventListener("change",updateAdd);
  const description=document.createElement("span");description.append(el("strong","",item?.name||"Custom visual model"),el("small","",item?.description||""));
  row.append(check,description,el("span","cc-part-tag",primitives.length+" PRIMITIVES"));block.append(row);
 });
 host.append(block);
}
function render(data){
 const host=document.getElementById("ccResults");host.replaceChildren();
 if(data.raw){host.append(el("div","cc-empty",data.raw));return;}
 const summary=el("section","cc-summary");summary.append(el("h3","",data.title||"ENGINEERING REVIEW"),el("p","",data.executiveSummary||data.fitAssessment||"No executive summary was returned."));host.append(summary);
 host.append(el("span","cc-pill","VERDICT · "+String(data.verdict||"INSUFFICIENT_DATA").replace(/_/g," ")),el("span","cc-pill","CONFIDENCE · "+(data.confidence||"LOW")));
 if(data.fitAssessment){const fit=el("section","cc-section");fit.append(el("h4","","FITMENT / INTEGRATION ASSESSMENT"),el("p","",data.fitAssessment));host.append(fit);}
 if(Array.isArray(data.compatibility)&&data.compatibility.length){
  const fit=el("section","cc-section");fit.append(el("h4","","SYSTEM COMPATIBILITY REVIEW"));
  data.compatibility.slice(0,30).forEach(item=>{if(!item||typeof item!=="object")return;const row=el("div","cc-row"),left=document.createElement("div"),right=document.createElement("div");left.append(el("b","",item.system||"System"),el("div","cc-part-tag",String(item.status||"UNKNOWN").toUpperCase()));right.append(el("p","",item.reason||""));if(item.dataNeeded)right.append(el("p","cc-help","DATA NEEDED · "+item.dataNeeded));row.append(left,right);fit.append(row);});
  host.append(fit);
 }
 addPartChoices(host,data.recommendedParts);addModelChoices(host,data.customModels);
 ["missingSystems","risksAndConstraints","assumptions","verificationNeeded"].forEach((key,i)=>{const names=["MISSING SYSTEMS / DEPENDENCIES","RISKS & DESIGN CONSTRAINTS","ASSUMPTIONS","VERIFICATION STILL REQUIRED"],part=section(names[i],data[key]);if(part)host.append(part);});
 if(!host.children.length)host.append(el("div","cc-empty","No structured findings were returned."));
}
function updateAdd(){
 const button=document.getElementById("ccAddApproved");if(!button)return;
 const count=panel?.querySelectorAll('input[type="checkbox"]:checked:not(:disabled)').length||0;
 button.disabled=busy||!count;button.textContent=count?"ADD "+count+" CHECKED ITEMS TO 3D SCENE":"ADD CHECKED ITEMS TO 3D SCENE";
}
async function addApproved(){
 if(!review||review.raw)return;
 const controller=api(),parts=Array.from(panel.querySelectorAll('input[data-part-index]:checked:not(:disabled)')),models=Array.from(panel.querySelectorAll('input[data-model-index]:checked:not(:disabled)'));
 if(!parts.length&&!models.length)return;
 document.getElementById("ccAddApproved").disabled=true;document.getElementById("ccStatus").textContent="ADDING ONLY THE ITEMS YOU CHECKED…";
 let added=0,failed=[];
 try{
  for(const check of parts){
   const item=review.recommendedParts?.[Number(check.dataset.partIndex)];if(!item||!PART_TYPES.has(String(item.type||"")))continue;
   const quantity=Math.max(1,Math.min(8,Number(item.quantity)||1));
   for(let i=0;i<quantity;i++){const part=await controller.addPart(item.type);if(!part){failed.push(item.name||item.type);continue;}part.userData.label=String(item.name||item.type).slice(0,60);part.userData.description=String(item.purpose||"").slice(0,240);added++;}
  }
  for(const check of models){
   const item=review.customModels?.[Number(check.dataset.modelIndex)];if(!item)continue;
   try{if(await controller.addGeneratedModel(item))added++;}catch(error){failed.push((item.name||"Custom model")+": "+error.message);}
  }
  document.getElementById("ccStatus").textContent=added?"YOUR APPROVED ITEMS ARE IN THE SCENE":"NO ITEMS ADDED";
  document.getElementById("ccResults").append(el("p","cc-help",added+" user-approved visual item(s) added."+(failed.length?" Not added: "+failed.join(", "):"")));
  parts.concat(models).forEach(check=>{check.checked=false;});refreshInventory();
 }catch(error){document.getElementById("ccStatus").textContent="COULD NOT ADD APPROVED ITEMS";document.getElementById("ccResults").append(el("p","cc-help",error.message));}
 finally{updateAdd();}
}
function run(mode){
 return (async()=>{try{await request(mode);}catch(error){document.getElementById("ccStatus").textContent="ACTION NEEDS ATTENTION";document.getElementById("ccResults").replaceChildren(el("div","cc-empty",error.message));}})();
}
function hologram(){
 const button=document.getElementById("thursdayCreatorHologramToggle"),next=button?.getAttribute("aria-pressed")!=="true";
 api().setHologramMode?.(next);
 if(button){button.textContent="HOLOGRAM: "+(next?"ON":"OFF");button.setAttribute("aria-pressed",String(next));}
 const local=document.getElementById("ccHologram");if(local)local.textContent=next?"TURN HOLOGRAM OFF":"TURN HOLOGRAM ON";
}
function arrange(){
 const result=api().arrangeVehicleConcept?.();document.getElementById("ccStatus").textContent=result?.ok?"CONCEPT LAYOUT APPLIED BY YOUR REQUEST":"LAYOUT NOT APPLIED";
 if(result?.message)document.getElementById("ccResults").append(el("p","cc-help",result.message));refreshInventory();
}
function wire(){
 document.getElementById("thursdayCreatorCopilotOpen")?.addEventListener("click",show);
 document.getElementById("thursdayCreatorHologramToggle")?.addEventListener("click",hologram);
 document.getElementById("ccClose")?.addEventListener("click",close);
 document.getElementById("ccRefreshInventory")?.addEventListener("click",refreshInventory);
 document.getElementById("ccAnalyzeIdea")?.addEventListener("click",()=>run("ANALYSE_MY_IDEA"));
 document.getElementById("ccAnalyzeAssembly")?.addEventListener("click",()=>run("CHECK_CURRENT_ASSEMBLY"));
 document.getElementById("ccAddApproved")?.addEventListener("click",addApproved);
 document.getElementById("ccHologram")?.addEventListener("click",hologram);
 document.getElementById("ccArrange")?.addEventListener("click",arrange);
 document.getElementById("ccRunPhysicalFitment")?.addEventListener("click",runPhysicalFitment);
 document.getElementById("ccClearPhysicalFitment")?.addEventListener("click",clearPhysicalFitment);
 document.querySelectorAll("[data-hand-tab]").forEach(button=>button.addEventListener("click",close));
}
function init(){styles();buildMarkup();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
