/**
 * Neo-Tokyo Cyberpunk Room 07 — Batch R3: Workstation Desk, 65% Keyboard, Lamp, Headphones, Clock, Cup
 * + NB-05 Neo-Tokyo Ornaments (Black Pine Bonsai, Burnt-Cedar Indigo Noren, Man City Holo Tactical Pitch)
 * Three.js r188. Zero-build classic IIFE (100% file:// compatible).
 * Registers window.CyberRoomParts.desk = buildDesk.
 *
 * DrawCall budget: 45 mesh / instanced-mesh draws in the main pass (<= 50 hard cap).
 * Palette lock: obsidian / carbon steel + electric cyan #3cf2e6 + warm amber #ffaa2c
 * + single crimson ESC #ff3b6b — zero purple / pink.
 */
(function () {
  'use strict';

  const T = window.THREE;
  if (!T) return;

  function buildDesk(ctx) {
    if (!ctx) return null;
    const T = ctx.T || window.THREE;
    if (!T) return null;

    const state = ctx.state || {};
    const P = (key, factory) => ctx.materials.get(key, factory);
    const TX = (key, factory) => ctx.textures.get(key, factory);

    // ── Textures (cached, shared with orchestrator pre-seeded maps) ──
    const woodTex = TX('spruce-wood', (t, c) => c.makeSpruceWoodTexture(t));
    const metalRough = TX('brushed-metal-rough', (t, c) => c.makeBrushedMetalRoughness(t));
    const braidTex = TX('desk-braid-cloth', () => {
      const t = TX('fabric', (t,c)=>c.makeFabricTexture(t)).clone();
      t.wrapS = T.RepeatWrapping;
      t.wrapT = T.RepeatWrapping;
      t.repeat.set(4, 1);
      t.needsUpdate = true;
      return t;
    });
    const norenTex = TX('desk-noren-indigo', (t, c) => c.makeNorenTexture(t));
    const pitchTex = TX('desk-holo-pitch', (t, c) => c.makeHoloPitchTexture(t));

    // ── Materials (canonical shared keys first, then desk-local obsidian variants) ──
    const deskMetal = P('desk-metal', () => new T.MeshStandardMaterial({
      color: 0x2a3c52, roughness: 0.32, metalness: 0.68,
    }));
    const darkSteel = P('dark-steel', () => new T.MeshStandardMaterial({
      color: 0x1d293a, roughness: 0.38, metalness: 0.62,
    }));

    const cyanEmissive = P('cyan-emissive', () => new T.MeshBasicMaterial({ color: 0x3cf2e6 }));
    const amberEmissive = P('amber-emissive', () => new T.MeshBasicMaterial({ color: 0xffaa2c }));

    const obsidian = P('desk-obsidian', () => new T.MeshStandardMaterial({
      color: 0x080b12, roughness: 0.30, metalness: 0.66,
    }));
    const keyboardBaseMat = P('desk-keyboard-base', () => new T.MeshStandardMaterial({
      color: 0x0c1118, roughness: 0.34, metalness: 0.74,
    }));
    const keycapMat = P('desk-keycap-gray', () => new T.MeshStandardMaterial({
      color: 0x2a323d, roughness: 0.48, metalness: 0.14,
    }));
    const escKeyMat = P('desk-keycap-esc', () => new T.MeshStandardMaterial({
      color: 0xff3b6b, roughness: 0.36, metalness: 0.18,
      emissive: 0x4d0b1a, emissiveIntensity: 0.55,
    }));
    const wasdKeyMat = P('desk-keycap-wasd', () => new T.MeshStandardMaterial({
      color: 0x17333c, roughness: 0.34, metalness: 0.35,
      emissive: 0x1b8e8c, emissiveIntensity: 0.72,
    }));
    const cableBraidMat = P('desk-cable-braid', () => new T.MeshStandardMaterial({
      map: braidTex, color: 0x1c2531, roughness: 0.86, metalness: 0.06,
    }));
    const springSteelMat = P('desk-spring-steel', () => new T.MeshStandardMaterial({
      color: 0x9caab8, roughness: 0.28, metalness: 0.92,
    }));
    const aluminumMat = P('desk-aluminum', () => new T.MeshStandardMaterial({
      color: 0xaeb9c4, roughness: 0.30, metalness: 0.84, roughnessMap: metalRough,
    }));
    const leatherMat = P('desk-leather', () => new T.MeshStandardMaterial({
      color: 0x0f1117, roughness: 0.82, metalness: 0.05,
    }));
    const matteCharcoalMat = P('desk-matte-charcoal', () => new T.MeshStandardMaterial({
      color: 0x12151c, roughness: 0.72, metalness: 0.20,
    }));
    const smokedGlassMat = P('desk-smoked-glass', () => new T.MeshPhysicalMaterial({
      color: 0x0a1219, roughness: 0.10, metalness: 0.18,
      transparent: true, opacity: 0.74, depthWrite: false,
      clearcoat: 1.0, clearcoatRoughness: 0.06,
    }));
    const copperCupMat = P('desk-ceramic-cup', () => new T.MeshPhysicalMaterial({
      color: 0xe2ecee, roughness: 0.14, metalness: 0.02,
      clearcoat: 0.9, clearcoatRoughness: 0.10, side: T.DoubleSide,
    }));
    const coffeeMat = P('desk-coffee', () => new T.MeshPhysicalMaterial({
      color: 0x1b0f09, roughness: 0.10, metalness: 0.04,
      clearcoat: 0.8, clearcoatRoughness: 0.08,
    }));
    const norenClothMat = P('desk-noren-cloth', () => new T.MeshStandardMaterial({
      map: norenTex, roughness: 0.92, metalness: 0.0, side: T.DoubleSide,
    }));
    const norenLoopMat = P('desk-noren-loop', () => new T.MeshStandardMaterial({
      color: 0x14233a, roughness: 0.90, metalness: 0.0,
    }));
    const burntCedarMat = P('desk-burnt-cedar', () => new T.MeshStandardMaterial({
      map: woodTex, color: 0x3a2b22, roughness: 0.88, metalness: 0.04,
    }));
    const darkIronMat = P('desk-dark-iron', () => new T.MeshStandardMaterial({
      color: 0x141a22, roughness: 0.56, metalness: 0.72,
    }));
    const pinePotMat = P('desk-pine-pot', () => new T.MeshStandardMaterial({
      color: 0x0b0d12, roughness: 0.78, metalness: 0.14,
    }));
    const soilMat = P('desk-soil', () => new T.MeshStandardMaterial({
      color: 0x17120e, roughness: 0.98, metalness: 0.0,
    }));
    const pineBarkMat = P('desk-pine-bark', () => new T.MeshStandardMaterial({
      color: 0x1b1613, roughness: 0.94, metalness: 0.03,
    }));
    const pineNeedleMat = P('desk-pine-needles', () => new T.MeshStandardMaterial({
      color: 0x1b412f, roughness: 0.88, metalness: 0.02, flatShading: true,
    }));
    const holoCyanMat = P('desk-holo-cyan', () => new T.MeshBasicMaterial({
      color: 0x3cf2e6, transparent: true, opacity: 0.82, depthWrite: false,
      toneMapped: false, blending: T.AdditiveBlending,
    }));
    const pitchNodeMat = P('desk-pitch-nodes', () => new T.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.88, depthWrite: false,
      toneMapped: false, blending: T.AdditiveBlending,
    }));
    const termMat = P('desk-screen-terminal', () => new T.MeshBasicMaterial({
      map: state.termScreen.texture, toneMapped: false,
    }));
    const scopeMat = P('desk-screen-scope', () => new T.MeshBasicMaterial({
      map: state.scopeScreen.texture, toneMapped: false,
    }));
    const clockMat = P('desk-screen-clock', () => new T.MeshBasicMaterial({
      map: state.clockScreen.texture, toneMapped: false,
    }));
    const pitchMat = P('desk-screen-pitch', () => new T.MeshBasicMaterial({
      map: pitchTex, toneMapped: false,
    }));

    // ── Small Geometry Helpers (all local, no external utils / no rAF / no lights) ──
    const unitBox = new T.BoxGeometry(1, 1, 1);
    const unitCyl = new T.CylinderGeometry(1, 1, 1, 7);
    const _dummy = new T.Object3D();
    const _v1 = new T.Vector3();
    const _v2 = new T.Vector3();
    const _v3 = new T.Vector3();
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

    // Merge any list of { geo, matrix } into one indexed-free BufferGeometry (1 draw call).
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

    function makeRand(seed) {
      let s = seed >>> 0;
      return function () {
        s = (Math.imul(1664525, s) + 1013904223) >>> 0;
        return s / 4294967296;
      };
    }

    // ════════════════════════════════════════════════════════════════════
    // 1. WORKSTATION DESK · MONITORS · CHAIR
    // ════════════════════════════════════════════════════════════════════
    const deskGrp = new T.Group();
    deskGrp.name = 'desk-workstation';
    deskGrp.position.set(-0.13, 0, -0.34);
    deskGrp.rotation.y = .98;
    ctx.scene.add(deskGrp);

    // 1.1 Walnut worktop (2.18 × 0.048 × 0.80, top y = 0.764)
    // Baked ambient occlusion on the slab, in the same local coordinates as its props.
    const bake=document.createElement('canvas');bake.width=1024;bake.height=512;
    const g=bake.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1024,512);
    g.scale(1024,512);
    for(const [x,z,w,d] of [[-.06,-1.69,.29,.16],[-.755,-1.445,.18,.12],[.88,-1.48,.18,.18],[.62,-1.52,.16,.16],[-.53,-1.18,.07,.07],[-.756,-1.101,.22,.15],[-.014,-1.165,.77,.36],[.4,-1.36,.15,.06],[.8,-1.08,.31,.16]]){
      const u=.5+(x+.05)/2.2, v=.5+(z+1.35)*.92-.024;
      g.fillStyle='#523e31';
      g.shadowColor='rgba(27,17,11,.83)';
      for(const softness of [6,22]) {
        g.shadowBlur=softness;
        g.fillRect(u-w/4.4,v-d*.46,w/2.2,d*.92);
      }
    }
    const bakedAO = new T.CanvasTexture(bake);
    const desktopGeo = roundedBoxGeo(2.18, 0.048, 0.80, 0.022, 0.007);
    // Planar grain across the slab, with the bevel wrapping into the edge.
    const pos = desktopGeo.attributes.position;
    const uv = desktopGeo.attributes.uv;
    for (let i=0;i<pos.count;i++) uv.setXY(i, .5+pos.getX(i)/2.2, .5-pos.getZ(i)*.92+pos.getY(i));
    ctx.addSolid(deskGrp, desktopGeo, new T.MeshStandardMaterial({ map: ctx.walnut, aoMap:bakedAO, aoMapIntensity:.75, color: 0xffe1bd, roughness: .48, bumpMap: ctx.walnut, bumpScale: .0012 }), -0.05, 0.74, -1.35, {
      pick: true, interact: 'terminal', cast: true, receive: true,
    });

    const contacts = [[ -.53,-1.18,.19,.16],[-.75,-1.098,.34,.26],[.62,-1.52,.38,.38],[-.06,-1.69,.62,.31],[-.98,-1.04,.38,.31],[.88,-1.48,.27,.26],[.8,-1.08,.42,.31],[.40,-1.36,.22,.1],[-.75,-1.45,.36,.26],[-.08,-1.16,.51,.19],[.25,-1.16,.12,.18]];
    ctx.addInstanced(deskGrp,ctx.contact.patch,ctx.contact.contact,contacts.map(([x,z,w,d])=>makeMatrix(x,.767,z,0,0,0,w,1,d)),{cast:false,pick:false});
    // 1.2 Steel trestle legs + rear U-shaped cable trough + monitor arms (instanced unit boxes, 1 DrawCall)
    const steelMats = [];
    const pushSteel = (x, y, z, sx, sy, sz, rx, ry, rz) => {
      steelMats.push(makeMatrix(x, y, z, rx || 0, ry || 0, rz || 0, sx, sy, sz));
    };
    const legX = [-1.01, 0.91];
    for (let li = 0; li < 2; li++) {
      const lx = legX[li];
      pushSteel(lx, 0.373, -1.65, 0.046, 0.686, 0.046);
      pushSteel(lx, 0.373, -1.05, 0.046, 0.686, 0.046);
      pushSteel(lx, 0.018, -1.35, 0.052, 0.036, 0.74);
      pushSteel(lx, 0.69, -1.35, 0.04, 0.036, 0.64);
      pushSteel(lx, 0.38, -1.38, 0.03, 0.75, 0.03, 0.75, 0, 0);
    }
    pushSteel(-0.05, 0.62, -1.65, 1.92, 0.035, 0.04);
    // Rear U-shaped metal cable trough: 1.75 × 0.06 × 0.09 at z = -1.72
    pushSteel(-0.05, 0.650, -1.72, 1.75, 0.012, 0.09);
    pushSteel(-0.05, 0.680, -1.763, 1.75, 0.056, 0.012);
    pushSteel(-0.05, 0.664, -1.677, 1.75, 0.028, 0.012);
    // Main ultrawide monitor pillar + cantilever arm + VESA plate
    pushSteel(-0.06, 0.771, -1.69, 0.28, 0.014, 0.14);
    pushSteel(-0.06, 1.028, -1.70, 0.055, 0.50, 0.045);
    pushSteel(-0.06, 1.238, -1.64, 0.06, 0.045, 0.13);
    pushSteel(-0.06, 1.12, -1.588, 0.13, 0.13, 0.016);
    // Side oscilloscope monitor neck + base
    pushSteel(-0.755, 0.771, -1.445, 0.17, 0.014, 0.11, 0, 0.36, 0);
    pushSteel(-0.752, 0.955, -1.468, 0.042, 0.36, 0.042, 0, 0.36, 0);
    pushSteel(-0.749, 1.075, -1.452, 0.045, 0.045, 0.06, 0, 0.36, 0);
    ctx.addInstanced(deskGrp, unitBox, darkSteel, steelMats, { pick: false, cast: false });

    const brass = ctx.materials.get('gold-pin');
    const lips=[makeMatrix(-.05,.728,-.949,0,0,0,2.14,.002,.002)];
    for(const x of legX)for(const z of [-1.65,-1.05]){
      lips.push(makeMatrix(x,.066,z,0,0,0,.049,.012,.049));
      lips.push(makeMatrix(x,.688,z,0,0,0,.052,.008,.052));
    }
    ctx.addInstanced(deskGrp,unitBox,brass,lips,{cast:false});
    // 1.3 Two braided TubeGeometry cable bundles draped down the rear wall (merged → 1 DrawCall)
    const wallCablePaths = [
      {
        r: 0.014,
        pts: [
          [-0.52, 0.662, -1.728], [-0.54, 0.635, -1.80], [-0.60, 0.52, -1.92],
          [-0.635, 0.36, -2.00], [-0.62, 0.18, -2.006], [-0.57, 0.045, -2.006], [-0.50, 0.016, -2.006],
        ],
      },
      {
        r: 0.012,
        pts: [
          [0.42, 0.662, -1.728], [0.44, 0.635, -1.80], [0.50, 0.52, -1.92],
          [0.535, 0.36, -2.00], [0.52, 0.18, -2.006], [0.47, 0.045, -2.006], [0.41, 0.016, -2.006],
        ],
      },
    ];
    const wallCableParts = [];
    for (let ci = 0; ci < wallCablePaths.length; ci++) {
      const cfg = wallCablePaths[ci];
      const curve = new T.CatmullRomCurve3(
        cfg.pts.map((p) => new T.Vector3(p[0], p[1], p[2])), false, 'centripetal'
      );
      wallCableParts.push({ geo: new T.TubeGeometry(curve, 36, cfg.r, 6, false) });
    }
    addDetail(deskGrp, mergeGeos(wallCableParts), cableBraidMat, false);

    // 1.4 Central ultrawide manuscript terminal (-0.06, 1.09, -1.56), 0.98 × 0.49
    const mainHousingGeo = roundedBoxGeo(0.98, 0.49, 0.045, 0.024, 0.009);
    ctx.addSolid(deskGrp, mainHousingGeo, obsidian, -0.06, 1.09, -1.56, {
      pick: true, interact: 'terminal', cast: true, receive: true,
    });
    addDetail(deskGrp, new T.PlaneGeometry(0.90, 0.42), termMat, false)
      .position.set(-0.06, 1.09, -1.5365);

    // 1.5 Left portrait oscilloscope (-0.74, 1.08, -1.42, ry = 0.36), 0.38 × 0.48
    const scopeGrp = new T.Group();
    scopeGrp.position.set(-0.74, 1.08, -1.42);
    scopeGrp.rotation.y = 0.36;
    deskGrp.add(scopeGrp);
    ctx.addSolid(scopeGrp, roundedBoxGeo(0.38, 0.48, 0.038, 0.02, 0.007), obsidian, 0, 0, 0, {
      pick: true, interact: 'terminal', cast: false, receive: true,
    });
    const scopePlane = addDetail(scopeGrp, new T.PlaneGeometry(0.31, 0.34), scopeMat, false);
    scopePlane.position.set(0, 0.025, 0.0205);

    // Monitor lower bezel with a flush control wheel, status lens and cooling slots.
    const bezel=[makeMatrix(-.06,.855,-1.536,0,0,0,.93,.01,.003)];
    for(let i=0;i<40;i++)bezel.push(makeMatrix(-.43+i*.018,1.334,-1.561,0,0,0,.011,.002,.019));
    for(let i=0;i<4;i++)bezel.push(makeMatrix(.287+i*.022,.844,-1.551,0,0,0,.014,.004,.009));
    ctx.addInstanced(deskGrp,unitBox,darkSteel,bezel,{pick:false,cast:false});
    addDetail(deskGrp,new T.BoxGeometry(.008,.002,.002),cyanEmissive,false).position.set(.392,.855,-1.533);
    // Recessed under-desk drawer with routed handle and brass hardware.
    const drawerShell = roundedBoxGeo(.47,.098,.60,.012,.004);
    const veneer=new T.MeshStandardMaterial({color:0x774333,map:ctx.walnut,roughness:.52});
    addDetail(deskGrp,drawerShell,veneer,true).position.set(-.707,.664,-1.304);
    const drawerTrim=[];
    for(const x of [-.78,-.64])drawerTrim.push(makeMatrix(x,.668,-.994,0,0,0,.012,.014,.023));
    drawerTrim.push(makeMatrix(-.71,.668,-.979,0,0,0,.159,.012,.009));
    ctx.addInstanced(deskGrp,unitBox,brass,drawerTrim,{cast:false});
    // 1.6 Pull the chair off axis, leaving the keyboard in reach.
    const chairGrp = new T.Group();
    chairGrp.position.set(-.19, 0, -.56);
    chairGrp.rotation.y = .19;
    deskGrp.add(chairGrp);

    window.CyberRoomParts.chair(T, chairGrp);
    ctx.animateCallbacks.push((time, dt, state) => {
      // The seated camera occupies the chair. Keep the backrest out of the optical path.
      chairGrp.visible = !(state.sitMode || (ctx.isCompact && state.curStation === 1));
    });

    // 2.1 65% Mechanical Keyboard at (-0.08, 0.764, -1.16)
    const keyboardGrp = new T.Group();
    keyboardGrp.position.set(-0.08, 0.764, -1.16);
    keyboardGrp.rotation.x = 0.055; // 3.2° typing rake, front lip rests on desk
    deskGrp.add(keyboardGrp);

    // CNC charcoal aluminium base (0.34 × 0.022 × 0.125), pickable desktop proxy
    ctx.addSolid(
      keyboardGrp, roundedBoxGeo(0.34, 0.022, 0.125, 0.008, 0.003), keyboardBaseMat,
      0, 0.015, 0, { pick: true, interact: 'terminal', cast: false, receive: true }
    );

    // Keycap geometry (bottom at y = 0 for clean row stacking)
    const KEY_W = 0.0167;
    const keycapGeo = roundedBoxGeo(KEY_W, 0.011, 0.0186, 0.0032, 0.0018);
    keycapGeo.translate(0, 0.0055, 0);

    // 5-row 65% layout: 60 dark-gray keys + 1 crimson ESC + 4 cyan WASD keys = 65 keys.
    // Each row sums to 16u across: row0 number, row1 QWERTY, row2 home, row3 shift, row4 modifiers + arrows.
    const k = (w) => ['k', w];
    const wd = ['wasd', 1];
    const LAYOUT = [
      [['esc', 1], k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(2), k(1)],
      [k(1.5), k(1), wd, k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1.5), k(1)],
      [k(1.75), wd, wd, wd, k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(2.25), k(1)],
      [k(2.25), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1), k(1.75), k(1), k(1)],
      [k(1.5), k(1.5), k(8.5), k(1.5), k(1), k(1), k(1)],
    ];
    const U = 0.01965;
    const KEY_BASE_Y = 0.026;
    const ROW_Z = [-0.043, -0.0215, 0, 0.0215, 0.043];
    const ROW_H = [1.16, 1.09, 1.02, 0.95, 0.88];
    const ROW_TILT = [0.05, 0.025, 0, -0.02, -0.04];
    const darkKeyMats = [];
    const wasdKeyMats = [];
    const ledMats = [];
    const keySheet = document.createElement('canvas');
    keySheet.width=1024; keySheet.height=512;
    const ink = keySheet.getContext('2d');
    ink.fillStyle='#ffdfba';
    ink.textAlign='center';ink.textBaseline='middle';
    const rows=['ESC 1 2 3 4 5 6 7 8 9 0 - = DEL ~','TAB Q W E R T Y U I O P [ ] \\ PG','CAP A S D F G H J K L : “ ENTER ↑','SHIFT Z X C V B N M , . / SHIFT ↑ END','CTL ALT — FN ← ↓ →'];
    const legends=[], indices=[], coords=[];
    let escTransform = null;
    let darkCount = 0;

    for (let r = 0; r < LAYOUT.length; r++) {
      let acc = 0;
      const row = LAYOUT[r];
      for (let i = 0; i < row.length; i++) {
        const type = row[i][0];
        const wUnits = row[i][1];
        const x = (acc + wUnits / 2 - 8) * U;
        const z = ROW_Z[r];
        const xScale = (wUnits * U - 0.003) / KEY_W;
        const yScale = ROW_H[r];
        const rx = ROW_TILT[r];
        const label = rows[r].split(' ')[i];
        ink.font = '600 '+(label.length>1 ? 15 : 28)+'px monospace';
        ink.fillText(label,32+i*64,48+r*96);
        const start=legends.length/3;
        for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
          const dz=(b-.5)*.015;
          legends.push(x+(a-.5)*.015,KEY_BASE_Y+.0113*yScale-dz*Math.sin(rx),z+dz);
          coords.push((i+a)/16,1-(r+b)*96/512);
        }
        indices.push(start,start+2,start+1,start,start+3,start+2);
        if (type === 'esc') {
          escTransform = { x: x, z: z, rx: rx, xScale: xScale, yScale: yScale };
        } else if (type === 'wasd') {
          wasdKeyMats.push(makeMatrix(x, KEY_BASE_Y, z, rx, 0, 0, xScale, yScale, 1));
          // Cyan micro-glowing rim under each WASD key
          ledMats.push(makeMatrix(
            x, KEY_BASE_Y - 0.0012, z, rx, 0, 0,
            wUnits * U - 0.003 + 0.0024, 0.0024, 0.0186 + 0.0024
          ));
        } else {
          darkKeyMats.push(makeMatrix(x, KEY_BASE_Y, z, rx, 0, 0, xScale, yScale, 1));
          darkCount++;
        }
        acc += wUnits;
      }
    }
    if (darkCount !== 60) console.warn('[CyberRoom desk] keycap count:', darkCount);

    const labelGeo = new T.BufferGeometry();
    labelGeo.setAttribute('position',new T.Float32BufferAttribute(legends,3));
    labelGeo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
    labelGeo.setIndex(indices);
    const labelMap=new T.CanvasTexture(keySheet);
    labelMap.colorSpace=T.SRGBColorSpace;labelMap.anisotropy=4;
    addDetail(keyboardGrp,labelGeo,new T.MeshBasicMaterial({map:labelMap,transparent:true,depthWrite:false}),false);
    // 60 dark-gray keycaps in ONE InstancedMesh DrawCall
    ctx.addInstanced(keyboardGrp, keycapGeo, keycapMat, darkKeyMats, { pick: false, cast: false });

    // Single crimson ESC keycap
    if (escTransform) {
      const escMesh = addDetail(keyboardGrp, keycapGeo, escKeyMat, false);
      escMesh.position.set(escTransform.x, KEY_BASE_Y, escTransform.z);
      escMesh.rotation.x = escTransform.rx;
      escMesh.scale.set(escTransform.xScale, escTransform.yScale, 1);
    }

    // 4 cyan-accented WASD keycaps in ONE InstancedMesh DrawCall
    ctx.addInstanced(keyboardGrp, keycapGeo, wasdKeyMat, wasdKeyMats, { pick: false, cast: false });

    // 4 WASD glowing frames + front underglow bar in ONE InstancedMesh DrawCall
    ledMats.push(makeMatrix(0, 0.007, 0.0635, 0, 0, 0, 0.30, 0.0024, 0.005));
    ctx.addInstanced(keyboardGrp, unitBox, cyanEmissive, ledMats, { pick: false, cast: false });

    // Centered rear-exit braided USB cable (TubeGeometry, S-curved safely above desktop)
    const usbCurve = new T.CatmullRomCurve3([
      new T.Vector3(-0.08, 0.779, -1.223),
      new T.Vector3(-0.115, 0.776, -1.262),
      new T.Vector3(-0.185, 0.771, -1.335),
      new T.Vector3(-0.105, 0.771, -1.415),
      new T.Vector3(0.035, 0.771, -1.465),
      new T.Vector3(0.115, 0.771, -1.545),
      new T.Vector3(0.235, 0.771, -1.615),
      new T.Vector3(0.300, 0.771, -1.695),
      new T.Vector3(0.278, 0.742, -1.758),
      new T.Vector3(0.245, 0.690, -1.724),
    ], false, 'centripetal');
    addDetail(deskGrp, new T.TubeGeometry(usbCurve, 56, 0.0055, 6, false), cableBraidMat, false);

    // 2.2 Double-link exposed-spring industrial desk lamp at (0.88, 0.764, -1.48) — clear of main monitor bezel
    // Reuses shared ctx.lights.deskLampLight — no new PointLight.
    const P0 = new T.Vector3(0.88, 0.805, -1.48);
    const P1 = new T.Vector3(.74, 1.33, -1.58);
    const headM = makeMatrix(0.22, 1.545, -1.29, .02, .38, -.10);
    const P2 = new T.Vector3(.025,.056,0).applyMatrix4(headM);

    const lampParts = [];
    // Heavy disk base + short collar
    lampParts.push({ geo: new T.CylinderGeometry(0.088, 0.096, 0.024, 24), matrix: makeMatrix(0.88, 0.776, -1.48, 0, 0, 0, 1, 1, 1) });
    lampParts.push({ geo: unitCyl, matrix: makeMatrix(0.88, 0.800, -1.48, 0, 0, 0, 0.032, 0.03, 0.032) });

    // Twin parallel steel rods (lower link)
    _v1.subVectors(P1, P0).normalize();
    const lowerPerp = new T.Vector3(-_v1.y, _v1.x, 0).normalize();
    _v2.copy(P0).addScaledVector(lowerPerp, 0.014).addScaledVector(_v1, 0);
    _v3.copy(P1).addScaledVector(lowerPerp, 0.014);
    lampParts.push({ geo: unitCyl, matrix: rodBetween(_v2.clone(), _v3.clone(), 0.0065) });
    _v2.copy(P0).addScaledVector(lowerPerp, -0.014);
    _v3.copy(P1).addScaledVector(lowerPerp, -0.014);
    lampParts.push({ geo: unitCyl, matrix: rodBetween(_v2.clone(), _v3.clone(), 0.0065) });

    // Twin parallel steel rods (upper cantilever)
    _v2.subVectors(P2, P1).normalize();
    const upperPerp = new T.Vector3(-_v2.y, _v2.x, 0).normalize();
    _v3.copy(P1).addScaledVector(upperPerp, 0.012);
    const ub = new T.Vector3().copy(P2).addScaledVector(upperPerp, 0.012);
    lampParts.push({ geo: unitCyl, matrix: rodBetween(_v3.clone(), ub, 0.0058) });
    _v3.copy(P1).addScaledVector(upperPerp, -0.012);
    const ub2 = new T.Vector3().copy(P2).addScaledVector(upperPerp, -0.012);
    lampParts.push({ geo: unitCyl, matrix: rodBetween(_v3.clone(), ub2, 0.0058) });

    // Hinge joints
    lampParts.push({ geo: new T.SphereGeometry(0.019, 10, 8), matrix: makeMatrix(P0.x, P0.y, P0.z, 0, 0, 0, 1, 1, 1) });
    lampParts.push({ geo: new T.SphereGeometry(0.022, 10, 8), matrix: makeMatrix(P1.x, P1.y, P1.z, 0, 0, 0, 1, 1, 1) });
    lampParts.push({ geo: new T.SphereGeometry(0.016, 10, 8), matrix: makeMatrix(P2.x, P2.y, P2.z, 0, 0, 0, 1, 1, 1) });

    // Slanted elongated lamp head housing
    const shade = new T.LatheGeometry([[.014,.111],[.034,.108],[.035,.059],[.052,.052],[.079,.037],[.106,.012],[.127,-.021],[.133,-.054],[.137,-.058],[.136,-.064],[.128,-.064]].map(p=>new T.Vector2(...p)),48);
    shade.applyMatrix4(headM);
    addDetail(deskGrp,shade,new T.MeshStandardMaterial({color:0x966244,roughness:.25, metalness:.72,side:T.DoubleSide}),false);
    const shadeRim = new T.TorusGeometry(.134,.0038,8,48);
    shadeRim.rotateX(Math.PI/2); shadeRim.translate(0,-.061,0); shadeRim.applyMatrix4(headM);
    addDetail(deskGrp,shadeRim,new T.MeshStandardMaterial({color:0xecac5d,metalness:.86,roughness:.24}),false);
    addDetail(deskGrp, mergeGeos(lampParts), darkSteel, false);

    // Exposed metal spiral tension spring (TubeGeometry along helical curve)
    const springOff = new T.Vector3().copy(lowerPerp).multiplyScalar(-0.028);
    springOff.z += 0.020;
    const sA = new T.Vector3().copy(P0).addScaledVector(_v1, 0.11).add(springOff);
    const sB = new T.Vector3().copy(P1).addScaledVector(_v1, -0.10).add(springOff);
    const sAxis = new T.Vector3().subVectors(sB, sA);
    const sLen = sAxis.length();
    sAxis.normalize();
    const sU = new T.Vector3().crossVectors(sAxis, new T.Vector3(0, 0, 1)).normalize();
    const sV = new T.Vector3().crossVectors(sAxis, sU).normalize();
    const springPts = [];
    const TURNS = 13;
    const SPRING_SEG = TURNS * 12;
    for (let i = 0; i <= SPRING_SEG; i++) {
      const s = i / SPRING_SEG;
      const ang = s * TURNS * Math.PI * 2;
      const p = new T.Vector3().copy(sA).addScaledVector(sAxis, sLen * s);
      p.addScaledVector(sU, Math.cos(ang) * 0.0105);
      p.addScaledVector(sV, Math.sin(ang) * 0.0105);
      springPts.push(p);
    }
    const springCurve = new T.CatmullRomCurve3(springPts, false, 'centripetal');
    addDetail(deskGrp, new T.TubeGeometry(springCurve, 150, 0.0026, 5, false), springSteelMat, false);

    // Double-sided hinge bosses lock the two arm pairs to the shade.
    const pivots=[];
    for(const p of [P0,P1,P2]){
      for(const sign of [-1,1]){
        pivots.push(makeMatrix(p.x,p.y,p.z+.021*sign,Math.PI/2,0,0,.014,.008,.014));
      }
    }
    ctx.addInstanced(deskGrp,new T.CylinderGeometry(1,1,1,16),brass,pivots,{cast:false});
    const cord = new T.CatmullRomCurve3([P2,new T.Vector3(.45,1.419,-1.41),P1,
      new T.Vector3(.87,1.02,-1.48),P0,new T.Vector3(.94,.779,-1.58),new T.Vector3(.96,.776,-1.75),new T.Vector3(.96,.66,-1.79)]);
    addDetail(deskGrp,new T.TubeGeometry(cord,56,.003,5),cableBraidMat,false);
    // Warm amber diffuser strip under the lamp head
    const stripGeo = new T.CylinderGeometry(.121,.121,.008,36);
    stripGeo.applyMatrix4(headM.clone().multiply(new T.Matrix4().makeTranslation(0, -0.056, 0)));
    addDetail(deskGrp, stripGeo, new T.MeshBasicMaterial({color:new T.Color(3.5,1.45,.52)}), false);
    ctx.lights.deskLampLight.position.copy(deskGrp.localToWorld(new T.Vector3(.21,1.43,-1.29)));
    const mat = new T.MeshStandardMaterial({ color: 0x181617, roughness:.8 });
    addDetail(deskGrp, roundedBoxGeo(.77,.005,.36,.034,.001),mat,false).position.set(-.014,.764,-1.165);
    const mouse = addDetail(deskGrp,new T.SphereGeometry(1,22,12),obsidian,false);
    mouse.scale.set(.036,.023,.061);
    mouse.position.set(.251,.775,-1.16);
    addDetail(deskGrp,new T.BoxGeometry(.004,.003,.024),amberEmissive,false).position.set(.251,.797,-1.174);

    // 2.3 Minimal aluminium headphone stand + monitor headphones at (0.62, 0.764, -1.52) — clear of bonsai & both monitors!
    const standGrp = new T.Group();
    standGrp.position.set(0.62, 0.764, -1.52);
    standGrp.rotation.y = -0.35;
    deskGrp.add(standGrp);

    const headCenter = new T.Vector3(0, 0.262, 0.098);
    const hpRy = 0.20;

    function hpToStand(x, y, z) {
      const c = Math.cos(hpRy);
      const s = Math.sin(hpRy);
      return new T.Vector3(
        headCenter.x + x * c + z * s,
        headCenter.y + y,
        headCenter.z - x * s + z * c
      );
    }

    const stemCurve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0.010, 0),
      new T.Vector3(0, 0.10, 0),
      new T.Vector3(0, 0.22, 0),
      new T.Vector3(0, 0.298, 0.006),
      new T.Vector3(0, 0.332, 0.032),
      new T.Vector3(0, 0.344, 0.068),
      new T.Vector3(0, 0.334, 0.096),
      new T.Vector3(0, 0.312, 0.110),
    ], false, 'centripetal');

    // All aluminium pieces merged: round base + slender curved rod + twin yokes (1 DrawCall)
    const aluParts = [];
    aluParts.push({ geo: new T.CylinderGeometry(0.070, 0.078, 0.012, 24), matrix: makeMatrix(0, 0.006, 0, 0, 0, 0, 1, 1, 1) });
    aluParts.push({ geo: new T.TubeGeometry(stemCurve, 34, 0.0085, 8, false) });
    aluParts.push({ geo: unitCyl, matrix: rodBetween(hpToStand(0.103, -0.005, 0), hpToStand(0.112, -0.066, 0), 0.006) });
    aluParts.push({ geo: unitCyl, matrix: rodBetween(hpToStand(-0.103, -0.005, 0), hpToStand(-0.112, -0.066, 0), 0.006) });
    addDetail(standGrp, mergeGeos(aluParts), aluminumMat, false);

    // Matte charcoal arched headband (TorusGeometry half-arc)
    const headband = addDetail(
      standGrp,
      new T.TorusGeometry(0.102, 0.011, 8, 28, Math.PI),
      matteCharcoalMat,
      false
    );
    headband.position.copy(headCenter);
    headband.rotation.y = hpRy;

    // Left/right oval leather ear cups (instanced, 1 DrawCall)
    const cupGeo = new T.SphereGeometry(1, 14, 10);
    const cupMats = [
      makeMatrix(hpToStand(0.112, -0.095, 0).x, headCenter.y - 0.095, hpToStand(0.112, -0.095, 0).z, 0, hpRy, 0, 0.028, 0.058, 0.046),
      makeMatrix(hpToStand(-0.112, -0.095, 0).x, headCenter.y - 0.095, hpToStand(-0.112, -0.095, 0).z, 0, hpRy, 0, 0.028, 0.058, 0.046),
    ];
    ctx.addInstanced(standGrp, cupGeo, leatherMat, cupMats, { pick: false, cast: false });

    // 2.4 Tilted smoked-glass holographic desk clock at (0.40, 0.764, -1.36), leaning back 12°
    const clockGrp = new T.Group();
    clockGrp.position.set(0.40, 0.764, -1.36);
    clockGrp.rotation.x = -0.2094;
    deskGrp.add(clockGrp);

    const clockBody = addDetail(clockGrp, roundedBoxGeo(0.175, 0.125, 0.048, 0.012, 0.006), smokedGlassMat, false);
    clockBody.position.set(0, 0.066, 0);
    const clockFace = addDetail(clockGrp, new T.PlaneGeometry(0.145, 0.092), clockMat, false);
    clockFace.position.set(0, 0.066, 0.0248);

    // Pocket notebook: layered page block, rounded covers, spine and a brass pen.
    const book=new T.Group();
    book.position.set(-.756,.764,-1.101);
    book.rotation.y=-.15;
    deskGrp.add(book);
    const binding=new T.MeshStandardMaterial({color:0x45342c,roughness:.65});
    const covers=[.002,.026].map(y=>({geo:roundedBoxGeo(.213,.004,.143,.006,.001),matrix:makeMatrix(0,y,0,0,0,0,1,1,1)}));
    covers.push({geo:new T.CylinderGeometry(.014,.014,.142,12),matrix:makeMatrix(-.101,.014,0,Math.PI/2,0,0,1,1,1)});
    addDetail(book,mergeGeos(covers),binding,false);
    addDetail(book,roundedBoxGeo(.199,.020,.135,.003,.001),new T.MeshStandardMaterial({color:0xe9cfaa}),false).position.y=.014;
    const pen=new T.Group();
    book.add(pen);
    pen.position.set(.005,.033,.014);pen.rotation.y=.23;
    const barrel=addDetail(pen,new T.CylinderGeometry(.005,.005,.128,14),obsidian,false);
    barrel.rotation.z=Math.PI/2;
    const fittings=[-.065,-.052,.038,.06].map(x=>({geo:new T.CylinderGeometry(.0056,.0056,.003,14),matrix:makeMatrix(x,0,0,0,0,Math.PI/2,1,1,1)}));
    fittings.push({geo:unitBox,matrix:makeMatrix(-.039,.006,0,0,0,0,.044,.0018,.003)});
    addDetail(pen,mergeGeos(fittings),ctx.materials.get('gold-pin'),false);
    // 2.5 Matte white-glaze ceramic coffee cup at (-0.53, 0.764, -1.18)
    const cupGrp = new T.Group();
    cupGrp.position.set(-0.53, 0.764, -1.18);
    deskGrp.add(cupGrp);

    const cupProfile = [
      new T.Vector2(0.0, 0.0),
      new T.Vector2(0.029, 0.0),
      new T.Vector2(0.033, 0.008),
      new T.Vector2(0.040, 0.050),
      new T.Vector2(0.043, 0.086),
      new T.Vector2(0.043, 0.090),
      new T.Vector2(0.0405, 0.090),
      new T.Vector2(0.0390, 0.085),
      new T.Vector2(0.0360, 0.050),
      new T.Vector2(0.0280, 0.014),
      new T.Vector2(0.0, 0.014),
    ];
    const cupBodyGeo = new T.LatheGeometry(cupProfile, 28);
    const cupHandleGeo = new T.TorusGeometry(0.027, 0.0065, 8, 20, Math.PI);
    const cupMergedGeo = mergeGeos([
      { geo: cupBodyGeo },
      { geo: cupHandleGeo, matrix: makeMatrix(0.039, 0.049, 0, 0, 0, -Math.PI / 2, 1, 1, 1) },
    ]);
    addDetail(cupGrp, cupMergedGeo, copperCupMat, false);

    const coffeeGeo = new T.CircleGeometry(0.0372, 24);
    coffeeGeo.rotateX(-Math.PI / 2);
    const coffeeMesh = addDetail(cupGrp, coffeeGeo, coffeeMat, false);
    coffeeMesh.position.set(0, 0.076, 0);

    // ════════════════════════════════════════════════════════════════════
    // 3. NB-05 NEO-TOKYO DESKTOP ORNAMENTS
    // ════════════════════════════════════════════════════════════════════

    // 3.1 Black ceramic holographic black pine bonsai at (-0.98, 0.764, -1.04) — fully clear of scope monitor!
    const bonsaiGrp = new T.Group();
    bonsaiGrp.position.set(-0.98, 0.764, -1.04);
    bonsaiGrp.rotation.y = 0.24;
    deskGrp.add(bonsaiGrp);

    // Matte black rectangular four-foot pot (body + 4 feet merged, pickable ornament proxy)
    const potParts = [
      { geo: roundedBoxGeo(0.24, 0.078, 0.15, 0.016, 0.008), matrix: makeMatrix(0, 0.054, 0, 0, 0, 0, 1, 1, 1) },
    ];
    const footXY = [[-0.090, -0.050], [0.090, -0.050], [-0.090, 0.050], [0.090, 0.050]];
    for (let fi = 0; fi < 4; fi++) {
      potParts.push({
        geo: unitBox,
        matrix: makeMatrix(footXY[fi][0], 0.0085, footXY[fi][1], 0, 0, 0, 0.034, 0.017, 0.034),
      });
    }
    ctx.addSolid(bonsaiGrp, mergeGeos(potParts), pinePotMat, 0, 0, 0, {
      pick: true, interact: 'ornaments', cast: false, receive: true,
    });

    // Dark soil layer
    const soilMesh = addDetail(bonsaiGrp, roundedBoxGeo(0.208, 0.013, 0.122, 0.01, 0.003), soilMat, false);
    soilMesh.position.set(0, 0.0845, 0);

    // S-shaped trunk (CatmullRomCurve3 → TubeGeometry, tapered ring-by-ring)
    const trunkCurve = new T.CatmullRomCurve3([
      new T.Vector3(0.005, 0.082, 0.000),
      new T.Vector3(-0.040, 0.132, 0.012),
      new T.Vector3(0.024, 0.184, -0.014),
      new T.Vector3(0.074, 0.236, 0.010),
      new T.Vector3(0.040, 0.296, 0.018),
      new T.Vector3(-0.046, 0.330, 0.000),
      new T.Vector3(-0.077, 0.382, -0.016),
      new T.Vector3(-0.020, 0.422, 0.000),
      new T.Vector3(0.052, 0.438, 0.008),
    ], false, 'centripetal');

    const TRUNK_SEG = 42;
    const TRUNK_RAD = 7;
    const trunkGeo = new T.TubeGeometry(trunkCurve, TRUNK_SEG, 1, TRUNK_RAD, false);
    {
      const pos = trunkGeo.attributes.position;
      const c = new T.Vector3();
      const radiusAt = (s) => 0.0055 + 0.021 * Math.pow(1 - s, 1.2) + 0.008 * Math.exp(-s * 18);
      for (let i = 0; i <= TRUNK_SEG; i++) {
        const s = i / TRUNK_SEG;
        trunkCurve.getPointAt(s, c);
        const rad = radiusAt(s);
        for (let j = 0; j <= TRUNK_RAD; j++) {
          const idx = i * (TRUNK_RAD + 1) + j;
          pos.setXYZ(
            idx,
            c.x + (pos.getX(idx) - c.x) * rad,
            c.y + (pos.getY(idx) - c.y) * rad,
            c.z + (pos.getZ(idx) - c.z) * rad
          );
        }
      }
      pos.needsUpdate = true;
      trunkGeo.computeVertexNormals();
    }
    addDetail(bonsaiGrp, trunkGeo, pineBarkMat, false);

    // 5 pine-needle cloud pads → 5 × 16 = 80 instanced tufts in ONE InstancedMesh DrawCall
    const needleRand = makeRand(0x51f15e);
    const needleClouds = [
      { c: [-0.085, 0.392, -0.008], r: [0.078, 0.028, 0.066] },
      { c: [0.070, 0.440, 0.010], r: [0.072, 0.026, 0.060] },
      { c: [0.102, 0.302, 0.006], r: [0.082, 0.030, 0.070] },
      { c: [-0.035, 0.318, 0.016], r: [0.062, 0.024, 0.052] },
      { c: [0.010, 0.250, 0.024], r: [0.058, 0.024, 0.050] },
    ];
    const needleMats = [];
    const upVec = new T.Vector3(0, 1, 0);
    for (let ci = 0; ci < needleClouds.length; ci++) {
      const cloud = needleClouds[ci];
      for (let ti = 0; ti < 16; ti++) {
        const az = needleRand() * Math.PI * 2;
        const cosP = needleRand() * 2 - 1;
        const sinP = Math.sqrt(Math.max(0, 1 - cosP * cosP));
        const rr = Math.pow(needleRand(), 0.42);
        const ox = Math.cos(az) * sinP * rr * cloud.r[0];
        const oy = cosP * rr * cloud.r[1];
        const oz = Math.sin(az) * sinP * rr * cloud.r[2];
        const dir = new T.Vector3(
          ox / cloud.r[0] + (needleRand() - 0.5) * 0.55,
          oy / cloud.r[1] + 0.55 + (needleRand() - 0.3) * 0.35,
          oz / cloud.r[2] + (needleRand() - 0.5) * 0.55
        ).normalize();
        const q = new T.Quaternion().setFromUnitVectors(upVec, dir);
        const s = 0.78 + needleRand() * 0.5;
        const m = new T.Matrix4();
        m.compose(
          new T.Vector3(
            cloud.c[0] + ox + dir.x * 0.010,
            cloud.c[1] + oy + dir.y * 0.010,
            cloud.c[2] + oz + dir.z * 0.010
          ),
          q,
          new T.Vector3(s, s * (0.86 + needleRand() * 0.3), s)
        );
        needleMats.push(m);
      }
    }
    ctx.addInstanced(bonsaiGrp, new T.ConeGeometry(0.014, 0.050, 5, 1), pineNeedleMat, needleMats, {
      pick: false, cast: false,
    });

    // Ultra-thin cyan holographic graduated scale rings (merged torus + tick marks per ring)
    function makeScaleRingGeo(radius, tickCount, tickLen) {
      const parts = [{ geo: new T.TorusGeometry(radius, 0.0020, 4, 72) }];
      for (let i = 0; i < tickCount; i++) {
        const a = (i / tickCount) * Math.PI * 2;
        const major = i % 6 === 0;
        const len = major ? tickLen * 1.5 : tickLen;
        parts.push({
          geo: unitBox,
          matrix: makeMatrix(
            Math.cos(a) * (radius + len * 0.42), Math.sin(a) * (radius + len * 0.42), 0,
            0, 0, a, len, major ? 0.0032 : 0.0020, 0.0020
          ),
        });
      }
      return mergeGeos(parts);
    }

    const ringPivotA = new T.Group();
    ringPivotA.position.set(0.004, 0.172, 0.006);
    bonsaiGrp.add(ringPivotA);
    const ringMeshA = addDetail(ringPivotA, makeScaleRingGeo(0.150, 42, 0.014), holoCyanMat, false);
    ringMeshA.rotation.set(Math.PI / 2 + 0.17, 0, 0.14);

    const ringPivotB = new T.Group();
    ringPivotB.position.set(0.012, 0.258, 0.004);
    ringPivotB.rotation.y = 0.6;
    bonsaiGrp.add(ringPivotB);
    const ringMeshB = addDetail(ringPivotB, makeScaleRingGeo(0.122, 36, 0.012), holoCyanMat, false);
    ringMeshB.rotation.set(Math.PI / 2 - 0.22, 0, -0.18);

    // 3.2 Burnt-cedar split indigo noren on the right concrete wall (2.24, 1.88, -1.34), facing -X (visible from 01)
    const norenGrp = new T.Group();
    norenGrp.position.set(2.24, 1.84, -1.36);
    norenGrp.rotation.y = -Math.PI / 2; // local +Z → world -X (faces interior)
    ctx.scene.add(norenGrp);

    // Burnt cedar horizontal rod (cylinder rotated to local X axis)
    const rodGeo = new T.CylinderGeometry(0.023, 0.023, 1.08, 14, 1);
    rodGeo.rotateZ(Math.PI / 2);
    const rodMesh = addDetail(norenGrp, rodGeo, burntCedarMat, false);
    rodMesh.position.set(0, 0.525, 0.032);

    // Dark iron brackets + rivets + rod finials merged into one mesh
    const ironParts = [];
    const bracketX = [-0.43, 0.43];
    for (let bi = 0; bi < 2; bi++) {
      const bx = bracketX[bi];
      ironParts.push({ geo: unitBox, matrix: makeMatrix(bx, 0.525, -0.014, 0, 0, 0, 0.030, 0.150, 0.012) });
      ironParts.push({ geo: unitBox, matrix: makeMatrix(bx, 0.525, 0.010, 0, 0, 0, 0.028, 0.024, 0.066) });
      ironParts.push({ geo: unitCyl, matrix: makeMatrix(bx, 0.572, -0.006, Math.PI / 2, 0, 0, 0.008, 0.012, 0.008) });
      ironParts.push({ geo: unitCyl, matrix: makeMatrix(bx, 0.478, -0.006, Math.PI / 2, 0, 0, 0.008, 0.012, 0.008) });
    }
    // Rod end finials
    ironParts.push({ geo: unitCyl, matrix: makeMatrix(-0.552, 0.525, 0.032, 0, 0, Math.PI / 2, 0.029, 0.026, 0.029) });
    ironParts.push({ geo: unitCyl, matrix: makeMatrix(0.552, 0.525, 0.032, 0, 0, Math.PI / 2, 0.029, 0.026, 0.029) });
    addDetail(norenGrp, mergeGeos(ironParts), darkIronMat, false);

    // Two split indigo cloth panels (half of noren texture per panel, crest split across seam)
    function makeNorenPanel(uOffset, phaseSeed) {
      const w = 0.445;
      const h = 0.84;
      const geo = new T.PlaneGeometry(w, h, 10, 12);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const u = uv.getX(i);
        const v = uv.getY(i);
        uv.setXY(i, u * 0.5 + uOffset, 0.10 + v * 0.84);
        const drop = (h * 0.5 - py) / h; // 0 at top rod → 1 at bottom hem
        const wave = Math.sin((px / w) * Math.PI * 5.0 + phaseSeed) * (0.004 + 0.010 * drop);
        const second = Math.sin(drop * 4.0 + px * 9.0 + phaseSeed) * 0.0035;
        pos.setZ(i, wave + second);
      }
      pos.needsUpdate = true;
      uv.needsUpdate = true;
      geo.computeVertexNormals();
      return geo;
    }

    const panelGeoLeft = makeNorenPanel(0.0, 0.0);
    const panelGeoRight = makeNorenPanel(0.5, 1.4);
    const panelPivotL = new T.Group();
    panelPivotL.position.set(-0.233, 0.50, 0.036);
    norenGrp.add(panelPivotL);
    const panelL = addDetail(panelPivotL, panelGeoLeft, norenClothMat, false);
    panelL.position.set(0, -0.42, 0);

    const panelPivotR = new T.Group();
    panelPivotR.position.set(0.233, 0.50, 0.036);
    norenGrp.add(panelPivotR);
    const panelR = addDetail(panelPivotR, panelGeoRight, norenClothMat, false);
    panelR.position.set(0, -0.42, 0);

    // 4 top loops wrapping the rod (instanced torus, 1 DrawCall)
    const loopGeo = new T.TorusGeometry(0.031, 0.0065, 6, 16);
    const loopMats = [-0.365, -0.122, 0.122, 0.365].map((lx) => (
      makeMatrix(lx, 0.525, 0.032, 0, Math.PI / 2, 0, 1, 1, 1)
    ));
    ctx.addInstanced(norenGrp, loopGeo, norenLoopMat, loopMats, { pick: false, cast: false });

    // 3.3 Miniature Man City holographic tactical pitch at (0.80, 0.764, -1.08)
    const pitchGrp = new T.Group();
    pitchGrp.position.set(0.80, 0.764, -1.08);
    pitchGrp.rotation.y = -0.14;
    deskGrp.add(pitchGrp);

    // Beveled brushed gray-aluminium base (pickable ornament proxy)
    ctx.addSolid(
      pitchGrp, roundedBoxGeo(0.30, 0.022, 0.20, 0.016, 0.006), aluminumMat,
      0, 0.011, 0, { pick: true, interact: 'ornaments', cast: false, receive: true }
    );

    // Slightly floating tilted smoked-glass tactical board
    const boardGrp = new T.Group();
    boardGrp.position.set(0, 0.094, -0.012);
    boardGrp.rotation.x = -1.08; // ~62° from vertical → ~28° above horizontal, facing seated user
    pitchGrp.add(boardGrp);

    const boardGlass = addDetail(boardGrp, roundedBoxGeo(0.26, 0.162, 0.012, 0.012, 0.003), smokedGlassMat, false);
    boardGlass.position.set(0, 0, 0);

    const pitchPlane = addDetail(boardGrp, new T.PlaneGeometry(0.246, 0.1525), pitchMat, false);
    pitchPlane.position.set(0, 0, 0.0068);

    // Thin cyan holographic edge-light frame (4 bars in one InstancedMesh DrawCall)
    const frameMats = [
      makeMatrix(0, 0.0735, 0.0074, 0, 0, 0, 0.252, 0.0022, 0.0022),
      makeMatrix(0, -0.0735, 0.0074, 0, 0, 0, 0.252, 0.0022, 0.0022),
      makeMatrix(0.1235, 0, 0.0074, 0, 0, 0, 0.0022, 0.148, 0.0022),
      makeMatrix(-0.1235, 0, 0.0074, 0, 0, 0, 0.0022, 0.148, 0.0022),
    ];
    ctx.addInstanced(boardGrp, unitBox, holoCyanMat, frameMats, { pick: false, cast: false });

    // Slowly pulsing tactical player nodes (11 instances, per-instance cyan/amber colour, 1 DrawCall)
    const nodePixels = [
      [56, 160], [134, 90], [126, 160], [134, 230],
      [216, 126], [216, 194],
      [312, 56], [318, 128], [318, 196], [312, 266],
      [414, 156],
    ];
    const nodeMats = [];
    for (let ni = 0; ni < nodePixels.length; ni++) {
      const nx = (nodePixels[ni][0] / 512 - 0.5) * 0.246;
      const ny = (0.5 - nodePixels[ni][1] / 320) * 0.1525;
      nodeMats.push(makeMatrix(nx, ny, 0.0080, 0, 0, 0, 1, 1, 0.45));
    }
    const nodeMesh = ctx.addInstanced(
      boardGrp, new T.SphereGeometry(0.0047, 8, 6), pitchNodeMat, nodeMats,
      { pick: false, cast: false }
    );
    if (nodeMesh) {
      const cyanCol = new T.Color(0x3cf2e6);
      const amberCol = new T.Color(0xffaa2c);
      for (let ni = 0; ni < nodePixels.length; ni++) {
        const attack = ni === 7 || ni === 9 || ni === 10;
        nodeMesh.setColorAt(ni, attack ? amberCol : cyanCol);
      }
      if (nodeMesh.instanceColor) nodeMesh.instanceColor.needsUpdate = true;
    }

    // ════════════════════════════════════════════════════════════════════
    // 4. INTERACTION REGISTRATION
    // ════════════════════════════════════════════════════════════════════
    ctx.addInteractive({
      key: 'terminal',
      code: 'SYS // 01',
      title: '多屏代码与随笔解码桌',
      desc: '超宽手稿终端与竖屏示波器组成双屏解码工位：胡桃木工作台、65% 机械键盘、双连杆弹簧台灯与黑胶监听耳机；可切换随笔手稿或坐下近看屏幕。',
      anchor: deskGrp.localToWorld(new T.Vector3(-0.06, 1.48, -1.52)),
      station: 1,
      actions: [
        { label: '切换下一篇手稿', id: 'cycle-essay' },
        { label: '坐下看屏', id: 'toggle-sit' },
      ],
      onAction: function (id) {
        if (id === 'cycle-essay') ctx.actions.cycleEssay();
        else if (id === 'toggle-sit') ctx.actions.toggleSit();
      },
    });

    ctx.addInteractive({
      key: 'ornaments',
      code: 'ART // 02',
      title: '新东京案头三器 · 黑松 / 暖帘 / 战术沙盘',
      desc: '黑陶双全息环黑松盆景、烧杉木靛蓝暖帘与曼城 3-2-4-1 全息微缩沙盘，连接古都手作与绿茵秩序。',
      anchor: deskGrp.localToWorld(new T.Vector3(0.76, 1.16, -1.08)),
      station: 1,
      actions: [
        { label: '去主站曼城战术板 ↗', href: './index.html' },
        { label: '坐下近看桌面', id: 'toggle-sit' },
      ],
      onAction: function (id) {
        if (id === 'toggle-sit') ctx.actions.toggleSit();
      },
    });

    // ════════════════════════════════════════════════════════════════════
    // 5. SINGLE ANIMATION CALLBACK (frozen static when dt === 0)
    // ════════════════════════════════════════════════════════════════════
    let animT = 0;
    let ringAngleA = 0;
    let ringAngleB = 0;
    ctx.animateCallbacks.push(function (t, dt, st) {
      if (!(dt > 0)) return;
      animT += dt;

      // Bonsai holographic scale rings: slow counter-rotation
      ringAngleA += dt * 0.22;
      ringAngleB -= dt * 0.15;
      ringPivotA.rotation.y = ringAngleA;
      ringPivotB.rotation.y = 0.6 + ringAngleB;

      // Indigo noren panels: gentle breathing sway around top hanging rod
      panelPivotL.rotation.x = -0.024 + Math.sin(animT * 1.10) * 0.020 + Math.sin(animT * 2.30 + 0.7) * 0.006;
      panelPivotL.rotation.z = Math.sin(animT * 0.72 + 0.4) * 0.010;
      panelPivotR.rotation.x = -0.024 + Math.sin(animT * 1.10 + 0.9) * 0.020 + Math.sin(animT * 2.00 + 1.9) * 0.006;
      panelPivotR.rotation.z = Math.sin(animT * 0.68 + 1.7) * 0.010;

      // Holographic accent pulse: bonsai rings, pitch edge frame, tactical nodes
      const holoPulse = 0.5 + 0.5 * Math.sin(animT * 1.45);
      holoCyanMat.opacity = 0.74 + 0.14 * holoPulse;
      const nodePulse = 0.5 + 0.5 * Math.sin(animT * 2.05);
      pitchNodeMat.opacity = 0.62 + 0.34 * nodePulse;
    });

    return { name: 'desk', drawCallBudget: 45 };
  }

  window.CyberRoomParts = window.CyberRoomParts || {};
  window.CyberRoomParts.desk = buildDesk;
})();
