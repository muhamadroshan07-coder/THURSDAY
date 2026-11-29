(() => {
"use strict";
const $=id=>document.getElementById(id);
const KEY="thursday.ui.preferences.v1";
const defaults={theme:"dark",accent:"mint",sidebarCollapsed:false};
const accents={mint:{accent:"#76e8d8",soft:"rgba(118,232,216,.16)"},blue:{accent:"#8caeff",soft:"rgba(140,174,255,.16)"},violet:{accent:"#c1a2ff",soft:"rgba(193,162,255,.16)"},amber:{accent:"#f0c27b",soft:"rgba(240,194,123,.16)"}};
let prefs={...defaults,...read()};
function read(){try{return JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch{return {}}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}}
function apply(){
 document.documentElement.dataset.theme=prefs.theme;
 document.documentElement.style.setProperty("--premium-accent",accents[prefs.accent]?.accent||accents.mint.accent);
 document.documentElement.style.setProperty("--premium-accent-soft",accents[prefs.accent]?.soft||accents.mint.soft);
 document.body.classList.toggle("sidebar-collapsed",!!prefs.sidebarCollapsed);
 const toggle=$("sidebarToggle");if(toggle){toggle.setAttribute("aria-expanded",String(!prefs.sidebarCollapsed));toggle.setAttribute("aria-label",prefs.sidebarCollapsed?"Expand sidebar":"Collapse sidebar");toggle.title=prefs.sidebarCollapsed?"Expand sidebar":"Collapse sidebar";toggle.classList.toggle("active",!!prefs.sidebarCollapsed);toggle.querySelector("span").textContent=prefs.sidebarCollapsed?"Expand navigation":"Collapse navigation"}
 const theme=$("prefTheme"),accent=$("prefAccent");if(theme)theme.value=prefs.theme;if(accent)accent.value=prefs.accent;const sideSwitch=$("settingsSidebarToggle");if(sideSwitch){sideSwitch.setAttribute("aria-checked",String(!!prefs.sidebarCollapsed));sideSwitch.classList.toggle("active",!!prefs.sidebarCollapsed)}
 document.querySelectorAll("[data-theme-choice]").forEach(b=>b.classList.toggle("selected",b.dataset.themeChoice===prefs.theme));
}
const rail=document.querySelector(".rail"),brand=rail?.querySelector(".brand-lockup"),footer=rail?.querySelector(".rail-footer");
if(rail&&brand){
 const toggle=document.createElement("button");toggle.id="sidebarToggle";toggle.className="sidebar-toggle";toggle.type="button";toggle.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg><span>Collapse navigation</span>`;toggle.addEventListener("click",()=>{prefs.sidebarCollapsed=!prefs.sidebarCollapsed;save();apply()});
 brand.insertAdjacentElement("afterend",toggle);
}
if(footer){
 const settings=document.createElement("button");settings.type="button";settings.id="openSettings";settings.className="rail-settings";settings.innerHTML='<span aria-hidden="true">⚙</span><b>Settings</b>';settings.addEventListener("click",openSettings);footer.insertBefore(settings,footer.firstChild);
}
const modal=document.createElement("div");modal.className="settings-overlay";modal.id="settingsOverlay";modal.hidden=true;
modal.innerHTML='<section class="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settingsTitle"><header class="settings-head"><div><span class="overline">THURSDAY / PREFERENCES</span><h2 id="settingsTitle">Settings</h2><p>Make your workspace feel right.</p></div><button type="button" class="settings-close" id="closeSettings" aria-label="Close settings">×</button></header><div class="settings-body"><nav class="settings-tabs" aria-label="Settings sections"><button class="active" data-settings-tab="appearance">◐ <span>Appearance</span></button><button data-settings-tab="workspace">▤ <span>Workspace</span></button><button data-settings-tab="about">✧ <span>About</span></button></nav><div class="settings-content"><section data-settings-panel="appearance"><h3>Theme</h3><p>Choose how THURSDAY looks on this device.</p><div class="theme-choices"><button data-theme-choice="dark"><span class="theme-preview dark-preview"></span><b>Dark</b><small>Deep and focused</small></button><button data-theme-choice="light"><span class="theme-preview light-preview"></span><b>Light</b><small>Bright and clear</small></button><button data-theme-choice="system"><span class="theme-preview system-preview"></span><b>System</b><small>Follow your device</small></button></div><label class="settings-field"><span>Accent colour</span><select id="prefAccent"><option value="mint">Mint</option><option value="blue">Blue</option><option value="violet">Violet</option><option value="amber">Amber</option></select></label></section><section data-settings-panel="workspace" hidden><h3>Workspace</h3><p>Keep the interface arranged the way you prefer.</p><div class="settings-info-row"><span>Sidebar</span><button id="settingsSidebarToggle" type="button" class="settings-switch" role="switch" aria-checked="false"><span></span></button></div><div class="settings-info-row"><span>Spoken replies</span><button id="settingsSpeechToggle" type="button" class="settings-switch" role="switch" aria-checked="true"><span></span></button></div><div class="settings-note">Your appearance preferences are saved locally in this browser.</div></section><section data-settings-panel="about" hidden><h3>THURSDAY</h3><p>Personal intelligence workspace.</p><div class="settings-note">Website interface and local preferences. AI services and cloud connections are shown separately in Systems.</div></section></div></div></section>';
document.body.append(modal);
function openSettings(){modal.hidden=false;document.body.classList.add("settings-open");$("closeSettings").focus()}
function closeSettings(){modal.hidden=true;document.body.classList.remove("settings-open")}
$("closeSettings").addEventListener("click",closeSettings);
modal.addEventListener("click",e=>{if(e.target===modal)closeSettings()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.hidden)closeSettings()});
modal.querySelectorAll("[data-settings-tab]").forEach(b=>b.addEventListener("click",()=>{modal.querySelectorAll("[data-settings-tab]").forEach(x=>x.classList.toggle("active",x===b));modal.querySelectorAll("[data-settings-panel]").forEach(p=>p.hidden=p.dataset.settingsPanel!==b.dataset.settingsTab)}));
modal.querySelectorAll("[data-theme-choice]").forEach(b=>b.addEventListener("click",()=>{prefs.theme=b.dataset.themeChoice;save();apply()}));
$("prefAccent").addEventListener("change",e=>{prefs.accent=e.target.value;save();apply()});
$("settingsSidebarToggle").addEventListener("click",()=>{prefs.sidebarCollapsed=!prefs.sidebarCollapsed;save();apply()});
function syncSpeechSwitch(){const enabled=$("speakToggle")?.getAttribute("aria-checked")==="true";$("settingsSpeechToggle").setAttribute("aria-checked",String(enabled));$("settingsSpeechToggle").classList.toggle("active",enabled)}
$("settingsSpeechToggle").addEventListener("click",()=>{$("speakToggle")?.click();syncSpeechSwitch()});
$("speakToggle")?.addEventListener("click",()=>window.setTimeout(syncSpeechSwitch,0));
syncSpeechSwitch();
$("themeButton")?.addEventListener("click",openSettings);
apply();
})();