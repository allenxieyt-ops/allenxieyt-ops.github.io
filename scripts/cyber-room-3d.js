/** Room 07 · Future Tokyo. One renderer, six camera stations and a shared rail clock. */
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
    renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    if (loaderEl) loaderEl.textContent = 'WEBGL UNAVAILABLE';
    return;
  }
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = !isCompact;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new T.Scene();
  scene.background = new T.Color(0x030814);
  scene.fog = new T.FogExp2(0x305581, 0.0135);

  const camera = new T.PerspectiveCamera(48, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.04, 210);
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

  // Shared PBR materials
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
    { id: 'threshold', label: '01', pos: new T.Vector3(0, 1.245, 1.72), target: new T.Vector3(0, 1.10, -2.1), mapXY: worldToMap(0, 1.72), rainBias: 0, rayStrength: 0 },
    { id: 'desk', label: '02', pos: new T.Vector3(-0.13, 1.55, -.05), target: new T.Vector3(-1.44, 1.00, -1.05), mapXY: worldToMap(-1.66, -0.49), rainBias: 0, rayStrength: 0 },
    { id: 'console', label: '03', pos: new T.Vector3(0.27, 1.36, 0.04), target: new T.Vector3(2.06, 1.24, 0.34), mapXY: worldToMap(2.06, 0.34), rainBias: 0, rayStrength: 0 },
    { id: 'guitar', label: '04', pos: new T.Vector3(0.23, 0.92, 0.48), target: new T.Vector3(1.53, 0.63, -1.03), mapXY: worldToMap(1.43, -1.12), rainBias: 0, rayStrength: 0 },
    { id: 'window', label: '05', pos: new T.Vector3(-0.12, 1.44, -1.38), target: new T.Vector3(0.18, 1.20, -7), mapXY: worldToMap(0, -1.86), rainBias: 0.18, rayStrength: 0 },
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

  // ── 2. Practical Room Lighting (Shared key/fill — sub-modules MUST NOT spam per-prop PointLights) ──
  const windowLight = new T.DirectionalLight(0x8ebcfc, 1.4);
  windowLight.position.set(-1.5, 3.6, -4.4);
  windowLight.target.position.set(0, 0.6, 0.2);
  windowLight.castShadow = true;
  windowLight.shadow.mapSize.set(isCompact ? 1024 : 2048, isCompact ? 1024 : 2048);
  windowLight.shadow.bias = -0.0005;
  scene.add(windowLight);
  scene.add(windowLight.target);

  const serviceTubeLight = new T.PointLight(0xffaa38, 2.35, 6.4, 1.65);
  serviceTubeLight.position.set(-1.96, 1.82, 0.15);
  scene.add(serviceTubeLight);

  const deskLampLight = new T.PointLight(0xffb465, 4.2, 1.68, 1.88);
  deskLampLight.position.set(-1.05, 1.23, -1.43);
  scene.add(deskLampLight);

  const consoleAccentLight = new T.PointLight(0x8bcaff, 1.3, 4.4, 1.5);
  consoleAccentLight.position.set(1.51, 1.58, 0.29);
  scene.add(consoleAccentLight);

  const consoleWarmWash = new T.PointLight(0xffaa3c, 1.35, 3.4, 1.6);
  consoleWarmWash.position.set(1.55, 1.12, 0.29);
  scene.add(consoleWarmWash);

  const guitarAccentLight = new T.PointLight(0xffa04b, 1.68, 2.4, 1.6);
  guitarAccentLight.position.set(1.96, 1.01, -1.24);
  scene.add(guitarAccentLight);

  const trainLight = new T.PointLight(0x3cf2e6, 2.2, 11.0, 1.45);
  trainLight.position.set(-6, 1.7, -3.2);
  scene.add(trainLight);

  scene.add(new T.HemisphereLight(0xaccaff, 0x735840, .62));

  const lights = { windowLight, serviceTubeLight, deskLampLight, consoleAccentLight, consoleWarmWash, guitarAccentLight, trainLight };

  // ── 3. Build Shared Context & Invoke Registered Modular Parts ──
  const ctx = {
    T,
    requestFrame,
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

  // Layer 0 is the main view, 1 supplies floor reflections and 2 caches the skyline.
  const post = typeof parts.post === 'function' ? parts.post(ctx) : null;

  ['tokyo', 'ring', 'spire', 'transit', 'district', 'desk', 'rack', 'guitar', 'decor'].forEach((name) => {
    if (typeof parts[name] !== 'function') {
      console.error('[CyberRoom] Missing part', name);
    } else {
      try {
        const first = scene.children.length;
        const res = parts[name](ctx);
        if (name === 'spire' || name === 'ring') {
          scene.children.slice(first).forEach(group => group.traverse(obj => obj.layers.enable(1)));
        }
        if (res) moduleHooks.push(res);
      } catch (err) {
        console.error(`[CyberRoom] Failed to init part "${name}":`, err);
      }
    }
  });

  // Approximate first-bounce irradiance from the desk, lamp wall and two sides
  // of the glazing. Evaluate the broad lobes per vertex in world space.
  const bounceMaterials = new Set();
  const bounceTime = {value:0};
  scene.traverse(mesh => {
    const mat = mesh.material;
    if(mesh.layers.isEnabled(1) && mat?.isMeshBasicMaterial && mat.fog) parts.atmosphere(T,mat);
    if (!mat?.isMeshStandardMaterial || bounceMaterials.has(mat)) return;
    bounceMaterials.add(mat);
    const before = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + ':room-bounce';
    mat.onBeforeCompile = function(shader, renderer) {
      before.call(this, shader, renderer);
      shader.uniforms.railBounce = bounceTime;
      const declaration = 'varying vec3 roomFill;\n';
      shader.vertexShader = declaration + `
        uniform float railBounce;
        float patchWeight(vec3 delta, vec3 n, float size) {
          float weight = size / (size + dot(delta, delta));
          return weight * max(0., .32 + .68 * dot(n, delta) * inversesqrt(.04+dot(delta,delta)));
        }
      ` + shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec3 wp = (mvPosition.xyz * mat3(viewMatrix)) + cameraPosition;
        vec3 wn = normalize(transformedNormal * mat3(viewMatrix));
        roomFill = vec3(.58,.227,.076)*patchWeight(vec3(-1.18,.79,-.74)-wp,wn,.65);
        roomFill += vec3(.5,.19,.052)*patchWeight(vec3(2.25,1.13,-1.26)-wp,wn,.57);
        roomFill += vec3(.34,.046,.18)*patchWeight(vec3(-1.28,1.44,-2.18)-wp,wn,1.55);
        roomFill += (vec3(.063,.21,.47)+railBounce*vec3(.062,.096,.15))*patchWeight(vec3(.82,.86,-2.22)-wp,wn,2.35);
      `);
      shader.fragmentShader = declaration + shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight += roomFill * diffuseColor.rgb * (1.-.76*metalnessFactor);
        #include <opaque_fragment>
      `);
    };
  });
  scopeScreen.bind(matCache.get('desk-screen-scope'));
  scopeScreen.bind(matCache.get('rack-crt-scope-screen'));

  if (!interactiveGroups.has('window')) {
    addInteractive({
      key: 'window',
      code: 'ENV // 05',
      title: '全景落地窗 · 东京夜雨',
      desc: '列车越过涩谷的楼群，车灯映在玻璃上。走到露台，环视雨夜中的东京。',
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
    const current = interactiveGroups.get(selectedKey);
    if (current && current.station !== i) {
      selectedKey = null;
      window.CyberRoomHUD?.setInspector?.(null);
    }
    curStation = i;
    sharedState.curStation = i;
    sitMode = false;
    sharedState.sitMode = sitMode;
    yawOffset = 0;
    pitchOffset = 0;
    goalPos.copy(STATIONS[i].pos);
    goalTarget.copy(STATIONS[i].target);
    window.CyberRoomHUD?.syncStation?.(i, sitMode);
    requestFrame();
  }

  function frameTerminal() {
    // Pull back along the panel normal until the full manuscript fits a portrait viewport.
    const distance = Math.max(1.06, .545 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect));
    goalTarget.set(-1.44, 1.09, -1.146);
    goalPos.set(goalTarget.x + .8305 * distance, 1.15, goalTarget.z + .557 * distance);
  }

  function toggleSit() {
    sitMode = !sitMode;
    sharedState.sitMode = sitMode;
    if (sitMode) {
      if (curStation !== 1) selectObject(null);
      curStation = 1;
      sharedState.curStation = 1;
      yawOffset = 0; pitchOffset = 0;
      frameTerminal();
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
  let hoverAt = -Infinity;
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
    if (e.timeStamp - hoverAt < 32) return;
    hoverAt = e.timeStamp;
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

  let clockAccum = 0;
  let fpsAvg = 60;
  let firstFrame = false;
  const rayAnchor = new T.Vector3(0, 1.78, -2.25);

  // Change render resolution only after sustained pressure. Ignore startup, single
  // spikes and background-tab gaps. Keep the HTML controls at native resolution.
  let renderScale = 1, sampled = 0, sampleSeconds = 0, slowWindows = 0, fastWindows = 0;
  function tuneResolution(interval) {
    if (interval <= 0 || interval > .25 || document.hidden) return;
    sampleSeconds += interval;
    sampled++;
    if (sampleSeconds < 1.5) return;
    const average = sampleSeconds / sampled;
    sampled = 0;
    sampleSeconds = 0;
    slowWindows = average > .023 ? slowWindows + 1 : 0;
    fastWindows = average < .0169 ? fastWindows + 1 : 0;
    let next = renderScale;
    if (slowWindows >= 2) next = Math.max(.7,renderScale - .15);
    if (fastWindows >= 7) next = Math.min(1,renderScale + .15);
    if (next !== renderScale && !dragging && ctx.viewStable) {
      renderScale = next;
      slowWindows = fastWindows = 0;
      resize();
    }
  }

  function resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    // Bound the full-screen HDR allocation independently of browser zoom.
    const dpr = Math.min(window.devicePixelRatio || 1, isCompact ? 1.35 : 1.65, Math.sqrt(3400000/(w*h))) * renderScale;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (post && typeof post.setSize === 'function') post.setSize(w, h, dpr);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 68 : 48;
    camera.updateProjectionMatrix();
    // Keep the outer speakers inside the portrait crop without changing the desktop lens.
    const shelfDistance = Math.min(3.4, Math.max(1.79, .766 / (camera.aspect * Math.tan(camera.fov*Math.PI/360))));
    STATIONS[2].pos.set(2.06-shelfDistance,1.36,.04);
    if(curStation===2)goalPos.copy(STATIONS[2].pos);
    if (sitMode) frameTerminal();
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
    const interval = (now - (lastTs || now)) * 0.001;
    const dt = Math.min(.1, Math.max(.001, interval));
    lastTs = now;
    if (interval > .002) fpsAvg = 1 / (.92 / fpsAvg + .08 * interval);

    const blocked = isBlocked();
    if (!blocked) tuneResolution(interval);
    const simDt = blocked ? 0 : dt;
    clock += simDt;

    // Smooth camera interpolation + gentle look offset
    const kCam = blocked ? 1 : 1 - Math.exp(-5.5 * dt);
    curPos.lerp(goalPos, kCam);
    curTarget.lerp(goalTarget, kCam);
    if (curPos.distanceToSquared(goalPos)<1e-8) curPos.copy(goalPos);
    if (curTarget.distanceToSquared(goalTarget)<1e-8) curTarget.copy(goalTarget);
    camera.position.copy(curPos);

    lookVec.copy(curTarget).sub(curPos);
    const dist = lookVec.length();
    const baseYaw = Math.atan2(lookVec.x, lookVec.z);
    const basePitch = Math.asin(Math.max(-0.95, Math.min(0.95, lookVec.y / Math.max(0.01, dist))));
    // A portrait crop frames the spire instead of bisecting the skyline.
    const portrait = Math.max(0, Math.min(1, (1 - camera.aspect) * 2));
    const ny = baseYaw + yawOffset - (curStation === 0 || curStation >= 4 ? portrait * .102 : 0);
    const np = Math.max(-0.9, Math.min(0.9, basePitch + pitchOffset));
    camera.lookAt(
      curPos.x + Math.sin(ny) * Math.cos(np) * dist,
      curPos.y + Math.sin(np) * dist,
      curPos.z + Math.cos(ny) * Math.cos(np) * dist
    );

    camera.updateMatrixWorld();

    // Passing elevated train clock (drives Tokyo viaduct train + synced interior specular sweep)
    const trainPhase = ((clock + 5.8) % 14) / 14;
    const trainX = -9 + trainPhase * 18;
    sharedState.trainX = trainX;
    trainLight.position.x = Math.max(-4.0, Math.min(4.0, trainX * 0.35));
    const nearWindow = Math.exp(-Math.pow((trainX + 1.2) / 2.9, 2));
    sharedState.trainNearWindow = nearWindow;
    bounceTime.value = nearWindow;
    trainLight.intensity = 0.05 + nearWindow * 0.54;
    windowLight.intensity = .84 + nearWindow * .22;

    // Subtle single unstable circuit dip on rear amber service tube (MengTo rendering.md)
    const dip = Math.sin(clock * 1.9) * Math.sin(clock * 7.3) > 0.965 ? 0.86 : 1.0;
    serviceTubeLight.intensity = 1.5 * dip;

    // Run all registered modular part animations
    for (let i = 0; i < animateCallbacks.length; i++) {
      animateCallbacks[i](clock, simDt, sharedState);
    }

    scopeScreen.update(clock, sharedState.rainActive);
    clockAccum += dt;
    if (clockAccum > 0.5) {
      clockAccum = 0;
      clockScreen.update();
    }

    ctx.mirrorCalls = 0;
    ctx.updateReflection?.(clock, blocked);
    ctx.viewStable = curPos.equals(goalPos) && curTarget.equals(goalTarget) && !dragging;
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
        ? 'BALCONY 06 · 360° NEO-TOKYO'
        : (nearWindow > 0.25 ? 'RAIL · PASSING WINDOW' : 'RAIL · NEXT 14S'),
      inspScreen,
    });

    if (!firstFrame) {
      firstFrame = true;
      if (loaderBar) loaderBar.style.transform = 'scaleX(1)';
      if (loaderEl) loaderEl.classList.add('is-done');
    }

    if (!blocked && !document.hidden) {
      requestFrame();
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
      lastTs = 0;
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
    lastTs = 0;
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
        renderScale,
        drawCalls: (pState.drawCalls || renderer.info.render.calls) + (ctx.mirrorCalls || 0),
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
