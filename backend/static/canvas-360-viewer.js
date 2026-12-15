/* THURSDAY Canvas 360° Viewer — local panoramic images and rotatable GLB models. */
(() => {
  "use strict";
  if (window.__THURSDAY_CANVAS_360__) return;
  const pane = document.querySelector('[data-hand-pane="canvas"]');
  const toolbar = pane?.querySelector(".thursday-canvas-toolbar");
  if (!pane || !toolbar) return;
  window.__THURSDAY_CANVAS_360__ = true;

  const $ = id => document.getElementById(id);
  const button = document.createElement("button");
  button.type = "button";
  button.id = "thursdayCanvas360Open";
  button.className = "thursday-canvas-360-launch";
  button.textContent = "OPEN 360° VIEWER";
  button.title = "View a 360-degree panorama or rotate a 3D model";
  toolbar.append(button);

  const modal = document.createElement("section");
  modal.className = "thursday-canvas-360-modal";
  modal.id = "thursdayCanvas360Modal";
  modal.hidden = true;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "thursdayCanvas360Title");
  modal.innerHTML =
    '<header class="thursday-canvas-360-head"><div><span class="thursday-canvas-kicker">THURSDAY / IMMERSIVE VIEW</span><h2 id="thursdayCanvas360Title">360° Viewer</h2><p>Drag to look around a 360° photo or orbit a 3D model in every direction.</p></div><button type="button" id="thursdayCanvas360Close" aria-label="Close 360 degree viewer">×</button></header>' +
    '<div class="thursday-canvas-360-toolbar">' +
      '<label class="thursday-canvas-360-upload">LOAD 360° PHOTO<input id="thursdayCanvas360Photo" type="file" accept="image/jpeg,image/png,image/webp"></label>' +
      '<label class="thursday-canvas-360-upload">LOAD 3D MODEL (.GLB)<input id="thursdayCanvas360Model" type="file" accept=".glb,model/gltf-binary"></label>' +
      '<button type="button" id="thursdayCanvas360Auto" aria-pressed="false">AUTO ROTATE: OFF</button><button type="button" id="thursdayCanvas360AddHologram" disabled>ADD MODEL TO HOLOGRAM</button>' +
      '<button type="button" id="thursdayCanvas360Reset">RESET VIEW</button>' +
      '<button type="button" id="thursdayCanvas360Fullscreen">FULL SCREEN</button>' +
      '<button type="button" id="thursdayCanvas360Creator">OPEN HOLOGRAM CREATOR</button>' +
    '</div>' +
    '<div class="thursday-canvas-360-stage" id="thursdayCanvas360Stage">' +
      '<canvas id="thursdayCanvas360Canvas" aria-label="Interactive 360 degree photo and 3D model viewer"></canvas>' +
      '<div class="thursday-canvas-360-empty" id="thursdayCanvas360Empty"><span>360° IMMERSIVE VIEW</span><strong>VIEWER READY</strong><p>Load a 2:1 equirectangular 360° photo or a GLB 3D model from your device.</p><small>Mouse / trackpad drag · Touch drag · Scroll or pinch to zoom on 3D models</small></div>' +
    '</div>' +
    '<footer class="thursday-canvas-360-foot"><span id="thursdayCanvas360Status" role="status" aria-live="polite">READY · CHOOSE A 360° PHOTO OR 3D MODEL</span><span>LOCAL FILES STAY IN THIS BROWSER SESSION</span></footer>';
  pane.append(modal);

  let THREE = null;
  let OrbitControls = null;
  let GLTFLoader = null;
  let enginePromise = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let currentObject = null;
  let currentTexture = null;
  let raf = 0;
  let resizeObserver = null;
  let autoRotate = false;
  let activeMode = "";
  let activeObjectUrl = "";
  let activeFile = null;

  function setStatus(message, error = false) {
    const node = $("thursdayCanvas360Status");
    if (!node) return;
    node.textContent = String(message || "");
    node.dataset.state = error ? "error" : "info";
  }
  function clearObject() {
    if (!currentObject || !scene) return;
    scene.remove(currentObject);
    currentObject.traverse?.(node => {
      if (node.geometry) node.geometry.dispose?.();
      if (node.material) {
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        materials.forEach(material => {
          for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap", "alphaMap"]) {
            if (material[key] && material[key] !== currentTexture) material[key].dispose?.();
          }
          material.dispose?.();
        });
      }
    });
    if (currentTexture) currentTexture.dispose?.();
    currentObject = null;
    currentTexture = null;
  }
  async function loadEngine() {
    if (enginePromise) return enginePromise;
    enginePromise = Promise.all([
      import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"),
      import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js"),
      import("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js")
    ]).then(([three, orbit, gltf]) => {
      THREE = three;
      OrbitControls = orbit.OrbitControls;
      GLTFLoader = gltf.GLTFLoader;
      return true;
    }).catch(error => {
      enginePromise = null;
      throw new Error("The 3D viewer could not load its rendering library. Check your internet connection and try again. " + (error.message || ""));
    });
    return enginePromise;
  }
  async function ensureRenderer() {
    await loadEngine();
    const canvas = $("thursdayCanvas360Canvas");
    const stage = $("thursdayCanvas360Stage");
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x050d18, 1);
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(70, 1, 0.05, 250);
      camera.position.set(0, 0, 5);
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.075;
      controls.enablePan = false;
      controls.rotateSpeed = 0.48;
      controls.autoRotate = false;
      controls.autoRotateSpeed = 1.0;
      const ambient = new THREE.HemisphereLight(0xd5f2ff, 0x182435, 2.1);
      scene.add(ambient);
      const key = new THREE.DirectionalLight(0xffffff, 2.2);
      key.position.set(4, 7, 6);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0x64d9ff, 1.1);
      fill.position.set(-5, 2, -4);
      scene.add(fill);
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(stage);
      window.addEventListener("resize", resize);
    }
    resize();
    if (!raf) animate();
  }
  function resize() {
    if (!renderer || !camera) return;
    const stage = $("thursdayCanvas360Stage");
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  function animate() {
    if (modal.hidden || !renderer) { raf = 0; return; }
    raf = requestAnimationFrame(animate);
    if (controls) controls.update();
    renderer.render(scene, camera);
  }
  function resetCamera() {
    if (!camera || !controls) return;
    if (activeMode === "panorama") {
      camera.position.set(0, 0, 0.05);
      camera.fov = 75;
      controls.enableZoom = false;
      controls.minDistance = 0.05;
      controls.maxDistance = 0.05;
    } else {
      camera.position.set(0, 0.5, 5);
      camera.fov = 45;
      controls.enableZoom = true;
      controls.minDistance = 1.1;
      controls.maxDistance = 18;
    }
    camera.updateProjectionMatrix();
    controls.target.set(0, 0, 0);
    controls.update();
  }
  function setAutoRotate(enabled) {
    autoRotate = Boolean(enabled);
    if (controls) controls.autoRotate = autoRotate;
    const toggle = $("thursdayCanvas360Auto");
    toggle.textContent = "AUTO ROTATE: " + (autoRotate ? "ON" : "OFF");
    toggle.setAttribute("aria-pressed", String(autoRotate));
  }
  function revokeObjectUrl() {
    if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = "";
  }
  async function showPanorama(file) {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Choose a JPG, PNG or WebP panorama.");
    if (file.size > 80000000) throw new Error("The 360° photo is larger than 80 MB.");
    await ensureRenderer();
    clearObject();
    revokeObjectUrl();
    activeFile = file;
    activeObjectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.src = activeObjectUrl;
    await image.decode();
    const ratio = image.width / Math.max(1, image.height);
    const texture = new THREE.TextureLoader().load(activeObjectUrl);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.mapping = THREE.UVMapping;
    currentTexture = texture;
    const geometry = new THREE.SphereGeometry(45, 72, 48);
    const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide });
    const sphere = new THREE.Mesh(geometry, material);
    scene.add(sphere);
    currentObject = sphere;
    activeMode = "panorama";
    $("thursdayCanvas360AddHologram").disabled = true;
    resetCamera();
    $("thursdayCanvas360Empty").hidden = true;
    setAutoRotate(false);
    setStatus((Math.abs(ratio - 2) < 0.08 ? "360° PANORAMA LOADED" : "IMAGE LOADED · FOR FULL 360° USE A 2:1 EQUIRECTANGULAR PANORAMA") + " · " + image.width + " × " + image.height);
  }
  async function showModel(file) {
    if (!file || !/\.glb$/i.test(file.name)) throw new Error("Choose a binary GLB 3D model.");
    if (file.size > 100000000) throw new Error("The 3D model is larger than 100 MB.");
    await ensureRenderer();
    clearObject();
    revokeObjectUrl();
    activeFile = file;
    const arrayBuffer = await file.arrayBuffer();
    const loader = new GLTFLoader();
    const gltf = await new Promise((resolve, reject) => loader.parse(arrayBuffer, "", resolve, reject));
    const model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const maxDimension = Math.max(size.x, size.y, size.z, 0.001);
    model.position.sub(center);
    model.scale.setScalar(3.4 / maxDimension);
    scene.add(model);
    currentObject = model;
    activeMode = "model";
    $("thursdayCanvas360AddHologram").disabled = file.size > 24 * 1024 * 1024;
    $("thursdayCanvas360AddHologram").title = file.size > 24 * 1024 * 1024 ? "Creator import limit is 24 MB" : "Add this GLB directly to the hologram Creator";
    resetCamera();
    $("thursdayCanvas360Empty").hidden = true;
    setAutoRotate(false);
    setStatus("3D MODEL READY · DRAG TO ORBIT 360° · " + file.name);
  }
  function open() {
    modal.hidden = false;
    document.body.classList.add("thursday-canvas-360-open");
    $("thursdayCanvas360Photo").value = "";
    $("thursdayCanvas360Model").value = "";
    if (raf === 0 && renderer) animate();
    setStatus(activeMode ? "VIEWER READY · LOAD ANOTHER FILE OR CONTINUE EXPLORING" : "READY · LOAD A 2:1 360° PHOTO OR A GLB 3D MODEL");
    $("thursdayCanvas360Close").focus();
  }
  function close() {
    modal.hidden = true;
    document.body.classList.remove("thursday-canvas-360-open");
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (document.fullscreenElement === $("thursdayCanvas360Stage")) document.exitFullscreen().catch(() => {});
  }
  button.addEventListener("click", open);
  $("thursdayCanvas360Close").addEventListener("click", close);
  $("thursdayCanvas360Photo").addEventListener("change", async event => {
    try { await showPanorama(event.target.files?.[0]); }
    catch (error) { setStatus(error.message || "Could not load panorama.", true); }
    event.target.value = "";
  });
  $("thursdayCanvas360Model").addEventListener("change", async event => {
    try { await showModel(event.target.files?.[0]); }
    catch (error) { setStatus(error.message || "Could not load 3D model.", true); }
    event.target.value = "";
  });
  $("thursdayCanvas360Auto").addEventListener("click", () => setAutoRotate(!autoRotate));
  $("thursdayCanvas360AddHologram").addEventListener("click", async () => {
    const file = activeFile;
    if (activeMode !== "model" || !file) { setStatus("LOAD A GLB MODEL FIRST."); return; }
    if (file.size > 24 * 1024 * 1024) { setStatus("CREATOR IMPORT LIMIT IS 24 MB · THE MODEL CAN STILL BE VIEWED HERE.", true); return; }
    close();
    window.THURSDAY_HANDS?.showTab?.("creator");
    try {
      if (!window.THURSDAY_HANDS?.importLocalGlb) throw new Error("Creator import is not available in this version.");
      await window.THURSDAY_HANDS.importLocalGlb(file);
      setStatus("MODEL ADDED TO THE CREATOR HOLOGRAM · SAVE YOUR PROJECT THERE.");
    } catch (error) {
      const message = error.message || "Could not add this model to Creator.";
      window.THURSDAY_HANDS?.setHologramStatus?.("MODEL IMPORT FAILED", message);
      setStatus(message, true);
    }
  });
  $("thursdayCanvas360Reset").addEventListener("click", resetCamera);
  $("thursdayCanvas360Fullscreen").addEventListener("click", async () => {
    const stage = $("thursdayCanvas360Stage");
    try {
      if (document.fullscreenElement === stage) await document.exitFullscreen();
      else await stage.requestFullscreen();
      resize();
    } catch (_) { setStatus("FULL SCREEN IS NOT AVAILABLE IN THIS BROWSER.", true); }
  });
  $("thursdayCanvas360Creator").addEventListener("click", () => {
    close();
    window.THURSDAY_HANDS?.showTab?.("creator");
    setStatus("CREATOR OPENED · IMPORT YOUR GLB AGAIN IN THE COMPONENT DRAWER TO ADD IT TO THE HOLOGRAM.");
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modal.hidden) close();
  });
  window.addEventListener("pagehide", () => {
    close();
    clearObject();
    revokeObjectUrl();
    resizeObserver?.disconnect();
    window.removeEventListener("resize", resize);
    renderer?.dispose();
  }, { once: true });
  window.THURSDAY_360_VIEWER = { open, close, loadPanorama: showPanorama, loadModel: showModel };
})();