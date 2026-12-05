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
 await page.addInitScript(()=>{window.__thursdayRuntimeErrors=[];window.addEventListener("error",e=>{if(e.target===window&&(e instanceof ErrorEvent||e.error||e.message))window.__thursdayRuntimeErrors.push({message:e.message,filename:e.filename,line:e.lineno,stack:e.error?.stack||""});},true);window.addEventListener("unhandledrejection",e=>window.__thursdayRuntimeErrors.push({message:e.reason?.message||String(e.reason)}));});
 const stub=["window.supabase={createClient:()=>({","auth:{getSession:async()=>({data:{session:{access_token:'test',user:{id:'test-user'}}},error:null}),signInAnonymously:async()=>({data:{session:{access_token:'test',user:{id:'test-user'}}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},","functions:{invoke:async()=>({data:{ok:true,sessions:[],messages:[]},error:null})},","from:()=>{const result={data:[],error:null};let chain;chain=new Proxy({},{get(_t,p){if(p==='then')return(resolve,reject)=>Promise.resolve(result).then(resolve,reject);if(p==='maybeSingle')return async()=>({data:null,error:null});if(p==='single')return async()=>({data:{},error:null});return()=>chain;}});return chain;}","})};"].join("\n");
 await page.route("**/cdn.jsdelivr.net/npm/@supabase/supabase-js@2.105.0",r=>r.fulfill({status:200,contentType:"application/javascript",body:stub}));
 await page.route("https://fonts.googleapis.com/**",r=>r.fulfill({status:200,contentType:"text/css",body:""}));
 await page.route("https://fonts.gstatic.com/**",r=>r.fulfill({status:204,body:""}));
 await page.goto("http://127.0.0.1:4173/",{waitUntil:"domcontentloaded"});
 await page.waitForSelector("#thursdayStandby:not([hidden])",{timeout:20000});
 await page.evaluate(()=>{const gate=document.querySelector("#identityGate");if(gate){gate.hidden=true;gate.style.display="none";}window.THURSDAY_REQUIRE_PRIVATE=async()=>true;window.THURSDAY_SUPABASE_READY=Promise.resolve();});
 await page.waitForSelector("#thursdayCentreOrb",{state:"visible"});
 const idle=await page.evaluate(()=>({bodyClass:document.body.className,orb:document.querySelector("#thursdayCentreOrb")?.getBoundingClientRect().toJSON(),shell:getComputedStyle(document.querySelector(".app-shell")).display,svg:!!document.querySelector(".jarvis-orbit-svg"),standby:getComputedStyle(document.querySelector("#thursdayStandby")).display}));
 assert.ok(idle.bodyClass.includes("jarvis-hud-active"));assert.equal(idle.shell,"none");assert.equal(idle.svg,true);assert.ok(idle.orb.width>150&&idle.orb.width<300);assert.equal(idle.standby,"block");
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("creator"));
 await page.waitForSelector('[data-hand-pane="creator"]:not([hidden])',{timeout:15000});
 await page.waitForFunction(()=>window.THURSDAY_HANDS&&document.querySelector("#thursdayCreateStatus"));
 assert.equal(await page.locator("#thursdayComponentDrawer").isHidden(),true);
 await page.locator("#thursdayOpenComponents").click();assert.equal(await page.locator("#thursdayComponentDrawer").isVisible(),true);
 await page.locator("#thursdayComponentDrawerClose").click();assert.equal(await page.locator("#thursdayComponentDrawer").isHidden(),true);
 await page.locator("#thursdayLocalModelInput").setInputFiles({name:"smoke-test.glb",mimeType:"model/gltf-binary",buffer:makeTriangleGlb()});
 await page.waitForFunction(()=>/IMPORTED SMOKE-TEST/i.test(document.querySelector("#thursdayCreateStatus")?.textContent||"")||/1 COMPONENT/i.test(document.querySelector("#thursdayPartCount")?.textContent||""),{timeout:30000});
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("study"));await page.waitForSelector('[data-hand-pane="study"]:not([hidden])',{timeout:15000});
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("disk"));await page.waitForSelector('[data-hand-pane="disk"]:not([hidden])',{timeout:15000});
 await page.evaluate(()=>window.THURSDAY_HANDS.showTab("assistant"));await page.waitForSelector('[data-hand-pane="assistant"]:not([hidden])',{timeout:15000});
 const runtime=await page.evaluate(()=>window.__thursdayRuntimeErrors||[]);assert.deepEqual([...errors,...runtime],[],"No uncaught runtime errors: "+JSON.stringify([...errors,...runtime]));
 await page.screenshot({path:"thursday-jarvis-opening.png",fullPage:true});await browser.close();browser=null;
 process.stdout.write("THURSDAY smoke tests passed: minimal JARVIS opening, no fake desktop shell, full-page Creator, on-demand component drawer, GLB import, Study and Disk navigation.\n");
})().catch(async e=>{console.error(e);if(browser)await browser.close().catch(()=>{});process.exitCode=1;});
