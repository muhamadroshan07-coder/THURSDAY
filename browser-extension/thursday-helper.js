(() => {
  "use strict";
  if(typeof document!=="undefined"&&typeof window!=="undefined"){
    if(window.__THURSDAY_HELPER_CONTENT_ACTIVE__)return;
    window.__THURSDAY_HELPER_CONTENT_ACTIVE__=true;
  }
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


  function installThursdayCanvas(canvas,getState){
    if(!canvas)return ()=>{};
    const ctx=canvas.getContext("2d");if(!ctx)return ()=>{};
    const TAU=Math.PI*2,reduce=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches||false;
    let w=0,h=0,dpr=1,raf=0,disposed=false;
    let seed=41371;
    const rnd=()=>{seed=(seed*48271)%2147483647;return(seed-1)/2147483646;};
    const nodes=Array.from({length:520},()=>({lon:rnd()*TAU-Math.PI,lat:(rnd()-.5)*Math.PI*1.7,phase:rnd()*TAU,size:.35+rnd()*1.25}));
    const traces=Array.from({length:210},()=>{const lon=rnd()*TAU-Math.PI,lat=(rnd()-.5)*Math.PI*1.55,len=.015+rnd()*.12,dir=rnd()<.5?-1:1;return{lon,lat,len,dir,phase:rnd()*TAU};});
    function resize(){const b=canvas.getBoundingClientRect();w=Math.max(1,b.width);h=Math.max(1,b.height);dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
    const resizeObserver=window.ResizeObserver?new ResizeObserver(resize):null;
    if(resizeObserver)resizeObserver.observe(canvas);
    window.addEventListener("resize",resize,{passive:true});resize();
    function project(lon,lat,rot,tilt){const a=lon+rot,cl=Math.cos(lat),x=cl*Math.sin(a),y=Math.sin(lat),z=cl*Math.cos(a);return{x,y:y*Math.cos(tilt)-z*Math.sin(tilt),z:y*Math.sin(tilt)+z*Math.cos(tilt)};}
    function strokePath(points,cx,cy,r,rot,tilt,alpha,width){ctx.beginPath();let active=false;for(const q of points){const p=project(q[0],q[1],rot,tilt);if(p.z>.015){const x=cx+p.x*r,y=cy+p.y*r;if(!active){ctx.moveTo(x,y);active=true;}else ctx.lineTo(x,y);}else if(active){ctx.strokeStyle="rgba(255,183,91,"+alpha+")";ctx.lineWidth=width;ctx.stroke();ctx.beginPath();active=false;}}if(active){ctx.strokeStyle="rgba(255,183,91,"+alpha+")";ctx.lineWidth=width;ctx.stroke();}}
    function draw(now){
      if(disposed)return;
      raf=requestAnimationFrame(draw);if(!w||!h)return;
      const t=reduce?0:now*.001,state=String(getState()||"READY").toLowerCase(),listen=state==="listening",think=state==="thinking",speak=state==="speaking";
      ctx.clearRect(0,0,w,h);const cx=w*.5,cy=h*.49,r=Math.min(w*.39,h*.44,190)*(listen?1.025:1),rot=t*(think?.5:listen?.12:.085),tilt=-.22+Math.sin(t*.16)*.035;
      const glow=ctx.createRadialGradient(cx,cy,r*.12,cx,cy,r*1.75);glow.addColorStop(0,"rgba(255,157,57,.12)");glow.addColorStop(.55,"rgba(139,67,21,.055)");glow.addColorStop(1,"rgba(0,0,0,0)");ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
      ctx.save();ctx.translate(cx,cy);ctx.rotate(-.25);
      for(let k=0;k<3;k++){ctx.beginPath();ctx.ellipse(0,0,r*(1.08+k*.22),r*(.28+k*.055),0,k*.7+t*.13,k*.7+t*.13+Math.PI*1.6);ctx.strokeStyle="rgba(255,174,83,"+(.23-k*.05)+")";ctx.lineWidth=.7;ctx.stroke();}
      ctx.restore();
      ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.clip();
      for(let lat=-78;lat<=78;lat+=13){const pts=[];for(let j=0;j<=180;j++)pts.push([j/180*TAU-Math.PI,lat*Math.PI/180]);strokePath(pts,cx,cy,r,rot,tilt,lat===0?.28:.15,lat===0?.85:.55);}
      for(let lon=-180;lon<180;lon+=12){const pts=[];for(let j=0;j<=160;j++)pts.push([lon*Math.PI/180,(j/160-.5)*Math.PI]);strokePath(pts,cx,cy,r,rot,tilt,lon%36===0?.26:.13,.6);}
      for(const d of traces){const p=project(d.lon,d.lat,rot,tilt);if(p.z<.02)continue;const q=project(d.lon+d.len*d.dir,d.lat+d.len*.32*Math.sin(d.phase),rot,tilt);if(q.z<.02)continue;ctx.beginPath();ctx.moveTo(cx+p.x*r,cy+p.y*r);ctx.lineTo(cx+q.x*r,cy+q.y*r);ctx.strokeStyle="rgba(255,188,103,"+(.14+.23*(.5+.5*Math.sin(t*1.3+d.phase)))*p.z+")";ctx.lineWidth=.5;ctx.stroke();}
      for(let i=0;i<nodes.length;i++){const d=nodes[i],p=project(d.lon,d.lat,rot,tilt);if(p.z<.02)continue;const x=cx+p.x*r,y=cy+p.y*r;ctx.beginPath();ctx.arc(x,y,d.size,0,TAU);ctx.fillStyle="rgba(255,203,129,"+((.35+.45*(.5+.5*Math.sin(t*1.6+d.phase)))*p.z)+")";ctx.fill();if(i%5===0){const d2=nodes[(i+7)%nodes.length],q=project(d2.lon,d2.lat,rot,tilt);if(q.z>.15&&Math.hypot(p.x-q.x,p.y-q.y)<.23){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(cx+q.x*r,cy+q.y*r);ctx.strokeStyle="rgba(255,171,74,"+(.12*p.z)+")";ctx.lineWidth=.45;ctx.stroke();}}}
      ctx.restore();
      ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.strokeStyle="rgba(255,193,112,.55)";ctx.lineWidth=1;ctx.stroke();
      for(let i=0;i<144;i++){const a=i/144*TAU,major=i%12===0,ri=r*(1.035+(major?0:.015)),ro=r*(major?1.09:1.055);ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*ri,cy+Math.sin(a)*ri);ctx.lineTo(cx+Math.cos(a)*ro,cy+Math.sin(a)*ro);ctx.strokeStyle="rgba(255,184,91,"+(major?.62:.23)+")";ctx.lineWidth=major?.8:.45;ctx.stroke();}
      for(let i=0;i<16;i++){const p=(t*.16+i/16)%1,a=i*2.4+t*.08,dist=r*(1.08+p*.25),x=cx+Math.cos(a)*dist,y=cy+Math.sin(a)*dist*.62;ctx.beginPath();ctx.arc(x,y,.6+p*1.2,0,TAU);ctx.fillStyle="rgba(255,200,125,"+((1-p)*.7)+")";ctx.fill();}
      if(listen||speak){const pulse=(t*.5)%1;ctx.beginPath();ctx.arc(cx,cy,r*(1.06+pulse*.5),0,TAU);ctx.strokeStyle="rgba(255,180,86,"+((1-pulse)*.35)+")";ctx.lineWidth=1;ctx.stroke();}
    }
    raf=requestAnimationFrame(draw);
    return ()=>{disposed=true;cancelAnimationFrame(raf);resizeObserver?.disconnect();window.removeEventListener("resize",resize);};
  }

  function startGmailNewMailMonitor(){
    if(location.hostname.toLowerCase()!=="mail.google.com"||window.__THURSDAY_GMAIL_MONITOR_ACTIVE__)return;
    window.__THURSDAY_GMAIL_MONITOR_ACTIVE__=true;
    const STORAGE_KEY="thursdayGmailKnownThreadIds";
    const clean=(value,max=500)=>String(value||"").replace(/\s+/g," ").trim().slice(0,max);
    const hash=value=>{let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return(h>>>0).toString(16);};
    const visible=el=>{if(!el?.getBoundingClientRect)return false;const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden";};
    let known=new Set(),seeded=false,scanTimer=0,storageReady=false;
    const readRows=()=>{
      if(!/#inbox(?:\/|$)/i.test(location.hash||""))return [];
      const rows=Array.from(document.querySelectorAll('[role="main"] tr.zA, tr.zA')).filter(visible).slice(0,40);
      return rows.map((row,index)=>{
        const rowText=clean(row.innerText||row.textContent||"",1600);
        const senderEl=row.querySelector('.yW span[email],.yW span,.yX span[email],.yX span,[email]');
        const senderEmail=clean(row.querySelector("[email]")?.getAttribute("email")||"",180).toLowerCase();
        const subjectEl=row.querySelector('.bog,.bqe,.y6 .bog,.y6 .bqe');
        const snippetEl=row.querySelector('.y2,[data-snippet]');
        const dateEl=row.querySelector('.xW span[title],.xW span[aria-label],.xW [title],.xW');
        const sender=clean(senderEl?.innerText||senderEl?.textContent||"",180)||"Unknown sender";
        const subject=clean(subjectEl?.innerText||subjectEl?.textContent||"",360)||"No subject shown";
        const snippet=clean(snippetEl?.innerText||snippetEl?.textContent||"",650)||"No preview available";
        const date=clean(dateEl?.getAttribute("title")||dateEl?.getAttribute("aria-label")||dateEl?.innerText||dateEl?.textContent||"",100)||"Date not visible";
        const threadId=clean(row.getAttribute("data-thread-id")||row.querySelector("[data-thread-id]")?.getAttribute("data-thread-id")||"",180);
        const fingerprint=(threadId?"thread:"+threadId:[senderEmail,sender,subject,date].join("|")).toLowerCase();
        return{id:hash(fingerprint),sender,senderEmail,subject,snippet,date,rowIndex:index,unread:row.classList.contains("zE"),url:location.href.slice(0,1000),visibleRowText:rowText.slice(0,900)};
      }).filter(item=>item.sender!=="Unknown sender"||item.subject!=="No subject shown"||item.visibleRowText);
    };
    const persist=()=>chrome.storage.local.set({[STORAGE_KEY]:Array.from(known).slice(-600)});
    const scan=()=>{
      if(!storageReady)return;
      const main=document.querySelector('[role="main"]');
      const rows=readRows();
      if(!seeded){
        const ready=Boolean(main)&&(rows.length>0||/no conversations in inbox|you're all done|no messages in inbox/i.test(String(main.innerText||"")));
        if(!ready)return;
        if(known.size===0){rows.forEach(item=>known.add(item.id));persist();seeded=true;return;}
        seeded=true;
      }
      const fresh=[];
      rows.forEach((item,index)=>{if(!known.has(item.id)&&index<10)fresh.push(item);known.add(item.id);});
      if(fresh.length){
        persist();
        fresh.slice(0,8).forEach(item=>{
          const email={id:item.id,sender:item.sender,senderEmail:item.senderEmail,subject:item.subject,snippet:item.snippet,date:item.date,unread:item.unread,source:"visible-gmail-inbox-preview",url:item.url};
          chrome.runtime.sendMessage({type:"THURSDAY_GMAIL_NEW_MAIL",email},()=>{void chrome.runtime.lastError;});
        });
      }else if(rows.length)persist();
    };
    chrome.storage.local.get({[STORAGE_KEY]:[]},data=>{
      known=new Set(Array.isArray(data?.[STORAGE_KEY])?data[STORAGE_KEY].filter(x=>typeof x==="string").slice(-600):[]);
      storageReady=true;scan();
    });
    const schedule=()=>{clearTimeout(scanTimer);scanTimer=setTimeout(scan,900);};
    const observer=new MutationObserver(schedule);
    const begin=()=>{if(document.body)observer.observe(document.body,{childList:true,subtree:true,characterData:true});schedule();};
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",begin,{once:true});else begin();
    window.addEventListener("hashchange",schedule);
  }

  // Content-script side: this code runs on THURSDAY, Spotify and YouTube.
  if (typeof document !== "undefined" && typeof window !== "undefined") {
    const isThursday=location.origin===THURSDAY_ORIGIN&&location.pathname.startsWith(THURSDAY_PATH);
    if(isThursday){
      const markReady=()=>{if(document.documentElement)document.documentElement.dataset.thursdayExtension="ready";};
      markReady();window.addEventListener("DOMContentLoaded",markReady,{once:true});
      const attachHomeOrbClose=()=>{
        const core=document.getElementById("coreWrap");
        if(!core||core.querySelector(".thursday-home-orb-close"))return;
        const close=document.createElement("button");
        close.type="button";close.className="thursday-home-orb-close";close.textContent="×";
        close.setAttribute("aria-label","Close THURSDAY floating orb");close.title="Close THURSDAY orb";
        close.style.cssText="all:initial!important;position:absolute!important;right:2px!important;top:2px!important;z-index:2147483647!important;width:25px!important;height:25px!important;display:grid!important;place-items:center!important;border:1px solid rgba(255,193,112,.32)!important;border-radius:50%!important;background:rgba(4,9,20,.16)!important;color:#ffc47b!important;font:400 19px/1 system-ui,sans-serif!important;cursor:pointer!important;pointer-events:auto!important;box-shadow:0 0 10px rgba(255,170,86,.10)!important;";
        close.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();applyHomeOrbVisibility(false);chrome.runtime.sendMessage({type:"THURSDAY_DISMISS_ORB"},()=>{void chrome.runtime.lastError;});});
        core.appendChild(close);
      };
      const applyHomeOrbVisibility=visible=>{
        const core=document.getElementById("coreWrap");
        if(core)core.style.display=visible?"":"none";
        if(visible)attachHomeOrbClose();
      };
      attachHomeOrbClose();
      window.addEventListener("DOMContentLoaded",attachHomeOrbClose,{once:true});
      chrome.runtime.sendMessage({type:"THURSDAY_GET_SESSION_STATUS"},response=>{
        if(!chrome.runtime.lastError)applyHomeOrbVisibility(response?.orbVisible!==false);
      });
      try{
        const token=String(sessionStorage.getItem("thursday.password-session.v1")||"");
        if(token)chrome.runtime.sendMessage({type:"THURSDAY_CACHE_AUTH_SESSION",active:true,token},()=>{void chrome.runtime.lastError;});
      }catch(_){}

      chrome.runtime.onMessage.addListener((message,_sender,sendResponse)=>{
        if(message?.type==="THURSDAY_ORB_VISIBILITY"){applyHomeOrbVisibility(message.visible!==false);sendResponse({ok:true});return;}
        if(message?.type==="THURSDAY_GMAIL_NEW_MAIL"){window.postMessage({source:"THURSDAY_EXTENSION",type:"GMAIL_NEW_MAIL",email:message.email||{}},THURSDAY_ORIGIN);sendResponse({ok:true});return;}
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
        if(message.type==="GMAIL_SUMMARY"){
          chrome.runtime.sendMessage({type:"THURSDAY_GMAIL_SUMMARY",emailId:String(message.emailId||""),sender:String(message.sender||""),subject:String(message.subject||""),summary:String(message.summary||"").slice(0,1800)},()=>{void chrome.runtime.lastError;});
          return;
        }
        if(message.type==="SESSION_STATUS"){
          const active=Boolean(message.active);
          let token="";
          try{token=active?String(sessionStorage.getItem("thursday.password-session.v1")||""):"";}catch(_){}
          chrome.runtime.sendMessage({type:"THURSDAY_CACHE_AUTH_SESSION",active,token},()=>{void chrome.runtime.lastError;});
          chrome.runtime.sendMessage({type:"THURSDAY_SESSION_STATUS",active},()=>{void chrome.runtime.lastError;});
          return;
        }
        if(message.type==="REQUEST_EMBEDDED_AUTH_SESSION"){
          chrome.runtime.sendMessage({type:"THURSDAY_GET_EMBEDDED_AUTH_SESSION"},response=>{
            window.postMessage({source:"THURSDAY_EXTENSION",type:"EMBEDDED_AUTH_SESSION",token:String(response?.token||"")},THURSDAY_ORIGIN);
          });
          return;
        }
        if(message.type==="VOICE_STATUS"){
          const status=["READY","LISTENING","THINKING","READING","SPEAKING","CONNECTING"].includes(String(message.status||"").toUpperCase())?String(message.status).toUpperCase():"READY";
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
        } else if(message.type==="INSPECT_ACTIVE_TAB"){
          const requestId=String(message.requestId||"").slice(0,100);
          chrome.runtime.sendMessage({type:"THURSDAY_INSPECT_ACTIVE_TAB",tabId:message.tabId,requestId},response=>{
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
    } else if(window.top===window.self) {
      
      const mountThursdayEdgeControl=()=>{
        if(!document.documentElement||document.getElementById("thursday-edge-host"))return;
        const host=document.createElement("div");host.id="thursday-edge-host";
        host.style.cssText="all:initial!important;position:fixed!important;right:18px!important;bottom:18px!important;top:auto!important;z-index:2147483647!important;width:204px!important;height:214px!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;pointer-events:none!important;contain:layout style!important;display:none!important;";
        const shadow=host.attachShadow({mode:"closed"});
        const style=document.createElement("style");
        style.textContent=[
          ":host{all:initial}",
          ".orb-shell{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;width:204px;height:214px;padding:0;margin:0;background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;pointer-events:none!important;color:#ffc77f}",
          ".orb-canvas-wrap{position:relative;width:190px;height:190px;display:grid;place-items:center;pointer-events:auto;cursor:pointer;filter:drop-shadow(0 0 8px rgba(255,166,75,.10))}",
          ".orb-canvas{display:block;width:190px;height:190px;background:transparent!important;pointer-events:auto}",
          ".orb-status{height:18px;display:flex;align-items:center;justify-content:center;gap:7px;background:transparent!important;border:0!important;color:#ffcf94;text-shadow:0 0 8px rgba(239,160,73,.34);font:600 8px/1 system-ui,sans-serif;letter-spacing:1.35px;white-space:nowrap;pointer-events:none}",
          ".status-dot{width:5px;height:5px;border-radius:50%;background:#ffb767;box-shadow:0 0 8px rgba(255,166,77,.75)}",
          ".orb-shell[data-state=\"LISTENING\"] .status-dot{animation:thursday-pulse 1.1s ease-in-out infinite}",
          ".orb-shell[data-state=\"THINKING\"] .status-dot{background:#ffe08a;box-shadow:0 0 9px #ffe08a}",
          ".orb-shell[data-state=\"READING\"] .status-dot{background:#8edbff;box-shadow:0 0 9px #8edbff}",
          ".orb-shell[data-state=\"SPEAKING\"] .status-dot{background:#ffae72;box-shadow:0 0 9px #ffae72}",
          ".orb-close{all:initial!important;box-sizing:border-box!important;position:absolute!important;right:0!important;top:0!important;z-index:2147483647!important;width:38px!important;height:38px!important;min-width:38px!important;min-height:38px!important;display:grid!important;place-items:center!important;border:1px solid rgba(255,193,112,.75)!important;border-radius:50%!important;background:rgba(15,12,10,.82)!important;color:#ffd39c!important;font:400 25px/1 system-ui,sans-serif!important;cursor:pointer!important;pointer-events:auto!important;touch-action:manipulation!important;user-select:none!important;-webkit-tap-highlight-color:transparent!important;box-shadow:0 0 14px rgba(255,170,86,.28)!important}",
          ".orb-close:hover{background:rgba(255,180,92,.12);border-color:rgba(255,193,112,.62)}",
          "@keyframes thursday-pulse{0%,100%{opacity:.5;transform:scale(.8)}50%{opacity:1;transform:scale(1.25)}}",
          "@media(max-width:600px){.orb-shell{width:158px;height:170px}.orb-canvas-wrap,.orb-canvas{width:150px;height:150px}.orb-status{font-size:7px}}",
          "@media(prefers-reduced-motion:reduce){.status-dot{animation:none!important}}"
        ].join("\n");
        const launcher=document.createElement("div");launcher.className="orb-shell";launcher.dataset.state="READY";
        launcher.setAttribute("role","group");launcher.setAttribute("aria-label","THURSDAY floating voice assistant");
        const canvasWrap=document.createElement("div");canvasWrap.className="orb-canvas-wrap";
        const canvas=document.createElement("canvas");canvas.className="orb-canvas";canvas.setAttribute("role","button");canvas.setAttribute("aria-label","Open THURSDAY voice assistant");canvas.title="THURSDAY · Click to open";
        const close=document.createElement("button");close.className="orb-close";close.type="button";close.textContent="×";close.title="Close THURSDAY orb";close.setAttribute("aria-label","Close THURSDAY orb");
        const status=document.createElement("div");status.className="orb-status";
        const dot=document.createElement("span");dot.className="status-dot";const label=document.createElement("span");label.className="status-text";label.textContent="READY";status.append(dot,label);
        canvasWrap.append(canvas);launcher.append(canvasWrap,close,status);shadow.append(style,launcher);
        let visible=true,active=false;
        const setStatus=value=>{const allowed=["READY","LISTENING","THINKING","READING","SPEAKING","CONNECTING"];const next=allowed.includes(String(value||"").toUpperCase())?String(value).toUpperCase():"READY";const display=next==="SPEAKING"?"TALKING":next;launcher.dataset.state=next;label.textContent=display;const page=String(document.title||location.hostname||"Current page").replace(/\s+/g," ").trim().slice(0,100);canvas.title="THURSDAY · "+display+" · "+page+" · Click to talk";};
        const applyState=()=>{host.style.display=visible?"block":"none";if(!active)setStatus("READY");};
        installThursdayCanvas(canvas,()=>launcher.dataset.state);
        let assistantFrame=null,assistantEscapeHandler=null;
        const closeAssistantPanel=()=>{
          if(!assistantFrame)return;
          const panel=assistantFrame;
          const embedded=panel.querySelector("iframe");
          if(embedded){
            try{embedded.contentWindow?.postMessage({source:"THURSDAY_INLINE_HOST",type:"CLOSE_ASSISTANT"},THURSDAY_ORIGIN);}catch(_){}
            try{embedded.src="about:blank";}catch(_){}
          }
          panel.remove();
          assistantFrame=null;
          if(assistantEscapeHandler){
            window.removeEventListener("keydown",assistantEscapeHandler,true);
            assistantEscapeHandler=null;
          }
        };
        const openAssistantPanel=()=>{
          if(assistantFrame){assistantFrame.focus?.();return;}
          setStatus("CONNECTING");
          const panel=document.createElement("section");
          panel.id="thursday-inline-assistant";
          panel.style.cssText="position:fixed;right:18px;bottom:18px;width:min(410px,calc(100vw - 28px));height:min(690px,calc(100vh - 36px));z-index:2147483647;background:transparent;border:1px solid rgba(255,183,105,.35);border-radius:18px;overflow:hidden;box-shadow:0 14px 55px rgba(0,0,0,.28);";
          const bar=document.createElement("div");
          bar.style.cssText="height:34px;position:absolute;top:0;left:0;right:0;z-index:2;display:flex;justify-content:flex-end;align-items:center;pointer-events:none;background:linear-gradient(180deg,rgba(4,9,20,.62),transparent);";
          const panelClose=document.createElement("button");
          panelClose.type="button";panelClose.textContent="×";panelClose.title="Close THURSDAY and stay on this webpage";
          panelClose.setAttribute("aria-label","Close THURSDAY panel and stay on this page");
          panelClose.style.cssText="pointer-events:auto;margin:4px 7px 0 0;width:27px;height:27px;border:1px solid rgba(255,193,112,.62);border-radius:50%;background:rgba(5,10,18,.72);color:#ffc47b;font:20px/1 system-ui;cursor:pointer;display:grid;place-items:center;";
          const dismissPanelImmediately=event=>{event.preventDefault();event.stopPropagation();if(typeof event.stopImmediatePropagation==="function")event.stopImmediatePropagation();closeAssistantPanel();};
          panelClose.addEventListener("pointerdown",dismissPanelImmediately,true);
          panelClose.addEventListener("click",dismissPanelImmediately,true);
          panelClose.addEventListener("touchstart",dismissPanelImmediately,{capture:true,passive:false});
          const frame=document.createElement("iframe");
          frame.title="THURSDAY voice assistant";
          frame.src=THURSDAY_ORIGIN+THURSDAY_PATH+"?mini=1&embedded=1&launchVoice=1";
          frame.allow="microphone; autoplay; clipboard-read; clipboard-write";
          frame.referrerPolicy="strict-origin-when-cross-origin";
          frame.style.cssText="display:block;width:100%;height:100%;border:0;background:transparent;";
          panel.append(frame,bar);bar.append(panelClose);
          document.documentElement.appendChild(panel);assistantFrame=panel;
          assistantEscapeHandler=event=>{if(event.key==="Escape"&&assistantFrame){event.preventDefault();event.stopPropagation();closeAssistantPanel();}};
          window.addEventListener("keydown",assistantEscapeHandler,true);
          frame.addEventListener("load",()=>{if(launcher.dataset.state==="CONNECTING")setStatus("READY");},{once:true});
        };
        canvasWrap.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();openAssistantPanel();});
        const dismissOrbImmediately=event=>{
          event.preventDefault();
          event.stopPropagation();
          if(typeof event.stopImmediatePropagation==="function")event.stopImmediatePropagation();
          visible=false;
          closeAssistantPanel();
          host.style.setProperty("display","none","important");
          launcher.style.setProperty("display","none","important");
          try{chrome.runtime.sendMessage({type:"THURSDAY_DISMISS_ORB"},()=>{void chrome.runtime.lastError;});}catch(_){}
        };
        close.addEventListener("pointerdown",dismissOrbImmediately,true);
        close.addEventListener("click",dismissOrbImmediately,true);
        close.addEventListener("touchstart",dismissOrbImmediately,{capture:true,passive:false});
        chrome.runtime.onMessage.addListener(message=>{
          if(message?.type==="THURSDAY_INLINE_OPEN"){openAssistantPanel();return;}
          if(message?.type==="THURSDAY_SESSION_STATE"){active=Boolean(message.active);applyState();}
          if(message?.type==="THURSDAY_VOICE_STATUS")setStatus(message.status);
          if(message?.type==="THURSDAY_ORB_VISIBILITY"){visible=message.visible!==false;if(!visible)closeAssistantPanel();applyState();}
        });
        document.documentElement.appendChild(host);
        chrome.runtime.sendMessage({type:"THURSDAY_GET_SESSION_STATUS"},response=>{if(chrome.runtime.lastError)return;active=Boolean(response?.active);visible=response?.orbVisible!==false;setStatus(response?.status);applyState();});
      };
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mountThursdayEdgeControl,{once:true});else mountThursdayEdgeControl();
      startGmailNewMailMonitor();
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
    const injectIntoExistingTabs=()=>{
      chrome.tabs.query({},tabs=>{
        (tabs||[]).filter(tab=>tab?.id&&/^https?:/i.test(tab.url||""))
          .forEach(tab=>chrome.scripting.executeScript({target:{tabId:tab.id},files:["thursday-helper.js"]},()=>{void chrome.runtime.lastError;}));
      });
    };
    chrome.runtime.onInstalled.addListener(injectIntoExistingTabs);
    chrome.runtime.onStartup.addListener(injectIntoExistingTabs);
    const setGlobalOrbVisibility=visible=>{
      const value=Boolean(visible);
      chrome.storage.local.set({thursdayOrbVisible:value},()=>{
        chrome.tabs.query({},tabs=>{
          (tabs||[]).filter(tab=>tab?.id&&/^https?:/i.test(tab.url||""))
            .forEach(tab=>chrome.tabs.sendMessage(tab.id,{type:"THURSDAY_ORB_VISIBILITY",visible:value},()=>{void chrome.runtime.lastError;}));
        });
      });
    };
    chrome.action.onClicked.addListener(()=>{chrome.storage.local.get({thursdayOrbVisible:true},data=>setGlobalOrbVisibility(data.thursdayOrbVisible===false));});
    chrome.notifications.onClicked.addListener(notificationId=>{
      if(!String(notificationId||"").startsWith("thursday-gmail-"))return;
      chrome.tabs.query({url:THURSDAY_ORIGIN+"/THURSDAY/*"},tabs=>{
        const appTab=(tabs||[]).sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0))[0];
        if(appTab?.id)chrome.tabs.update(appTab.id,{active:true});else chrome.tabs.create({url:THURSDAY_ORIGIN+"/THURSDAY/"});
      });
    });
    chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
      if(message?.type==="THURSDAY_OPEN_PANEL"){
        const tabId=sender.tab?.id;
        if(!Number.isInteger(tabId)){sendResponse({ok:false,error:"The current browser tab is unavailable."});return;}
        chrome.tabs.sendMessage(tabId,{type:"THURSDAY_INLINE_OPEN"},{frameId:0},response=>{
          const error=chrome.runtime.lastError?.message||null;
          sendResponse(error?{ok:false,error}:{ok:Boolean(response?.ok),inline:true});
        });
        return true;
      }
      if(message?.type==="THURSDAY_CAPTURE_PAGE"){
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
      const sessionStore=chrome.storage?.local||chrome.storage?.session;
      if(message?.type==="THURSDAY_CACHE_AUTH_SESSION"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Authentication sync must come from THURSDAY."});return;}
        const active=Boolean(message.active);
        const token=typeof message.token==="string"?message.token.slice(0,4096):"";
        if(active&&token){
          const value={thursdayAuthToken:token,thursdaySessionActive:true};
          chrome.storage.local.set(value,()=>{if(chrome.runtime.lastError){sendResponse({ok:false,error:chrome.runtime.lastError.message});return;}chrome.storage.session?.set(value,()=>sendResponse({ok:!chrome.runtime.lastError}));});
          return true;
        }else{
          const clearLocal=()=>chrome.storage.local.remove(["thursdayAuthToken","thursdaySessionActive"],()=>{if(chrome.runtime.lastError){sendResponse({ok:false,error:chrome.runtime.lastError.message});return;}chrome.storage.session?.remove(["thursdayAuthToken","thursdaySessionActive"],()=>sendResponse({ok:!chrome.runtime.lastError,active:false}));});
          if(chrome.storage?.local)clearLocal();else if(chrome.storage?.session)chrome.storage.session.remove(["thursdayAuthToken","thursdaySessionActive"],()=>sendResponse({ok:!chrome.runtime.lastError,active:false}));else sendResponse({ok:false,error:"Chrome storage is unavailable."});
          return true;
        }
        sendResponse({ok:false,error:"Chrome session storage is unavailable."});return;
      }
      if(message?.type==="THURSDAY_GET_EMBEDDED_AUTH_SESSION"){
        if(!isThursdaySender(sender)||sender.frameId===0){sendResponse({ok:false,error:"Embedded authentication requests must come from the THURSDAY panel."});return;}
        const finish=data=>sendResponse({ok:true,token:String(data?.thursdayAuthToken||"")});
        if(chrome.storage?.local){chrome.storage.local.get(["thursdayAuthToken"],data=>{if(data?.thursdayAuthToken){finish(data);return;}if(chrome.storage?.session)chrome.storage.session.get(["thursdayAuthToken"],finish);else finish({});});}
        else if(chrome.storage?.session)chrome.storage.session.get(["thursdayAuthToken"],finish);
        else sendResponse({ok:false,token:""});
        return true;
      }
      if(message?.type==="THURSDAY_DISMISS_ORB"){
        setGlobalOrbVisibility(false);sendResponse({ok:true,visible:false});return;
      }
      if(message?.type==="THURSDAY_GMAIL_NEW_MAIL"){
        const gmailUrl=String(sender.tab?.url||"");
        if(sender.frameId!==0||!/^https:\/\/mail\.google\.com\//i.test(gmailUrl)){sendResponse({ok:false,error:"New-mail events are accepted only from the Gmail tab."});return;}
        const raw=message.email&&typeof message.email==="object"?message.email:{};
        const email={
          id:String(raw.id||"").replace(/[^a-f0-9]/gi,"").slice(0,32),
          sender:String(raw.sender||"Unknown sender").replace(/\s+/g," ").slice(0,140),
          senderEmail:String(raw.senderEmail||"").slice(0,180),
          subject:String(raw.subject||"No subject").replace(/\s+/g," ").slice(0,220),
          snippet:String(raw.snippet||"No preview available").replace(/\s+/g," ").slice(0,650),
          date:String(raw.date||"Date not visible").slice(0,100),
          unread:Boolean(raw.unread)
        };
        if(!email.id){sendResponse({ok:false,error:"The email row did not include a stable visible identifier."});return;}
        const alertId="thursday-gmail-"+email.id;
        chrome.storage.local.get({thursdayGmailAlertedIds:[]},data=>{
          const alerted=Array.isArray(data.thursdayGmailAlertedIds)?data.thursdayGmailAlertedIds:[];
          if(alerted.includes(email.id)){sendResponse({ok:true,duplicate:true});return;}
          alerted.push(email.id);
          chrome.storage.local.set({thursdayGmailAlertedIds:alerted.slice(-600)});
          chrome.notifications.create(alertId,{
            type:"basic",iconUrl:chrome.runtime.getURL("thursday-orb-icon.svg"),
            title:"New Gmail message · "+email.sender,
            message:email.subject+(email.snippet&&email.snippet!=="No preview available"?" — "+email.snippet:""),
            contextMessage:"THURSDAY is preparing a summary from the visible inbox preview.",
            priority:1
          },()=>{void chrome.runtime.lastError;});
          const deliver=session=>{
            if(!session?.thursdaySessionActive){
              chrome.notifications.update(alertId,{contextMessage:"Open THURSDAY and unlock it to get an AI summary."});
              sendResponse({ok:true,notified:true,summarized:false});return;
            }
            chrome.tabs.query({url:THURSDAY_ORIGIN+"/THURSDAY/*"},tabs=>{
              const appTab=(tabs||[]).sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0))[0];
              if(!appTab?.id){
                chrome.notifications.update(alertId,{contextMessage:"Open THURSDAY to summarize this email."});
                sendResponse({ok:true,notified:true,summarized:false});return;
              }
              chrome.tabs.sendMessage(appTab.id,{type:"THURSDAY_GMAIL_NEW_MAIL",email:{...email,alertId}},response=>{
                const error=chrome.runtime.lastError?.message||null;
                if(error||!response?.ok)chrome.notifications.update(alertId,{contextMessage:"Open THURSDAY and refresh it to summarize this email."});
                sendResponse({ok:true,notified:true,summarized:!error&&Boolean(response?.ok)});
              });
            });
          };
          if(sessionStore)sessionStore.get(["thursdaySessionActive"],deliver);else deliver({});
        });return true;
      }
      if(message?.type==="THURSDAY_GMAIL_SUMMARY"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Email summaries must come from THURSDAY."});return;}
        const emailId=String(message.emailId||"").replace(/[^a-f0-9]/gi,"").slice(0,32);
        if(!emailId){sendResponse({ok:false,error:"Invalid email notification id."});return;}
        const summary=String(message.summary||"").replace(/\s+/g," ").slice(0,260);
        const alertId="thursday-gmail-"+emailId;
        const options={
          type:"basic",iconUrl:chrome.runtime.getURL("thursday-orb-icon.svg"),
          title:"THURSDAY · Email summary",
          message:summary||"Open THURSDAY to view the full summary.",
          contextMessage:String(message.sender||"New Gmail message")+" · "+String(message.subject||"").slice(0,100),
          priority:1
        };
        chrome.notifications.update(alertId,options,wasUpdated=>{
          if(!wasUpdated)chrome.notifications.create(alertId,options,()=>{void chrome.runtime.lastError;});
          sendResponse({ok:true});
        });return true;
      }
      if(message?.type==="THURSDAY_GET_SESSION_STATUS"){
        const reply=session=>chrome.storage.local.get({thursdayOrbVisible:true},local=>sendResponse({ok:true,active:Boolean(session?.thursdaySessionActive),status:session?.thursdayVoiceStatus||"READY",orbVisible:local.thursdayOrbVisible!==false}));
        if(!sessionStore){reply({});return true;}
        sessionStore.get(["thursdaySessionActive","thursdayVoiceStatus"],reply);
        return true;
      }
      if(message?.type==="THURSDAY_SESSION_STATUS"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Session status must come from THURSDAY."});return;}
        const active=Boolean(message.active);
        const persist=sessionStore?new Promise(resolve=>sessionStore.set({thursdaySessionActive:active},resolve)):Promise.resolve();
        persist.then(()=>chrome.tabs.query({},tabs=>{
          (tabs||[]).filter(tab=>tab.id&&/^https?:/i.test(tab.url||""))
            .forEach(tab=>chrome.tabs.sendMessage(tab.id,{type:"THURSDAY_SESSION_STATE",active},()=>{void chrome.runtime.lastError;}));
          sendResponse({ok:true,active});
        }));return true;
      }
      if(message?.type==="THURSDAY_VOICE_STATUS"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Voice status must come from THURSDAY."});return;}
        const status=["READY","LISTENING","THINKING","READING","SPEAKING","CONNECTING"].includes(String(message.status||"").toUpperCase())?String(message.status).toUpperCase():"READY";
        const persist=sessionStore?new Promise(resolve=>sessionStore.set({thursdayVoiceStatus:status},resolve)):Promise.resolve();
        persist.then(()=>chrome.tabs.query({},tabs=>{
          (tabs||[]).filter(tab=>tab.id&&/^https?:/i.test(tab.url||""))
            .forEach(tab=>chrome.tabs.sendMessage(tab.id,{type:"THURSDAY_VOICE_STATUS",status},()=>{void chrome.runtime.lastError;}));
          sendResponse({ok:true,status});
        }));return true;
      }
      
            if(message?.type==="THURSDAY_INSPECT_ACTIVE_TAB"){
        if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Website inspection must be requested from THURSDAY."});return;}
        const inspect=tab=>{
          if(!tab?.id||!/^https?:/i.test(tab.url||"")||String(tab.url||"").startsWith(THURSDAY_ORIGIN)){
            sendResponse({ok:false,error:"No normal website tab is available to inspect. Open the website first."});return;
          }
          let origin;try{origin=new URL(tab.url).origin;}catch(_){sendResponse({ok:false,error:"The current tab URL is invalid."});return;}
          chrome.permissions.request({origins:[origin+"/*"]},granted=>{
            const denied=chrome.runtime.lastError?.message;
            if(denied||!granted){sendResponse({ok:false,error:denied||"Site permission was not granted for "+new URL(tab.url).hostname+"."});return;}
            chrome.scripting.executeScript({target:{tabId:tab.id},func:collectWebsiteInspection},results=>{
              const error=chrome.runtime.lastError?.message;
              const report=results?.[0]?.result||null;
              sendResponse(error||!report?{ok:false,error:error||"No website structure report was returned."}:{ok:true,report});
            });
          });
        };
        if(Number.isInteger(message.tabId)){
          chrome.tabs.get(message.tabId,tab=>{const error=chrome.runtime.lastError?.message;if(error)sendResponse({ok:false,error});else inspect(tab);});
        }else{
          chrome.tabs.query({currentWindow:true},tabs=>{
            const candidates=(tabs||[]).filter(tab=>tab?.id&&/^https?:/i.test(tab.url||"")&&!String(tab.url||"").startsWith(THURSDAY_ORIGIN)).sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0));
            inspect(candidates[0]);
          });
        }
        return true;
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