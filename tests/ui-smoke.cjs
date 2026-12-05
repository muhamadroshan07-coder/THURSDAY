const assert = require("node:assert/strict");
const { chromium } = require("playwright");

function makeTriangleGlb() {
  const json = {
    asset: { version: "2.0", generator: "THURSDAY UI smoke test" },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: "Test triangle" }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength: 44 }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
      { buffer: 0, byteOffset: 36, byteLength: 6, target: 34963 }
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [-1, 0, 0], max: [1, 1, 0] },
      { bufferView: 1, componentType: 5123, count: 3, type: "SCALAR" }
    ]
  };
  const jsonBytes = Buffer.from(JSON.stringify(json));
  const jsonLength = Math.ceil(jsonBytes.length / 4) * 4;
  const bin = Buffer.alloc(44);
  [0,0,0,1,0,0,0,1,0].forEach((v,i) => bin.writeFloatLE(v, i * 4));
  bin.writeUInt16LE(0,36); bin.writeUInt16LE(1,38); bin.writeUInt16LE(2,40);
  const total = 12 + 8 + jsonLength + 8 + bin.length;
  const glb = Buffer.alloc(total);
  glb.writeUInt32LE(0x46546c67,0); glb.writeUInt32LE(2,4); glb.writeUInt32LE(total,8);
  glb.writeUInt32LE(jsonLength,12); glb.writeUInt32LE(0x4e4f534a,16);
  jsonBytes.copy(glb,20); glb.fill(0x20,20+jsonBytes.length,20+jsonLength);
  const binHeader = 20 + jsonLength;
  glb.writeUInt32LE(bin.length,binHeader); glb.writeUInt32LE(0x004e4942,binHeader+4);
  bin.copy(glb,binHeader+8);
  return glb;
}

let browser;
(async () => {
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox","--enable-webgl","--use-gl=swiftshader","--use-angle=swiftshader",
      "--ignore-gpu-blocklist","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]
  });
  const page = await browser.newPage({ viewport: { width: 1512, height: 1000 } });
  await page.addInitScript(() => {
    window.__thursdayRuntimeErrors = [];
    window.addEventListener("error", event => {
      // Resource load failures (for example, deliberately blocked remote fonts) are not JavaScript exceptions.
      if (event.target !== window || (!(event instanceof ErrorEvent) && !event.error && !event.message)) return;
      window.__thursdayRuntimeErrors.push({ message:event.message, filename:event.filename, line:event.lineno, column:event.colno, stack:event.error?.stack || "" });
    }, true);
    window.addEventListener("unhandledrejection", event => {
      const reason=event.reason;
      window.__thursdayRuntimeErrors.push({ message:reason?.message || String(reason), stack:reason?.stack || "" });
    });
  });
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(15000);
  const errors = [], consoleErrors = [];
  page.on("pageerror", error => errors.push({ message: error.message, stack: error.stack || "" }));
  page.on("console", message => { if (message.type() === "error") consoleErrors.push({ text: message.text(), location: message.location() }); });

  const supabaseStub = [
    "window.supabase = { createClient: () => ({",
    "auth: { getSession: async () => ({data:{session:{access_token:'test',user:{id:'test-user'}}},error:null}),",
    "signInAnonymously: async () => ({data:{session:{access_token:'test',user:{id:'test-user'}}},error:null}),",
    "onAuthStateChange: () => ({data:{subscription:{unsubscribe(){}}}}) },",
    "functions: { invoke: async () => ({data:{ok:true,sessions:[],messages:[]},error:null}) },",
    "from: () => { const result={data:[],error:null}; let chain;",
    "chain=new Proxy({}, {get(_t,p){if(p==='then')return (resolve,reject)=>Promise.resolve(result).then(resolve,reject);",
    "if(p==='maybeSingle')return async()=>({data:null,error:null});",
    "if(p==='single')return async()=>({data:{},error:null});return ()=>chain;}});return chain;}",
    "})};"
  ].join("\n");

  await page.route("**/cdn.jsdelivr.net/npm/@supabase/supabase-js@2.105.0", route =>
    route.fulfill({status:200,contentType:"application/javascript",body:supabaseStub})
  );
  await page.route("https://fonts.googleapis.com/**", route => route.fulfill({status:200,contentType:"text/css",body:"/* Fonts are disabled in the isolated UI test. */"}));
  await page.route("https://fonts.gstatic.com/**", route => route.fulfill({status:204,body:""}));

  await page.goto("http://127.0.0.1:4173/", {waitUntil:"domcontentloaded"});
  await page.waitForSelector("#thursdayApp:not([hidden])", {timeout:20000});
  // Isolate the visual test from real Supabase auth: the production code and credentials are not changed.
  await page.evaluate(() => {
    const gate = document.querySelector("#identityGate");
    if (gate) { gate.hidden = true; gate.style.display = "none"; }
    window.THURSDAY_REQUIRE_PRIVATE = async () => true;
    window.THURSDAY_SUPABASE_READY = Promise.resolve();
  });
  await page.waitForSelector(".desktop-window-bar", {state:"visible"});
  await page.waitForSelector("#desktopDock", {state:"visible"});
  await page.waitForSelector(".desktop-browser-chrome", {state:"visible"});
  const initialUiState=await page.evaluate(()=>{
    const chat=document.querySelector("#conversationView"),hero=document.querySelector("#heroView");
    const styles=chat?getComputedStyle(chat):null;
    return {
      chatExists:!!chat,chatHidden:chat?.hidden,chatDisplay:styles?.display,chatVisibility:styles?.visibility,
      chatOpacity:styles?.opacity,chatTransform:styles?.transform,chatRect:chat?chat.getBoundingClientRect().toJSON():null,
      bodyClass:document.body.className,primaryView:document.body.dataset.primaryView,
      heroHidden:hero?.hidden,heroDisplay:hero?getComputedStyle(hero).display:null,
      desktopStylesheet:[...document.styleSheets].map(x=>x.href).filter(x=>x?.includes("desktop-shell")),
      inlineStyle:chat?.getAttribute("style")||"",
      stylesheets:[...document.styleSheets].map(sheet=>{try{return {href:sheet.href,disabled:sheet.disabled,ruleCount:sheet.cssRules.length};}catch(error){return {href:sheet.href,error:String(error)};}}),
      displayRules:(()=>{
        const matches=[];
        const visit=(sheet,rules)=>{
          for(const rule of rules){
            if(rule.cssRules){visit(sheet,rule.cssRules);continue;}
            if(!rule.selectorText||!rule.style?.getPropertyValue("display"))continue;
            let applies=false;try{applies=chat.matches(rule.selectorText);}catch(_){}
            if(applies)matches.push({sheet,selector:rule.selectorText,display:rule.style.getPropertyValue("display"),important:rule.style.getPropertyPriority("display")});
          }
        };
        for(const sheet of document.styleSheets){try{visit(sheet.href||"inline",sheet.cssRules);}catch(error){matches.push({sheet:sheet.href||"unknown",error:String(error)});}}
        return matches;
      })()
    };
  });
  console.log("THURSDAY INITIAL UI STATE "+JSON.stringify(initialUiState));
  await page.screenshot({path:"thursday-desktop-initial-state.png",fullPage:true});
  assert.equal(initialUiState.chatExists,true,"Conversation markup should exist");
  assert.equal(initialUiState.chatHidden,false,"Conversation should not carry the hidden attribute");
  assert.equal(initialUiState.chatDisplay,"flex","Desktop shell CSS should display the central conversation");
  assert.equal(initialUiState.chatVisibility,"visible","Central conversation should be visible");
  assert.equal(await page.locator("#heroView").isVisible(),false,"The globe overview should not cover the default chat workspace");
  assert.equal(await page.locator('[data-view="conversation"]').isVisible(), true, "Conversation must remain accessible from the left sidebar");

  const initialLayout=await page.evaluate(()=>{
    const rect=id=>document.querySelector(id)?.getBoundingClientRect().toJSON()||null;
    const mainEl=document.querySelector(".main-view"),chatEl=document.querySelector("#conversationView"),composerEl=document.querySelector("#conversationView .composer-shell");
    const orb=document.querySelector("#coreWrap"),hero=document.querySelector("#heroView"),app=document.querySelector("#thursdayApp"),rail=document.querySelector("#thursdayApp>.rail");
    const main=mainEl?.getBoundingClientRect().toJSON()||null,chat=chatEl?.getBoundingClientRect().toJSON()||null,composer=composerEl?.getBoundingClientRect().toJSON()||null;
    const orbStyle=orb?getComputedStyle(orb):null,heroStyle=hero?getComputedStyle(hero):null,appStyle=app?getComputedStyle(app):null;
    const parentChain=[];for(let node=orb;node&&parentChain.length<6;node=node.parentElement)parentChain.push({tag:node.tagName,id:node.id,className:node.className,hidden:node.hidden,display:getComputedStyle(node).display,position:getComputedStyle(node).position});
    return {
      app:rect("#thursdayApp"),main,rail:rect("#thursdayApp>.rail"),chat,composer,
      orbHidden:!orb||Boolean(hero?.hidden&&orb.getBoundingClientRect().width===0&&orb.getBoundingClientRect().height===0),
      orbInsideOverview:Boolean(orb&&hero&&orb.parentElement===hero),orbRect:orb?.getBoundingClientRect().toJSON()||null,
      orbPosition:orbStyle?.position,orbLeft:orbStyle?.left,orbTop:orbStyle?.top,heroHidden:hero?.hidden,heroDisplay:heroStyle?.display,
      appRows:appStyle?.gridTemplateRows,appColumns:appStyle?.gridTemplateColumns,parentChain,
      composerVisible:!!composer&&composer.height>0,
      brandLogo:rect("#conversationView .conversation-brand>img"),
      dockActive:document.querySelector('#desktopDock [data-desktop-view="conversation"]')?.getAttribute("aria-pressed")
    };
  });
  console.log("THURSDAY REFINED LAYOUT "+JSON.stringify(initialLayout));
  assert.equal(initialLayout.orbInsideOverview,true,"The holographic globe must remain inside the Overview section");
  assert.equal(initialLayout.orbHidden,true,"The Overview hologram must not leak into Conversation");
  assert.equal(initialLayout.composerVisible,true,"The chat composer must be visible at startup");
  assert.ok(initialLayout.brandLogo&&initialLayout.brandLogo.width<=32&&initialLayout.brandLogo.height<=32,"Conversation logo must remain a compact header icon");
  assert.ok(initialLayout.chat.width>initialLayout.main.width*0.88,"Conversation should use nearly the full central workspace width");
  assert.ok(initialLayout.chat.height>initialLayout.main.height*0.65,"Conversation should fill the available central workspace height");
  assert.equal(initialLayout.dockActive,"true","Assistant should be the selected dock destination");

  const shell = await page.locator("#thursdayApp").evaluate(el => ({
    columns:getComputedStyle(el).gridTemplateColumns.split(" ").length,
    backdrop:getComputedStyle(document.body).backgroundImage
  }));
  assert.equal(shell.columns,2,"reference desktop should show a left sidebar and central workspace, without a right dashboard rail");
  assert.match(shell.backdrop,/gradient/i,"desktop backdrop should load");

  await page.locator("#desktopWindowMinimize").click();
  await page.waitForFunction(() => document.body.classList.contains("desktop-window-minimized"));
  await page.locator("#desktopDockRestore").click();
  await page.waitForFunction(() => !document.body.classList.contains("desktop-window-minimized"));
  await page.locator("#desktopWindowMaximize").click();
  await page.waitForFunction(() => document.body.classList.contains("desktop-window-expanded"));
  await page.locator("#desktopWindowHome").click();
  await page.waitForFunction(() => !document.body.classList.contains("desktop-window-expanded"));
  await page.locator('[data-desktop-view="home"]').click();
  await page.waitForFunction(() => !document.querySelector("#heroView").hidden);
  const orbGeometry=await page.evaluate(()=>{
    const rect=id=>document.querySelector(id)?.getBoundingClientRect().toJSON();
    return {orb:rect("#coreWrap"),main:rect(".main-view"),rail:rect("#thursdayApp>.rail")};
  });
  assert.ok(orbGeometry.orb.left>=orbGeometry.rail.right+8,"Overview globe must stay to the right of the sidebar");
  assert.ok(orbGeometry.orb.right<=orbGeometry.main.right-8,"Overview globe must remain inside the central workspace");
  assert.ok(orbGeometry.orb.top>=orbGeometry.main.top+8&&orbGeometry.orb.bottom<=orbGeometry.main.bottom-8,"Overview globe must remain vertically contained in its workspace");

  await page.locator('[data-desktop-view="conversation"]').click();
  await page.waitForFunction(() => !document.querySelector("#conversationView").hidden);
  assert.equal(await page.locator("#heroView").isVisible(),false,"Assistant should hide the Overview globe");

  await page.evaluate(() => { window.THURSDAY_REQUIRE_PRIVATE = async () => true; });
  await page.locator('[data-desktop-view="calendar"]').click();
  await page.waitForFunction(() => !document.querySelector("#calendarView").hidden);
  await page.locator("#calendarExitFullscreen").click();
  await page.waitForFunction(() => document.querySelector("#calendarView").hidden);
  assert.equal(await page.locator("#conversationView").isVisible(),true,"Conversation should return after Calendar closes");
  assert.equal(await page.locator("#heroView").isVisible(),false,"Overview should remain hidden when Calendar was opened from Conversation");
  assert.equal(await page.locator('#desktopDock [data-desktop-view="conversation"]').getAttribute("aria-pressed"),"true","Calendar exit should restore the Assistant dock selection");

  await page.locator('[data-desktop-view="study"]').click();
  await page.waitForSelector('#thursdayHandPanel:not([hidden])',{timeout:15000});
  await page.waitForSelector('[data-hand-pane="study"]:not([hidden])',{timeout:15000});
  assert.equal(await page.locator('#desktopDock [data-desktop-view="study"]').getAttribute("aria-pressed"),"true","Study dock should select Study");
  await page.locator('[data-desktop-view="disk"]').click();
  await page.waitForSelector('[data-hand-pane="disk"]:not([hidden])',{timeout:15000});
  assert.equal(await page.locator('#desktopDock [data-desktop-view="disk"]').getAttribute("aria-pressed"),"true","Disk dock should select Disk");

  await page.locator('[data-desktop-view="creator"]').click();
  await page.waitForSelector('[data-hand-pane="creator"]:not([hidden])',{timeout:15000});
  assert.equal(await page.locator('#desktopDock [data-desktop-view="creator"]').getAttribute("aria-pressed"),"true","Creator dock should select Creator");
  await page.waitForSelector("#thursdayAssetSearchButton",{state:"visible"});
  await page.waitForSelector("#thursdayLocalModelInput");
  await page.waitForFunction(() => window.THURSDAY_HANDS && document.querySelector("#thursdayCreateStatus"));

  await page.locator("#thursdayLocalModelInput").setInputFiles({
    name:"smoke-test.glb",mimeType:"model/gltf-binary",buffer:makeTriangleGlb()
  });
  await page.waitForFunction(() =>
    /IMPORTED SMOKE-TEST/i.test(document.querySelector("#thursdayCreateStatus")?.textContent || "") ||
    /1 COMPONENT/i.test(document.querySelector("#thursdayPartCount")?.textContent || ""),
    {timeout:30000}
  );

  const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lQAAAABJRU5ErkJggg==","base64");
  await page.locator('[data-desktop-view="conversation"]').click();
  await page.waitForFunction(() => !document.querySelector("#conversationView").hidden);
  assert.equal(await page.locator('#desktopDock [data-desktop-view="conversation"]').getAttribute("aria-pressed"),"true","Assistant dock should return to the main chat");
  await page.locator("#chatImageInput").setInputFiles({name:"smoke.png",mimeType:"image/png",buffer:png});
  await page.waitForFunction(() => /READY TO ANALYSE/i.test(document.querySelector("#chatImageStatus")?.textContent || ""),{timeout:10000});

  await page.screenshot({path:"thursday-desktop-smoke.png",fullPage:true});
  const runtimeErrors=await page.evaluate(()=>window.__thursdayRuntimeErrors||[]);
  assert.deepEqual([...errors,...runtimeErrors],[],`uncaught browser errors: ${JSON.stringify(errors)}; runtime locations: ${JSON.stringify(runtimeErrors)}; console errors: ${JSON.stringify(consoleErrors)}`);
  await browser.close(); browser = null;
  process.stdout.write("THURSDAY UI smoke tests passed: desktop shell, window controls, Calendar exit, Creator, real GLB import, image attachment.\n");
})().catch(async error => { console.error(error); if (browser) await browser.close().catch(() => {}); process.exitCode=1; });
