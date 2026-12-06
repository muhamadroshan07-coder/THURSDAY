/* THURSDAY voice + hand workspace. No raw audio or voiceprint is stored. */
(() => {
"use strict";
if(window.__THURSDAY_HAND_SPACE__)return;
window.__THURSDAY_HAND_SPACE__=true;
const $=id=>document.getElementById(id);
const MEDIAPIPE_VERSION="0.10.14";
const VISION_URL="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@"+MEDIAPIPE_VERSION+"/vision_bundle.mjs";
const WASM_URL="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@"+MEDIAPIPE_VERSION+"/wasm";
const MODEL_URL="https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const WAKE_PATTERNS=[
 /\b(?:hey\s+)?thursday\b/i,
 /\bwake\s+up\s+thursday\b/i,
 /\bhey\s+buddy(?:\s+thursday)?\b/i,
 /\bmy\s+buddy\s+thursday\b/i,
 /\bindri\s+thursday\b/i,
 /\bthursday\s+(?:wake\s+up|are\s+you\s+there)\b/i
];
let panel=null,standby=null,stream=null,recognition=null,cameraStarting=false,cameraStartGeneration=0,lastHandDetectAt=0;
let voiceActive=false,voiceStarting=false,cameraStream=null,cameraVideo=null,landmarker=null,handRaf=0,visionPromise=null,lastHandVideoTs=-1;
let activeTab="assistant",handPinching=false,handGesture=null,smoothedHand=null;
let wireMode=false,wireStartPart=null,selectedStudyContext=null,studyRows=[],studyProfile={classLevel:"Class 9",board:"CBSE",transitionMonth:"January 2027",dailyTargetMinutes:60};
let space=null,spaceReady=false,spaceParts=[],spaceSelected=null,spacePointer=null,spaceDrag=false,spaceLoadPromise=null,twoHandGesture=null,spaceOrbit=null;
let lastSpaceHit=null,inspectionPanel=null,inspectionPreview=null,particleHologramEnabled=false,particleBudgetRemaining=26000;
const assemblyGesture={sinceFists:0,armed:false,openSince:0,lastSeen:0,consumeUntil:0};
let strokes=[],currentStroke=null,stickyNotes=[],activeStickyNoteKey=null;
const PROJECT_PREFIX="create-space:";
const HANDWRITING_KEY="handwriting:board";
function appendChat(kind,text){
 const box=$("thursdaySideChat");if(!box||!text)return null;
 const row=document.createElement("div");row.className="thursday-side-message "+kind;
 const label=document.createElement("span");label.className="thursday-side-message-label";label.textContent=kind==="user"?"YOU":"THURSDAY";
 const body=document.createElement("p");body.textContent=String(text);
 row.append(label,body);box.append(row);box.scrollTop=box.scrollHeight;return row;
}
function build(){
 standby=document.createElement("section");standby.id="thursdayStandby";standby.className="thursday-standby";
 standby.innerHTML='<canvas id="thursdayStarfield" aria-hidden="true"></canvas><div class="thursday-standby-topline"><div class="thursday-standby-brand"><span class="thursday-standby-mark">T</span><span>THURSDAY</span></div><div class="thursday-standby-online"><i></i><span>ONLINE</span></div></div><button id="thursdayCentreOrb" class="thursday-centre-orb" type="button" aria-label="Activate THURSDAY voice assistant" title="Activate THURSDAY"><canvas id="thursdayOrbCanvas" class="thursday-orb-canvas" aria-hidden="true"></canvas><span class="thursday-orb-aura"></span><span class="thursday-orb-ring thursday-orb-ring-one"></span><span class="thursday-orb-ring thursday-orb-ring-two"></span><span class="thursday-orb-core"><span class="thursday-orb-core-light"></span><span class="thursday-orb-center-label" id="thursdayOrbCenterLabel">THURSDAY</span></span><span class="thursday-orb-glint"></span><svg class="jarvis-orbit-svg" viewBox="0 0 240 240" aria-hidden="true"><defs><linearGradient id="thursdayArcGradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6cb8e8" stop-opacity="0.12"/><stop offset=".5" stop-color="#c9edff" stop-opacity=".92"/><stop offset="1" stop-color="#398dd0" stop-opacity=".16"/></linearGradient></defs><circle class="jarvis-orbit-ticks" cx="120" cy="120" r="111" stroke-dasharray="0.8 10.5"/><circle class="jarvis-orbit-ticks" cx="120" cy="120" r="99" stroke-dasharray="0.75 17" opacity=".35"/><circle class="jarvis-orbit-arc arc-a" cx="120" cy="120" r="82"/><circle class="jarvis-orbit-arc arc-b" cx="120" cy="120" r="59"/><circle class="jarvis-orbit-arc arc-c" cx="120" cy="120" r="69"/><g class="jarvis-orbit-dots"><circle cx="15" cy="120" r="1.4"/><circle cx="225" cy="120" r="1.2"/><circle cx="120" cy="15" r="1.1"/><circle cx="120" cy="225" r="1.3"/></g></svg></button><div class="thursday-standby-state" id="thursdayStandbyState">STANDING BY</div><button id="thursdayEnableVoice" type="button" hidden>ENABLE VOICE</button><div class="thursday-standby-hint" id="thursdayStandbyHint">VOICE READY · SAY “HEY THURSDAY” OR DOUBLE-CLAP</div>';
 panel=document.createElement("aside");panel.id="thursdayHandPanel";panel.className="thursday-hand-panel";panel.hidden=true;panel.setAttribute("aria-label","THURSDAY side panel");
 panel.innerHTML=
 '<header class="thursday-hand-titlebar" id="thursdayHandTitlebar"><div class="thursday-hand-brand"><i></i><span><b>THURSDAY</b><small>PERSONAL INTERFACE / LIVE</small></span></div><div class="thursday-hand-title-actions"><span id="thursdayVoiceIndicator">VOICE OFF</span><button id="thursdayVoiceToggle" type="button" title="Mute or resume voice">MIC</button><button id="thursdayHandClose" type="button" aria-label="Close side panel">×</button></div></header>'+
 '<nav class="thursday-hand-tabs" aria-label="THURSDAY workspaces"><button data-hand-tab="calendar" type="button">CALENDAR</button><a class="thursday-hand-tab-link" href="static/technical-studio.html" title="Machine Learning, Deep Learning and Reverse Engineering">TECH STUDIO</a><button data-hand-tab="cyber" type="button">CYBER DEFENCE</button><button class="active" data-hand-tab="assistant" type="button">ASSISTANT</button><button data-hand-tab="creator" type="button">CREATOR</button><button data-hand-tab="disk" type="button">DISK</button><button data-hand-tab="study" type="button">STUDY</button><button data-hand-tab="history" type="button">HISTORY</button><button data-hand-tab="hands" type="button">HANDS</button><button data-hand-tab="write" type="button">WRITE</button></nav>'+
 '<section class="thursday-hand-pane" data-hand-pane="assistant"><div class="thursday-side-chat" id="thursdaySideChat"><div class="thursday-side-message assistant"><span class="thursday-side-message-label">THURSDAY</span><p>I am ready. Say “open creator”, or tell me what you would like to work on.</p></div></div><form id="thursdaySideForm" class="thursday-side-composer"><input id="thursdaySideInput" maxlength="4000" autocomplete="off" placeholder="Speak or type to THURSDAY…" aria-label="Message THURSDAY"><button type="submit">SEND</button></form></section>'+
 '<section class="thursday-hand-pane" data-hand-pane="hands" hidden><div class="thursday-hand-status"><i id="thursdayHandDot"></i><span id="thursdayHandState">CAMERA OFF · READY</span></div><div class="thursday-hand-preview" id="thursdayHandPreview"><video id="thursdayHandVideo" muted playsinline autoplay></video><canvas id="thursdayHandOverlay" aria-hidden="true"></canvas><span id="thursdayHandPlaceholder">CAMERA PREVIEW</span><span class="thursday-hand-count" id="thursdayHandCount">0 / 2 HANDS</span></div><div class="thursday-hand-buttons"><button id="thursdayHandStart" type="button">ENABLE HAND TRACKING</button><button id="thursdayHandStop" type="button" disabled>STOP CAMERA</button></div><div class="thursday-hand-help"><b>PINCH + DRAG</b><span>Grab and move the floating side panel or a 3D component</span><b>QUICK PINCH</b><span>Select a component or interact with a panel control</span><b>DOUBLE CLAP</b><span>Open the side panel when voice controls are active</span></div><p class="thursday-hand-note">Hand landmarks are processed in this browser. Video frames are not uploaded or saved.</p></section>'+
 '<section class="thursday-hand-pane" data-hand-pane="write" hidden><div class="thursday-hand-status">HANDWRITING / WHITEBOARD</div><p class="thursday-hand-note">Use your mouse, trackpad, or pinch your index finger to write. Save strokes to your THURSDAY Supabase workspace.</p><canvas id="thursdayHandCanvas" width="1200" height="720" aria-label="Handwriting canvas"></canvas><div class="thursday-hand-buttons"><button id="thursdayHandSave" type="button">SAVE TO SUPABASE</button><button id="thursdayHandClear" type="button">CLEAR</button></div><p class="thursday-hand-note" id="thursdayWritingStatus">NOT SAVED ON THIS DEVICE</p></section>'+
 '<section class="thursday-hand-pane thursday-disk-pane" data-hand-pane="disk" hidden><div class="thursday-create-head"><div><span class="thursday-create-kicker">HOLOGRAPHIC DISK / LOCAL + WEB VISUALS</span><h2>HOLOGRAPHIC DISK</h2><p>Browse your chosen Mac folder or search for a public image and project it onto the holographic display.</p></div></div><div class="thursday-disk-toolbar"><button id="thursdayDiskChoose" type="button">CHOOSE FOLDER</button><button id="thursdayDiskRefresh" type="button" disabled>REFRESH</button><input id="thursdayDiskImageSearch" type="search" maxlength="180" placeholder="Search images · V8 engine, aircraft, robot…"><button id="thursdayDiskImageSearchButton" type="button">SEARCH WEB</button><button id="thursdayDiskFullscreen" type="button">FULL SCREEN</button><span id="thursdayDiskStatus">READY · CHOOSE A FOLDER OR SEARCH ONLINE</span></div><div class="thursday-disk-breadcrumb" id="thursdayDiskBreadcrumb">LOCAL DEVICE / WEB IMAGE LIBRARY</div><div class="thursday-disk-layout"><aside class="thursday-disk-sidebar"><div class="thursday-disk-sidebar-title">LOCAL FILES</div><div class="thursday-disk-list" id="thursdayDiskList"><p class="thursday-hand-note">Choose a folder to browse its files.</p></div><div class="thursday-disk-sidebar-title thursday-disk-web-title">WEB IMAGE RESULTS</div><div class="thursday-disk-image-results" id="thursdayDiskImageResults"><p class="thursday-hand-note">Search for an engine, machine, vehicle or any other visual reference.</p></div></aside><section class="thursday-disk-preview" id="thursdayDiskPreview"><div class="thursday-disk-hologram" id="thursdayDiskHologram" role="group" aria-label="Holographic image display"><div class="thursday-disk-hologram-grid" aria-hidden="true"></div><div class="thursday-disk-hologram-scan" aria-hidden="true"></div><div class="thursday-disk-hologram-empty" id="thursdayDiskHologramEmpty"><span>THURSDAY / VISUAL PROJECTION</span><strong>HOLOGRAM STANDBY</strong><p>Search “V8 engine” to bring a reference image onto this display.</p></div><img id="thursdayDiskHologramImage" alt="Selected holographic image" hidden><div class="thursday-disk-hologram-caption"><span id="thursdayDiskImageMeta">NO IMAGE SELECTED</span><div><a id="thursdayDiskOpenSource" href="#" target="_blank" rel="noopener noreferrer" hidden>OPEN SOURCE ↗</a><button id="thursdayDiskAddToCreator" type="button" disabled>ADD TO CREATOR</button></div></div><span class="thursday-disk-hologram-corner">HOLOGRAPHIC VISUAL / IMAGE REFERENCE</span></div></section></div><p class="thursday-hand-note">Online images remain linked to their source. Check the image source usage terms before publishing or reusing its image. Local folder access is limited to the folder you choose.</p></section>'+
 '<section class="thursday-hand-pane thursday-cyber-pane" data-hand-pane="cyber" hidden><div class="thursday-create-head"><div><span class="thursday-create-kicker">AUTHORIZED REVIEW / LOCAL-ONLY ANALYSIS</span><h2>CYBER DEFENCE</h2><p>Review source code you own, understand common security risks, and build a practical remediation checklist.</p></div><span class="thursday-cyber-local-badge"><i></i> LOCAL ANALYSIS</span></div><div class="thursday-cyber-scope"><strong>AUTHORIZED SCOPE</strong><span>Only review code you own or have explicit permission to assess. This tool analyses source text in this browser only. It does not probe live websites, devices or networks, and it does not upload your code.</span></div><div class="thursday-cyber-metrics"><article><small>ANALYSIS MODE</small><b>STATIC SOURCE REVIEW</b><span>No network requests</span></article><article><small>INPUT LIMIT</small><b>1 MB</b><span>Text files only</span></article><article><small>REPORT</small><b>LOCAL EXPORT</b><span>Findings and fixes</span></article></div><div class="thursday-cyber-editor-head"><label for="thursdayCyberCode">SOURCE CODE / CONFIGURATION</label><span id="thursdayCyberInputMeta">0 characters · stays in this tab</span></div><textarea id="thursdayCyberCode" class="thursday-cyber-code" maxlength="1000000" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Paste JavaScript, Python, HTML, CSS, SQL or configuration text here…"></textarea><div class="thursday-cyber-actions"><label class="thursday-cyber-upload">OPEN LOCAL FILE<input id="thursdayCyberFile" type="file" accept=".js,.mjs,.cjs,.ts,.tsx,.jsx,.py,.html,.htm,.css,.json,.yml,.yaml,.sql,.txt,.md,.env.example"></label><button id="thursdayCyberDemo" type="button">LOAD SAFE DEMO</button><button id="thursdayCyberScan" type="button" class="primary">ANALYSE SOURCE</button><button id="thursdayCyberClear" type="button">CLEAR</button></div><p class="thursday-cyber-status" id="thursdayCyberStatus" role="status" aria-live="polite">READY · NO SOURCE ANALYSED</p><div class="thursday-cyber-results" id="thursdayCyberResults"><div class="thursday-cyber-empty"><span>◎</span><strong>Security findings will appear here</strong><p>Run a local source review to see rule matches, line numbers and recommended fixes.</p></div></div><div class="thursday-cyber-report-actions"><span id="thursdayCyberReportHint">Reports include rule names and remediation guidance, never source-code excerpts.</span><button id="thursdayCyberExport" type="button" disabled>EXPORT FINDINGS</button></div><div class="thursday-cyber-learning"><div class="thursday-cyber-learning-head"><span class="thursday-create-kicker">LEARN / DEFENSIVE SECURITY BASICS</span><h3>Build secure habits</h3><p>Use these principles when building websites, APIs and personal projects.</p></div><div class="thursday-cyber-learning-grid"><article><b>01 · SECRET MANAGEMENT</b><p>Keep API keys and passwords out of browser code and Git history. Store server credentials in protected environment variables, rotate exposed secrets, and never share them in screenshots or logs.</p></article><article><b>02 · SAFE OUTPUT</b><p>Treat user input as untrusted. Prefer textContent and context-aware output encoding instead of inserting raw strings as HTML.</p></article><article><b>03 · DATABASE QUERIES</b><p>Use parameterized queries and the database client’s safe query builder. Do not build SQL by joining untrusted input into query strings.</p></article><article><b>04 · TRANSPORT + TLS</b><p>Use HTTPS for external services and keep certificate verification enabled. Do not disable TLS checks to silence connection errors.</p></article><article><b>05 · AUTHENTICATION</b><p>Enforce authorization on the server for every protected operation. A hidden button or client-side route is not access control.</p></article><article><b>06 · DEPENDENCIES</b><p>Keep packages updated, remove unused dependencies, review security advisories, and pin or lock dependency versions for repeatable builds.</p></article></div><p class="thursday-hand-note">A static source review is a starting point, not a security certification. Confirm important findings with code review, tests and a qualified security professional.</p></div><section class="thursday-cyber-limitations" aria-labelledby="thursdayCyberLimitationsTitle"><div class="thursday-cyber-limitations-head"><span class="thursday-create-kicker">CURRENT CAPABILITIES / IMPORTANT LIMITS</span><h3 id="thursdayCyberLimitationsTitle">What this version does not do</h3></div><ul><li>Test whether a live website is vulnerable.</li><li>Scan Wi-Fi networks or connected devices.</li><li>Perform penetration testing.</li><li>Detect every security vulnerability.</li><li>Certify that an application is secure.</li></ul><p>What we have built is the first version of a defensive cybersecurity workspace. It can inspect source code for selected risky patterns and teach you how to fix them. It is not yet a complete cybersecurity platform.</p></section></section>'+
 '<section class="thursday-hand-pane thursday-create-pane" data-hand-pane="creator" hidden><div class="thursday-create-head"><div><span class="thursday-create-kicker">THURSDAY LAB / UNIFIED 3D PROJECTION</span><h2>HOLOGRAM DISPLAY</h2><p>Mechanical and electronic models share one floating 3D space.</p></div><input id="thursdayProjectTitle" maxlength="80" value="Untitled prototype" aria-label="Project name"></div><div class="thursday-create-stage"><canvas id="thursdayCreateCanvas" aria-label="Unified floating hologram display for all 3D components"></canvas><div class="thursday-create-overlay"><span id="thursdayCreateStatus">INITIALISING 3D ENGINE…</span><span id="thursdayCreatorCameraStatus">CAMERA WAITING</span><div class="thursday-create-camera-controls"><button id="thursdayCreatorCameraStart" type="button">ENABLE CAMERA</button><button id="thursdayCreatorCameraStop" type="button" hidden>STOP CAMERA</button><button id="thursdayZoomOut" type="button" aria-label="Zoom out">−</button><button id="thursdayZoomIn" type="button" aria-label="Zoom in">＋</button><button id="thursdayResetView" type="button">RESET VIEW</button></div></div></div><div class="thursday-component-drawer" id="thursdayComponentDrawer" hidden><div class="thursday-component-drawer-head"><strong>COMPONENT LIBRARY / ADD TO SCENE</strong><button type="button" id="thursdayComponentDrawerClose" aria-label="Close component library">×</button></div><div class="thursday-create-palette"><button type="button" data-add-part="esp32">＋ ESP32</button><button type="button" data-add-part="mcu">＋ MCU</button><button type="button" data-add-part="sensor">＋ SENSOR</button><button type="button" data-add-part="led">＋ LED</button><button type="button" data-add-part="oled">＋ OLED</button><button type="button" data-add-part="servo">＋ SERVO</button><button type="button" data-add-part="battery">＋ BATTERY</button><button type="button" data-add-part="distance">＋ DISTANCE</button><button type="button" data-add-part="temperature">＋ TEMP</button><button type="button" data-add-part="humidity">＋ HUMIDITY</button><button type="button" data-add-part="motion">＋ MOTION</button><button type="button" data-add-part="light">＋ LIGHT</button><button type="button" data-add-part="buzzer">＋ BUZZER</button><button type="button" data-add-part="button">＋ BUTTON</button><button type="button" data-add-part="breadboard">＋ BREADBOARD</button><button type="button" data-add-part="cube">＋ CUBE</button><button type="button" data-add-part="sphere">＋ SPHERE</button><button type="button" data-add-part="cylinder">＋ CYLINDER</button><button type="button" data-add-part="torus">＋ TORUS</button><button type="button" data-add-part="cone">＋ CONE</button><button type="button" data-add-part="car-model">＋ CAR MODEL</button><button type="button" data-add-part="car-chassis">＋ CHASSIS</button><button type="button" data-add-part="v8-engine">＋ V8 ENGINE</button><button type="button" data-add-part="transmission">＋ TRANSMISSION</button><button type="button" data-add-part="jet-engine">＋ TURBOFAN</button><button type="button" data-add-part="gearbox">＋ GEARBOX</button><button type="button" data-add-part="hydraulic-actuator">＋ ACTUATOR</button><button type="button" data-add-part="gyroscope">＋ GYROSCOPE</button><button type="button" data-add-part="radiator">＋ RADIATOR</button><button type="button" data-add-part="armor-panel">＋ ARMOR PANEL</button></div><div class="thursday-component-catalog"><label for="thursdayComponentSearch">COMPONENT LIBRARY · SEARCH ALL CATEGORIES</label><input id="thursdayComponentSearch" type="search" placeholder="Search Arduino, resistor, capacitor, sensor, display…"><div id="thursdayComponentResults" class="thursday-component-results" aria-live="polite"></div><div class="thursday-asset-import"><label for="thursdayAssetSearch">WEB 3D ASSET SEARCH</label><div class="thursday-asset-search-row"><input id="thursdayAssetSearch" type="search" maxlength="180" placeholder="Search a car, engine, robot, satellite, circuit board…"><button id="thursdayAssetSearchButton" type="button">SEARCH WEB</button></div><div id="thursdayAssetResults" class="thursday-asset-results" aria-live="polite">Search for a downloadable GLB model or import a file from your Mac.</div><label class="thursday-local-model-label" for="thursdayLocalModelInput">IMPORT A LOCAL 3D MODEL · GLB</label><input id="thursdayLocalModelInput" type="file" accept=".glb,model/gltf-binary"><small>GLB only for now · model remains in this browser until you save your project</small></div><p>Library parts are visual learning models. Check datasheets and exact part numbers before building a real circuit.</p></div></div><div class="thursday-create-toolbar"><span id="thursdayPartCount">0 COMPONENTS</span><button id="thursdayOpenComponents" type="button" aria-expanded="false">＋ COMPONENTS</button><button id="thursdayMechanicalGuideToggle" type="button" aria-pressed="false">MECHANICAL GUIDE</button><button id="thursdayParticleHologram" type="button" aria-pressed="false">PARTICLE HOLOGRAM: OFF</button><button id="thursdayHologramRelink" type="button">LINK ALL MODELS</button><button id="thursdayWireMode" type="button" aria-pressed="false">WIRE MODE: OFF</button><button id="thursdayDeletePart" type="button" disabled>REMOVE SELECTED</button><button id="thursdayCreatorFullscreen" type="button" aria-pressed="true">EXIT FULL SCREEN</button><button id="thursdayLoadProjects" type="button">MY PROJECTS</button><button id="thursdaySaveProject" type="button">SAVE TO SUPABASE</button></div><aside class="thursday-creator-guide" aria-label="Creator interaction guide"><div class="thursday-creator-guide-head"><span>QUICK CONTROLS</span><strong>INTERACTION GUIDE</strong></div><div class="thursday-creator-guide-grid"><div><b>MOUSE</b><span>Scroll · zoom</span><span>Right / middle drag · orbit</span><span>Left drag · move / pan</span></div><div><b>HAND GESTURES</b><span>One-hand pinch + move · rotate model</span><span>Two pinches · move / scale / rotate</span><span>Two fists → open palms · explode / assemble</span><span>Quick pinch on a part · view its details in the HUD</span></div></div><p>Automatic cyan arcs join every model in this hologram as visual links only; they do not represent real electrical wiring or mechanical compatibility. Use WIRE MODE for individual conceptual circuit links and verify any real design against datasheets.</p><div id="thursdayWireStatus" role="status">WIRE MODE OFF · SELECT PARTS TO DESIGN</div></aside><div class="thursday-project-list" id="thursdayProjectList" hidden></div><p class="thursday-hand-note" id="thursdayProjectStatus">PROJECTS ARE SAVED TO SUPABASE, NOT LOCAL DEVICE STORAGE</p></section>'+
 '<section class="thursday-hand-pane thursday-study-pane" data-hand-pane="study" hidden><div class="thursday-create-head"><div><span class="thursday-create-kicker">ACADEMIC TRACKER / DAILY REVISION</span><h2>STUDY COMMAND</h2><p>Class 9 now · prepare for Class 10 from January. Add the exact chapters your teachers cover and build your daily revision plan.</p></div></div><form id="thursdayStudyProfileForm" class="thursday-study-profile"><label>Current class<input id="thursdayStudyClass" maxlength="30" value="Class 9"></label><label>Board<select id="thursdayStudyBoard"><option value="CBSE" selected>CBSE</option><option value="ICSE">ICSE</option><option value="State Board">State Board</option><option value="Other">Other</option></select></label><label>Class 10 transition<input id="thursdayStudyTransition" maxlength="30" value="January 2027"></label><label>Daily target (minutes)<input id="thursdayStudyDailyTarget" type="number" min="15" max="360" step="5" value="60"></label><button type="submit">SAVE STUDY PLAN</button></form><form id="thursdayStudyForm" class="thursday-study-form"><label>Subject<input id="thursdayStudySubject" maxlength="80" placeholder="e.g. Mathematics" required></label><label>Chapter / unit<input id="thursdayStudyChapter" maxlength="120" placeholder="e.g. Polynomials"></label><label>Lesson / exact topic<input id="thursdayStudyLesson" maxlength="140" placeholder="e.g. Remainder theorem" required></label><label>Revision due date<input id="thursdayStudyDueDate" type="date"></label><label>Planned minutes<input id="thursdayStudyMinutes" type="number" min="5" max="300" step="5" value="30"></label><label class="thursday-study-wide">Teacher notes / exercise numbers<textarea id="thursdayStudyNotes" rows="2" maxlength="1200" placeholder="Add textbook name, exercise, teacher notes or the lesson order."></textarea></label><button type="submit">ADD LESSON TO TRACKER</button></form><div class="thursday-study-summary" id="thursdayStudySummary">LOADING YOUR STUDY PROGRESS…</div><div class="thursday-study-list" id="thursdayStudyList"></div><form id="thursdayStudySessionForm" class="thursday-study-session-form"><label>Log a study session<select id="thursdayStudySessionLesson"><option value="">General study session</option></select></label><label>Minutes<input id="thursdayStudySessionMinutes" type="number" min="5" max="300" step="5" value="30"></label><label>What did you complete?<input id="thursdayStudySessionReflection" maxlength="250" placeholder="e.g. solved exercise 4.2"></label><button type="submit">LOG STUDY SESSION</button></form><div class="thursday-study-session-list" id="thursdayStudySessions"></div><div class="thursday-study-assistant"><span>LESSON RESEARCH / FORMULAS / PRACTICE</span><p>Select a lesson and ask THURSDAY to teach it, build a sourced formula sheet or quiz you.</p><p class="thursday-hand-note" id="thursdayStudyStatus">YOUR LESSONS AND PROGRESS SYNC TO YOUR PRIVATE SUPABASE WORKSPACE</p></div></section>'+
 '<section class="thursday-hand-pane thursday-calendar-pane" data-hand-pane="calendar" hidden><div class="thursday-create-head"><div><span class="thursday-create-kicker">PERSONAL TIME / SCHEDULE</span><h2>CALENDAR</h2><p>Your upcoming events and study blocks.</p></div><button id="thursdayOpenCalendar" type="button">OPEN FULL CALENDAR</button></div><div class="thursday-study-list" id="thursdayMiniCalendar">LOADING CALENDAR…</div><p class="thursday-hand-note" id="thursdayMiniCalendarStatus">CALENDAR EVENTS SYNC FROM SUPABASE</p></section>'+
 '<section class="thursday-hand-pane thursday-history-pane" data-hand-pane="history" hidden><div class="thursday-create-head"><div><span class="thursday-create-kicker">PRIVATE / CLOUD ARCHIVE</span><h2>CHAT HISTORY</h2><p>Past conversations stored in your THURSDAY Supabase project.</p></div><button id="thursdayRefreshHistory" type="button">REFRESH</button></div><div class="thursday-study-list" id="thursdayHistoryList">Unlock your private workspace to view saved conversations.</div><div class="thursday-history-messages" id="thursdayHistoryMessages" hidden></div><p class="thursday-hand-note" id="thursdayHistoryStatus">PRIVATE HISTORY REQUIRES YOUR THURSDAY PRIVATE SESSION</p></section>'+
 '<footer class="thursday-hand-footer"><span>THURSDAY / PERSONAL INTELLIGENCE</span><span id="thursdayHandPrivacy">NO VOICE PROFILE SAVED · CAMERA OFF</span></footer>';
 const notesTab=document.createElement("button");notesTab.type="button";notesTab.dataset.handTab="notes";notesTab.textContent="NOTES";
 panel.querySelector('[data-hand-tab="disk"]')?.after(notesTab);
 const notesPane=document.createElement("section");notesPane.className="thursday-hand-pane thursday-notes-pane";notesPane.dataset.handPane="notes";notesPane.hidden=true;
 notesPane.innerHTML='<div class="thursday-create-head"><div><span class="thursday-create-kicker">PERSONAL KNOWLEDGE / PRIVATE WORKSPACE</span><h2>NOTES</h2><p>Write ideas, class notes, plans and reminders. Save them to your private THURSDAY workspace.</p></div><span class="thursday-notes-live">PRIVATE NOTES / CLOUD SYNC</span></div><div class="thursday-notes-layout"><aside class="thursday-notes-library"><div class="thursday-notes-section-label">YOUR NOTEBOOK</div><div id="thursdayNotesList" class="thursday-notes-list" aria-live="polite"><p>Loading your notes…</p></div></aside><form id="thursdayNotesForm" class="thursday-notes-editor"><div class="thursday-notes-editor-head"><span>HOLOGRAPHIC NOTE EDITOR</span><span id="thursdayNoteUpdated">NEW NOTE</span></div><label class="thursday-note-title-label" for="thursdayNoteTitle">NOTE TITLE<input id="thursdayNoteTitle" maxlength="120" placeholder="Give this note a title" autocomplete="off"></label><label class="thursday-note-body-label" for="thursdayNoteBody">YOUR NOTES<textarea id="thursdayNoteBody" rows="12" maxlength="20000" placeholder="Start writing…"></textarea></label><div class="thursday-notes-editor-actions"><span id="thursdayNotesStatus" role="status">NOT SAVED YET</span><div><button id="thursdayNewNote" type="button">＋ NEW NOTE</button><button id="thursdaySaveNote" type="submit">SAVE NOTE ↗</button></div></div></form></div>';
 panel.querySelector(".thursday-hand-footer")?.before(notesPane);
 const voiceCaption=document.createElement("div");voiceCaption.id="thursdayVoiceCaption";voiceCaption.className="thursday-voice-caption";voiceCaption.hidden=true;voiceCaption.setAttribute("role","status");voiceCaption.setAttribute("aria-live","polite");
 panel.append(voiceCaption);
 const cursor=document.createElement("div");cursor.id="thursdayHandCursor";cursor.className="thursday-hand-cursor";
 standby.hidden=true;
 document.body.append(standby,panel,cursor);
 inspectionPanel=document.createElement("section");
 inspectionPanel.id="thursdayComponentInspection";
 inspectionPanel.className="thursday-component-inspection";
 inspectionPanel.hidden=true;
 inspectionPanel.setAttribute("role","dialog");
 inspectionPanel.setAttribute("aria-modal","true");
 inspectionPanel.setAttribute("aria-labelledby","thursdayInspectionTitle");
 inspectionPanel.innerHTML='<div class="thursday-inspection-shell"><header class="thursday-inspection-header"><div><span class="thursday-inspection-kicker">THURSDAY / COMPONENT ANALYSIS</span><h2 id="thursdayInspectionTitle">COMPONENT INSPECTION</h2><p id="thursdayInspectionSubtitle">Selected 3D component</p></div><button id="thursdayInspectionClose" type="button" aria-label="Close component inspection">×</button></header><div class="thursday-inspection-content"><aside class="thursday-inspection-details"><span class="thursday-inspection-kicker">TECHNICAL SUMMARY</span><div id="thursdayInspectionFacts" class="thursday-inspection-facts"></div><p id="thursdayInspectionDescription" class="thursday-inspection-description"></p><p class="thursday-inspection-caveat">Dimensions shown here are scene-space estimates for this visual model, not manufacturer specifications or verified engineering measurements.</p><div id="thursdayInspectionStatus" class="thursday-inspection-status" role="status">MODEL READY</div></aside></div></div>';
 document.body.append(inspectionPanel);
 $("thursdayInspectionClose").addEventListener("click",closeComponentInspection);
 const globalVoice=document.createElement("button");
 globalVoice.id="thursdayGlobalVoice";globalVoice.type="button";globalVoice.className="thursday-global-voice";
 globalVoice.setAttribute("aria-label","Talk to THURSDAY from any tab");globalVoice.setAttribute("aria-pressed","false");
 globalVoice.title="Talk to THURSDAY from any tab";
 globalVoice.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18.2"/><path d="M5.8 24h36.4M24 5.8c5.1 5 7.7 11.1 7.7 18.2S29.1 37.2 24 42.2C18.9 37.2 16.3 31.1 16.3 24S18.9 10.8 24 5.8Z"/><path d="M10.7 14.1c3.7 2.8 8.2 4.2 13.3 4.2s9.6-1.4 13.3-4.2M10.7 33.9c3.7-2.8 8.2-4.2 13.3-4.2s9.6 1.4 13.3 4.2"/></svg><span class="thursday-global-voice-pulse"></span><span class="thursday-global-voice-label">VOICE</span>';
 document.body.append(globalVoice);
 globalVoice.addEventListener("click",async()=>{
  openPanel();
  if(window.THURSDAY_VOICE?.toggle)await window.THURSDAY_VOICE.toggle();
  else await startVoice();
  syncVoiceUi();
 });

 $("thursdayEnableVoice").addEventListener("click",startVoice);
  $("thursdayCentreOrb").addEventListener("click",()=>{
   // Always reveal a usable assistant first. Microphone permission must never
   // be a prerequisite for opening the chat or using its text composer.
   if(panel.hidden){
    openPanel();
    showTab("assistant");
    window.requestAnimationFrame(()=> $("thursdaySideInput")?.focus({preventScroll:true}));
    if(!voiceActive) startVoice();
    return;
   }
   closePanel();
  });
 $("thursdayVoiceToggle").addEventListener("click",async()=>{if(window.THURSDAY_VOICE?.toggle)await window.THURSDAY_VOICE.toggle();else await startVoice();syncVoiceUi();});
 $("thursdayHandClose").addEventListener("click",closePanel);
 $("thursdayStudyProfileForm").addEventListener("submit",event=>{event.preventDefault();saveStudyProfile();});
 $("thursdayStudyForm").addEventListener("submit",addStudyLesson);
 $("thursdayStudySessionForm").addEventListener("submit",addStudySession);
 $("thursdayOpenCalendar").addEventListener("click",()=>window.THURSDAY_CALENDAR?.open?.());
 $("thursdayRefreshHistory").addEventListener("click",loadHistory);
 $("thursdayHandStart").addEventListener("click",startCamera);
 $("thursdayCreatorCameraStart").addEventListener("click",startCamera);
 $("thursdayCreatorCameraStop").addEventListener("click",stopCamera);
 $("thursdayZoomIn").addEventListener("click",()=>zoomSpace(.82));
 $("thursdayZoomOut").addEventListener("click",()=>zoomSpace(1.22));
 $("thursdayResetView").addEventListener("click",resetSpaceView);
 $("thursdayHandStop").addEventListener("click",stopCamera);
 $("thursdayHandClear").addEventListener("click",clearWriting);
 $("thursdayHandSave").addEventListener("click",saveWriting);
 $("thursdayNewNote")?.addEventListener("click",startNewStickyNote);
 $("thursdayNotesForm")?.addEventListener("submit",saveStickyNote);
 $("thursdaySaveProject").addEventListener("click",saveProject);
 $("thursdayOpenComponents").addEventListener("click",()=>toggleComponentDrawer());
 $("thursdayComponentDrawerClose").addEventListener("click",()=>toggleComponentDrawer(false));
 $("thursdayDeletePart").addEventListener("click",removeSelectedPart);
 $("thursdayWireMode")?.addEventListener("click",toggleWireMode);
 $("thursdayCreatorFullscreen").addEventListener("click",toggleCreatorFullscreen);
 $("thursdayDiskFullscreen")?.addEventListener("click",toggleWebsiteFullscreen);
 $("thursdayDiskImageSearchButton")?.addEventListener("click",searchDiskImages);
 $("thursdayDiskImageSearch")?.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();searchDiskImages();}});
 $("thursdayDiskAddToCreator")?.addEventListener("click",()=>{if(activeDiskImage)showVisualSearchResults([activeDiskImage],"NO IMAGE SELECTED");});
 $("thursdayParticleHologram")?.addEventListener("click",()=>setParticleHologramMode(!particleHologramEnabled));
  $("thursdayHologramRelink")?.addEventListener("click",()=>{rebuildHologramNetwork();setCreateStatus("ALL MODELS LINKED IN THE SHARED HOLOGRAM · VISUAL ONLY");});
 $("thursdayMechanicalGuideToggle")?.addEventListener("click",()=>{
  const pane=document.querySelector('[data-hand-pane="creator"]');
  const open=pane?.classList.toggle("mechanical-guide-open");
  const guide=pane?.querySelector("#thursdayMechanicalLab");
  if(guide)guide.style.setProperty("display",open?"flex":"none","important");
  const button=$("thursdayMechanicalGuideToggle");
  if(button){button.textContent=open?"CLOSE GUIDE":"MECHANICAL GUIDE";button.setAttribute("aria-pressed",String(Boolean(open)));}
 });
 panel.querySelector(".thursday-create-stage")?.addEventListener("dblclick",toggleWebsiteFullscreen);
 $("thursdayDiskHologram")?.addEventListener("dblclick",toggleWebsiteFullscreen);
 document.addEventListener("fullscreenchange",syncWorkspaceFullscreenButtons);
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("thursday-creator-fullscreen"))setCreatorFullscreen(false);});
 $("thursdayLoadProjects").addEventListener("click",loadProjects);
 $("thursdayDiskChoose")?.addEventListener("click",chooseThursdayDiskFolder);
 $("thursdayDiskRefresh")?.addEventListener("click",refreshThursdayDisk);
 $("thursdaySideForm").addEventListener("submit",submitSideMessage);
 panel.querySelectorAll("[data-hand-tab]").forEach(b=>b.addEventListener("click",()=>showTab(b.dataset.handTab)));
 setupThursdayCyber();
 panel.querySelector(".thursday-create-palette")?.addEventListener("click",event=>{const button=event.target.closest("[data-add-part]");if(button)addPart(button.dataset.addPart);});
 panel.querySelector("#thursdayComponentResults")?.addEventListener("click",event=>{const button=event.target.closest("[data-add-part]");if(button)addPart(button.dataset.addPart);});
 const componentSearch=$("thursdayComponentSearch");if(componentSearch)componentSearch.addEventListener("input",()=>renderComponentCatalog(componentSearch.value));renderComponentCatalog("");
 $("thursdayAssetSearchButton")?.addEventListener("click",searchCreatorAssets);
 $("thursdayAssetSearch")?.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();searchCreatorAssets();}});
 $("thursdayLocalModelInput")?.addEventListener("change",async event=>{const file=event.target.files?.[0];if(file)try{await importLocalGlb(file);}catch(error){setCreateStatus(error.message||"Could not import this GLB model.");}finally{event.target.value="";}});


 // Desktop window controls and dock: all actions route into the existing app views.
 const desktopHome=$("desktopWindowHome"),desktopMin=$("desktopWindowMinimize"),desktopMax=$("desktopWindowMaximize");
 const setDesktopDockView=view=>{
  const allowed=["home","conversation","systems","study","creator","disk","calendar","cyber"];
  const next=allowed.includes(view)?view:"";
  document.body.dataset.desktopDockView=next;
  $("desktopDock")?.querySelectorAll("[data-desktop-view]").forEach(button=>{
   const active=button.dataset.desktopView===next;
   button.classList.toggle("active",active);
   button.setAttribute("aria-pressed",String(active));
  });
  return next;
 };
 window.THURSDAY_SET_DESKTOP_DOCK_VIEW=setDesktopDockView;
 if(!document.body.dataset.desktopDockView)setDesktopDockView("conversation");
 const activateDesktopView=view=>{
  const allowed=["home","conversation","study","creator","disk","calendar","cyber"];
  if(!allowed.includes(view))return false;
  document.body.classList.remove("desktop-window-minimized");
  const restore=$("desktopDockRestore");if(restore)restore.hidden=true;
  if(view==="calendar"){
   const current=document.body.dataset.desktopDockView||"conversation";
   if(current!=="calendar")window.THURSDAY_PREVIOUS_DOCK_VIEW=current;
   setDesktopDockView("calendar");
   closePanel();window.THURSDAY_CALENDAR?.openFullScreen?.();return true;
  }
  setDesktopDockView(view);
  if(view==="home"||view==="conversation"){
   document.body.classList.remove("desktop-window-expanded");
   if(!$("calendarView")?.hidden)window.THURSDAY_CALENDAR?.exitFullScreen?.();
   closePanel();
   document.querySelector('.rail-link[data-view="'+view+'"]')?.click();
   return true;
  }
  openPanel();
  showTab(view);
  return true;
 };
 desktopHome?.addEventListener("click",()=>activateDesktopView("home"));
 desktopMin?.addEventListener("click",()=>{document.body.classList.add("desktop-window-minimized");$("desktopDockRestore")?.removeAttribute("hidden");});
 desktopMax?.addEventListener("click",()=>document.body.classList.toggle("desktop-window-expanded"));
 $("desktopDockRestore")?.addEventListener("click",()=>{document.body.classList.remove("desktop-window-minimized");$("desktopDockRestore").hidden=true;});
 panel.querySelectorAll("[data-desktop-view]").forEach(button=>button.addEventListener("click",()=>activateDesktopView(button.dataset.desktopView)));
 $("desktopDock")?.querySelectorAll("[data-desktop-view]").forEach(button=>button.addEventListener("click",()=>activateDesktopView(button.dataset.desktopView)));
 const updateDesktopClock=()=>{const el=$("desktopWindowClock");if(el)el.textContent=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit"}).format(new Date());};
 updateDesktopClock();window.setInterval(updateDesktopClock,30000);
 installPanelPointerDrag();installWritingPointer();
  panel.addEventListener("pointermove",event=>{
   if(!document.body.classList.contains("thursday-workspace-fullscreen"))return;
   const rect=panel.getBoundingClientRect(),x=Math.max(0,Math.min(100,(event.clientX-rect.left)/Math.max(1,rect.width)*100)),y=Math.max(0,Math.min(100,(event.clientY-rect.top)/Math.max(1,rect.height)*100));
   panel.style.setProperty("--thursday-pointer-x",x.toFixed(2)+"%");
   panel.style.setProperty("--thursday-pointer-y",y.toFixed(2)+"%");
  });
  panel.addEventListener("pointerleave",()=>{panel.style.setProperty("--thursday-pointer-x","50%");panel.style.setProperty("--thursday-pointer-y","45%");});
}
const COMPONENT_CATALOG=[
 ["v8-engine","V8 engine · 8-cylinder cutaway","Mechanical"],["arduino-uno","Arduino Uno","Boards"],["arduino-nano","Arduino Nano","Boards"],["arduino-mega","Arduino Mega","Boards"],["esp32","ESP32 DevKit","Boards"],["esp8266","ESP8266 NodeMCU","Boards"],["raspberry-pi-pico","Raspberry Pi Pico","Boards"],["stm32-board","STM32 development board","Boards"],["microcontroller","Microcontroller IC","Boards"],
 ["resistor","Resistor","Passive"],["potentiometer","Potentiometer","Passive"],["capacitor","Capacitor","Passive"],["electrolytic-capacitor","Electrolytic capacitor","Passive"],["inductor","Inductor","Passive"],["crystal","Crystal oscillator","Passive"],["fuse","Fuse","Passive"],
 ["diode","Diode","Semiconductors"],["zener-diode","Zener diode","Semiconductors"],["schottky-diode","Schottky diode","Semiconductors"],["transistor","BJT transistor","Semiconductors"],["mosfet","MOSFET","Semiconductors"],["voltage-regulator","Voltage regulator","Semiconductors"],["op-amp","Operational amplifier","Semiconductors"],["logic-ic","Logic IC","Semiconductors"],
 ["led","LED","Output"],["rgb-led","RGB LED","Output"],["seven-segment","Seven-segment display","Output"],["oled","OLED display","Output"],["lcd","Character LCD","Output"],["tft-display","TFT display","Output"],["buzzer","Buzzer","Output"],["speaker","Speaker","Output"],["dc-motor","DC motor","Output"],["servo","Servo motor","Output"],["stepper-motor","Stepper motor","Output"],["relay","Relay module","Output"],
 ["temperature","Temperature sensor","Sensors"],["humidity","Humidity sensor","Sensors"],["distance","Ultrasonic distance sensor","Sensors"],["motion","PIR motion sensor","Sensors"],["light","LDR light sensor","Sensors"],["gas-sensor","Gas sensor","Sensors"],["pressure-sensor","Pressure sensor","Sensors"],["soil-sensor","Soil moisture sensor","Sensors"],["microphone","Microphone module","Sensors"],["thermistor","Thermistor","Sensors"],["encoder","Rotary encoder","Sensors"],["joystick","Joystick module","Sensors"],["load-cell","Load cell","Sensors"],
 ["breadboard","Breadboard","Prototyping"],["jumper-wire","Jumper wires","Prototyping"],["terminal-block","Terminal block","Prototyping"],["usb-module","USB interface","Connectivity"],["bluetooth-module","Bluetooth module","Connectivity"],["wifi-module","Wi-Fi module","Connectivity"],["lora-module","LoRa radio module","Connectivity"],["gps-module","GPS module","Connectivity"],["can-module","CAN transceiver","Connectivity"],["sd-module","MicroSD module","Storage"],["rtc-module","Real-time clock module","Storage"],["battery","Battery","Power"],["battery-holder","Battery holder","Power"],["solar-panel","Solar panel","Power"],["power-supply","DC power module","Power"],["switch","Switch","Controls"],["button","Push button","Controls"],["connector","Board connector","Controls"],
 ["jet-engine","Turbofan engine model","Mechanical"],["piston-engine","Piston engine model","Mechanical"],["electric-motor","Electric motor assembly","Mechanical"],["gearbox","Gearbox and gears","Mechanical"],["hydraulic-actuator","Linear actuator model","Mechanical"],["gyroscope","Gyroscope assembly","Mechanical"],["radiator","Cooling radiator","Mechanical"],["car-chassis","Vehicle chassis and frame","Mechanical"],["transmission","Transmission assembly","Mechanical"],["differential","Differential and axle housing","Mechanical"],["driveshaft","Driveshaft assembly","Mechanical"],["cooling-system","Vehicle cooling system","Mechanical"],["fuel-system","Fuel delivery system","Mechanical"],["exhaust-system","Exhaust system","Mechanical"],["intake-system","Engine intake system","Mechanical"],["engine-mounts","Engine mounting supports","Mechanical"],["ecu","Engine control unit (ECU)","Mechanical"],["suspension","Suspension assembly","Mechanical"],["brake-system","Brake and disc assembly","Mechanical"],["alternator","Alternator assembly","Mechanical"],["starter-motor","Starter motor assembly","Mechanical"],["armor-panel","Structural armour panel","Mechanical"],["thruster-concept","Fictional thruster concept","Mechanical"],["robot-arm","Industrial robot arm","Mechanical"],["wind-turbine","Wind turbine model","Mechanical"],["sensor-array","Sensor array","Mechanical"]
];
function renderComponentCatalog(query=""){
 const host=$("thursdayComponentResults");if(!host)return;
 const q=String(query||"").trim().toLowerCase();
 const matches=COMPONENT_CATALOG.filter(item=>!q||(item[1]+" "+item[2]+" "+item[0]).toLowerCase().includes(q)).slice(0,48);
 host.replaceChildren();
 matches.forEach(([type,label,category])=>{const button=document.createElement("button");button.type="button";button.dataset.addPart=type;button.textContent=label;button.title=category+" · Add visual model to workbench";host.append(button);});
 const status=document.createElement("span");status.className="thursday-component-count";status.textContent=matches.length+" COMPONENTS SHOWN · "+COMPONENT_CATALOG.length+" IN LIBRARY";host.append(status);
}
function startOrbRenderer(){
 const canvas=$("thursdayOrbCanvas"),orb=$("thursdayCentreOrb");
 if(!canvas||!orb)return;
 const ctx=canvas.getContext("2d",{alpha:true});if(!ctx)return;
 const particles=Array.from({length:280},(_,i)=>({
  angle:Math.random()*Math.PI*2,radius:.39+Math.random()*.30,
  speed:.10+Math.random()*.60,phase:Math.random()*Math.PI*2,
  size:.45+Math.random()*1.45,layer:i%3
 }));
 let width=0,height=0;
 function draw(ms){
  if(!canvas.isConnected)return;
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
  const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
  if(w!==width||h!==height){width=canvas.width=w;height=canvas.height=h;}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,rect.width,rect.height);
  const cx=rect.width/2,cy=rect.height/2,t=ms*.001;
  const listening=orb.classList.contains("is-listening"),speaking=orb.classList.contains("is-speaking");
  const activity=speaking?1:listening?.58:.18;
  const pulse=1+Math.sin(t*(speaking?5.7:listening?2.6:1.2))*(speaking?.026:listening?.016:.008);
  const R=Math.min(rect.width,rect.height)*.365*pulse;
  const halo=ctx.createRadialGradient(cx,cy,R*.42,cx,cy,R*1.78);
  halo.addColorStop(0,speaking?"rgba(70,225,255,.40)":"rgba(32,145,255,.32)");
  halo.addColorStop(.48,"rgba(15,94,208,.12)");halo.addColorStop(1,"rgba(1,10,28,0)");
  ctx.fillStyle=halo;ctx.beginPath();ctx.arc(cx,cy,R*1.78,0,Math.PI*2);ctx.fill();
  // Rotating calibration ticks.
  ctx.save();ctx.translate(cx,cy);ctx.rotate(t*.035);
  for(let n=0;n<72;n++){
   const a=n*Math.PI*2/72,major=n%6===0,r1=R*(1.17+(major?0:.025)),r2=R*(major?1.25:1.205);
   ctx.beginPath();ctx.moveTo(Math.cos(a)*r1,Math.sin(a)*r1);ctx.lineTo(Math.cos(a)*r2,Math.sin(a)*r2);
   ctx.strokeStyle=major?"rgba(105,220,255,.62)":"rgba(79,166,235,.22)";
   ctx.lineWidth=major?1.25:.7;ctx.stroke();
  }
  ctx.restore();
  // Three moving orbital paths with light nodes.
  ctx.save();ctx.translate(cx,cy);
  for(let n=0;n<3;n++){
   ctx.save();ctx.rotate(t*(n===1?-.105:.078)+n*1.05);ctx.scale(1,n===1?.42:.54);
   const orbit=R*(1.10+n*.075);
   ctx.beginPath();ctx.ellipse(0,0,orbit,orbit,0,0,Math.PI*2);
   ctx.strokeStyle=n===1?"rgba(93,225,255,.86)":"rgba(103,178,255,.48)";
   ctx.lineWidth=n===1?1.45:1;ctx.setLineDash(n===1?[R*.13,R*.055]:[R*.27,R*.10]);
   ctx.lineDashOffset=-t*R*.33;ctx.shadowColor="#45c8ff";ctx.shadowBlur=11;ctx.stroke();ctx.setLineDash([]);
   const a=t*(n===1?-.82:.57)+n*2.0,x=Math.cos(a)*orbit,y=Math.sin(a)*orbit;
   ctx.fillStyle="#d7fbff";ctx.shadowBlur=20;ctx.beginPath();ctx.arc(x,y,n===1?3:2,0,Math.PI*2);ctx.fill();
   ctx.restore();
  }
  ctx.restore();
  // Glassy spherical core with deep blue depth and a crisp cyan rim.
  const ball=ctx.createRadialGradient(cx-R*.34,cy-R*.40,R*.018,cx+R*.06,cy+R*.07,R*1.02);
  ball.addColorStop(0,"#f2ffff");ball.addColorStop(.055,"#b8f5ff");ball.addColorStop(.16,"#53d9ff");
  ball.addColorStop(.34,"#167fce");ball.addColorStop(.58,"#0b397b");ball.addColorStop(.83,"#04182f");
  ball.addColorStop(.96,"#020b1b");ball.addColorStop(1,"#01050d");
  ctx.fillStyle=ball;ctx.shadowColor=speaking?"#63eeff":"#159eff";ctx.shadowBlur=R*(speaking?.52:.36);
  ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.save();ctx.beginPath();ctx.arc(cx,cy,R*.995,0,Math.PI*2);ctx.clip();
  // Latitude contours.
  for(let n=-4;n<=4;n++){
   const y=cy+n*R*.17+Math.sin(t*.46+n*.8)*R*.018;
   const widthFactor=Math.sqrt(Math.max(.03,1-(n*.17)*(n*.17)));
   ctx.beginPath();ctx.ellipse(cx+Math.sin(t*.19+n)*R*.06,y,R*.91*widthFactor,R*(.042+Math.abs(n)*.004),Math.sin(t*.18+n)*.07,0,Math.PI*2);
   ctx.strokeStyle="rgba(99,222,255,"+(.055+activity*.035)+")";ctx.lineWidth=Math.max(.8,R*.006);ctx.stroke();
  }
  // Meridian curves add depth rather than a flat striped disk.
  for(let n=0;n<5;n++){
   ctx.save();ctx.translate(cx,cy);ctx.rotate(t*.10+n*Math.PI/5);
   ctx.beginPath();ctx.ellipse(0,0,R*(.17+n*.14),R*.95,0,0,Math.PI*2);
   ctx.strokeStyle="rgba(101,222,255,"+(.055+activity*.025)+")";ctx.lineWidth=.9;ctx.stroke();ctx.restore();
  }
  // Slow moving plasma ribbons across the inner surface.
  for(let n=0;n<6;n++){
   const y=cy-R*.58+n*R*.23+Math.sin(t*.72+n*.95)*R*.035;
   ctx.beginPath();ctx.moveTo(cx-R*.91,y);
   ctx.bezierCurveTo(cx-R*.48,y-R*.19*Math.sin(t*.4+n),cx+R*.35,y+R*.16*Math.cos(t*.52+n),cx+R*.92,y-R*.025);
   const grad=ctx.createLinearGradient(cx-R,y,cx+R,y);
   grad.addColorStop(0,"rgba(20,112,235,0)");grad.addColorStop(.25,"rgba(99,220,255,.22)");
   grad.addColorStop(.55,"rgba(182,251,255,"+(.28+activity*.10)+")");grad.addColorStop(.82,"rgba(46,166,255,.24)");grad.addColorStop(1,"rgba(20,112,235,0)");
   ctx.strokeStyle=grad;ctx.lineWidth=R*.022;ctx.shadowColor="#5ddaff";ctx.shadowBlur=R*.045;ctx.stroke();ctx.shadowBlur=0;
  }
  // Sparse animated data pixels.
  const cell=Math.max(3.2,R/35);
  for(let y=-R;y<R;y+=cell)for(let x=-R;x<R;x+=cell){
   if((x*x+y*y)/(R*R)>.92)continue;
   const seed=Math.sin((x+R)*12.9898+(y+R)*78.233)*43758.5453,noise=seed-Math.floor(seed);
   if(noise>.982&&Math.sin(t*2+(x-y)*.02)>-.20){
    ctx.fillStyle="rgba(168,244,255,"+(.24+noise*.36)+")";ctx.fillRect(cx+x,cy+y,cell*.62,cell*.62);
   }
  }
  const shine=ctx.createRadialGradient(cx-R*.37,cy-R*.43,0,cx-R*.26,cy-R*.33,R*.69);
  shine.addColorStop(0,"rgba(255,255,255,.86)");shine.addColorStop(.15,"rgba(206,251,255,.34)");
  shine.addColorStop(.48,"rgba(80,206,255,.08)");shine.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle=shine;ctx.fillRect(cx-R,cy-R,R*2,R*2);
  ctx.beginPath();ctx.arc(cx,cy,R*.965,0,Math.PI*2);
  ctx.strokeStyle="rgba(107,229,255,.58)";ctx.lineWidth=Math.max(1.1,R*.009);ctx.stroke();
  ctx.restore();
  // Floating pixel fragments and data particles.
  for(const p of particles){
   const a=p.angle+t*p.speed*(p.layer===1?-.28:.22),r=R*p.radius+Math.sin(t+p.phase)*R*.012;
   const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*(p.layer===1?.62:1);
   const alpha=.12+.58*(.5+.5*Math.sin(t*1.65+p.phase));
   ctx.fillStyle="rgba(117,224,255,"+alpha+")";ctx.shadowColor="#4dcfff";ctx.shadowBlur=5;
   const size=p.size*(.7+.3*Math.sin(t+p.phase));ctx.fillRect(x,y,size,size);
  }
  ctx.shadowBlur=0;requestAnimationFrame(draw);
 }
 orb.classList.add("canvas-ready");canvas.classList.add("ready");requestAnimationFrame(draw);
}
function startStarfield(){
 const canvas=$("thursdayStarfield");if(!canvas)return;const ctx=canvas.getContext("2d");let w=0,h=0,stars=[];
 function resize(){w=canvas.width=Math.max(1,innerWidth);h=canvas.height=Math.max(1,innerHeight);stars=Array.from({length:220},()=>({x:Math.random()*w,y:Math.random()*h,r:.3+Math.random()*1.3,a:.15+Math.random()*.65,s:.04+Math.random()*.2}));}
 function draw(){ctx.clearRect(0,0,w,h);for(const s of stars){s.y+=s.s;if(s.y>h)s.y=0;ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fillStyle="rgba(166,226,245,"+s.a+")";ctx.fill();}requestAnimationFrame(draw);}
 addEventListener("resize",resize);resize();draw();
}
function setOrbActivity(state){
 const orb=$("thursdayCentreOrb");if(!orb)return;
 const allowed=new Set(["idle","listening","thinking","speaking"]);
 const activity=allowed.has(state)?state:"idle";
 orb.dataset.orbState=activity;
 orb.classList.toggle("is-listening",activity==="listening");
 orb.classList.toggle("is-thinking",activity==="thinking");
 orb.classList.toggle("is-speaking",activity==="speaking");
}
function syncCentreOrb(){
 const orb=$("thursdayCentreOrb");if(!orb)return;
 if(!orb.dataset.orbState)setOrbActivity(document.body.dataset.state||"idle");
 orb.classList.toggle("is-awake",!!panel&&!panel.hidden);
 orb.setAttribute("aria-label",voiceActive?"Open or close THURSDAY":"Activate THURSDAY voice assistant");
}
window.addEventListener("thursday:assistant-state",event=>setOrbActivity(event.detail?.state));
window.addEventListener("thursday:voice-state",event=>{
 if(event.detail?.listening){
  setOrbActivity(window.speechSynthesis?.speaking?"speaking":"listening");
 }else if(!["thinking","speaking"].includes(document.body.dataset.state)){
  setOrbActivity("idle");
 }
});
function setStandby(message){
 if($("thursdayStandbyState"))$("thursdayStandbyState").textContent=message;
 const orbLabel=$("thursdayOrbCenterLabel");if(orbLabel)orbLabel.textContent="THURSDAY";
 if($("thursdayStandbyHint")&&message==="STANDING BY")$("thursdayStandbyHint").textContent=voiceActive?"VOICE ACTIVE · SAY “HEY THURSDAY” OR DOUBLE-CLAP":"Allow microphone access once to use wake phrases and double-clap activation";
 syncCentreOrb();
}
function toggleComponentDrawer(force){
 const drawer=$("thursdayComponentDrawer"),button=$("thursdayOpenComponents");if(!drawer)return false;
 const open=typeof force==="boolean"?force:drawer.hidden;
 const files=$("thursdayProjectList"),filesPanel=files?.closest(".ms-saved-projects");
 if(open){
  drawer.dataset.projectListWasVisible=String(Boolean(filesPanel&&!filesPanel.hidden&&!files?.hidden));
  if(files)files.hidden=true;
  if(filesPanel)filesPanel.hidden=true;
 }else if(drawer.dataset.projectListWasVisible==="true"){
  if(filesPanel)filesPanel.hidden=false;
  if(files)files.hidden=false;
 }
 drawer.hidden=!open;
 if(!open)drawer.dataset.projectListWasVisible="false";
 if(button){button.setAttribute("aria-expanded",String(open));button.textContent=open?"CLOSE COMPONENTS":"＋ COMPONENTS";}
 return open;
}
function addEngineeringPlanToWorkbench(plan){
 if(!plan||!Array.isArray(plan.components))return Promise.resolve([]);
 const map={esp32:"esp32",arduino:"arduino-uno","arduino-uno":"arduino-uno","arduino-nano":"arduino-nano","arduino-mega":"arduino-mega",mcu:"mcu",microcontroller:"mcu",sensor:"sensor",temperature:"temperature",humidity:"humidity",distance:"distance",motion:"motion",light:"light",led:"led",oled:"oled",lcd:"lcd",servo:"servo",battery:"battery",resistor:"resistor",capacitor:"capacitor",diode:"diode",mosfet:"mosfet",relay:"relay",buzzer:"buzzer",button:"button",switch:"switch",breadboard:"breadboard","dc-motor":"dc-motor","power-supply":"power-supply","gps-module":"gps-module","wifi-module":"wifi-module","bluetooth-module":"bluetooth-module","raspberry-pi-pico":"raspberry-pi-pico",esp8266:"esp8266","v8-engine":"v8-engine","car-model":"car-model","car-chassis":"car-chassis",transmission:"transmission",differential:"differential",driveshaft:"driveshaft","cooling-system":"cooling-system","fuel-system":"fuel-system","exhaust-system":"exhaust-system","intake-system":"intake-system","engine-mounts":"engine-mounts",ecu:"ecu",suspension:"suspension","brake-system":"brake-system",alternator:"alternator","starter-motor":"starter-motor",gearbox:"gearbox",radiator:"radiator","jet-engine":"jet-engine","piston-engine":"piston-engine","electric-motor":"electric-motor"};
 const added=[];
 return (async()=>{for(const item of plan.components.slice(0,24)){const key=String(item.type||item.name||"").toLowerCase().replace(/[^a-z0-9-]/g,"");const type=map[key]||map[String(item.name||"").toLowerCase().replace(/[^a-z0-9-]/g,"")];if(!type)continue;const qty=Math.max(1,Math.min(6,Number(item.quantity)||1));for(let i=0;i<qty;i++){const part=await addPart(type);if(part){part.userData.label=String(item.name||type).slice(0,60);part.userData.description=String(item.purpose||"").slice(0,180);added.push(part);}}}setCreateStatus("ADDED "+added.length+" VISUAL PARTS · CHECK THE DESIGN REVIEW");return added;})();
}
function openPanel(){if(!panel)return;panel.hidden=false;document.body.classList.add("thursday-panel-open");setStandby("THURSDAY ACTIVE");syncCentreOrb();}
function closePanel(){if(!panel)return;closeComponentInspection();panel.hidden=true;panel.classList.remove("thursday-fullscreen-workspace");delete panel.dataset.activeWorkspace;document.body.classList.remove("thursday-panel-open","thursday-workspace-fullscreen");setCreatorFullscreen(false);if(cameraStream)stopCamera();setStandby("STANDING BY");finishHandGesture();syncCentreOrb();}
window.addEventListener("thursday:double-clap",()=>{if(!panel)return;if(panel.hidden)openPanel();else closePanel();});
function setCreatorFullscreen(enabled){const on=Boolean(enabled)&&activeTab==="creator";document.body.classList.toggle("thursday-creator-fullscreen",on);syncWorkspaceFullscreenButtons();}
function syncWorkspaceFullscreenButtons(){
 const active=Boolean(document.fullscreenElement||document.body.classList.contains("thursday-native-fullscreen"));
 const creator=$("thursdayCreatorFullscreen"),disk=$("thursdayDiskFullscreen");
 if(creator){creator.textContent=active?"EXIT MAC FULL SCREEN":"FULL SCREEN";creator.setAttribute("aria-pressed",String(active));}
 if(disk){disk.textContent=active?"EXIT FULL SCREEN":"FULL SCREEN";disk.setAttribute("aria-pressed",String(active));}
}
async function toggleWebsiteFullscreen(){
 if(document.body.classList.contains("thursday-native-fullscreen")&&!document.fullscreenElement){document.body.classList.remove("thursday-native-fullscreen");syncWorkspaceFullscreenButtons();return;}
 try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen({navigationUI:"hide"});else throw new Error("Fullscreen API unavailable");}
 catch(_){document.body.classList.toggle("thursday-native-fullscreen");}
 syncWorkspaceFullscreenButtons();
}
function toggleCreatorFullscreen(){toggleWebsiteFullscreen();}
function showTab(name){const next=["assistant","hands","write","creator","study","calendar","history","disk","cyber","notes"].includes(name)?name:"assistant";
if(next==="calendar"){closePanel();window.THURSDAY_CALENDAR?.openFullScreen?.();return;}if(panel?.hidden)openPanel();activeTab=next;if(next!=="creator")closeComponentInspection();panel.classList.toggle("thursday-fullscreen-workspace",next!=="assistant");panel.dataset.activeWorkspace=next;document.body.classList.toggle("thursday-workspace-fullscreen",next!=="assistant");panel.querySelectorAll("[data-hand-tab]").forEach(b=>{const yes=b.dataset.handTab===next;b.classList.toggle("active",yes);b.setAttribute("aria-pressed",String(yes));});panel.querySelectorAll("[data-hand-pane]").forEach(p=>p.hidden=p.dataset.handPane!==next);setCreatorFullscreen(next==="creator");if(next==="creator"){placeHandPreview("creator");initSpace().then(()=>{if(space?.render&&!space.raf)space.raf=requestAnimationFrame(space.render);}).catch(e=>setCreateStatus("3D ENGINE UNAVAILABLE · "+(e.message||"TRY AGAIN")));}else if(next==="hands"){placeHandPreview("hands");}else{placeHandPreview("hands");if(cameraStream)stopCamera();}if(next==="write")drawSavedStrokes();if(next==="study")loadStudy();if(next==="history")loadHistory();if(next==="notes")loadStickyNotes();}

const thursdayCyberRules=[
 {id:"private-key",severity:"critical",title:"Private key material in source",pattern:/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i,why:"Private key material should never be committed to application source.",fix:"Remove the key from the repository, revoke or rotate it, and keep replacement credentials in a protected secret store."},
 {id:"hardcoded-secret",severity:"critical",title:"Possible hard-coded credential",pattern:/\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|auth[_-]?token|secret|password)\b\s*[:=]\s*(['"])(?!\s*(?:your[_ -]|replace[_ -]|change[_ -]|process\.env|os\.getenv|example|placeholder|<|\$\{))[A-Za-z0-9_./+=:-]{8,}\1/i,why:"A credential-like value appears to be assigned directly in source text.",fix:"Move the value to a server-side environment variable or secret manager. If it was real and committed, rotate it and review repository history."},
 {id:"unsafe-html",severity:"high",title:"HTML inserted through a potentially unsafe sink",pattern:/\b(?:innerHTML|outerHTML)\s*=|\binsertAdjacentHTML\s*\(|\bdocument\.write\s*\(/i,why:"Raw HTML insertion can create cross-site scripting when the inserted value contains untrusted input.",fix:"Use textContent for plain text, or apply a trusted, context-aware sanitization strategy before rendering HTML."},
 {id:"dynamic-code",severity:"high",title:"Dynamic code execution",pattern:/\beval\s*\(|\bnew\s+Function\s*\(|\bchild_process\.(?:exec|execSync)\s*\(/i,why:"Executing constructed code or shell commands increases injection risk.",fix:"Avoid evaluating strings. Use fixed operations and safe argument arrays; validate inputs and keep authorization checks on the server."},
 {id:"shell-true",severity:"high",title:"Subprocess shell execution enabled",pattern:/\bshell\s*=\s*True\b/i,why:"Passing untrusted data to a shell-enabled subprocess can allow command injection.",fix:"Prefer a fixed executable with an argument array and shell disabled. Validate each argument."},
 {id:"tls-disabled",severity:"high",title:"TLS certificate verification disabled",pattern:/\brejectUnauthorized\s*:\s*false\b|\bverify\s*=\s*False\b|\bCERT_NONE\b/i,why:"Disabling certificate verification removes an important protection against intercepted connections.",fix:"Keep certificate verification enabled and fix the certificate or trust-store configuration instead."},
 {id:"wildcard-cors",severity:"medium",title:"Wildcard cross-origin policy",pattern:/Access-Control-Allow-Origin\s*[:=]\s*["']\*["']|\bcors\s*\(\s*\{[^\n}]*origin\s*:\s*["']\*["']/i,why:"A wildcard origin may expose browser-readable responses more broadly than intended.",fix:"Allow only the specific trusted origins that need access, and avoid combining wildcard origins with credentialed requests."},
 {id:"sql-concat",severity:"high",title:"Possible SQL built with string concatenation",pattern:/\b(?:SELECT|INSERT|UPDATE|DELETE)\b.{0,180}(?:['"]\s*\+|\+\s*['"]|\$\{)/i,why:"Building a SQL statement with concatenated values can allow SQL injection.",fix:"Use parameterized queries or the database client's parameter-binding API."},
 {id:"weak-hash",severity:"medium",title:"Legacy hash algorithm",pattern:/\b(?:md5|sha1)\s*\(/i,why:"MD5 and SHA-1 are not suitable for new security-sensitive hashing uses.",fix:"For password storage, use a dedicated password-hashing algorithm such as Argon2id or bcrypt. For integrity, use a modern cryptographic hash."},
 {id:"weak-random",severity:"medium",title:"Non-cryptographic randomness near a security value",pattern:/(?:token|otp|nonce|password|session|reset).{0,70}Math\.random\s*\(|Math\.random\s*\(.{0,70}(?:token|otp|nonce|password|session|reset)/i,why:"Math.random is not designed for security-sensitive values.",fix:"Use the platform's cryptographically secure random generator on the trusted side of the application."},
 {id:"token-storage",severity:"medium",title:"Authentication data may be stored in localStorage",pattern:/localStorage\.setItem\s*\(\s*["'][^"']*(?:token|auth|session)[^"']*["']/i,why:"Scripts running in the same origin can read localStorage, so a script injection may expose stored credentials.",fix:"Prefer secure, HttpOnly, SameSite cookies for web sessions where appropriate, and keep access tokens short-lived."},
 {id:"http-url",severity:"low",title:"Non-HTTPS external URL",pattern:/http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])[^\s"'<>]+/i,why:"An external HTTP URL does not protect traffic in transit.",fix:"Use HTTPS for public services and APIs. Local development URLs are intentionally excluded from this check."}
];
let thursdayCyberLastFindings=[];
function runThursdayCyberReview(){
 const source=$("thursdayCyberCode")?.value||"",lines=source.split(/\r?\n/),results=$("thursdayCyberResults"),status=$("thursdayCyberStatus"),exportButton=$("thursdayCyberExport");
 if(!source.trim()){if(status)status.textContent="ADD SOURCE CODE BEFORE STARTING A REVIEW";if(results)results.innerHTML='<div class="thursday-cyber-empty"><span>◎</span><strong>Nothing to analyse</strong><p>Paste source text or open a supported local text file first.</p></div>';thursdayCyberLastFindings=[];if(exportButton)exportButton.disabled=true;updateThursdayCyberMetrics();return;}
 const findings=[];
 lines.forEach((line,index)=>{thursdayCyberRules.forEach(rule=>{if(rule.pattern.test(line)){rule.pattern.lastIndex=0;findings.push({id:rule.id,severity:rule.severity,title:rule.title,line:index+1,why:rule.why,fix:rule.fix});}});});
 const unique=[...new Map(findings.map(item=>[item.id+":"+item.line,item])).values()].slice(0,250);
 thursdayCyberLastFindings=unique;updateThursdayCyberMetrics();
 if(results){
  results.replaceChildren();
  if(!unique.length){const empty=document.createElement("div");empty.className="thursday-cyber-empty";const icon=document.createElement("span");icon.textContent="✓";const title=document.createElement("strong");title.textContent="No matches from the current rules";const note=document.createElement("p");note.textContent="This is not proof that the code is secure. The review checks a small set of source patterns and cannot detect every vulnerability.";empty.append(icon,title,note);results.append(empty);}
  unique.forEach(item=>{const card=document.createElement("article");card.className="thursday-cyber-finding "+item.severity;const top=document.createElement("div");top.className="thursday-cyber-finding-top";const name=document.createElement("strong");name.textContent=item.title;const badge=document.createElement("span");badge.textContent=item.severity.toUpperCase();badge.className="severity-"+item.severity;const line=document.createElement("small");line.textContent="LINE "+item.line;top.append(name,badge,line);const why=document.createElement("p");why.textContent=item.why;const fix=document.createElement("p");fix.className="thursday-cyber-fix";fix.textContent="RECOMMENDED FIX · "+item.fix;card.append(top,why,fix);results.append(card);});
 }
 if(status)status.textContent=unique.length+" RULE MATCH"+(unique.length===1?"":"ES")+" · "+lines.length+" LINES REVIEWED · LOCAL ONLY";
 if(exportButton)exportButton.disabled=unique.length===0;
}
function updateThursdayCyberMetrics(){
 const meta=$("thursdayCyberInputMeta"),source=$("thursdayCyberCode");
 if(meta)meta.textContent=(source?.value.length||0).toLocaleString()+" characters · stays in this tab";
}
function exportThursdayCyberFindings(){
 if(!thursdayCyberLastFindings.length)return;
 const summary=["THURSDAY CYBER DEFENCE — LOCAL SOURCE REVIEW","Generated: "+new Date().toISOString(),"Review type: static pattern matching in this browser","Scope: source text only; no network or live-system tests","","IMPORTANT: Findings are suggestions for manual review, not proof of exploitability or security."];
 thursdayCyberLastFindings.forEach((item,index)=>summary.push("",(index+1)+". ["+item.severity.toUpperCase()+"] "+item.title,"Line: "+item.line,"Why: "+item.why,"Recommended fix: "+item.fix));
 const blob=new Blob([summary.join("\n")],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(blob),anchor=document.createElement("a");
 anchor.href=url;anchor.download="thursday-cyber-defence-report.txt";document.body.append(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
}
function setupThursdayCyber(){
 const source=$("thursdayCyberCode"),fileInput=$("thursdayCyberFile");
 if(!source||source.dataset.ready==="true")return;
 source.dataset.ready="true";
 source.addEventListener("input",updateThursdayCyberMetrics);
 $("thursdayCyberScan")?.addEventListener("click",runThursdayCyberReview);
 $("thursdayCyberClear")?.addEventListener("click",()=>{source.value="";thursdayCyberLastFindings=[];updateThursdayCyberMetrics();runThursdayCyberReview();});
 $("thursdayCyberDemo")?.addEventListener("click",()=>{source.value=['const apiKey = "demo-secret-change-me";','function renderProfile(userInput) {','  document.querySelector("#profile").innerHTML = userInput;','}','function findUser(query) {','  return db.query("SELECT * FROM users WHERE name = " + query);','}'].join("\n");updateThursdayCyberMetrics();runThursdayCyberReview();});
 fileInput?.addEventListener("change",async event=>{const file=event.target.files?.[0];if(!file)return;if(file.size>1000000){$("thursdayCyberStatus").textContent="FILE TOO LARGE · SELECT A TEXT FILE UNDER 1 MB";event.target.value="";return;}try{source.value=await file.text();updateThursdayCyberMetrics();$("thursdayCyberStatus").textContent="LOADED "+file.name+" · REVIEW HAS NOT RUN";}catch(error){$("thursdayCyberStatus").textContent="COULD NOT READ FILE · "+(error.message||"TRY AGAIN");}finally{event.target.value="";}});
 $("thursdayCyberExport")?.addEventListener("click",exportThursdayCyberFindings);
 updateThursdayCyberMetrics();
}
let thursdayDiskRoot=null,thursdayDiskStack=[],activeDiskImage=null,diskHologramObjectUrl="";
async function chooseThursdayDiskFolder(){
 const status=$("thursdayDiskStatus");if(!window.showDirectoryPicker){if(status)status.textContent="THIS BROWSER DOES NOT SUPPORT FOLDER ACCESS";return;}
 try{const handle=await window.showDirectoryPicker({id:"thursday-disk-workspace",mode:"read"});thursdayDiskRoot=handle;thursdayDiskStack=[handle];if(status)status.textContent="CONNECTED · "+handle.name;if($("thursdayDiskRefresh"))$("thursdayDiskRefresh").disabled=false;await refreshThursdayDisk();}
 catch(error){if(error?.name!=="AbortError"&&status)status.textContent="FOLDER ACCESS FAILED · "+(error.message||"TRY AGAIN");}
}
async function refreshThursdayDisk(){
 const current=thursdayDiskStack[thursdayDiskStack.length-1],list=$("thursdayDiskList"),preview=$("thursdayDiskPreview");
 if(!current||!list)return;
 list.replaceChildren();
 if($("thursdayDiskBreadcrumb"))$("thursdayDiskBreadcrumb").textContent=thursdayDiskStack.map(x=>x.name).join(" / ");
 const up=document.createElement("button");up.type="button";up.className="thursday-disk-entry";up.textContent="↑ UP ONE FOLDER";up.disabled=thursdayDiskStack.length<2;
 up.addEventListener("click",()=>{if(thursdayDiskStack.length>1){thursdayDiskStack.pop();refreshThursdayDisk();}});list.append(up);
 try{
  const entries=[];for await(const entry of current.values())entries.push(entry);
  entries.sort((a,b)=>a.kind===b.kind?(a.name||"").localeCompare(b.name||""):a.kind==="directory"?-1:1);
  if(!entries.length){const empty=document.createElement("p");empty.textContent="This folder is empty.";list.append(empty);return;}
  for(const entry of entries){
   const button=document.createElement("button");button.type="button";button.className="thursday-disk-entry";
   button.textContent=(entry.kind==="directory"?"▸ ":"▤ ")+entry.name;
   button.addEventListener("click",async()=>{
    if(entry.kind==="directory"){try{thursdayDiskStack.push(await current.getDirectoryHandle(entry.name));await refreshThursdayDisk();}catch(error){if(preview)preview.textContent="Could not open folder: "+(error.message||"Unknown error");}return;}
    if(!preview)return;preview.replaceChildren();
    try{
     const file=await entry.getFile(),meta=document.createElement("p");meta.textContent=file.name+" · "+file.size.toLocaleString()+" bytes";preview.append(meta);
     if(file.size>1000000){const note=document.createElement("p");note.textContent="Preview is limited to files under 1 MB.";preview.append(note);return;}
     if(/^(text\/|application\/(json|xml|javascript|sql))/.test(file.type)||/\.(txt|md|json|csv|js|ts|py|html|css|sql|xml)$/i.test(file.name)){
      const pre=document.createElement("pre");pre.style.whiteSpace="pre-wrap";pre.style.overflowWrap="anywhere";pre.textContent=await file.text();preview.append(pre);
     }else{const note=document.createElement("p");note.textContent="This file type is not previewed as text. It remains on your device.";preview.append(note);}
    }catch(error){preview.textContent="Could not preview this file: "+(error.message||"Unknown error");}
   });
   list.append(button);
  }
 }catch(error){list.textContent="Could not read this folder: "+(error.message||"Unknown error");}
}
function setCreateStatus(value){if($("thursdayCreateStatus"))$("thursdayCreateStatus").textContent=value;if($("thursdayProjectStatus"))$("thursdayProjectStatus").textContent=value;}
function wakeMatch(text){return WAKE_PATTERNS.some(r=>r.test(text));}
function normalizeCommand(text){return String(text||"").toLowerCase().replace(/[.,!?;:]+/g," ").replace(/\s+/g," ").trim();}
function detectComponentRequest(text){
 const t=normalizeCommand(text);
 if(!["add","place","put","insert","drop","create","make","form","build","generate","attach","bring","load"].some(word=>t.includes(word)))return null;
 const aliases=[
  ["piezo buzzer","buzzer","PIEZO BUZZER"],
  ["arduino uno","arduino-uno","ARDUINO UNO"],["arduino nano","arduino-nano","ARDUINO NANO"],["arduino mega","arduino-mega","ARDUINO MEGA"],["raspberry pi pico","raspberry-pi-pico","RASPBERRY PI PICO"],["esp8266","esp8266","ESP8266"],["resistor","resistor","RESISTOR"],["potentiometer","potentiometer","POTENTIOMETER"],["capacitor","capacitor","CAPACITOR"],["inductor","inductor","INDUCTOR"],["diode","diode","DIODE"],["transistor","transistor","TRANSISTOR"],["mosfet","mosfet","MOSFET"],["relay","relay","RELAY"],["rgb led","rgb-led","RGB LED"],["lcd","lcd","LCD DISPLAY"],["seven segment","seven-segment","SEVEN-SEGMENT DISPLAY"],["dc motor","dc-motor","DC MOTOR"],["stepper motor","stepper-motor","STEPPER MOTOR"],["rotary encoder","encoder","ROTARY ENCODER"],["joystick","joystick","JOYSTICK"],["gps module","gps-module","GPS MODULE"],["bluetooth module","bluetooth-module","BLUETOOTH MODULE"],["wifi module","wifi-module","WI-FI MODULE"],["solar panel","solar-panel","SOLAR PANEL"],["switch","switch","SWITCH"],["buzzer module","buzzer","BUZZER MODULE"],["buzzer","buzzer","BUZZER"],
  ["ultrasonic distance sensor","distance","ULTRASONIC DISTANCE SENSOR"],["ultrasonic sensor","distance","ULTRASONIC SENSOR"],
  ["temperature sensor","temperature","TEMPERATURE SENSOR"],["temp sensor","temperature","TEMPERATURE SENSOR"],
  ["humidity sensor","humidity","HUMIDITY SENSOR"],["distance sensor","distance","DISTANCE SENSOR"],
  ["motion sensor","motion","MOTION SENSOR"],["pir sensor","motion","PIR MOTION SENSOR"],
  ["light sensor","light","LIGHT SENSOR"],["ldr sensor","light","LDR LIGHT SENSOR"],
  ["soil moisture sensor","humidity","SOIL MOISTURE SENSOR"],["gas sensor","sensor","GAS SENSOR"],
  ["sound sensor","sensor","SOUND SENSOR"],["pressure sensor","sensor","PRESSURE SENSOR"],
  ["microcontroller","mcu","MICROCONTROLLER"],["esp 32","esp32","ESP32"],["esp32","esp32","ESP32"],
  ["oled display","oled","OLED DISPLAY"],["display","oled","OLED DISPLAY"],
  ["breadboard","breadboard","BREADBOARD"],["battery","battery","BATTERY"],["v8 engine","v8-engine","V8 ENGINE"],["engine mounts","engine-mounts","ENGINE MOUNTS"],["car chassis","car-chassis","CAR CHASSIS"],["chassis","car-chassis","CAR CHASSIS"],["transmission","transmission","TRANSMISSION"],["gearbox","gearbox","GEARBOX"],["differential","differential","DIFFERENTIAL"],["driveshaft","driveshaft","DRIVESHAFT"],["cooling system","cooling-system","COOLING SYSTEM"],["fuel system","fuel-system","FUEL SYSTEM"],["exhaust system","exhaust-system","EXHAUST SYSTEM"],["intake system","intake-system","INTAKE SYSTEM"],["engine control unit","ecu","ENGINE CONTROL UNIT"],["ecu","ecu","ECU"],["suspension","suspension","SUSPENSION"],["brake system","brake-system","BRAKE SYSTEM"],["alternator","alternator","ALTERNATOR"],["starter motor","starter-motor","STARTER MOTOR"],["car model","car-model","CAR MODEL"],["car","car-model","CAR MODEL"],
  ["servo motor","servo","SERVO MOTOR"],["servo","servo","SERVO"],["button","button","BUTTON"],
  ["led","led","LED"],["cube","cube","CUBE"],["sphere","sphere","SPHERE"],
  ["cylinder","cylinder","CYLINDER"],["torus","torus","TORUS"],["cone","cone","CONE"],["mcu","mcu","MCU"]
 ].sort((a,b)=>b[0].length-a[0].length);
 const found=aliases.find(([phrase])=>(" "+t+" ").includes(" "+phrase+" "));
 return found?{type:found[1],label:found[2]}:null;
}
async function handleVoiceCommand(value){
 const raw=String(value||"").trim(),t=normalizeCommand(raw);
 const hasWake=wakeMatch(t),clean=t.replace(/^(?:(?:hey\s+)?(?:buddy|my buddy|indri|thursday)(?:\s+thursday)?|wake up\s+thursday)\s*/i,"").trim();
 if(/^(?:open|show|bring up)\s+(?:the\s+)?(?:side|hand)\s+panel$/.test(clean)||/^(?:open|show)\s+(?:thursday\s+)?side$/.test(clean)){openPanel();showTab("assistant");return "Opening the THURSDAY side panel.";}
 if(/^(?:close|hide)\s+(?:the\s+)?(?:side|hand)\s+panel$/.test(clean)||/^(?:close|hide)\s+side$/.test(clean)){closePanel();return "Closing the THURSDAY side panel.";}
 if(/^(?:open|show|create)\s+(?:the\s+)?(?:creator|creator\s+tab|create\s+space|3d\s+space|electronics\s+lab|builder)$/.test(clean)||/^(?:open|show|create)\s+(?:the\s+)?creator$/.test(t)){openPanel();showTab("creator");return "Opening Creator. Add an ESP32, microcontroller, sensor or other component to your holographic workbench.";}
 if(/^(?:close|hide)\s+(?:the\s+)?create\s+space$/.test(clean)){showTab("assistant");return "Create Space is closed. Your side panel is still open.";}
 if(/^(?:open|show)\s+(?:the\s+)?(?:handwriting|whiteboard|sketch)(?:\s+canvas)?$/.test(clean)){openPanel();showTab("write");return "Opening your handwriting canvas.";}
 if(/^(?:open|show)\s+(?:the\s+)?hands?$/.test(clean)||/^(?:start|enable)\s+hand\s+tracking$/.test(clean)){openPanel();showTab("hands");return "Opening hand controls. Press Enable Hand Tracking to allow camera access.";}
 if(/^(?:stop|disable)\s+hand\s+tracking$/.test(clean)){stopCamera();return "Hand tracking is stopped.";}
 if(/^(?:clear|erase)\s+(?:the\s+)?(?:handwriting|whiteboard|canvas|drawing)$/.test(clean)){clearWriting();return "The handwriting canvas is clear.";}
 if(/^(?:save)\s+(?:the\s+)?(?:handwriting|whiteboard|canvas|drawing)$/.test(clean)){saveWriting();return "Saving your handwriting to Supabase.";}
 if(/^save\s+(?:this\s+)?(?:project|design)$/.test(clean)){saveProject();return "Saving your Create Space project to Supabase.";}
 if(/^(?:bring|show|open|load|display|list|browse|search)\s+(?:me\s+)?(?:all\s+)?(?:the\s+)?(?:electronic|electronics|electrical)?\s*(?:components|parts|component library|electronics library|arduino parts)$/i.test(clean)||/^(?:bring|show|open)\s+(?:the\s+)?electronics lab$/i.test(clean)){openPanel();showTab("creator");renderComponentCatalog("");setCreateStatus("COMPONENT LIBRARY READY · SEARCH OR SELECT A PART");return "Opening the electronics component library. You can search boards, sensors, resistors, capacitors, displays, motors, power modules and more.";}
 const component=detectComponentRequest(clean);if(component){openPanel();showTab("creator");try{const part=await addPart(component.type);if(!part)return "I could not add "+component.label+" because the 3D workbench did not finish loading.";setCreateStatus("ADDED "+component.label+" · "+space.parts.length+" COMPONENTS");return "Added "+component.label+" to your Creator workbench.";}catch(error){setCreateStatus("ADD FAILED · "+(error.message||"TRY AGAIN"));return "I could not add "+component.label+". "+(error.message||"The workbench needs to be retried.");}}
 if(/^(?:open|show)\s+(?:the\s+)?study(?:\s+mode)?$/.test(clean)){openPanel();showTab("study");return "Opening Study Mode and your lesson tracker.";}
 if(/^(?:(?:open|show|view|go to)\s+)?(?:the\s+)?(?:calendar|my calendar|full calendar)$/.test(clean)){closePanel();await window.THURSDAY_CALENDAR?.openFullScreen?.();return "Opening your full calendar.";}
 if(/^(?:open|show)\s+(?:my\s+)?(?:chat\s+)?history$/.test(clean)){openPanel();showTab("history");return "Opening your private chat history.";}
 if(hasWake&&clean===""){return null;}
 return null;
}
async function handleRecognisedSpeech(text){
 const t=String(text||"").trim();if(!t)return;
 const commandReply=await handleVoiceCommand(t);
 if(commandReply){appendChat("assistant",commandReply);if(window.speechSynthesis&&voiceActive)speak(commandReply);return;}
 if(!panel.hidden){appendChat("user",t);sendToAssistant(t);}
}
async function sendToAssistant(text){
 const input=$("messageInput"),form=$("commandForm");if(!input||!form){appendChat("assistant","The THURSDAY AI chat is not ready yet.");return;}
 input.value=String(text||"");form.requestSubmit();
}
async function submitSideMessage(event){event.preventDefault();const input=$("thursdaySideInput"),value=input.value.trim();if(!value)return;input.value="";appendChat("user",value);const commandReply=await handleVoiceCommand(value);if(commandReply){appendChat("assistant",commandReply);if(window.THURSDAY_VOICE?.active)window.THURSDAY_VOICE.speak(commandReply);return;}sendToAssistant(value);}
function showVoiceCaption(text){
 const caption=$("thursdayVoiceCaption");if(!caption)return;
 caption.textContent="THURSDAY  /  "+String(text||"").trim();
 caption.hidden=!String(text||"").trim();
}
function appendAssistantReply(text){
 if(!panel)return;
 if(!panel.hidden&&activeTab==="assistant")appendChat("assistant",text);
 else showVoiceCaption(text);
}
function normaliseSpokenText(value){return String(value||"").toLowerCase().replace(/[^a-z0-9\s']/g," ").replace(/\s+/g," ").trim();}
function interruptAssistantSpeech(transcript){
 if(!window.speechSynthesis?.speaking)return false;
 const heard=normaliseSpokenText(transcript),said=normaliseSpokenText(assistantSpeakingText);
 if(heard.length<3)return false;
 const words=heard.split(" ").filter(w=>w.length>2),overlap=words.filter(w=>said.includes(w)).length;
 if(words.length>=2&&overlap>=Math.max(2,Math.ceil(words.length*.68)))return false;
 window.speechSynthesis.cancel();assistantSpeakingText="";$("thursdayCentreOrb")?.classList.remove("is-speaking");setStandby("INTERRUPTED · LISTENING");return true;
}
function speak(text){
 const spoken=String(text||"");
 if(window.THURSDAY_VOICE?.speak){window.THURSDAY_VOICE.speak(spoken);return;}
 try{window.speechSynthesis.cancel();assistantSpeakingText=spoken;const u=new SpeechSynthesisUtterance(spoken);u.lang="en-GB";const voices=window.speechSynthesis.getVoices();const british=voices.filter(v=>/^en-GB/i.test(v.lang)).sort((a,b)=>((/natural|premium|enhanced|neural/i.test(b.name)?2:0)-(/natural|premium|enhanced|neural/i.test(a.name)?2:0)));if(british[0])u.voice=british[0];u.rate=.94;u.pitch=1;const orb=$("thursdayCentreOrb");orb?.classList.add("is-speaking");u.onend=u.onerror=()=>{assistantSpeakingText="";orb?.classList.remove("is-speaking");};window.speechSynthesis.speak(u);}
 catch(_){assistantSpeakingText="";$("thursdayCentreOrb")?.classList.remove("is-speaking");}
}
async function startVoice(){
 if(window.THURSDAY_VOICE?.start){await window.THURSDAY_VOICE.start();syncVoiceUi();return;}
 const mic=$("micButton");if(mic&&!mic.disabled)mic.click();
}
function stopVoice(){
 if(window.THURSDAY_VOICE?.stop)window.THURSDAY_VOICE.stop();
 voiceActive=false;
 if($("thursdayEnableVoice"))$("thursdayEnableVoice").hidden=false;
 syncVoiceUi();syncCentreOrb();setStandby("STANDING BY");
}
function syncVoiceUi(){
 voiceActive=Boolean(window.THURSDAY_VOICE?.active);
 if($("thursdayVoiceIndicator"))$("thursdayVoiceIndicator").textContent=voiceActive?"VOICE ON":"VOICE OFF";
 if($("thursdayVoiceToggle"))$("thursdayVoiceToggle").textContent=voiceActive?"MUTE":"MIC";
 if($("thursdayEnableVoice"))$("thursdayEnableVoice").hidden=voiceActive;
 if($("thursdayHandPrivacy"))$("thursdayHandPrivacy").textContent=voiceActive?"VOICE SESSION ACTIVE · MAIN WEBSITE RECOGNITION":"VOICE OFF · NO VOICE PROFILE SAVED";
 const b=$("thursdayGlobalVoice");if(b)b.setAttribute("aria-pressed",String(voiceActive));
 syncCentreOrb();
}
window.addEventListener("thursday:voice-state",syncVoiceUi);
window.addEventListener("thursday:voice-error",event=>{
 const message=String(event.detail?.message||"").trim();
 if(!message)return;
 if(panel&&!panel.hidden&&activeTab==="assistant")appendChat("assistant",message);
 else showVoiceCaption(message);
});
function setHandStatus(message,state){const s=state||"idle";if($("thursdayHandState"))$("thursdayHandState").textContent=message;if($("thursdayHandDot"))$("thursdayHandDot").dataset.state=s;if($("thursdayCreatorCameraStatus"))$("thursdayCreatorCameraStatus").textContent=String(message||"").toUpperCase();if($("thursdayCreatorCameraStart"))$("thursdayCreatorCameraStart").hidden=s==="live"||s==="loading";if($("thursdayCreatorCameraStop"))$("thursdayCreatorCameraStop").hidden=!(s==="live"||s==="loading");}
async function loadVision(){if(!visionPromise)visionPromise=import(VISION_URL).then(async m=>({m,vision:await m.FilesetResolver.forVisionTasks(WASM_URL)})).catch(e=>{visionPromise=null;throw e;});return visionPromise;}
function placeHandPreview(where){const preview=$("thursdayHandPreview");if(!preview||!panel)return;if(where==="creator"){const stage=panel.querySelector(".thursday-create-stage");if(stage&&preview.parentElement!==stage)stage.appendChild(preview);preview.classList.add("in-creator");}else{const handsPane=panel.querySelector("[data-hand-pane=hands]");const status=handsPane?.querySelector(".thursday-hand-status");if(handsPane&&preview.parentElement!==handsPane){if(status)status.after(preview);else handsPane.prepend(preview);}preview.classList.remove("in-creator");}}
async function startCamera(){
  if(cameraStream||handRaf||cameraStarting)return;
  cameraStarting=true;const startGeneration=++cameraStartGeneration;
  const isCurrent=()=>startGeneration===cameraStartGeneration&&!document.hidden&&Boolean(panel&&!panel.hidden)&&(activeTab==="creator"||activeTab==="hands");
  const abandon=()=>{
   if(startGeneration===cameraStartGeneration){stopCamera();return;}
   cameraStream?.getTracks().forEach(track=>track.stop());cameraStream=null;
   if(cameraVideo)cameraVideo.srcObject=null;cameraVideo=null;
  };
  placeHandPreview(activeTab==="creator"?"creator":"hands");
  setHandStatus("REQUESTING CAMERA PERMISSION…","loading");$("thursdayHandStart").disabled=true;
  try{
   if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error("Camera access needs HTTPS and a browser camera permission.");
   try{
    cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"user"},width:{ideal:480},height:{ideal:360},frameRate:{ideal:20,max:20}}});
   }catch(error){
    if(error?.name==="OverconstrainedError"||error?.name==="ConstraintNotSatisfiedError")cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:true});
    else throw error;
   }
   if(!isCurrent()){abandon();return;}
   cameraVideo=$("thursdayHandVideo");cameraVideo.muted=true;cameraVideo.autoplay=true;cameraVideo.playsInline=true;cameraVideo.srcObject=cameraStream;
   if(!cameraVideo.videoWidth)await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error("Camera opened but no video frames arrived. Check Chrome camera permission and close other camera apps.")),8000);
    cameraVideo.onloadedmetadata=()=>{clearTimeout(timer);resolve();};
   });
   if(!isCurrent()){abandon();return;}
   await cameraVideo.play();
   if(!isCurrent()){abandon();return;}
   if(!cameraVideo.videoWidth||!cameraVideo.videoHeight)throw new Error("Chrome opened the camera but no frames are arriving. Check site permissions and close apps using the camera.");
   $("thursdayHandPlaceholder").hidden=true;lastHandVideoTs=-1;
   setHandStatus("LOADING TWO-HAND MODEL…","loading");
   const {m,vision}=await loadVision();
   if(!isCurrent()){abandon();return;}
   const opts={runningMode:"VIDEO",numHands:2,minHandDetectionConfidence:.55,minHandPresenceConfidence:.50,minTrackingConfidence:.45};
   let nextLandmarker=null;
   try{nextLandmarker=await m.HandLandmarker.createFromOptions(vision,{...opts,baseOptions:{modelAssetPath:MODEL_URL,delegate:"GPU"}});}
   catch(gpuError){
    if(!isCurrent()){abandon();return;}
    nextLandmarker=await m.HandLandmarker.createFromOptions(vision,{...opts,baseOptions:{modelAssetPath:MODEL_URL,delegate:"CPU"}});
   }
   if(!isCurrent()){try{nextLandmarker?.close();}catch(_){}abandon();return;}
   landmarker=nextLandmarker;
   cameraStream.getVideoTracks().forEach(track=>track.addEventListener("ended",()=>{if(cameraStream)stopCamera();},{once:true}));
   $("thursdayHandStart").disabled=true;$("thursdayHandStop").disabled=false;
   setHandStatus("CAMERA ON · SHOW BOTH HANDS","live");handRaf=requestAnimationFrame(detectHands);
  }catch(e){
   if(startGeneration!==cameraStartGeneration)return;
   const message=e?.name==="NotAllowedError"||e?.name==="SecurityError"?"CAMERA BLOCKED · CLICK THE LOCK ICON IN CHROME AND ALLOW CAMERA.":
    e?.name==="NotFoundError"?"NO CAMERA FOUND · CONNECT OR SELECT A WEBCAM.":
    e?.name==="NotReadableError"?"CAMERA IS BUSY · CLOSE OTHER APPS USING IT AND RETRY.":e.message||"CAMERA COULD NOT START.";
   stopCamera();setHandStatus(message,"error");
  }finally{cameraStarting=false;}
}
function stopCamera(){
  cameraStartGeneration++;
  if(handRaf)cancelAnimationFrame(handRaf);handRaf=0;twoHandGesture=null;spaceOrbit=null;lastHandVideoTs=-1;lastHandDetectAt=0;handPinching=false;smoothedHand=null;finishHandGesture();try{landmarker?.close();}catch(_){}landmarker=null;
  cameraStream?.getTracks().forEach(t=>t.stop());cameraStream=null;if(cameraVideo)cameraVideo.srcObject=null;cameraVideo=null;const overlay=$("thursdayHandOverlay");if(overlay){const ctx=overlay.getContext("2d");ctx?.clearRect(0,0,overlay.width,overlay.height);}if($("thursdayHandCount"))$("thursdayHandCount").textContent="0 / 2 HANDS";
  if($("thursdayHandPlaceholder"))$("thursdayHandPlaceholder").hidden=false;if($("thursdayHandStart"))$("thursdayHandStart").disabled=false;if($("thursdayHandStop"))$("thursdayHandStop").disabled=true;
  $("thursdayHandCursor")?.classList.remove("visible","pinched");setHandStatus("CAMERA OFF · READY","idle");
  if($("thursdayHandPrivacy"))$("thursdayHandPrivacy").textContent=voiceActive?"VOICE RECOGNITION ACTIVE · NO PROFILE SAVED":"NO VOICE PROFILE SAVED · CAMERA OFF";
}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function pinchRatio(hand){return distance(hand[4],hand[8])/Math.max(.001,distance(hand[5],hand[17]));}
const HAND_LINKS=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function drawHandOverlay(hands){const canvas=$("thursdayHandOverlay");if(!canvas||!cameraVideo)return;const w=cameraVideo.videoWidth||1280,h=cameraVideo.videoHeight||720;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}const ctx=canvas.getContext("2d");ctx.clearRect(0,0,w,h);hands.forEach((hand,index)=>{const color=index===0?"#63efff":"#c19aff";ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=Math.max(2,w/500);ctx.shadowColor=color;ctx.shadowBlur=0;HAND_LINKS.forEach(([a,b])=>{ctx.beginPath();ctx.moveTo((1-hand[a].x)*w,hand[a].y*h);ctx.lineTo((1-hand[b].x)*w,hand[b].y*h);ctx.stroke();});hand.forEach((p,i)=>{ctx.beginPath();ctx.arc((1-p.x)*w,p.y*h,i===0?Math.max(5,w/180):Math.max(3,w/300),0,Math.PI*2);ctx.fill();});ctx.shadowBlur=0;});if($("thursdayHandCount"))$("thursdayHandCount").textContent=hands.length+" / 2 HAND"+(hands.length===1?"":"S");}
function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
function normalAngle(v){while(v>Math.PI)v-=Math.PI*2;while(v< -Math.PI)v+=Math.PI*2;return v;}
function palmCenter(hand){return{x:(hand[0].x+hand[5].x+hand[9].x+hand[13].x+hand[17].x)/5,y:(hand[0].y+hand[5].y+hand[9].y+hand[13].y+hand[17].y)/5};}
function updateTwoHandControls(hands){
 if(!spaceReady||activeTab!=="creator"||hands.length<2)return false;
 const pair=hands.slice(0,2).map(hand=>({hand,center:palmCenter(hand)})).sort((a,b)=>a.center.x-b.center.x);
 const left=pair[0].center,right=pair[1].center;
 const midpoint={x:1-(left.x+right.x)/2,y:(left.y+right.y)/2};
 const span=Math.max(.07,distance(left,right)),angle=Math.atan2(right.y-left.y,right.x-left.x);
 const leftPinch=pinchRatio(pair[0].hand)<.36,rightPinch=pinchRatio(pair[1].hand)<.36;
 const mode=leftPinch&&rightPinch?"scale":(!leftPinch&&!rightPinch?"camera":"mixed");
 if(mode==="mixed"){twoHandGesture=null;return false;}
 const inspectionActive=Boolean(inspectionPreview&&inspectionPanel&&!inspectionPanel.hidden);
 const gestureTarget=inspectionActive?inspectionPreview.model:space.selected;
 if(!twoHandGesture||twoHandGesture.mode!==mode||(mode==="scale"&&twoHandGesture.part!==gestureTarget)){
  if(handGesture)finishHandGesture();handPinching=false;smoothedHand=null;
  const T=space.THREE,baseCamera=space.camera.position.clone(),baseTarget=space.target.clone();
  const baseOffset=baseCamera.clone().sub(baseTarget),baseForward=baseTarget.clone().sub(baseCamera).normalize();
  const baseRight=new T.Vector3().crossVectors(baseForward,new T.Vector3(0,1,0)).normalize();
  const flatForward=new T.Vector3(baseForward.x,0,baseForward.z).normalize();
  const part=mode==="scale"?gestureTarget:null;
  twoHandGesture={mode,span,midpoint,angle,baseCamera,baseTarget,baseOffset,baseDistance:baseOffset.length(),baseRight,flatForward,
    smoothSpan:span,smoothMidpoint:{x:midpoint.x,y:midpoint.y},smoothAngle:angle,
    part,partScale:part?.scale.x||1,partRotation:part?.rotation.y||0,
    partRotationX:part?.rotation.x||0,partPosition:part?.position.clone()||null};
  return true;
 }
 const g=twoHandGesture;
 g.smoothSpan=g.smoothSpan*.72+span*.28;
 g.smoothMidpoint.x=g.smoothMidpoint.x*.72+midpoint.x*.28;
 g.smoothMidpoint.y=g.smoothMidpoint.y*.72+midpoint.y*.28;
 g.smoothAngle+=normalAngle(angle-g.smoothAngle)*.28;
 if(mode==="camera"){
  const zoomRatio=clamp(g.smoothSpan/g.span,.62,1.75);
  const desiredDistance=clamp(g.baseDistance/zoomRatio,2.8,30);
  const dx=g.smoothMidpoint.x-g.midpoint.x,dy=g.smoothMidpoint.y-g.midpoint.y;
  const panScale=g.baseDistance*1.65;
  const target=g.baseTarget.clone().add(g.baseRight.clone().multiplyScalar(-dx*panScale)).add(g.flatForward.clone().multiplyScalar(dy*panScale));
  target.x=clamp(target.x,-14,14);target.z=clamp(target.z,-14,14);
  const sphericalState=new space.THREE.Spherical().setFromVector3(g.baseOffset.clone());
  sphericalState.theta-=normalAngle(g.smoothAngle-g.angle)*.8;
  const direction=new space.THREE.Vector3().setFromSpherical(sphericalState).normalize();
  space.target.copy(target);space.camera.position.copy(target.clone().add(direction.multiplyScalar(desiredDistance)));space.camera.lookAt(target);
 }else if(g.part&&(inspectionActive?inspectionPreview?.model===g.part:space.selected===g.part)&&g.partPosition){
  const ratio=g.smoothSpan/g.span,dx=g.smoothMidpoint.x-g.midpoint.x,dy=g.smoothMidpoint.y-g.midpoint.y;
  g.part.scale.setScalar(clamp(g.partScale*ratio,.16,7));
  g.part.rotation.y=g.partRotation+normalAngle(g.smoothAngle-g.angle);
  g.part.rotation.x=clamp(g.partRotationX+dy*1.5,-1.25,1.25);
  g.part.position.x=clamp(g.partPosition.x+dx*5.2,-3,3);
  g.part.position.z=clamp(g.partPosition.z+dy*3.8,-1.55,1.55);
  if(!inspectionActive)refreshAttachedWires(g.part);
 }
 return true;
}
function handIsFist(hand){
 const fingers=[[8,6],[12,10],[16,14],[20,18]];let curled=0;
 for(const [tip,pip] of fingers){if(distance(hand[tip],hand[0])<distance(hand[pip],hand[0])*1.18)curled++;}
 return curled>=3&&pinchRatio(hand)>.18;
}
function handIsOpenPalm(hand){
 const fingers=[[8,6],[12,10],[16,14],[20,18]];let extended=0;
 for(const [tip,pip] of fingers){if(distance(hand[tip],hand[0])>distance(hand[pip],hand[0])*1.22)extended++;}
 return extended>=3&&pinchRatio(hand)>.52;
}
function handleAssemblyGesture(hands,now){
 if(activeTab!=="creator"||!spaceReady)return false;
 if(now<assemblyGesture.consumeUntil)return true;
 if(hands.length<2){
  if(assemblyGesture.armed&&now-assemblyGesture.lastSeen<650)return true;
  if(now-assemblyGesture.lastSeen>=650){assemblyGesture.sinceFists=0;assemblyGesture.armed=false;assemblyGesture.openSince=0;}
  return false;
 }
 const fists=handIsFist(hands[0])&&handIsFist(hands[1]),open=handIsOpenPalm(hands[0])&&handIsOpenPalm(hands[1]);
 assemblyGesture.lastSeen=now;
 if(fists){
  if(!assemblyGesture.sinceFists)assemblyGesture.sinceFists=now;
  assemblyGesture.openSince=0;
  if(now-assemblyGesture.sinceFists>=360)assemblyGesture.armed=true;
  setHandStatus(assemblyGesture.armed?"BOTH FISTS DETECTED · OPEN BOTH HANDS TO EXPLODE / ASSEMBLE":"HOLD BOTH FISTS · ARMING ASSEMBLY GESTURE","live");
  return true;
 }
 if(assemblyGesture.armed){
  if(open){
   if(!assemblyGesture.openSince)assemblyGesture.openSince=now;
   setHandStatus("BOTH HANDS OPEN · CONFIRMING MODEL ACTION","live");
   if(now-assemblyGesture.openSince>=260){toggleExplodedView();assemblyGesture.armed=false;assemblyGesture.sinceFists=0;assemblyGesture.openSince=0;assemblyGesture.consumeUntil=now+520;}
   return true;
  }
  assemblyGesture.openSince=0;setHandStatus("GESTURE ARMED · OPEN BOTH HANDS TO CONTINUE","live");return true;
 }
 assemblyGesture.sinceFists=0;assemblyGesture.openSince=0;return false;
}
function detectHands(now){
 if(now-lastHandDetectAt<45){handRaf=requestAnimationFrame(detectHands);return;}lastHandDetectAt=now;
 if(!cameraVideo||!landmarker||cameraVideo.readyState<2||!cameraVideo.videoWidth){handRaf=requestAnimationFrame(detectHands);return;}
 try{
  if(cameraVideo.currentTime===lastHandVideoTs){handRaf=requestAnimationFrame(detectHands);return;}
  lastHandVideoTs=cameraVideo.currentTime;
  const result=landmarker.detectForVideo(cameraVideo,now),hands=result.landmarks||[];
  drawHandOverlay(hands);
  if(handleAssemblyGesture(hands,now)){twoHandGesture=null;if(handGesture)finishHandGesture();handPinching=false;smoothedHand=null;$("thursdayHandCursor").classList.remove("visible","pinched");handRaf=requestAnimationFrame(detectHands);return;}
  if(activeTab==="creator"&&hands.length>=2&&updateTwoHandControls(hands)){
   $("thursdayHandCursor").classList.remove("visible","pinched");
   setHandStatus(twoHandGesture?.mode==="scale"?"TWO-HAND PINCH · MOVE / SCALE / ROTATE MODEL":"TWO OPEN HANDS · SPREAD TO ZOOM · MOVE TO PAN","live");
   handRaf=requestAnimationFrame(detectHands);return;
  }
  twoHandGesture=null;
  if(!hands.length){
   finishHandGesture();handPinching=false;smoothedHand=null;
   $("thursdayHandCursor").classList.remove("visible","pinched");
   setHandStatus("CAMERA ON · NO HANDS IN FRAME","live");
  }else{
   const candidates=hands.slice(0,2).map(hand=>({hand,ratio:pinchRatio(hand)}));
   const active=candidates.find(item=>item.ratio<(handPinching?.50:.36))||candidates[0];
   const hand=active.hand,ratio=active.ratio,next=handPinching?ratio<.50:ratio<.36;
   const point=next?{x:(hand[4].x+hand[8].x)/2,y:(hand[4].y+hand[8].y)/2}:hand[8];
   const raw={x:(1-point.x)*innerWidth,y:point.y*innerHeight};
   smoothedHand=smoothedHand?{x:smoothedHand.x*.62+raw.x*.38,y:smoothedHand.y*.62+raw.y*.38}:raw;
   const x=smoothedHand.x,y=smoothedHand.y,c=$("thursdayHandCursor");
   c.style.transform="translate3d("+Math.round(x)+"px,"+Math.round(y)+"px,0)";c.classList.add("visible");
   if(next&&!handPinching)beginHandGesture(x,y);
   else if(next&&handPinching)moveHandGesture(x,y);
   else if(!next&&handPinching)finishHandGesture();
   handPinching=next;c.classList.toggle("pinched",next);
   setHandStatus(hands.length===2?(next?"ONE-HAND PINCH · SELECT / PLACE":"2 HANDS DETECTED · PINCH TO SCALE OR SPREAD TO ZOOM"):(next?"PINCH · GRAB / DRAG / DROP":"1 HAND DETECTED · SHOW SECOND HAND TO ZOOM"),"live");
  }
 }catch(e){setHandStatus("TRACKING ERROR · "+(e.message||"TRY AGAIN"),"error");}
 handRaf=requestAnimationFrame(detectHands);
}
function beginHandGesture(x,y){
 const over=document.elementFromPoint(x,y),target=over?.closest("button");
 if(target&&panel.contains(target)&&!target.disabled&&target.dataset.addPart){handGesture={type:"palette",target,partType:target.dataset.addPart,x,y,moved:false};return;}
 if(target&&panel.contains(target)&&!target.disabled){handGesture={type:"click",target,x,y,moved:false};return;}
 if(activeTab==="write"){writeAt(x,y,true);handGesture={type:"write"};return;}
 if(activeTab==="creator"&&inspectionPreview&&inspectionPanel&&!inspectionPanel.hidden){const preview=$("thursdayInspectionCanvas"),r=preview?.getBoundingClientRect();if(r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom){spaceHandDown(x,y);handGesture={type:"space",x,y,startedAt:performance.now(),moved:false};return;}}
 if(activeTab==="creator"&&spaceReady){const r=$("thursdayCreateCanvas").getBoundingClientRect();if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom){spaceHandDown(x,y);handGesture={type:"space",x,y,startedAt:performance.now(),moved:false};return;}}
 const bar=$("thursdayHandTitlebar"),r=bar.getBoundingClientRect();if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom){const p=panel.getBoundingClientRect();handGesture={type:"panel",left:p.left,top:p.top,x,y};}
}
function moveHandGesture(x,y){
 if(!handGesture)return;
 if(handGesture.type==="write")writeAt(x,y,false);
 else if(handGesture.type==="space"){if(Math.hypot(x-handGesture.x,y-handGesture.y)>12)handGesture.moved=true;spaceHandMove(x,y);}
 else if(handGesture.type==="panel"){panel.style.left=Math.max(8,Math.min(innerWidth-150,handGesture.left+x-handGesture.x))+"px";panel.style.top=Math.max(8,Math.min(innerHeight-100,handGesture.top+y-handGesture.y))+"px";panel.style.right="auto";}
 else if(handGesture.type==="palette"){if(Math.hypot(x-handGesture.x,y-handGesture.y)>12)handGesture.moved=true;handGesture.x=x;handGesture.y=y;}
 else if(handGesture.type==="click"&&Math.hypot(x-handGesture.x,y-handGesture.y)>14)handGesture.moved=true;
}
function finishHandGesture(){
 if(handGesture?.type==="space"){const inspecting=Boolean(spacePointer?.inspect),tap=!inspecting&&!handGesture.moved&&performance.now()-handGesture.startedAt<700,part=space?.selected,hit=lastSpaceHit;spaceHandUp();if(tap&&part&&hit)openComponentInspection(part,hit);}
 if(handGesture?.type==="write")finishWriting();
 if(handGesture?.type==="palette"&&handGesture.target?.isConnected&&!handGesture.target.disabled){const r=$("thursdayCreateCanvas").getBoundingClientRect(),x=handGesture.x,y=handGesture.y;if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)addPartAt(handGesture.partType,x,y);else if(!handGesture.moved)handGesture.target.click();else setCreateStatus("RELEASE THE COMPONENT OVER THE WORKBENCH TO PLACE IT");}
 if(handGesture?.type==="click"&&!handGesture.moved&&handGesture.target?.isConnected&&!handGesture.target.disabled)handGesture.target.click();handGesture=null;
}
function installPanelPointerDrag(){
 const bar=$("thursdayHandTitlebar");let drag=null;
 bar.addEventListener("pointerdown",e=>{if(document.body.classList.contains("thursday-workspace-fullscreen")||e.target.closest("button"))return;const r=panel.getBoundingClientRect();drag={x:e.clientX,y:e.clientY,left:r.left,top:r.top};bar.setPointerCapture?.(e.pointerId);});
 bar.addEventListener("pointermove",e=>{if(!drag)return;panel.style.left=Math.max(8,Math.min(innerWidth-150,drag.left+e.clientX-drag.x))+"px";panel.style.top=Math.max(8,Math.min(innerHeight-100,drag.top+e.clientY-drag.y))+"px";panel.style.right="auto";});
 ["pointerup","pointercancel","lostpointercapture"].forEach(n=>bar.addEventListener(n,()=>drag=null));
}
function canvasPoint(canvas,x,y){const r=canvas.getBoundingClientRect();return{x:(x-r.left)/r.width*canvas.width,y:(y-r.top)/r.height*canvas.height};}
function installWritingPointer(){
 const canvas=$("thursdayHandCanvas");
 canvas.addEventListener("pointerdown",e=>{canvas.setPointerCapture?.(e.pointerId);writeAt(e.clientX,e.clientY,true);});
 canvas.addEventListener("pointermove",e=>{if(currentStroke)writeAt(e.clientX,e.clientY,false);});
 ["pointerup","pointercancel","lostpointercapture"].forEach(n=>canvas.addEventListener(n,finishWriting));
}
function writeAt(x,y,start){
 const canvas=$("thursdayHandCanvas"),p=canvasPoint(canvas,x,y),ctx=canvas.getContext("2d");
 if(start){currentStroke={color:"#c9ffff",width:7,points:[p]};strokes.push(currentStroke);ctx.beginPath();ctx.moveTo(p.x,p.y);}
 else if(currentStroke){currentStroke.points.push(p);ctx.beginPath();ctx.moveTo(currentStroke.points[currentStroke.points.length-2].x,currentStroke.points[currentStroke.points.length-2].y);ctx.lineTo(p.x,p.y);ctx.lineWidth=7;ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle="#c9ffff";ctx.stroke();}
}
function finishWriting(){currentStroke=null;}
function clearWriting(){strokes=[];const c=$("thursdayHandCanvas");if(c){const ctx=c.getContext("2d");ctx.clearRect(0,0,c.width,c.height);}}
function drawSavedStrokes(){
 const c=$("thursdayHandCanvas");if(!c)return;const ctx=c.getContext("2d");ctx.clearRect(0,0,c.width,c.height);
 strokes.forEach(s=>{if(!s.points?.length)return;ctx.beginPath();ctx.moveTo(s.points[0].x,s.points[0].y);s.points.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));ctx.lineWidth=s.width||7;ctx.strokeStyle=s.color||"#c9ffff";ctx.lineCap="round";ctx.lineJoin="round";ctx.stroke();});
}
function startNewStickyNote(){
 activeStickyNoteKey=null;$("thursdayNoteTitle").value="";$("thursdayNoteBody").value="";
 $("thursdayNoteUpdated").textContent="NEW NOTE";$("thursdayNotesStatus").textContent="NEW NOTE · NOT SAVED";
 document.querySelectorAll(".thursday-note-entry").forEach(item=>item.classList.remove("active"));$("thursdayNoteTitle")?.focus();
}
function selectStickyNote(note){
 if(!note)return;activeStickyNoteKey=note.record_key;
 $("thursdayNoteTitle").value=String(note.payload?.title||"");$("thursdayNoteBody").value=String(note.payload?.content||"");
 $("thursdayNoteUpdated").textContent="UPDATED "+(note.updated_at?new Date(note.updated_at).toLocaleString():"");
 $("thursdayNotesStatus").textContent="EDITING SAVED NOTE";
 document.querySelectorAll(".thursday-note-entry").forEach(item=>item.classList.toggle("active",item.dataset.noteKey===note.record_key));
}
function renderStickyNotes(){
 const host=$("thursdayNotesList");if(!host)return;host.replaceChildren();
 if(!stickyNotes.length){const empty=document.createElement("p");empty.className="thursday-notes-empty";empty.textContent="No saved notes yet. Start a new note on the right.";host.append(empty);return;}
 stickyNotes.forEach(note=>{
  const button=document.createElement("button");button.type="button";button.className="thursday-note-entry";button.dataset.noteKey=note.record_key;
  const title=document.createElement("strong");title.textContent=String(note.payload?.title||"Untitled note");
  const preview=document.createElement("span");preview.textContent=String(note.payload?.content||"").replace(/\s+/g," ").slice(0,110)||"No text yet";
  const date=document.createElement("small");date.textContent=note.updated_at?new Date(note.updated_at).toLocaleDateString():"";
  button.append(title,preview,date);button.addEventListener("click",()=>selectStickyNote(note));host.append(button);
 });
 if(activeStickyNoteKey)host.querySelectorAll(".thursday-note-entry").forEach(item=>item.classList.toggle("active",item.dataset.noteKey===activeStickyNoteKey));
}
async function loadStickyNotes(){
 const host=$("thursdayNotesList"),status=$("thursdayNotesStatus");if(!host)return;host.textContent="SYNCING PRIVATE NOTES…";
 try{
  const {client}=await cloudClient();
  const {data,error}=await client.from("thursday_workspace").select("record_key,payload,updated_at").eq("record_type","note").like("record_key","sticky-note:%").order("updated_at",{ascending:false}).limit(100);
  if(error)throw error;stickyNotes=(data||[]).filter(row=>row?.payload?.kind==="sticky-note-v1");renderStickyNotes();
  if(activeStickyNoteKey){const current=stickyNotes.find(note=>note.record_key===activeStickyNoteKey);if(current)selectStickyNote(current);}
  else if(stickyNotes.length)selectStickyNote(stickyNotes[0]);else startNewStickyNote();
  if(status&&!activeStickyNoteKey)status.textContent=stickyNotes.length?"NOTES READY":"NO SAVED NOTES YET";
 }catch(error){host.textContent="Private notes are unavailable: "+(error.message||"Check your THURSDAY private session.");if(status)status.textContent="PRIVATE NOTE SYNC UNAVAILABLE";}
}
async function saveStickyNote(event){
 event?.preventDefault();const title=$("thursdayNoteTitle")?.value.trim()||"Untitled note",content=$("thursdayNoteBody")?.value.trim()||"",status=$("thursdayNotesStatus");
 if(!content){if(status)status.textContent="WRITE SOMETHING BEFORE SAVING";$("thursdayNoteBody")?.focus();return;}
 const previous=stickyNotes.find(note=>note.record_key===activeStickyNoteKey);
 const key=activeStickyNoteKey||("sticky-note:"+(window.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8))),now=new Date().toISOString();
 try{
  if(status)status.textContent="SAVING TO PRIVATE WORKSPACE…";
  await saveWorkspaceRecord(key,{kind:"sticky-note-v1",title,content,createdAt:previous?.payload?.createdAt||now,updatedAt:now},"note");
  activeStickyNoteKey=key;await loadStickyNotes();if(status)status.textContent="SAVED TO YOUR PRIVATE THURSDAY WORKSPACE";
 }catch(error){if(status)status.textContent=error.message||"Could not save this note.";}
}
async function cloudClient(){
 if(window.THURSDAY_SUPABASE_READY)await window.THURSDAY_SUPABASE_READY;
 const client=window.THURSDAY_SUPABASE_CLIENT;
 if(!client)throw new Error("THURSDAY is not connected to its Supabase project. Saving is disabled until the cloud session is ready.");
 const {data,error}=await client.auth.getSession();if(error)throw error;if(!data.session?.user?.id)throw new Error("Supabase session is missing.");
 return {client,userId:data.session.user.id};
}
async function saveWorkspaceRecord(key,payload,recordType="note"){
 const {client,userId}=await cloudClient();
 const allowedRecordType=["task","note","message","memory"].includes(recordType)?recordType:"note";
 const row={user_id:userId,record_type:allowedRecordType,record_key:key,payload,updated_at:new Date().toISOString()};
 const {error}=await client.from("thursday_workspace").upsert(row,{onConflict:"user_id,record_type,record_key"});
 if(error)throw new Error("Supabase save failed: "+error.message);
}
async function saveWriting(){
 try{finishWriting();await saveWorkspaceRecord(HANDWRITING_KEY,{kind:"handwriting",width:1200,height:720,strokes});$("thursdayWritingStatus").textContent="SAVED TO SUPABASE · "+strokes.length+" STROKES";}
 catch(e){$("thursdayWritingStatus").textContent=e.message||"Could not save to Supabase.";}
}
async function loadWriting(){
 try{const {client}=await cloudClient();const {data,error}=await client.from("thursday_workspace").select("payload").eq("record_type","note").eq("record_key",HANDWRITING_KEY).maybeSingle();if(error)throw error;if(data?.payload?.kind==="handwriting"){strokes=Array.isArray(data.payload.strokes)?data.payload.strokes:[];drawSavedStrokes();$("thursdayWritingStatus").textContent="LOADED FROM SUPABASE";}}
 catch(e){$("thursdayWritingStatus").textContent=e.message||"No cloud handwriting found.";}
}
function studyToday(){return new Date().toLocaleDateString("en-CA");}
function selectedStudyProfile(){
 return {
  classLevel:$("thursdayStudyClass")?.value.trim()||"Class 9",
  board:$("thursdayStudyBoard")?.value||"CBSE",
  transitionMonth:$("thursdayStudyTransition")?.value.trim()||"January",
  dailyTargetMinutes:Math.max(15,Math.min(360,Number($("thursdayStudyDailyTarget")?.value)||60))
 };
}
async function saveStudyProfile(){
 try{
  studyProfile=selectedStudyProfile();
  await saveWorkspaceRecord("study:profile",{kind:"study-profile-v1",...studyProfile,updatedAt:new Date().toISOString()},"note");
  $("thursdayStudyStatus").textContent="STUDY PLAN SAVED TO YOUR PRIVATE SUPABASE WORKSPACE";
 }catch(error){$("thursdayStudyStatus").textContent=error.message||"Could not save study plan.";}
}
function studyLessonContext(payload){
 const p=payload||{},profile=selectedStudyProfile();
 return {classLevel:p.classLevel||profile.classLevel,board:p.board||profile.board,subject:p.subject||"",chapter:p.chapter||"",lesson:p.lesson||"",dueDate:p.dueDate||null,teacherNotes:p.notes||"",level:"school curriculum",answerStyle:"step-by-step and age-appropriate"};
}
function sendStudyQuestion(payload,mode){
 selectedStudyContext=studyLessonContext(payload);
 const details=[selectedStudyContext.classLevel,selectedStudyContext.board,selectedStudyContext.subject,selectedStudyContext.chapter,selectedStudyContext.lesson].filter(Boolean).join(" · ");
 const task=mode==="formula"
  ?"Create an exam-ready formula and important-points sheet for this exact lesson. Include each formula, what every symbol means, units, when to use it, one worked example, common mistakes, and three quick practice questions. Clearly separate syllabus content from helpful extension material."
  :mode==="quiz"
  ?"Quiz me on this exact lesson one question at a time. Start at my class level, wait for my answer, then explain the correction and track the weak topic."
  :"Teach me this exact lesson from the beginning. Explain the concepts in small steps, use a simple example, check my understanding, and give a short recap.";
 sendToAssistant("Please help with my current school lesson. My class and course: "+details+". My teacher's notes: "+(selectedStudyContext.teacherNotes||"No teacher notes entered yet.")+". "+task+" Search relevant reputable educational sources for the exact syllabus/topic, prefer official NCERT and CBSE material when applicable, and cite the sources you actually used. Do not invent a textbook page or claim that a formula is in my syllabus unless the sources support it.");
}
async function loadStudy(){
 const list=$("thursdayStudyList");if(!list)return;
 try{
  const {client}=await cloudClient();
  const [taskResult,noteResult]=await Promise.all([
   client.from("thursday_workspace").select("record_key,payload,updated_at,record_type").eq("record_type","task").like("record_key","study:%").order("updated_at",{ascending:false}).limit(150),
   client.from("thursday_workspace").select("record_key,payload,updated_at,record_type").eq("record_type","note").like("record_key","study:%").order("updated_at",{ascending:false}).limit(100)
  ]);
  if(taskResult.error)throw taskResult.error;if(noteResult.error)throw noteResult.error;
  const merged=new Map();[...(noteResult.data||[]),...(taskResult.data||[])].forEach(row=>merged.set(row.record_key,row));
  studyRows=[...merged.values()].sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at));
  const profile=studyRows.find(row=>row.payload?.kind==="study-profile-v1")?.payload;
  if(profile){
   if($("thursdayStudyClass"))$("thursdayStudyClass").value=profile.classLevel||"Class 9";
   if($("thursdayStudyBoard"))$("thursdayStudyBoard").value=profile.board||"CBSE";
   if($("thursdayStudyTransition"))$("thursdayStudyTransition").value=profile.transitionMonth||"January";
   if($("thursdayStudyDailyTarget"))$("thursdayStudyDailyTarget").value=profile.dailyTargetMinutes||60;
  }
  const lessons=studyRows.filter(row=>row.payload?.kind==="study-lesson-v2"||row.payload?.kind==="study-lesson-v1"||(!row.payload?.kind&&!row.record_key.includes(":session:")));
  const sessions=studyRows.filter(row=>row.payload?.kind==="study-session-v1");
  const today=studyToday(),done=lessons.filter(row=>row.payload?.done).length;
  const dueToday=lessons.filter(row=>!row.payload?.done&&row.payload?.dueDate===today).length;
  const todayMinutes=sessions.filter(row=>(row.payload?.date||"")===today).reduce((sum,row)=>sum+(Number(row.payload?.minutes)||0),0);
  const totalMinutes=sessions.reduce((sum,row)=>sum+(Number(row.payload?.minutes)||0),0);
  $("thursdayStudySummary").textContent=lessons.length+" LESSONS · "+done+" COMPLETED · "+dueToday+" DUE TODAY · "+todayMinutes+" MIN TODAY / "+totalMinutes+" MIN TOTAL";
  const sessionSelect=$("thursdayStudySessionLesson");
  if(sessionSelect){
   sessionSelect.replaceChildren();
   const blank=document.createElement("option");blank.value="";blank.textContent="General study session";sessionSelect.append(blank);
   lessons.forEach(row=>{const option=document.createElement("option");option.value=row.record_key;option.textContent=(row.payload?.subject||"Study")+" · "+(row.payload?.lesson||"Lesson");sessionSelect.append(option);});
  }
  list.replaceChildren();
  if(!lessons.length){const empty=document.createElement("p");empty.className="thursday-study-empty";empty.textContent="No lessons yet. Add your first Class 9 lesson above. Your Class 10 transition plan can stay here too.";list.append(empty);}
  lessons.forEach(row=>{
   const payload=row.payload||{},item=document.createElement("article");item.className="thursday-study-item";
   const details=document.createElement("div");details.className="thursday-study-item-copy";
   const title=document.createElement("strong");title.textContent=payload.lesson||"Untitled lesson";
   const meta=document.createElement("span");meta.textContent=[payload.subject,payload.chapter,payload.classLevel,payload.dueDate?"Due "+payload.dueDate:null,(payload.minutes||30)+" min planned"].filter(Boolean).join(" · ");
   const notes=document.createElement("small");notes.textContent=payload.notes||"No teacher notes added.";
   details.append(title,meta,notes);
   const actions=document.createElement("div");actions.className="thursday-study-actions";
   const ask=document.createElement("button");ask.type="button";ask.textContent="TEACH ME";ask.addEventListener("click",()=>sendStudyQuestion(payload,"teach"));
   const formulas=document.createElement("button");formulas.type="button";formulas.textContent="FORMULAS";formulas.addEventListener("click",()=>sendStudyQuestion(payload,"formula"));
   const quiz=document.createElement("button");quiz.type="button";quiz.textContent="QUIZ";quiz.addEventListener("click",()=>sendStudyQuestion(payload,"quiz"));
   const complete=document.createElement("button");complete.type="button";complete.textContent=payload.done?"COMPLETED · MARK AGAIN":"MARK COMPLETE";
   complete.addEventListener("click",async()=>{try{await saveWorkspaceRecord(row.record_key,{...payload,done:!payload.done,completedAt:!payload.done?new Date().toISOString():null},row.record_type||"task");await loadStudy();}catch(error){$("thursdayStudyStatus").textContent=error.message||"Could not update lesson."; }});
   actions.append(ask,formulas,quiz,complete);item.append(details,actions);list.append(item);
  });
  const sessionList=$("thursdayStudySessions");if(sessionList){
   sessionList.replaceChildren();
   sessions.slice(0,6).forEach(row=>{const item=document.createElement("article");item.className="thursday-study-session";const title=document.createElement("strong");title.textContent=(row.payload?.subject||"Study")+" · "+(row.payload?.minutes||0)+" minutes";const meta=document.createElement("span");meta.textContent=(row.payload?.date||"")+(row.payload?.lesson?" · "+row.payload.lesson:"")+(row.payload?.reflection?" · "+row.payload.reflection:"");item.append(title,meta);sessionList.append(item);});
   if(!sessions.length)sessionList.textContent="Your logged study sessions will appear here.";
  }
  if(!selectedStudyContext&&lessons.length)selectedStudyContext=studyLessonContext(lessons[0].payload);
  $("thursdayStudyStatus").textContent="SYNCED WITH YOUR PRIVATE SUPABASE WORKSPACE · "+lessons.length+" LESSONS / "+sessions.length+" STUDY SESSIONS";
 }catch(error){$("thursdayStudyStatus").textContent=error.message||"Could not load study progress.";}
}
async function addStudyLesson(event){
 event.preventDefault();
 const subject=$("thursdayStudySubject").value.trim(),chapter=$("thursdayStudyChapter").value.trim(),lesson=$("thursdayStudyLesson").value.trim();
 if(!subject||!lesson)return;
 const profile=selectedStudyProfile(),minutes=Math.max(5,Math.min(300,Number($("thursdayStudyMinutes").value)||30));
 const dueDate=$("thursdayStudyDueDate").value||null,notes=$("thursdayStudyNotes").value.trim();
 const key="study:lesson:"+crypto.randomUUID();
 try{
  await saveStudyProfile();
  await saveWorkspaceRecord(key,{kind:"study-lesson-v2",...profile,subject,chapter,lesson,minutes,dueDate,notes,done:false,createdAt:new Date().toISOString()},"task");
  $("thursdayStudyForm").reset();$("thursdayStudyMinutes").value="30";$("thursdayStudyStatus").textContent="LESSON ADDED TO YOUR STUDY PLAN";
  selectedStudyContext=studyLessonContext({subject,chapter,lesson,notes,...profile});await loadStudy();
 }catch(error){$("thursdayStudyStatus").textContent=error.message||"Could not save lesson.";}
}
async function addStudySession(event){
 event.preventDefault();
 const lessonKey=$("thursdayStudySessionLesson").value,lesson=studyRows.find(row=>row.record_key===lessonKey);
 const payload=lesson?.payload||{},minutes=Math.max(5,Math.min(300,Number($("thursdayStudySessionMinutes").value)||30));
 const reflection=$("thursdayStudySessionReflection").value.trim();
 const key="study:session:"+crypto.randomUUID(),now=new Date();
 try{
  await saveWorkspaceRecord(key,{kind:"study-session-v1",date:studyToday(),subject:payload.subject||"",lesson:payload.lesson||"",minutes,reflection,startedAt:now.toISOString(),createdAt:now.toISOString()},"task");
  $("thursdayStudySessionForm").reset();$("thursdayStudySessionMinutes").value="30";await loadStudy();
  $("thursdayStudyStatus").textContent="STUDY SESSION LOGGED · "+minutes+" MINUTES";
 }catch(error){$("thursdayStudyStatus").textContent=error.message||"Could not log study session.";}
}
function getStudyContext(){
 if(activeTab!=="study")return null;
 const profile=selectedStudyProfile();
 return selectedStudyContext?{...profile,...selectedStudyContext}:{...profile};
}
async function loadMiniCalendar(){
 const list=$("thursdayMiniCalendar");if(!list)return;
 if(!await window.THURSDAY_REQUIRE_PRIVATE?.()){list.textContent="Unlock your private space to view calendar events.";return;}
 try{const {client}=await cloudClient();const {data,error}=await client.from("calendar_events").select("id,title,start_at,end_at,category").gte("end_at",new Date().toISOString()).order("start_at",{ascending:true}).limit(15);if(error)throw error;list.replaceChildren();
 if(!data?.length){list.textContent="No upcoming events. Use Open Full Calendar to create one.";return;}
 data.forEach(ev=>{const item=document.createElement("article");item.className="thursday-study-item";const title=document.createElement("strong");title.textContent=ev.title;const meta=document.createElement("span");meta.textContent=new Date(ev.start_at).toLocaleString()+" · "+ev.category;item.append(title,meta);list.append(item);});
 $("thursdayMiniCalendarStatus").textContent="LOADED "+data.length+" UPCOMING EVENTS FROM SUPABASE";
 }catch(error){$("thursdayMiniCalendarStatus").textContent=error.message||"Calendar is not available.";}
}
async function loadHistory(){
 const list=$("thursdayHistoryList");if(!list)return;
 if(!await window.THURSDAY_REQUIRE_PRIVATE?.()){list.textContent="Unlock your private space to view saved conversations.";return;}
 list.textContent="Loading private chat history…";
 try{const response=await window.THURSDAY_SUPABASE_CLIENT.functions.invoke("thursday-ai",{body:{action:"history-list"},headers:window.THURSDAY_AUTH_HEADERS?.()||{}});if(response.error)throw response.error;if(!response.data?.ok)throw new Error(response.data?.error||"Private history is locked.");const rows=response.data.sessions||[];list.replaceChildren();
 if(!rows.length){list.textContent="No saved conversations yet.";return;}
 rows.forEach(session=>{const button=document.createElement("button");button.type="button";button.className="thursday-saved-project";button.textContent=session.title+" · "+new Date(session.updated_at).toLocaleString();button.addEventListener("click",()=>loadHistoryMessages(session.id));list.append(button);});
 $("thursdayHistoryStatus").textContent="PRIVATE HISTORY LOADED FROM SUPABASE";
 }catch(error){list.textContent=error.message||"Private history is locked.";if($("thursdayHistoryStatus"))$("thursdayHistoryStatus").textContent="UNLOCK YOUR PRIVATE SESSION TO VIEW HISTORY";}
}
async function loadHistoryMessages(sessionId){
 if(!await window.THURSDAY_REQUIRE_PRIVATE?.())return;
 const target=$("thursdayHistoryMessages");target.hidden=false;target.replaceChildren();target.textContent="Loading conversation…";
 try{const response=await window.THURSDAY_SUPABASE_CLIENT.functions.invoke("thursday-ai",{body:{action:"history-messages",sessionId},headers:window.THURSDAY_AUTH_HEADERS?.()||{}});if(response.error)throw response.error;if(!response.data?.ok)throw new Error(response.data?.error||"Could not load conversation.");target.replaceChildren();(response.data.messages||[]).forEach(msg=>{const item=document.createElement("article");item.className="thursday-side-message "+msg.role;const label=document.createElement("span");label.className="thursday-side-message-label";label.textContent=msg.role==="user"?"YOU":"THURSDAY";const body=document.createElement("p");body.textContent=msg.content;item.append(label,body);target.append(item);});}
 catch(error){target.textContent=error.message||"Could not load conversation.";}
}
function createLabel(THREE,text){
 const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;const ctx=canvas.getContext("2d");
 ctx.clearRect(0,0,512,128);ctx.fillStyle="#b9ffff";ctx.font="bold 40px Arial";ctx.textAlign="center";ctx.fillText(String(text).toUpperCase().slice(0,24),256,78);
 const texture=new THREE.CanvasTexture(canvas),material=new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false});
 const sprite=new THREE.Sprite(material);sprite.scale.set(1.7,.42,1);return sprite;
}
function createPortraitProjection(T){
 const root=new T.Group();root.name="THURSDAY PORTRAIT HOLOGRAM PROJECTION";root.position.set(-2.15,0,0);root.scale.setScalar(1.1);
 const width=2.55,height=4.5,centerY=2.82;
 const board=document.createElement("canvas");board.width=900;board.height=1588;
 const ctx=board.getContext("2d",{alpha:true});
 const texture=new T.CanvasTexture(board);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const screenMaterial=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.94,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
 const screen=new T.Mesh(new T.PlaneGeometry(width,height),screenMaterial);screen.position.set(0,centerY,0);root.add(screen);
 const ringGroup=new T.Group();ringGroup.position.set(0,centerY,0.035);root.add(ringGroup);
 const aura=new T.Mesh(new T.TorusGeometry(.75,.105,12,160),new T.MeshBasicMaterial({color:0x00aaff,transparent:true,opacity:.17,depthWrite:false,blending:T.AdditiveBlending}));ringGroup.add(aura);
 const outer=new T.Mesh(new T.TorusGeometry(.75,.022,8,180),new T.MeshBasicMaterial({color:0x00cfff,transparent:true,opacity:.98,depthWrite:false,blending:T.AdditiveBlending}));ringGroup.add(outer);
 const outerFine=new T.Mesh(new T.TorusGeometry(.81,.006,6,180),new T.MeshBasicMaterial({color:0x70eaff,transparent:true,opacity:.58,depthWrite:false}));ringGroup.add(outerFine);
 const inner=new T.Mesh(new T.TorusGeometry(.62,.009,8,180),new T.MeshBasicMaterial({color:0xe9fcff,transparent:true,opacity:.96,depthWrite:false,blending:T.AdditiveBlending}));ringGroup.add(inner);
 const innerGlow=new T.Mesh(new T.TorusGeometry(.62,.038,8,180),new T.MeshBasicMaterial({color:0x9cefff,transparent:true,opacity:.12,depthWrite:false,blending:T.AdditiveBlending}));ringGroup.add(innerGlow);
 const emitter=new T.Group();emitter.position.set(0,0,0.02);root.add(emitter);
 const baseMat=new T.MeshStandardMaterial({color:0x071b35,metalness:.82,roughness:.22,emissive:0x063d61,emissiveIntensity:.75});
 const base=new T.Mesh(new T.CylinderGeometry(.66,.77,.2,64),baseMat);base.position.y=.13;emitter.add(base);
 const baseRing=new T.Mesh(new T.TorusGeometry(.63,.025,8,100),new T.MeshBasicMaterial({color:0x21dfff,transparent:true,opacity:.88,blending:T.AdditiveBlending}));baseRing.rotation.x=Math.PI/2;baseRing.position.y=.245;emitter.add(baseRing);
 const lens=new T.Mesh(new T.CylinderGeometry(.26,.33,.075,48),new T.MeshBasicMaterial({color:0x0b749d,transparent:true,opacity:.94,blending:T.AdditiveBlending}));lens.position.y=.275;emitter.add(lens);
 const beamMaterial=new T.MeshBasicMaterial({color:0x16cfff,transparent:true,opacity:.075,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
 const beam=new T.Mesh(new T.CylinderGeometry(.73,.12,2.25,48,1,true),beamMaterial);beam.position.y=1.48;emitter.add(beam);
 const beamLine=new T.Mesh(new T.CylinderGeometry(.014,.014,2.25,12),new T.MeshBasicMaterial({color:0x2deaff,transparent:true,opacity:.22,depthWrite:false,blending:T.AdditiveBlending}));beamLine.position.y=1.48;emitter.add(beamLine);
 const topHalo=new T.Mesh(new T.TorusGeometry(.76,.012,6,100),new T.MeshBasicMaterial({color:0x43eaff,transparent:true,opacity:.4,depthWrite:false,blending:T.AdditiveBlending}));topHalo.position.y=2.66;emitter.add(topHalo);
 const status={label:"SYSTEM READY",detail:"VOICE CHANNEL / STANDBY"};
 const stars=Array.from({length:155},(_,i)=>({x:(i*137.508)%900,y:(i*83.173+41)%1588,r:.7+(i%5)*.32,a:.18+(i%7)*.055}));
 function rounded(x,y,w,h,r,fill,stroke){
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}
 }
 function draw(){
  const bg=ctx.createLinearGradient(0,0,900,1588);bg.addColorStop(0,"rgba(8,24,65,.96)");bg.addColorStop(.48,"rgba(6,24,60,.91)");bg.addColorStop(1,"rgba(43,25,72,.88)");
  ctx.clearRect(0,0,900,1588);ctx.save();ctx.beginPath();ctx.moveTo(42,0);ctx.arcTo(900,0,900,42,42);ctx.arcTo(900,1588,858,1588,42);ctx.arcTo(0,1588,0,1546,42);ctx.arcTo(0,0,42,0,42);ctx.closePath();ctx.clip();ctx.fillStyle=bg;ctx.fillRect(0,0,900,1588);
  const glow=ctx.createRadialGradient(700,160,10,620,600,1000);glow.addColorStop(0,"rgba(68,104,195,.22)");glow.addColorStop(1,"rgba(84,76,150,0)");ctx.fillStyle=glow;ctx.fillRect(0,0,900,1588);
  stars.forEach(s=>{ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fillStyle="rgba(196,231,255,"+s.a+")";ctx.fill();});
  ctx.fillStyle="rgba(178,232,255,.62)";ctx.font="600 22px Arial";ctx.textAlign="left";ctx.fillText("THURSDAY  /  HOLOGRAPHIC INTERFACE",58,74);
  ctx.textAlign="right";ctx.fillStyle="rgba(91,237,255,.9)";ctx.fillText("● ONLINE",842,74);
  rounded(60,124,350,124,15,"rgba(8,76,128,.42)","rgba(91,203,255,.56)");
  ctx.fillStyle="#62ddff";ctx.font="700 25px Arial";ctx.textAlign="left";ctx.fillText("LOCAL TIME",88,164);
  ctx.fillStyle="#effaff";ctx.font="600 50px Arial";ctx.fillText(new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}),88,220);
  rounded(472,278,368,124,15,"rgba(8,76,128,.34)","rgba(91,203,255,.43)");
  ctx.fillStyle="#62ddff";ctx.font="700 24px Arial";ctx.textAlign="left";ctx.fillText("SYSTEM STATUS",500,318);
  ctx.fillStyle="#eafaff";ctx.font="600 35px Arial";ctx.fillText(status.label,500,372);
  const cx=450,cy=790;
  ctx.save();ctx.shadowColor="#00cfff";ctx.shadowBlur=34;ctx.strokeStyle="rgba(0,204,255,.9)";ctx.lineWidth=12;ctx.beginPath();ctx.arc(cx,cy,263,0,Math.PI*2);ctx.stroke();ctx.restore();
  ctx.strokeStyle="rgba(231,251,255,.96)";ctx.lineWidth=7;ctx.beginPath();ctx.arc(cx,cy,218,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle="#f3fbff";ctx.textAlign="center";ctx.font="italic 700 66px Arial";ctx.shadowColor="rgba(184,230,255,.65)";ctx.shadowBlur=14;ctx.fillText("THURSDAY",cx,cy+23);ctx.shadowBlur=0;
  ctx.fillStyle="rgba(189,236,255,.86)";ctx.font="600 26px Arial";ctx.fillText(status.detail,cx,1158);
  ctx.fillStyle="rgba(135,201,229,.72)";ctx.font="500 20px Arial";ctx.fillText("PERSONAL INTELLIGENCE  ·  LIVE PROJECTION",cx,1514);
  ctx.restore();ctx.strokeStyle="rgba(90,218,255,.58)";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(42,0);ctx.arcTo(900,0,900,42,42);ctx.arcTo(900,1588,858,1588,42);ctx.arcTo(0,1588,0,1546,42);ctx.arcTo(0,0,42,0,42);ctx.closePath();ctx.stroke();
  texture.needsUpdate=true;
 }
 draw();
 function setStatus(label,detail){
  status.label=String(label||"SYSTEM READY").toUpperCase().slice(0,26);
  status.detail=String(detail||"VOICE CHANNEL / STANDBY").toUpperCase().slice(0,42);
 }
 return {group:root,setStatus,update(now){
  ringGroup.rotation.z=Math.sin(now*.00028)*.025;
  outer.rotation.z+=.0014;inner.rotation.z-=.0009;
  const pulse=1+Math.sin(now*.0021)*.022;outer.scale.setScalar(pulse);aura.scale.setScalar(1+Math.sin(now*.0021)*.035);
  beamMaterial.opacity=.055+(.02*(.5+.5*Math.sin(now*.0018)));
  if(now-(root.userData.lastDraw||0)>900){root.userData.lastDraw=now;draw();}
 }};
}
async function initSpace(){
  if(spaceReady)return;if(spaceLoadPromise)return spaceLoadPromise;
  spaceLoadPromise=(async()=>{
   setCreateStatus("INITIALISING UNIFIED HOLOGRAM DISPLAY…");
   const THREE=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
   const canvas=$("thursdayCreateCanvas"),renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"high-performance"});
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0x020712,0);
   const scene=new THREE.Scene();scene.background=null;
   const camera=new THREE.PerspectiveCamera(38,1,.1,120);camera.position.set(0,4.6,11.8);camera.lookAt(0,1.35,0);
   scene.add(new THREE.AmbientLight(0x9ceaff,.9));
   const key=new THREE.PointLight(0x2cecff,19,28);key.position.set(2,4.5,4);scene.add(key);
   const fill=new THREE.PointLight(0x3e7cff,12,24);fill.position.set(-4,2.5,-3);scene.add(fill);
   const rimLight=new THREE.PointLight(0x5feeff,8,18);rimLight.position.set(0,1,-5);scene.add(rimLight);
   const hologramVolume=new THREE.Group();hologramVolume.name="THURSDAY HOLOGRAM DISPLAY VOLUME";scene.add(hologramVolume);
   const cageGeometry=new THREE.EdgesGeometry(new THREE.BoxGeometry(10,6.2,8));
   const cageMaterial=new THREE.LineBasicMaterial({color:0x40dff8,transparent:true,opacity:.035,depthWrite:false});
   const cage=new THREE.LineSegments(cageGeometry,cageMaterial);cage.position.set(0,1.35,0);hologramVolume.add(cage);
   const rings=new THREE.Group();rings.name="FLOATING HOLOGRAM FIELD RINGS";rings.position.set(0,1.35,0);scene.add(rings);
   for(let i=0;i<3;i++){
    const geometry=new THREE.TorusGeometry(3.05+i*.34,.009,4,180);
    const material=new THREE.MeshBasicMaterial({color:i===1?0x9a8dff:0x35e8ff,transparent:true,opacity:.055-i*.008,depthWrite:false});
    const ring=new THREE.Mesh(geometry,material);ring.rotation.set(i*.22,(Math.PI/3)*i,i*.38);rings.add(ring);
   }
   const projection=createPortraitProjection(THREE);scene.add(projection.group);
   const starGeo=new THREE.BufferGeometry(),starPos=[];
   for(let i=0;i<520;i++)starPos.push((Math.random()-.5)*28,Math.random()*11-3,(Math.random()-.5)*24);
   starGeo.setAttribute("position",new THREE.Float32BufferAttribute(starPos,3));
   scene.add(new THREE.Points(starGeo,new THREE.PointsMaterial({color:0x9aeaff,size:.016,transparent:true,opacity:.54,depthWrite:false})));
   const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),-.3),intersection=new THREE.Vector3(),target=new THREE.Vector3(0,1.35,0);
   space={THREE,renderer,scene,camera,raycaster,pointer,plane,intersection,target,parts:[],selected:null,raf:0,rings,hologramVolume,holoNetwork:null,projection};
   function resize(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}
   const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
   canvas.addEventListener("pointerdown",e=>{
    if(e.button===1||e.button===2||e.shiftKey){spaceOrbit={pointerId:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);e.preventDefault();return;}
    spacePointerDown(e.clientX,e.clientY);canvas.setPointerCapture?.(e.pointerId);
   });
   canvas.addEventListener("pointermove",e=>{
    if(spaceOrbit&&spaceOrbit.pointerId===e.pointerId){const dx=e.clientX-spaceOrbit.x,dy=e.clientY-spaceOrbit.y;spaceOrbit.x=e.clientX;spaceOrbit.y=e.clientY;orbitSpace(dx,dy);return;}
    spacePointerMove(e.clientX,e.clientY);
   });
   ["pointerup","pointercancel","lostpointercapture"].forEach(n=>canvas.addEventListener(n,()=>{spaceOrbit=null;spacePointerUp();}));
   canvas.addEventListener("wheel",e=>{e.preventDefault();zoomSpace(e.deltaY>0?1.09:.92);},{passive:false});
   canvas.addEventListener("contextmenu",e=>e.preventDefault());
   let lastRenderAt=0;
   const render=(now=0)=>{
    if(!space)return;if(activeTab!=="creator"||panel?.hidden){space.raf=0;return;}
    space.raf=requestAnimationFrame(render);if(now-lastRenderAt<33)return;lastRenderAt=now;
    rings.rotation.y+=.00042;rings.rotation.z+=.00012;space.projection?.update(now);
    space.parts.forEach(part=>{const cloud=part.userData.__thursdayParticlePoints;if(cloud?.material)cloud.material.opacity=.76+.14*Math.sin(now*.0024);});
    updateHologramNetwork(now);renderer.render(scene,camera);
   };
   space.render=render;render();spaceReady=true;setCreateStatus("HOLOGRAM DISPLAY READY · ALL MODELS SHARE ONE 3D SPACE");
   await loadProjects();
  })().catch(e=>{spaceLoadPromise=null;throw e;});
  return spaceLoadPromise;
}
function partMaterials(THREE,type){
 const colors={"v8-engine":0xffb36b,"car-chassis":0x91cde7,transmission:0xc6d8e4,differential:0xd3b887,driveshaft:0x9fbac9,"cooling-system":0x5bd8ed,"fuel-system":0xd7b56e,"exhaust-system":0xa4b3c5,"intake-system":0x68c9e4,"engine-mounts":0x9caab4,ecu:0x6dddbd,suspension:0xa4c4d4,"brake-system":0xd9a6a2,alternator:0x8ed6c7,"starter-motor":0x9cb6d3,esp32:0x42f5d7,mcu:0x58bdff,sensor:0xe2bc79,led:0x7efca8,oled:0x83d7ff,servo:0xd69cff,battery:0xffd27d,distance:0x83d7ff,temperature:0xff9f70,humidity:0x79d9c8,motion:0xc59cff,light:0xffdf83,buzzer:0xffb86b,button:0x9be2ff,breadboard:0x7ed0a0,cube:0x70eaff,sphere:0xa3baff,cylinder:0x7de6cb,torus:0xd1a3ff,"jet-engine":0x8cdcff,"piston-engine":0xffb36b,"electric-motor":0x62e6d7,"gearbox":0xd6c18a,"hydraulic-actuator":0x84c9e8,"gyroscope":0xb8a6ff,"radiator":0x8ed8e8,"armor-panel":0x90b6c8,"thruster-concept":0x77dfff,"robot-arm":0x86d5c2,"wind-turbine":0xb3e6ee,"sensor-array":0x7deaff};
 const color=colors[type]||0x72eaff;
 return {board:new THREE.MeshStandardMaterial({color:0x0a3545,metalness:.62,roughness:.28,emissive:0x052b3e,emissiveIntensity:.7}),chip:new THREE.MeshStandardMaterial({color:0x071018,metalness:.7,roughness:.25,emissive:color,emissiveIntensity:.6}),metal:new THREE.MeshStandardMaterial({color:0xa7dbe5,metalness:.82,roughness:.22}),glow:new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9})};
}
function placePartInHologram(part,index=0){
 if(!part||!space)return;
 const safeIndex=Math.max(0,Number(index)||0);
 if(safeIndex===0){part.position.set(0,.24,0);return;}
 const ring=Math.floor((safeIndex-1)/8),slot=(safeIndex-1)%8,angle=slot*Math.PI/4;
 const radius=3.12+ring*.9,height=.72+Math.sin(slot*Math.PI/2)*.42;
 part.position.set(Math.cos(angle)*radius,height,Math.sin(angle)*radius*.78);
}
function makePart(type){
 const T=space.THREE,m=partMaterials(T,type),g=new T.Group();
 const box=(w,h,d,mat,x,y,z)=>{const a=new T.Mesh(new T.BoxGeometry(w,h,d),mat);a.position.set(x,y,z);g.add(a);return a;};
 const pinRow=(count,x0,z,step)=>{for(let i=0;i<count;i++){box(.055,.11,.055,m.metal,x0+i*step,.22,z);}};
 if(type==="esp32"){box(2.9,.12,1.2,m.board,0,.28,0);box(.9,.13,.75,m.chip,-.2,.39,0);box(.48,.16,.6,m.metal,-1.13,.37,0);pinRow(12,-1.2,-.49,.21);pinRow(12,-1.2,.49,.21);for(let i=0;i<4;i++)box(.17,.035,.15,m.metal,.95+i*.22,.36,-.35);for(let i=0;i<4;i++)box(.17,.035,.15,m.metal,.95+i*.22,.36,.35);}
 else if(type==="mcu"){box(1.9,.12,1.35,m.board,0,.28,0);box(.85,.18,.76,m.chip,0,.42,0);pinRow(9,-.78,-.59,.19);pinRow(9,-.78,.59,.19);box(.35,.12,.28,m.metal,-.67,.38,0);}
 else if(type==="sensor"){box(1.25,.12,.9,m.board,0,.27,0);for(let i=0;i<3;i++){const c=new T.Mesh(new T.CylinderGeometry(.22,.22,.18,24),m.chip);c.position.set((i-1)*.34,.44,-.06);g.add(c);}pinRow(5,-.38,.42,.19);}
 else if(type==="led"){box(.72,.1,.62,m.board,0,.27,0);const c=new T.Mesh(new T.CylinderGeometry(.23,.19,.45,24),m.glow);c.position.set(0,.53,0);g.add(c);pinRow(2,-.1,.22,.2);}
 else if(type==="oled"){box(1.75,.14,1.1,m.board,0,.28,0);box(1.35,.035,.76,new T.MeshBasicMaterial({color:0x03131c}),0,.38,0);const lines=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.4,.04,.82)),m.glow);lines.position.set(0,.39,0);g.add(lines);pinRow(6,-.46,.5,.18);}
 else if(type==="servo"){box(1.25,.6,.8,m.board,0,.52,0);const shaft=new T.Mesh(new T.CylinderGeometry(.14,.14,.2,20),m.metal);shaft.position.set(0,.92,0);g.add(shaft);box(1.0,.08,.18,m.glow,0,1.04,0);}
 else if(type==="battery"){const c=new T.Mesh(new T.CylinderGeometry(.34,.34,1.35,32),m.chip);c.rotation.z=Math.PI/2;c.position.set(0,.5,0);g.add(c);const cap=new T.Mesh(new T.CylinderGeometry(.2,.2,.12,20),m.metal);cap.rotation.z=Math.PI/2;cap.position.set(.72,.5,0);g.add(cap);}
 else if(type==="distance"||type==="temperature"||type==="humidity"||type==="motion"||type==="light"){box(1.2,.12,.9,m.board,0,.27,0);const cap=new T.Mesh(new T.CylinderGeometry(.23,.23,.22,24),m.chip);cap.position.set(0,.48,0);g.add(cap);for(let i=0;i<4;i++)box(.08,.1,.08,m.metal,-.38+i*.25,.42,.34);}
 else if(type==="buzzer"){box(.85,.12,.75,m.board,0,.27,0);const cap=new T.Mesh(new T.CylinderGeometry(.3,.3,.25,32),m.chip);cap.position.y=.48;g.add(cap);}
 else if(type==="button"){box(.8,.12,.8,m.board,0,.27,0);const cap=new T.Mesh(new T.CylinderGeometry(.22,.22,.28,24),m.glow);cap.position.y=.49;g.add(cap);}
 else if(type==="breadboard"){box(2.4,.18,1.55,m.board,0,.28,0);for(let x=-1.05;x<=1.051;x+=.15)for(let z=-.55;z<=.551;z+=.18){const hole=new T.Mesh(new T.CylinderGeometry(.025,.025,.02,8),m.metal);hole.position.set(x,.38,z);g.add(hole);}}
 else if(type==="car-model"){
 const body=new T.MeshStandardMaterial({color:0x57a7dc,metalness:.58,roughness:.28,emissive:0x092b45,emissiveIntensity:.45});
 const glass=new T.MeshStandardMaterial({color:0x9bdbe8,metalness:.4,roughness:.16,transparent:true,opacity:.78});
 const tyre=new T.MeshStandardMaterial({color:0x1e2935,roughness:.86});
 const rim=new T.MeshStandardMaterial({color:0xc8e4e9,metalness:.82,roughness:.24});
 const dark=new T.MeshStandardMaterial({color:0x263c49,metalness:.45,roughness:.4});
 const lamp=new T.MeshStandardMaterial({color:0xffe8b0,emissive:0xffd782,emissiveIntensity:.55});
 const partBox=(name,w,h,d,x,y,z,mat)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.name=name;g.add(mesh);mesh.position.set(x,y,z);};
 partBox("Chassis",3.55,.30,1.35,0,.46,0,dark);partBox("Body shell",3.9,.54,1.62,.02,.87,0,body);partBox("Cabin",1.82,.68,1.35,-.34,1.45,0,body);
 partBox("Windscreen",.07,.47,1.18,.62,1.48,0,glass);partBox("Rear window",.07,.42,1.15,-1.27,1.47,0,glass);
 partBox("Left side window",1.42,.34,.035,-.32,1.49,-.687,glass);partBox("Right side window",1.42,.34,.035,-.32,1.49,.687,glass);
 partBox("Front bumper",.18,.18,1.72,2.04,.68,0,rim);partBox("Rear bumper",.18,.18,1.72,-2.0,.68,0,rim);
 for(const x of [-1.28,1.28])for(const z of [-.86,.86]){const wheel=new T.Mesh(new T.CylinderGeometry(.42,.42,.24,32),tyre);wheel.rotation.x=Math.PI/2;wheel.position.set(x,.42,z);wheel.name="Tyre / wheel";g.add(wheel);const hub=new T.Mesh(new T.CylinderGeometry(.22,.22,.255,24),rim);hub.rotation.x=Math.PI/2;hub.position.set(x,.42,z);hub.name="Wheel hub";g.add(hub);}
 for(const z of [-.56,.56]){const head=new T.Mesh(new T.BoxGeometry(.12,.16,.25),lamp);head.position.set(1.98,.91,z);head.name="Headlight";g.add(head);}
 const label=createLabel(T,"CAR MODEL · CHASSIS / BODY / CABIN / WHEELS");label.position.set(0,2.02,0);label.scale.set(2.7,.42,1);g.add(label);g.userData.subparts=["Chassis","Body shell","Cabin","Windscreen","Rear window","Side windows","Tyres / wheels","Wheel hubs","Headlights","Bumpers"];
}else if(type==="resistor"||type==="potentiometer"||type==="thermistor"){
 const bodyMat=new T.MeshStandardMaterial({color:type==="resistor"?0xd4b17a:0x263b4c,metalness:.24,roughness:.55});
 const body=new T.Mesh(new T.CylinderGeometry(.17,.17,.72,24),bodyMat);body.rotation.z=Math.PI/2;body.position.y=.48;g.add(body);
 for(const x of [-.62,.62]){const lead=new T.Mesh(new T.CylinderGeometry(.025,.025,.48,8),m.metal);lead.rotation.z=Math.PI/2;lead.position.set(x,.48,0);g.add(lead);}
 if(type==="resistor")for(let i=0;i<4;i++){const band=new T.Mesh(new T.CylinderGeometry(.176,.176,.065,24),new T.MeshBasicMaterial({color:[0x7b4022,0xd7a72d,0x292929,0xc96b2c][i]}));band.rotation.z=Math.PI/2;band.position.set(-.23+i*.15,.48,0);g.add(band);}
 if(type==="potentiometer"){const shaft=new T.Mesh(new T.CylinderGeometry(.09,.09,.25,20),m.metal);shaft.position.set(0,.75,0);g.add(shaft);}
}
else if(type==="capacitor"||type==="electrolytic-capacitor"){
 const cap=new T.Mesh(new T.CylinderGeometry(.27,.27,.68,32),new T.MeshStandardMaterial({color:0x315a9a,metalness:.38,roughness:.35}));cap.position.y=.65;g.add(cap);
 const top=new T.Mesh(new T.CircleGeometry(.255,32),m.metal);top.rotation.x=-Math.PI/2;top.position.y=1.0;g.add(top);
 for(const x of [-.12,.12]){const lead=new T.Mesh(new T.CylinderGeometry(.025,.025,.35,8),m.metal);lead.position.set(x,.18,0);g.add(lead);}
}
else if(type==="inductor"){
 const core=new T.Mesh(new T.CylinderGeometry(.2,.2,.5,20),m.chip);core.position.y=.55;g.add(core);
 for(let i=0;i<7;i++){const coil=new T.Mesh(new T.TorusGeometry(.23,.035,8,28),m.glow);coil.rotation.x=Math.PI/2;coil.position.y=.32+i*.075;g.add(coil);}
 for(const x of [-.13,.13]){const lead=new T.Mesh(new T.CylinderGeometry(.02,.02,.3,8),m.metal);lead.position.set(x,.15,0);g.add(lead);}
}
else if(type==="diode"||type==="zener-diode"||type==="schottky-diode"){
 const body=new T.Mesh(new T.CylinderGeometry(.13,.13,.64,20),new T.MeshStandardMaterial({color:0x202b37,metalness:.4,roughness:.4}));body.rotation.z=Math.PI/2;body.position.y=.48;g.add(body);
 const band=new T.Mesh(new T.CylinderGeometry(.137,.137,.07,20),m.metal);band.rotation.z=Math.PI/2;band.position.set(.2,.48,0);g.add(band);
 for(const x of [-.58,.58]){const lead=new T.Mesh(new T.CylinderGeometry(.022,.022,.4,8),m.metal);lead.rotation.z=Math.PI/2;lead.position.set(x,.48,0);g.add(lead);}
}
else if(type==="transistor"||type==="mosfet"||type==="voltage-regulator"||type==="op-amp"||type==="logic-ic"||type==="microcontroller"){
 const chip=new T.Mesh(new T.BoxGeometry(type==="microcontroller"?1.05:.68,.32,.56),m.chip);chip.position.y=.58;g.add(chip);
 const pinCount=type==="microcontroller"?7:3;
 for(const side of [-1,1])for(let i=0;i<pinCount;i++){const pin=new T.Mesh(new T.CylinderGeometry(.022,.022,.32,8),m.metal);pin.position.set((i-(pinCount-1)/2)*.13,.23,side*.25);g.add(pin);}
 if(type==="transistor"){const dome=new T.Mesh(new T.SphereGeometry(.25,24,16),m.chip);dome.scale.set(1,.8,.7);dome.position.y=.78;g.add(dome);}
}
else if(type==="arduino-uno"||type==="arduino-nano"||type==="arduino-mega"||type==="esp8266"||type==="raspberry-pi-pico"||type==="stm32-board"){
 const dims=type==="arduino-mega"?[3.5,.12,1.75]:type==="arduino-uno"?[2.9,.12,1.55]:type==="arduino-nano"?[1.65,.1,.7]:type==="raspberry-pi-pico"?[2.05,.11,.95]:[2.25,.12,1.05];
 box(dims[0],dims[1],dims[2],m.board,0,.3,0);box(type==="arduino-nano"?.48:.75,.16,.62,m.chip,0,.43,0);
 const rows=type==="arduino-nano"?8:12;
 for(const side of [-1,1])for(let i=0;i<rows;i++){const pin=new T.Mesh(new T.CylinderGeometry(.025,.025,.22,8),m.metal);pin.position.set((i-(rows-1)/2)*Math.min(.16,dims[0]/(rows+1)),.22,side*(dims[2]/2-.08));g.add(pin);}
 const port=new T.Mesh(new T.BoxGeometry(.28,.2,.42),m.metal);port.position.set(-dims[0]/2+.2,.4,0);g.add(port);
}
else if(type==="lcd"||type==="tft-display"||type==="seven-segment"){
 box(1.65,.14,1.05,m.board,0,.3,0);
 const screen=new T.Mesh(new T.BoxGeometry(1.35,.035,.72),new T.MeshBasicMaterial({color:type==="seven-segment"?0x3a0909:0x062d38}));screen.position.y=.4;g.add(screen);
 const edge=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.38,.04,.75)),m.glow);edge.position.y=.4;g.add(edge);
 for(let i=0;i<6;i++){const pin=new T.Mesh(new T.CylinderGeometry(.02,.02,.24,8),m.metal);pin.position.set((i-2.5)*.18,.19,.5);g.add(pin);}
}
else if(type==="rgb-led"){
 const lens=new T.Mesh(new T.SphereGeometry(.25,24,18),new T.MeshStandardMaterial({color:0x72cfff,emissive:0x318fff,emissiveIntensity:1.1,transparent:true,opacity:.9}));lens.scale.y=1.2;lens.position.y=.65;g.add(lens);
 for(let i=0;i<4;i++){const pin=new T.Mesh(new T.CylinderGeometry(.02,.02,.34,8),m.metal);pin.position.set((i-1.5)*.13,.17,0);g.add(pin);}
}
else if(type==="dc-motor"||type==="stepper-motor"||type==="electric-motor"){
 const motor=new T.Mesh(new T.CylinderGeometry(.34,.34,.9,32),m.chip);motor.rotation.z=Math.PI/2;motor.position.set(0,.62,0);g.add(motor);
 const shaft=new T.Mesh(new T.CylinderGeometry(.07,.07,.65,16),m.metal);shaft.rotation.z=Math.PI/2;shaft.position.set(.76,.62,0);g.add(shaft);
 const ring=new T.Mesh(new T.TorusGeometry(.37,.045,10,32),m.glow);ring.rotation.y=Math.PI/2;ring.position.set(-.2,.62,0);g.add(ring);
 if(type==="stepper-motor"){const face=new T.Mesh(new T.BoxGeometry(.75,.7,.12),m.board);face.position.set(.45,.62,0);g.add(face);}
}
else if(type==="jet-engine"){
 const casing=new T.Mesh(new T.CylinderGeometry(.43,.34,1.8,36),m.chip);casing.rotation.z=Math.PI/2;casing.position.set(0,.64,0);g.add(casing);
 const intake=new T.Mesh(new T.TorusGeometry(.44,.065,10,36),m.metal);intake.rotation.y=Math.PI/2;intake.position.set(.91,.64,0);g.add(intake);
 const rear=new T.Mesh(new T.TorusGeometry(.34,.045,10,36),m.glow);rear.rotation.y=Math.PI/2;rear.position.set(-.91,.64,0);g.add(rear);
 const hub=new T.Mesh(new T.CylinderGeometry(.11,.11,.18,24),m.metal);hub.rotation.z=Math.PI/2;hub.position.set(.82,.64,0);g.add(hub);
 for(let i=0;i<8;i++){const a=i*Math.PI/4,blade=new T.Mesh(new T.BoxGeometry(.34,.035,.075),m.metal);blade.position.set(.82,.64+Math.cos(a)*.22,Math.sin(a)*.22);blade.rotation.x=a;g.add(blade);}
}
else if(type==="v8-engine"){
 const blockMat=new T.MeshStandardMaterial({color:0x243e50,metalness:.78,roughness:.28,emissive:0x061c2a,emissiveIntensity:.5});
 const alloy=new T.MeshStandardMaterial({color:0x9ebac5,metalness:.88,roughness:.22});
 const dark=new T.MeshStandardMaterial({color:0x111e29,metalness:.68,roughness:.3});
 const glow=new T.MeshStandardMaterial({color:0x55dff5,metalness:.45,roughness:.22,emissive:0x087c9c,emissiveIntensity:.65});
 const engineBlock=box(3.05,.78,1.38,blockMat,0,.58,0);engineBlock.name="Engine block";
 // Two angled cylinder banks, four cylinders per bank, shown as a cutaway study model.
 for(const side of [-1,1]){
  const bank=new T.Group();bank.name=side<0?"Left cylinder bank":"Right cylinder bank";bank.position.set(0,.9,side*.47);bank.rotation.z=side*.43;g.add(bank);
  const head=new T.Mesh(new T.BoxGeometry(3.0,.22,.72),alloy);head.name="Cylinder head";head.position.set(0,.25,0);bank.add(head);
  for(let n=0;n<4;n++){
   const x=-1.08+n*.72;
   const sleeve=new T.Mesh(new T.CylinderGeometry(.235,.235,.72,28),dark);sleeve.name="Cylinder sleeve";sleeve.position.set(x,-.02,0);bank.add(sleeve);
   const liner=new T.Mesh(new T.CylinderGeometry(.17,.17,.74,24),glow);liner.name="Cylinder liner";liner.position.set(x,-.02,0);bank.add(liner);
   const piston=new T.Mesh(new T.CylinderGeometry(.155,.155,.11,24),alloy);piston.name="Piston";piston.position.set(x,-.22,0);bank.add(piston);
   const plug=new T.Mesh(new T.CylinderGeometry(.055,.055,.25,12),m.metal);plug.name="Spark plug";plug.position.set(x,.43,0);bank.add(plug);
   const exhaust=new T.Mesh(new T.CylinderGeometry(.075,.075,.34,12),m.metal);exhaust.name="Exhaust port";exhaust.position.set(x,.38,side*.25);bank.add(exhaust);
  }
  const cover=new T.Mesh(new T.BoxGeometry(3.12,.12,.78),glow);cover.name="Cylinder bank cover";cover.position.set(0,.47,0);bank.add(cover);
 }
 // Central intake plenum, throttle body and visible crankshaft.
 const plenum=box(2.0,.24,.58,m.chip,0,1.55,0);plenum.name="Intake plenum";const throttleBody=box(.62,.38,.48,alloy,0,1.82,0);throttleBody.name="Throttle body";
 const crank=new T.Mesh(new T.CylinderGeometry(.12,.12,3.35,24),alloy);crank.name="Crankshaft";crank.rotation.z=Math.PI/2;crank.position.set(0,.23,0);g.add(crank);
 for(let n=0;n<4;n++){const counter=new T.Mesh(new T.BoxGeometry(.22,.24,.34),glow);counter.name="Crankshaft counterweight";counter.position.set(-1.12+n*.75,.25,(n%2?-.22:.22));g.add(counter);}
 const label=createLabel(T,"V8 ENGINE · 2 BANKS / 8 CYLINDERS / CRANKSHAFT");label.position.set(0,2.45,0);label.scale.set(3.2,.48,1);g.add(label);
 g.userData.subparts=["Engine block","Left cylinder bank · 4 cylinders","Right cylinder bank · 4 cylinders","Pistons","Spark plugs","Intake plenum","Crankshaft","Exhaust ports"];
}
else if(type==="piston-engine"){
 box(1.65,.68,.95,m.board,0,.55,0);
 for(let i=0;i<3;i++){const c=new T.Mesh(new T.CylinderGeometry(.19,.19,.48,24),m.chip);c.position.set(-.48+i*.48,1.08,0);g.add(c);const cap=new T.Mesh(new T.CylinderGeometry(.22,.22,.07,24),m.metal);cap.position.set(-.48+i*.48,1.34,0);g.add(cap);}
 const crank=new T.Mesh(new T.CylinderGeometry(.09,.09,1.45,20),m.metal);crank.rotation.x=Math.PI/2;crank.position.set(0,.27,0);g.add(crank);
}
else if(type==="car-chassis"){
 const frame=new T.MeshStandardMaterial({color:0x263c4b,metalness:.86,roughness:.28,emissive:0x061724,emissiveIntensity:.5});
 const cross=new T.MeshStandardMaterial({color:0x9fb6c2,metalness:.82,roughness:.25});
 for(const z of [-.66,.66])box(4.35,.16,.17,frame,0,.34,z);
 for(const x of [-1.75,-.85,.15,1.15,1.85])box(.16,.15,1.38,cross,x,.34,0);
 for(const x of [-1.7,1.65])for(const z of [-.88,.88]){const mount=new T.Mesh(new T.BoxGeometry(.42,.16,.28),m.glow);mount.position.set(x,.48,z);g.add(mount);}
 const cabinFloor=box(2.35,.09,1.12,frame,-.05,.48,0);cabinFloor.name="Floor pan";
 g.userData.subparts=["Left frame rail","Right frame rail","Crossmembers","Floor pan","Engine mounting points","Suspension mounting points"];
}
else if(type==="transmission"){
 const casing=new T.MeshStandardMaterial({color:0x536b79,metalness:.84,roughness:.26,emissive:0x08202b,emissiveIntensity:.35});
 const bell=new T.Mesh(new T.SphereGeometry(.62,28,20),casing);bell.scale.set(.68,1,.92);bell.position.set(.62,.72,0);g.add(bell);
 box(1.55,.72,.82,casing,-.42,.68,0);
 const output=new T.Mesh(new T.CylinderGeometry(.12,.12,.84,20),m.metal);output.rotation.z=Math.PI/2;output.position.set(-1.35,.7,0);g.add(output);
 for(let i=0;i<3;i++){const rib=box(.11,.78,.9,m.metal,-.9+i*.28,.69,0);rib.material=m.metal;}
 const label=createLabel(T,"TRANSMISSION · INPUT / GEARSET / OUTPUT");label.position.set(0,1.52,0);label.scale.set(2.5,.42,1);g.add(label);
 g.userData.subparts=["Bellhousing","Transmission casing","Gearset housing","Input shaft region","Output shaft"];
}
else if(type==="differential"){
 const housing=new T.Mesh(new T.SphereGeometry(.62,32,24),m.chip);housing.scale.set(1.1,.8,.9);housing.position.set(0,.65,0);g.add(housing);
 for(const side of [-1,1]){const axle=new T.Mesh(new T.CylinderGeometry(.105,.105,1.0,20),m.metal);axle.rotation.z=Math.PI/2;axle.position.set(side*.9,.65,0);g.add(axle);const flange=new T.Mesh(new T.CylinderGeometry(.25,.25,.16,28),m.glow);flange.rotation.z=Math.PI/2;flange.position.set(side*.56,.65,0);g.add(flange);}
 const cover=new T.Mesh(new T.TorusGeometry(.36,.055,10,32),m.metal);cover.position.set(0,.65,.48);g.add(cover);
 g.userData.subparts=["Differential housing","Ring-gear cover","Left axle output","Right axle output"];
}
else if(type==="driveshaft"){
 const shaft=new T.Mesh(new T.CylinderGeometry(.12,.12,2.55,24),m.metal);shaft.rotation.z=Math.PI/2;shaft.position.set(0,.58,0);g.add(shaft);
 for(const x of [-1.28,1.28]){const joint=new T.Mesh(new T.SphereGeometry(.23,20,16),m.glow);joint.position.set(x,.58,0);g.add(joint);const yoke=new T.Mesh(new T.BoxGeometry(.28,.34,.42),m.chip);yoke.position.set(x,.58,0);g.add(yoke);}
 const collar=new T.Mesh(new T.TorusGeometry(.16,.035,8,24),m.metal);collar.rotation.y=Math.PI/2;collar.position.set(-.45,.58,0);g.add(collar);
 g.userData.subparts=["Propeller shaft","Front universal joint","Rear universal joint","Slip-yoke region"];
}
else if(type==="cooling-system"){
 box(1.75,.18,.82,m.board,0,.34,0);
 for(let i=0;i<15;i++)box(.055,.72,.7,m.metal,-.76+i*.109,.82,0);
 for(const x of [-.48,.48]){const fan=new T.Mesh(new T.TorusGeometry(.28,.035,8,32),m.glow);fan.position.set(x,.83,.46);g.add(fan);const hub=new T.Mesh(new T.CylinderGeometry(.1,.1,.14,20),m.metal);hub.position.set(x,.83,.46);g.add(hub);for(let n=0;n<5;n++){const blade=new T.Mesh(new T.BoxGeometry(.045,.28,.055),m.chip);blade.position.set(x,.83,.46);blade.rotation.y=n*Math.PI/5;g.add(blade);}}
 const hose=new T.Mesh(new T.CylinderGeometry(.06,.06,1.5,12),m.glow);hose.rotation.z=Math.PI/2;hose.position.set(0,.45,.58);g.add(hose);
 g.userData.subparts=["Radiator core","Cooling fins","Cooling fans","Coolant hose concept"];
}
else if(type==="fuel-system"){
 const tank=new T.Mesh(new T.BoxGeometry(1.55,.52,1.0),m.board);tank.position.set(-.3,.55,0);g.add(tank);
 const pump=new T.Mesh(new T.CylinderGeometry(.18,.18,.44,20),m.chip);pump.position.set(.62,.62,.12);g.add(pump);
 const rail=box(1.3,.12,.18,m.metal,.18,1.0,0);
 for(let i=0;i<4;i++){const injector=new T.Mesh(new T.CylinderGeometry(.055,.055,.25,12),m.glow);injector.position.set(-.35+i*.35,.84,0);g.add(injector);}
 const pipe=new T.Mesh(new T.CylinderGeometry(.035,.035,1.3,10),m.glow);pipe.rotation.z=Math.PI/2;pipe.position.set(0,.45,.52);g.add(pipe);
 g.userData.subparts=["Fuel tank concept","Pump module","Fuel rail","Injector placeholders","Fuel line concept"];
}
else if(type==="exhaust-system"){
 const pipeMat=new T.MeshStandardMaterial({color:0xa7c4d1,metalness:.9,roughness:.23});
 for(const side of [-1,1]){
  const points=[new T.Vector3(side*.3,.5,side*.18),new T.Vector3(side*.55,.5,side*.42),new T.Vector3(side*.9,.5,side*.62),new T.Vector3(side*1.3,.5,side*.72)];
  const curve=new T.CatmullRomCurve3(points);const pipe=new T.Mesh(new T.TubeGeometry(curve,24,.075,10,false),pipeMat);g.add(pipe);
  const muffler=new T.Mesh(new T.CylinderGeometry(.18,.18,.82,20),m.chip);muffler.rotation.z=Math.PI/2;muffler.position.set(side*.15,.5,side*.85);g.add(muffler);
 }
 g.userData.subparts=["Exhaust manifold path concept","Exhaust pipe paths","Muffler placeholders"];
}
else if(type==="intake-system"){
 const plenum=new T.Mesh(new T.BoxGeometry(1.6,.38,.72),m.chip);plenum.position.set(0,.93,0);g.add(plenum);
 for(const side of [-1,1])for(let i=0;i<4;i++){
  const x=-.55+i*.37,points=[new T.Vector3(x,.45,side*.25),new T.Vector3(x,.68,side*.34),new T.Vector3(x,.9,side*.3)];
  g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),12,.055,8,false),m.metal));
 }
 const throttle=new T.Mesh(new T.CylinderGeometry(.24,.24,.35,24),m.glow);throttle.rotation.z=Math.PI/2;throttle.position.set(.95,.93,0);g.add(throttle);
 g.userData.subparts=["Intake plenum","Runner paths","Throttle body concept"];
}
else if(type==="engine-mounts"){
 for(const side of [-1,1]){const foot=new T.Mesh(new T.BoxGeometry(.55,.18,.52),m.board);foot.position.set(side*.83,.32,0);g.add(foot);const bracket=box(.16,.55,.18,m.metal,side*.83,.68,0);bracket.rotation.z=side*.16;const isolator=new T.Mesh(new T.CylinderGeometry(.15,.15,.24,20),m.glow);isolator.position.set(side*.83,.93,0);g.add(isolator);}
 g.userData.subparts=["Left mounting support","Right mounting support","Vibration isolator placeholders"];
}
else if(type==="ecu"){
 box(1.25,.22,.92,m.board,0,.42,0);box(.72,.12,.48,m.chip,0,.59,0);
 for(let side of [-1,1])for(let i=0;i<8;i++){const pin=new T.Mesh(new T.CylinderGeometry(.025,.025,.22,8),m.metal);pin.position.set((i-3.5)*.11,.25,side*.45);g.add(pin);}
 const glow=new T.Mesh(new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.28,.24,.95)),m.glow));glow.position.y=.42;g.add(glow);
 g.userData.subparts=["ECU enclosure","Control-board placeholder","Harness connector pins"];
}
else if(type==="suspension"){
 for(const side of [-1,1]){const strut=new T.Mesh(new T.CylinderGeometry(.075,.095,1.0,20),m.metal);strut.position.set(side*.62,.65,0);strut.rotation.z=side*.15;g.add(strut);for(let i=0;i<6;i++){const coil=new T.Mesh(new T.TorusGeometry(.17,.025,8,24),m.glow);coil.position.set(side*.62,.35+i*.095,0);coil.rotation.x=Math.PI/2;g.add(coil);}const arm=box(.95,.1,.14,m.board,side*.45,.28,0);arm.rotation.z=side*.1;}
 g.userData.subparts=["Strut placeholders","Coil spring visualisation","Control arm placeholders"];
}
else if(type==="brake-system"){
 for(const side of [-1,1]){const disc=new T.Mesh(new T.CylinderGeometry(.4,.4,.12,40),m.metal);disc.rotation.x=Math.PI/2;disc.position.set(side*.62,.6,0);g.add(disc);const hat=new T.Mesh(new T.CylinderGeometry(.14,.14,.15,24),m.chip);hat.rotation.x=Math.PI/2;hat.position.set(side*.62,.6,0);g.add(hat);const caliper=new T.Mesh(new T.BoxGeometry(.22,.48,.2),m.glow);caliper.position.set(side*.98,.7,.02);g.add(caliper);}
 g.userData.subparts=["Brake rotor placeholders","Hubs","Caliper placeholders"];
}
else if(type==="alternator"||type==="starter-motor"){
 const motor=new T.Mesh(new T.CylinderGeometry(.34,.34,.92,32),m.chip);motor.rotation.z=Math.PI/2;motor.position.set(0,.62,0);g.add(motor);
 const shaft=new T.Mesh(new T.CylinderGeometry(.09,.09,.48,18),m.metal);shaft.rotation.z=Math.PI/2;shaft.position.set(.68,.62,0);g.add(shaft);
 const pulley=new T.Mesh(new T.TorusGeometry(.24,.055,10,32),m.glow);pulley.rotation.y=Math.PI/2;pulley.position.set(.92,.62,0);g.add(pulley);
 for(let i=0;i<7;i++){const rib=box(.08,.64,.68,m.metal,-.35+i*.12,.62,0);rib.material=m.metal;}
 g.userData.subparts=type==="alternator"?["Alternator casing","Pulley","Electrical output placeholder"]:["Starter motor casing","Drive pinion placeholder","Mounting flange"];
}
else if(type==="gearbox"){
 box(1.35,.72,1.05,m.board,0,.62,0);
 for(const x of [-.34,.34]){const gear=new T.Mesh(new T.CylinderGeometry(.28,.28,.16,24),m.metal);gear.position.set(x,1.02,0);g.add(gear);for(let i=0;i<10;i++){const a=i*Math.PI/5,tooth=new T.Mesh(new T.BoxGeometry(.12,.08,.12),m.glow);tooth.position.set(x+Math.cos(a)*.29,1.02,Math.sin(a)*.29);g.add(tooth);}}
 const shaft=new T.Mesh(new T.CylinderGeometry(.07,.07,1.5,16),m.metal);shaft.rotation.z=Math.PI/2;shaft.position.set(0,.62,.42);g.add(shaft);
}
else if(type==="hydraulic-actuator"){
 const barrel=new T.Mesh(new T.CylinderGeometry(.27,.27,1.25,28),m.chip);barrel.rotation.z=Math.PI/2;barrel.position.set(-.1,.62,0);g.add(barrel);
 const rod=new T.Mesh(new T.CylinderGeometry(.095,.095,.95,20),m.metal);rod.rotation.z=Math.PI/2;rod.position.set(.92,.62,0);g.add(rod);
 for(const x of [-.82,.9]){const eye=new T.Mesh(new T.TorusGeometry(.19,.055,8,24),m.glow);eye.position.set(x,.62,0);eye.rotation.y=Math.PI/2;g.add(eye);}
}
else if(type==="gyroscope"){
 box(1.05,.16,1.05,m.board,0,.3,0);
 const outer=new T.Mesh(new T.TorusGeometry(.48,.055,10,48),m.metal);outer.rotation.x=.9;outer.position.y=.9;g.add(outer);
 const middle=new T.Mesh(new T.TorusGeometry(.34,.045,10,48),m.glow);middle.rotation.y=.8;middle.position.y=.9;g.add(middle);
 const inner=new T.Mesh(new T.TorusGeometry(.20,.04,10,40),m.metal);inner.rotation.x=.9;inner.rotation.y=.6;inner.position.y=.9;g.add(inner);
 const core=new T.Mesh(new T.SphereGeometry(.12,20,16),m.chip);core.position.y=.9;g.add(core);
}
else if(type==="radiator"){
 box(1.55,.18,1.0,m.board,0,.32,0);
 for(let i=0;i<11;i++){const fin=box(.075,.78,.86,m.metal,-.68+i*.136,.79,0);fin.material=m.metal;}
 const pipe=new T.Mesh(new T.CylinderGeometry(.075,.075,1.75,16),m.glow);pipe.rotation.z=Math.PI/2;pipe.position.set(0,.37,.48);g.add(pipe);
}
else if(type==="armor-panel"){
 const plate=new T.Mesh(new T.BoxGeometry(1.75,.22,1.3),m.chip);plate.rotation.x=-.12;plate.position.y=.72;g.add(plate);
 const edge=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.77,.23,1.32)),m.glow);edge.rotation.x=-.12;edge.position.y=.72;g.add(edge);
 const rib=box(1.22,.07,.08,m.metal,0,.86,0);rib.rotation.x=-.12;
}
else if(type==="thruster-concept"){
 const shell=new T.Mesh(new T.CylinderGeometry(.33,.5,.95,32),m.chip);shell.rotation.z=Math.PI/2;shell.position.set(0,.64,0);g.add(shell);
 const ring=new T.Mesh(new T.TorusGeometry(.47,.065,10,32),m.glow);ring.rotation.y=Math.PI/2;ring.position.set(.5,.64,0);g.add(ring);
 const core=new T.Mesh(new T.SphereGeometry(.22,24,18),m.glow);core.scale.set(.48,1,1);core.position.set(.48,.64,0);g.add(core);
}
else if(type==="sensor-array"){
 box(1.25,.12,.9,m.board,0,.31,0);
 for(let i=0;i<5;i++){const sensor=new T.Mesh(new T.SphereGeometry(.12,18,12),i%2?m.glow:m.metal);sensor.position.set(-.48+i*.24,.55,0);g.add(sensor);}
 const mast=new T.Mesh(new T.CylinderGeometry(.035,.035,.42,12),m.metal);mast.position.set(0,.66,-.25);g.add(mast);
}
else if(type==="robot-arm"){
 const base=new T.Mesh(new T.CylinderGeometry(.48,.48,.2,32),m.board);base.position.y=.28;g.add(base);
 const joint1=new T.Mesh(new T.SphereGeometry(.22,20,16),m.glow);joint1.position.set(0,.72,0);g.add(joint1);
 const lower=box(.22,.88,.24,m.metal,0,1.18,0);lower.rotation.z=-.25;
 const joint2=new T.Mesh(new T.SphereGeometry(.19,20,16),m.glow);joint2.position.set(.2,1.62,0);g.add(joint2);
 const upper=box(.18,.78,.20,m.metal,.34,1.94,0);upper.rotation.z=.32;
 const gripper=box(.5,.09,.12,m.glow,.48,2.36,0);gripper.rotation.z=.32;
}
else if(type==="wind-turbine"){
 const mast=new T.Mesh(new T.CylinderGeometry(.09,.14,1.8,20),m.metal);mast.position.y=1.05;g.add(mast);
 const hub=new T.Mesh(new T.SphereGeometry(.2,20,16),m.glow);hub.position.set(0,1.92,0);g.add(hub);
 for(let i=0;i<3;i++){const blade=box(.13,.92,.09,m.metal,0,2.48,0);blade.position.y=2.48;blade.rotation.z=i*Math.PI*2/3;}
}
else if(type==="relay"){
 box(.85,.48,.72,m.chip,0,.55,0);for(let i=0;i<5;i++){const pin=new T.Mesh(new T.CylinderGeometry(.025,.025,.3,8),m.metal);pin.position.set((i-2)*.15,.16,.28);g.add(pin);}
}
else if(type==="gps-module"||type==="bluetooth-module"||type==="wifi-module"||type==="lora-module"||type==="can-module"||type==="sd-module"||type==="rtc-module"){
 box(1.2,.12,.8,m.board,0,.3,0);box(.48,.15,.42,m.chip,0,.42,0);
 const antenna=new T.Mesh(new T.BoxGeometry(.78,.025,.12),m.metal);antenna.position.set(.12,.42,-.29);g.add(antenna);
 for(let i=0;i<6;i++){const pin=new T.Mesh(new T.CylinderGeometry(.02,.02,.2,8),m.metal);pin.position.set((i-2.5)*.16,.2,.37);g.add(pin);}
}
else if(type==="cube"||type==="sphere"||type==="cylinder"||type==="torus"||type==="cone"){let geo;if(type==="cube")geo=new T.BoxGeometry(.9,.9,.9);else if(type==="sphere")geo=new T.SphereGeometry(.52,32,24);else if(type==="cylinder")geo=new T.CylinderGeometry(.45,.45,.9,32);else if(type==="cone")geo=new T.ConeGeometry(.58,1.35,48,1,false);else geo=new T.TorusGeometry(.42,.13,16,48);const shape=new T.Mesh(geo,m.glow);shape.position.y=type==="cone"?.91:.72;g.add(shape);}
 else {box(1.2,.12,1,m.board,0,.27,0);box(.5,.2,.5,m.chip,0,.42,0);}
 const catalogEntry=COMPONENT_CATALOG.find(item=>item[0]===type);const partLabel=catalogEntry?.[1]||(type==="mcu"?"MICROCONTROLLER":type==="oled"?"OLED DISPLAY":String(type).replace(/-/g," ").toUpperCase());const label=createLabel(T,partLabel,g);label.position.set(0,1.25,0);g.add(label);
 g.userData.kind=type;g.userData.id="part-"+Date.now()+"-"+Math.random().toString(36).slice(2,7);
 placePartInHologram(g,space.parts.filter(part=>part.userData.kind!=='wire').length);
 space.scene.add(g);space.parts.push(g);spaceParts=space.parts;if(creatorHologramEnabled)setPartHologram(g,true);if(particleHologramEnabled)setParticleHologramPart(g,true);selectPart(g);rebuildHologramNetwork();refreshPartCount();return g;
}
function addPart(type){if(!spaceReady){return initSpace().then(()=>makePart(type)).catch(e=>{setCreateStatus(e.message);return null;});}return makePart(type);}
async function addGeneratedModel(spec){
 if(!spaceReady)await initSpace();
 if(!spec||typeof spec!=="object")throw new Error("The approved concept model is invalid.");
 const primitives=Array.isArray(spec.primitives)?spec.primitives.slice(0,64):[];
 if(!primitives.length)throw new Error("The approved concept model contains no visual parts.");
 const T=space.THREE,g=new T.Group(),normalise=(value,fallback,min,max)=>{
  const number=Number(value);return Number.isFinite(number)?Math.max(min,Math.min(max,number)):fallback;
 };
 const vector=(value,fallback,min,max)=>[0,1,2].map(i=>normalise(Array.isArray(value)?value[i]:undefined,fallback[i],min,max));
 let highestY=.5,accepted=0;
 primitives.forEach((item,index)=>{
  if(!item||typeof item!=="object")return;
  const shape=String(item.shape||"box").toLowerCase();
  if(!["box","cylinder","sphere","torus","cone"].includes(shape))return;
  const size=vector(item.size,[.5,.5,.5],.04,3.5);
  const position=vector(item.position,[0,.5,0],-3,3);
  const rotation=vector(item.rotation,[0,0,0],-6.28,6.28);
  const colorText=String(item.color||"70dff5").replace(/^#/,"");
  const color=/^[0-9a-f]{6}$/i.test(colorText)?Number.parseInt(colorText,16):0x70dff5;
  const material=new T.MeshStandardMaterial({color,metalness:.64,roughness:.3,emissive:color,emissiveIntensity:.14});
  let geometry;
  if(shape==="box")geometry=new T.BoxGeometry(size[0],size[1],size[2]);
  else if(shape==="cylinder")geometry=new T.CylinderGeometry(size[0],size[1],size[2],24);
  else if(shape==="sphere")geometry=new T.SphereGeometry(size[0],24,16);
  else if(shape==="torus")geometry=new T.TorusGeometry(size[0],Math.min(size[1],size[0]*.4),12,32);
  else geometry=new T.ConeGeometry(size[0],size[1],24);
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(position[0],position[1],position[2]);
  mesh.rotation.set(rotation[0],rotation[1],rotation[2]);
  mesh.name=String(item.name||shape+" "+(index+1)).slice(0,70);
  g.add(mesh);highestY=Math.max(highestY,position[1]+size[1]);accepted++;
 });
 if(!accepted)throw new Error("No supported geometric primitives were found in that concept model.");
 const title=String(spec.name||"USER-DIRECTED CONCEPT MODEL").slice(0,80);
 const label=createLabel(T,title);label.position.set(0,highestY+.36,0);label.scale.set(2.8,.48,1);g.add(label);
 g.userData.kind="generated-assembly";g.userData.label=title;
 g.userData.description=String(spec.description||"AI-proposed educational visual approximation; user-approved before insertion.").slice(0,400);
 g.userData.generatedSpec={name:title,description:g.userData.description,primitives:primitives.slice(0,64).map(item=>({
  shape:String(item.shape||"box"),name:String(item.name||"").slice(0,70),size:Array.isArray(item.size)?item.size.slice(0,3):[.5,.5,.5],
  position:Array.isArray(item.position)?item.position.slice(0,3):[0,.5,0],rotation:Array.isArray(item.rotation)?item.rotation.slice(0,3):[0,0,0],
  color:String(item.color||"70dff5").slice(0,12)
 }))};
 g.userData.id="part-"+Date.now()+"-"+Math.random().toString(36).slice(2,7);
 placePartInHologram(g,space.parts.filter(part=>part.userData.kind!=='wire').length);
 space.scene.add(g);space.parts.push(g);spaceParts=space.parts;
 if(creatorHologramEnabled)setPartHologram(g,true);
 selectPart(g);rebuildHologramNetwork();refreshPartCount();return g;
}

async function addPartAt(type,x,y){const part=await addPart(type);if(!part||!spaceReady)return;const p=pointerToBoard(x,y);if(p){part.position.x=clamp(p.x,-3,3);part.position.z=clamp(p.z,-1.55,1.55);selectPart(part);}setCreateStatus("PLACED "+String(type).toUpperCase()+" IN THE SHARED HOLOGRAM");}


function getSupabaseFunctionAuth(){
 const config=window.THURSDAY_CONFIG||{},url=String(config.supabaseUrl||"").replace(/\/$/,""),key=String(config.supabasePublishableKey||"");
 if(!url||!key)throw new Error("Supabase browser configuration is missing.");
 return {url,key};
}
async function callAssetFunction(name,body){
 const {url,key}=getSupabaseFunctionAuth(),client=window.THURSDAY_SUPABASE_CLIENT;
 if(!client)throw new Error("THURSDAY Supabase is not ready.");
 const {data,error}=await client.auth.getSession();if(error)throw error;
 const token=data.session?.access_token;if(!token)throw new Error("Unlock your THURSDAY session before searching or importing remote assets.");
 const response=await fetch(url+"/functions/v1/"+name,{method:"POST",headers:{"Content-Type":"application/json","apikey":key,"Authorization":"Bearer "+token},body:JSON.stringify(body)});
 const payload=await response.json().catch(()=>({error:"The asset service returned an unreadable response."}));
 if(!response.ok)throw new Error(payload.error||("Asset service returned HTTP "+response.status));
 return payload;
}
async function searchDiskImages(){
 const input=$("thursdayDiskImageSearch"),results=$("thursdayDiskImageResults"),status=$("thursdayDiskStatus"),button=$("thursdayDiskImageSearchButton");
 const query=String(input?.value||"").trim();
 if(query.length<2){if(status)status.textContent="ENTER AT LEAST TWO CHARACTERS";return;}
 if(results)results.replaceChildren();if(status)status.textContent="SEARCHING ONLINE FOR IMAGE REFERENCES…";if(button)button.disabled=true;
 try{
  const result=await callAssetFunction("asset-search",{query,mode:"images"}),images=Array.isArray(result.images)?result.images:[];
  if(!images.length){if(results)results.textContent="No suitable images were returned. Try “V8 engine cutaway”.";if(status)status.textContent="NO IMAGE RESULTS · TRY ANOTHER SEARCH";return;}
  if(results)results.replaceChildren();
  images.slice(0,12).forEach((item,index)=>{
   const card=document.createElement("button");card.type="button";card.className="thursday-disk-image-card";
   const thumb=document.createElement("img");thumb.src=item.url;thumb.alt=item.description||query;thumb.loading="lazy";thumb.referrerPolicy="no-referrer";
   const label=document.createElement("span");label.textContent=String(item.description||("IMAGE REFERENCE "+(index+1))).slice(0,100);card.append(thumb,label);
   card.addEventListener("click",()=>selectDiskImage(item).catch(error=>{if(status)status.textContent="IMAGE PREVIEW FAILED · "+(error.message||"TRY ANOTHER SOURCE");}));results?.append(card);
  });
  if(status)status.textContent="FOUND "+images.length+" ONLINE IMAGE REFERENCES · SELECT ONE TO PROJECT";
 }catch(error){if(results)results.textContent=error.message||"Web image search is unavailable.";if(status)status.textContent="IMAGE SEARCH UNAVAILABLE";}
 finally{if(button)button.disabled=false;}
}
async function selectDiskImage(item){
 if(!item||typeof item.url!=="string"||!/^https:\/\//i.test(item.url))throw new Error("The selected image URL is invalid.");
 const status=$("thursdayDiskStatus"),image=$("thursdayDiskHologramImage"),empty=$("thursdayDiskHologramEmpty"),meta=$("thursdayDiskImageMeta"),source=$("thursdayDiskOpenSource"),add=$("thursdayDiskAddToCreator");
 if(status)status.textContent="FETCHING IMAGE THROUGH THE SECURE ASSET PROXY…";
 const {url:base,key}=getSupabaseFunctionAuth(),client=window.THURSDAY_SUPABASE_CLIENT;
 if(!client)throw new Error("THURSDAY cloud session is not ready.");
 const {data,error}=await client.auth.getSession();if(error)throw error;
 if(!data.session?.access_token)throw new Error("Unlock your THURSDAY session before importing a web image.");
 const response=await fetch(base.replace(/\/$/,"")+"/functions/v1/asset-proxy",{method:"POST",headers:{"Content-Type":"application/json","apikey":key,"Authorization":"Bearer "+data.session.access_token},body:JSON.stringify({url:item.url,kind:"image"})});
 if(!response.ok){const payload=await response.json().catch(()=>({}));throw new Error(payload.error||("Image proxy returned HTTP "+response.status));}
 const blob=await response.blob();if(diskHologramObjectUrl)URL.revokeObjectURL(diskHologramObjectUrl);
 diskHologramObjectUrl=URL.createObjectURL(blob);
 if(image){image.src=diskHologramObjectUrl;image.hidden=false;image.alt=String(item.description||"Selected holographic image");}
 if(empty)empty.hidden=true;
 activeDiskImage={url:item.url,description:String(item.description||"WEB IMAGE REFERENCE"),sourceUrl:String(item.sourceUrl||"").slice(0,1200)};
 if(meta)meta.textContent=String(item.description||"WEB IMAGE REFERENCE").slice(0,160);
 if(source){source.href=activeDiskImage.sourceUrl||item.url;source.hidden=false;}
 if(add)add.disabled=false;if(status)status.textContent="IMAGE PROJECTED · DOUBLE-CLICK THE DISPLAY FOR FULL SCREEN";
}
async function searchCreatorAssets(){
 const input=$("thursdayAssetSearch"),list=$("thursdayAssetResults"),query=String(input?.value||"").trim();
 if(query.length<2){if(list)list.textContent="Enter at least two characters.";return;}
 if(list)list.textContent="Searching the web for downloadable GLB models…";
 const button=$("thursdayAssetSearchButton");if(button)button.disabled=true;
 try{
  const result=await callAssetFunction("asset-search",{query});
  if(!list)return;list.replaceChildren();
  const results=Array.isArray(result.results)?result.results:[];
  if(!results.length){list.textContent="No downloadable GLB links were found in the search results. Try a more specific model name or import a GLB file from your Mac.";return;}
  for(const item of results){
   const card=document.createElement("article");card.className="thursday-asset-result";
   const title=document.createElement("strong");title.textContent=item.title||"3D asset source";
   const snippet=document.createElement("p");snippet.textContent=item.snippet||"Open the source page to inspect its licensing and download options.";
   const source=document.createElement("a");source.href=item.url;source.target="_blank";source.rel="noopener noreferrer";source.textContent="OPEN SOURCE ↗";
   card.append(title,snippet,source);
   for(const modelUrl of (Array.isArray(item.directModels)?item.directModels:[]).slice(0,3)){
    const importButton=document.createElement("button");importButton.type="button";importButton.textContent="IMPORT GLB MODEL";
    importButton.addEventListener("click",async()=>{importButton.disabled=true;try{await importRemoteGlb(modelUrl,item.title||query,item.url);}catch(error){setCreateStatus(error.message||"GLB import failed.");}finally{importButton.disabled=false;}});
    card.append(importButton);
   }
   list.append(card);
  }
  setCreateStatus("FOUND "+results.length+" WEB SOURCES · CHECK LICENCE BEFORE USING A MODEL");
 }catch(error){if(list)list.textContent=error.message||"Web asset search failed.";setCreateStatus("WEB ASSET SEARCH UNAVAILABLE");}
 finally{if(button)button.disabled=false;}
}
async function loadGlbBytes(bytes,label,sourceUrl,modelUrl=""){
 if(!spaceReady)await initSpace();
 const T=space.THREE,{GLTFLoader}=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js");
 const loader=new GLTFLoader();
 const gltf=await new Promise((resolve,reject)=>loader.parse(bytes,"",resolve,reject));
 const model=gltf.scene||gltf.scenes?.[0];if(!model)throw new Error("The GLB file did not contain a 3D scene.");
 model.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 if(!Number.isFinite(size.x+size.y+size.z)||Math.max(size.x,size.y,size.z)<=0)throw new Error("The GLB model has invalid dimensions.");
 model.position.sub(center);
 const maxDim=Math.max(size.x,size.y,size.z),scale=3.2/maxDim;model.scale.setScalar(scale);
 const group=new T.Group();group.add(model);
 const labelSprite=createLabel(T,String(label||"IMPORTED 3D MODEL").slice(0,40));labelSprite.position.set(0,Math.max(.7,size.y*scale*.65),0);labelSprite.scale.set(2.3,.42,1);group.add(labelSprite);
 group.userData.kind="imported-glb";group.userData.id="glb-"+Date.now()+"-"+Math.random().toString(36).slice(2,7);
 group.userData.label=String(label||"Imported GLB model").slice(0,100);group.userData.sourceUrl=String(sourceUrl||"").slice(0,1200);
 group.userData.modelUrl=String(modelUrl||"").slice(0,2000);
 group.userData.modelFormat="glb";
 placePartInHologram(group,space.parts.filter(part=>part.userData.kind!=='wire').length);
 space.scene.add(group);space.parts.push(group);spaceParts=space.parts;selectPart(group);rebuildHologramNetwork();refreshPartCount();
 setCreateStatus("IMPORTED "+group.userData.label.toUpperCase()+" · SAVE PROJECT TO KEEP IT");
 return group;
}
async function importLocalGlb(file){
 if(!file||!file.name.toLowerCase().endsWith(".glb"))throw new Error("Choose a single .glb file.");
 if(file.size>24*1024*1024)throw new Error("GLB files must be 24 MB or smaller.");
 setCreateStatus("READING LOCAL GLB MODEL…");
 return loadGlbBytes(await file.arrayBuffer(),file.name.replace(/\.glb$/i,""),"local-file");
}
async function importRemoteGlb(url,label,sourceUrl){
 setCreateStatus("FETCHING MODEL THROUGH THE SECURE ASSET PROXY…");
 const {url:base,key}=getSupabaseFunctionAuth(),client=window.THURSDAY_SUPABASE_CLIENT;
 const {data,error}=await client.auth.getSession();if(error)throw error;
 const token=data.session?.access_token;if(!token)throw new Error("Unlock your THURSDAY session before importing a web model.");
 const response=await fetch(base.replace(/\/$/,"")+"/functions/v1/asset-proxy",{method:"POST",headers:{"Content-Type":"application/json","apikey":key,"Authorization":"Bearer "+token},body:JSON.stringify({url,kind:"model"})});
 if(!response.ok){const payload=await response.json().catch(()=>({}));throw new Error(payload.error||("Secure asset proxy returned HTTP "+response.status));}
 const bytes=await response.arrayBuffer();if(bytes.byteLength>24*1024*1024)throw new Error("Model exceeds the 24 MB limit.");
 return loadGlbBytes(bytes,label,sourceUrl,url);
}
async function addVisualReference(item,index=0){
 if(!item||typeof item.url!=="string"||!/^https:\/\//i.test(item.url))return null;
 if(!spaceReady)await initSpace();
 const T=space.THREE,g=new T.Group();
 const frameMat=new T.MeshBasicMaterial({color:0x4bdfff,transparent:true,opacity:.9});
 const glowMat=new T.MeshBasicMaterial({color:0x42cfff,transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false});
 const loader=new T.TextureLoader();
 let texture=null,textureObjectUrl="";
 try{
  const {url:base,key}=getSupabaseFunctionAuth(),client=window.THURSDAY_SUPABASE_CLIENT;
  const {data,error}=await client.auth.getSession();if(error)throw error;
  const token=data.session?.access_token;if(!token)throw new Error("Unlock your THURSDAY session to import web images.");
  const response=await fetch(base.replace(/\/$/,"")+"/functions/v1/asset-proxy",{method:"POST",headers:{"Content-Type":"application/json","apikey":key,"Authorization":"Bearer "+token},body:JSON.stringify({url:item.url,kind:"image"})});
  if(!response.ok){const payload=await response.json().catch(()=>({}));throw new Error(payload.error||"Image proxy rejected this host.");}
  textureObjectUrl=URL.createObjectURL(await response.blob());
  texture=await new Promise((resolve,reject)=>loader.load(textureObjectUrl,resolve,undefined,reject));
  URL.revokeObjectURL(textureObjectUrl);textureObjectUrl="";
 }catch(_){if(textureObjectUrl)URL.revokeObjectURL(textureObjectUrl);texture=null;}
 const fallbackCanvas=document.createElement("canvas");fallbackCanvas.width=512;fallbackCanvas.height=320;
 const ctx=fallbackCanvas.getContext("2d");
 const gradient=ctx.createLinearGradient(0,0,512,320);gradient.addColorStop(0,"#0b5270");gradient.addColorStop(.55,"#071c35");gradient.addColorStop(1,"#03101d");
 ctx.fillStyle=gradient;ctx.fillRect(0,0,512,320);ctx.strokeStyle="#63eaff";ctx.lineWidth=3;ctx.strokeRect(12,12,488,296);
 ctx.fillStyle="#c5faff";ctx.textAlign="center";ctx.font="bold 25px Arial";ctx.fillText("VISUAL REFERENCE",256,145);
 ctx.font="18px Arial";ctx.fillText("IMAGE PREVIEW UNAVAILABLE",256,183);
 const map=texture||new T.CanvasTexture(fallbackCanvas);map.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide,depthWrite:false});
 const image=new T.Mesh(new T.PlaneGeometry(1.75,1.08),material);image.position.y=1.15;g.add(image);
 const border=new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(1.8,1.13)),frameMat);border.position.y=1.15;g.add(border);
 const aura=new T.Mesh(new T.PlaneGeometry(1.96,1.28),glowMat);aura.position.set(0,1.15,-.012);g.add(aura);
 const title=String(item.description||"WEB IMAGE REFERENCE").replace(/\s+/g," ").slice(0,70);
 const label=createLabel(T,title||"WEB IMAGE REFERENCE");label.position.set(0,1.88,0);label.scale.set(2.3,.38,1);g.add(label);
 g.userData.kind="image-reference";g.userData.id="visual-"+Date.now()+"-"+index;
 g.userData.imageUrl=item.url;g.userData.description=title;g.userData.sourceUrl=String(item.sourceUrl||"").slice(0,1200);
 placePartInHologram(g,space.parts.filter(part=>part.userData.kind!=='wire').length);
 space.scene.add(g);space.parts.push(g);spaceParts=space.parts;selectPart(g);rebuildHologramNetwork();refreshPartCount();return g;
}
async function showVisualSearchResults(items,status){
 openPanel();showTab("creator");
 const list=Array.isArray(items)?items.slice(0,4):[];
 if(!list.length){setCreateStatus(String(status||"NO VISUAL REFERENCES FOUND"));return;}
 setCreateStatus("IMPORTING "+list.length+" HOLOGRAPHIC VISUAL REFERENCE"+(list.length===1?"":"S")+"…");
 let added=0;
 for(let i=0;i<list.length;i++){try{if(await addVisualReference(list[i],i))added++;}catch(_){}}
 setCreateStatus(added?"IMPORTED "+added+" HOLOGRAPHIC REFERENCE"+(added===1?"":"S")+" · SAVE PROJECT TO KEEP THEM":"NO IMAGE COULD BE RENDERED · CHECK IMAGE SOURCE ACCESS");
}

function setWireStatus(message){const node=$("thursdayWireStatus");if(node)node.textContent=String(message||"");}
function toggleWireMode(){wireMode=!wireMode;wireStartPart=null;const button=$("thursdayWireMode");if(button){button.textContent="WIRE MODE: "+(wireMode?"ON":"OFF");button.setAttribute("aria-pressed",String(wireMode));button.classList.toggle("active",wireMode);}setWireStatus(wireMode?"WIRE MODE ON · SELECT A START COMPONENT":"WIRE MODE OFF · NORMAL MOVE / PAN / ZOOM");}
function componentAnchor(part){if(!part||!space)return null;const bounds=new space.THREE.Box3().setFromObject(part),point=bounds.getCenter(new space.THREE.Vector3());point.y=Math.max(.42,bounds.max.y+.08);return point;}
function rebuildHologramNetwork(){
 if(!spaceReady||!space)return;
 if(space.holoNetwork){
  space.scene.remove(space.holoNetwork);
  space.holoNetwork.traverse(node=>{node.geometry?.dispose?.();if(node.material){const materials=Array.isArray(node.material)?node.material:[node.material];materials.forEach(material=>material?.dispose?.());}});
 }
 const models=space.parts.filter(part=>part.userData.kind&&part.userData.kind!=="wire");
 const network=new space.THREE.Group();network.name="AUTOMATIC HOLOGRAM CONNECTION NETWORK";
 for(let i=0;i<models.length-1;i++){
  const geometry=new space.THREE.BufferGeometry(),attribute=new space.THREE.BufferAttribute(new Float32Array(19*3),3);
  attribute.setUsage(space.THREE.DynamicDrawUsage);geometry.setAttribute("position",attribute);
  const material=new space.THREE.LineBasicMaterial({color:0x53eaff,transparent:true,opacity:.62,depthWrite:false});
  const line=new space.THREE.Line(geometry,material);line.frustumCulled=false;
  line.userData.fromPart=models[i];line.userData.toPart=models[i+1];line.userData.linkIndex=i;network.add(line);
 }
 space.scene.add(network);space.holoNetwork=network;updateHologramNetwork(performance.now());
 if(!wireMode)setWireStatus(models.length>1?("HOLOGRAM LINKED · "+models.length+" MODELS · VISUAL CONNECTIONS ONLY"):"ADD ANOTHER MODEL TO FORM THE HOLOGRAM NETWORK");
}
function updateHologramNetwork(now=0){
 if(!space?.holoNetwork)return;
 space.holoNetwork.children.forEach(line=>{
  const from=line.userData.fromPart,to=line.userData.toPart;if(!from?.parent||!to?.parent)return;
  const a=componentAnchor(from),b=componentAnchor(to);if(!a||!b)return;
  const control=a.clone().lerp(b,.5);control.y+=Math.max(.5,Math.min(1.55,a.distanceTo(b)*.13));
  const attribute=line.geometry.attributes.position,array=attribute.array,segments=18;
  for(let i=0;i<=segments;i++){
   const t=i/segments,u=1-t;
   array[i*3]=u*u*a.x+2*u*t*control.x+t*t*b.x;
   array[i*3+1]=u*u*a.y+2*u*t*control.y+t*t*b.y;
   array[i*3+2]=u*u*a.z+2*u*t*control.z+t*t*b.z;
  }
  attribute.needsUpdate=true;line.geometry.computeBoundingSphere();
  line.material.opacity=.48+.16*Math.sin(now*.002+line.userData.linkIndex*.5);
 });
}
function refreshWire(wire){const from=space.parts.find(p=>p.userData.id===wire.userData.wireFromId),to=space.parts.find(p=>p.userData.id===wire.userData.wireToId);if(!from||!to)return;const a=componentAnchor(from),b=componentAnchor(to),middle=a.clone().add(b).multiplyScalar(.5);middle.y+=.12;const geometry=new space.THREE.TubeGeometry(new space.THREE.CatmullRomCurve3([a,middle,b]),24,.022,8,false);wire.geometry?.dispose();wire.geometry=geometry;}
function refreshAttachedWires(part){if(!space)return;space.parts.filter(p=>p.userData.kind==="wire"&&(p.userData.wireFromId===part.userData.id||p.userData.wireToId===part.userData.id)).forEach(refreshWire);}
function connectComponents(from,to,options={}){if(!spaceReady||!from||!to||from===to)return null;const a=componentAnchor(from),b=componentAnchor(to);if(!a||!b)return null;const middle=a.clone().add(b).multiplyScalar(.5);middle.y+=.12;const geometry=new space.THREE.TubeGeometry(new space.THREE.CatmullRomCurve3([a,middle,b]),24,.022,8,false);const material=new space.THREE.MeshStandardMaterial({color:0xf2b86e,metalness:.35,roughness:.35,emissive:0x54310c,emissiveIntensity:.55});const wire=new space.THREE.Mesh(geometry,material);wire.userData.kind="wire";wire.userData.id=options.id||"wire-"+crypto.randomUUID();wire.userData.wireFromId=from.userData.id;wire.userData.wireToId=to.userData.id;wire.userData.label="LOW-VOLTAGE VISUAL LINK";space.scene.add(wire);space.parts.push(wire);spaceParts=space.parts;refreshPartCount();setWireStatus("CONNECTED · "+String(from.userData.label||from.userData.kind).toUpperCase()+" → "+String(to.userData.label||to.userData.kind).toUpperCase());setCreateStatus("VISUAL CONNECTION ADDED · VERIFY REAL PINOUTS BEFORE ANY BUILD");return wire;}
function selectPart(group){if(!space)return;space.parts.forEach(p=>p.traverse(o=>{if(o.material&&o.userData.partOutline)o.material.opacity=.2;}));space.selected=group;spaceSelected=group;if(group){group.traverse(o=>{if(o.isMesh&&o.material&&o.material.emissive)o.material.emissiveIntensity=.95;});}if($("thursdayDeletePart"))$("thursdayDeletePart").disabled=!group;}
function refreshPartCount(){if($("thursdayPartCount"))$("thursdayPartCount").textContent=space.parts.length+" COMPONENT"+(space.parts.length===1?"":"S");}
function removeSelectedPart(){if(!space?.selected)return;const p=space.selected;if(particleHologramEnabled)setParticleHologramPart(p,false);const removeIds=new Set([p.userData.id]);if(p.userData.kind!=="wire")space.parts.filter(w=>w.userData.kind==="wire"&&(w.userData.wireFromId===p.userData.id||w.userData.wireToId===p.userData.id)).forEach(w=>removeIds.add(w.userData.id));space.parts.filter(x=>removeIds.has(x.userData.id)).forEach(x=>space.scene.remove(x));space.parts=space.parts.filter(x=>!removeIds.has(x.userData.id));space.selected=null;spaceSelected=null;wireStartPart=null;rebuildHologramNetwork();refreshPartCount();if($("thursdayDeletePart"))$("thursdayDeletePart").disabled=true;setWireStatus("REMOVED SELECTED PART AND ITS CONNECTIONS");}
function raycastSpace(x,y){
 const r=$("thursdayCreateCanvas").getBoundingClientRect();space.pointer.set(((x-r.left)/r.width)*2-1,-((y-r.top)/r.height)*2+1);
 space.raycaster.setFromCamera(space.pointer,space.camera);const hits=space.raycaster.intersectObjects(space.parts,true);
 if(hits.length){lastSpaceHit=hits[0].object;let obj=lastSpaceHit;while(obj.parent&&obj.parent!==space.scene&&!obj.userData.kind)obj=obj.parent;return obj.userData.kind?obj:null;}
 lastSpaceHit=null;return null;
}
function pointerToBoard(x,y){
 const r=$("thursdayCreateCanvas").getBoundingClientRect();space.pointer.set(((x-r.left)/r.width)*2-1,-((y-r.top)/r.height)*2+1);
 space.raycaster.setFromCamera(space.pointer,space.camera);return space.raycaster.ray.intersectPlane(space.plane,space.intersection)?space.intersection.clone():null;
}
function zoomSpace(factor){
 if(!spaceReady||!space)return;
 const offset=space.camera.position.clone().sub(space.target),next=clamp(offset.length()*factor,3.2,26);offset.setLength(next);space.camera.position.copy(space.target.clone().add(offset));space.camera.lookAt(space.target);
}
function panSpace(dx,dy){if(!spaceReady||!space)return;const T=space.THREE,forward=new T.Vector3();space.camera.getWorldDirection(forward);const right=new T.Vector3().crossVectors(forward,new T.Vector3(0,1,0)).normalize(),flatForward=new T.Vector3(forward.x,0,forward.z).normalize(),scale=space.camera.position.distanceTo(space.target)*2.5,delta=right.multiplyScalar(-dx*scale).add(flatForward.multiplyScalar(dy*scale));space.target.add(delta);space.camera.position.add(delta);space.camera.lookAt(space.target);}
function resetSpaceView(){if(!spaceReady||!space)return;space.target.set(0,1.35,0);space.camera.position.set(0,4.6,11.8);space.camera.lookAt(space.target);twoHandGesture=null;}
function orbitSpace(dx,dy){
 if(!spaceReady||!space)return;
 const T=space.THREE,offset=space.camera.position.clone().sub(space.target),spherical=new T.Spherical().setFromVector3(offset);
 spherical.theta-=dx*.008;spherical.phi=Math.max(.28,Math.min(1.48,spherical.phi+dy*.008));
 space.camera.position.copy(new T.Vector3().setFromSpherical(spherical).add(space.target));space.camera.lookAt(space.target);
}
function spacePointerDown(x,y){if(!spaceReady||activeTab!=="creator")return;const target=raycastSpace(x,y);
 if(wireMode){if(!target||target.userData.kind==="wire"){wireStartPart=null;setWireStatus("SELECT A COMPONENT TO START A CONNECTION");return;}if(!wireStartPart){wireStartPart=target;selectPart(target);setWireStatus("START: "+String(target.userData.label||target.userData.kind).toUpperCase()+" · SELECT SECOND COMPONENT");return;}if(wireStartPart===target){wireStartPart=null;setWireStatus("CONNECTION CANCELLED · SELECT TWO DIFFERENT PARTS");return;}const from=wireStartPart;wireStartPart=null;connectComponents(from,target);return;}
 if(!target){selectPart(null);spacePointer={pan:true,x,y};spaceDrag=true;return;}selectPart(target);const p=pointerToBoard(x,y);if(!p)return;spacePointer={id:target.userData.id,offsetX:target.position.x-p.x,offsetZ:target.position.z-p.z};spaceDrag=true;}
function spacePointerMove(x,y){if(!spaceDrag||!spacePointer||!spaceReady)return;if(spacePointer.pan){const r=$("thursdayCreateCanvas").getBoundingClientRect(),dx=(x-spacePointer.x)/Math.max(1,r.width),dy=(y-spacePointer.y)/Math.max(1,r.height);panSpace(dx,dy);spacePointer.x=x;spacePointer.y=y;return;}const p=pointerToBoard(x,y);if(!p)return;const obj=space.parts.find(a=>a.userData.id===spacePointer.id);if(!obj)return;obj.position.x=clamp(p.x+spacePointer.offsetX,-3,3);obj.position.z=clamp(p.z+spacePointer.offsetZ,-1.55,1.55);refreshAttachedWires(obj);}
function spacePointerUp(){spaceDrag=false;spacePointer=null;}
function spaceHandDown(x,y){
 if(!spaceReady||activeTab!=="creator")return;
 const previewCanvas=$("thursdayInspectionCanvas");
 if(inspectionPreview&&inspectionPanel&&!inspectionPanel.hidden&&previewCanvas){
  const rect=previewCanvas.getBoundingClientRect();
  if(x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom){spacePointer={inspect:true,x,y};spaceDrag=true;return;}
 }
 if(wireMode){spacePointerDown(x,y);return;}
 const target=raycastSpace(x,y);
 if(target){selectPart(target);spacePointer={rotate:true,id:target.userData.id,x,y};}
 else{selectPart(null);spacePointer={orbit:true,x,y};}
 spaceDrag=true;
}
function spaceHandMove(x,y){
 if(!spaceDrag||!spacePointer||!spaceReady)return;
 const dx=x-spacePointer.x,dy=y-spacePointer.y;
 if(spacePointer.inspect&&inspectionPreview){
  const model=inspectionPreview.model;model.rotation.y+=dx*.012;
  model.rotation.x=clamp(model.rotation.x+dy*.009,-1.35,1.35);
 }else if(spacePointer.rotate){
  const part=space.parts.find(item=>item.userData.id===spacePointer.id);
  if(part){part.rotation.y+=dx*.012;part.rotation.x=clamp(part.rotation.x+dy*.009,-1.35,1.35);refreshAttachedWires(part);}
 }else if(spacePointer.orbit)orbitSpace(dx,dy);
 spacePointer.x=x;spacePointer.y=y;
}
function spaceHandUp(){spacePointerUp();}
function getExplodeTarget(){
 if(!spaceReady||!space)return null;
 if(space.selected&&space.selected.userData.kind!=="wire")return space.selected;
 return space.parts.find(part=>part.userData.kind==="v8-engine")||space.parts.find(part=>part.userData.kind!=="wire")||null;
}
function toggleExplodedView(){
 const root=getExplodeTarget();if(!root){setCreateStatus("ADD A 3D MODEL BEFORE USING EXPLODED VIEW");return false;}
 const T=space.THREE;
 if(!root.userData.__thursdayExplodeEntries){
  root.updateMatrixWorld(true);
  const modelBounds=new T.Box3().setFromObject(root),modelCenter=modelBounds.getCenter(new T.Vector3()),modelSize=modelBounds.getSize(new T.Vector3()),nodes=[];
  root.traverse(node=>{if(node!==root&&(node.isMesh||node.isGroup)&&!node.isPoints&&node.parent)nodes.push(node);});
  const entries=[];
  nodes.forEach((node,index)=>{
   const bounds=new T.Box3().setFromObject(node);if(bounds.isEmpty())return;
   const worldCenter=bounds.getCenter(new T.Vector3()),nodeSize=bounds.getSize(new T.Vector3()),parent=node.parent;
   const localCenter=parent.worldToLocal(worldCenter.clone()),localModelCenter=parent.worldToLocal(modelCenter.clone()),direction=localCenter.sub(localModelCenter);
   if(direction.lengthSq()<.0001){const angle=index*2.399963;direction.set(Math.cos(angle),((index%3)-1)*.35,Math.sin(angle));}
   direction.normalize();
   const distanceOut=clamp(modelSize.length()*.105+nodeSize.length()*.035,.52,1.45);
   entries.push({node,home:node.position.clone(),exploded:node.position.clone().add(direction.multiplyScalar(distanceOut))});
  });
  root.userData.__thursdayExplodeEntries=entries;
 }
 const entries=root.userData.__thursdayExplodeEntries,next=!root.userData.__thursdayExploded;root.userData.__thursdayExploded=next;
 if(!particleHologramEnabled)setParticleHologramMode(true);
 const cloud=root.userData.__thursdayParticlePoints;if(cloud)cloud.visible=!next;
 if(root.userData.__thursdayExplodeRaf)cancelAnimationFrame(root.userData.__thursdayExplodeRaf);
 const motions=entries.map(entry=>({entry,from:entry.node.position.clone(),to:(next?entry.exploded:entry.home).clone()})),started=performance.now(),duration=720;
 const animate=now=>{const raw=clamp((now-started)/duration,0,1),t=raw*raw*(3-2*raw);motions.forEach(motion=>motion.entry.node.position.copy(motion.from).lerp(motion.to,t));if(raw<1)root.userData.__thursdayExplodeRaf=requestAnimationFrame(animate);else root.userData.__thursdayExplodeRaf=0;};
 root.userData.__thursdayExplodeRaf=requestAnimationFrame(animate);
 setCreateStatus((next?"EXPLODED VIEW":"ASSEMBLED VIEW")+" · "+String(root.userData.label||root.userData.kind||"MODEL").toUpperCase()+" · "+entries.length+" MOVABLE ELEMENTS");
 return true;
}
function setParticleHologramPart(root,enabled){
 if(!root?.traverse||!space?.THREE)return;const T=space.THREE;
 if(enabled){
  if(root.userData.__thursdayParticlePoints)return;
  root.updateMatrixWorld(true);const inverseRoot=root.matrixWorld.clone().invert(),points=[];
  root.traverse(mesh=>{
   if(!mesh.isMesh||!mesh.geometry?.attributes?.position||points.length/3>=particleBudgetRemaining)return;
   const position=mesh.geometry.attributes.position,index=mesh.geometry.index,count=index?index.count:position.count,relative=inverseRoot.clone().multiply(mesh.matrixWorld);
   const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),cross=new T.Vector3(),edge=new T.Vector3();
   for(let i=0;i+2<count&&points.length/3<particleBudgetRemaining;i+=3){
    const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;
    a.fromBufferAttribute(position,ia).applyMatrix4(relative);b.fromBufferAttribute(position,ib).applyMatrix4(relative);c.fromBufferAttribute(position,ic).applyMatrix4(relative);
    edge.subVectors(c,a);const area=cross.subVectors(b,a).cross(edge).length()*.5,samples=Math.min(28,Math.max(1,Math.round(area*85)));
    for(let n=0;n<samples&&points.length/3<particleBudgetRemaining;n++){const u=Math.sqrt(Math.random()),v=Math.random(),wa=1-u,wb=u*(1-v),wc=u*v;points.push(a.x*wa+b.x*wb+c.x*wc,a.y*wa+b.y*wb+c.y*wc,a.z*wa+b.z*wb+c.z*wc);}
   }
  });
  if(points.length<9)return;
  const geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  const material=new T.PointsMaterial({color:0x8ceeff,size:.026,sizeAttenuation:true,transparent:true,opacity:.9,depthWrite:false,blending:T.AdditiveBlending});
  const cloud=new T.Points(geometry,material);cloud.name="THURSDAY PARTICLE HOLOGRAM";cloud.frustumCulled=false;cloud.renderOrder=8;root.add(cloud);
  root.userData.__thursdayParticlePoints=cloud;particleBudgetRemaining=Math.max(0,particleBudgetRemaining-points.length/3);
  root.traverse(node=>{
   if(!node.isMesh||node.userData.__thursdayParticleOriginal!==undefined)return;
   const original=node.material;node.userData.__thursdayParticleOriginal=original;
   const soften=source=>{const copy=source.clone();copy.transparent=true;copy.opacity=Math.min(Number.isFinite(copy.opacity)?copy.opacity:1,.17);copy.depthWrite=false;if(copy.emissive)copy.emissive.set(0x073346);if("emissiveIntensity" in copy)copy.emissiveIntensity=.22;return copy;};
   node.material=Array.isArray(original)?original.map(soften):soften(original);
  });
  cloud.visible=!root.userData.__thursdayExploded;
 }else{
  const cloud=root.userData.__thursdayParticlePoints;
  if(cloud){root.remove(cloud);cloud.geometry?.dispose();cloud.material?.dispose();delete root.userData.__thursdayParticlePoints;}
  root.traverse(node=>{if(!node.isMesh||node.userData.__thursdayParticleOriginal===undefined)return;const active=node.material;if(Array.isArray(active))active.forEach(material=>material?.dispose?.());else active?.dispose?.();node.material=node.userData.__thursdayParticleOriginal;delete node.userData.__thursdayParticleOriginal;});
 }
}
function setParticleHologramMode(enabled){
 particleHologramEnabled=Boolean(enabled);particleBudgetRemaining=26000;
 if(space?.parts)space.parts.forEach(part=>{if(part.userData.kind!=="wire")setParticleHologramPart(part,particleHologramEnabled);});
 const button=$("thursdayParticleHologram");
 if(button){button.textContent="PARTICLE HOLOGRAM: "+(particleHologramEnabled?"ON":"OFF");button.setAttribute("aria-pressed",String(particleHologramEnabled));button.classList.toggle("active",particleHologramEnabled);}
 setCreateStatus(particleHologramEnabled?"PARTICLE HOLOGRAM ACTIVE · GPU-FRIENDLY SURFACE POINTS":"STANDARD MATERIAL VIEW RESTORED");
 return particleHologramEnabled;
}
function describeInspectedPart(part,node){
 const name=String(node?.name||part?.userData?.label||part?.userData?.kind||"3D component").replace(/[-_]/g," "),type=String(part?.userData?.kind||"component").replace(/[-_]/g," "),geometry=node?.geometry?.type||node?.type||"3D assembly";
 const bounds=new space.THREE.Box3().setFromObject(node||part),size=bounds.getSize(new space.THREE.Vector3()),materials=node?.material?(Array.isArray(node.material)?node.material:[node.material]):[];
 const materialName=materials.map(material=>material?.name||material?.type||"visual material").filter(Boolean).join(", ")||"Composite assembly",lower=name.toLowerCase();
 const facts=[["Model",type],["Selected element",name],["Geometry",geometry],["Material",materialName],["Scene dimensions",size.x.toFixed(2)+" × "+size.y.toFixed(2)+" × "+size.z.toFixed(2)+" units"]];
 let description="This is an interactive educational visual. Select another element with a quick pinch to inspect it.";
 if(lower.includes("piston"))description="A piston moves inside a cylinder. In a real engine, combustion pressure drives the piston and the connecting rod transfers that motion to the crankshaft.";
 else if(lower.includes("crankshaft"))description="The crankshaft converts the pistons' reciprocating motion into rotary motion that can drive the transmission.";
 else if(lower.includes("spark"))description="A spark plug provides the electrical spark that ignites the compressed air-fuel mixture in a spark-ignition engine.";
 else if(lower.includes("cylinder bank"))description="A cylinder bank groups cylinders arranged along one side of the engine. This V8 study model shows four cylinders per bank.";
 else if(lower.includes("cylinder")||lower.includes("liner"))description="The cylinder and liner form the guided surface in which a piston travels. This is a simplified visual representation.";
 else if(lower.includes("intake")||lower.includes("throttle"))description="The intake system routes and controls air entering the engine. The plenum distributes airflow toward the cylinder banks.";
 else if(lower.includes("exhaust"))description="The exhaust port provides a route for gases to leave the cylinder after the power cycle.";
 else if(lower.includes("engine block"))description="The engine block is the main structural body that supports the cylinders and related engine components.";
 else if(lower.includes("wheel")||lower.includes("tyre"))description="The wheel and tyre assembly supports the vehicle and provides the contact interface with the road.";
 return {name,facts,description};
}
function closeComponentInspection(){
  if(!inspectionPreview){if(inspectionPanel)inspectionPanel.hidden=true;return;}
  if(inspectionPreview.raf)cancelAnimationFrame(inspectionPreview.raf);
  if(inspectionPreview.resizeHandler)window.removeEventListener("resize",inspectionPreview.resizeHandler);
  const canvas=$("thursdayInspectionCanvas"),handlers=inspectionPreview.pointerHandlers||{},preview=inspectionPreview;
  if(canvas){canvas.removeEventListener("pointerdown",handlers.down);canvas.removeEventListener("pointermove",handlers.move);canvas.removeEventListener("pointerup",handlers.up);canvas.removeEventListener("pointercancel",handlers.up);canvas.removeEventListener("lostpointercapture",handlers.up);canvas.removeEventListener("wheel",handlers.wheel);canvas.style.cursor="";}
  preview.model?.traverse(object=>{if(!object.isMesh)return;const materials=Array.isArray(object.material)?object.material:[object.material];materials.forEach(material=>material?.dispose?.());});
  if(preview.grid){preview.grid.geometry?.dispose?.();const gridMaterials=Array.isArray(preview.grid.material)?preview.grid.material:[preview.grid.material];gridMaterials.forEach(material=>material?.dispose?.());}
  preview.renderer.renderLists?.dispose?.();preview.renderer.dispose();inspectionPreview=null;twoHandGesture=null;if(inspectionPanel)inspectionPanel.hidden=true;
}
function openComponentInspection(part,node){
 if(!spaceReady||!space||!inspectionPanel)return;
 closeComponentInspection();
 const selected=node||part;if(!selected)return;
 twoHandGesture=null;handPinching=false;smoothedHand=null;
 const summary=describeInspectedPart(part,selected);
 $("thursdayInspectionTitle").textContent=summary.name.toUpperCase();
 $("thursdayInspectionSubtitle").textContent=(part.userData.label||part.userData.kind||"3D MODEL")+" · SELECTED IN MAIN HOLOGRAM";
 $("thursdayInspectionDescription").textContent=summary.description;
 const facts=$("thursdayInspectionFacts");facts.replaceChildren();
 summary.facts.forEach(([label,value])=>{const row=document.createElement("div");row.className="thursday-inspection-fact";const key=document.createElement("span");key.textContent=label;const val=document.createElement("strong");val.textContent=value;row.append(key,val);facts.append(row);});
 $("thursdayInspectionStatus").textContent="ONE SHARED HOLOGRAM · THE SELECTED PART REMAINS IN THE MAIN DISPLAY";
 inspectionPanel.hidden=false;
}
function serialiseProject(){return {kind:"thursday-create-space-v1",title:$("thursdayProjectTitle").value.trim()||"Untitled prototype",components:space.parts.map(p=>({type:p.userData.kind,id:p.userData.id,generatedSpec:p.userData.generatedSpec||null,imageUrl:p.userData.imageUrl||null,description:p.userData.description||null,sourceUrl:p.userData.sourceUrl||null,modelUrl:p.userData.modelUrl||null,label:p.userData.label||null,wireFromId:p.userData.wireFromId||null,wireToId:p.userData.wireToId||null,position:{x:p.position.x,y:p.position.y,z:p.position.z},rotation:{x:p.rotation.x,y:p.rotation.y,z:p.rotation.z},scale:{x:p.scale.x,y:p.scale.y,z:p.scale.z}})),updatedAt:new Date().toISOString()};}
async function saveProject(){
 try{if(!spaceReady)await initSpace();const payload=serialiseProject(),key=PROJECT_PREFIX+slug(payload.title)+"-"+(payload.components.length?"active":"empty");
  await saveWorkspaceRecord(key,payload);setCreateStatus("SAVED TO SUPABASE · "+payload.components.length+" COMPONENTS");
 }catch(e){setCreateStatus(e.message||"Could not save to Supabase.");}
}
function slug(value){return String(value||"project").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,35)||"project";}
async function loadProjects(){
 const list=$("thursdayProjectList");if(!list)return;
 const drawer=$("thursdayComponentDrawer");if(drawer&&!drawer.hidden)toggleComponentDrawer(false);
 const filesPanel=list.closest(".ms-saved-projects");if(filesPanel)filesPanel.hidden=false;
 try{const {client}=await cloudClient();const {data,error}=await client.from("thursday_workspace").select("record_key,payload,updated_at").eq("record_type","note").like("record_key","create-space:%").order("updated_at",{ascending:false}).limit(30);
  if(error)throw error;list.replaceChildren();list.hidden=false;
  if(!data?.length){list.textContent="No saved prototypes yet.";return;}
  data.forEach(row=>{const b=document.createElement("button");b.type="button";b.className="thursday-saved-project";b.textContent=(row.payload?.title||row.record_key)+" · "+((row.payload?.components||[]).length)+" parts";b.addEventListener("click",()=>restoreProject(row.payload));list.append(b);});
  setCreateStatus("LOADED "+data.length+" SUPABASE PROJECT"+(data.length===1?"":"S"));
 }catch(e){list.hidden=false;list.textContent=e.message||"Could not load projects from Supabase.";}
}
async function restoreProject(payload){
 if(!spaceReady||payload?.kind!=="thursday-create-space-v1")return;
 space.parts.forEach(p=>space.scene.remove(p));space.parts=[];space.selected=null;
 $("thursdayProjectTitle").value=payload.title||"Untitled prototype";
 for(const item of (payload.components||[])){if(item.type==="wire")continue;let p=null;if(item.type==="image-reference"&&item.imageUrl)p=await addVisualReference({url:item.imageUrl,description:item.description,sourceUrl:item.sourceUrl},space.parts.length);else if(item.type==="imported-glb"&&item.modelUrl){try{p=await importRemoteGlb(item.modelUrl,item.label||item.description||"Imported GLB",item.sourceUrl);}catch(error){setCreateStatus("COULD NOT RESTORE "+(item.label||"3D MODEL")+" · "+(error.message||"CHECK SOURCE"));}}else if(item.type==="generated-assembly"&&item.generatedSpec){try{p=await addGeneratedModel(item.generatedSpec);}catch(error){setCreateStatus("COULD NOT RESTORE "+(item.label||"CONCEPT MODEL")+" · "+(error.message||"CHECK MODEL"));}}else if(item.type!=="imported-glb")p=makePart(item.type);if(!p)continue;p.userData.id=item.id||p.userData.id;if(item.position)p.position.set(item.position.x,item.position.y,item.position.z);if(item.rotation)p.rotation.set(item.rotation.x,item.rotation.y,item.rotation.z);if(item.scale)p.scale.set(item.scale.x,item.scale.y,item.scale.z);}
 for(const item of (payload.components||[])){if(item.type==="wire"){const from=space.parts.find(p=>p.userData.id===item.wireFromId),to=space.parts.find(p=>p.userData.id===item.wireToId);if(from&&to)connectComponents(from,to,{id:item.id});}}
 space.parts.filter(part=>part.userData.kind!=="wire").forEach((part,index)=>placePartInHologram(part,index));selectPart(null);rebuildHologramNetwork();refreshPartCount();setCreateStatus("PROJECT RESTORED IN THE UNIFIED HOLOGRAM");
}
function installHotkeys(){addEventListener("keydown",e=>{if(e.key==="Escape"&&inspectionPreview){closeComponentInspection();return;}if(e.key==="Escape"&&!panel.hidden)closePanel();});}
function showEngineeringPlan(plan){openPanel();showTab("creator");window.THURSDAY_ENGINEERING_STUDIO?.renderPlan?.(plan);}
let creatorHologramEnabled=false;
function setPartHologram(part,enabled){
 if(!part?.traverse)return;
 part.traverse(node=>{
  if(!node.isMesh)return;
  if(enabled){
   if(node.userData.__thursdayOriginalMaterial===undefined)node.userData.__thursdayOriginalMaterial=node.material;
   const original=node.userData.__thursdayOriginalMaterial;
   const convert=material=>{
    const copy=material.clone();
    copy.wireframe=true;copy.transparent=true;copy.opacity=.82;copy.depthWrite=false;
    if(copy.color)copy.color.set(0x9cf4ff);
    if(copy.emissive)copy.emissive.set(0x145d78);
    if("emissiveIntensity" in copy)copy.emissiveIntensity=.45;
    return copy;
   };
   node.material=Array.isArray(original)?original.map(convert):convert(original);
  }else if(node.userData.__thursdayOriginalMaterial!==undefined){
   const active=node.material;
   if(Array.isArray(active))active.forEach(m=>m?.dispose?.());else active?.dispose?.();
   node.material=node.userData.__thursdayOriginalMaterial;
   delete node.userData.__thursdayOriginalMaterial;
  }
 });
}
function setHologramMode(enabled){
 creatorHologramEnabled=Boolean(enabled);
 space?.parts?.forEach(part=>setPartHologram(part,creatorHologramEnabled));
 return creatorHologramEnabled;
}
function setHologramStatus(status,detail){space?.projection?.setStatus(status,detail);}
function getSceneInventory(){
 return (space?.parts||[]).map(part=>({
  id:part.userData.id||"",type:part.userData.kind||"unknown",
  name:part.userData.label||String(part.userData.kind||"component").replace(/-/g," "),
  description:part.userData.description||"",
  position:{x:Number(part.position.x.toFixed(2)),y:Number(part.position.y.toFixed(2)),z:Number(part.position.z.toFixed(2))},
  scale:{x:Number(part.scale.x.toFixed(2)),y:Number(part.scale.y.toFixed(2)),z:Number(part.scale.z.toFixed(2))}
 }));
}
function arrangeVehicleConcept(){
 const parts=space?.parts||[];
 if(!parts.length)return {ok:false,message:"Add the vehicle and the parts you want to review first."};
 if(!parts.some(p=>["car-model","car-chassis"].includes(p.userData.kind)))return {ok:false,message:"Add a CAR MODEL or CAR CHASSIS before arranging a vehicle concept."};
 const layout={
  "car-model":{x:0,y:.04,z:0},"car-chassis":{x:0,y:.08,z:0},
  "v8-engine":{x:1.05,y:.5,z:0},"piston-engine":{x:1,y:.48,z:0},
  transmission:{x:-1.25,y:.42,z:0},gearbox:{x:-1.3,y:.42,z:0},
  differential:{x:-2.25,y:.32,z:0},driveshaft:{x:-1.8,y:.32,z:0},
  radiator:{x:2.35,y:.35,z:-.38},"cooling-system":{x:2.35,y:.34,z:.38},
  "fuel-system":{x:-.55,y:.23,z:-.85},"exhaust-system":{x:.1,y:.18,z:.88},
  "intake-system":{x:1.05,y:.85,z:0},"engine-mounts":{x:1.02,y:.18,z:.64},
  ecu:{x:.05,y:.72,z:-.62},suspension:{x:-1.3,y:.3,z:1.02},
  "brake-system":{x:1.75,y:.35,z:1.15},alternator:{x:1.45,y:.7,z:-.45},
  "starter-motor":{x:.72,y:.25,z:-.62}
 };
 const counts={};let arranged=0;
 parts.forEach(part=>{
  const type=part.userData.kind,point=layout[type];if(!point)return;
  const n=counts[type]||0;counts[type]=n+1;
  part.position.set(point.x+(n%2)*.16,point.y,point.z+Math.floor(n/2)*.16);arranged++;
 });
 if(creatorHologramEnabled)parts.forEach(part=>setPartHologram(part,true));
 return {ok:true,arranged,message:"Placed "+arranged+" selected visual models in a conceptual vehicle layout. This is not a measured physical-fit result."};
}
build();installHotkeys();window.THURSDAY_HANDS={handleVoiceCommand,appendAssistantReply,open:openPanel,close:closePanel,showTab,stopCamera,stopVoice,saveProject,syncVoiceUi,showVisualSearchResults,getStudyContext,showEngineeringPlan,toggleComponentDrawer,addEngineeringPlanToWorkbench,addPart,addGeneratedModel,toggleWebsiteFullscreen,getSceneInventory,setHologramMode,setHologramStatus,setParticleHologramMode,toggleExplodedView,openComponentInspection,arrangeVehicleConcept,rebuildHologramNetwork,resetSpaceView};syncVoiceUi();
// Try to start the microphone on page entry. Browsers that require a manual gesture keep a fallback button.
// Voice starts only after the user activates the floating globe or microphone.
window.addEventListener("thursday:unlocked",()=>loadWriting());
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopCamera();});
 window.addEventListener("pagehide",()=>{stopCamera();stopVoice();if(space?.raf)cancelAnimationFrame(space.raf);if(diskHologramObjectUrl)URL.revokeObjectURL(diskHologramObjectUrl);},{once:true});
})();