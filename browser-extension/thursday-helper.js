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
      window.addEventListener("message",event=>{
        if(event.source!==window||event.origin!==THURSDAY_ORIGIN)return;
        const message=event.data;
        if(!message||message.source!=="THURSDAY_PAGE")return;
        if(message.type==="OPEN_URL"){
          const requestId=String(message.requestId||"").slice(0,100);
          chrome.runtime.sendMessage({type:"THURSDAY_OPEN_URL",url:message.url,requestId},response=>{
            const runtimeError=chrome.runtime.lastError?.message||null;
            window.postMessage({source:"THURSDAY_EXTENSION",type:"OPEN_RESULT",requestId,ok:Boolean(response?.ok)&&!runtimeError,background:Boolean(response?.background),error:runtimeError||response?.error||null},THURSDAY_ORIGIN);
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
      if(message?.type!=="THURSDAY_OPEN_URL")return;
      if(!isThursdaySender(sender)){sendResponse({ok:false,error:"Request did not come from the THURSDAY website."});return;}
      try{
        const target=parsePublicHttpUrl(message.url);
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