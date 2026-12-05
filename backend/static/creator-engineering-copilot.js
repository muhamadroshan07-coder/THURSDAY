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
 '<details class="cc-fitment" id="ccPhysicalFitment"><summary>02 / DIMENSION-BASED PHYSICAL FITMENT CHECK</summary>' +
 '<p class="cc-help">Select the engine and vehicle already in your 3D scene. Enter verified real-world dimensions in millimetres from manufacturer documents or a qualified technician. Do not estimate dimensions or attempt hands-on vehicle work.</p>' +
 '<div class="cc-fit-selects"><label>ENGINE IN YOUR SCENE<select id="ccFitEngine"><option value="">Add/select an engine component</option></select></label><label>TARGET VEHICLE IN YOUR SCENE<select id="ccFitVehicle"><option value="">Add/select a car model or chassis</option></select></label></div>' +
 '<div class="cc-fit-subtitle">ENGINE MAXIMUM EXTERNAL ENVELOPE · mm</div><div class="cc-fit-grid">' +
 '<label>Length<input id="ccFitEngineLength" type="number" min="1" max="10000" step="0.1" placeholder="mm"></label><label>Width<input id="ccFitEngineWidth" type="number" min="1" max="10000" step="0.1" placeholder="mm"></label><label>Height<input id="ccFitEngineHeight" type="number" min="1" max="10000" step="0.1" placeholder="mm"></label></div>' +
 '<p class="cc-help">Include fixed accessories and rigid protrusions in the engine envelope.</p>' +
 '<div class="cc-fit-subtitle">USABLE ENGINE-BAY CLEAR ENVELOPE · mm</div><div class="cc-fit-grid">' +
 '<label>Front ↔ rear length<input id="ccFitBayLength" type="number" min="1" max="10000" step="0.1" placeholder="mm"></label><label>Left ↔ right width<input id="ccFitBayWidth" type="number" min="1" max="10000" step="0.1" placeholder="mm"></label><label>Bottom ↔ hood height<input id="ccFitBayHeight" type="number" min="1" max="10000" step="0.1" placeholder="mm"></label>' +
 '<label>Minimum clearance per side<input id="ccFitClearance" type="number" min="0" max="500" step="0.1" placeholder="mm"></label><label>Installation orientation<select id="ccFitOrientation"><option value="longitudinal">Longitudinal · length front to rear</option><option value="transverse">Transverse · length across vehicle</option></select></label><label>Dimension source<input id="ccFitSource" type="text" maxlength="240" placeholder="Document / technician reference"></label></div>' +
 '<div class="cc-fit-subtitle">OPTIONAL · ENGINE MOUNT CENTRE-TO-CENTRE SPACING · mm</div><div class="cc-fit-grid">' +
 '<label>Engine front ↔ rear mounts<input id="ccFitEngineMountLong" type="number" min="1" max="10000" step="0.1" placeholder="mm"></label><label>Vehicle front ↔ rear receivers<input id="ccFitVehicleMountLong" type="number" min="1" max="10000" step="0.1" placeholder="mm"></label>' +
 '<label>Engine left ↔ right mounts<input id="ccFitEngineMountWide" type="number" min="1" max="10000" step="0.1" placeholder="mm"></label><label>Vehicle left ↔ right receivers<input id="ccFitVehicleMountWide" type="number" min="1" max="10000" step="0.1" placeholder="mm"></label><label>Allowed spacing difference<input id="ccFitMountTolerance" type="number" min="0" max="50" step="0.1" placeholder="mm"></label></div>' +
 '<p class="cc-help">The optional mount check compares only two rectangular centre-to-centre spacings. It does not check bolt-hole shape, offsets, thread, bracket strength or load capacity.</p>' +
 '<div class="cc-actions"><button type="button" class="cc-primary" id="ccRunPhysicalFitment">RUN DIMENSIONAL FITMENT CHECK</button><button type="button" id="ccClearPhysicalFitment">CLEAR MEASUREMENTS</button></div>' +
 '<div class="cc-fit-result" id="ccPhysicalFitmentResult" aria-live="polite">No dimensional fitment check has been run.</div></details>' +
 '<div class="cc-label">03 / PARTS YOU HAVE PLACED</div><div class="cc-inventory" id="ccInventory"><span class="cc-help">No parts in the workbench yet.</span></div>' +
 '<div class="cc-actions"><button type="button" id="ccArrange">ARRANGE VEHICLE CONCEPT</button><button type="button" id="ccHologram">TOGGLE HOLOGRAM VIEW</button></div><p class="cc-help">Arrangement is an optional visual layout only, not a measured physical-fit calculation.</p></section>' +
 '<section class="cc-card cc-review"><div class="cc-review-head"><span class="cc-label">03 / ENGINEERING REVIEW</span><span class="cc-status" id="ccStatus">AWAITING YOUR IDEA</span></div>' +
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
 const engine=document.getElementById("ccFitEngine"),vehicle=document.getElementById("ccFitVehicle");if(!engine||!vehicle)return;
 const previousEngine=engine.value,previousVehicle=vehicle.value;
 const fill=(select,list,placeholder)=>{
  select.replaceChildren(new Option(placeholder,""));
  list.forEach(item=>select.add(new Option((item.name||item.type)+" · "+String(item.type||"").toUpperCase(),item.id)));
 };
 fill(engine,items.filter(item=>item.id&&(/engine|motor/i.test(String(item.type||"")))),"Select an engine in the scene");
 fill(vehicle,items.filter(item=>item.id&&["car-model","car-chassis"].includes(String(item.type||""))),"Select a car model / chassis");
 if(items.some(item=>item.id===previousEngine&&/engine|motor/i.test(String(item.type||""))))engine.value=previousEngine;
 else if(engine.options.length>1)engine.selectedIndex=1;
 if(items.some(item=>item.id===previousVehicle&&["car-model","car-chassis"].includes(String(item.type||""))))vehicle.value=previousVehicle;
 else if(vehicle.options.length>1)vehicle.selectedIndex=1;
}
function readFitmentMm(id,label,optional=false,allowZero=false){
 const node=document.getElementById(id),raw=String(node?.value??"").trim();
 if(!raw)return optional?{value:null,error:null}:{value:null,error:label+" is required."};
 const value=Number(raw),min=allowZero?0:Number.EPSILON;
 if(!Number.isFinite(value)||value<min||value>10000)return {value:null,error:label+" must be a valid "+(allowZero?"non-negative":"positive")+" millimetre value (maximum 10,000 mm)."};
 return {value,error:null};
}
function fitmentLine(parent,label,value,kind=""){
 const p=el("p",kind?"cc-fit-"+kind:"",label+": "+value);parent.append(p);
}
function runPhysicalFitment(){
 const host=document.getElementById("ccPhysicalFitmentResult");if(!host)return;
 host.replaceChildren();
 let inventory=[];try{inventory=api().getSceneInventory?.()||[];}catch(_){}
 const engine=inventory.find(item=>item.id===document.getElementById("ccFitEngine")?.value);
 const vehicle=inventory.find(item=>item.id===document.getElementById("ccFitVehicle")?.value);
 if(!engine||!vehicle){
  fitmentLine(host,"RESULT","INSUFFICIENT DATA — add/select an engine and a car model or chassis from the current 3D scene","warn");
  return;
 }
 const fields=[
  ["ccFitEngineLength","Engine length"],["ccFitEngineWidth","Engine width"],["ccFitEngineHeight","Engine height"],
  ["ccFitBayLength","Usable bay length"],["ccFitBayWidth","Usable bay width"],["ccFitBayHeight","Usable bay height"],
  ["ccFitClearance","Required clearance per side"]
 ];
 const measurements=Object.fromEntries(fields.map(([id,label])=>[id,readFitmentMm(id,label,false,id==="ccFitClearance")]));
 const errors=fields.map(([id,label])=>measurements[id].error).filter(Boolean);
 if(errors.length){
  fitmentLine(host,"RESULT","INSUFFICIENT DATA — complete the required dimensions","warn");
  const list=document.createElement("ul");errors.forEach(error=>list.append(el("li","",error)));host.append(list);
  return;
 }
 const m=Object.fromEntries(Object.entries(measurements).map(([id,item])=>[id,item.value]));
 const transverse=document.getElementById("ccFitOrientation")?.value==="transverse";
 const axes=[
  {name:"Front ↔ rear",engine:transverse?m.ccFitEngineWidth:m.ccFitEngineLength,bay:m.ccFitBayLength},
  {name:"Left ↔ right",engine:transverse?m.ccFitEngineLength:m.ccFitEngineWidth,bay:m.ccFitBayWidth},
  {name:"Bottom ↔ top",engine:m.ccFitEngineHeight,bay:m.ccFitBayHeight}
 ];
 const clearance=m.ccFitClearance;
 const checks=axes.map(axis=>({name:axis.name,engine:axis.engine,bay:axis.bay,required:axis.engine+2*clearance,margin:(axis.bay-axis.engine)/2,pass:(axis.bay-axis.engine)/2>=clearance}));
 const envelopePass=checks.every(item=>item.pass);
 const mountIds=[
  ["ccFitEngineMountLong","Engine front/rear mount spacing"],
  ["ccFitVehicleMountLong","Vehicle front/rear receiver spacing"],
  ["ccFitEngineMountWide","Engine left/right mount spacing"],
  ["ccFitVehicleMountWide","Vehicle left/right receiver spacing"],
  ["ccFitMountTolerance","Allowed mount-spacing difference"]
 ];
 const mountRead=mountIds.map(([id,label])=>({id,label,...readFitmentMm(id,label,true,id==="ccFitMountTolerance")}));
 const mountEntered=mountRead.some(item=>String(document.getElementById(item.id)?.value||"").trim());
 const mountComplete=mountRead.every(item=>item.value!==null&&!item.error);
 const mountErrors=mountRead.filter(item=>item.error).map(item=>item.error);
 let mountStatus="NOT CHECKED",mountPass=null;
 if(mountEntered){
  if(!mountComplete){mountStatus="INSUFFICIENT DATA";if(mountErrors.length===0)mountErrors.push("Complete all four centre-to-centre spacings and the allowed tolerance, or clear all mount fields to skip this optional check.");}
  else{
   const tolerance=mountRead.find(item=>item.id==="ccFitMountTolerance").value;
   const longDifference=Math.abs(mountRead[0].value-mountRead[1].value);
   const wideDifference=Math.abs(mountRead[2].value-mountRead[3].value);
   mountPass=longDifference<=tolerance&&wideDifference<=tolerance;
   mountStatus=mountPass?"SPACING MATCH":"SPACING MISMATCH";
  }
 }
 const source=String(document.getElementById("ccFitSource")?.value||"").trim();
 const summary=el("strong","",envelopePass?"ENVELOPE CHECK: PASS":"ENVELOPE CHECK: FAIL");
 host.append(summary);
 fitmentLine(host,"ENGINE",engine.name||engine.type);
 fitmentLine(host,"VEHICLE",vehicle.name||vehicle.type);
 fitmentLine(host,"ORIENTATION",transverse?"Transverse":"Longitudinal");
 const list=document.createElement("ul");
 checks.forEach(item=>{
  const state=item.pass?"PASS":"FAIL";
  const detail=item.name+": engine "+item.engine.toFixed(1)+" mm; bay "+item.bay.toFixed(1)+" mm; required "+item.required.toFixed(1)+" mm; available clearance per side "+item.margin.toFixed(1)+" mm — "+state;
  list.append(el("li",item.pass?"cc-fit-pass":"cc-fit-fail",detail));
 });
 host.append(list);
 fitmentLine(host,"MOUNT SPACING",mountStatus,mountPass===false?"fail":mountStatus==="INSUFFICIENT DATA"?"warn":mountPass===true?"pass":"warn");
 if(mountErrors.length){const mountList=document.createElement("ul");mountErrors.forEach(error=>mountList.append(el("li","",""+error)));host.append(mountList);}
 if(mountPass===true||mountPass===false){
  const tolerance=mountRead.find(item=>item.id==="ccFitMountTolerance").value;
  fitmentLine(host,"MOUNT DIFFERENCES","front/rear "+Math.abs(mountRead[0].value-mountRead[1].value).toFixed(1)+" mm; left/right "+Math.abs(mountRead[2].value-mountRead[3].value).toFixed(1)+" mm; allowed "+tolerance.toFixed(1)+" mm",mountPass?"pass":"fail");
 }
 const overall= !envelopePass?"FAIL — DIMENSIONAL INTERFERENCE":
  mountStatus==="INSUFFICIENT DATA"?"INSUFFICIENT DATA — MOUNT MEASUREMENTS INCOMPLETE":
  mountPass===false?"FAIL — MOUNT SPACING MISMATCH":
  mountPass===true?"PRELIMINARY PASS — ENVELOPE AND MOUNT SPACING":
  "PRELIMINARY PASS — ENVELOPE ONLY";
 host.insertBefore(el("p","cc-fit-"+(!envelopePass||mountPass===false?"fail":mountStatus==="INSUFFICIENT DATA"?"warn":"pass"),"OVERALL SCREEN: "+overall),host.children[0]);
 fitmentLine(host,"DIMENSION SOURCE",source||"Not recorded — the measurements have not been traced to a source","warn");
 const caveats=[
  "This is a rectangular-envelope calculation using dimensions you entered; those dimensions and their source are not independently authenticated.",
  "A passing result is not a verified vehicle installation or a safety/roadworthiness certification.",
  "This screen does not validate detailed 3D shape, mount-hole positions or diameters, bolt/thread compatibility, bracket strength, load paths, engine/transmission interfaces, oil-pan or exhaust clearance, steering, cooling stack, wiring, vibration, heat or service access."
 ];
 const notes=document.createElement("ul");caveats.forEach(note=>notes.append(el("li","",note)));host.append(notes);
}
function clearPhysicalFitment(){
 document.querySelectorAll("#ccPhysicalFitment input").forEach(input=>input.value="");
 const orientation=document.getElementById("ccFitOrientation");if(orientation)orientation.value="longitudinal";
 const result=document.getElementById("ccPhysicalFitmentResult");if(result)result.textContent="Measurements cleared. No dimensional fitment check has been run.";
}
function makePrompt(mode,ctx){
 return [
 "THURSDAY_CREATOR_ENGINEERING_REVIEW_REQUEST",
 "You are THURSDAY's careful mechanical and systems-engineering co-pilot inside a user-directed 3D Creator. The user is the designer and final decision-maker. Never act autonomously. Do not claim you changed the 3D scene.",
 "Return ONE valid JSON object only, without markdown fences. Required keys: title, executiveSummary, verdict (CONCEPTUALLY_PLAUSIBLE|CONDITIONAL|CONFLICTS_FOUND|INSUFFICIENT_DATA), confidence (LOW|MEDIUM), fitAssessment, compatibility (array of {system,status:COMPATIBLE|CONDITIONAL|UNKNOWN|CONFLICT,reason,dataNeeded}), recommendedParts (array of {name,type,quantity,importance,purpose}), customModels (array of {name,description,primitives}), missingSystems (array of {name,importance,reason}), risksAndConstraints (string array), assumptions (string array), verificationNeeded (string array).",
 "Allowed component types: "+Array.from(PART_TYPES).sort().join(", ")+". Use only exact types from this list. Use type:null for anything not in the library.",
 "customModels: max 2 models, max 32 primitives each. Each primitive must use shape box|cylinder|sphere|torus|cone, name, size:[x,y,z], position:[x,y,z], rotation:[x,y,z], color as six hex digits. These are approximate educational visuals in arbitrary workbench units, not CAD-grade geometry. No code, scripts or URLs in the specification.",
 "Engineering review should consider relevant system dependencies and interfaces: packaging/clearance, mounts, load paths, cooling, lubrication, fuel/energy, intake, exhaust, transmission, driveshaft/differential, electrical/ECU, suspension, braking, controls and serviceability.",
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
