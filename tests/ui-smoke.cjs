const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assistantPromptSource = fs.readFileSync(path.join(__dirname, "..", "backend", "app.py"), "utf8");
for (const expected of ["thoughtful modern butler", "love or relationship worries", "When the user is angry", "sober, serious, or emotionally heavy", "trusted adult"]) {
 assert.ok(assistantPromptSource.includes(expected), "THURSDAY's assistant guidance should cover: " + expected);
}
const voiceSource = fs.readFileSync(path.join(__dirname, "..", "backend", "static", "script.js"), "utf8");
const voiceCssSource = fs.readFileSync(path.join(__dirname, "..", "backend", "static", "workspace-readability.css"), "utf8");
const normaliseVoiceSource = voiceSource.match(/function normaliseVoiceMatch\(value\)\{[\s\S]*?\n\}/)?.[0];
const echoVoiceSource = voiceSource.match(/function isAssistantSpeechEcho\(value\)\{[\s\S]*?\n\}/)?.[0];
const interruptPhraseSource = voiceSource.match(/function canInterruptWithPhrase\(value\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(normaliseVoiceSource && echoVoiceSource && interruptPhraseSource, "Voice interruption matching helpers should exist");
const normaliseVoiceMatch = new Function("return (" + normaliseVoiceSource + ");")();
const makeEchoMatcher = new Function("activeSpeechText", "recentSpeechText", "recentSpeechUntil", "normaliseVoiceMatch", "return (" + echoVoiceSource + ");");
const echoMatcher = makeEchoMatcher(
 "THURSDAY's explanation: the assignment asks you to compare two fractions and show the steps.",
 "", 0, normaliseVoiceMatch
);
assert.equal(echoMatcher("Thursdays explanation the assignment asks you to compare two fractions and show the steps"), true,
 "Speech recognition should identify punctuation and apostrophe variations in THURSDAY's own audio");
assert.equal(echoMatcher("Wait, can I ask something different?"), false,
 "A genuinely different user phrase must not be mistaken for speaker echo");
const canInterruptWithPhrase = new Function("return (" + interruptPhraseSource + ");")();
assert.equal(canInterruptWithPhrase("no"), true, "Short natural interruptions such as 'no' should be accepted");
assert.equal(canInterruptWithPhrase("Wait, one more thing"), true, "Full spoken interruptions should be accepted");
assert.match(voiceSource, /interruptAssistantSpeech\(interim\)/, "Interim speech should stop THURSDAY's current playback");
assert.match(voiceSource, /resumeVoice\(true\)/, "Microphone recognition should remain active while THURSDAY speaks");
assert.match(voiceSource, /INTERRUPTED · LISTENING/, "The live transcript should show the interrupted listening state");
assert.match(voiceCssSource, /white-space:normal!important/, "Voice transcript should wrap across lines instead of clipping");
assert.match(voiceCssSource, /pointer-events:auto!important/, "Long voice transcripts should remain scrollable");

const websiteParserSource = voiceSource.match(/function parseMediaCommand\(input\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(websiteParserSource, "THURSDAY should include its voice-command website router");
const parseWebsiteCommand = new Function("return (" + websiteParserSource + ");")();
assert.equal(parseWebsiteCommand("Open YouTube").url, "https://www.youtube.com/", "THURSDAY should recognise YouTube as a website");
assert.equal(parseWebsiteCommand("Hey Thursday, open GitHub").url, "https://github.com/", "THURSDAY should open common website aliases");
assert.equal(parseWebsiteCommand("Open example.com").url, "https://example.com/", "THURSDAY should accept a public domain");
assert.notEqual(parseWebsiteCommand("Open localhost:3000")?.kind, "website-open", "THURSDAY must not open a private local address");
assert.match(voiceSource, /kind==="website-open"/, "The assistant should handle general website-open actions");
const handsSource = fs.readFileSync(path.join(__dirname, "..", "backend", "static", "hand-controls.js"), "utf8");
assert.match(handsSource, /async function searchDiskImages/, "The Disk should support online image search");
assert.match(handsSource, /function toggleWebsiteFullscreen/, "THURSDAY should expose native full-screen controls");
assert.match(handsSource, /addEventListener\("dblclick",toggleWebsiteFullscreen\)/, "Double-click should enter or exit browser full screen");
assert.match(handsSource, /thursdayDiskAddToCreator/, "A selected Disk image should be placeable into Creator");
assert.match(handsSource, /function handleAssemblyGesture/, "Two fists followed by open palms should trigger model assembly controls");
assert.match(handsSource, /function toggleExplodedView/, "Creator should support animated exploded and assembled views");
assert.match(handsSource, /function setParticleHologramMode/, "Creator should support the particle hologram display");
assert.match(handsSource, /function placePartInHologram/, "Models should float in one shared hologram rather than on a tabletop");
assert.match(handsSource, /function rebuildHologramNetwork/, "All added models should be joined by visual links");
assert.match(handsSource, /function updateHologramNetwork/, "Hologram links should follow moved models");
assert.match(handsSource, /AUTOMATIC HOLOGRAM CONNECTION NETWORK/, "Creator should maintain one shared visual connection network");
assert.match(handsSource, /camera-active/, "Creator should fill the stage with the live camera image during projection");
assert.doesNotMatch(handsSource, /BLUEPRINT PROJECTION FRAME|FLOATING HOLOGRAM FIELD RINGS|THURSDAY HOLOGRAM DISPLAY VOLUME|new THREE\.BoxGeometry\(10,6\.2,8\)/, "The live hologram should not add a portrait frame, orbital rings or a wide 3D cage");
assert.match(handsSource, /makePart\("v8-engine"\)/, "A fresh Creator scene should include a V8 engine starter model");


assert.match(handsSource, /setParticleHologramMode\(true\)/, "The default V8 starter model should begin in particle hologram mode");
assert.match(handsSource, /v8-engine\.part"\+part\+"\.b64/, "The default V8 model should load from the bundled project assets");
assert.match(handsSource, /loadGlbBytes\(bytes\.buffer,"DETAILED V8 ENGINE ASSEMBLY"/, "Creator should parse the detailed assembled GLB model before projection");
assert.match(handsSource, /DENSE V8 HOLOGRAM POINT CLOUD/, "The hologram should render a dense point-cloud surface");
assert.match(handsSource, /new T\.ShaderMaterial/, "Hologram points should have a custom luminous shader");
assert.match(handsSource, /particleBudgetRemaining=65000/, "The detailed hologram should have a higher point budget than the placeholder");
assert.ok(!handsSource.includes("new THREE.GridHelper(14,42"), "The display must not render a tabletop grid");
assert.ok(!handsSource.includes("new THREE.BoxGeometry(6.6,.18,3.8)"), "The display must not create a tabletop platform");
assert.ok(!handsSource.includes("new T.CylinderGeometry(.75,.9,.06,48)"), "Imported models must not receive pedestals");
assert.ok(!handsSource.includes("new T.CylinderGeometry(.52,.72,.055,48)"), "Image references must not receive pedestals");
assert.match(handsSource, /SELECTED IN MAIN HOLOGRAM/, "Part details should leave the model in the main display");
assert.doesNotMatch(handsSource, /new T\.WebGLRenderer\(\{canvas,alpha:false,antialias:true\}\)/, "Inspection must not create a second 3D renderer");
assert.match(handsSource, /function openComponentInspection/, "A quick pinch should open a dedicated component inspection view");
assert.match(handsSource, /function handIsFist/, "The camera loop should classify a closed-hand gesture");
assert.match(handsSource, /TWO-HAND PINCH · MOVE \/ SCALE \/ ROTATE HOLOGRAM/, "Two-hand pinch mode should translate, scale and rotate the selected hologram");
assert.match(handsSource, /cameraStartGeneration/, "Stopping or hiding the page should invalidate any pending camera startup");
assert.match(handsSource, /document\.addEventListener\("visibilitychange"/, "The camera should stop when the browser tab becomes hidden");
assert.match(handsSource, /preview\.model\?\.traverse/, "Closing an inspection preview should release its cloned mesh materials");
assert.match(handsSource, /preview\.renderer\.renderLists\?\.dispose\?\.\(\)/, "Closing an inspection preview should release renderer-side render lists");

const assetSearchSource = fs.readFileSync(path.join(__dirname, "..", "supabase", "functions", "asset-search", "index.ts"), "utf8");
assert.match(assetSearchSource, /include_images:\s*mode === "images"/, "The secure asset search should request web image results");
assert.match(assetSearchSource, /safeImageUrl/, "Image results must use the approved secure image-host allowlist");
assert.match(assetSearchSource, /body\.mode === "images"/, "Image mode should be separate from the existing GLB-model search");

function makeTriangleGlb(){
 const json={asset:{version:"2.0",generator:"THURSDAY UI smoke test"},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:"Test triangle"}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],buffers:[{byteLength:44}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36,target:34962},{buffer:0,byteOffset:36,byteLength:6,target:34963}],accessors:[{bufferView:0,componentType:5126,count:3,type:"VEC3",min:[-1,0,0],max:[1,1,0]},{bufferView:1,componentType:5123,count:3,type:"SCALAR"}]};
 const bytes=Buffer.from(JSON.stringify(json)),len=Math.ceil(bytes.length/4)*4,bin=Buffer.alloc(44);[0,0,0,1,0,0,0,1,0].forEach((v,i)=>bin.writeFloatLE(v,i*4));bin.writeUInt16LE(0,36);bin.writeUInt16LE(1,38);bin.writeUInt16LE(2,40);
 const total=12+8+len+8+bin.length,glb=Buffer.alloc(total);glb.writeUInt32LE(0x46546c67,0);glb.writeUInt32LE(2,4);glb.writeUInt32LE(total,8);glb.writeUInt32LE(len,12);glb.writeUInt32LE(0x4e4f534a,16);bytes.copy(glb,20);glb.fill(0x20,20+bytes.length,20+len);const p=20+len;glb.writeUInt32LE(bin.length,p);glb.writeUInt32LE(0x004e4942,p+4);bin.copy(glb,p+8);return glb;
}
let browser;
(async()=>{
 browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--use-gl=swiftshader","--use-angle=swiftshader","--ignore-gpu-blocklist","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
 const page=await browser.newPage({viewport:{width:1512,height:1000}}),errors=[],consoleErrors=[];
 page.on("pageerror",e=>errors.push({message:e.message,stack:e.stack||""}));
 page.on("console",m=>{if(m.type()==="error")consoleErrors.push(m.text());});
 await page.addInitScript(()=>{localStorage.setItem("thursday.ai.provider-preference.v1","groq");window.__thursdayRuntimeErrors=[];window.addEventListener("error",e=>{if(e.target===window&&(e instanceof ErrorEvent||e.error||e.message))window.__thursdayRuntimeErrors.push({message:e.message,filename:e.filename,line:e.lineno,stack:e.error?.stack||""});},true);window.addEventListener("unhandledrejection",e=>window.__thursdayRuntimeErrors.push({message:e.reason?.message||String(e.reason)}));});
 const stub=[
  "window.supabase={createClient:()=>({",
  "auth:{getSession:async()=>({data:{session:{access_token:'test',user:{id:'test-user'}}},error:null}),signInAnonymously:async()=>({data:{session:{access_token:'test',user:{id:'test-user'}}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},",
  `functions:{invoke:async(_name,options={})=>{
 window.__thursdayMockCalls=window.__thursdayMockCalls||[];
 window.__thursdayMockCalls.push({name:_name,body:options.body});
 const last=String(options.body?.messages?.at(-1)?.content||"");
 let reply="THURSDAY test response";
 if(last.includes("THURSDAY_CREATOR_ENGINEERING_REVIEW_REQUEST")){
  window.__thursdayCopilotRequests=window.__thursdayCopilotRequests||[];
  window.__thursdayCopilotRequests.push({prompt:last,mode:last.includes("CHECK_CURRENT_ASSEMBLY")?"assembly":"idea"});
  const review={title:"V8 vehicle integration concept",executiveSummary:"A V8 vehicle integration is a multi-system concept; fit is not confirmed by the current data.",verdict:"INSUFFICIENT_DATA",confidence:"LOW",fitAssessment:"Physical fit is unknown until exact vehicle dimensions and mounting specifications are available.",compatibility:[{system:"Transmission",status:"UNKNOWN",reason:"The transmission interface is not specified.",dataNeeded:"Exact engine and transmission interface specifications."}],recommendedParts:[{name:"Vehicle chassis",type:"car-chassis",quantity:1,importance:"CRITICAL",purpose:"A conceptual frame reference for the vehicle layout."}],customModels:[{name:"Test concept model",description:"Mock AI-generated concept.",primitives:[{shape:"box",name:"Block",size:[1,0.5,0.8],position:[0,0.5,0],rotation:[0,0,0],color:"70dff5"}]}],missingSystems:[{name:"Cooling",importance:"IMPORTANT",reason:"Cooling integration has not been reviewed."}],risksAndConstraints:["Visual fit is not physical fit."],assumptions:[],verificationNeeded:["Vehicle and engine manufacturer dimensions."]};
  reply=JSON.stringify(review);
 }else if(last==="Render formatting check"){
  const chart={title:"Sample series",yLabel:"Value",points:[{label:"A",value:2},{label:"B",value:4}],source:"test.csv",note:"Sample values from the attached dataset."};
  reply=["## Analysis summary","","**Strong relationship**","","- Full-file statistics","- Bounded-sample estimates","","| Metric | Value |","| --- | --- |","| Rows | 20 |","","The chart follows."].join("\\n")+"\\nTHURSDAY_DATA_CHART: "+JSON.stringify(chart);
 }
 const data=options.body?.action==="status"
  ?{ok:true,providers:{openrouter:{configured:true,model:"test-model"}}}
  :options.body?.action==="chat"?{ok:true,reply,provider:"openrouter",model:"test-model"}:{ok:true,sessions:[],messages:[]};
 return {data,error:null};
}},`,
  "from:()=>{const result={data:[],error:null};let chain;chain=new Proxy({},{get(_t,p){if(p==='then')return(resolve,reject)=>Promise.resolve(result).then(resolve,reject);if(p==='maybeSingle')return async()=>({data:null,error:null});if(p==='single')return async()=>({data:{},error:null});return()=>chain;}});return chain;}",
  "})};"
 ].join("\n");
 await page.route("**/cdn.jsdelivr.net/npm/@supabase/supabase-js@2.105.0",r=>r.fulfill({status:200,contentType:"application/javascript",body:stub}));
 await page.route("https://fonts.googleapis.com/**",r=>r.fulfill({status:200,contentType:"text/css",body:""}));
 await page.route("https://fonts.gstatic.com/**",r=>r.fulfill({status:204,body:""}));
 await page.goto("http://127.0.0.1:4173/",{waitUntil:"domcontentloaded"});
 await page.waitForSelector("#thursdayStandby:not([hidden])",{timeout:20000});
 await page.evaluate(()=>{const gate=document.querySelector("#identityGate");if(gate){gate.hidden=true;gate.style.display="none";}window.THURSDAY_REQUIRE_PRIVATE=async()=>true;window.THURSDAY_SUPABASE_READY=Promise.resolve();});
 await page.waitForSelector("#thursdayCentreOrb",{state:"visible"});
 assert.equal(await page.locator("#providerSelect").inputValue(),"openrouter","OpenRouter must override an older saved provider choice on every fresh launch");
 assert.equal(await page.evaluate(()=>localStorage.getItem("thursday.ai.provider-preference.v1")),"openrouter","OpenRouter must remain the saved default provider");
 const motion=await page.evaluate(()=>{
  const orb=document.querySelector("#thursdayCentreOrb"),core=orb?.querySelector(".thursday-orb-core"),states={};
  for(const state of ["listening","thinking","speaking"]){
   window.dispatchEvent(new CustomEvent("thursday:assistant-state",{detail:{state}}));
   states[state]={orbState:orb?.dataset.orbState,coreAnimation:getComputedStyle(core).animationName,beforeAnimation:getComputedStyle(core,"::before").animationName};
  }
  window.dispatchEvent(new CustomEvent("thursday:assistant-state",{detail:{state:"idle"}}));
  return states;
 });
 assert.equal(motion.listening.orbState,"listening","Orb must enter listening state");
 assert.equal(motion.listening.coreAnimation,"thursdayOrbListening","Listening must animate the orb core");
 assert.equal(motion.thinking.coreAnimation,"thursdayOrbThinking","Thinking must animate the orb core");
 assert.equal(motion.thinking.orbState,"thinking","Orb must enter thinking state");
 assert.equal(motion.speaking.orbState,"speaking","Orb must enter speaking state");
 assert.equal(motion.speaking.coreAnimation,"thursdayOrbSpeaking","Speaking must pulse the orb core");
 assert.equal(motion.speaking.beforeAnimation,"thursdayOrbRipple","Speaking must emit animated holographic rings");
 await page.evaluate(()=>{window.__thursdayVoiceStartCalls=0;window.THURSDAY_VOICE={start:async()=>{window.__thursdayVoiceStartCalls++;},stop(){},toggle:async()=>{},speak(){},get active(){return false;}};});
 await page.locator("#thursdayCentreOrb").click();
 await page.waitForSelector("#thursdayHandPanel:not([hidden])",{timeout:10000});
 await page.waitForSelector('[data-hand-pane="assistant"]:not([hidden])',{timeout:10000});
 assert.equal(await page.evaluate(()=>window.__thursdayVoiceStartCalls),1,"Orb activation should request voice only after opening the assistant panel");
 await page.locator("#thursdaySideInput").fill("Hello THURSDAY");
 await page.locator("#thursdaySideForm button[type=submit]").click();
 try{
  await page.waitForFunction(()=>document.querySelector("#chat")?.innerText.includes("THURSDAY test response"),{timeout:20000});
 }catch(error){
  const diagnostics=await page.evaluate(()=>({chat:document.querySelector("#chat")?.innerText,sideChat:document.querySelector("#thursdaySideChat")?.innerText,micHint:document.querySelector("#micHint")?.textContent,apiDetail:document.querySelector("#apiDetail")?.textContent,connection:document.querySelector("#connectionLabel")?.textContent,sendDisabled:document.querySelector("#sendButton")?.disabled,formInput:document.querySelector("#thursdaySideInput")?.value,mockCalls:window.__thursdayMockCalls||[],runtimeErrors:window.__thursdayRuntimeErrors||[]}));
  console.error("Assistant reply diagnostics "+JSON.stringify({diagnostics,pageErrors:errors,consoleErrors}));
  throw error;
 }
 const visibleReplyCount=await page.evaluate(()=>{const text=document.querySelector("#chat")?.innerText||"";return (text.match(/THURSDAY test response/g)||[]).length;});
 assert.equal(visibleReplyCount,1,"Assistant reply should appear once in the central conversation");
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent("thursday:voice-error",{detail:{message:"TEST MICROPHONE ACCESS BLOCKED"}})));
 await page.waitForFunction(()=>document.querySelector("#thursdaySideChat")?.innerText.includes("TEST MICROPHONE ACCESS BLOCKED"),{timeout:5000});
 await page.locator("#thursdayCentreOrb").click();
 await page.waitForSelector("#thursdayHandPanel",{state:"hidden",timeout:10000});
 const idle=await page.evaluate(()=>{const orb=document.querySelector("#thursdayCentreOrb"),core=document.querySelector("#thursdayCentreOrb .thursday-orb-core"),style=(el,pseudo)=>getComputedStyle(el,pseudo);return {bodyClass:document.body.className,panelHidden:document.querySelector("#thursdayHandPanel")?.hidden,orb:orb?.getBoundingClientRect().toJSON(),orbCss:{width:style(orb).width,height:style(orb).height},core:core?.getBoundingClientRect().toJSON(),coreLabel:document.querySelector("#thursdayOrbCenterLabel")?.textContent,shell:style(document.querySelector(".app-shell")).display,svg:!!document.querySelector(".jarvis-orbit-svg"),standby:style(document.querySelector("#thursdayStandby")).display,topline:style(document.querySelector(".thursday-standby-topline")).display,state:style(document.querySelector(".thursday-standby-state")).display,hint:style(document.querySelector(".thursday-standby-hint")).display,enableVoice:style(document.querySelector("#thursdayEnableVoice")).display,standbyOverlayContent:style(document.querySelector("#thursdayStandby"),"::after").content,standbyBeforeContent:style(document.querySelector("#thursdayStandby"),"::before").content,bodyBeforeContent:style(document.body,"::before").content,orbitArcs:[...document.querySelectorAll("#thursdayCentreOrb .jarvis-orbit-arc")].map(el=>({rect:el.getBoundingClientRect().toJSON(),transformOrigin:style(el).transformOrigin,transformBox:style(el).transformBox}))};});
 console.log("THURSDAY opening-screen diagnostics "+JSON.stringify(idle));
 await page.screenshot({path:"thursday-opening-reference.png",fullPage:true});
 assert.ok(idle.bodyClass.includes("jarvis-hud-active"),"THURSDAY opening mode must be active: "+JSON.stringify(idle));assert.equal(idle.panelHidden,true,"Assistant panel must be closed on the opening screen: "+JSON.stringify(idle));assert.equal(idle.shell,"none","Legacy app shell should be hidden: "+JSON.stringify(idle));assert.equal(idle.svg,true,"Reference orbital SVG should be present");assert.ok(idle.orb.width>=440&&idle.orb.width<=540,"Orbital assembly should occupy the reference scale (about one-third of the screen width): "+JSON.stringify(idle));assert.ok(idle.core.width>=190&&idle.core.width<=255,"Central thin ring should have the reference scale: "+JSON.stringify(idle));assert.equal(idle.coreLabel,"THURSDAY","The product name must appear inside the central ring");assert.equal(idle.standby,"block","Full-screen THURSDAY opening should be visible");assert.equal(idle.topline,"none","Reference opening has no top title or online badge");assert.equal(idle.state,"none","Reference opening has no caption beneath the circle");assert.equal(idle.hint,"none","Reference opening has no bottom instruction");assert.equal(idle.enableVoice,"none","Voice starts from the central ring, without an extra button");assert.equal(idle.standbyOverlayContent,"none","The full-page overlay must not appear in the reference screen");assert.equal(idle.standbyBeforeContent,"none","The standby grid must not appear in the reference screen");assert.equal(idle.bodyBeforeContent,"none","The page-level grid must not appear in the reference screen");assert.equal(idle.orbitArcs.length,3,"Three broken orbital arc segments should be present");for(const [index,arc] of idle.orbitArcs.entries()){assert.equal(arc.transformBox,"fill-box","Arc "+index+" must rotate around its own circular path");assert.ok(arc.rect.left>=idle.orb.left-8&&arc.rect.right<=idle.orb.right+8&&arc.rect.top>=idle.orb.top-8&&arc.rect.bottom<=idle.orb.bottom+8,"Orbital arc "+index+" must remain centred around THURSDAY: "+JSON.stringify(arc));}
 const handDiagnostics=await page.evaluate(()=>({available:!!window.THURSDAY_HANDS,keys:Object.keys(window.THURSDAY_HANDS||{}),cyberPane:!!document.querySelector("#thursdayCyberCode"),cyberSetup:document.querySelector("#thursdayCyberCode")?.dataset.ready,errors:window.__thursdayRuntimeErrors||[]}));
 console.log("THURSDAY hand-controls diagnostics "+JSON.stringify({handDiagnostics,pageErrors:errors}));
 assert.ok(handDiagnostics.available,"THURSDAY hands controller should finish initialising: "+JSON.stringify({handDiagnostics,pageErrors:errors}));
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("creator"));
 await page.waitForSelector('[data-hand-pane="creator"]:not([hidden])',{timeout:15000});
 await page.waitForFunction(()=>window.THURSDAY_HANDS&&document.querySelector("#thursdayCreateStatus"));
 await page.waitForFunction(()=>document.querySelector("#thursdayCreateStatus")?.textContent.includes("DETAILED V8 HOLOGRAM READY"),{timeout:60000});
 const defaultEngine=await page.evaluate(()=>window.THURSDAY_HANDS.getSceneInventory().find(part=>part.type==="imported-glb"));
 assert.ok(defaultEngine&&defaultEngine.name==="DETAILED V8 ENGINE ASSEMBLY","Fresh Creator sessions must load the detailed assembled GLB, not the procedural fallback");
 await page.waitForSelector("#thursdayMechanicalLab",{state:"attached",timeout:15000});
 const creatorFullscreen=await page.evaluate(()=>{const p=document.querySelector("#thursdayHandPanel"),r=p.getBoundingClientRect(),pane=document.querySelector('[data-hand-pane="creator"]'),pr=pane.getBoundingClientRect(),stage=document.querySelector(".thursday-create-stage").getBoundingClientRect(),lab=document.querySelector("#thursdayMechanicalLab").getBoundingClientRect();return {panel:{left:r.left,top:r.top,width:r.width,height:r.height,position:getComputedStyle(p).position},pane:{width:pr.width,height:pr.height,display:getComputedStyle(pane).display},stage:{width:stage.width,height:stage.height},lab:{width:lab.width,height:lab.height},panelClass:p.classList.contains("thursday-fullscreen-workspace"),categoryTabs:document.querySelectorAll("[data-mech-category]").length};});
 console.log("THURSDAY Creator full-screen diagnostics "+JSON.stringify(creatorFullscreen));
 assert.equal(creatorFullscreen.panel.position,"fixed","Creator panel should be viewport-fixed");
 assert.ok(Math.abs(creatorFullscreen.panel.left)<1&&Math.abs(creatorFullscreen.panel.top)<1,"Creator panel should start at the viewport origin: "+JSON.stringify(creatorFullscreen));
 assert.ok(creatorFullscreen.panel.width>=1500&&creatorFullscreen.panel.height>=990,"Creator panel should fill the full website viewport: "+JSON.stringify(creatorFullscreen));
 assert.equal(creatorFullscreen.panelClass,true,"Creator panel should use the full-screen workspace class");
 assert.equal(creatorFullscreen.pane.display,"grid","Creator pane should use its full-screen workbench layout");
 assert.ok(creatorFullscreen.stage.width>=1300&&creatorFullscreen.stage.height>=600,"The holographic workbench should use almost the entire viewport: "+JSON.stringify(creatorFullscreen));
 assert.equal(await page.locator("#thursdayMechanicalLab").isVisible(),false,"Mechanical explanations should stay collapsed so the 3D workbench remains full-screen");
 assert.equal(creatorFullscreen.categoryTabs,4,"Creator should expose suit, engines, mechanisms and other machines");
 await page.locator("#thursdayMechanicalGuideToggle").click();
 assert.equal(await page.locator("#thursdayMechanicalLab").isVisible(),true,"The mechanical guide should open as an overlay");
 await page.locator('[data-mech-category="engines"]').click();
 await page.locator('[data-mech-system="turbofan"]').click();
 assert.equal(await page.locator("#thursdayMechanicalTitle").textContent(),"TURBOFAN ENGINE","Engine selection should show its dedicated explanation");
 assert.ok((await page.locator("#thursdayMechanicalReal").textContent()).includes("compresses air"),"Turbofan entry should explain its real engineering principles");
 await page.locator("#thursdayMechanicalGuideToggle").click();
 assert.equal(await page.locator("#thursdayMechanicalLab").isVisible(),false,"Closing the guide should restore the whole 3D workbench");
 assert.equal(await page.locator("#thursdayCreatorCopilotOpen").isVisible(),true,"Creator should expose the user-directed Engineering Co-pilot");
 await page.locator("#thursdayCreatorCopilotOpen").click();
 assert.equal(await page.locator("#thursdayCreatorCopilot").isVisible(),true,"Engineering Co-pilot should open over Creator");
 await page.locator("#ccIdea").fill("Create a V8 engine concept and analyse how it could integrate into a car. Identify compatible systems and missing parts.");
 await page.locator("#ccVehicle").fill("Example vehicle · specification not supplied");
 await page.locator("#ccAnalyzeIdea").click();
 await page.waitForFunction(()=>{const status=document.querySelector("#ccStatus")?.textContent||"";return status!=="AWAITING YOUR IDEA"&&status!=="THINKING THROUGH YOUR DESIGN…";},{timeout:25000});
 const copilotState=await page.evaluate(()=>({status:document.querySelector("#ccStatus")?.textContent||"",results:document.querySelector("#ccResults")?.innerText||"",requests:window.__thursdayCopilotRequests?.length||0}));
 assert.equal(copilotState.status,"REVIEW READY · AWAITING YOUR APPROVAL","Engineering review should complete from the supplied idea: "+JSON.stringify(copilotState));
 assert.equal(await page.locator("#ccResults .cc-summary h3").textContent(),"V8 vehicle integration concept","The AI review should render its structured title");
 assert.ok((await page.locator("#ccResults").innerText()).includes("UNKNOWN"),"Engineering review must communicate unknown fitment instead of inventing compatibility");
 const proposedPart=page.locator('#ccResults input[data-part-index="0"]'),proposedModel=page.locator('#ccResults input[data-model-index="0"]');
 assert.equal(await proposedPart.isChecked(),false,"Recommended parts must not be automatically selected");
 assert.equal(await proposedModel.isChecked(),false,"Custom hologram models must not be automatically selected");
 assert.equal(await page.locator("#ccAddApproved").isDisabled(),true,"The scene must not change before the user selects a proposal");
 const beforeApproved=await page.evaluate(()=>window.THURSDAY_HANDS.getSceneInventory().length);
 await proposedPart.check();
 assert.equal(await page.locator("#ccAddApproved").isDisabled(),false,"The user's checked part should enable the explicit add action");
 await page.locator("#ccAddApproved").click();
 await page.waitForFunction(n=>window.THURSDAY_HANDS.getSceneInventory().length===n+1,beforeApproved,{timeout:10000});
 assert.equal(await page.evaluate(()=>window.THURSDAY_HANDS.getSceneInventory().at(-1)?.type),"car-chassis","Only the user-approved chassis suggestion should be added");
 assert.equal(await proposedModel.isChecked(),false,"An unchecked custom hologram model must remain outside the scene");
 await page.locator("#ccHologram").click();
 assert.equal(await page.locator("#thursdayCreatorHologramToggle").getAttribute("aria-pressed"),"true","Hologram mode should enable on user request");
 await page.locator("#ccHologram").click();
 assert.equal(await page.locator("#thursdayCreatorHologramToggle").getAttribute("aria-pressed"),"false","Hologram mode should restore materials on user request");
 await page.locator("#ccAnalyzeAssembly").click();
 await page.waitForFunction(()=>document.querySelector("#ccStatus")?.textContent==="REVIEW READY · AWAITING YOUR APPROVAL",{timeout:25000});
 const assemblyRequest=await page.evaluate(()=>window.__thursdayCopilotRequests?.at(-1));
 assert.equal(assemblyRequest?.mode,"assembly","Assembly analysis should have its own mode");
 assert.ok(assemblyRequest.prompt.includes('"type":"car-chassis"'),"Assembly analysis must receive the actual Creator scene inventory");

 // Universal object fitment calculations work with mechanical and non-mechanical Creator objects.
 await page.evaluate(async()=>{await window.THURSDAY_HANDS.addPart("v8-engine");});
 await page.locator("#ccRefreshInventory").click();
 const fitmentIds=await page.evaluate(()=>{const list=window.THURSDAY_HANDS.getSceneInventory();return {engine:list.find(item=>item.type==="v8-engine")?.id,vehicle:list.find(item=>item.type==="car-chassis")?.id};});
 assert.ok(fitmentIds.engine&&fitmentIds.vehicle,"Fitment check should accept engine and chassis scene objects");
 await page.locator("#ccPhysicalFitment").locator("summary").click();
 const statusGuide=(await page.locator("#ccPhysicalFitment").innerText()).toUpperCase();
 assert.ok(statusGuide.includes("FAIL")&&statusGuide.includes("DIMENSIONAL INTERFERENCE OR SPACING MISMATCH"),"The fitment panel should explain the FAIL status");
 assert.ok(statusGuide.includes("INSUFFICIENT DATA")&&statusGuide.includes("MORE MEASUREMENTS ARE REQUIRED OR INCOMPLETE"),"The fitment panel should explain the INSUFFICIENT DATA status");
 await page.locator("#ccFitComponent").selectOption(fitmentIds.engine);
 await page.locator("#ccFitTarget").selectOption(fitmentIds.vehicle);
 for(const [id,value] of Object.entries({ccFitComponentLength:"700",ccFitComponentWidth:"650",ccFitComponentHeight:"600",ccFitHostLength:"900",ccFitHostWidth:"850",ccFitHostHeight:"800",ccFitClearance:"25",ccFitSource:"Synthetic test fixture"}))await page.locator("#"+id).fill(value);
 await page.locator("#ccRunPhysicalFitment").click();
 assert.ok((await page.locator("#ccPhysicalFitmentResult").innerText()).includes("PRELIMINARY PASS — ENVELOPE ONLY"),"The universal checker should pass a synthetic object envelope with sufficient clearance");
 assert.ok((await page.locator("#ccPhysicalFitmentResult").innerText()).includes("NOT CHECKED"),"Optional interface pattern must remain unverified when measurements are absent");
 await page.locator("#ccFitObjectAxisX").fill("450");await page.locator("#ccFitTargetAxisX").fill("470");
 await page.locator("#ccFitObjectAxisY").fill("400");await page.locator("#ccFitTargetAxisY").fill("400");
 await page.locator("#ccFitPatternTolerance").fill("2");
 await page.locator("#ccRunPhysicalFitment").click();
 assert.ok((await page.locator("#ccPhysicalFitmentResult").innerText()).includes("FAIL — INTERFACE PATTERN SPACING MISMATCH"),"Mismatched generic interface spacing must fail");
 assert.ok((await page.locator("#ccProblemSolver").innerText()).includes("INTERFACE DIAGNOSIS"),"Problem Solver should diagnose the interface pattern mismatch");
 assert.ok(await page.locator("#ccSolverAdapterAdd").isVisible(),"Problem Solver should generate an optional adapter concept");
 await page.locator("#ccSolverAdapterAdd").click();
 await page.waitForFunction(()=>window.THURSDAY_HANDS.getSceneInventory().some(item=>item.type==="generated-assembly"),{timeout:10000});

 await page.locator("#ccFitObjectAxisX").fill("");await page.locator("#ccFitTargetAxisX").fill("");
 await page.locator("#ccFitObjectAxisY").fill("");await page.locator("#ccFitTargetAxisY").fill("");
 await page.locator("#ccFitPatternTolerance").fill("");
 // A 90-degree alternative should pass when the original orientation fails.
 await page.locator("#ccFitComponentLength").fill("700");
 await page.locator("#ccFitComponentWidth").fill("800");
 await page.locator("#ccFitHostLength").fill("900");
 await page.locator("#ccFitHostWidth").fill("750");
 await page.locator("#ccFitOrientation").selectOption("normal");
 await page.locator("#ccRunPhysicalFitment").click();
 assert.ok(await page.locator("#ccSolverRotateApply").isVisible(),"Problem Solver should find a viable 90-degree orientation");
 await page.locator("#ccSolverRotateApply").click();
 assert.equal(await page.locator("#ccFitOrientation").inputValue(),"rotate90","Selecting the rotation alternative should update only the analysis orientation");
 assert.ok((await page.locator("#ccPhysicalFitmentResult").innerText()).includes("PRELIMINARY PASS — ENVELOPE ONLY"),"The rechecked 90-degree orientation should pass the supplied envelope data");
 // Now test exact host expansion and component envelope redesign calculations.
 await page.locator("#ccFitOrientation").selectOption("normal");
 await page.locator("#ccFitComponentLength").fill("1100");
 await page.locator("#ccFitComponentWidth").fill("650");
 await page.locator("#ccFitHostLength").fill("900");
 await page.locator("#ccFitHostWidth").fill("850");
 await page.locator("#ccFitHostHeight").fill("800");
 await page.locator("#ccRunPhysicalFitment").click();
 assert.ok((await page.locator("#ccPhysicalFitmentResult").innerText()).includes("FAIL — OBJECT ENVELOPE INTERFERENCE"),"An object larger than its host space must fail");
 assert.ok((await page.locator("#ccPhysicalFitmentResult").innerText()).includes("Dimensional interference or spacing mismatch."),"A FAIL result should show the plain-language explanation");
 assert.ok((await page.locator("#ccProblemSolver").innerText()).includes("Host is short by 250.0 mm"),"Problem Solver should quantify the exact dimensional shortfall");
 assert.ok(await page.locator("#ccSolverHostApply").isVisible(),"Problem Solver should propose a minimum enlarged host envelope");
 await page.locator("#ccSolverHostApply").click();
 assert.ok((await page.locator("#ccPhysicalFitmentResult").innerText()).includes("PRELIMINARY PASS — ENVELOPE ONLY"),"Applying the proposed host envelope should rerun the dimensional check and show its new measured result");
 // Restore the original host limits and verify the alternative component-envelope redesign.
 await page.locator("#ccFitHostLength").fill("900");
 await page.locator("#ccFitComponentLength").fill("1100");
 await page.locator("#ccRunPhysicalFitment").click();
 assert.ok(await page.locator("#ccSolverComponentApply").isVisible(),"Problem Solver should calculate a smaller envelope that can meet the existing host limits");
 await page.locator("#ccSolverComponentApply").click();
 assert.ok((await page.locator("#ccPhysicalFitmentResult").innerText()).includes("PRELIMINARY PASS — ENVELOPE ONLY"),"Applying the proposed component envelope should re-run and pass the entered envelope constraints");

 await page.locator("#ccFitComponentLength").fill("");
 await page.locator("#ccRunPhysicalFitment").click();
 assert.ok((await page.locator("#ccPhysicalFitmentResult").innerText()).includes("INSUFFICIENT DATA"),"Missing dimensions must never be treated as a pass");
 assert.ok((await page.locator("#ccPhysicalFitmentResult").innerText()).includes("More measurements are required or incomplete."),"An INSUFFICIENT DATA result should explain what is needed");
 assert.ok((await page.locator("#ccProblemSolver").innerText()).includes("These exact inputs are missing or invalid"),"Problem Solver should list missing inputs instead of guessing values");
 // Also verify non-engine object categories are selectable: battery into robot-arm host-space test fixture.
 await page.evaluate(async()=>{await window.THURSDAY_HANDS.addPart("battery");await window.THURSDAY_HANDS.addPart("robot-arm");});
 await page.locator("#ccRefreshInventory").click();
 const generalIds=await page.evaluate(()=>{const list=window.THURSDAY_HANDS.getSceneInventory();return {component:list.find(item=>item.type==="battery")?.id,target:list.find(item=>item.type==="robot-arm")?.id};});
 assert.ok(generalIds.component&&generalIds.target,"Universal selectors must include non-engine electrical and mechanical parts");
 await page.locator("#ccFitComponent").selectOption(generalIds.component);
 await page.locator("#ccFitTarget").selectOption(generalIds.target);
 await page.locator("#ccClearPhysicalFitment").click();
 await page.locator("#ccFitComponentLength").fill("12");
 await page.locator("#ccFitComponentWidth").fill("6");
 await page.locator("#ccFitComponentHeight").fill("4");
 await page.locator("#ccFitHostLength").fill("20");
 await page.locator("#ccFitHostWidth").fill("15");
 await page.locator("#ccFitHostHeight").fill("10");
 await page.locator("#ccFitClearance").fill("1");
 await page.locator("#ccFitUnits").selectOption("cm");
 await page.locator("#ccRunPhysicalFitment").click();
 const universalResult=(await page.locator("#ccPhysicalFitmentResult").innerText()).toUpperCase();
 assert.ok(universalResult.includes("COMPONENT:")&&universalResult.includes("BATTERY")&&universalResult.includes("ROBOT ARM"),"The checker should show arbitrary Creator object names and types");
 assert.ok(universalResult.includes("PRELIMINARY PASS — ENVELOPE ONLY"),"The universal checker should convert centimetres correctly and calculate clearances in millimetres");
 await page.locator("#ccClearPhysicalFitment").click();
 await page.locator("#ccClose").click();
 assert.equal(await page.locator("#thursdayCreatorCopilot").isVisible(),false,"Closing the review must not close Creator");

 await page.locator(".thursday-create-stage").dblclick({position:{x:500,y:300}});
 await page.waitForFunction(()=>Boolean(document.fullscreenElement)||document.body.classList.contains("thursday-native-fullscreen"),{timeout:5000});
 assert.ok(await page.evaluate(()=>Boolean(document.fullscreenElement)||document.body.classList.contains("thursday-native-fullscreen")),"Double-click should enter real or CSS full-screen mode");
 await page.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen();document.body.classList.remove("thursday-native-fullscreen");});
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("disk"));
 await page.waitForSelector('[data-hand-pane="disk"]:not([hidden])',{timeout:10000});
 const diskLayout=await page.evaluate(()=>{const panel=document.querySelector("#thursdayHandPanel").getBoundingClientRect(),pane=document.querySelector('[data-hand-pane="disk"]').getBoundingClientRect(),holo=document.querySelector("#thursdayDiskHologram").getBoundingClientRect();return {panelHeight:panel.height,paneHeight:pane.height,holoWidth:holo.width,holoHeight:holo.height,search:!!document.querySelector("#thursdayDiskImageSearch")};});
 assert.ok(diskLayout.panelHeight>=990&&diskLayout.paneHeight>=800,"The holographic Disk should fill the website viewport: "+JSON.stringify(diskLayout));
 assert.ok(diskLayout.holoWidth>=900&&diskLayout.holoHeight>=500,"The holographic projection should occupy most of the Disk view: "+JSON.stringify(diskLayout));
 assert.equal(diskLayout.search,true,"The Disk should include web image search");
 assert.equal(await page.locator("#thursdayDiskAddToCreator").isDisabled(),true,"Adding an image to Creator should require an image selection");
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("creator"));
 await page.waitForSelector('[data-hand-pane="creator"]:not([hidden])',{timeout:10000});
 await page.locator("#thursdayOpenComponents").click();assert.equal(await page.locator("#thursdayComponentDrawer").isVisible(),true);
 await page.locator("#thursdayComponentDrawerClose").click();assert.equal(await page.locator("#thursdayComponentDrawer").isHidden(),true);
 await page.locator("#thursdayLocalModelInput").setInputFiles({name:"smoke-test.glb",mimeType:"model/gltf-binary",buffer:makeTriangleGlb()});
 await page.waitForFunction(()=>/IMPORTED SMOKE-TEST/i.test(document.querySelector("#thursdayCreateStatus")?.textContent||"")||/1 COMPONENT/i.test(document.querySelector("#thursdayPartCount")?.textContent||""),{timeout:30000});
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("study"));
 const studyUi=await page.evaluate(()=>({panelHidden:document.querySelector("#thursdayHandPanel")?.hidden,paneHidden:document.querySelector('[data-hand-pane="study"]')?.hidden,panelDisplay:getComputedStyle(document.querySelector("#thursdayHandPanel")).display,bodyClass:document.body.className}));
 console.log("THURSDAY Study navigation "+JSON.stringify(studyUi));
 assert.equal(studyUi.panelHidden,false,"Requesting Study should open the workspace panel: "+JSON.stringify(studyUi));
 assert.equal(studyUi.paneHidden,false,"Study pane should be selected: "+JSON.stringify(studyUi));
 await page.waitForSelector('[data-hand-pane="study"]:not([hidden])',{timeout:15000});
 await page.locator('[data-hand-tab="disk"]').click();await page.waitForSelector('[data-hand-pane="disk"]:not([hidden])',{timeout:15000});
  const diskFullscreen=await page.evaluate(()=>{const p=document.querySelector("#thursdayHandPanel"),r=p.getBoundingClientRect(),s=getComputedStyle(p),pane=document.querySelector('[data-hand-pane="disk"]'),pr=pane.getBoundingClientRect(),layout=document.querySelector(".thursday-disk-layout"),lr=layout?.getBoundingClientRect(),holo=document.querySelector("#thursdayDiskHologram")?.getBoundingClientRect();return {active:document.body.classList.contains("thursday-workspace-fullscreen"),panelClass:p.classList.contains("thursday-fullscreen-workspace"),left:r.left,top:r.top,width:r.width,height:r.height,position:s.position,pane:{top:pr.top,bottom:pr.bottom,height:pr.height},layout:{width:lr?.width,height:lr?.height,maxHeight:getComputedStyle(layout).maxHeight},hologram:{width:holo?.width,height:holo?.height},dock:getComputedStyle(document.querySelector("#desktopDock")).display};});
  assert.equal(diskFullscreen.active,true,"Disk should switch the whole page into holographic workspace mode");
  assert.equal(diskFullscreen.position,"fixed","Disk workspace should be fixed to the browser viewport");
  assert.ok(Math.abs(diskFullscreen.left)<1&&Math.abs(diskFullscreen.top)<1,"Disk workspace should start at viewport origin: "+JSON.stringify(diskFullscreen));
  assert.ok(diskFullscreen.width>=1500&&diskFullscreen.height>=990,"Disk workspace should fill the browser viewport: "+JSON.stringify(diskFullscreen));
  assert.equal(diskFullscreen.panelClass,true,"The panel itself must own the full-screen layout state");
  assert.ok(diskFullscreen.pane.height>=800,"The Disk pane should fill almost all available screen height: "+JSON.stringify(diskFullscreen));
  assert.ok(diskFullscreen.layout.height>=650&&diskFullscreen.layout.width>=1200,"The Disk sidebar and holographic preview must fill the large rectangular workspace: "+JSON.stringify(diskFullscreen));
  assert.ok(diskFullscreen.hologram.width>=900&&diskFullscreen.hologram.height>=500,"The holographic image projection should occupy most of the Disk workspace: "+JSON.stringify(diskFullscreen));
  assert.equal(diskFullscreen.layout.maxHeight,"none","Disk Explorer must not retain its old 48vh max-height cap");
  assert.equal(diskFullscreen.dock,"none","Desktop dock should not cover a full-screen workspace");
  await page.mouse.move(1200,700);
  const pointerTracking=await page.locator("#thursdayHandPanel").evaluate(el=>({x:el.style.getPropertyValue("--thursday-pointer-x"),y:el.style.getPropertyValue("--thursday-pointer-y")}));
  assert.ok(pointerTracking.x&&pointerTracking.y&&!["50%","45%"].includes(pointerTracking.x+":"+pointerTracking.y),"Holographic lighting should follow mouse movement: "+JSON.stringify(pointerTracking));
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("cyber"));await page.waitForSelector('[data-hand-pane="cyber"]:not([hidden])',{timeout:15000});
 const panelSpacing=await page.evaluate(()=>{const pane=document.querySelector('[data-hand-pane="cyber"]'),tabs=document.querySelector(".thursday-hand-tabs"),style=getComputedStyle(pane),tabStyle=getComputedStyle(tabs);return {display:style.display,direction:style.flexDirection,gap:parseFloat(style.rowGap),padding:parseFloat(style.paddingTop),tabFont:parseFloat(getComputedStyle(tabs.querySelector("button")).fontSize)};});
 assert.equal(panelSpacing.display,"flex","Workspace pane should use its intended flex layout");
 assert.equal(panelSpacing.direction,"column","Workspace sections must stack vertically instead of being crushed into a row");
 assert.ok(panelSpacing.gap>=15,"Workspace sections should have visible separation: "+JSON.stringify(panelSpacing));
 assert.ok(panelSpacing.padding>=16,"Workspace content should have comfortable padding: "+JSON.stringify(panelSpacing));
 assert.ok(panelSpacing.tabFont>=8,"Workspace tab labels must remain readable: "+JSON.stringify(panelSpacing));
 const centeredNav=await page.evaluate(()=>{const nav=document.querySelector(".thursday-hand-tabs"),rect=nav.getBoundingClientRect(),buttons=[...nav.querySelectorAll("button")],buttonRects=buttons.map(b=>b.getBoundingClientRect());return {left:rect.left,right:rect.right,width:rect.width,center:rect.left+rect.width/2,viewport:innerWidth,display:getComputedStyle(nav).display,columns:getComputedStyle(nav).gridTemplateColumns.split(" ").length,scrollWidth:nav.scrollWidth,clientWidth:nav.clientWidth,buttons:buttonRects.map(r=>({left:r.left,right:r.right,width:r.width,height:r.height}))};});
 assert.ok(Math.abs(centeredNav.center-centeredNav.viewport/2)<3,"Workspace tab bar must be horizontally centred: "+JSON.stringify(centeredNav));
 assert.equal(centeredNav.display,"grid","Workspace tabs should use the responsive navigation grid");
 assert.equal(centeredNav.columns,12,"Wide screens should show all workspace entries in one centred row: "+JSON.stringify(centeredNav));
 assert.ok(centeredNav.scrollWidth<=centeredNav.clientWidth+1,"Workspace tabs must not require horizontal scrolling: "+JSON.stringify(centeredNav));
 assert.ok(centeredNav.buttons.length===11&&centeredNav.buttons.every(b=>b.left>=centeredNav.left-1&&b.right<=centeredNav.right+1&&b.height>=40),"Every desktop workspace tab must be visible and comfortably clickable: "+JSON.stringify(centeredNav));
 await page.setViewportSize({width:390,height:844});
 const mobileNav=await page.evaluate(()=>{const nav=document.querySelector(".thursday-hand-tabs"),r=nav.getBoundingClientRect(),buttons=[...nav.querySelectorAll("button")].map(b=>b.getBoundingClientRect());return {left:r.left,right:r.right,center:r.left+r.width/2,viewport:innerWidth,columns:getComputedStyle(nav).gridTemplateColumns.split(" ").length,scrollWidth:nav.scrollWidth,clientWidth:nav.clientWidth,buttons:buttons.map(b=>({left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}))};});
 assert.ok(Math.abs(mobileNav.center-mobileNav.viewport/2)<3,"Mobile workspace tabs must remain centred: "+JSON.stringify(mobileNav));
 assert.equal(mobileNav.columns,3,"Mobile tabs should use three centred columns: "+JSON.stringify(mobileNav));
 assert.ok(mobileNav.scrollWidth<=mobileNav.clientWidth+1,"Mobile tabs must not overflow horizontally: "+JSON.stringify(mobileNav));
 assert.ok(mobileNav.buttons.length===11&&mobileNav.buttons.every(b=>b.left>=mobileNav.left-1&&b.right<=mobileNav.right+1&&b.left>=0&&b.right<=mobileNav.viewport&&b.height>=38),"Mobile workspace tabs must all remain visible and tappable: "+JSON.stringify(mobileNav));
 await page.locator('[data-hand-tab="write"]').click();
 await page.waitForSelector('[data-hand-pane="write"]:not([hidden])',{timeout:10000});
 await page.locator('[data-hand-tab="cyber"]').click();
 await page.waitForSelector('[data-hand-pane="cyber"]:not([hidden])',{timeout:10000});
 await page.setViewportSize({width:1512,height:1000});
 const calendarSpacing=await page.evaluate(()=>{const view=document.querySelector("#calendarView");view.hidden=false;view.classList.add("is-fullscreen");const grid=document.querySelector("#calendarGrid"),workspace=document.querySelector(".calendar-workspace");const result={gridDisplay:getComputedStyle(grid).display,gridGap:parseFloat(getComputedStyle(grid).gap),columnRule:getComputedStyle(grid).gridTemplateColumns,workspaceGap:parseFloat(getComputedStyle(workspace).columnGap)};view.classList.remove("is-fullscreen");view.hidden=true;return result;});
 assert.equal(calendarSpacing.gridDisplay,"grid","Calendar should retain its independent grid layout");
 assert.ok(calendarSpacing.columnRule.startsWith("repeat(7"),"Calendar should use a seven-column day grid: "+JSON.stringify(calendarSpacing));
 assert.ok(calendarSpacing.gridGap>=5,"Calendar days should have clear gaps: "+JSON.stringify(calendarSpacing));
 assert.ok(calendarSpacing.workspaceGap>=15,"Calendar board and agenda should be separated: "+JSON.stringify(calendarSpacing));
 const cyberLimits=await page.locator('[data-hand-pane="cyber"]').innerText();
 for(const expected of ["Test whether a live website is vulnerable","Scan Wi-Fi networks or connected devices","Perform penetration testing","Detect every security vulnerability","Certify that an application is secure","first version of a defensive cybersecurity workspace","not yet a complete cybersecurity platform"]){assert.ok(cyberLimits.includes(expected),"Cyber Defence limitations note should include: "+expected);}
 await page.locator("#thursdayCyberDemo").click();
 await page.waitForFunction(()=>document.querySelector("#thursdayCyberResults")?.innerText.includes("Possible hard-coded credential")&&document.querySelector("#thursdayCyberResults")?.innerText.includes("HTML inserted"),{timeout:5000});
 const cyberReview=await page.evaluate(()=>({status:document.querySelector("#thursdayCyberStatus")?.textContent,findings:document.querySelectorAll(".thursday-cyber-finding").length,exportDisabled:document.querySelector("#thursdayCyberExport")?.disabled,source:document.querySelector("#thursdayCyberCode")?.value,tabActive:document.querySelector('[data-hand-tab="cyber"]')?.classList.contains("active")}));
 assert.ok(cyberReview.findings>=3,"Cyber Defence local rules should detect demo patterns: "+JSON.stringify(cyberReview));
 assert.equal(cyberReview.exportDisabled,false,"Findings report should become exportable: "+JSON.stringify(cyberReview));
 assert.ok(cyberReview.source.includes("demo-secret-change-me"),"Safe demo should load locally");
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("notes"));await page.waitForSelector('[data-hand-pane="notes"]:not([hidden])',{timeout:15000});
 await page.waitForFunction(()=>/NO SAVED NOTES YET|PRIVATE NOTE SYNC UNAVAILABLE/.test(document.querySelector("#thursdayNotesStatus")?.textContent||""),{timeout:10000});
 await page.locator("#thursdayNoteTitle").fill("Smoke test note");
 await page.locator("#thursdayNoteBody").fill("Notes are editable and saved through the private workspace.");
 await page.locator("#thursdaySaveNote").click();
 await page.waitForFunction(()=>/SAVED TO YOUR PRIVATE THURSDAY WORKSPACE/.test(document.querySelector("#thursdayNotesStatus")?.textContent||""),{timeout:10000});
 assert.equal(await page.locator("#thursdayNoteTitle").inputValue(),"Smoke test note","Notes editor should retain the saved title");
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("assistant"));await page.waitForSelector('[data-hand-pane="assistant"]:not([hidden])',{timeout:15000}); assert.equal(await page.evaluate(()=>document.body.classList.contains("thursday-workspace-fullscreen")),false,"Assistant view should leave full-screen workspace mode");

 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("assistant"));await page.waitForSelector('[data-hand-pane="assistant"]:not([hidden])',{timeout:15000});
 await page.locator("#thursdaySideInput").fill("Render formatting check");
 await page.locator("#thursdaySideForm button[type=submit]").click();
 await page.waitForFunction(()=>[...document.querySelectorAll(".message-row.assistant .message-bubble")].some(node=>node.innerText.includes("Analysis summary")),{timeout:15000});
 const markdownCheck=await page.evaluate(()=>{
  const bubbles=[...document.querySelectorAll(".message-row.assistant .message-bubble")];
  const bubble=bubbles.findLast(node=>node.innerText.includes("Analysis summary"));
  return {heading:bubble?.querySelectorAll(".md-heading").length,strong:bubble?.querySelectorAll("strong").length,listItems:bubble?.querySelectorAll(".md-list li").length,tableRows:bubble?.querySelectorAll(".md-table tr").length,chart:bubble?.querySelectorAll(".thursday-research-chart svg").length,plainText:bubble?.textContent.includes("Analysis summary")};
 });
 assert.deepEqual(markdownCheck,{heading:1,strong:1,listItems:2,tableRows:2,chart:1,plainText:true},"Assistant replies should render Markdown and computed dataset charts safely: "+JSON.stringify(markdownCheck));
 await page.locator('[data-hand-tab="canvas"]').click();
 await page.waitForSelector('[data-hand-pane="canvas"]:not([hidden])',{timeout:10000});
 assert.equal(await page.locator("#thursdayCanvas360Open").isVisible(),true,"Canvas should expose a dedicated 360 degree viewer");
 await page.locator("#thursdayCanvas360Open").click();
 await page.waitForSelector("#thursdayCanvas360Modal:not([hidden])",{timeout:5000});
 assert.equal(await page.locator("#thursdayCanvas360Title").innerText(),"360° Viewer","The 360 viewer should open inside Canvas");
 assert.equal(await page.locator("#thursdayCanvas360Photo").getAttribute("accept"),"image/jpeg,image/png,image/webp","360 viewer should accept panoramic image files");
 assert.equal(await page.locator("#thursdayCanvas360Model").getAttribute("accept"),".glb,model/gltf-binary","360 viewer should accept GLB 3D model files");
 assert.equal(await page.locator("#thursdayCanvas360AddHologram").isDisabled(),true,"Creator handoff should wait until a GLB model is loaded");
 await page.locator("#thursdayCanvas360Close").click();
 await page.waitForSelector("#thursdayCanvas360Modal[hidden]",{timeout:5000});
 await page.locator("#thursdayCanvasTitle").fill("Canvas smoke test");
 await page.locator("#thursdayCanvasMode").selectOption("code");
 await page.locator("#thursdayCanvasEditor").fill("const answer = 42;");
 await page.locator("#thursdayCanvasSaveVersion").click();
 assert.equal(await page.locator("#thursdayCanvasVersions option").count(),1,"Canvas should save a version snapshot");
 await page.locator('[data-canvas-action="review"]').click();
 await page.waitForFunction(()=>document.querySelector("#thursdayCanvasOutputLabel")?.textContent==="CODE REVIEW",{timeout:15000});
 const canvasCheck=await page.evaluate(()=>({tab:document.querySelector('[data-hand-tab="canvas"]')?.classList.contains("active"),source:document.querySelector("#thursdayCanvasEditor")?.value,title:document.querySelector("#thursdayCanvasTitle")?.value,review:document.querySelector("#thursdayCanvasOutput")?.textContent,local:JSON.parse(localStorage.getItem("thursday.canvas.document.v1")||"{}")?.content}));
 assert.equal(canvasCheck.tab,true,"Canvas tab should be selectable");
 assert.equal(canvasCheck.source,"const answer = 42;","Canvas editor should retain editable code");
 assert.equal(canvasCheck.title,"Canvas smoke test","Canvas title should remain editable");
 assert.ok(canvasCheck.review.includes("THURSDAY test response"),"Canvas should receive a response from the shared THURSDAY AI gateway");
 assert.equal(canvasCheck.local,"const answer = 42;","Canvas should autosave drafts locally");
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("assistant"));
 await page.waitForSelector('[data-hand-pane="assistant"]:not([hidden])',{timeout:10000});
 const runtime=await page.evaluate(()=>window.__thursdayRuntimeErrors||[]);assert.deepEqual([...errors,...runtime],[],"No uncaught runtime errors: "+JSON.stringify([...errors,...runtime]));
 await page.screenshot({path:"thursday-workspace-smoke.png",fullPage:true});await browser.close();browser=null;
 process.stdout.write("THURSDAY smoke tests passed: orbital opening, full-page Creator and edge-to-edge Disk layout, Notes editor, component drawer, GLB import, Study and Cyber Defence.\n");
})().catch(async e=>{console.error(e);if(browser)await browser.close().catch(()=>{});process.exitCode=1;});
