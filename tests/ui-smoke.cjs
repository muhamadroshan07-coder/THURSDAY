const assert = require("node:assert/strict");
const { chromium } = require("playwright");
function makeTriangleGlb(){
 const json={asset:{version:"2.0",generator:"THURSDAY UI smoke test"},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:"Test triangle"}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],buffers:[{byteLength:44}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36,target:34962},{buffer:0,byteOffset:36,byteLength:6,target:34963}],accessors:[{bufferView:0,componentType:5126,count:3,type:"VEC3",min:[-1,0,0],max:[1,1,0]},{bufferView:1,componentType:5123,count:3,type:"SCALAR"}]};
 const bytes=Buffer.from(JSON.stringify(json)),len=Math.ceil(bytes.length/4)*4,bin=Buffer.alloc(44);[0,0,0,1,0,0,0,1,0].forEach((v,i)=>bin.writeFloatLE(v,i*4));bin.writeUInt16LE(0,36);bin.writeUInt16LE(1,38);bin.writeUInt16LE(2,40);
 const total=12+8+len+8+bin.length,glb=Buffer.alloc(total);glb.writeUInt32LE(0x46546c67,0);glb.writeUInt32LE(2,4);glb.writeUInt32LE(total,8);glb.writeUInt32LE(len,12);glb.writeUInt32LE(0x4e4f534a,16);bytes.copy(glb,20);glb.fill(0x20,20+bytes.length,20+len);const p=20+len;glb.writeUInt32LE(bin.length,p);glb.writeUInt32LE(0x004e4942,p+4);bin.copy(glb,p+8);return glb;
}
let browser;
(async()=>{
 browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--use-gl=swiftshader","--use-angle=swiftshader","--ignore-gpu-blocklist","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
 const page=await browser.newPage({viewport:{width:1512,height:1000}}),errors=[];
 page.on("pageerror",e=>errors.push({message:e.message,stack:e.stack||""}));
 await page.addInitScript(()=>{localStorage.setItem("thursday.ai.provider-preference.v1","groq");window.__thursdayRuntimeErrors=[];window.addEventListener("error",e=>{if(e.target===window&&(e instanceof ErrorEvent||e.error||e.message))window.__thursdayRuntimeErrors.push({message:e.message,filename:e.filename,line:e.lineno,stack:e.error?.stack||""});},true);window.addEventListener("unhandledrejection",e=>window.__thursdayRuntimeErrors.push({message:e.reason?.message||String(e.reason)}));});
 const stub=["window.supabase={createClient:()=>({","auth:{getSession:async()=>({data:{session:{access_token:'test',user:{id:'test-user'}}},error:null}),signInAnonymously:async()=>({data:{session:{access_token:'test',user:{id:'test-user'}}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},","functions:{invoke:async(_name,options={})=>({data:options.body?.action==='status'?{ok:true,providers:{openrouter:{configured:true,model:'test-model'}}}:options.body?.action==='chat'?{ok:true,reply:'THURSDAY test response',provider:'openrouter',model:'test-model'}:{ok:true,sessions:[],messages:[]},error:null})},","from:()=>{const result={data:[],error:null};let chain;chain=new Proxy({},{get(_t,p){if(p==='then')return(resolve,reject)=>Promise.resolve(result).then(resolve,reject);if(p==='maybeSingle')return async()=>({data:null,error:null});if(p==='single')return async()=>({data:{},error:null});return()=>chain;}});return chain;}","})};"].join("\n");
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
 await page.waitForFunction(()=>document.querySelector("#thursdaySideChat")?.innerText.includes("THURSDAY test response"),{timeout:20000});
 const visibleReplyCount=await page.locator("#thursdaySideChat p").filter({hasText:"THURSDAY test response"}).count();
 assert.equal(visibleReplyCount,1,"Assistant replies should appear once in the visible side chat");
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent("thursday:voice-error",{detail:{message:"TEST MICROPHONE ACCESS BLOCKED"}})));
 await page.waitForFunction(()=>document.querySelector("#thursdaySideChat")?.innerText.includes("TEST MICROPHONE ACCESS BLOCKED"),{timeout:5000});
 await page.locator("#thursdayCentreOrb").click();
 await page.waitForSelector("#thursdayHandPanel",{state:"hidden",timeout:10000});
 const idle=await page.evaluate(()=>{const orb=document.querySelector("#thursdayCentreOrb"),core=document.querySelector("#thursdayCentreOrb .thursday-orb-core"),style=(el,pseudo)=>getComputedStyle(el,pseudo);return {bodyClass:document.body.className,panelHidden:document.querySelector("#thursdayHandPanel")?.hidden,orb:orb?.getBoundingClientRect().toJSON(),orbCss:{width:style(orb).width,height:style(orb).height},core:core?.getBoundingClientRect().toJSON(),coreLabel:document.querySelector("#thursdayOrbCenterLabel")?.textContent,shell:style(document.querySelector(".app-shell")).display,svg:!!document.querySelector(".jarvis-orbit-svg"),standby:style(document.querySelector("#thursdayStandby")).display,topline:style(document.querySelector(".thursday-standby-topline")).display,state:style(document.querySelector(".thursday-standby-state")).display,hint:style(document.querySelector(".thursday-standby-hint")).display,enableVoice:style(document.querySelector("#thursdayEnableVoice")).display,standbyOverlayContent:style(document.querySelector("#thursdayStandby"),"::after").content,standbyBeforeContent:style(document.querySelector("#thursdayStandby"),"::before").content,bodyBeforeContent:style(document.body,"::before").content,orbitArcs:[...document.querySelectorAll("#thursdayCentreOrb .jarvis-orbit-arc")].map(el=>({rect:el.getBoundingClientRect().toJSON(),transformOrigin:style(el).transformOrigin,transformBox:style(el).transformBox}))};});
 console.log("THURSDAY opening-screen diagnostics "+JSON.stringify(idle));
 await page.screenshot({path:"thursday-opening-reference.png",fullPage:true});
 assert.ok(idle.bodyClass.includes("jarvis-hud-active"),"THURSDAY opening mode must be active: "+JSON.stringify(idle));assert.equal(idle.panelHidden,true,"Assistant panel must be closed on the opening screen: "+JSON.stringify(idle));assert.equal(idle.shell,"none","Legacy app shell should be hidden: "+JSON.stringify(idle));assert.equal(idle.svg,true,"Reference orbital SVG should be present");assert.ok(idle.orb.width>=440&&idle.orb.width<=540,"Orbital assembly should occupy the reference scale (about one-third of the screen width): "+JSON.stringify(idle));assert.ok(idle.core.width>=190&&idle.core.width<=255,"Central thin ring should have the reference scale: "+JSON.stringify(idle));assert.equal(idle.coreLabel,"THURSDAY","The product name must appear inside the central ring");assert.equal(idle.standby,"block","Full-screen THURSDAY opening should be visible");assert.equal(idle.topline,"none","Reference opening has no top title or online badge");assert.equal(idle.state,"none","Reference opening has no caption beneath the circle");assert.equal(idle.hint,"none","Reference opening has no bottom instruction");assert.equal(idle.enableVoice,"none","Voice starts from the central ring, without an extra button");assert.equal(idle.standbyOverlayContent,"none","The full-page overlay must not appear in the reference screen");assert.equal(idle.standbyBeforeContent,"none","The standby grid must not appear in the reference screen");assert.equal(idle.bodyBeforeContent,"none","The page-level grid must not appear in the reference screen");assert.equal(idle.orbitArcs.length,3,"Three broken orbital arc segments should be present");for(const [index,arc] of idle.orbitArcs.entries()){assert.equal(arc.transformBox,"fill-box","Arc "+index+" must rotate around its own circular path");assert.ok(arc.rect.left>=idle.orb.left-8&&arc.rect.right<=idle.orb.right+8&&arc.rect.top>=idle.orb.top-8&&arc.rect.bottom<=idle.orb.bottom+8,"Orbital arc "+index+" must remain centred around THURSDAY: "+JSON.stringify(arc));}
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("creator"));
 await page.waitForSelector('[data-hand-pane="creator"]:not([hidden])',{timeout:15000});
 await page.waitForFunction(()=>window.THURSDAY_HANDS&&document.querySelector("#thursdayCreateStatus"));
 assert.equal(await page.locator("#thursdayComponentDrawer").isHidden(),true);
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
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("disk"));await page.waitForSelector('[data-hand-pane="disk"]:not([hidden])',{timeout:15000});
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("assistant"));await page.waitForSelector('[data-hand-pane="assistant"]:not([hidden])',{timeout:15000});
 const runtime=await page.evaluate(()=>window.__thursdayRuntimeErrors||[]);assert.deepEqual([...errors,...runtime],[],"No uncaught runtime errors: "+JSON.stringify([...errors,...runtime]));
 await page.screenshot({path:"thursday-workspace-smoke.png",fullPage:true});await browser.close();browser=null;
 process.stdout.write("THURSDAY smoke tests passed: minimal orbital opening, no fake desktop shell, full-page Creator, on-demand component drawer, GLB import, Study and Disk navigation.\n");
})().catch(async e=>{console.error(e);if(browser)await browser.close().catch(()=>{});process.exitCode=1;});
