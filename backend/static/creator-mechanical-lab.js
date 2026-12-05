(() => {
  "use strict";

  const LAYOUT_STYLE_ID = "thursday-creator-fullscreen-layout";
  const layoutStyles = "\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]:not([hidden]){display:grid!important;flex:1 1 auto!important;flex-direction:initial!important;align-items:stretch!important;justify-content:initial!important;grid-template-columns:minmax(0,1.28fr) minmax(360px,.82fr)!important;grid-template-rows:44px minmax(0,1fr) auto auto auto!important;gap:10px!important;width:100%!important;min-width:0!important;min-height:0!important;max-height:none!important;padding:12px clamp(12px,1.4vw,22px)!important;overflow:hidden!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-create-head{grid-column:1/-1!important;grid-row:1!important;display:flex!important;align-items:center!important;justify-content:space-between!important;width:100%!important;height:44px!important;min-height:44px!important;margin:0!important;padding:0 2px 7px!important;gap:18px!important;border-bottom:1px solid rgba(99,211,239,.17)!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-create-head h2{margin:2px 0!important;font-size:17px!important;letter-spacing:2.4px!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-create-head p{display:none!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-create-head input{width:min(260px,28vw)!important;max-width:38vw!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-create-stage{grid-column:1!important;grid-row:2!important;align-self:stretch!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;max-height:none!important;flex:none!important;margin:0!important;border:1px solid rgba(87,208,239,.3)!important;border-radius:5px 16px 5px 16px!important;background:radial-gradient(ellipse at 50% 45%,rgba(10,87,117,.24),transparent 65%),linear-gradient(145deg,#020b15,#020712)!important;box-shadow:inset 0 0 90px rgba(20,131,167,.09),0 12px 42px rgba(0,0,0,.18)!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"] #thursdayCreateCanvas{display:block!important;width:100%!important;height:100%!important;min-height:0!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>#thursdayMechanicalLab{grid-column:2!important;grid-row:2!important;align-self:stretch!important;display:flex!important;flex-direction:column!important;min-width:0!important;min-height:0!important;width:100%!important;height:100%!important;max-height:none!important;overflow:hidden!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-create-toolbar{grid-column:1/-1!important;grid-row:4!important;display:flex!important;flex:0 0 auto!important;align-items:center!important;gap:7px!important;width:100%!important;min-height:42px!important;margin:0!important;padding:6px 8px!important;border:1px solid rgba(95,194,226,.16)!important;background:rgba(3,15,27,.7)!important;overflow-x:auto!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-create-toolbar span{font-size:8px!important;white-space:nowrap!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-create-toolbar button{flex:0 0 auto!important;min-height:29px!important;padding:7px 10px!important;font-size:7px!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-creator-guide{display:none!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>#thursdayEngineeringPlan{grid-column:1/-1!important;grid-row:3!important;max-height:150px!important;overflow:auto!important;margin:0!important;padding:10px 12px!important;border-radius:9px!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>#thursdayProjectStatus{grid-column:1/-1!important;grid-row:5!important;min-height:12px!important;max-height:18px!important;margin:0!important;padding:0 2px!important;overflow:hidden!important;font-size:8px!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-component-drawer{position:absolute!important;z-index:50!important;top:54px!important;right:12px!important;bottom:65px!important;width:min(390px,42vw)!important;display:flex!important;flex-direction:column!important;overflow:hidden!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-component-drawer[hidden]{display:none!important}\n#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-project-list{position:absolute!important;z-index:51!important;right:16px!important;bottom:62px!important;width:min(360px,40vw)!important;max-height:34vh!important}\n#thursdayMechanicalLab .ms-saved-projects{display:flex;flex:0 0 auto;flex-direction:column;gap:8px;min-width:0;min-height:0;max-height:22vh;margin-top:8px;padding:11px 0 0;border-top:1px solid rgba(103,197,225,.18);overflow:hidden}\n#thursdayMechanicalLab .ms-saved-projects[hidden]{display:none!important}\n#thursdayMechanicalLab .ms-saved-projects-head{color:#93d9ed;font:700 8px \"Space Grotesk\",sans-serif;letter-spacing:1.3px}\n#thursdayMechanicalLab .ms-saved-projects>.thursday-project-list{position:relative!important;inset:auto!important;z-index:auto!important;display:flex;flex:1 1 auto;flex-direction:column;gap:6px;width:100%!important;min-width:0;min-height:0;max-height:calc(22vh - 32px)!important;margin:0;padding:0;overflow:auto!important;border:0;background:transparent;box-shadow:none}\n#thursdayMechanicalLab .ms-saved-projects>.thursday-project-list[hidden]{display:none!important}\n#thursdayMechanicalLab .ms-saved-projects .thursday-saved-project{width:100%;text-align:left;border:1px solid rgba(100,196,222,.2);border-radius:7px;background:rgba(6,28,43,.72);color:#d6f4ff;padding:10px 12px}\n#thursdayMechanicalLab .ms-saved-projects .thursday-saved-project:hover{border-color:rgba(107,221,245,.55);background:rgba(12,70,94,.52)}\n@media(max-width:880px){#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]:not([hidden]){grid-template-columns:minmax(0,1fr)!important;grid-template-rows:44px minmax(300px,48vh) minmax(390px,auto) auto auto auto!important;overflow-y:auto!important;overflow-x:hidden!important}#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-create-stage{grid-column:1!important;grid-row:2!important}#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>#thursdayMechanicalLab{grid-column:1!important;grid-row:3!important;min-height:390px!important;height:auto!important}#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>#thursdayEngineeringPlan{grid-column:1!important;grid-row:4!important}#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>.thursday-create-toolbar{grid-column:1!important;grid-row:5!important;flex-wrap:wrap!important}#thursdayHandPanel.thursday-fullscreen-workspace [data-hand-pane=\"creator\"]>#thursdayProjectStatus{grid-column:1!important;grid-row:6!important}}\n@media(max-width:560px){#thursdayMechanicalLab{padding:9px;gap:7px}#thursdayMechanicalLab .ms-body{grid-template-columns:minmax(0,1fr)!important}}\n\n\n#thursdayHandPanel.thursday-fullscreen-workspace .thursday-hand-titlebar{flex:0 0 44px!important;min-height:44px!important;height:44px!important;padding:6px clamp(12px,2vw,26px)!important}\n#thursdayHandPanel.thursday-fullscreen-workspace .thursday-hand-tabs{display:grid!important;flex:0 0 60px!important;flex-flow:initial!important;grid-template-columns:repeat(10,minmax(0,1fr))!important;grid-template-rows:44px!important;align-items:center!important;justify-items:stretch!important;max-width:100%!important;min-height:60px!important;max-height:60px!important;height:60px!important;padding:8px clamp(12px,2vw,26px)!important;gap:6px!important;overflow:hidden!important}\n#thursdayHandPanel.thursday-fullscreen-workspace .thursday-hand-tabs button,#thursdayHandPanel.thursday-fullscreen-workspace .thursday-hand-tabs .thursday-hand-tab-link{display:inline-flex!important;align-items:center!important;justify-content:center!important;width:100%!important;min-width:0!important;max-width:none!important;height:44px!important;min-height:44px!important;max-height:44px!important;margin:0!important;padding:5px 6px!important;border:1px solid rgba(113,203,237,.28)!important;border-radius:7px!important;background:rgba(7,29,44,.64)!important;color:#a8d6e5!important;font:700 8px/1.1 \"Space Grotesk\",sans-serif!important;letter-spacing:.45px!important;text-align:center!important;text-decoration:none!important;white-space:normal!important;overflow-wrap:anywhere!important;box-sizing:border-box!important}\n#thursdayHandPanel.thursday-fullscreen-workspace .thursday-hand-tabs button.active,#thursdayHandPanel.thursday-fullscreen-workspace .thursday-hand-tabs .thursday-hand-tab-link:hover{border-color:rgba(88,220,246,.7)!important;background:linear-gradient(135deg,rgba(15,117,148,.45),rgba(36,83,137,.42))!important;color:#f0fcff!important;box-shadow:inset 0 0 16px rgba(46,189,222,.15),0 0 12px rgba(35,166,201,.12)!important}\n@media(max-width:1100px){#thursdayHandPanel.thursday-fullscreen-workspace .thursday-hand-tabs{grid-template-columns:repeat(5,minmax(0,1fr))!important;grid-template-rows:repeat(2,44px)!important;flex-basis:104px!important;min-height:104px!important;max-height:104px!important;height:104px!important}}\n@media(max-width:760px){#thursdayHandPanel.thursday-fullscreen-workspace .thursday-hand-tabs{grid-template-columns:repeat(4,minmax(0,1fr))!important;grid-template-rows:repeat(3,44px)!important;flex-basis:160px!important;min-height:160px!important;max-height:160px!important;height:160px!important;padding:8px 12px!important}}\n@media(max-width:480px){#thursdayHandPanel.thursday-fullscreen-workspace .thursday-hand-tabs{grid-template-columns:repeat(3,minmax(0,1fr))!important;grid-template-rows:repeat(4,44px)!important;flex-basis:208px!important;min-height:208px!important;max-height:208px!important;height:208px!important;gap:6px!important;padding:8px 10px!important}}\n\n\n\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:44px 60px minmax(0,1fr)!important;gap:0!important;align-items:stretch!important;justify-items:stretch!important;overflow:hidden!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]>.thursday-hand-titlebar{grid-column:1!important;grid-row:1!important;display:flex!important;flex:initial!important;min-height:44px!important;height:44px!important;max-height:44px!important;padding:5px 16px!important;margin:0!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]>.thursday-hand-tabs{grid-column:1!important;grid-row:2!important;display:grid!important;flex:initial!important;min-height:60px!important;height:60px!important;max-height:60px!important;padding:8px 12px!important;margin:0!important;overflow:hidden!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]>.thursday-hand-pane:not([hidden]){grid-column:1!important;grid-row:3!important;display:grid!important;flex:initial!important;min-height:0!important;height:100%!important;max-height:none!important;overflow:hidden!important;margin:0!important}\n@media(max-width:1100px){#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]{grid-template-rows:44px 104px minmax(0,1fr)!important}#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]>.thursday-hand-tabs{min-height:104px!important;height:104px!important;max-height:104px!important}}\n@media(max-width:760px){#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]{grid-template-rows:44px 160px minmax(0,1fr)!important}#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]>.thursday-hand-tabs{min-height:160px!important;height:160px!important;max-height:160px!important}}\n@media(max-width:480px){#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]{grid-template-rows:44px 208px minmax(0,1fr)!important}#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]>.thursday-hand-tabs{min-height:208px!important;height:208px!important;max-height:208px!important}}\n\n\n\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]{grid-template-rows:44px 60px minmax(0,1fr) 28px!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]>.thursday-hand-footer{grid-column:1!important;grid-row:4!important;display:flex!important;align-items:center!important;justify-content:space-between!important;min-width:0!important;min-height:28px!important;height:28px!important;max-height:28px!important;margin:0!important;padding:3px 12px!important;overflow:hidden!important}\n@media(max-width:1100px){#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]{grid-template-rows:44px 104px minmax(0,1fr) 28px!important}}\n@media(max-width:760px){#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]{grid-template-rows:44px 160px minmax(0,1fr) 28px!important}}\n@media(max-width:480px){#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]{grid-template-rows:44px 208px minmax(0,1fr) 28px!important}}\n\n\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]>.thursday-hand-pane[hidden]{display:none!important}\n\n\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"]{grid-template-rows:48px 60px minmax(0,1fr) 28px!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]:not([hidden]){display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:40px minmax(0,1fr) auto 18px!important;gap:8px!important;padding:10px 14px!important;overflow:hidden!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]>.thursday-create-head{grid-column:1!important;grid-row:1!important;display:flex!important;align-items:center!important;justify-content:space-between!important;height:40px!important;min-height:40px!important;margin:0!important;padding:0 2px 6px!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]>.thursday-create-head h2{font-size:15px!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]>.thursday-create-head p{display:none!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]>.thursday-create-stage{grid-column:1!important;grid-row:2!important;width:100%!important;height:100%!important;min-height:0!important;max-height:none!important;margin:0!important;background:radial-gradient(ellipse at 50% 48%,rgba(11,91,128,.2),transparent 67%),linear-gradient(145deg,#020b16,#01050e)!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"] #thursdayCreateCanvas{width:100%!important;height:100%!important;background:#020712!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]>.thursday-create-toolbar{grid-column:1!important;grid-row:3!important;display:flex!important;flex-wrap:nowrap!important;min-height:42px!important;max-height:46px!important;margin:0!important;padding:5px 8px!important;overflow-x:auto!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]>.thursday-creator-guide{display:none!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]>#thursdayMechanicalLab{display:none!important;position:fixed!important;z-index:2147483001!important;top:116px!important;right:22px!important;bottom:62px!important;width:min(540px,44vw)!important;max-width:calc(100% - 24px)!important;height:auto!important;max-height:none!important;overflow:hidden!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"].mechanical-guide-open>#thursdayMechanicalLab{display:flex!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]>#thursdayEngineeringPlan{position:absolute!important;left:12px!important;bottom:66px!important;width:min(480px,42vw)!important;max-height:150px!important;overflow:auto!important;z-index:80!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]>#thursdayProjectStatus{grid-column:1!important;grid-row:4!important;min-height:14px!important;max-height:18px!important;overflow:hidden!important}\n\n\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] [data-hand-pane=\"creator\"]>#thursdayMechanicalLab{pointer-events:auto!important;isolation:isolate!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] #thursdayMechanicalLab *{pointer-events:auto!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] #thursdayMechanicalLab .ms-category-tabs,\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] #thursdayMechanicalLab .ms-topic-strip,\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] #thursdayMechanicalLab .ms-actions{position:relative!important;z-index:2!important}\n#thursdayHandPanel.thursday-fullscreen-workspace[data-active-workspace=\"creator\"] #thursdayMechanicalLab button{position:relative!important;z-index:3!important;pointer-events:auto!important;cursor:pointer!important}\n"

  function addCreatorLayoutStyles() {
    if (document.getElementById(LAYOUT_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = LAYOUT_STYLE_ID;
    style.textContent = layoutStyles;
    document.head.append(style);
  }

  const groups = {
    suit: {
      label: "FICTIONAL SUIT",
      topics: [
        { id:"arc-core", label:"Arc core", title:"THE ARC CORE", kind:"FICTIONAL POWER SOURCE", fiction:true, zone:"core",
          summary:"The glowing chest reactor is a movie invention: a tiny wearable source with extraordinary energy output.",
          film:"The films portray it as a compact power plant that runs the entire suit and supports flight.",
          real:"The closest real engineering ideas are rechargeable energy storage, power electronics and battery-management systems. They store and regulate electrical energy, but they are not an arc reactor.",
          systems:"Energy storage · power conversion · monitoring · thermal protection",
          limits:"Real batteries have finite stored energy and must be managed for temperature, charging and electrical safety. The fictional power density is not available in a wearable device.",
          modelPart:"battery", modelLabel:"ADD A BATTERY ANALOGUE" },
        { id:"repulsors", label:"Repulsors", title:"REPULSOR THRUST CONCEPT", kind:"FICTIONAL PROPULSION", fiction:true, zone:"hands",
          summary:"The hand and boot repulsors are fictional energy-beam and lift systems, not real compact thrusters.",
          film:"The films show bright palm emitters that can push objects and propel the suit through the air.",
          real:"Aircraft use propellers or jet engines, while rockets create thrust by expelling propellant. Those real systems are large, energy-intensive and produce significant heat and force.",
          systems:"Fictional emitter · imagined thrust field · suit flight concept",
          limits:"There is no real palm-sized device that safely reproduces the film effect. This visual model is only a classroom concept, not a working propulsion design.",
          modelPart:"thruster-concept", modelLabel:"ADD A CONCEPT MODEL" },
        { id:"actuators", label:"Joint actuators", title:"MOTORS, GEARS & JOINTS", kind:"REAL ENGINEERING ANALOGUE", fiction:false, zone:"arms",
          summary:"A powered frame would need carefully controlled movement at its joints. The suit in the films moves far beyond what current wearable robotics can do.",
          film:"The armour appears to move naturally with the wearer and provide extra strength.",
          real:"Robotics uses electric motors, gear reductions, sensors and control software. Some industrial machines also use hydraulic or pneumatic actuators. These systems must move smoothly and limit force.",
          systems:"Actuator · gearbox · joint · position sensor · controller",
          limits:"Weight, battery life, joint alignment, heat and safe human-machine interaction are major challenges. Movie strength does not translate into a safe home project.",
          modelPart:"hydraulic-actuator", modelLabel:"ADD AN ACTUATOR MODEL" },
        { id:"flight", label:"Flight control", title:"FLIGHT STABILITY & IMU", kind:"REAL ENGINEERING ANALOGUE", fiction:false, zone:"back",
          summary:"Staying upright and pointing in the right direction requires continuous measurements and fast control decisions.",
          film:"The suit can hover, turn and stop almost instantly while keeping the wearer upright.",
          real:"A gyroscope and accelerometer are commonly combined in an inertial measurement unit (IMU). A flight computer estimates orientation and works with the vehicle's control system.",
          systems:"Gyroscope · accelerometer · orientation estimate · control computer",
          limits:"An IMU does not create lift or make flight safe by itself. Real aircraft need a complete, certified airframe and control system.",
          modelPart:"gyroscope", modelLabel:"ADD A GYROSCOPE MODEL" },
        { id:"armor", label:"Armour & frame", title:"STRUCTURE, FRAME & ARMOUR", kind:"REAL MATERIALS SCIENCE", fiction:false, zone:"torso",
          summary:"A wearable shell must protect the person without making movement impossible.",
          film:"The suit is shown as a thin, sleek shell that is exceptionally strong and highly mobile.",
          real:"Engineers study structural frames, load paths, impact absorption, alloys and fibre composites. Every material choice involves trade-offs between strength, toughness, mass and cost.",
          systems:"Structural frame · protective panels · joints · fasteners · padding",
          limits:"Protection is not just a material choice. Fit, coverage, impact energy, visibility, mobility and certified testing all matter.",
          modelPart:"armor-panel", modelLabel:"ADD AN ARMOUR PANEL" },
        { id:"hud", label:"HUD & sensors", title:"HELMET SENSORS & HUD", kind:"REAL ELECTRONICS ANALOGUE", fiction:false, zone:"head",
          summary:"The helmet combines information from sensors and presents selected information to the wearer.",
          film:"A heads-up display labels objects, shows maps and gives the wearer instant situational awareness.",
          real:"Cameras, microphones, motion sensors and small displays can support augmented-reality interfaces. Software combines sensor data and presents useful alerts.",
          systems:"Camera · microphone · motion sensor · processor · display",
          limits:"Sensors can be inaccurate or blocked, and displays can distract. A computer-generated label is not proof that an object has been correctly identified.",
          modelPart:"sensor-array", modelLabel:"ADD A SENSOR ARRAY" },
        { id:"cooling", label:"Cooling", title:"THERMAL MANAGEMENT", kind:"REAL THERMAL ENGINEERING", fiction:false, zone:"torso",
          summary:"Motors, processors and power systems all create heat. A wearable machine needs a way to keep temperatures within safe limits.",
          film:"The suit operates at extreme power without showing much cooling equipment.",
          real:"Real machines use heat spreaders, heat sinks, ventilation and liquid-cooling systems where appropriate. Thermal design is considered alongside power and mechanical design.",
          systems:"Heat source · thermal path · heat sink · airflow · temperature sensor",
          limits:"Cooling equipment adds mass and space. A wearable system must also keep hot surfaces away from the person.",
          modelPart:"radiator", modelLabel:"ADD A RADIATOR MODEL" },
        { id:"comms", label:"AI & communications", title:"ONBOARD COMPUTER & COMMS", kind:"REAL COMPUTING ANALOGUE", fiction:false, zone:"head",
          summary:"The suit needs a computer to collect inputs, manage displays and communicate with the wearer.",
          film:"The film assistant understands complex instructions and coordinates every suit system in real time.",
          real:"Embedded computers, microphones, speakers and radio links can connect sensors, interfaces and remote systems. Software needs clear priorities and error handling.",
          systems:"Embedded computer · voice interface · radio · status display",
          limits:"Voice recognition can misunderstand commands, and wireless links can fail. Critical systems need simple manual controls and safe fallback behaviour.",
          modelPart:"sensor-array", modelLabel:"ADD A COMPUTER / SENSOR MODEL" }
      ]
    },
    engines: {
      label: "ENGINES",
      topics: [
        { id:"turbofan", label:"Turbofan", title:"TURBOFAN ENGINE", kind:"AIRCRAFT PROPULSION", fiction:false, zone:"engine",
          summary:"A turbofan is a gas-turbine engine commonly used on modern passenger aircraft.",
          film:"Film suits often use compact thrusters, but real aircraft propulsion is much larger and carefully engineered.",
          real:"Air enters the front fan. The engine compresses air, adds energy through combustion, and uses a turbine to drive the compressor and fan. A large portion of the air flows around the engine core.",
          systems:"Fan · compressor · combustion process · turbine · exhaust",
          limits:"This is an educational overview only. Aircraft engines involve extreme temperatures, pressures and specialist maintenance; the 3D model is not a working engine.",
          modelPart:"jet-engine", modelLabel:"ADD A TURBOFAN STUDY MODEL" },
        { id:"electric-motor", label:"Electric motor", title:"ELECTRIC MOTOR", kind:"ELECTROMECHANICAL CONVERSION", fiction:false, zone:"engine",
          summary:"An electric motor converts electrical energy into rotational motion.",
          film:"A fictional powered suit would need many compact sources of controlled movement.",
          real:"The stator creates a magnetic field that interacts with the rotor. A motor controller regulates how the motor starts, stops and changes speed.",
          systems:"Stator · rotor · bearings · motor controller · output shaft",
          limits:"A motor's useful output is limited by its size, cooling, power source and mechanical load. The example model is a visual learning aid.",
          modelPart:"electric-motor", modelLabel:"ADD AN ELECTRIC MOTOR" },
        { id:"piston-engine", label:"Piston engine", title:"PISTON ENGINE", kind:"RECIPROCATING ENGINE", fiction:false, zone:"engine",
          summary:"A piston engine turns repeated piston motion into rotation at a crankshaft.",
          film:"It is a different type of machine from the compact repulsors shown in superhero films.",
          real:"In a typical four-stroke engine, the piston moves within a cylinder and the crankshaft converts that motion into rotation. Valves control the movement of gases.",
          systems:"Cylinder · piston · connecting rod · crankshaft · valves",
          limits:"This is a conceptual explanation, not a repair or assembly guide. Real engines include many precision, lubrication and safety systems.",
          modelPart:"piston-engine", modelLabel:"ADD A PISTON ENGINE MODEL" },
        { id:"v8-engine", label:"V8 engine", title:"V8 ENGINE ASSEMBLY", kind:"REAL ENGINEERING ANALOGUE", fiction:false, zone:"engine",
          summary:"A V8 is a reciprocating internal-combustion engine with eight cylinders arranged in two banks of four around a shared crankshaft.",
          film:"The Iron Man armour uses fictional compact power technology. A V8 is a real vehicle engine, but it is much larger, heavier and designed for a different job.",
          real:"The two cylinder banks form a V shape. Pistons move in the cylinders, connecting rods transfer motion to the crankshaft, and the intake and exhaust systems manage gas flow. The model shows the main external groups and a simplified cutaway-style arrangement.",
          systems:"Engine block · two cylinder banks · eight cylinders · cylinder heads · intake manifold · exhaust headers · crankshaft · pulley",
          limits:"The Creator model is a visual educational assembly, not a dimensionally accurate engine, working simulation, repair guide or fabrication drawing. Real engines require specialist design, maintenance and safety controls.",
          modelPart:"v8-engine", modelLabel:"ADD THE V8 ENGINE MODEL" },
        { id:"rocket", label:"Rocket propulsion", title:"ROCKET PROPULSION", kind:"AEROSPACE CONCEPT", fiction:false, zone:"engine",
          summary:"A rocket produces thrust by expelling mass and carries the materials it needs for that process.",
          film:"Movie flight systems often ignore the size, energy and thermal challenges involved in propulsion.",
          real:"Unlike an air-breathing aircraft engine, a rocket does not need to draw oxygen from the surrounding atmosphere. It is an aerospace propulsion concept with demanding energy and heat constraints.",
          systems:"Propellant · controlled energy release · exhaust flow · vehicle guidance",
          limits:"Rocket propulsion involves serious fire, pressure and injury hazards. This page stays at a science-overview level and does not provide construction instructions.",
          modelPart:"", modelLabel:"" }
      ]
    },
    mechanisms: {
      label: "MECHANISMS",
      topics: [
        { id:"differential", label:"Differential", title:"AUTOMOTIVE DIFFERENTIAL", kind:"REAL MECHANICAL SYSTEM", fiction:false, zone:"engine",
          summary:"A differential lets two driven wheels rotate at different speeds while receiving drive from the same drivetrain.",
          film:"The fictional suit has many hidden mechanisms. A vehicle differential is a real example of a compact gear assembly.",
          real:"A housing supports the ring gear and smaller internal gears. The arrangement allows the left and right axle shafts to turn at different speeds during a turn.",
          systems:"Housing · ring gear · pinion concept · axle shafts · differential gears",
          limits:"This is a simplified 3D study model. It does not show exact tooth geometry, clearances, lubrication or load ratings.",
          modelPart:"differential", modelLabel:"ADD DIFFERENTIAL MODEL" },
        { id:"gearbox", label:"Gearbox", title:"GEARS & GEARBOXES", kind:"MECHANICAL POWER TRANSFER", fiction:false, zone:"engine",
          summary:"Gears transfer rotary motion and can change the relationship between speed and torque.",
          film:"The suit's joints appear to deliver high force while remaining compact.",
          real:"A gearbox uses meshing gears supported by shafts and bearings. The chosen gear ratio changes output speed and torque, while friction and losses create heat.",
          systems:"Input shaft · gear set · bearings · housing · output shaft",
          limits:"Real gear systems need correct alignment, lubrication, guarding and maintenance. The model shows the idea, not a specification.",
          modelPart:"gearbox", modelLabel:"ADD A GEARBOX MODEL" },
        { id:"actuator", label:"Actuator", title:"LINEAR ACTUATOR", kind:"CONTROLLED MOTION", fiction:false, zone:"arms",
          summary:"An actuator converts an energy source into controlled movement.",
          film:"A powered suit moves its arms and legs as if the armour were part of the wearer's body.",
          real:"Electric, hydraulic and pneumatic actuators are used in machines. A controller and sensors help manage position and movement.",
          systems:"Actuator body · moving rod or shaft · mounting points · controller",
          limits:"Force, speed, travel, heat and pinch hazards must be managed. The visual model is not a plan for a wearable actuator.",
          modelPart:"hydraulic-actuator", modelLabel:"ADD AN ACTUATOR MODEL" },
        { id:"gyroscope", label:"Gyroscope", title:"GYROSCOPE & IMU", kind:"MOTION SENSING", fiction:false, zone:"head",
          summary:"A gyroscope measures angular motion and helps a system estimate how it is rotating.",
          film:"The suit stays upright while the wearer turns, hovers and moves.",
          real:"Modern motion systems often combine gyroscope and accelerometer data. The combined measurements help estimate orientation and motion.",
          systems:"Gyroscope · accelerometer · processor · orientation estimate",
          limits:"Sensors have noise, drift and calibration limits. Measurements must be interpreted by software.",
          modelPart:"gyroscope", modelLabel:"ADD A GYROSCOPE" },
        { id:"radiator", label:"Radiator", title:"RADIATOR & HEAT SINK", kind:"THERMAL MANAGEMENT", fiction:false, zone:"torso",
          summary:"Cooling systems move unwanted heat away from components.",
          film:"The movie armour hides most of its cooling equipment.",
          real:"A radiator or heat sink transfers heat to the surrounding environment. Fans or pumps may help move air or coolant in real machines.",
          systems:"Heat source · conductive path · fins · airflow or coolant",
          limits:"Cooling capacity depends on the environment and the heat being produced. The model is illustrative only.",
          modelPart:"radiator", modelLabel:"ADD A RADIATOR" },
        { id:"bearings", label:"Bearings", title:"BEARINGS & SHAFT SUPPORT", kind:"ROTATING MACHINERY", fiction:false, zone:"engine",
          summary:"Bearings support moving shafts and help reduce friction between moving parts.",
          film:"A cinematic machine may hide many rotating supports inside its shell.",
          real:"Bearings support loads while allowing rotation. Engineers choose them for the direction and size of the load, speed, environment and maintenance needs.",
          systems:"Shaft · rolling elements or sliding surface · races · housing",
          limits:"Bearings need correct installation, alignment and lubrication for their intended application.",
          modelPart:"gearbox", modelLabel:"ADD A GEARBOX STUDY MODEL" },
        { id:"suspension", label:"Suspension", title:"SUSPENSION & DAMPERS", kind:"VEHICLE MECHANICS", fiction:false, zone:"legs",
          summary:"Suspension helps a vehicle keep contact with the ground and reduces how much vibration reaches its structure.",
          film:"The suit absorbs hard landings with almost no visible movement.",
          real:"Springs store and release energy while dampers reduce oscillation. Suspension geometry also affects handling and stability.",
          systems:"Spring · damper · linkage · mounting points",
          limits:"Real suspension design depends on vehicle mass, speed, terrain and safe testing. The concept is not a design for a wearable suit.",
          modelPart:"hydraulic-actuator", modelLabel:"ADD A MECHANISM MODEL" }
      ]
    },
    machines: {
      label: "OTHER MACHINES",
      topics: [
        { id:"ev", label:"Electric vehicle", title:"ELECTRIC VEHICLE DRIVETRAIN", kind:"TRANSPORT ENGINEERING", fiction:false, zone:"engine",
          summary:"An electric vehicle uses stored electrical energy to drive one or more electric motors.",
          film:"The same energy-conversion ideas appear in many fictional powered machines.",
          real:"A typical system connects a battery, power electronics, an electric motor and a drivetrain. Software monitors energy use and vehicle behaviour.",
          systems:"Battery · inverter · motor · reduction gear · wheels",
          limits:"Vehicle systems require carefully engineered electrical protection, crash safety and thermal management.",
          modelPart:"electric-motor", modelLabel:"ADD AN ELECTRIC MOTOR" },
        { id:"robot-arm", label:"Robot arm", title:"INDUSTRIAL ROBOT ARM", kind:"AUTOMATION ENGINEERING", fiction:false, zone:"arms",
          summary:"An industrial robot arm moves tools or objects through a controlled series of joints.",
          film:"The suit's moving limbs resemble a fictional wearable robot.",
          real:"Industrial robots use mechanical links, joints, motors, gearboxes and sensors. Their controller coordinates movement within a defined work area.",
          systems:"Base · arm links · joints · actuators · end effector · sensors",
          limits:"Industrial robots are designed with guarding, emergency stops and carefully defined operating zones.",
          modelPart:"robot-arm", modelLabel:"ADD A ROBOT ARM MODEL" },
        { id:"wind", label:"Wind turbine", title:"WIND TURBINE", kind:"RENEWABLE ENERGY SYSTEM", fiction:false, zone:"engine",
          summary:"A wind turbine converts energy from moving air into electrical energy.",
          film:"It is another example of a machine converting one form of energy into another.",
          real:"Wind turns the rotor blades. A drivetrain or direct-drive generator converts the rotation into electricity, which is then conditioned for the grid.",
          systems:"Blades · rotor · generator · power electronics · tower",
          limits:"Output depends on wind conditions and turbine design. Large machines require specialist engineering and maintenance.",
          modelPart:"wind-turbine", modelLabel:"ADD A WIND TURBINE MODEL" },
        { id:"aircraft", label:"Aircraft", title:"AIRCRAFT SYSTEMS", kind:"AEROSPACE ENGINEERING", fiction:false, zone:"engine",
          summary:"An aircraft combines propulsion, wings, flight controls, sensors and a structural airframe.",
          film:"Superhero flight is portrayed as a single compact system; real flight depends on many systems working together.",
          real:"The engine provides propulsion, wings generate lift, and control surfaces help manage direction. Instruments and computers support the pilot.",
          systems:"Airframe · propulsion · wings · flight controls · instruments",
          limits:"Aircraft are complex certified systems. This is a broad overview, not a flight or aircraft-building guide.",
          modelPart:"jet-engine", modelLabel:"ADD A TURBOFAN STUDY MODEL" },
        { id:"bridge", label:"Bridge", title:"SUSPENSION BRIDGE STRUCTURE", kind:"CIVIL ENGINEERING", fiction:false, zone:"engine",
          summary:"A suspension bridge transfers deck loads through hangers into main cables, towers and anchorages.",
          film:"Fictional engineering scenes often show complex structures as a single object. A real bridge is a system of load paths and connected structural parts.",
          real:"The deck carries traffic. Vertical hangers transfer load to main cables, while towers and anchorages carry forces into their foundations. The model is a simplified visual structure.",
          systems:"Deck · towers · main cables · hangers · trusses · anchorages",
          limits:"The model is not a real bridge design. Actual civil structures require site data, structural calculations, codes and qualified engineering review.",
          modelPart:"bridge-model", modelLabel:"ADD BRIDGE MODEL" },
        { id:"skyscraper", label:"Skyscraper", title:"HIGH-RISE BUILDING STRUCTURE", kind:"STRUCTURAL ENGINEERING", fiction:false, zone:"torso",
          summary:"A high-rise building combines foundations, columns, floor plates, lateral stability systems and a façade.",
          film:"Futuristic buildings in films often hide the structural system behind smooth exterior surfaces.",
          real:"The foundation transfers building loads into the ground. Columns and core systems carry vertical loads, while bracing and shear systems resist lateral forces. Floors distribute loads between supports.",
          systems:"Foundation · columns · floor plates · core · bracing · façade",
          limits:"This is a conceptual massing model, not a structural plan or construction-ready building model.",
          modelPart:"skyscraper-model", modelLabel:"ADD SKYSCRAPER MODEL" }
      ]
    }
  };

  const categoryNames = [
    ["suit", "SUIT SYSTEMS"],
    ["engines", "ENGINES"],
    ["mechanisms", "MECHANISMS"],
    ["machines", "OTHER MACHINES"]
  ];

  let activeCategory = "suit";
  let activeTopic = groups.suit.topics[0];

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function ensurePanel() {
    addCreatorLayoutStyles();
    const pane = document.querySelector('[data-hand-pane="creator"]');
    if (!pane || document.getElementById("thursdayMechanicalLab")) return;
    const panel = document.createElement("aside");
    panel.id = "thursdayMechanicalLab";
    panel.setAttribute("aria-label", "Mechanical systems learning explorer");
    panel.innerHTML = '<div class="ms-head"><div><span class="ms-kicker">THURSDAY LAB / MECHANICAL SYSTEMS</span><h3>SUIT & MACHINE EXPLORER</h3><p>Compare the movie concept with the real science behind it.</p></div><button type="button" id="thursdayMechanicalSample">LOAD STUDY SET</button></div><nav class="ms-category-tabs" id="thursdayMechanicalCategories" aria-label="Mechanical system categories"></nav><div class="ms-topic-strip" id="thursdayMechanicalTopics" aria-label="Choose a system"></div><div class="ms-body"><div class="ms-schematic"><span class="ms-schematic-label">SYSTEM LOCATION MAP</span><svg viewBox="0 0 260 310" role="img" aria-label="Conceptual powered-suit system map"><defs><linearGradient id="ms-armor" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#b5f7ff" stop-opacity=".36"/><stop offset="1" stop-color="#2785b9" stop-opacity=".08"/></linearGradient><radialGradient id="ms-core"><stop offset="0" stop-color="#efffff"/><stop offset=".28" stop-color="#54ddff"/><stop offset="1" stop-color="#0878bd" stop-opacity=".12"/></radialGradient></defs><g fill="url(#ms-armor)" stroke="#73dff5" stroke-width="2" stroke-linejoin="round"><path data-zone="head" d="M106 16 Q130 4 154 16 L161 39 Q156 59 130 64 Q104 59 99 39Z"/><path data-zone="torso" d="M91 75 Q105 64 130 64 Q155 64 169 75 L184 137 L165 167 L95 167 L76 137Z"/><path data-zone="arms" d="M82 82 L59 91 L30 160 L48 168 L83 123 L99 100Z M178 82 L201 91 L230 160 L212 168 L177 123 L161 100Z"/><path data-zone="legs" d="M99 166 L128 166 L122 248 L105 289 L82 289 L91 245Z M132 166 L161 166 L169 245 L178 289 L155 289 L138 248Z"/><path data-zone="back" d="M78 78 L62 91 L70 130 L86 123Z M182 78 L198 91 L190 130 L174 123Z"/></g><g fill="none" stroke="#4ecfea" stroke-width="2"><path d="M130 65 L130 166 M88 111 L172 111 M95 167 L165 167 M107 246 L153 246"/></g><g data-zone="core"><circle cx="130" cy="112" r="20" fill="url(#ms-core)" stroke="#b3f7ff" stroke-width="2"/><circle cx="130" cy="112" r="28" fill="none" stroke="#48d7f1" stroke-dasharray="4 6" opacity=".8"/></g><g data-zone="head" fill="#9deeff"><circle cx="130" cy="39" r="4"/></g><g data-zone="arms" fill="#9deeff"><circle cx="55" cy="143" r="5"/><circle cx="205" cy="143" r="5"/></g><g data-zone="legs" fill="#9deeff"><circle cx="104" cy="239" r="5"/><circle cx="156" cy="239" r="5"/></g><g data-zone="back" fill="none" stroke="#9cecff" stroke-width="3"><path d="M75 94 L57 122 L67 137 M185 94 L203 122 L193 137"/></g><g fill="#8bd9ed" font-size="8" font-family="Arial, sans-serif" letter-spacing="1"><text x="8" y="12">HEAD / HUD</text><text x="178" y="62">POWER</text><text x="7" y="189">ACTUATORS</text><text x="172" y="211">FRAME</text><text x="78" y="305">JOINTS / MOTION</text></g><g fill="none" stroke="#54cde9" stroke-width="1" opacity=".75"><path d="M57 17 L102 29 M178 64 L150 99 M56 181 L78 146 M178 202 L160 176"/></g></svg><p class="ms-diagram-note">Concept map only · not a real suit blueprint</p></div><article class="ms-detail" aria-live="polite"><div class="ms-detail-top"><span class="ms-kind" id="thursdayMechanicalKind">FICTIONAL POWER SOURCE</span><span class="ms-fiction" id="thursdayMechanicalReality">FICTIONAL CONCEPT</span></div><h4 id="thursdayMechanicalTitle">THE ARC CORE</h4><p class="ms-summary" id="thursdayMechanicalSummary"></p><section class="ms-fact"><span id="thursdayMechanicalFilmLabel">IN THE FILMS</span><p id="thursdayMechanicalFilm"></p></section><section class="ms-fact ms-real"><span>REAL ENGINEERING</span><p id="thursdayMechanicalReal"></p></section><section class="ms-fact"><span>KEY SUBSYSTEMS</span><p id="thursdayMechanicalParts"></p></section><section class="ms-limit"><span>LIMITS / REALITY CHECK</span><p id="thursdayMechanicalLimits"></p></section><div class="ms-actions"><button type="button" id="thursdayMechanicalAddModel">ADD VISUAL MODEL</button><span id="thursdayMechanicalStatus" role="status">VISUAL STUDY MODE · NOT A BUILD GUIDE</span></div></article></div><footer class="ms-note">Movie technology is labelled as fictional. Real-world examples are for learning and comparison; models in the 3D scene are visual study objects, not working machines.</footer>';
    const drawer = pane.querySelector(".thursday-component-drawer");
    if (drawer) pane.insertBefore(panel, drawer);
    else pane.append(panel);

    // Keep saved project files inside the visible right-hand workspace column.
    // They used to be absolutely positioned over the desk and could sit behind
    // the component drawer or be clipped by the Creator pane.
    const projectList = pane.querySelector("#thursdayProjectList");
    if (projectList && !projectList.closest(".ms-saved-projects")) {
      const filesSection = document.createElement("section");
      filesSection.className = "ms-saved-projects";
      filesSection.hidden = true;
      const filesHeading = document.createElement("div");
      filesHeading.className = "ms-saved-projects-head";
      filesHeading.textContent = "SAVED PROJECT FILES";
      filesSection.append(filesHeading, projectList);
      const footer = panel.querySelector(".ms-note");
      if (footer) panel.insertBefore(filesSection, footer);
      else panel.append(filesSection);
    }

    const categories = panel.querySelector("#thursdayMechanicalCategories");
    categoryNames.forEach(([id, label]) => {
      const button = make("button", "ms-category", label);
      button.type = "button";
      button.dataset.mechCategory = id;
      button.setAttribute("aria-pressed", String(id === activeCategory));
      button.addEventListener("click", () => setCategory(id));
      categories.append(button);
    });

    panel.querySelector("#thursdayMechanicalAddModel").addEventListener("click", addCurrentModel);
    panel.querySelector("#thursdayMechanicalSample").addEventListener("click", addStudySet);
    renderCategory();
    renderTopic();
  }

  function setCategory(id) {
    if (!groups[id]) return;
    activeCategory = id;
    activeTopic = groups[id].topics[0];
    const panel = document.getElementById("thursdayMechanicalLab");
    panel?.querySelectorAll("[data-mech-category]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.mechCategory === id));
    });
    renderCategory();
    renderTopic();
  }

  function renderCategory() {
    const panel = document.getElementById("thursdayMechanicalLab");
    if (!panel) return;
    const host = panel.querySelector("#thursdayMechanicalTopics");
    host.replaceChildren();
    groups[activeCategory].topics.forEach(topic => {
      const button = make("button", "ms-topic", topic.label);
      button.type = "button";
      button.dataset.mechSystem = topic.id;
      button.setAttribute("aria-pressed", String(topic.id === activeTopic.id));
      button.addEventListener("click", () => {
        activeTopic = topic;
        host.querySelectorAll("[data-mech-system]").forEach(item => {
          item.setAttribute("aria-pressed", String(item.dataset.mechSystem === topic.id));
        });
        renderTopic();
      });
      host.append(button);
    });
  }

  function renderTopic() {
    const panel = document.getElementById("thursdayMechanicalLab");
    if (!panel || !activeTopic) return;
    const topic = activeTopic;
    panel.querySelector("#thursdayMechanicalKind").textContent = topic.kind;
    panel.querySelector("#thursdayMechanicalReality").textContent = topic.fiction ? "FICTIONAL CONCEPT" : "REAL ENGINEERING";
    panel.querySelector("#thursdayMechanicalReality").classList.toggle("is-fiction", Boolean(topic.fiction));
    panel.querySelector("#thursdayMechanicalTitle").textContent = topic.title;
    panel.querySelector("#thursdayMechanicalSummary").textContent = topic.summary;
    panel.querySelector("#thursdayMechanicalFilm").textContent = topic.film;
    panel.querySelector("#thursdayMechanicalReal").textContent = topic.real;
    panel.querySelector("#thursdayMechanicalParts").textContent = topic.systems;
    panel.querySelector("#thursdayMechanicalLimits").textContent = topic.limits;
    panel.querySelector("#thursdayMechanicalFilmLabel").textContent = activeCategory === "suit" ? "IN THE FILMS" : "HOW THE IDEA WORKS";
    panel.querySelectorAll("[data-zone]").forEach(zone => {
      zone.classList.toggle("is-active", zone.dataset.zone === topic.zone || (topic.zone === "engine" && zone.dataset.zone === "core"));
    });
    const addButton = panel.querySelector("#thursdayMechanicalAddModel");
    addButton.hidden = !topic.modelPart;
    addButton.textContent = topic.modelLabel || "ADD VISUAL MODEL";
    panel.querySelector("#thursdayMechanicalStatus").textContent = topic.fiction ? "FICTION VS REALITY · VISUAL STUDY ONLY" : "VISUAL STUDY MODE · NOT A BUILD GUIDE";
  }

  async function addCurrentModel() {
    const button = document.getElementById("thursdayMechanicalAddModel");
    const status = document.getElementById("thursdayMechanicalStatus");
    const api = window.THURSDAY_HANDS;
    if (!activeTopic?.modelPart || typeof api?.addPart !== "function") {
      status.textContent = "3D WORKBENCH IS NOT READY";
      return;
    }
    button.disabled = true;
    status.textContent = "ADDING A VISUAL STUDY MODEL…";
    try {
      await api.addPart(activeTopic.modelPart);
      status.textContent = "VISUAL MODEL ADDED TO THE 3D WORKBENCH";
    } catch (error) {
      status.textContent = "MODEL COULD NOT BE ADDED · " + String(error?.message || "TRY AGAIN");
    } finally {
      button.disabled = false;
    }
  }

  async function addStudySet() {
    const button = document.getElementById("thursdayMechanicalSample");
    const status = document.getElementById("thursdayMechanicalStatus");
    const api = window.THURSDAY_HANDS;
    if (typeof api?.addPart !== "function") {
      status.textContent = "3D WORKBENCH IS NOT READY";
      return;
    }
    button.disabled = true;
    status.textContent = "LOADING VISUAL MECHANICAL STUDY OBJECTS…";
    let added = 0;
    try {
      for (const type of ["jet-engine", "gearbox", "hydraulic-actuator", "gyroscope", "radiator"]) {
        const result = await api.addPart(type);
        if (result) added += 1;
      }
      status.textContent = added + " VISUAL STUDY OBJECTS ADDED · NO WORKING MACHINERY";
    } catch (error) {
      status.textContent = added + " OBJECTS ADDED · " + String(error?.message || "SOME MODELS FAILED");
    } finally {
      button.disabled = false;
    }
  }

  ensurePanel();
  window.THURSDAY_MECHANICAL_LAB = {
    setCategory,
    selectSystem: id => {
      const topic = Object.values(groups).flatMap(group => group.topics).find(item => item.id === id);
      if (!topic) return false;
      const category = Object.keys(groups).find(key => groups[key].topics.includes(topic));
      setCategory(category);
      activeTopic = topic;
      renderCategory();
      renderTopic();
      return true;
    }
  };
})();