/**
 * Neo-Kyoto Cyberpunk Room 07 — Modular 3D Orchestrator (Three.js r188)
 * Orchestrates window.CyberRoomParts:
 *   - post   (scripts/cyber-room-post.js)          : HalfFloat HDR MSAA + Lens Raindrops + Window Rays
 *   - kyoto  (scripts/cyber-room-kyoto.js)         : Rainy Neo-Kyoto Vista + 06 Sky Balcony (360°)
 *   - desk   (scripts/cyber-room-models-desk.js)   : High-Poly Workstation Kit + Neo-Kyoto Desk Ornaments
 *   - rack   (scripts/cyber-room-models-rack.js)   : Louvered Retro Console + CRT + 6 Gold-Pin Cartridges
 *   - guitar (scripts/cyber-room-models-guitar.js) : Cutaway Acoustic-Electric Guitar + Glowing Tube Amp
 * Single WebGLRenderer + single rAF loop + shared material/texture cache (DrawCalls < 260).
 * Zero-build classic IIFE (100% file:// compatible).
 */
(function () {
  'use strict';

  const T = window.THREE;
  const craft = window.CyberRoomCraft;
  const parts = window.CyberRoomParts || {};
  const canvas = document.getElementById('cr-canvas');
  if (!T || !craft || !canvas) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let userPaused = false;
  function isBlocked() {
    return reducedMotion.matches || userPaused || document.documentElement.classList.contains('motion-paused');
  }

  const isCompact = window.innerWidth < 768 || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
  const loaderEl = document.getElementById('cr-loader');
  const loaderBar = document.getElementById('cr-loader-bar');
  if (loaderBar) loaderBar.style.transform = 'scaleX(0.28)';

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: !isCompact, powerPreference: 'high-performance' });
  } catch {
    if (loaderEl) loaderEl.textContent = 'WEBGL UNAVAILABLE';
    return;
  }
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  scene.background = new T.Color(0x04070e);
  scene.fog = new T.FogExp2(0x050912, 0.024);

  const camera = new T.PerspectiveCamera(48, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.08, 120);
  const envRT = craft.createRoomEnv(T, renderer);
  scene.environment = envRT.texture;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);

  if (loaderBar) loaderBar.style.transform = 'scaleX(0.45)';

  // ── Unified Material & Texture Caches (zero duplicate allocations across 3D part modules) ──
  const texCache = new Map();
  const matCache = new Map();
  const textures = {
    get(key, factory) {
      if (texCache.has(key)) return texCache.get(key);
      const created = factory(T, craft, maxAniso);
      if (created && typeof created.anisotropy === 'number' && !created.anisotropy) {
        created.anisotropy = Math.min(4, maxAniso);
      }
      texCache.set(key, created);
      return created;
    },
  };
  const materials = {
    get(key, factory) {
      if (matCache.has(key)) return matCache.get(key);
      const created = factory(T, textures, craft);
      matCache.set(key, created);
      return created;
    },
  };

  // Pre-seed canonical PBR materials shared by room + all 4 DeepSeek modeling modules
  const wallTex = textures.get('concrete-wall', () => craft.makeConcreteWallTexture(T));
  const wallBump = textures.get('concrete-bump', () => craft.makeConcreteBumpTexture(T));
  const metalTex = textures.get('brushed-metal', () => craft.makeBrushedMetalTexture(T, '#1e2a3a', 0.06));
  const metalRough = textures.get('brushed-metal-rough', () => craft.makeBrushedMetalRoughness(T));
  const fabricTex = textures.get('fabric', () => craft.makeFabricTexture(T));
  const woodTex = textures.get('spruce-wood', () => craft.makeSpruceWoodTexture(T));

  const wallMat = materials.get('wall', () => new T.MeshStandardMaterial({
    map: wallTex, bumpMap: wallBump, bumpScale: 0.014, roughness: 0.86, metalness: 0.08,
  }));
  const floorMat = materials.get('floor', () => new T.MeshStandardMaterial({
    map: metalTex, roughnessMap: metalRough, color: 0x131d2b, roughness: 0.36, metalness: 0.38,
  }));
  const ceilMat = materials.get('ceiling', () => new T.MeshStandardMaterial({
    color: 0x0c121d, roughness: 0.90, metalness: 0.06,
  }));
  const deskMetalMat = materials.get('desk-metal', () => new T.MeshStandardMaterial({
    map: metalTex, roughnessMap: metalRough, color: 0x2a3c52, roughness: 0.32, metalness: 0.68,
  }));
  const darkSteelMat = materials.get('dark-steel', () => new T.MeshStandardMaterial({
    color: 0x1d293a, roughness: 0.38, metalness: 0.62,
  }));
  const fabricMat = materials.get('fabric', () => new T.MeshStandardMaterial({
    map: fabricTex, color: 0x263345, roughness: 0.88, metalness: 0.04,
  }));
  const ceramicMat = materials.get('ceramic', () => new T.MeshPhysicalMaterial({
    color: 0xe2ecee, roughness: 0.14, metalness: 0.02, clearcoat: 0.9, clearcoatRoughness: 0.1,
  }));
  const spruceMat = materials.get('spruce', () => new T.MeshStandardMaterial({
    map: woodTex, roughness: 0.42, metalness: 0.04,
  }));
  const goldPinMat = materials.get('gold-pin', () => new T.MeshStandardMaterial({
    color: 0xf6c94d, emissive: 0x3f2806, emissiveIntensity: 0.45, metalness: 0.90, roughness: 0.22,
  }));
  const cyanEmissive = materials.get('cyan-emissive', () => new T.MeshBasicMaterial({ color: 0x3cf2e6 }));
  const amberEmissive = materials.get('amber-emissive', () => new T.MeshBasicMaterial({ color: 0xffaa2c }));
  const crimsonEmissive = materials.get('crimson-emissive', () => new T.MeshBasicMaterial({ color: 0xff3b6b }));

  // ── Unified Registry & Helpers Passed to Every Module via ctx ──
  const solidPickables = [];
  const interactiveGroups = new Map();
  const animateCallbacks = [];
  const moduleHooks = [];

  // Shared single-source-of-truth world XZ -> SVG minimap (viewBox 0 0 160 176)
  // World bounds: x in [-3.2, 3.2], z in [-5.2, 2.1] (North Balcony z < -2.1, Room 07 z in [-2.1, 2.1])
  const MAP_BOUNDS = { xMin: -3.2, xMax: 3.2, zMin: -5.2, zMax: 2.1, padX: 12, padY: 10, w: 136, h: 156 };
  function worldToMap(wx, wz) {
    const u = Math.max(0, Math.min(1, (wx - MAP_BOUNDS.xMin) / (MAP_BOUNDS.xMax - MAP_BOUNDS.xMin)));
    const v = Math.max(0, Math.min(1, (wz - MAP_BOUNDS.zMin) / (MAP_BOUNDS.zMax - MAP_BOUNDS.zMin)));
    return [MAP_BOUNDS.padX + u * MAP_BOUNDS.w, MAP_BOUNDS.padY + v * MAP_BOUNDS.h];
  }

  function addSolid(parent, geo, mat, x, y, z, opts) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    const o = opts || {};
    if (o.rx) m.rotation.x = o.rx;
    if (o.ry) m.rotation.y = o.ry;
    if (o.rz) m.rotation.z = o.rz;
    if (o.sx != null || o.sy != null || o.sz != null) {
      m.scale.set(o.sx == null ? 1 : o.sx, o.sy == null ? 1 : o.sy, o.sz == null ? 1 : o.sz);
    }
    m.castShadow = o.cast !== undefined ? !!o.cast : true;
    m.receiveShadow = o.receive !== undefined ? !!o.receive : true;
    if (o.interact) m.userData.interactKey = o.interact;
    parent.add(m);
    const shouldPick = o.pick !== undefined ? !!o.pick : (o.solid !== false);
    if (shouldPick) solidPickables.push(m);
    return m;
  }

  function addInstanced(parent, geo, mat, matrices, opts) {
    const list = Array.isArray(matrices) ? matrices : [];
    if (!list.length) return null;
    const o = opts || {};
    const inst = new T.InstancedMesh(geo, mat, list.length);
    for (let i = 0; i < list.length; i++) inst.setMatrixAt(i, list[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = !!o.cast;
    inst.receiveShadow = o.receive !== false;
    if (o.interact) inst.userData.interactKey = o.interact;
    parent.add(inst);
    if (o.pick) solidPickables.push(inst);
    return inst;
  }

  function addInteractive(spec) {
    if (!spec || !spec.key) return;
    interactiveGroups.set(spec.key, spec);
  }

  // Dynamic Camera Stations (01..05 indoor + 06 North Sky Balcony registered by kyoto module)
  const STATIONS = [
    { id: 'threshold', label: '01', pos: new T.Vector3(1.52, 1.56, 2.00), target: new T.Vector3(0.22, 1.04, -1.05), mapXY: worldToMap(1.38, 1.72), rainBias: 0.0, rayStrength: 0.28 },
    { id: 'desk',      label: '02', pos: new T.Vector3(0.02, 1.32, 0.56), target: new T.Vector3(-0.04, 0.96, -1.32), mapXY: worldToMap(-0.05, -0.78), rainBias: 0.0, rayStrength: 0.20 },
    { id: 'console',   label: '03', pos: new T.Vector3(-0.28, 1.28, 0.24), target: new T.Vector3(-2.06, 1.28, -0.25), mapXY: worldToMap(-1.72, -0.22), rainBias: 0.0, rayStrength: 0.12 },
    { id: 'guitar',    label: '04', pos: new T.Vector3(0.14, 1.06, 1.74), target: new T.Vector3(1.56, 0.62, 0.50), mapXY: worldToMap(1.48, 0.62), rainBias: 0.0, rayStrength: 0.12 },
    { id: 'window',    label: '05', pos: new T.Vector3(-0.24, 1.56, 0.14), target: new T.Vector3(0.0, 1.58, -2.55), mapXY: worldToMap(0.0, -1.86), rainBias: 0.18, dropMaskY: 0.44, rayStrength: 0.34 },
  ];

  function addStation(spec) {
    if (!spec || !spec.pos || !spec.target) return STATIONS.length - 1;
    const entry = {
      id: spec.id || ('station-' + STATIONS.length),
      label: spec.label || String(STATIONS.length + 1).padStart(2, '0'),
      pos: spec.pos.clone ? spec.pos.clone() : new T.Vector3(spec.pos[0], spec.pos[1], spec.pos[2]),
      target: spec.target.clone ? spec.target.clone() : new T.Vector3(spec.target[0], spec.target[1], spec.target[2]),
      mapXY: spec.mapXY || worldToMap(spec.pos.x != null ? spec.pos.x : spec.pos[0], spec.pos.z != null ? spec.pos.z : spec.pos[2]),
      yawLimit: spec.yawLimit || 1.05,
      pitchLimit: spec.pitchLimit || 0.45,
      rainBias: spec.rainBias != null ? spec.rainBias : 0.45,
      rayStrength: spec.rayStrength != null ? spec.rayStrength : 0.0,
      balcony: !!spec.balcony,
    };
    const idx = STATIONS.findIndex((s) => s.id === entry.id);
    if (idx >= 0) {
      STATIONS[idx] = entry;
      return idx;
    }
    STATIONS.push(entry);
    return STATIONS.length - 1;
  }

  // ── Shared Live Screens & Runtime State ──
  const essays = (window.SITE_CONFIG && window.SITE_CONFIG.notes && window.SITE_CONFIG.notes.items) || [];
  let activeEssayIdx = 0;
  const termScreen = craft.createTerminalScreen(T);
  termScreen.draw(essays[0], 0, Math.max(1, essays.length));
  const scopeScreen = craft.createScopeScreen(T);
  const clockScreen = craft.createDeskClockTexture(T);

  const sharedState = {
    rainActive: true,
    hdrEnabled: true,
    sitMode: false,
    curStation: 0,
    activeEssayIdx: 0,
    trainNearWindow: 0,
    trainX: -9,
    essays,
    termScreen,
    scopeScreen,
    clockScreen,
  };

  // ── 1. Architectural Shell (4.6m W x 2.9m H x 4.2m D) + Contact Grounding Skirt ──
  const roomGrp = new T.Group();
  scene.add(roomGrp);
  addSolid(roomGrp, new T.BoxGeometry(4.6, 0.08, 4.2), floorMat, 0, -0.04, 0, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(4.6, 0.08, 4.2), ceilMat, 0, 2.94, 0, { cast: false, receive: false });
  addSolid(roomGrp, new T.BoxGeometry(0.12, 2.9, 4.2), wallMat, -2.36, 1.45, 0, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(0.12, 2.9, 4.2), wallMat, 2.36, 1.45, 0, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(4.6, 2.9, 0.12), wallMat, 0, 1.45, 2.16, { cast: false });
  // North Rear Wall framed around wide Recessed Rain Louver Window + Balcony Glass Aperture
  addSolid(roomGrp, new T.BoxGeometry(1.05, 2.9, 0.16), wallMat, -1.775, 1.45, -2.1, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(1.05, 2.9, 0.16), wallMat, 1.775, 1.45, -2.1, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(2.5, 0.94, 0.16), wallMat, 0, 0.47, -2.1, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(2.5, 0.48, 0.16), wallMat, 0, 2.66, -2.1, { cast: false });
  // Floor baseboards & ceiling structural ribs (instanced to save DrawCalls)
  const ribMats = [];
  const dummy = new T.Object3D();
  for (let i = -1; i <= 1; i++) {
    dummy.position.set(0, 2.85, i * 1.2);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ribMats.push(dummy.matrix.clone());
  }
  addInstanced(roomGrp, new T.BoxGeometry(4.5, 0.10, 0.12), darkSteelMat, ribMats, { cast: false, receive: true });
  // Subtle dark steel baseboards grounding wall-floor seam
  addSolid(roomGrp, new T.BoxGeometry(0.03, 0.08, 4.18), darkSteelMat, -2.285, 0.04, 0, { cast: false, pick: false });
  addSolid(roomGrp, new T.BoxGeometry(0.03, 0.08, 4.18), darkSteelMat, 2.285, 0.04, 0, { cast: false, pick: false });
  // Warm amber service light tube grazing rear wall
  addSolid(roomGrp, new T.BoxGeometry(2.1, 0.04, 0.05), amberEmissive, 0, 2.52, -1.96, { cast: false, receive: false, pick: false });

  // Recessed Rain Louver Window Frame + Instanced Louver Slats
  const windowGrp = new T.Group();
  scene.add(windowGrp);
  addSolid(windowGrp, new T.BoxGeometry(2.54, 0.06, 0.26), darkSteelMat, 0, 0.94, -2.06, { interact: 'window' });
  addSolid(windowGrp, new T.BoxGeometry(2.54, 0.05, 0.24), darkSteelMat, 0, 2.42, -2.06, { cast: false, pick: false });
  const slatMats = [];
  for (let s = 0; s < 7; s++) {
    dummy.position.set(0, 1.12 + s * 0.19, -2.06);
    dummy.rotation.set(0.32, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slatMats.push(dummy.matrix.clone());
  }
  addInstanced(windowGrp, new T.BoxGeometry(2.44, 0.015, 0.095), darkSteelMat, slatMats, { cast: true, receive: true });
  // Translucent window click pane (solid occlusion boundary for clicking window)
  const glassPane = new T.Mesh(
    new T.PlaneGeometry(2.44, 1.44),
    new T.MeshPhysicalMaterial({ color: 0x3cf2e6, transparent: true, opacity: 0.07, roughness: 0.10, metalness: 0.08 })
  );
  glassPane.position.set(0, 1.68, -2.14);
  glassPane.userData.interactKey = 'window';
  windowGrp.add(glassPane);
  solidPickables.push(glassPane);

  // ── 2. Practical Room Lighting (Shared key/fill — sub-modules MUST NOT spam per-prop PointLights) ──
  const windowLight = new T.DirectionalLight(0x52eef0, 2.25);
  windowLight.position.set(-0.6, 2.4, -4.4);
  windowLight.target.position.set(0, 0.6, 0.2);
  windowLight.castShadow = true;
  windowLight.shadow.mapSize.set(isCompact ? 1024 : 2048, isCompact ? 1024 : 2048);
  windowLight.shadow.bias = -0.0005;
  scene.add(windowLight);
  scene.add(windowLight.target);

  const serviceTubeLight = new T.PointLight(0xffaa38, 2.35, 6.4, 1.65);
  serviceTubeLight.position.set(0, 2.42, -1.68);
  scene.add(serviceTubeLight);

  const deskLampLight = new T.PointLight(0xffb44c, 1.75, 3.8, 1.75);
  deskLampLight.position.set(0.66, 1.14, -1.36);
  scene.add(deskLampLight);

  const consoleAccentLight = new T.PointLight(0x88f4f6, 2.45, 4.4, 1.5);
  consoleAccentLight.position.set(-1.35, 1.58, -0.20);
  scene.add(consoleAccentLight);

  const consoleWarmWash = new T.PointLight(0xffaa3c, 1.35, 3.4, 1.6);
  consoleWarmWash.position.set(-1.55, 1.12, -0.22);
  scene.add(consoleWarmWash);

  const guitarAccentLight = new T.PointLight(0xffb44c, 1.75, 4.0, 1.5);
  guitarAccentLight.position.set(1.22, 1.05, 0.85);
  scene.add(guitarAccentLight);

  const trainLight = new T.PointLight(0x3cf2e6, 2.2, 11.0, 1.45);
  trainLight.position.set(-6, 1.7, -3.2);
  scene.add(trainLight);

  scene.add(new T.HemisphereLight(0x4c82a8, 0x101824, 0.86));

  const lights = { windowLight, serviceTubeLight, deskLampLight, consoleAccentLight, consoleWarmWash, guitarAccentLight, trainLight };

  // ── 3. Build Shared Context & Invoke Registered Modular Parts ──
  const ctx = {
    T,
    craft,
    scene,
    renderer,
    camera,
    lights,
    isCompact,
    isBlocked,
    state: sharedState,
    materials,
    textures,
    addSolid,
    addInstanced,
    addInteractive,
    addStation,
    worldToMap,
    animateCallbacks,
    solidPickables,
    actions: {
      focusStation: (i) => focusStation(i),
      cycleEssay: () => cycleEssay(),
      toggleSit: () => toggleSit(),
      toggleRain: () => setRain(!sharedState.rainActive),
      strumGuitar: () => {
        [0, 2, 4, 5].forEach((step, i) => setTimeout(() => window.GardenAudio?.play?.('note', { step }), i * 75));
      },
    },
  };

  if (loaderBar) loaderBar.style.transform = 'scaleX(0.60)';

  const post = typeof parts.post === 'function' ? parts.post(ctx) : null;

  ['kyoto', 'desk', 'rack', 'guitar'].forEach((name) => {
    if (typeof parts[name] === 'function') {
      try {
        const res = parts[name](ctx);
        if (res) moduleHooks.push(res);
      } catch (err) {
        console.error(`[CyberRoom] Failed to init part "${name}":`, err);
      }
    }
  });

  // Ensure default window interaction exists even if kyoto part omits it
  if (!interactiveGroups.has('window')) {
    addInteractive({
      key: 'window',
      code: 'ENV // 05',
      title: '百叶夜雨窗 · 新京都雨夜天际线',
      desc: '窗外是黑瓦町屋、鸭川倒影与八坂五重塔剪影；可步出 06 露台 360° 俯瞰整片雨夜新京都。',
      anchor: new T.Vector3(0, 1.72, -2.02),
      station: 4,
      actions: [
        { label: '步出 06 露台', id: 'goto-balcony' },
        { label: '开关夜雨', id: 'toggle-rain' },
        { label: '京都茶阁 3D ↗', href: './pavilion.html' },
      ],
      onAction(id) {
        if (id === 'goto-balcony') focusStation(STATIONS.length - 1);
        else if (id === 'toggle-rain') setRain(!sharedState.rainActive);
      },
    });
  }

  if (loaderBar) loaderBar.style.transform = 'scaleX(0.84)';

  // ── 4. Camera Navigation, Seated Desk Mode & 360° Balcony Orbit ──
  let curStation = 0;
  let sitMode = false;
  let selectedKey = null;
  let yawOffset = 0, pitchOffset = 0;
  const curPos = STATIONS[0].pos.clone();
  const curTarget = STATIONS[0].target.clone();
  const goalPos = STATIONS[0].pos.clone();
  const goalTarget = STATIONS[0].target.clone();
  const lookVec = new T.Vector3();

  function focusStation(idx) {
    const i = Math.max(0, Math.min(STATIONS.length - 1, Number(idx) || 0));
    curStation = i;
    sharedState.curStation = i;
    sitMode = (i === 1 && sitMode);
    sharedState.sitMode = sitMode;
    yawOffset = 0;
    pitchOffset = 0;
    goalPos.copy(STATIONS[i].pos);
    goalTarget.copy(STATIONS[i].target);
    // Widen fog slightly on balcony so Five-Story Pagoda & distant skyline read crisply
    scene.fog.density = STATIONS[i].balcony ? 0.017 : 0.024;
    window.CyberRoomHUD?.syncStation?.(i, sitMode);
    requestFrame();
  }

  function toggleSit() {
    sitMode = !sitMode;
    sharedState.sitMode = sitMode;
    if (sitMode) {
      curStation = 1;
      sharedState.curStation = 1;
      yawOffset = 0; pitchOffset = 0;
      goalPos.set(-0.04, 1.15, -0.46);
      goalTarget.set(-0.06, 1.09, -1.54);
      scene.fog.density = 0.024;
    } else {
      focusStation(curStation);
    }
    window.CyberRoomHUD?.syncStation?.(curStation, sitMode);
    requestFrame();
  }

  function cycleEssay() {
    if (!essays.length) return;
    activeEssayIdx = (activeEssayIdx + 1) % essays.length;
    sharedState.activeEssayIdx = activeEssayIdx;
    termScreen.draw(essays[activeEssayIdx], activeEssayIdx, essays.length);
    window.GardenAudio?.play?.('note', { step: activeEssayIdx % 6 });
    requestFrame();
  }

  function setRain(on) {
    sharedState.rainActive = !!on;
    window.CyberRoomHUD?.syncRain?.(sharedState.rainActive);
    window.GardenAudio?.setRain?.(sharedState.rainActive);
    requestFrame();
  }

  function setHdr(on) {
    sharedState.hdrEnabled = !!on;
    if (post && typeof post.setHdrEnabled === 'function') post.setHdrEnabled(sharedState.hdrEnabled);
    window.CyberRoomHUD?.syncHdr?.(sharedState.hdrEnabled);
    requestFrame();
  }

  function selectObject(key) {
    selectedKey = key && interactiveGroups.has(key) ? key : null;
    const item = selectedKey ? interactiveGroups.get(selectedKey) : null;
    window.CyberRoomHUD?.setInspector?.(item);
    if (item && typeof item.station === 'number') {
      focusStation(item.station);
    }
    requestFrame();
  }

  // ── 5. Pointer Orbit + Unified Solid-Occluded Raycast Picking ──
  const raycaster = new T.Raycaster();
  const ndc = new T.Vector2();
  let dragging = false, moved = false;
  let lastX = 0, lastY = 0;

  function toNdc(e) {
    const r = canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
  }

  function pickInteractive(e) {
    toNdc(e);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(solidPickables, false);
    if (!hits.length) return null;
    const key = hits[0].object.userData.interactKey || null;
    return key && interactiveGroups.has(key) ? interactiveGroups.get(key) : null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true; moved = false;
    lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      lastX = e.clientX; lastY = e.clientY;
      const st = STATIONS[curStation] || STATIONS[0];
      const yLim = st.yawLimit || 1.05;
      const pLim = st.pitchLimit || 0.45;
      yawOffset = yLim >= Math.PI * 1.99
        ? yawOffset - dx * 0.0052
        : Math.max(-yLim, Math.min(yLim, yawOffset - dx * 0.0045));
      pitchOffset = Math.max(-pLim, Math.min(pLim, pitchOffset - dy * 0.0035));
      requestFrame();
      return;
    }
    const hit = pickInteractive(e);
    canvas.style.cursor = hit ? 'pointer' : 'grab';
    window.CyberRoomHUD?.setHoverHint?.(hit ? `[点击交互] ${hit.title}` : null);
  });

  window.addEventListener('pointerup', (e) => {
    const isClick = dragging && !moved;
    dragging = false;
    if (!isClick || e.target !== canvas) return;
    const hit = pickInteractive(e);
    if (hit) {
      window.GardenAudio?.play?.('click', { step: 2 });
      selectObject(hit.key);
    } else if (selectedKey) {
      selectObject(null);
    }
  });

  // ── 6. Single-Loop Renderer + Post Pipeline ──
  let rafId = 0;
  let clock = 0;
  let lastTs = 0;
  let scopeAccum = 0;
  let clockAccum = 0;
  let fpsAvg = 60;
  let firstFrame = false;
  const rayAnchor = new T.Vector3(0, 1.78, -2.25);

  function resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, isCompact ? 1.25 : 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (post && typeof post.setSize === 'function') post.setSize(w, h, dpr);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (let i = 0; i < moduleHooks.length; i++) {
      if (typeof moduleHooks[i].resize === 'function') moduleHooks[i].resize(w, h, dpr);
    }
    requestFrame();
  }

  function requestFrame() {
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  const tmpProj = new T.Vector3();
  function tick(now) {
    rafId = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - (lastTs || now)) * 0.001));
    lastTs = now;
    if (dt > 0.002) fpsAvg = fpsAvg * 0.92 + (1 / dt) * 0.08;

    const blocked = isBlocked();
    const simDt = blocked ? 0 : dt;
    clock += simDt;

    // Smooth camera interpolation + gentle look offset
    const kCam = blocked ? 1 : 1 - Math.exp(-5.5 * dt);
    curPos.lerp(goalPos, kCam);
    curTarget.lerp(goalTarget, kCam);
    camera.position.copy(curPos);

    lookVec.copy(curTarget).sub(curPos);
    const dist = lookVec.length();
    const baseYaw = Math.atan2(lookVec.x, lookVec.z);
    const basePitch = Math.asin(Math.max(-0.95, Math.min(0.95, lookVec.y / Math.max(0.01, dist))));
    const ny = baseYaw + yawOffset;
    const np = Math.max(-0.9, Math.min(0.9, basePitch + pitchOffset));
    camera.lookAt(
      curPos.x + Math.sin(ny) * Math.cos(np) * dist,
      curPos.y + Math.sin(np) * dist,
      curPos.z + Math.cos(ny) * Math.cos(np) * dist
    );

    // Passing elevated train clock (drives kyoto viaduct train + synced interior specular sweep)
    const trainPhase = (clock % 14) / 14;
    const trainX = -16 + trainPhase * 32;
    sharedState.trainX = trainX;
    trainLight.position.x = Math.max(-4.0, Math.min(4.0, trainX * 0.35));
    const nearWindow = Math.exp(-Math.pow((trainX + 1.2) / 4.2, 2));
    sharedState.trainNearWindow = nearWindow;
    trainLight.intensity = 0.35 + nearWindow * 2.9;
    windowLight.intensity = 2.0 + nearWindow * 0.8;

    // Subtle single unstable circuit dip on rear amber service tube (MengTo rendering.md)
    const dip = Math.sin(clock * 1.9) * Math.sin(clock * 7.3) > 0.965 ? 0.86 : 1.0;
    serviceTubeLight.intensity = 2.35 * dip;

    // Run all registered modular part animations
    for (let i = 0; i < animateCallbacks.length; i++) {
      animateCallbacks[i](clock, simDt, sharedState);
    }

    // Throttle oscilloscope & desk clock canvas uploads
    scopeAccum += simDt;
    if (scopeAccum > 0.085) {
      scopeAccum = 0;
      scopeScreen.update(clock, sharedState.rainActive);
    }
    clockAccum += dt;
    if (clockAccum > 0.5) {
      clockAccum = 0;
      clockScreen.update();
    }

    const activeStationCfg = STATIONS[curStation] || STATIONS[0];
    if (post && typeof post.render === 'function') {
      post.render(scene, camera, simDt, {
        rainActive: sharedState.rainActive,
        rainBias: activeStationCfg.rainBias,
        dropMaskY: activeStationCfg.dropMaskY || 0.0,
        rayStrength: activeStationCfg.rayStrength,
        rayAnchor,
        balcony: activeStationCfg.balcony,
      });
    } else {
      renderer.render(scene, camera);
    }

    // Sync HUD minimap & world-anchored inspector
    const [mx, my] = worldToMap(camera.position.x, camera.position.z);
    camera.getWorldDirection(lookVec);
    const headingDeg = (Math.atan2(lookVec.x, -lookVec.z) * 180) / Math.PI;
    let inspScreen = null;
    if (selectedKey && interactiveGroups.has(selectedKey)) {
      const item = interactiveGroups.get(selectedKey);
      tmpProj.copy(item.anchor).project(camera);
      if (tmpProj.z < 1) {
        inspScreen = {
          x: (tmpProj.x * 0.5 + 0.5) * window.innerWidth,
          y: (0.5 - tmpProj.y * 0.5) * window.innerHeight,
        };
      }
    }
    window.CyberRoomHUD?.updateFrame?.({
      mapX: mx,
      mapY: my,
      headingDeg,
      trainStatus: activeStationCfg.balcony
        ? 'BALCONY 06 · 360° NEO-KYOTO'
        : (nearWindow > 0.25 ? 'RAIL · PASSING WINDOW' : 'RAIL · NEXT 14S'),
      inspScreen,
    });

    if (!firstFrame) {
      firstFrame = true;
      if (loaderBar) loaderBar.style.transform = 'scaleX(1)';
      if (loaderEl) loaderEl.classList.add('is-done');
    }

    if (!blocked && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  }

  // Wire HUD callbacks dynamically from registered STATIONS
  window.CyberRoomHUD?.init?.({
    stationCount: STATIONS.length,
    onStation: focusStation,
    onSit: toggleSit,
    onCycleEssay: cycleEssay,
    onToggleRain: () => setRain(!sharedState.rainActive),
    onToggleHdr: () => setHdr(!sharedState.hdrEnabled),
    onToggleMotion: () => {
      userPaused = !userPaused;
      document.documentElement.classList.toggle('motion-paused', userPaused);
      window.CyberRoomHUD?.syncMotion?.(userPaused);
      if (!userPaused) requestFrame();
    },
    onCloseInspector: () => selectObject(null),
    onInspectorAction: (actionId) => {
      const curItem = selectedKey ? interactiveGroups.get(selectedKey) : null;
      if (curItem && typeof curItem.onAction === 'function') {
        curItem.onAction(actionId);
        return;
      }
      if (actionId === 'cycle-essay') cycleEssay();
      else if (actionId === 'toggle-sit') toggleSit();
      else if (actionId === 'toggle-rain') setRain(!sharedState.rainActive);
      else if (actionId === 'focus-console') focusStation(2);
      else if (actionId === 'goto-balcony') focusStation(STATIONS.length - 1);
      else if (actionId === 'strum-guitar') ctx.actions.strumGuitar();
    },
    landmarks: STATIONS.map((s, idx) => ({ label: s.label, xy: s.mapXY, station: idx })),
  });

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !isBlocked()) requestFrame();
  });

  window.__cyberRoomDebug = {
    focusStation,
    selectObject,
    setRain,
    setHdr,
    cycleEssay,
    toggleSit,
    perf: () => {
      const pState = post ? post.getState() : { hdrEnabled: false, supported: false };
      return {
        fps: Math.round(fpsAvg),
        drawCalls: pState.drawCalls || renderer.info.render.calls,
        triangles: pState.triangles || renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        loopActive: !!rafId,
        mobile: isCompact,
        post: pState,
        stationsCount: STATIONS.length,
      };
    },
    state: () => ({
      station: curStation,
      stationId: STATIONS[curStation] ? STATIONS[curStation].id : null,
      sitMode,
      rainActive: sharedState.rainActive,
      hdrEnabled: sharedState.hdrEnabled,
      activeEssayIdx,
      selectedObject: selectedKey,
      audio: window.GardenAudio?.state?.() || null,
    }),
  };

  resize();
  requestFrame();
})();
