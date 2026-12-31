/**
 * Neo-Kyoto Cyberpunk Room 07 — Standalone Interactive 3D Studio (Three.js r188)
 * Implements MengTo/Skills:
 *   - build-a-cyberpunk-room (metre-scale room, threshold->desk route, practical cyan window
 *     rake + warm amber service tube + passing rail clock driving synced highlights, solid-occluded picking)
 *   - model-retro-consoles + inspect-game-cartridges (mm-scale console & beveled cartridges on left rack)
 * Zero-build classic IIFE (100% file:// compatible).
 */
(function () {
  'use strict';

  const T = window.THREE;
  const craft = window.CyberRoomCraft;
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
  if (loaderBar) loaderBar.style.transform = 'scaleX(0.35)';

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: !isCompact, powerPreference: 'high-performance' });
  } catch {
    if (loaderEl) loaderEl.textContent = 'WEBGL UNAVAILABLE';
    return;
  }
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  scene.background = new T.Color(0x04070e);
  scene.fog = new T.FogExp2(0x050912, 0.055);

  const camera = new T.PerspectiveCamera(48, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.08, 45);
  const envRT = craft.createRoomEnv(T, renderer);
  scene.environment = envRT.texture;

  if (loaderBar) loaderBar.style.transform = 'scaleX(0.62)';

  // ── Shared Procedural Materials (Distinct roughness triad: metal / ceramic / woven textile) ──
  const metalTex = craft.makeBrushedMetalTexture(T, '#1e2a3a', 0.06);
  const wallTex = craft.makeConcreteWallTexture(T);
  const fabricTex = craft.makeFabricTexture(T);
  const woodTex = craft.makeSpruceWoodTexture(T);
  const kbTex = craft.makeKeyboardTexture(T);

  const wallMat = new T.MeshStandardMaterial({ map: wallTex, roughness: 0.84, metalness: 0.08 });
  const floorMat = new T.MeshStandardMaterial({ map: metalTex, color: 0x141e2c, roughness: 0.34, metalness: 0.35 });
  const ceilMat = new T.MeshStandardMaterial({ color: 0x0c121d, roughness: 0.9, metalness: 0.06 });
  const deskMetalMat = new T.MeshStandardMaterial({ map: metalTex, color: 0x2a3b50, roughness: 0.32, metalness: 0.65 });
  const darkSteelMat = new T.MeshStandardMaterial({ color: 0x1d2838, roughness: 0.40, metalness: 0.58 });
  const fabricMat = new T.MeshStandardMaterial({ map: fabricTex, color: 0x263244, roughness: 0.86, metalness: 0.04 });
  const kbTopMat = new T.MeshStandardMaterial({ map: kbTex, emissiveMap: kbTex, emissive: 0x62f4f0, emissiveIntensity: 0.42, roughness: 0.45, metalness: 0.25 });
  const ceramicMat = new T.MeshPhysicalMaterial({ color: 0xdce6e8, roughness: 0.14, metalness: 0.04, clearcoat: 0.85, clearcoatRoughness: 0.12 });
  const spruceMat = new T.MeshStandardMaterial({ map: woodTex, roughness: 0.44, metalness: 0.04 });
  const goldPinMat = new T.MeshStandardMaterial({ color: 0xf5c84c, emissive: 0x3b2606, emissiveIntensity: 0.4, metalness: 0.88, roughness: 0.24 });
  const cyanEmissive = new T.MeshBasicMaterial({ color: 0x3cf2e6 });
  const amberEmissive = new T.MeshBasicMaterial({ color: 0xffaa2c });
  const crimsonEmissive = new T.MeshBasicMaterial({ color: 0xff3b6b });

  const solidPickables = [];
  const interactiveGroups = new Map();

  function addSolid(parent, geo, mat, x, y, z, opts) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (opts) {
      if (opts.rx) m.rotation.x = opts.rx;
      if (opts.ry) m.rotation.y = opts.ry;
      if (opts.rz) m.rotation.z = opts.rz;
      m.castShadow = opts.cast !== false;
      m.receiveShadow = opts.receive !== false;
      if (opts.interact) m.userData.interactKey = opts.interact;
    } else {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    parent.add(m);
    if (!opts || opts.solid !== false) solidPickables.push(m);
    return m;
  }

  // ── 1. Architectural Shell (4.6m W x 2.9m H x 4.2m D) ──
  const roomGrp = new T.Group();
  scene.add(roomGrp);
  // Floor & Ceiling
  addSolid(roomGrp, new T.BoxGeometry(4.6, 0.08, 4.2), floorMat, 0, -0.04, 0, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(4.6, 0.08, 4.2), ceilMat, 0, 2.94, 0, { cast: false, receive: false });
  // Left & Right Concrete Walls + Front Wall behind camera
  addSolid(roomGrp, new T.BoxGeometry(0.12, 2.9, 4.2), wallMat, -2.36, 1.45, 0, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(0.12, 2.9, 4.2), wallMat, 2.36, 1.45, 0, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(4.6, 2.9, 0.12), wallMat, 0, 1.45, 2.16, { cast: false });
  // Rear Wall framed around Recessed Louver Window (x in [-1.15, 1.15], y in [0.98, 2.38])
  addSolid(roomGrp, new T.BoxGeometry(1.15, 2.9, 0.16), wallMat, -1.725, 1.45, -2.1, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(1.15, 2.9, 0.16), wallMat, 1.725, 1.45, -2.1, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(2.3, 0.98, 0.16), wallMat, 0, 0.49, -2.1, { cast: false });
  addSolid(roomGrp, new T.BoxGeometry(2.3, 0.52, 0.16), wallMat, 0, 2.64, -2.1, { cast: false });

  // Ceiling structural ribs & warm amber service light tube grazing rear wall
  for (let i = -1; i <= 1; i++) {
    addSolid(roomGrp, new T.BoxGeometry(4.5, 0.1, 0.12), darkSteelMat, 0, 2.85, i * 1.2, { cast: false });
  }
  addSolid(roomGrp, new T.BoxGeometry(1.9, 0.04, 0.05), amberEmissive, 0, 2.52, -1.96, { cast: false, receive: false });

  // ── 2. Recessed Rain Louver Window + Exterior Neo-Kyoto Skyline & Commuter Rail ──
  const windowGrp = new T.Group();
  windowGrp.userData.interactKey = 'window';
  scene.add(windowGrp);
  interactiveGroups.set('window', {
    key: 'window',
    code: 'ENV // 05',
    title: '百叶夜雨窗 · 新京都高架线',
    desc: '窗外高架轨道列车每 14 秒掠过一次，车厢光带与冷电青雨幕实时驱动室内桌面的掠射高光。',
    anchor: new T.Vector3(0, 1.65, -2.02),
    station: 4,
    actions: [{ label: '开关夜雨', id: 'toggle-rain' }, { label: '步入京都茶阁 ↗', href: './pavilion.html' }],
  });
  // Window sill & frame + 7 angled louver slats
  addSolid(windowGrp, new T.BoxGeometry(2.34, 0.06, 0.24), darkSteelMat, 0, 0.98, -2.06, { interact: 'window' });
  for (let s = 0; s < 7; s++) {
    addSolid(windowGrp, new T.BoxGeometry(2.26, 0.015, 0.1), darkSteelMat, 0, 1.14 + s * 0.19, -2.06, {
      rx: 0.34, interact: 'window',
    });
  }
  // Translucent window click pane (lets exterior show clearly)
  const glassPane = new T.Mesh(
    new T.PlaneGeometry(2.26, 1.38),
    new T.MeshPhysicalMaterial({ color: 0x3cf2e6, transparent: true, opacity: 0.08, roughness: 0.12, metalness: 0.1 })
  );
  glassPane.position.set(0, 1.68, -2.14);
  glassPane.userData.interactKey = 'window';
  windowGrp.add(glassPane);
  solidPickables.push(glassPane);

  // Exterior megastructures
  const towerMat = new T.MeshStandardMaterial({ color: 0x060b14, roughness: 0.78, metalness: 0.25 });
  [
    [-4.2, 2.2, -9.5, 2.2, 7.6, 2.2],
    [-1.4, 2.8, -12.0, 2.4, 9.2, 2.4],
    [1.8, 2.4, -10.5, 2.1, 8.2, 2.1],
    [4.4, 1.8, -9.0, 2.2, 6.8, 2.2],
  ].forEach(([x, y, z, w, h, d], idx) => {
    const b = new T.Mesh(new T.BoxGeometry(w, h, d), towerMat);
    b.position.set(x, y, z);
    scene.add(b);
    // Vertical neon accent rib + sparse lit window rows on distant skyscraper
    const rib = new T.Mesh(
      new T.BoxGeometry(0.06, h * 0.65, 0.06),
      idx % 2 === 0 ? cyanEmissive : amberEmissive
    );
    rib.position.set(x + (idx % 2 ? -w * 0.48 : w * 0.48), y + 0.3, z + d * 0.51);
    scene.add(rib);
    for (let r = 0; r < 5; r++) {
      const winRow = new T.Mesh(
        new T.BoxGeometry(w * 0.56, 0.06, 0.04),
        (r + idx) % 3 === 0 ? amberEmissive : cyanEmissive
      );
      winRow.position.set(x, y - 0.6 + r * 0.58, z + d * 0.51);
      scene.add(winRow);
    }
  });

  // Exterior Elevated Commuter Rail & Animated Train
  const railBeam = new T.Mesh(new T.BoxGeometry(22, 0.28, 0.65), darkSteelMat);
  railBeam.position.set(0, 1.12, -4.6);
  scene.add(railBeam);
  const trainGrp = new T.Group();
  trainGrp.position.set(-9, 1.48, -4.55);
  for (let c = 0; c < 4; c++) {
    const car = new T.Mesh(new T.BoxGeometry(2.15, 0.44, 0.48), darkSteelMat);
    car.position.x = c * 2.28;
    trainGrp.add(car);
    const strip = new T.Mesh(new T.BoxGeometry(1.9, 0.12, 0.50), c % 2 === 0 ? cyanEmissive : amberEmissive);
    strip.position.set(c * 2.28, 0.04, 0);
    trainGrp.add(strip);
  }
  scene.add(trainGrp);

  // Exterior Rain Streaks
  const rainCount = isCompact ? 110 : 220;
  const rainPos = new Float32Array(rainCount * 6);
  let rSeed = 7711;
  const rRand = () => { rSeed = (Math.imul(1664525, rSeed) + 1013904223) >>> 0; return rSeed / 4294967296; };
  for (let i = 0; i < rainCount; i++) {
    const rx = (rRand() - 0.5) * 4.4;
    const ry = rRand() * 2.8 + 0.5;
    const rz = -2.35 - rRand() * 2.2;
    const o = i * 6;
    rainPos[o] = rx; rainPos[o + 1] = ry; rainPos[o + 2] = rz;
    rainPos[o + 3] = rx - 0.03; rainPos[o + 4] = ry - 0.24; rainPos[o + 5] = rz;
  }
  const rainGeo = new T.BufferGeometry();
  rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3));
  const rainLines = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0x3cf2e6, transparent: true, opacity: 0.42 }));
  scene.add(rainLines);

  // ── 3. Multi-Screen Code Workbench & Swivel Chair (desk @ z = -1.35, y = 0.74) ──
  const deskGrp = new T.Group();
  scene.add(deskGrp);
  // Worktop + folded metal lip + legs
  addSolid(deskGrp, new T.BoxGeometry(2.14, 0.048, 0.78), deskMetalMat, -0.05, 0.74, -1.35, { interact: 'terminal' });
  addSolid(deskGrp, new T.BoxGeometry(0.05, 0.72, 0.70), darkSteelMat, -1.04, 0.36, -1.35);
  addSolid(deskGrp, new T.BoxGeometry(0.05, 0.72, 0.70), darkSteelMat, 0.94, 0.36, -1.35);
  // Cable loom routing to rear wall
  const cableCurve = new T.CatmullRomCurve3([
    new T.Vector3(0.25, 0.72, -1.68),
    new T.Vector3(0.32, 0.48, -1.86),
    new T.Vector3(0.35, 0.14, -1.96),
  ]);
  addSolid(deskGrp, new T.TubeGeometry(cableCurve, 12, 0.016, 6, false), darkSteelMat, 0, 0, 0, { cast: false });

  // Center Ultra-Wide Essay Terminal Monitor (displays live SITE_CONFIG essays!)
  const essays = (window.SITE_CONFIG && window.SITE_CONFIG.notes && window.SITE_CONFIG.notes.items) || [];
  let activeEssayIdx = 0;
  const termScreen = craft.createTerminalScreen(T);
  termScreen.draw(essays[0], 0, Math.max(1, essays.length));
  const termMat = new T.MeshBasicMaterial({ map: termScreen.texture });

  addSolid(deskGrp, new T.BoxGeometry(0.96, 0.48, 0.036), darkSteelMat, -0.06, 1.09, -1.56, { interact: 'terminal' });
  addSolid(deskGrp, new T.PlaneGeometry(0.90, 0.43), termMat, -0.06, 1.09, -1.54, { cast: false, receive: false, interact: 'terminal' });
  addSolid(deskGrp, new T.BoxGeometry(0.08, 0.24, 0.06), darkSteelMat, -0.06, 0.86, -1.58);

  // Left Vertical Oscilloscope Monitor
  const scopeScreen = craft.createScopeScreen(T);
  const scopeMat = new T.MeshBasicMaterial({ map: scopeScreen.texture });
  const leftMon = new T.Group();
  leftMon.position.set(-0.74, 1.08, -1.42);
  leftMon.rotation.y = 0.36;
  addSolid(leftMon, new T.BoxGeometry(0.36, 0.46, 0.032), darkSteelMat, 0, 0, 0, { interact: 'terminal' });
  addSolid(leftMon, new T.PlaneGeometry(0.32, 0.42), scopeMat, 0, 0, 0.018, { cast: false, receive: false, interact: 'terminal' });
  deskGrp.add(leftMon);

  // Backlit mechanical keyboard + ceramic coffee mug + desk task lamp
  addSolid(deskGrp, new T.BoxGeometry(0.42, 0.022, 0.145), darkSteelMat, -0.06, 0.774, -1.16, { interact: 'terminal' });
  addSolid(deskGrp, new T.PlaneGeometry(0.40, 0.132), kbTopMat, -0.06, 0.786, -1.16, { rx: -Math.PI * 0.5, cast: false, receive: false, interact: 'terminal' });
  addSolid(deskGrp, new T.CylinderGeometry(0.042, 0.038, 0.095, 18), ceramicMat, 0.46, 0.81, -1.18, { interact: 'terminal' });
  // Desk task lamp
  addSolid(deskGrp, new T.CylinderGeometry(0.07, 0.08, 0.02, 16), darkSteelMat, 0.76, 0.77, -1.48);
  addSolid(deskGrp, new T.CylinderGeometry(0.01, 0.01, 0.42, 8), darkSteelMat, 0.76, 0.98, -1.48, { rz: 0.18 });
  addSolid(deskGrp, new T.BoxGeometry(0.18, 0.03, 0.08), darkSteelMat, 0.66, 1.17, -1.46);
  addSolid(deskGrp, new T.PlaneGeometry(0.15, 0.05), amberEmissive, 0.66, 1.153, -1.46, { rx: Math.PI * 0.5, cast: false, receive: false });

  // Slightly off-axis swivel chair (woven textile material)
  const chairGrp = new T.Group();
  chairGrp.position.set(0.14, 0, -0.42);
  chairGrp.rotation.y = -0.34;
  addSolid(chairGrp, new T.CylinderGeometry(0.24, 0.24, 0.04, 16), darkSteelMat, 0, 0.04, 0);
  addSolid(chairGrp, new T.CylinderGeometry(0.032, 0.032, 0.42, 10), darkSteelMat, 0, 0.25, 0);
  addSolid(chairGrp, new T.BoxGeometry(0.48, 0.065, 0.46), fabricMat, 0, 0.47, 0, { interact: 'terminal' });
  addSolid(chairGrp, new T.BoxGeometry(0.44, 0.56, 0.065), fabricMat, 0, 0.78, 0.21, { rx: -0.1, interact: 'terminal' });
  scene.add(chairGrp);

  interactiveGroups.set('terminal', {
    key: 'terminal',
    code: 'SYS // 01',
    title: '多屏代码与随笔解码桌',
    desc: '中央宽屏实时解码档案库中的 09 篇个人手稿；可坐下对齐屏幕法线阅览或循环切换下一篇。',
    anchor: new T.Vector3(-0.06, 1.44, -1.52),
    station: 1,
    actions: [{ label: '切换下一篇手稿', id: 'cycle-essay' }, { label: '坐下看屏', id: 'toggle-sit' }],
  });

  // ── 4. Left Wall Retro Console & P3/P5 Cartridge Shelf (mm-scale scaled 0.001 + shelf wash LEDs) ──
  const shelfGrp = new T.Group();
  shelfGrp.position.set(-2.06, 0, -0.25);
  scene.add(shelfGrp);
  addSolid(shelfGrp, new T.BoxGeometry(0.44, 0.04, 1.36), deskMetalMat, 0, 0.88, 0, { interact: 'console' });
  addSolid(shelfGrp, new T.BoxGeometry(0.44, 0.04, 1.36), deskMetalMat, 0, 1.38, 0, { interact: 'console' });
  addSolid(shelfGrp, new T.BoxGeometry(0.44, 0.035, 1.36), deskMetalMat, 0, 1.84, 0, { interact: 'console' });
  addSolid(shelfGrp, new T.BoxGeometry(0.04, 1.86, 0.04), darkSteelMat, 0.18, 0.93, -0.64);
  addSolid(shelfGrp, new T.BoxGeometry(0.04, 1.86, 0.04), darkSteelMat, 0.18, 0.93, 0.64);
  // Under-shelf practical LED strips washing both cartridge deck & console bay
  addSolid(shelfGrp, new T.BoxGeometry(0.02, 0.015, 1.24), cyanEmissive, 0.12, 1.815, 0, { cast: false, receive: false });
  addSolid(shelfGrp, new T.BoxGeometry(0.02, 0.015, 1.24), amberEmissive, 0.12, 1.355, 0, { cast: false, receive: false });

  // Retro console deck on lower shelf (mm scale * 0.001) with crisp cyan edge silhouette
  const deck = new T.Group();
  deck.scale.setScalar(0.001);
  deck.position.set(0.02, 0.90, -0.20);
  deck.rotation.y = Math.PI * 0.5;
  addSolid(deck, new T.BoxGeometry(240, 48, 168), deskMetalMat, 0, 24, 0, { interact: 'console' });
  addSolid(deck, new T.BoxGeometry(130, 16, 36), darkSteelMat, 0, 52, -20, { interact: 'console' });
  const deckEdges = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry(242, 50, 170)),
    new T.LineBasicMaterial({ color: 0x3cf2e6, transparent: true, opacity: 0.38 })
  );
  deckEdges.position.set(0, 24, 0);
  deck.add(deckEdges);
  for (let r = 0; r < 6; r++) {
    addSolid(deck, new T.BoxGeometry(5, 4, 62), darkSteelMat, -82 + r * 11, 50, 22, { cast: false, interact: 'console' });
  }
  addSolid(deck, new T.BoxGeometry(18, 5, 6), cyanEmissive, 80, 34, 86, { cast: false, receive: false });
  addSolid(deck, new T.BoxGeometry(12, 5, 6), crimsonEmissive, 56, 34, 86, { cast: false, receive: false });
  // Compact companion OLED monitor beside console
  addSolid(deck, new T.BoxGeometry(170, 136, 110), darkSteelMat, 250, 68, -10, { interact: 'console' });
  addSolid(deck, new T.PlaneGeometry(142, 102), scopeMat, 250, 72, 47, { cast: false, receive: false, interact: 'console' });
  shelfGrp.add(deck);

  // 6 Detailed Beveled P3/P5/ManCity/Guitar Cartridges with printed CanvasTextures & protruding gold PCB edge pins
  const cartSpecs = [
    ['FIG.01', 'GUITAR', 'AUDIO', '#3cf2e6'],
    ['FIG.02', 'P3 / P5 OST', 'SOUND', '#ff3b6b'],
    ['FIG.03', 'NIGHT MIX', 'DECK', '#ffaa2c'],
    ['FIG.05', 'MAN CITY', 'PITCH', '#3cf2e6'],
    ['FIG.07', 'AI MIRROR', 'CORE', '#ffaa2c'],
    ['FIG.09', 'GARDEN-09', 'ARCH', '#3cf2e6'],
  ];
  const shelfCartMat = new T.MeshStandardMaterial({ color: 0x26384c, roughness: 0.36, metalness: 0.45 });
  const shelfPcbMat = new T.MeshStandardMaterial({ color: 0x103830, roughness: 0.45, metalness: 0.2 });
  cartSpecs.forEach(([code, title, tag, hex], i) => {
    const cg = new T.Group();
    cg.position.set(0.05, 1.49, -0.48 + i * 0.19);
    cg.rotation.y = Math.PI * 0.5 + (i % 2 === 0 ? 0.10 : -0.08);
    addSolid(cg, new T.BoxGeometry(0.122, 0.136, 0.018), shelfCartMat, 0, 0, 0, { interact: 'console' });
    const lTex = craft.makeMiniCartridgeTexture(T, code, title, tag, hex);
    const lMat = new T.MeshStandardMaterial({ map: lTex, emissiveMap: lTex, emissive: 0xffffff, emissiveIntensity: 0.16, roughness: 0.55, metalness: 0.05 });
    addSolid(cg, new T.PlaneGeometry(0.104, 0.104), lMat, 0, 0.012, 0.010, { cast: false, interact: 'console' });
    // Protruding bottom PCB + 8 gold contact teeth clearly visible above shelf
    addSolid(cg, new T.BoxGeometry(0.094, 0.018, 0.008), shelfPcbMat, 0, -0.072, 0.004, { cast: false, interact: 'console' });
    for (let p = 0; p < 8; p++) {
      addSolid(cg, new T.BoxGeometry(0.006, 0.014, 0.010), goldPinMat, -0.035 + p * 0.010, -0.073, 0.005, { cast: false, interact: 'console' });
    }
    shelfGrp.add(cg);
  });

  interactiveGroups.set('console', {
    key: 'console',
    code: 'HW // 03',
    title: '复古主机与 P3 / P5 卡带陈列架',
    desc: '按毫米级尺度复刻的赛博主机、伴生监视器与 6 枚倒角镀金触点卡带，收录 P3/P5 原声、曼城夜赛与 Vibe Coding 模块。',
    anchor: new T.Vector3(-1.92, 2.02, -0.25),
    station: 2,
    actions: [{ label: '近距离检视', id: 'focus-console' }, { label: '返回主站 3D 卡带柜', href: './index.html' }],
  });

  // ── 5. Right Corner Acoustic-Electric Guitar & Tube Amp ──
  const guitarGrp = new T.Group();
  guitarGrp.position.set(1.62, 0, 0.56);
  guitarGrp.rotation.y = -0.78;
  scene.add(guitarGrp);
  // Steel A-frame stand
  addSolid(guitarGrp, new T.BoxGeometry(0.32, 0.025, 0.26), darkSteelMat, 0, 0.02, 0, { interact: 'guitar' });
  // Guitar body (lower bout + upper bout + waist + soundhole + neck + headstock)
  const gBody = new T.Group();
  gBody.position.set(0, 0.42, 0);
  gBody.rotation.x = -0.14;
  addSolid(gBody, new T.CylinderGeometry(0.19, 0.19, 0.10, 24), spruceMat, 0, -0.11, 0, { rx: Math.PI * 0.5, interact: 'guitar' });
  addSolid(gBody, new T.CylinderGeometry(0.145, 0.145, 0.095, 24), spruceMat, 0, 0.11, 0, { rx: Math.PI * 0.5, interact: 'guitar' });
  addSolid(gBody, new T.CylinderGeometry(0.052, 0.052, 0.104, 20), darkSteelMat, 0, 0.04, 0, { rx: Math.PI * 0.5, interact: 'guitar' });
  addSolid(gBody, new T.BoxGeometry(0.052, 0.56, 0.026), darkSteelMat, 0, 0.48, 0.036, { interact: 'guitar' });
  addSolid(gBody, new T.BoxGeometry(0.074, 0.14, 0.022), darkSteelMat, 0, 0.81, 0.032, { interact: 'guitar' });
  guitarGrp.add(gBody);
  // Matte Studio Amp beside guitar
  addSolid(guitarGrp, new T.BoxGeometry(0.38, 0.34, 0.24), fabricMat, 0.44, 0.17, -0.12, { interact: 'guitar' });
  addSolid(guitarGrp, new T.BoxGeometry(0.34, 0.05, 0.02), darkSteelMat, 0.44, 0.29, 0.005, { interact: 'guitar' });
  addSolid(guitarGrp, new T.BoxGeometry(0.04, 0.014, 0.01), amberEmissive, 0.56, 0.29, 0.018, { cast: false, receive: false });

  interactiveGroups.set('guitar', {
    key: 'guitar',
    code: 'SND // 04',
    title: '民谣原声木吉他与电子管音箱',
    desc: '云杉面板原声木琴配暖琥珀电子管监听箱——脑子里的杂念散不去时，弹完一段和弦比任何分析都直接。',
    anchor: new T.Vector3(1.62, 0.92, 0.56),
    station: 3,
    actions: [{ label: '拨响 A3 泛音', id: 'strum-guitar' }],
  });

  // ── 6. Practical Lighting (Cool Cyan Window Rake + Warm Amber Service Tube + Passing Rail) ──
  const windowLight = new T.DirectionalLight(0x52eef0, 2.35);
  windowLight.position.set(-0.6, 2.2, -3.6);
  windowLight.target.position.set(0, 0.6, 0.2);
  windowLight.castShadow = true;
  windowLight.shadow.mapSize.set(isCompact ? 1024 : 2048, isCompact ? 1024 : 2048);
  windowLight.shadow.bias = -0.0006;
  scene.add(windowLight);
  scene.add(windowLight.target);

  const serviceTubeLight = new T.PointLight(0xffaa38, 2.4, 6.2, 1.7);
  serviceTubeLight.position.set(0, 2.42, -1.68);
  scene.add(serviceTubeLight);

  const deskLampLight = new T.PointLight(0xffb44c, 1.65, 3.6, 1.8);
  deskLampLight.position.set(0.62, 1.12, -1.36);
  scene.add(deskLampLight);

  const consoleAccentLight = new T.PointLight(0x88f4f6, 2.5, 4.2, 1.5);
  consoleAccentLight.position.set(-1.35, 1.58, -0.20);
  scene.add(consoleAccentLight);

  const consoleWarmWash = new T.PointLight(0xffaa3c, 1.35, 3.2, 1.6);
  consoleWarmWash.position.set(-1.55, 1.12, -0.22);
  scene.add(consoleWarmWash);

  const guitarAccentLight = new T.PointLight(0xffb44c, 1.65, 3.8, 1.5);
  guitarAccentLight.position.set(1.22, 1.05, 0.85);
  scene.add(guitarAccentLight);

  const trainLight = new T.PointLight(0x3cf2e6, 2.2, 9.0, 1.5);
  trainLight.position.set(-6, 1.7, -3.2);
  scene.add(trainLight);

  scene.add(new T.HemisphereLight(0x4a7ea0, 0x101824, 0.88));

  // ── 7. Camera Waypoints, Seated Desk Mode, Smooth Orbit & 3-Landmark Map Calibration ──
  const STATIONS = [
    { pos: new T.Vector3(1.56, 1.58, 1.98), target: new T.Vector3(0.08, 0.96, -0.95) }, // 01 Threshold (frames rack + desk + guitar!)
    { pos: new T.Vector3(0.05, 1.24, 0.16), target: new T.Vector3(-0.08, 1.08, -1.48) }, // 02 Code Workbench
    { pos: new T.Vector3(-0.32, 1.26, 0.18), target: new T.Vector3(-2.06, 1.24, -0.25) }, // 03 Retro Console & Cartridges
    { pos: new T.Vector3(0.36, 1.16, 1.44), target: new T.Vector3(1.62, 0.68, 0.56) }, // 04 Guitar Corner
    { pos: new T.Vector3(-0.36, 1.48, 0.08), target: new T.Vector3(0.0, 1.48, -2.25) }, // 05 Rain Window
  ];

  // Exact 3-landmark affine calibration (world XZ -> SVG 160x146, validated on 4th corner!)
  function worldToMap(wx, wz) {
    const u = (wx + 2.3) / 4.6;
    const v = (wz + 2.1) / 4.2;
    return [12 + u * 136, 12 + v * 122];
  }

  let curStation = 0;
  let sitMode = false;
  let rainActive = true;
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
    sitMode = (i === 1 && sitMode);
    yawOffset = 0;
    pitchOffset = 0;
    goalPos.copy(STATIONS[i].pos);
    goalTarget.copy(STATIONS[i].target);
    window.CyberRoomHUD?.syncStation?.(i, sitMode);
    requestFrame();
  }

  function toggleSit() {
    sitMode = !sitMode;
    if (sitMode) {
      curStation = 1;
      yawOffset = 0; pitchOffset = 0;
      goalPos.set(-0.04, 1.15, -0.46);
      goalTarget.set(-0.06, 1.09, -1.54);
    } else {
      focusStation(curStation);
    }
    window.CyberRoomHUD?.syncStation?.(curStation, sitMode);
    requestFrame();
  }

  function cycleEssay() {
    if (!essays.length) return;
    activeEssayIdx = (activeEssayIdx + 1) % essays.length;
    termScreen.draw(essays[activeEssayIdx], activeEssayIdx, essays.length);
    window.GardenAudio?.play?.('note', { step: activeEssayIdx % 6 });
    requestFrame();
  }

  function setRain(on) {
    rainActive = !!on;
    rainLines.visible = rainActive;
    window.CyberRoomHUD?.syncRain?.(rainActive);
    window.GardenAudio?.setRain?.(rainActive);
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

  // ── Pointer Orbit + Unified Solid-Occluded Raycast Picking ──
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
    // Closest solid hit terminates search (walls block clicks behind them!)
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
      yawOffset = Math.max(-1.05, Math.min(1.05, yawOffset - dx * 0.0045));
      pitchOffset = Math.max(-0.45, Math.min(0.45, pitchOffset - dy * 0.0035));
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

  // ── Render Loop with On-Demand Pause & Accurate Clock ──
  let rafId = 0;
  let clock = 0;
  let lastTs = 0;
  let scopeAccum = 0;
  let fpsAvg = 60;
  let firstFrame = false;

  function resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompact ? 1.25 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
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
    if (!blocked) clock += dt;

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

    // Passing elevated Neo-Kyoto train on 14s cycle driving synced interior specular sweep
    const trainPhase = (clock % 14) / 14;
    const trainX = -12 + trainPhase * 24;
    trainGrp.position.x = trainX;
    trainLight.position.x = Math.max(-3.5, Math.min(3.5, trainX * 0.45));
    const nearWindow = Math.exp(-Math.pow((trainX + 3.2) / 3.4, 2));
    trainLight.intensity = 0.35 + nearWindow * 2.85;
    windowLight.intensity = 2.05 + nearWindow * 0.75;

    // Animate exterior rain
    if (rainActive && !blocked) {
      const attr = rainGeo.getAttribute('position');
      const arr = attr.array;
      for (let i = 0; i < rainCount; i++) {
        const o = i * 6;
        arr[o + 1] -= dt * 4.8;
        arr[o + 4] -= dt * 4.8;
        if (arr[o + 1] < 0.3) {
          arr[o + 1] += 2.9;
          arr[o + 4] += 2.9;
        }
      }
      attr.needsUpdate = true;
    }

    // Throttle oscilloscope canvas refresh (~12Hz) to stay light on GPU uploads
    scopeAccum += dt;
    if (!blocked && scopeAccum > 0.085) {
      scopeAccum = 0;
      scopeScreen.update(clock, rainActive);
    }

    renderer.render(scene, camera);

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
      trainStatus: nearWindow > 0.25 ? 'RAIL · PASSING WINDOW' : 'RAIL · NEXT 14S',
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

  // Wire HUD callbacks
  window.CyberRoomHUD?.init?.({
    onStation: focusStation,
    onSit: toggleSit,
    onCycleEssay: cycleEssay,
    onToggleRain: () => setRain(!rainActive),
    onToggleMotion: () => {
      userPaused = !userPaused;
      document.documentElement.classList.toggle('motion-paused', userPaused);
      window.CyberRoomHUD?.syncMotion?.(userPaused);
      if (!userPaused) requestFrame();
    },
    onCloseInspector: () => selectObject(null),
    onInspectorAction: (actionId) => {
      if (actionId === 'cycle-essay') cycleEssay();
      else if (actionId === 'toggle-sit') toggleSit();
      else if (actionId === 'toggle-rain') setRain(!rainActive);
      else if (actionId === 'focus-console') focusStation(2);
      else if (actionId === 'strum-guitar') {
        [0, 2, 4, 5].forEach((step, i) => setTimeout(() => window.GardenAudio?.play?.('note', { step }), i * 75));
      }
    },
    landmarks: [
      { label: '01', xy: worldToMap(1.38, 1.72), station: 0 },   // South-east threshold
      { label: '02', xy: worldToMap(-0.05, -0.78), station: 1 }, // Code workbench
      { label: '03', xy: worldToMap(-1.72, -0.22), station: 2 }, // West retro console rack
      { label: '04', xy: worldToMap(1.48, 0.62), station: 3 },   // East guitar corner
      { label: '05', xy: worldToMap(0.0, -1.86), station: 4 },   // North rain louver window
    ],
  });

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !isBlocked()) requestFrame();
  });

  window.__cyberRoomDebug = {
    focusStation,
    selectObject,
    setRain,
    cycleEssay,
    toggleSit,
    perf: () => ({
      fps: Math.round(fpsAvg),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      loopActive: !!rafId,
      mobile: isCompact,
    }),
    state: () => ({
      station: curStation,
      sitMode,
      rainActive,
      activeEssayIdx,
      selectedObject: selectedKey,
      audio: window.GardenAudio?.state?.() || null,
    }),
  };

  resize();
  requestFrame();
})();
