(() => {
  "use strict";
  const THURSDAY_ORIGIN = "https://muhamadroshan07-coder.github.io";
  const THURSDAY_PATH = "/THURSDAY/";

  function parsePublicHttpUrl(value) {
    if (typeof value !== "string" || value.length > 2048) throw new Error("Invalid website address.");
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error("Only public HTTP or HTTPS websites can be opened.");
    const host = url.hostname.toLowerCase();
    if (!host || host === "localhost" || host.endsWith(".localhost") || host === "0.0.0.0" || host === "[::1]" || host === "::1" || host.startsWith("[fc") || host.startsWith("[fd") || host.startsWith("[fe80")) throw new Error("Local and private network addresses are not allowed.");
    const parts = host.split(".");
    if (parts.length === 4 && parts.every(part => /^\d{1,3}$/.test(part))) {
      const octets = parts.map(Number);
      if (octets.some(part => part < 0 || part > 255)) throw new Error("Invalid IP address.");
      const [a,b] = octets;
      if (a===0 || a===10 || a===127 || (a===169&&b===254) || (a===172&&b>=16&&b<=31) || (a===192&&b===168)) throw new Error("Private network addresses are not allowed.");
    }
    return url;
  }



  // Collect only user-visible content from the active tab. Gmail inbox rows receive
  // structured extraction so the assistant can distinguish senders, subjects,
  // snippets, dates, and unread status without opening or changing any message.
  function collectVisibleTabReport() {
    const visible = el => {
      if (!el || !el.getBoundingClientRect) return false;
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    };
    const clean = (value, max = 1200) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
    const host = location.hostname.toLowerCase();
    const isGmail = host === "mail.google.com";
    const main = document.querySelector('[role="main"], main') || document.body;
    let text = "";
    let contentScope = "visible main page content";
    let gmailInbox = null;
    let isGmailConversation = false;

    if (isGmail) {
      const bodies = Array.from(document.querySelectorAll('[role="main"] .a3s, .a3s')).filter(visible);
      if (bodies.length) {
        isGmailConversation = true;
        text = bodies.map(el => String(el.innerText || el.textContent || "").trim()).filter(Boolean)
          .join("\n\n--- NEXT VISIBLE EMAIL IN THREAD ---\n\n");
        contentScope = "visible bodies of the currently open Gmail conversation";
      } else {
        let rows = Array.from(document.querySelectorAll('[role="main"] tr.zA, tr.zA')).filter(visible);
        if (!rows.length) {
          rows = Array.from(document.querySelectorAll('[role="main"] [data-thread-id], [data-thread-id]'))
            .filter(visible)
            .filter(el => !Array.from(el.children || []).some(child => child.matches?.('[data-thread-id]')));
        }
        const messages = rows.map((row, index) => {
          const rowText = clean(row.innerText || row.textContent || "", 1800);
          const aria = clean(row.getAttribute("aria-label") || "", 1200);
          const senderEl = row.querySelector('.yW span[email], .yW span, .yX span[email], .yX span, [email]');
          const subjectEl = row.querySelector('.bog, .bqe, .y6 .bog, .y6 .bqe');
          const snippetEl = row.querySelector('.y2, [data-snippet]');
          const dateEl = row.querySelector('.xW span[title], .xW span[aria-label], .xW [title], .xW');
          const sender = clean(senderEl?.innerText || senderEl?.textContent || "", 180);
          const subject = clean(subjectEl?.innerText || subjectEl?.textContent || "", 420);
          const snippet = clean(snippetEl?.innerText || snippetEl?.textContent || "", 800);
          const date = clean(dateEl?.getAttribute("title") || dateEl?.getAttribute("aria-label") || dateEl?.innerText || dateEl?.textContent || "", 120);
          const unread = row.classList.contains("zE") || /\bunread\b/i.test(aria)
            || Boolean(subjectEl && Number.parseInt(getComputedStyle(subjectEl).fontWeight, 10) >= 600);
          const labels = Array.from(row.querySelectorAll('[title]'))
            .filter(visible).map(el => clean(el.getAttribute("title"), 80))
            .filter(value => value && !value.includes("@")).slice(0, 4);
          return {
            number: index + 1,
            sender: sender || "Sender not identified in the visible row",
            subject: subject || (aria ? aria.slice(0, 240) : "Subject not identified in the visible row"),
            date: date || "Date not visible",
            snippet: snippet || "No message preview visible",
            unread,
            labels,
            visibleRowText: rowText.slice(0, 1200)
          };
        }).filter(item => item.visibleRowText || item.subject !== "Subject not identified in the visible row");

        const mainText = String(main?.innerText || main?.textContent || "").replace(/\s{2,}/g, " ").trim();
        const pageRangeMatch = mainText.match(/\b\d[\d,]*\s*[–-]\s*\d[\d,]*\s+of\s+[\d,]+\b/i)
          || String(document.body?.innerText || "").match(/\b\d[\d,]*\s*[–-]\s*\d[\d,]*\s+of\s+[\d,]+\b/i);
        const activeNav = Array.from(document.querySelectorAll('[role="navigation"] [aria-current="page"], nav [aria-current="page"], [role="navigation"] [aria-selected="true"]'))
          .filter(visible).map(el => clean(el.innerText || el.getAttribute("aria-label") || "", 100)).find(Boolean) || "";
        const unreadCount = messages.filter(item => item.unread).length;
        const isInboxList = messages.length > 0
          || (!isGmailConversation && (/no conversations in inbox|you're all done|no messages in inbox/i.test(mainText)
            || /#inbox$/i.test(location.hash)));
        gmailInbox = {
          isInboxList,
          folder: activeNav || (/inbox/i.test(location.hash) ? "Inbox" : "Gmail message list"),
          visibleMessageCount: messages.length,
          unreadCount,
          readCount: Math.max(0, messages.length - unreadCount),
          pageRange: pageRangeMatch ? clean(pageRangeMatch[0], 80) : "",
          messages
        };
        if (isInboxList) {
          text = [
            "GMAIL INBOX / MESSAGE LIST — VISIBLE ROWS ONLY",
            "Folder: " + gmailInbox.folder,
            "Visible messages parsed: " + gmailInbox.visibleMessageCount,
            "Unread in visible list: " + gmailInbox.unreadCount,
            "Read in visible list: " + gmailInbox.readCount,
            gmailInbox.pageRange ? "Gmail page indicator: " + gmailInbox.pageRange : "",
            ...messages.map(item =>
              item.number + ". [" + (item.unread ? "UNREAD" : "READ") + "] " +
              "Sender: " + item.sender + " | Subject: " + item.subject +
              " | Date: " + item.date + " | Preview: " + item.snippet +
              (item.labels.length ? " | Labels: " + item.labels.join(", ") : "")
            ),
            "SCOPE: This report contains only message rows currently rendered and visible in Gmail. It does not include unopened message bodies or other inbox pages."
          ].filter(Boolean).join("\n");
          contentScope = "visible Gmail inbox or message-list rows, parsed into sender, subject, date, snippet, and unread status";
        } else {
          text = String(main?.innerText || main?.textContent || "").trim();
          contentScope = "visible Gmail page area; no inbox message rows were detected";
        }
      }
    } else {
      text = String(main?.innerText || main?.textContent || "").trim();
    }

    if (!text) text = String(document.body?.innerText || document.body?.textContent || "").trim();
    const textLength = text.length;
    const maxChars = 400000;
    return {
      title: String(document.title || "").slice(0, 240),
      url: String(location.href || "").slice(0, 1200),
      text: text.slice(0, maxChars),
      textLength,
      truncated: textLength > maxChars,
      contentScope,
      isGmail,
      isGmailConversation,
      gmailInbox,
      collectedAt: new Date().toISOString(),
      mode: "visible rendered page text only; no hidden content, passwords, form values, or page controls are collected"
    };
  }

  function collectWebsiteInspection() {
    const clean=(value,max=180)=>String(value||"").replace(/\s+/g," ").trim().slice(0,max);
    const visible=el=>{if(!el||!el.getBoundingClientRect)return false;const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden";};
    const rect=el=>{const r=el.getBoundingClientRect();return{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)};};
    const style=el=>{const s=getComputedStyle(el);return{background:s.backgroundColor,color:s.color,fontSize:s.fontSize,fontFamily:s.fontFamily.slice(0,100),borderRadius:s.borderRadius,display:s.display,gridColumns:s.gridTemplateColumns.slice(0,160),gap:s.gap};};
    const label=el=>clean(el.getAttribute("aria-label")||el.innerText||el.textContent||el.getAttribute("title")||"",140);
    const main=document.querySelector("main,[role=main]")||document.body;
    const headings=Array.from(document.querySelectorAll("h1,h2,h3,h4,[role=heading]")).filter(visible).slice(0,24).map(el=>clean(el.innerText||el.textContent,180)).filter(Boolean);
    const buttons=Array.from(document.querySelectorAll("button,[role=button],input[type=button],input[type=submit]")).filter(visible).slice(0,32).map(el=>({label:label(el),tag:el.tagName.toLowerCase(),type:el.getAttribute("type")||"",disabled:Boolean(el.disabled||el.getAttribute("aria-disabled")==="true"),...rect(el),...style(el)}));
    const links=Array.from(document.querySelectorAll("a[href]")).filter(visible).slice(0,24).map(el=>({text:label(el),href:el.href,tag:"a",...rect(el)}));
    const fields=Array.from(document.querySelectorAll("input,textarea,select")).filter(visible).slice(0,18).map(el=>({tag:el.tagName.toLowerCase(),type:el.getAttribute("type")||"",label:clean(el.labels?Array.from(el.labels).map(x=>x.innerText).join(" "):"",140),placeholder:clean(el.getAttribute("placeholder"),140),name:clean(el.getAttribute("name"),80),required:Boolean(el.required),disabled:Boolean(el.disabled),...rect(el)}));
    const regions=Array.from(document.querySelectorAll("header,nav,main,aside,footer,section,article,[role=main],[role=navigation]")).filter(visible).slice(0,18).map(el=>({tag:el.tagName.toLowerCase(),role:el.getAttribute("role")||"",id:clean(el.id,80),className:clean(typeof el.className==="string"?el.className:"",120),...rect(el),...style(el)}));
    const bodyStyle=style(document.body);
    return{finalUrl:location.href.slice(0,1000),title:clean(document.title,240),description:clean(document.querySelector('meta[name="description"]')?.content||"",500),language:clean(document.documentElement.lang||"",40),viewport:{width:innerWidth,height:innerHeight},headings,buttons,links,fields,regions,pageStyle:{bodyBackground:bodyStyle.background,bodyColor:bodyStyle.color,bodyFont:bodyStyle.fontFamily,main:main?{tag:main.tagName.toLowerCase(),...rect(main),...style(main)}:null},collectedAt:new Date().toISOString(),interactionTesting:"NOT PERFORMED"};
  }
  function waitForInspectionTab(tabId,timeoutMs=30000){
    return new Promise((resolve,reject)=>{
      let finished=false,settle=null;
      const end=(error,tab)=>{if(finished)return;finished=true;clearTimeout(timer);if(settle)clearTimeout(settle);chrome.tabs.onUpdated.removeListener(onUpdate);if(error)reject(error);else resolve(tab);};
      const onUpdate=(id,info,tab)=>{if(id===tabId&&info.status==="complete"){if(settle)clearTimeout(settle);settle=setTimeout(()=>end(null,tab),900);}};
      const timer=setTimeout(()=>end(new Error("Website did not finish loading within 30 seconds.")),timeoutMs);
      chrome.tabs.onUpdated.addListener(onUpdate);chrome.tabs.get(tabId,tab=>{if(!chrome.runtime.lastError&&tab?.status==="complete")settle=setTimeout(()=>end(null,tab),900);});
    });
  }

  function isThursdaySender(sender) {
    try {
      const url=new URL(sender.url||sender.tab?.url||"");
      return url.origin===THURSDAY_ORIGIN&&url.pathname.startsWith(THURSDAY_PATH);
    } catch (_) { return false; }
  }

  // Content-script side: this code runs on THURSDAY, Spotify and YouTube.
  if (typeof document !== "undefined" && typeof window !== "undefined") {
    const isThursday=location.origin===THURSDAY_ORIGIN&&location.pathname.startsWith(THURSDAY_PATH);
    if(isThursday){
      const markReady=()=>{if(document.documentElement)document.documentElement.dataset.thursdayExtension="ready";};
      markReady();window.addEventListener("DOMContentLoaded",markReady,{once:true});
      chrome.runtime.onMessage.addListener((message,_sender,sendResponse)=>{
        if(message?.type==="THURSDAY_OPEN_PANEL"){
          window.dispatchEvent(new CustomEvent("thursday:external-launch",{detail:{sourceTabId:Number.isInteger(message.sourceTabId)?message.sourceTabId:null}}));
          sendResponse({ok:true});return;
        }
        if(message?.type==="PAGE_CAPTURED"){window.postMessage({source:"THURSDAY_EXTENSION",type:"PAGE_CAPTURED",report:message.report,question:message.question},THURSDAY_ORIGIN);sendResponse({ok:true});return;}
      });
      window.addEventListener("message",event=>{
        if(event.source!==window||event.origin!==THURSDAY_ORIGIN)return;
        const message=event.data;
        if(!message||message.source!=="THURSDAY_PAGE")return;
        if(message.type==="VOICE_STATUS"){
          const status=["READY","LISTENING","THINKING","SPEAKING","CONNECTING"].includes(String(message.status||"").toUpperCase())?String(message.status).toUpperCase():"READY";
          chrome.runtime.sendMessage({type:"THURSDAY_VOICE_STATUS",status});
        } else if(message.type==="OPEN_URL"){
          const requestId=String(message.requestId||"").slice(0,100);
          chrome.runtime.sendMessage({type:"THURSDAY_OPEN_URL",url:message.url,activate:Boolean(message.activate),requestId},response=>{
            const runtimeError=chrome.runtime.lastError?.message||null;
            window.postMessage({source:"THURSDAY_EXTENSION",type:"OPEN_RESULT",requestId,ok:Boolean(response?.ok)&&!runtimeError,background:Boolean(response?.background),error:runtimeError||response?.error||null},THURSDAY_ORIGIN);
          });
        } else if(message.type==="INSPECT_URL"){
          const requestId=String(message.requestId||"").slice(0,100);
          chrome.runtime.sendMessage({type:"THURSDAY_INSPECT_URL",url:message.url,requestId},response=>{
            const err=chrome.runtime.lastError?.message||null;
            window.postMessage({source:"THURSDAY_EXTENSION",type:"INSPECT_RESULT",requestId,ok:Boolean(response?.ok)&&!err,report:response?.report||null,error:err||response?.error||null},THURSDAY_ORIGIN);
          });
        } else if(message.type==="LIST_TABS"||message.type==="READ_TAB"||message.type==="READ_ALL_TABS"){
          const requestId=String(message.requestId||"").slice(0,100);
          chrome.runtime.sendMessage({type:"THURSDAY_"+message.type,tabId:message.tabId,requestId},response=>{
            const err=chrome.runtime.lastError?.message||null;
            const resultType=message.type==="LIST_TABS"?"TABS_RESULT":message.type==="READ_ALL_TABS"?"READ_ALL_TABS_RESULT":"READ_TAB_RESULT";
            window.postMessage({source:"THURSDAY_EXTENSION",type:resultType,requestId,ok:Boolean(response?.ok)&&!err,tabs:response?.tabs||[],reports:response?.reports||[],report:response?.report||null,omittedTabs:response?.omittedTabs||0,error:err||response?.error||null},THURSDAY_ORIGIN);
          });
        } else if(message.type==="OPEN_YOUTUBE_VIDEO"){
          const requestId=String(message.requestId||"").slice(0,100);
          chrome.runtime.sendMessage({type:"THURSDAY_OPEN_YOUTUBE_VIDEO",query:message.query,requestId},response=>{
            const err=chrome.runtime.lastError?.message||null;
            window.postMessage({source:"THURSDAY_EXTENSION",type:"YOUTUBE_VIDEO_RESULT",requestId,ok:Boolean(response?.ok)&&!err,found:Boolean(response?.found),title:response?.title||"",url:response?.url||"",searchUrl:response?.searchUrl||"",error:err||response?.error||null},THURSDAY_ORIGIN);
          });
        } else if(message.type==="MEDIA_CONTROL"){
          const requestId=String(message.requestId||"").slice(0,100);
          chrome.runtime.sendMessage({type:"THURSDAY_MEDIA_CONTROL",target:message.target,action:message.action,requestId},response=>{
            const runtimeError=chrome.runtime.lastError?.message||null;
            window.postMessage({source:"THURSDAY_EXTENSION",type:"MEDIA_RESULT",requestId,ok:Boolean(response?.ok)&&!runtimeError,error:runtimeError||response?.error||null},THURSDAY_ORIGIN);
          });
        }
      });
    } else {
      
      const mountThursdayEdgeControl=()=>{
        if(!document.documentElement||document.getElementById("thursday-edge-host"))return;
        const host=document.createElement("div");host.id="thursday-edge-host";
        host.style.cssText="all:initial!important;position:fixed!important;right:14px!important;top:auto!important;bottom:14px!important;z-index:2147483647!important;width:218px!important;height:248px!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;pointer-events:none!important;contain:layout style!important;";
        const shadow=host.attachShadow({mode:"closed"});
        const style=document.createElement("style");style.textContent="\n:host{all:initial}\n.orb-shell{position:relative;box-sizing:border-box;width:218px;height:248px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:8px 8px 12px;overflow:hidden;border:1px solid rgba(121,156,166,.22);border-right-color:rgba(121,156,166,.34);border-bottom-color:rgba(121,156,166,.34);border-radius:0 0 25px 0;background:radial-gradient(ellipse at 50% 43%,rgba(17,31,42,.96),rgba(4,13,22,.985) 72%);box-shadow:0 14px 38px rgba(0,0,0,.36),inset 0 0 34px rgba(22,49,58,.2);color:#dce5e4;cursor:pointer;outline:none;transition:border-color .2s,box-shadow .2s}\n.orb-shell:hover,.orb-shell:focus-visible{border-color:rgba(221,190,93,.62);box-shadow:0 14px 38px rgba(0,0,0,.4),0 0 22px rgba(213,184,83,.12),inset 0 0 34px rgba(22,49,58,.25)}\n.globe-stage{width:192px;height:192px;display:grid;place-items:center;position:relative;flex:0 0 auto}\n.globe-svg{width:192px;height:192px;overflow:visible;filter:drop-shadow(0 0 8px rgba(191,171,65,.14))}\n.orbit{fill:none;stroke:#b79d45;stroke-width:.8;opacity:.29;transform-origin:100px 100px;animation:thursday-orbit 22s linear infinite}\n.orbit.two{animation-duration:31s;animation-direction:reverse;opacity:.19}\n.gridline{fill:none;stroke:#c4b05a;stroke-width:.75;opacity:.52}\n.gridline.soft{opacity:.32}\n.node{fill:#ded05f;opacity:.76;filter:drop-shadow(0 0 2px #d9c95a)}\n.node.dim{opacity:.36}\n.core-glow{fill:#9b8d3d;opacity:.08}\n.status-pill{height:20px;min-width:86px;padding:0 11px;display:flex;align-items:center;justify-content:center;gap:7px;border:1px solid rgba(105,164,160,.34);border-radius:999px;background:rgba(4,20,27,.78);color:#d9e6e0;font:600 8px/1 system-ui,sans-serif;letter-spacing:1.25px;box-shadow:0 0 12px rgba(94,190,178,.08);white-space:nowrap}\n.status-dot{width:5px;height:5px;border-radius:50%;background:#64d9c8;box-shadow:0 0 7px rgba(100,217,200,.65)}\n.orb-shell[data-state=\"LISTENING\"] .status-dot{animation:thursday-pulse 1.15s ease-in-out infinite}\n.orb-shell[data-state=\"THINKING\"] .status-dot{background:#d7b95d;box-shadow:0 0 7px rgba(215,185,93,.7)}\n.orb-shell[data-state=\"SPEAKING\"] .status-dot{background:#8bb9e8;box-shadow:0 0 7px rgba(139,185,232,.7)}\n.status-text{max-width:145px;overflow:hidden;text-overflow:ellipsis}\n@keyframes thursday-orbit{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}\n@keyframes thursday-pulse{0%,100%{opacity:.55;transform:scale(.82)}50%{opacity:1;transform:scale(1.2)}}\n@media(max-width:600px){.orb-shell{width:174px;height:202px;padding:5px 5px 9px;border-radius:0 0 20px 0}.globe-stage,.globe-svg{width:158px;height:158px}.status-pill{height:18px;font-size:7px}}\n";
        const launcher=document.createElement("button");launcher.className="orb-shell";launcher.type="button";launcher.setAttribute("aria-label","THURSDAY voice assistant. Click to start a voice conversation.");launcher.title="THURSDAY · Click to start speaking";
        launcher.dataset.state="READY";launcher.innerHTML="\n<div class=\"globe-stage\" aria-hidden=\"true\">\n<svg class=\"globe-svg\" viewBox=\"0 0 200 200\" role=\"img\" aria-label=\"THURSDAY globe\">\n<defs>\n <radialGradient id=\"th-globe-fill\" cx=\"48%\" cy=\"42%\" r=\"66%\"><stop offset=\"0\" stop-color=\"#172a31\"/><stop offset=\".68\" stop-color=\"#081722\"/><stop offset=\"1\" stop-color=\"#030b13\"/></radialGradient>\n <clipPath id=\"th-globe-clip\"><circle cx=\"100\" cy=\"100\" r=\"69\"/></clipPath>\n <radialGradient id=\"th-core-light\"><stop offset=\"0\" stop-color=\"#d7c35a\" stop-opacity=\".28\"/><stop offset=\"1\" stop-color=\"#d7c35a\" stop-opacity=\"0\"/></radialGradient>\n</defs>\n<ellipse class=\"orbit\" cx=\"100\" cy=\"100\" rx=\"91\" ry=\"29\" transform=\"rotate(-12 100 100)\"/>\n<ellipse class=\"orbit two\" cx=\"100\" cy=\"100\" rx=\"92\" ry=\"40\" transform=\"rotate(19 100 100)\"/>\n<path class=\"orbit\" d=\"M18 57 Q100 4 181 57 M12 142 Q100 194 188 142\" opacity=\".2\"/>\n<circle cx=\"100\" cy=\"100\" r=\"70\" fill=\"url(#th-globe-fill)\" stroke=\"#bda64c\" stroke-width=\"1.1\" opacity=\".98\"/>\n<circle class=\"core-glow\" cx=\"100\" cy=\"100\" r=\"69\" fill=\"url(#th-core-light)\"/>\n<g clip-path=\"url(#th-globe-clip)\">\n <ellipse class=\"gridline\" cx=\"100\" cy=\"100\" rx=\"22\" ry=\"69\"/>\n <ellipse class=\"gridline\" cx=\"100\" cy=\"100\" rx=\"44\" ry=\"69\"/>\n <ellipse class=\"gridline soft\" cx=\"100\" cy=\"100\" rx=\"59\" ry=\"69\"/>\n <ellipse class=\"gridline\" cx=\"100\" cy=\"100\" rx=\"69\" ry=\"20\"/>\n <ellipse class=\"gridline\" cx=\"100\" cy=\"100\" rx=\"69\" ry=\"42\"/>\n <path class=\"gridline soft\" d=\"M31 100H169 M36 77Q100 91 164 77 M36 123Q100 109 164 123 M48 53Q100 71 152 53 M48 147Q100 129 152 147\"/>\n <path class=\"gridline soft\" d=\"M100 31V169 M78 34Q91 100 78 166 M122 34Q109 100 122 166\"/>\n <path class=\"gridline\" d=\"M44 66Q100 85 156 66 M40 134Q100 115 160 134\" opacity=\".55\"/>\n <g>\n  <circle class=\"node\" cx=\"63\" cy=\"62\" r=\"1.7\"/><circle class=\"node dim\" cx=\"78\" cy=\"51\" r=\"1.2\"/><circle class=\"node\" cx=\"92\" cy=\"45\" r=\"1.5\"/>\n  <circle class=\"node\" cx=\"116\" cy=\"48\" r=\"1.4\"/><circle class=\"node dim\" cx=\"136\" cy=\"60\" r=\"1.3\"/><circle class=\"node\" cx=\"151\" cy=\"77\" r=\"1.6\"/>\n  <circle class=\"node\" cx=\"53\" cy=\"91\" r=\"1.3\"/><circle class=\"node\" cx=\"72\" cy=\"84\" r=\"1.5\"/><circle class=\"node\" cx=\"86\" cy=\"72\" r=\"1.4\"/>\n  <circle class=\"node\" cx=\"104\" cy=\"68\" r=\"1.7\"/><circle class=\"node dim\" cx=\"124\" cy=\"78\" r=\"1.2\"/><circle class=\"node\" cx=\"145\" cy=\"95\" r=\"1.5\"/>\n  <circle class=\"node\" cx=\"59\" cy=\"111\" r=\"1.4\"/><circle class=\"node dim\" cx=\"76\" cy=\"105\" r=\"1.1\"/><circle class=\"node\" cx=\"95\" cy=\"96\" r=\"1.8\"/>\n  <circle class=\"node\" cx=\"115\" cy=\"104\" r=\"1.3\"/><circle class=\"node\" cx=\"132\" cy=\"112\" r=\"1.5\"/><circle class=\"node dim\" cx=\"149\" cy=\"119\" r=\"1.1\"/>\n  <circle class=\"node\" cx=\"69\" cy=\"133\" r=\"1.4\"/><circle class=\"node\" cx=\"88\" cy=\"127\" r=\"1.5\"/><circle class=\"node\" cx=\"108\" cy=\"137\" r=\"1.7\"/>\n  <circle class=\"node dim\" cx=\"126\" cy=\"145\" r=\"1.2\"/><circle class=\"node\" cx=\"143\" cy=\"134\" r=\"1.3\"/><circle class=\"node\" cx=\"94\" cy=\"155\" r=\"1.4\"/>\n  <circle class=\"node dim\" cx=\"110\" cy=\"57\" r=\"1.1\"/><circle class=\"node\" cx=\"83\" cy=\"116\" r=\"1.4\"/><circle class=\"node\" cx=\"120\" cy=\"124\" r=\"1.2\"/>\n  <circle class=\"node\" cx=\"101\" cy=\"84\" r=\"1.2\"/><circle class=\"node dim\" cx=\"58\" cy=\"76\" r=\"1.1\"/><circle class=\"node\" cx=\"137\" cy=\"91\" r=\"1.2\"/>\n </g>\n</g>\n<circle cx=\"100\" cy=\"100\" r=\"69.5\" fill=\"none\" stroke=\"#d5c15b\" stroke-width=\".8\" opacity=\".78\"/>\n<path d=\"M100 22V28 M100 172V178 M22 100H28 M172 100H178\" stroke=\"#d8c35c\" stroke-width=\"1\" opacity=\".72\"/>\n<circle cx=\"100\" cy=\"17\" r=\"1.2\" fill=\"#d9c95b\"/>\n</svg>\n</div>\n<div class=\"status-pill\"><span class=\"status-dot\"></span><span class=\"status-text\">READY</span></div>\n";launcher.style.pointerEvents="auto";
        const statusText=launcher.querySelector(".status-text");
        const setOrbStatus=status=>{
          const allowed=["READY","LISTENING","THINKING","SPEAKING","CONNECTING"];
          const value=allowed.includes(String(status||"").toUpperCase())?String(status).toUpperCase():"READY";
          launcher.dataset.state=value;statusText.textContent=value;launcher.title="THURSDAY · "+value+" · Click to open voice assistant";
        };
        shadow.append(style,launcher);
        launcher.addEventListener("click",()=>{
          setOrbStatus("CONNECTING");
          chrome.runtime.sendMessage({type:"THURSDAY_OPEN_PANEL"},response=>{
            const error=chrome.runtime.lastError?.message||response?.error;
            if(error){setOrbStatus("READY");launcher.title="THURSDAY could not open: "+error;}
            else setOrbStatus("CONNECTING");
          });
        });
        chrome.runtime.onMessage.addListener(message=>{
          if(message?.type==="THURSDAY_VOICE_STATUS")setOrbStatus(message.status);
        });
        document.documentElement.appendChild(host);
      };

      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mountThursdayEdgeControl,{once:true});else mountThursdayEdgeControl();
      const keepOrbMounted=()=>{
        if(!document.documentElement)return;
        const observer=new MutationObserver(()=>{
          if(document.documentElement&&!document.getElementById("thursday-edge-host"))mountThursdayEdgeControl();
        });
        observer.observe(document.documentElement,{childList:true,subtree:true});
      };
      if(document.documentElement)keepOrbMounted();
      else document.addEventListener("DOMContentLoaded",keepOrbMounted,{once:true});
      chrome.runtime.onMessage.addListener((message,_sender,sendResponse)=>{

        if(message?.type!=="THURSDAY_MEDIA_CONTROL")return;
        const host=location.hostname.toLowerCase();
        const isSpotify=host==="open.spotify.com";
        const isYouTube=host==="www.youtube.com"||host==="music.youtube.com";
        if((message.target==="spotify"&&!isSpotify)||(message.target==="youtube"&&!isYouTube)){
          sendResponse({ok:false,error:"The selected music tab does not match the requested app."});return;
        }
        const action=message.action;
        if(!["play","pause"].includes(action)){sendResponse({ok:false,error:"Unsupported music action."});return;}
        const playPauseButton=isSpotify
          ?document.querySelector('button[data-testid="control-button-playpause"]')
          :document.querySelector(".ytp-play-button, button[aria-label*='Play'], button[aria-label*='Pause']");
        const media=isYouTube
          ?document.querySelector("video.html5-main-video, video")
          :document.querySelector("audio");
        const currentLabel=(playPauseButton?.getAttribute("aria-label")||playPauseButton?.getAttribute("title")||"").toLowerCase();
        if(action==="pause"){
          if(media&&!media.paused){media.pause();sendResponse({ok:true,action:"pause"});return;}
          if(playPauseButton&&/pause/.test(currentLabel)){playPauseButton.click();sendResponse({ok:true,action:"pause"});return;}
          if(media||playPauseButton){sendResponse({ok:true,action:"pause",alreadyPaused:true});return;}
          sendResponse({ok:false,error:"No active player was found in this tab."});return;
        }
        if(media&&media.paused){
          media.play().then(()=>sendResponse({ok:true,action:"play"})).catch(()=>{
            if(playPauseButton&&/play/.test(currentLabel)){playPauseButton.click();sendResponse({ok:true,action:"play"});}
            else sendResponse({ok:false,error:"The browser blocked playback. Press Play once in the music tab, then try the voice command again."});
          });
          return true;
        }
        if(playPauseButton&&/play/.test(currentLabel)){playPauseButton.click();sendResponse({ok:true,action:"play"});return;}
        if(media&&!media.paused){sendResponse({ok:true,action:"play",alreadyPlaying:true});return;}
        sendResponse({ok:false,error:"No active player was found in this tab."});
      });
    }
    return;
  }

  // Service-worker side: only the THURSDAY website may request tab actions.
  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
      if(message?.type==="THURSDAY_OPEN_PANEL"||message?.type==="THURSDAY_CAPTURE_PAGE"){
        const sourceUrl=sender.tab?.url||"";
        if(!/^https?:\/\//i.test(sourceUrl)||sourceUrl.startsWith(THURSDAY_ORIGIN)){sendResponse({ok:false,error:"This action is available from a normal website tab."});return;}
        const sourceTabId=Number.isInteger(sender.tab?.id)?sender.tab.id:null;
        chrome.tabs.query({url:THURSDAY_ORIGIN+"/THURSDAY/*"},tabs=>{
          const appTab=(tabs||[]).sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0))[0];
          if(!appTab?.id){
            const launchUrl=new URL(THURSDAY_ORIGIN+"/THURSDAY/");
            launchUrl.searchParams.set("launchVoice","1");
            if(sourceTabId!==null)launchUrl.searchParams.set("sourceTabId",String(sourceTabId));
            chrome.tabs.create({url:launchUrl.href,active:true},created=>sendResponse(chrome.runtime.lastError?{ok:false,error:chrome.runtime.lastError.message}:{ok:true,opened:true,tabId:created?.id}));
            return;
          }
          const payload=message.type==="THURSDAY_CAPTURE_PAGE"?{type:"PAGE_CAPTURED",report:message.report,question:message.question,sourceTabId}:{type:"THURSDAY_OPEN_PANEL",sourceTabId};
          chrome.tabs.sendMessage(appTab.id,payload,response=>{
            if(chrome.runtime.lastError){sendResponse({ok:false,error:"Refresh the THURSDAY tab once, then try again."});return;}
            chrome.tabs.update(appTab.id,{active:true},()=>sendResponse({ok:true,delivered:true,tabId:appTab.id}));
          });
        });return true;
      }
      if(message?.type==="THURSDAY_VOICE_STATUS"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Voice status must come from THURSDAY."});return;}
        const status=["READY","LISTENING","THINKING","SPEAKING","CONNECTING"].includes(String(message.status||"").toUpperCase())?String(message.status).toUpperCase():"READY";
        const windowId=sender.tab?.windowId;
        if(!Number.isInteger(windowId)){sendResponse({ok:false,error:"THURSDAY browser window is unavailable."});return;}
        chrome.tabs.query({windowId},tabs=>{
          (tabs||[]).filter(tab=>tab.id&&/^https?:/i.test(tab.url||"")&&!String(tab.url||"").startsWith(THURSDAY_ORIGIN))
            .forEach(tab=>chrome.tabs.sendMessage(tab.id,{type:"THURSDAY_VOICE_STATUS",status},()=>{void chrome.runtime.lastError;}));
          sendResponse({ok:true,status});
        });return true;
      }
            if(message?.type==="THURSDAY_LIST_TABS"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Tab listing must be requested from THURSDAY."});return;}
        chrome.tabs.query({currentWindow:true},tabs=>{
          const error=chrome.runtime.lastError?.message;
          if(error){sendResponse({ok:false,error});return;}
          const safe=(tabs||[]).filter(tab=>tab.id&&/^https?:/i.test(tab.url||"")).map(tab=>({id:tab.id,title:String(tab.title||"Untitled tab").slice(0,240),url:String(tab.url||"").slice(0,1200),active:Boolean(tab.active),index:tab.index}));
          sendResponse({ok:true,tabs:safe});
        });return true;
      }
      if(message?.type==="THURSDAY_READ_TAB"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Tab reading must be requested from THURSDAY."});return;}
        const finishRead=tab=>{
          if(!tab?.id||!/^https?:/i.test(tab.url||"")){sendResponse({ok:false,error:"Choose a normal website tab. Browser settings and extension pages cannot be read."});return;}
          let origin;try{origin=new URL(tab.url).origin;}catch(_){sendResponse({ok:false,error:"Invalid tab URL."});return;}
          chrome.permissions.request({origins:[origin+"/*"]},granted=>{
            const permissionError=chrome.runtime.lastError?.message;
            if(permissionError||!granted){sendResponse({ok:false,error:permissionError||"Site permission was not granted for "+new URL(tab.url).hostname+"."});return;}
            chrome.scripting.executeScript({target:{tabId:tab.id},func:collectVisibleTabReport},results=>{
              const error=chrome.runtime.lastError?.message;
              if(error){sendResponse({ok:false,error:"Could not read this tab: "+error});return;}
              const report=results?.[0]?.result;
              if(!report){sendResponse({ok:false,error:"The tab returned no readable text."});return;}
              sendResponse({ok:true,report});
            });
          });
        };
        if(Number.isInteger(message.tabId)){chrome.tabs.get(message.tabId,tab=>{const error=chrome.runtime.lastError?.message;if(error)sendResponse({ok:false,error});else finishRead(tab);});}
        else chrome.tabs.query({currentWindow:true},tabs=>{
          const candidates=(tabs||[]).filter(item=>item?.id&&/^https?:/i.test(item.url||"")&&!String(item.url||"").startsWith(THURSDAY_ORIGIN));
          candidates.sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0));
          finishRead(candidates[0]);
        });
        return true;
      }
      if(message?.type==="THURSDAY_READ_ALL_TABS"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Reading all tabs must be requested from THURSDAY."});return;}
        chrome.tabs.query({currentWindow:true},tabs=>{
          const eligible=(tabs||[])
            .filter(tab=>tab?.id&&/^https?:/i.test(tab.url||"")&&!String(tab.url||"").startsWith(THURSDAY_ORIGIN))
            .sort((a,b)=>(a.index||0)-(b.index||0));
          const maxTabs=12,chosen=eligible.slice(0,maxTabs),reports=[];
          let index=0;
          const finish=()=>sendResponse({ok:true,reports,totalTabs:eligible.length,omittedTabs:Math.max(0,eligible.length-chosen.length)});
          const next=()=>{
            if(index>=chosen.length){finish();return;}
            const tab=chosen[index++];
            let origin="";
            try{origin=new URL(tab.url).origin;}catch(_){reports.push({tabId:tab.id,title:tab.title||"Untitled tab",url:tab.url||"",active:Boolean(tab.active),error:"Invalid website address."});next();return;}
            const capture=()=>{
              chrome.scripting.executeScript({target:{tabId:tab.id},func:collectVisibleTabReport},results=>{
                const error=chrome.runtime.lastError?.message||null,report=results?.[0]?.result||null;
                reports.push({tabId:tab.id,title:String(tab.title||report?.title||"Untitled tab").slice(0,240),url:String(tab.url||report?.url||"").slice(0,1200),active:Boolean(tab.active),report,error:error||(!report?"No readable text was returned.":null)});
                next();
              });
            };
            chrome.permissions.contains({origins:[origin+"/*"]},granted=>{
              if(granted){capture();return;}
              chrome.permissions.request({origins:[origin+"/*"]},allowed=>{
                if(allowed)capture();
                else{reports.push({tabId:tab.id,title:String(tab.title||"Untitled tab").slice(0,240),url:String(tab.url||"").slice(0,1200),active:Boolean(tab.active),error:"Site permission was not granted."});next();}
              });
            });
          };
          if(!chosen.length){finish();return;}
          next();
        });
        return true;
      }
      if(message?.type==="THURSDAY_INSPECT_URL"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Website inspection must be requested from THURSDAY."});return;}
        let target;try{target=parsePublicHttpUrl(message.url);}catch(error){sendResponse({ok:false,error:error instanceof Error?error.message:"Invalid URL."});return;}
        chrome.permissions.request({origins:[target.origin+"/*"]},granted=>{
          if(chrome.runtime.lastError){sendResponse({ok:false,error:chrome.runtime.lastError.message});return;}
          if(!granted){sendResponse({ok:false,error:"Site permission was not granted for "+target.hostname+"."});return;}
          chrome.tabs.create({url:target.href,active:false},tab=>{
            const err=chrome.runtime.lastError?.message;if(err||!tab?.id){sendResponse({ok:false,error:err||"Could not open inspection tab."});return;}
            waitForInspectionTab(tab.id).then(loaded=>{
              let origin=target.origin;try{origin=new URL(loaded?.url||target.href).origin;}catch(_){}
              chrome.permissions.contains({origins:[origin+"/*"]},allowed=>{
                if(!allowed){sendResponse({ok:false,error:"The page redirected to "+origin+". Approve that site's access and inspect again."});return;}
                chrome.scripting.executeScript({target:{tabId:tab.id},func:collectWebsiteInspection},results=>{
                  const injectionError=chrome.runtime.lastError?.message;
                  if(injectionError){sendResponse({ok:false,error:"Could not inspect this page: "+injectionError});return;}
                  const report=results?.[0]?.result;if(!report){sendResponse({ok:false,error:"The page returned no inspection report."});return;}
                  report.requestedUrl=target.href;sendResponse({ok:true,report,tabKeptOpen:true});
                });
              });
            }).catch(error=>sendResponse({ok:false,error:error instanceof Error?error.message:"Page inspection failed."}));
          });
        });
        return true;
      }
      if(message?.type==="THURSDAY_MEDIA_CONTROL"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Music control must be requested from THURSDAY."});return;}
        const target=message.target,action=message.action;
        if(!["spotify","youtube"].includes(target)||!["play","pause"].includes(action)){sendResponse({ok:false,error:"Invalid music control request."});return;}
        const patterns=target==="spotify"?["https://open.spotify.com/*"]:["https://www.youtube.com/*","https://music.youtube.com/*"];
        chrome.tabs.query({url:patterns},tabs=>{
          const queryError=chrome.runtime.lastError?.message;
          if(queryError){sendResponse({ok:false,error:queryError});return;}
          const tab=(tabs||[]).sort((a,b)=>(b.active?1:0)-(a.active?1:0)||(b.lastAccessed||0)-(a.lastAccessed||0))[0];
          if(!tab?.id){sendResponse({ok:false,error:"Open "+(target==="spotify"?"Spotify":"YouTube")+" in a browser tab first, Boss."});return;}
          chrome.tabs.sendMessage(tab.id,{type:"THURSDAY_MEDIA_CONTROL",target,action},response=>{
            const error=chrome.runtime.lastError?.message;
            sendResponse(error?{ok:false,error:"The music tab is not ready. Refresh that Spotify or YouTube tab and try again."}:(response||{ok:false,error:"The music tab did not respond."}));
          });
        });
        return true;
      }
      if(message?.type==="THURSDAY_OPEN_YOUTUBE_VIDEO"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"YouTube video selection must be requested from THURSDAY."});return;}
        const query=typeof message.query==="string"?message.query.trim().slice(0,180):"";
        if(!query){sendResponse({ok:false,error:"Tell THURSDAY what video topic or title to search for."});return;}
        const searchUrl="https://www.youtube.com/results?search_query="+encodeURIComponent(query);
        chrome.tabs.create({url:searchUrl,active:true,windowId:sender.tab?.windowId},tab=>{
          const createError=chrome.runtime.lastError?.message||null;
          if(createError||!tab?.id){sendResponse({ok:false,error:createError||"Could not open YouTube."});return;}
          waitForInspectionTab(tab.id,35000).then(()=>{
            chrome.scripting.executeScript({target:{tabId:tab.id},func:(searchQuery)=>{
              const visible=el=>{if(!el||!el.getBoundingClientRect)return false;const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden";};
              const terms=String(searchQuery||"").toLowerCase().split(/[^a-z0-9]+/).filter(x=>x.length>2);
              const seen=new Set(),items=[];
              const links=Array.from(document.querySelectorAll("ytd-video-renderer a#video-title[href],a#video-title[href],a[href]"));
              for(const anchor of links){
                if(!visible(anchor))continue;
                const rawHref=anchor.getAttribute("href")||anchor.href||"";
                if(!rawHref.includes("/watch?v="))continue;
                let url;try{url=new URL(rawHref,location.origin);}catch(_){continue;}
                if(url.hostname!=="www.youtube.com"||url.pathname!=="/watch"||!url.searchParams.get("v"))continue;
                const id=url.searchParams.get("v");if(seen.has(id))continue;seen.add(id);
                const renderer=anchor.closest("ytd-video-renderer,ytd-rich-item-renderer")||anchor.parentElement;
                const title=String(anchor.getAttribute("title")||anchor.getAttribute("aria-label")||anchor.innerText||renderer?.querySelector("#video-title")?.textContent||"").replace(/\s+/g," ").trim();
                if(!title)continue;
                const words=title.toLowerCase().split(/[^a-z0-9]+/).filter(x=>x.length>2);
                const score=terms.length?terms.reduce((sum,term)=>sum+(words.some(word=>word===term)?2:words.some(word=>word.includes(term)||term.includes(word))?1:0),0)/terms.length:0;
                items.push({title,url:url.href,score});
                if(items.length>=16)break;
              }
              items.sort((a,b)=>b.score-a.score);
              return items.slice(0,8);
            },args:[query]},results=>{
              const extractError=chrome.runtime.lastError?.message||null;
              if(extractError){sendResponse({ok:false,error:"YouTube results could not be read: "+extractError});return;}
              const matches=results?.[0]?.result||[],best=matches[0];
              if(!best?.url||best.score<0.15){sendResponse({ok:true,found:false,searchUrl,title:"",url:""});return;}
              chrome.tabs.update(tab.id,{url:best.url,active:true},()=>{
                const updateError=chrome.runtime.lastError?.message||null;
                if(updateError)sendResponse({ok:false,error:updateError});
                else sendResponse({ok:true,found:true,title:best.title,url:best.url,searchUrl});
              });
            });
          }).catch(error=>sendResponse({ok:false,error:error instanceof Error?error.message:"YouTube search did not finish loading."}));
        });
        return true;
      }
            if(message?.type!=="THURSDAY_OPEN_URL")return;
      if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Request did not come from the THURSDAY website."});return;}
      try{
        const target=parsePublicHttpUrl(message.url);
        if(message.activate===true){
          chrome.tabs.query({url:target.origin+"/*"},tabs=>{
            const queryError=chrome.runtime.lastError?.message||null;
            if(queryError){sendResponse({ok:false,error:queryError});return;}
            const existing=(tabs||[]).filter(tab=>tab.id).sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0))[0];
            const finishActive=tabId=>{
              if(!Number.isInteger(tabId)){sendResponse({ok:false,error:"The requested site tab could not be opened."});return;}
              chrome.tabs.update(tabId,{active:true},()=>{
                const tabError=chrome.runtime.lastError?.message||null;
                if(tabError){sendResponse({ok:false,error:tabError});return;}
                chrome.tabs.get(tabId,tab=>{
                  const windowId=tab?.windowId;
                  if(!Number.isInteger(windowId)){sendResponse({ok:true,active:true,background:false,tabId});return;}
                  chrome.windows.update(windowId,{focused:true},()=>sendResponse({ok:true,active:true,background:false,tabId}));
                });
              });
            };
            if(existing?.id){finishActive(existing.id);return;}
            chrome.tabs.create({url:target.href,active:true,windowId:sender.tab?.windowId},tab=>{
              const error=chrome.runtime.lastError?.message||null;
              if(error)sendResponse({ok:false,error});
              else finishActive(tab?.id);
            });
          });
          return true;
        }
        const openInactiveTab=()=>{
          chrome.tabs.create({url:target.href,active:false},tab=>{
            const error=chrome.runtime.lastError?.message||null;
            if(error)sendResponse({ok:false,error});
            else sendResponse({ok:true,background:true,mode:"inactive-tab",tabId:tab?.id??null});
          });
        };
        if(chrome.system?.display?.getInfo&&sender.tab?.windowId!=null){
          chrome.windows.get(sender.tab.windowId,currentWindow=>{
            const windowError=chrome.runtime.lastError;
            if(windowError||!currentWindow){openInactiveTab();return;}
            chrome.system.display.getInfo(displays=>{
              const displayError=chrome.runtime.lastError;
              if(displayError||!Array.isArray(displays)||displays.length<2){openInactiveTab();return;}
              const cx=(currentWindow.left||0)+(currentWindow.width||0)/2,cy=(currentWindow.top||0)+(currentWindow.height||0)/2;
              const currentDisplay=displays.find(display=>{const area=display.workArea||display.bounds;return area&&cx>=area.left&&cx<area.left+area.width&&cy>=area.top&&cy<area.top+area.height;});
              const targetDisplay=displays.find(display=>display.id!==currentDisplay?.id),area=targetDisplay?.workArea||targetDisplay?.bounds;
              if(!area){openInactiveTab();return;}
              const width=Math.max(640,Math.min(1100,area.width)),height=Math.max(480,Math.min(850,area.height));
              chrome.windows.create({url:target.href,type:"normal",focused:false,left:area.left+Math.max(0,Math.floor((area.width-width)/2)),top:area.top+Math.max(0,Math.floor((area.height-height)/2)),width,height},createdWindow=>{
                const error=chrome.runtime.lastError?.message||null;
                if(error)openInactiveTab();else sendResponse({ok:true,background:true,mode:"other-display-window",windowId:createdWindow?.id??null});
              });
            });
          });
        }else openInactiveTab();
      }catch(error){sendResponse({ok:false,error:error instanceof Error?error.message:"Website could not be opened."});}
      return true;
    });
  }
})();