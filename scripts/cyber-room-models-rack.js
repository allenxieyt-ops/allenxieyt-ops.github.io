/**
 * Neo-Tokyo Cyberpunk Room 07 — Batch R4: Industrial Three-Tier Rack,
 * Louvered Retro Console, CRT Scope Monitor & 6 Gold-Pin Cartridges (NB-03)
 * Three.js r188. Zero-build classic IIFE (100% file:// compatible).
 * Registers window.CyberRoomParts.rack = buildRack.
 *
 * DrawCall budget: 28 mesh / instanced-mesh / line draws in the main pass (<= 35 hard cap).
 * Palette lock: ink / charcoal / brushed steel + electric cyan #3cf2e6
 * + warm amber #ffaa2c + single crimson #ff3b6b status LED — zero purple / pink.
 */
(function () {
  'use strict';

  const T = window.THREE;
  if (!T) return;

  function buildRack(ctx) {
    if (!ctx) return null;
    const T = ctx.T || window.THREE;
    if (!T) return null;

    const state = ctx.state || {};
    const P = (key, factory) => ctx.materials.get(key, factory);
    const TX = (key, factory) => ctx.textures.get(key, factory);

    // ── Shared / local textures ─────────────────────────────────────────────
    const metalTex = TX('brushed-metal', (t, c) => c.makeBrushedMetalTexture(t, '#1e2a3a', 0.06));
    const metalRough = TX('brushed-metal-rough', (t, c) => c.makeBrushedMetalRoughness(t));

    function makeWashTexture(t, rgb) {
      const cv = document.createElement('canvas');
      cv.width = 32;
      cv.height = 128;
      const g = cv.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.95)`);
      grad.addColorStop(0.26, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.46)`);
      grad.addColorStop(0.62, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.13)`);
      grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 128);
      const tex = new t.CanvasTexture(cv);
      tex.colorSpace = t.SRGBColorSpace;
      tex.wrapS = tex.wrapT = t.ClampToEdgeWrapping;
      return tex;
    }

    const washCyanTex = TX('rack-wash-cyan-tex', (t) => makeWashTexture(t, [60, 242, 230]));
    const washAmberTex = TX('rack-wash-amber-tex', (t) => makeWashTexture(t, [255, 170, 44]));

    // ── Materials ───────────────────────────────────────────────────────────
    const shelfMat = P('rack-brushed-shelf', () => new T.MeshStandardMaterial({
      map: ctx.walnut, color: 0xe7c6a5, roughness: 0.42,
    }));
    const steelMat = P('dark-steel', () => new T.MeshStandardMaterial({
      color: 0x1d293a, roughness: 0.38, metalness: 0.62,
    }));
    const consoleMat = P('rack-console-charcoal', () => new T.MeshStandardMaterial({
      color: 0x171c23, roughness: 0.40, metalness: 0.76,
    }));
    const lidMat = P('rack-lid-metal', () => new T.MeshStandardMaterial({
      color: 0x252c36, roughness: 0.34, metalness: 0.80,
    }));
    const ventMat = P('rack-vent-black', () => new T.MeshStandardMaterial({
      color: 0x05070a, roughness: 0.56, metalness: 0.42,
    }));
    const darkDetailMat = P('rack-port-black', () => new T.MeshStandardMaterial({
      color: 0x070a0e, roughness: 0.50, metalness: 0.48,
    }));
    const cyanBarMat = P('rack-cyan-bar', () => new T.MeshBasicMaterial({
      color: 0x3cf2e6, toneMapped: false,
    }));
    const amberBarMat = P('rack-amber-bar', () => new T.MeshBasicMaterial({
      color: 0xffaa2c, toneMapped: false,
    }));
    const powerCyanMat = P('rack-power-cyan', () => new T.MeshBasicMaterial({
      color: 0x3cf2e6, toneMapped: false,
    }));
    const statusCrimsonMat = P('rack-status-crimson', () => new T.MeshBasicMaterial({
      color: 0xff3b6b, toneMapped: false,
    }));
    const edgeLineMat = P('rack-console-edge', () => new T.LineBasicMaterial({
      color: 0x3cf2e6, transparent: true, opacity: 0.46, depthWrite: false,
      blending: T.AdditiveBlending, toneMapped: false,
    }));
    const washCyanMat = P('rack-wash-cyan-mat', () => new T.MeshBasicMaterial({
      map: washCyanTex, transparent: true, opacity: 0.72, depthWrite: false,
      blending: T.AdditiveBlending, toneMapped: false,
    }));
    const washAmberMat = P('rack-wash-amber-mat', () => new T.MeshBasicMaterial({
      map: washAmberTex, transparent: true, opacity: 0.66, depthWrite: false,
      blending: T.AdditiveBlending, toneMapped: false,
    }));
    const crtRockMat = P('rack-crt-rock', () => new T.MeshStandardMaterial({
      color: 0x2a3038, roughness: 0.60, metalness: 0.44,
    }));
    const crtBezelMat = P('rack-crt-bezel', () => new T.MeshStandardMaterial({
      color: 0x10141a, roughness: 0.44, metalness: 0.66,
    }));
    const knobMat = P('rack-knob-metal', () => new T.MeshStandardMaterial({
      color: 0x8b96a3, roughness: 0.30, metalness: 0.86, roughnessMap: metalRough,
    }));
    const scopeTex = state.scopeScreen && state.scopeScreen.texture ? state.scopeScreen.texture : null;
    const crtScreenMat = P('rack-crt-scope-screen', () => new T.MeshBasicMaterial({
      map: scopeTex, color: scopeTex ? 0xffffff : 0x07131a, toneMapped: false,
    }));
    const cartShellMat = P('rack-cart-shell', () => new T.MeshStandardMaterial({
      color: 0x121720, roughness: 0.36, metalness: 0.48,
    }));
    const cartRibMat = P('rack-cart-rib', () => new T.MeshStandardMaterial({
      color: 0x2f3742, roughness: 0.42, metalness: 0.52,
    }));
    const cartPcbMat = P('rack-cart-pcb', () => new T.MeshStandardMaterial({
      color: 0x0e3a2b, roughness: 0.56, metalness: 0.24,
    }));
    const goldPinMat = P('gold-pin', () => new T.MeshStandardMaterial({
      color: 0xf6c94d, emissive: 0x3f2806, emissiveIntensity: 0.45, metalness: 0.90, roughness: 0.22,
    }));
    const cartAccentMat = P('rack-cart-accent', () => new T.MeshBasicMaterial({
      color: 0xffffff, toneMapped: false,
    }));

    // ── Geometry helpers ────────────────────────────────────────────────────
    const unitBox = new T.BoxGeometry(1, 1, 1);
    const _dummy = new T.Object3D();
    const _v1 = new T.Vector3();
    const _v2 = new T.Vector3();
    const _q1 = new T.Quaternion();

    function makeMatrix(px, py, pz, rx, ry, rz, sx, sy, sz) {
      _dummy.position.set(px, py, pz);
      _dummy.rotation.set(rx || 0, ry || 0, rz || 0);
      _dummy.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      _dummy.updateMatrix();
      return _dummy.matrix.clone();
    }

    function rodBetween(a, b, radius) {
      _v1.subVectors(b, a);
      const len = _v1.length();
      _v2.addVectors(a, b).multiplyScalar(0.5);
      _q1.setFromUnitVectors(new T.Vector3(0, 1, 0), _v1.normalize());
      const m = new T.Matrix4();
      m.compose(_v2, _q1, new T.Vector3(radius, len, radius));
      return m;
    }

    function roundedBoxGeo(w, h, d, radius, bevel) {
      const b = Math.max(0, Math.min(bevel || 0, w * 0.24, h * 0.24, d * 0.24));
      const sw = Math.max(0.0008, w - b * 2);
      const sh = Math.max(0.0008, h - b * 2);
      const sd = Math.max(0.0008, d - b * 2);
      const rr = Math.max(0.0004, Math.min((radius || 0) - b, sw * 0.5 - 0.0002, sh * 0.5 - 0.0002));
      const x0 = -sw / 2;
      const y0 = -sh / 2;
      const shape = new T.Shape();
      shape.moveTo(x0 + rr, y0);
      shape.lineTo(x0 + sw - rr, y0);
      shape.absarc(x0 + sw - rr, y0 + rr, rr, -Math.PI / 2, 0, false);
      shape.lineTo(x0 + sw, y0 + sh - rr);
      shape.absarc(x0 + sw - rr, y0 + sh - rr, rr, 0, Math.PI / 2, false);
      shape.lineTo(x0 + rr, y0 + sh);
      shape.absarc(x0 + rr, y0 + sh - rr, rr, Math.PI / 2, Math.PI, false);
      shape.lineTo(x0, y0 + rr);
      shape.absarc(x0 + rr, y0 + rr, rr, Math.PI, Math.PI * 1.5, false);
      const geo = new T.ExtrudeGeometry(shape, {
        depth: sd,
        bevelEnabled: b > 0,
        bevelThickness: b,
        bevelSize: b,
        bevelSegments: 2,
        curveSegments: 5,
        steps: 1,
      });
      geo.translate(0, 0, -sd / 2);
      return geo;
    }

    function mergeGeos(parts) {
      const pos = [];
      const norm = [];
      const uv = [];
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const src = p.geo;
        const g = src.index ? src.toNonIndexed() : src.clone();
        if (p.matrix) g.applyMatrix4(p.matrix);
        const pa = g.attributes.position;
        const na = g.attributes.normal;
        const ua = g.attributes.uv;
        for (let j = 0; j < pa.count; j++) {
          pos.push(pa.getX(j), pa.getY(j), pa.getZ(j));
          if (na) norm.push(na.getX(j), na.getY(j), na.getZ(j));
          else norm.push(0, 1, 0);
          if (ua) uv.push(ua.getX(j), ua.getY(j));
          else uv.push(0, 0);
        }
        g.dispose();
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      return geo;
    }

    function addDetail(parent, geo, mat, cast) {
      const m = new T.Mesh(geo, mat);
      m.castShadow = !!cast;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }

    // ════════════════════════════════════════════════════════════════════════
    // 0. RACK ROOT (left wall, local +X = open room, local Z = along wall)
    // ════════════════════════════════════════════════════════════════════════
    const rackGrp = new T.Group();
    rackGrp.name = 'rack-console';
    rackGrp.position.set(2.06, 0, 0.34);
    rackGrp.rotation.y = Math.PI;
    ctx.scene.add(rackGrp);

    // ════════════════════════════════════════════════════════════════════════
    // 1. INDUSTRIAL THREE-TIER METAL RACK
    // ════════════════════════════════════════════════════════════════════════
    const SHELF_LEVELS = [0.88, 1.38, 1.86];

    // 1.1 Three brushed-metal shelf slabs + front satin lips (merged, 1 DrawCall)
    const shelfParts = [];
    for (let si = 0; si < SHELF_LEVELS.length; si++) {
      const sy = SHELF_LEVELS[si];
      shelfParts.push({
        geo: roundedBoxGeo(0.46, 0.038, 1.40, 0.012, 0.004),
        matrix: makeMatrix(0, sy, 0, 0, 0, 0, 1, 1, 1),
      });
      shelfParts.push({
        geo: roundedBoxGeo(0.018, 0.026, 1.34, 0.005, 0.002),
        matrix: makeMatrix(0.226, sy - 0.004, 0, 0, 0, 0, 1, 1, 1),
      });
    }
    addDetail(rackGrp, mergeGeos(shelfParts), shelfMat, false);

    // 1.2 Four deep-steel uprights, feet, back rails & twin X cross-braces (Instanced, 1 DrawCall)
    const frameMats = [];
    const postX = 0.207;
    const postZ = 0.668;
    for (let ix = -1; ix <= 1; ix += 2) {
      for (let iz = -1; iz <= 1; iz += 2) {
        frameMats.push(makeMatrix(ix * postX, 0.992, iz * postZ, 0, 0, 0, 0.034, 1.984, 0.034));
        frameMats.push(makeMatrix(ix * postX, 0.012, iz * postZ, 0, 0, 0, 0.068, 0.024, 0.068));
      }
    }
    // Horizontal back tie rails
    frameMats.push(makeMatrix(-0.224, 0.92, 0, 0, 0, 0, 0.018, 0.024, 1.29));
    frameMats.push(makeMatrix(-0.224, 1.40, 0, 0, 0, 0, 0.018, 0.024, 1.29));
    frameMats.push(makeMatrix(-0.224, 1.84, 0, 0, 0, 0, 0.018, 0.024, 1.29));
    // Thin X-shaped back cross braces
    frameMats.push(rodBetween(new T.Vector3(-0.232, 0.935, -0.63), new T.Vector3(-0.232, 1.825, 0.63), 0.008));
    frameMats.push(rodBetween(new T.Vector3(-0.232, 0.935, 0.63), new T.Vector3(-0.232, 1.825, -0.63), 0.008));
    ctx.addInstanced(rackGrp, unitBox, steelMat, frameMats, { pick: false, cast: false });

    // 1.3 Dual wall-wash LED strips: upper cyan, lower amber (2 DrawCalls)
    const cyanStrip = addDetail(rackGrp, new T.BoxGeometry(0.014, 0.010, 1.30), cyanBarMat, false);
    cyanStrip.position.set(-0.194, 1.834, 0);
    const amberStrip = addDetail(rackGrp, new T.BoxGeometry(0.014, 0.010, 1.30), amberBarMat, false);
    amberStrip.position.set(-0.194, 1.353, 0);

    // Soft additive wall-wash gradients on the back wall (2 DrawCalls)
    const washPlaneGeo = new T.PlaneGeometry(1.36, 0.23);
    const washCyan = addDetail(rackGrp, washPlaneGeo, washCyanMat, false);
    washCyan.position.set(-0.231, 1.758, 0);
    washCyan.rotation.y = Math.PI / 2;
    const washAmber = addDetail(rackGrp, washPlaneGeo, washAmberMat, false);
    washAmber.position.set(-0.231, 1.252, 0);
    washAmber.rotation.y = Math.PI / 2;

    // ════════════════════════════════════════════════════════════════════════
    // 2. LOUVERED RETRO CONSOLE (mm-scale model, 246 × 52 × 174 mm)
    // ════════════════════════════════════════════════════════════════════════
    const consoleRoot = new T.Group();
    consoleRoot.name = 'rack-louvered-console';
    consoleRoot.position.set(0.075, 0.900, 0.19);
    consoleRoot.rotation.y = Math.PI / 2; // model +Z faces the room (+X)
    consoleRoot.scale.setScalar(0.00145);
    rackGrp.add(consoleRoot);

    // 2.1 Beveled charcoal-anodised aluminium body (pick proxy, 1 DrawCall)
    const consoleBodyGeo = roundedBoxGeo(246, 52, 174, 8, 3);
    ctx.addSolid(consoleRoot, consoleBodyGeo, consoleMat, 0, 26, 0, {
      pick: true, interact: 'console', cast: true, receive: true,
    });

    // 2.2 Faint cyan EdgesGeometry contour so the dark bevels stay readable (1 DrawCall)
    const consoleEdges = new T.LineSegments(new T.EdgesGeometry(consoleBodyGeo, 24), edgeLineMat);
    consoleEdges.position.set(0, 26, 0);
    consoleRoot.add(consoleEdges);

    // 2.3 Top-centre flip-lid slot cover: beveled plate + front lip + twin grip rails (merged, 1 DrawCall)
    const lidParts = [
      { geo: roundedBoxGeo(88, 7, 58, 4, 1.5), matrix: makeMatrix(0, 55.4, -4, 0, 0, 0, 1, 1, 1) },
      { geo: roundedBoxGeo(82, 5, 8, 2.5, 1), matrix: makeMatrix(0, 60.0, 18, 0, 0, 0, 1, 1, 1) },
      { geo: roundedBoxGeo(10, 5, 30, 2, 1), matrix: makeMatrix(-30, 59.8, -5, 0, 0, 0, 1, 1, 1) },
      { geo: roundedBoxGeo(10, 5, 30, 2, 1), matrix: makeMatrix(30, 59.8, -5, 0, 0, 0, 1, 1, 1) },
    ];
    addDetail(consoleRoot, mergeGeos(lidParts), lidMat, false);

    // 2.4 26 diagonal louver vent slats (13 left + 13 right) in ONE InstancedMesh (1 DrawCall)
    const louverMats = [];
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 13; i++) {
        const lx = side * 75;
        const lz = -54 + i * 8.5;
        louverMats.push(makeMatrix(lx, 52.8, lz, 0, side * 0.58, 0, 52, 2.4, 3.2));
      }
    }
    ctx.addInstanced(consoleRoot, unitBox, ventMat, louverMats, { pick: false, cast: false });

    // 2.5 Recessed hand groove + two front controller ports (merged, 1 DrawCall)
    const darkDetailParts = [
      { geo: roundedBoxGeo(44, 2.5, 24, 0.8, 0.3), matrix: makeMatrix(0, 59.1, -5, 0, 0, 0, 1, 1, 1) },
    ];
    const portX = [-22, 20];
    for (let pi = 0; pi < portX.length; pi++) {
      darkDetailParts.push({
        geo: roundedBoxGeo(30, 15, 4, 3, 1),
        matrix: makeMatrix(portX[pi], 14, 88.2, 0, 0, 0, 1, 1, 1),
      });
      darkDetailParts.push({
        geo: roundedBoxGeo(20, 7, 4.6, 1.2, 0.5),
        matrix: makeMatrix(portX[pi], 14, 88.9, 0, 0, 0, 1, 1, 1),
      });
    }
    addDetail(consoleRoot, mergeGeos(darkDetailParts), darkDetailMat, false);

    // Split shell at the port line, countersunk fittings and a knurled dial.
    const hardware=[makeMatrix(0,24,87.1,0,0,0,231,1.3,1)];
    for(const side of [-1,1]){
      hardware.push(makeMatrix(122.9*side,24,0,0,0,0,1,1.3,162));
      for(let i=0;i<11;i++) hardware.push(makeMatrix(side*116,43,-57+i*11,0,0,0,14,3,4));
    }
    ctx.addInstanced(consoleRoot,unitBox,darkDetailMat,hardware,{cast:false});
    const knobs=[makeMatrix(65,34,89,Math.PI/2,0,0,8.2,7,8.2)];
    for(const x of [-107,107])for(const h of [9,41])knobs.push(makeMatrix(x,h,87.5,Math.PI/2,0,0,2,1,2));
    ctx.addInstanced(consoleRoot,new T.CylinderGeometry(1,1,1,20),goldPinMat,knobs,{cast:false});
    // 2.6 Long cyan power strip + single crimson status lamp (2 DrawCalls)
    const powerBar = addDetail(consoleRoot, new T.BoxGeometry(100, 5.5, 3.2), powerCyanMat, false);
    powerBar.position.set(-50, 35, 87.8);
    const statusLamp = addDetail(consoleRoot, new T.BoxGeometry(10, 10, 4), statusCrimsonMat, false);
    statusLamp.position.set(94, 39, 88.0);

    // ════════════════════════════════════════════════════════════════════════
    // 3. THICK-BEZEL CRT OSCILLOSCOPE MONITOR (176 × 142 × 122 mm)
    // ════════════════════════════════════════════════════════════════════════
    const crtRoot = new T.Group();
    crtRoot.name = 'rack-crt-scope';
    crtRoot.position.set(0.060, 0.900, -0.225);
    crtRoot.rotation.y = Math.PI / 2;
    crtRoot.scale.setScalar(0.00195);
    rackGrp.add(crtRoot);

    // 3.1 Deep rock-grey rounded housing (pick proxy, 1 DrawCall)
    const crtBodyGeo = roundedBoxGeo(176, 142, 122, 16, 4);
    ctx.addSolid(crtRoot, crtBodyGeo, crtRockMat, 0, 71, 0, {
      pick: true, interact: 'console', cast: true, receive: true,
    });

    // 3.2 Gently bulging curved display surface reusing the live scope texture (1 DrawCall)
    const screenGeo = new T.PlaneGeometry(128, 88, 14, 10);
    {
      const pos = screenGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const nx = pos.getX(i) / 64;
        const ny = pos.getY(i) / 44;
        pos.setZ(i, 2.6 + 8.4 * (1 - 0.58 * nx * nx - 0.42 * ny * ny));
      }
      pos.needsUpdate = true;
      screenGeo.computeVertexNormals();
    }
    const screenMesh = addDetail(crtRoot, screenGeo, crtScreenMat, false);
    screenMesh.position.set(0, 78, 61);

    // 3.3 Thick stepped dark bezel frame around the protruding tube (merged, 1 DrawCall)
    const bezelParts = [
      { geo: roundedBoxGeo(156, 12, 10, 4, 2), matrix: makeMatrix(0, 128, 62, 0, 0, 0, 1, 1, 1) },
      { geo: roundedBoxGeo(156, 14, 10, 4, 2), matrix: makeMatrix(0, 27, 62, 0, 0, 0, 1, 1, 1) },
      { geo: roundedBoxGeo(14, 104, 10, 4, 2), matrix: makeMatrix(-71, 77.5, 62, 0, 0, 0, 1, 1, 1) },
      { geo: roundedBoxGeo(14, 104, 10, 4, 2), matrix: makeMatrix(71, 77.5, 62, 0, 0, 0, 1, 1, 1) },
    ];
    addDetail(crtRoot, mergeGeos(bezelParts), crtBezelMat, false);

    // 3.4 Three tiny tuning knobs at lower-right chin (Instanced, 1 DrawCall)
    const crtKnobGeo = new T.CylinderGeometry(4.2, 4.2, 6, 14);
    const crtKnobMats = [];
    for (let ki = 0; ki < 3; ki++) {
      crtKnobMats.push(makeMatrix(44 + ki * 16, 10.5, 64, Math.PI / 2, 0, 0, 1, 1, 1));
    }
    ctx.addInstanced(crtRoot, crtKnobGeo, knobMat, crtKnobMats, { pick: false, cast: false });

    // ════════════════════════════════════════════════════════════════════════
    // 4. SIX UPRIGHT COLLECTIBLE CARTRIDGES (middle display tier, y = 1.49)
    // ════════════════════════════════════════════════════════════════════════
    const CARTRIDGES = [
      ['FIG.01', 'GUITAR', 'AUDIO', '#3cf2e6'],
      ['FIG.02', 'P3 / P5 OST', 'SOUND', '#ff3b6b'],
      ['FIG.03', 'NIGHT MIX', 'DECK', '#ffaa2c'],
      ['FIG.05', 'MAN CITY', 'PITCH', '#3cf2e6'],
      ['FIG.07', 'AI MIRROR', 'CORE', '#ffaa2c'],
      ['FIG.09', 'GARDEN-09', 'ARCH', '#3cf2e6'],
    ];
    const CART_Z = [-0.5125, -0.3075, -0.1025, 0.1025, 0.3075, 0.5125];

    const cartRoot = new T.Group();
    cartRoot.name = 'rack-cartridge-row';
    cartRoot.position.set(0.035, 1.516, 0);
    rackGrp.add(cartRoot);

    // Individual sockets hold the contacts above the shelf.
    const sockets = [];
    for (const z of CART_Z) {
      sockets.push(makeMatrix(.035, 1.410, z, 0, 0, 0, .105, .022, .147));
      for (const side of [-1, 1]) {
        sockets.push(makeMatrix(.035 + side * .014, 1.427, z, 0, 0, 0, .018, .017, .108));
      }
    }
    ctx.addInstanced(rackGrp, unitBox, consoleMat, sockets, { interact: 'console', pick: true });

    // The embedded monitor GLB has one untransformed mesh. Its float attributes
    // are tightly packed, with uint16 indices and baked cavity shading in COLOR_0.
    const bytes = Uint8Array.from(atob(window.RoomMonitorGLB), ch => ch.charCodeAt(0));
    const jsonSize = new DataView(bytes.buffer).getUint32(12, true);
    const model = JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonSize)));
    const read = index => {
      const accessor=model.accessors[index], view=model.bufferViews[accessor.bufferView];
      const data = accessor.componentType===5123 ? Uint16Array : Float32Array;
      const width = accessor.type==='VEC3' ? 3 : 1;
      return new T.BufferAttribute(new data(bytes.buffer,28+jsonSize+view.byteOffset,accessor.count*width),width);
    };
    const centres=[-.535,.535];
    const front=centres.map(z=>makeMatrix(.135,1.074,z,0,Math.PI/2,0,1,1,1));
    const cabinet=roundedBoxGeo(.286,.347,.194,.014,.005);
    const wood=new T.MeshStandardMaterial({map:ctx.walnut, roughness:.46,color:0x8a7666});
    ctx.addInstanced(rackGrp,cabinet,wood,centres.map(z=>makeMatrix(-.015,1.074,z,0,0,0,1,1,1)),{interact:'console',pick:true});
    ctx.addInstanced(rackGrp,roundedBoxGeo(.009,.341,.188,.004,.001),consoleMat,
      centres.map(z=>makeMatrix(.13,1.074,z,0,0,0,1,1,1)),{cast:false});
    for(const prim of model.meshes[0].primitives){
      const geo=new T.BufferGeometry();
      geo.setIndex(read(prim.indices));
      geo.setAttribute('position',read(prim.attributes.POSITION));
      geo.setAttribute('normal',read(prim.attributes.NORMAL));
      geo.setAttribute('color',read(prim.attributes.COLOR_0));
      const {metallicFactor,roughnessFactor}=model.materials[prim.material].pbrMetallicRoughness;
      const finish=new T.MeshStandardMaterial({metalness:metallicFactor,roughness:roughnessFactor,vertexColors:true,side:T.DoubleSide});
      ctx.addInstanced(rackGrp,geo,finish,front,{cast:false});
    }
    const weave=document.createElement('canvas');weave.width=weave.height=16;
    const meshInk=weave.getContext('2d');
    meshInk.fillStyle='#141217';
    meshInk.fillRect(0,0,16,3);meshInk.fillRect(0,0,3,16);
    const grilleMap=new T.CanvasTexture(weave);
    grilleMap.wrapS=grilleMap.wrapT=T.RepeatWrapping;
    grilleMap.repeat.set(30,30);
    grilleMap.colorSpace=T.SRGBColorSpace;
    const grilleGeo=new T.CircleGeometry(.059,40);
    grilleGeo.translate(0,-.041,.013);
    ctx.addInstanced(rackGrp,grilleGeo,new T.MeshBasicMaterial({map:grilleMap,transparent:true,depthWrite:false}),front,{cast:false});
    // Printed cloth jackets and paper blocks share a single spine atlas.
    const atlas=document.createElement('canvas');
    atlas.width=2048;atlas.height=512;
    const print=atlas.getContext('2d');
    const books=[],pages=[],covers=[],spines=[];
    const inks=['#223344','#6a372b','#bd9e73','#151f25','#672d25','#343735','#51423b'];
    const titles=['SHIBUYA','都市の夜','TYPE','光と影','ARCHIVE','TOKYO','音楽','深夜便'];
    for(let i=0;i<32;i++){
      const z=-.59+i*.038,h=.252+Math.sin(i*3.9)*.03, x=.173+.011*Math.sin(i*1.6);
      const tone=inks[(i*3+Math.floor(i/3))%7];
      pages.push(makeMatrix(x-.143,.403+h*.5,z,0,0,0,.267,h-.012,.027));
      for(const side of [-1,1])covers.push(makeMatrix(x-.14,.403+h*.5,z+side*.015,0,0,0,.28,h,.003));
      books.push(new T.Color(tone));
      const face=new T.PlaneGeometry(.034,h);
      const u=face.attributes.uv;
      for(let j=0;j<4;j++)u.setX(j,(i+.01+.98*u.getX(j))/32);
      spines.push({geo:face,matrix:makeMatrix(x,.403+h/2,z,0,Math.PI/2,0,1,1,1)});
      print.save();print.translate(i*64,0);
      print.fillStyle=tone;print.fillRect(0,0,64,512);
      print.fillStyle=tone==='#bd9e73'?'#412716':'#d7c3a1';
      print.fillRect(4,20,56,3);print.fillRect(4,456,56,3);
      print.font='bold 21px serif';print.textAlign='center';
      print.fillText(String(i+1).padStart(2,'0'),32,488);
      print.translate(32,236);print.rotate(-Math.PI/2);
      print.font='bold 24px serif';print.fillText(titles[i%8],0,8);
      print.restore();
    }
    const jackets=ctx.addInstanced(rackGrp,unitBox,new T.MeshStandardMaterial({roughness:.74}),covers,{cast:false});
    covers.forEach((_,i)=>jackets.setColorAt(i,books[i>>1]));
    ctx.addInstanced(rackGrp,unitBox,new T.MeshStandardMaterial({color:0xbda785,roughness:.93}),pages,{cast:false});
    const atlasTex=new T.CanvasTexture(atlas);
    atlasTex.colorSpace=T.SRGBColorSpace;atlasTex.anisotropy=4;
    addDetail(rackGrp,mergeGeos(spines),new T.MeshStandardMaterial({map:atlasTex,roughness:.67}),false);
    addDetail(rackGrp, roundedBoxGeo(.44,.045,1.35,.008,.003), shelfMat, false).position.y = .38;

    // 4.1 Stepped, beveled cartridge shells (6 Instanced, 1 DrawCall)
    const cartShellGeo = mergeGeos([
      { geo: roundedBoxGeo(104, 140, 34, 8, 3), matrix: makeMatrix(0, -4, 0, 0, 0, 0, 1, 1, 1) },
      { geo: roundedBoxGeo(86, 34, 28, 7, 3), matrix: makeMatrix(0, 72, 0, 0, 0, 0, 1, 1, 1) },
    ]);
    const cartShellMats = [];
    for (let ci = 0; ci < CART_Z.length; ci++) {
      cartShellMats.push(makeMatrix(0, 0, CART_Z[ci], 0, Math.PI / 2, 0, 0.001, 0.001, 0.001));
    }
    ctx.addInstanced(cartRoot, cartShellGeo, cartShellMat, cartShellMats, { interact: "console", pick: true, cast: false });

    // 4.2 Six individually printed high-res labels with subtle self-glow (6 DrawCalls)
    const labelGeo = new T.PlaneGeometry(0.082, 0.086);
    for (let ci = 0; ci < CARTRIDGES.length; ci++) {
      const info = CARTRIDGES[ci];
      const code = info[0];
      const title = info[1];
      const tag = info[2];
      const accent = info[3];
      const labelTex = TX('rack-label-tex-' + code, (t, c) => c.makeMiniCartridgeTexture(t, code, title, tag, accent));
      const labelMat = P('rack-label-mat-' + code, () => new T.MeshStandardMaterial({
        map: labelTex, emissiveMap: labelTex, emissive: 0xffffff, emissiveIntensity: 0.09,
        roughness: 0.48, metalness: 0.10,
      }));
      const labelMesh = addDetail(cartRoot, labelGeo, labelMat, false);
      labelMesh.position.set(0.0176, -0.002, CART_Z[ci]);
      labelMesh.rotation.y = Math.PI / 2;
    }

    // 4.3 Anti-slip top ribs: 6 × 4 = 24 thin ridges (Instanced, 1 DrawCall)
    const ribMats = [];
    const ribZ = [-0.008, -0.003, 0.002, 0.007];
    for (let ci = 0; ci < CART_Z.length; ci++) {
      for (let ri = 0; ri < ribZ.length; ri++) {
        ribMats.push(makeMatrix(ribZ[ri], 0.0906, CART_Z[ci], 0, Math.PI / 2, 0, 0.074, 0.0026, 0.0022));
      }
    }
    ctx.addInstanced(cartRoot, unitBox, cartRibMat, ribMats, { pick: false, cast: false });

    // 4.4 Exposed deep-green PCB edge tongues (6 Instanced, 1 DrawCall)
    const pcbMats = [];
    for (let ci = 0; ci < CART_Z.length; ci++) {
      pcbMats.push(makeMatrix(0, -0.0825, CART_Z[ci], 0, Math.PI / 2, 0, 0.056, 0.017, 0.0048));
    }
    ctx.addInstanced(cartRoot, unitBox, cartPcbMat, pcbMats, { pick: false, cast: false });

    // 4.5 48 gold contact pins: 6 × 8 gleaming edge-connector teeth visible above shelf (1 DrawCall)
    const pinMats = [];
    for (let ci = 0; ci < CART_Z.length; ci++) {
      for (let pi = 0; pi < 8; pi++) {
        const dz = -0.0245 + pi * 0.007;
        pinMats.push(makeMatrix(0.0038, -0.083, CART_Z[ci] + dz, 0, Math.PI / 2, 0, 0.0044, 0.013, 0.0032));
      }
    }
    ctx.addInstanced(cartRoot, unitBox, goldPinMat, pinMats, { pick: false, cast: false });

    // 4.6 Per-cartridge accent stripes with per-instance colours (Instanced, 1 DrawCall)
    const accentMats = [];
    for (let ci = 0; ci < CART_Z.length; ci++) {
      accentMats.push(makeMatrix(0.0175, 0.047, CART_Z[ci], 0, Math.PI / 2, 0, 0.082, 0.0034, 0.0020));
    }
    const accentMesh = ctx.addInstanced(cartRoot, unitBox, cartAccentMat, accentMats, { pick: false, cast: false });
    if (accentMesh) {
      const accentCol = new T.Color();
      for (let ci = 0; ci < CARTRIDGES.length; ci++) {
        accentCol.set(CARTRIDGES[ci][3]);
        accentMesh.setColorAt(ci, accentCol);
      }
      if (accentMesh.instanceColor) accentMesh.instanceColor.needsUpdate = true;
    }

    // ════════════════════════════════════════════════════════════════════════
    // 5. INTERACTION REGISTRATION
    // ════════════════════════════════════════════════════════════════════════
    ctx.addInteractive({
      key: 'console',
      code: 'HW // 03',
      title: '复古主机与 P3 / P5 卡带陈列架',
      desc: '胡桃木三层架上的 26 道斜百叶散热口翻盖主机，配厚框曲面示波 CRT 与 6 枚 48 针镀金脚卡带；上层电青、下层暖琥珀双层洗墙灯带。',
      anchor: new T.Vector3(1.92, 1.61, 0.34),
      station: 2,
      actions: [
        { label: '近距离检视', id: 'focus-console' },
        { label: '去主站 3D 卡带柜 ↗', href: './index.html' },
      ],
      onAction: function (id) {
        if (id === 'focus-console' && ctx.actions && typeof ctx.actions.focusStation === 'function') {
          ctx.actions.focusStation(2);
        }
      },
    });

    // ════════════════════════════════════════════════════════════════════════
    // 6. SUBTLE LIGHT BREATHING (frozen static whenever dt === 0)
    // ════════════════════════════════════════════════════════════════════════
    let animT = 0;
    ctx.animateCallbacks.push(function (t, dt) {
      if (!(dt > 0)) return;
      animT += dt;
      const slow = 0.5 + 0.5 * Math.sin(animT * 0.85);
      const fast = 0.5 + 0.5 * Math.sin(animT * 2.6 + 0.7);
      washCyanMat.opacity = 0.62 + 0.14 * slow;
      washAmberMat.opacity = 0.56 + 0.13 * (1 - slow * 0.5);
      edgeLineMat.opacity = 0.40 + 0.08 * fast;
      // Gentle CRT screen luminance breathing via material colour (stays readable)
      if (scopeTex) {
        const lum = 0.92 + 0.08 * fast;
        crtScreenMat.color.setRGB(lum, lum, lum);
      }
    });

    return { name: 'rack', drawCallBudget: 28 };
  }

  window.CyberRoomParts = window.CyberRoomParts || {};
  window.CyberRoomParts.rack = buildRack;
})();
