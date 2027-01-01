/**
 * Neo-Tokyo Cyberpunk Room 07 — Batch R4: Cutaway Acoustic-Electric Guitar,
 * A-Frame Stand, Dual-Amber Vacuum Tube Amp, Cyan Overdrive Pedal & Cable (NB-04)
 * Three.js r188. Zero-build classic IIFE (100% file:// compatible).
 * Registers window.CyberRoomParts.guitar = buildGuitar.
 *
 * DrawCall budget: 28 mesh / instanced-mesh draws in the main pass (<= 30 hard cap).
 * Palette lock: ink / walnut / rosewood + spruce + electric cyan #3cf2e6
 * + dual warm amber #ffaa2c tubes — zero purple / pink.
 */
(function () {
  'use strict';

  const T = window.THREE;
  if (!T) return;

  function buildGuitar(ctx) {
    if (!ctx) return null;
    const T = ctx.T || window.THREE;
    if (!T) return null;

    const state = ctx.state || {};
    const P = (key, factory) => ctx.materials.get(key, factory);
    const TX = (key, factory) => ctx.textures.get(key, factory);

    // ── Shared / local textures ─────────────────────────────────────────────
    const baseWood = TX('spruce-wood', (t, c) => c.makeSpruceWoodTexture(t));
    const fabricTex = TX('fabric', (t, c) => c.makeFabricTexture(t));
    const metalRough = TX('brushed-metal-rough', (t, c) => c.makeBrushedMetalRoughness(t));

    const walnutTex = TX('guitar-walnut-tex', (t) => {
      const tex = baseWood.clone();
      tex.wrapS = tex.wrapT = t.RepeatWrapping;
      tex.repeat.set(2.4, 2.4);
      tex.needsUpdate = true;
      return tex;
    });

    function makeTolexTexture(t) {
      const cv = document.createElement('canvas');
      cv.width = 128;
      cv.height = 128;
      const g = cv.getContext('2d');
      g.fillStyle = '#15171c';
      g.fillRect(0, 0, 128, 128);
      let s = 0x71a3c9;
      const rand = () => {
        s = (Math.imul(1664525, s) + 1013904223) >>> 0;
        return s / 4294967296;
      };
      for (let i = 0; i < 1400; i++) {
        const x = rand() * 128;
        const y = rand() * 128;
        const rx = 0.8 + rand() * 1.5;
        const ry = 0.6 + rand() * 1.2;
        const shade = 14 + Math.floor(rand() * 22);
        g.fillStyle = `rgb(${shade},${shade + 1},${shade + 4})`;
        g.beginPath();
        g.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        g.fill();
        if (rand() > 0.72) {
          g.fillStyle = 'rgba(92, 98, 108, 0.28)';
          g.fillRect(x - 0.8, y - 0.8, 1.6, 1.2);
        }
      }
      const tex = new t.CanvasTexture(cv);
      tex.wrapS = tex.wrapT = t.RepeatWrapping;
      tex.repeat.set(24, 24);
      tex.colorSpace = t.SRGBColorSpace;
      return tex;
    }
    const tolexTex = TX('guitar-amp-tolex-tex', (t) => makeTolexTexture(t));

    // ── Materials ───────────────────────────────────────────────────────────
    const spruceMat = P('spruce', () => new T.MeshStandardMaterial({
      map: baseWood, roughness: 0.42, metalness: 0.04,
    }));
    const walnutMat = P('guitar-walnut', () => new T.MeshStandardMaterial({
      map: walnutTex, color: 0x6a4a36, roughness: 0.46, metalness: 0.04,
    }));
    const rosewoodMat = P('guitar-rosewood', () => new T.MeshStandardMaterial({
      map: walnutTex, color: 0x3b2519, roughness: 0.58, metalness: 0.02,
    }));
    const rosetteMat = P('guitar-soundhole-rosette', () => new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.56, metalness: 0.08,
    }));
    const boneMat = P('guitar-bone', () => new T.MeshStandardMaterial({
      color: 0xece4d2, roughness: 0.36, metalness: 0.03,
    }));
    const pearlMat = P('guitar-pearl-dot', () => new T.MeshStandardMaterial({
      color: 0xf1ede2, roughness: 0.28, metalness: 0.22,
    }));
    const nickelMat = P('guitar-nickel', () => new T.MeshStandardMaterial({
      color: 0xc8d1da, roughness: 0.22, metalness: 0.95,
    }));
    const gunmetalMat = P('guitar-gunmetal', () => new T.MeshStandardMaterial({
      color: 0x30363e, roughness: 0.48, metalness: 0.82,
    }));
    const standMetalMat = P('guitar-stand-metal', () => new T.MeshStandardMaterial({
      color: 0x0c1015, roughness: 0.44, metalness: 0.76,
    }));
    const rubberMat = P('guitar-rubber', () => new T.MeshStandardMaterial({
      color: 0x050607, roughness: 0.94, metalness: 0.02,
    }));
    const eqPanelMat = P('guitar-eq-panel', () => new T.MeshStandardMaterial({
      color: 0x07090c, roughness: 0.44, metalness: 0.42,
    }));
    const tolexMat = P('guitar-amp-tolex', () => new T.MeshStandardMaterial({
      map: tolexTex, bumpMap: tolexTex, bumpScale: 0.008,
      color: 0xffffff, roughness: 0.84, metalness: 0.08,
    }));
    const grilleMat = P('guitar-amp-grille-fabric', () => new T.MeshStandardMaterial({
      map: fabricTex, color: 0x565d66, roughness: 0.90, metalness: 0.04,
    }));
    const ampMetalMat = P('guitar-amp-aluminium', () => new T.MeshStandardMaterial({
      color: 0x929ca7, roughness: 0.30, metalness: 0.86, roughnessMap: metalRough,
    }));
    const windowTrimMat = P('guitar-amp-window-trim', () => new T.MeshStandardMaterial({
      color: 0x181d25, roughness: 0.40, metalness: 0.74,
    }));
    const glassMat = P('guitar-amp-tube-glass', () => new T.MeshPhysicalMaterial({
      color: 0xb8e1f0, roughness: 0.06, metalness: 0.0,
      transparent: true, opacity: 0.23, depthWrite: false,
      clearcoat: 1.0, clearcoatRoughness: 0.05, side: T.DoubleSide,
    }));
    const filamentMat = P('guitar-amp-filament', () => new T.MeshBasicMaterial({
      color: 0xffaa2c, toneMapped: false,
    }));
    const pedalBodyMat = P('guitar-pedal-body', () => new T.MeshStandardMaterial({
      color: 0x0b0e13, roughness: 0.38, metalness: 0.74,
    }));
    const chromeMat = P('guitar-pedal-chrome', () => new T.MeshStandardMaterial({
      color: 0xcfd6dd, roughness: 0.16, metalness: 0.96,
    }));
    const pedalKnobMat = P('guitar-pedal-knob', () => new T.MeshStandardMaterial({
      color: 0x222831, roughness: 0.40, metalness: 0.82,
    }));
    const pedalLedMat = P('guitar-pedal-led', () => new T.MeshBasicMaterial({
      color: 0x3cf2e6, toneMapped: false,
    }));
    const cableMat = P('guitar-cable-rubber', () => new T.MeshStandardMaterial({
      color: 0x0c0e12, roughness: 0.62, metalness: 0.08,
    }));

    // ── Geometry helpers ────────────────────────────────────────────────────
    const unitBox = new T.BoxGeometry(1, 1, 1);
    const unitCyl = new T.CylinderGeometry(1, 1, 1, 10);
    const _dummy = new T.Object3D();
    const _v1 = new T.Vector3();
    const _v2 = new T.Vector3();
    const _q1 = new T.Quaternion();
    const UP = new T.Vector3(0, 1, 0);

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
      _q1.setFromUnitVectors(UP, _v1.normalize());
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

    // Merge { geo, matrix, color } parts into one single-material BufferGeometry (1 DrawCall).
    function mergeGeos(parts) {
      let hasColor = false;
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].color) hasColor = true;
      }
      const pos = [];
      const norm = [];
      const uv = [];
      const col = [];
      const white = new T.Color(0xffffff);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const src = p.geo;
        const g = src.index ? src.toNonIndexed() : src.clone();
        if (p.matrix) g.applyMatrix4(p.matrix);
        const pa = g.attributes.position;
        const na = g.attributes.normal;
        const ua = g.attributes.uv;
        const c = p.color || white;
        for (let j = 0; j < pa.count; j++) {
          pos.push(pa.getX(j), pa.getY(j), pa.getZ(j));
          if (na) norm.push(na.getX(j), na.getY(j), na.getZ(j));
          else norm.push(0, 1, 0);
          if (ua) uv.push(ua.getX(j), ua.getY(j));
          else uv.push(0, 0);
          if (hasColor) col.push(c.r, c.g, c.b);
        }
        g.dispose();
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      if (hasColor) geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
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
    // 0. GUITAR CORNER ROOT (stand at origin, amp right, pedal front)
    // ════════════════════════════════════════════════════════════════════════
    const guitarGrp = new T.Group();
    guitarGrp.name = 'guitar-corner';
    guitarGrp.position.set(1.43, 0, -1.12);
    guitarGrp.rotation.y = -0.53;
    ctx.scene.add(guitarGrp);

    const BODY_Y = 0.45;
    const NUT_Y = 1.225;
    const NECK_Y0 = NUT_Y - 0.56; // neck is exactly 0.56 m from body joint to nut
    const BRIDGE_Y = BODY_Y - 0.085;
    const SOUND_Y = BODY_Y + 0.115;
    const SCALE_L = 0.72;
    const GUITAR_DROP = -0.068; // settle the whole instrument in the low cradle, clear of station-04 frame top

    // ════════════════════════════════════════════════════════════════════════
    // 1. BLACK A-FRAME FOLDING GUITAR STAND (floor y = 0, static sibling)
    // ════════════════════════════════════════════════════════════════════════
    const standMetalMats = [];
    const footX = 0.235;
    const topX = 0.078;
    const topY = 0.735;
    const topZ = -0.082;
    standMetalMats.push(rodBetween(new T.Vector3(-footX, 0.014, -0.030), new T.Vector3(-topX, topY, topZ), 0.0095));
    standMetalMats.push(rodBetween(new T.Vector3(footX, 0.014, -0.030), new T.Vector3(topX, topY, topZ), 0.0095));
    standMetalMats.push(rodBetween(new T.Vector3(0, topY, topZ), new T.Vector3(0, 0.010, -0.285), 0.0105));
    standMetalMats.push(rodBetween(new T.Vector3(-topX, topY, topZ), new T.Vector3(topX, topY, topZ), 0.0090));
    // Forward neck yoke arms + yoke crossbar
    standMetalMats.push(rodBetween(new T.Vector3(-topX, topY, topZ), new T.Vector3(-0.044, 0.778, 0.000), 0.0075));
    standMetalMats.push(rodBetween(new T.Vector3(topX, topY, topZ), new T.Vector3(0.044, 0.778, 0.000), 0.0075));
    standMetalMats.push(rodBetween(new T.Vector3(-0.046, 0.778, 0.000), new T.Vector3(0.046, 0.778, 0.000), 0.0080));
    // Lower brace between front legs
    standMetalMats.push(rodBetween(new T.Vector3(-0.186, 0.240, -0.045), new T.Vector3(0.186, 0.240, -0.045), 0.0080));
    // Bottom cradle crossbar + angled forward fork arms
    standMetalMats.push(rodBetween(new T.Vector3(-0.118, 0.105, -0.060), new T.Vector3(0.118, 0.105, -0.060), 0.0085));
    standMetalMats.push(rodBetween(new T.Vector3(-0.118, 0.105, -0.060), new T.Vector3(-0.118, 0.132, 0.075), 0.0080));
    standMetalMats.push(rodBetween(new T.Vector3(0.118, 0.105, -0.060), new T.Vector3(0.118, 0.132, 0.075), 0.0080));
    ctx.addInstanced(guitarGrp, unitCyl, standMetalMat, standMetalMats, { pick: false, cast: false });

    // Rubber cradle pads, front lips and floor feet (Instanced, 1 DrawCall)
    const rubberMats = [
      makeMatrix(-0.118, 0.1415, 0.018, 0, 0, 0, 0.032, 0.022, 0.092),
      makeMatrix(0.118, 0.1415, 0.018, 0, 0, 0, 0.032, 0.022, 0.092),
      makeMatrix(-0.118, 0.1475, 0.074, 0, 0, 0, 0.032, 0.028, 0.014),
      makeMatrix(0.118, 0.1475, 0.074, 0, 0, 0, 0.032, 0.028, 0.014),
      makeMatrix(-footX, 0.008, -0.030, 0, 0, 0, 0.050, 0.016, 0.070),
      makeMatrix(footX, 0.008, -0.030, 0, 0, 0, 0.050, 0.016, 0.070),
      makeMatrix(0, 0.008, -0.285, 0, 0, 0, 0.055, 0.016, 0.062),
    ];
    ctx.addInstanced(guitarGrp, unitBox, rubberMat, rubberMats, { pick: false, cast: false });

    // ════════════════════════════════════════════════════════════════════════
    // 2. SINGLE-CUTAWAY ACOUSTIC-ELECTRIC GUITAR (vibrating unit)
    // ════════════════════════════════════════════════════════════════════════
    const guitarUnit = new T.Group();
    guitarUnit.name = 'guitar-acoustic-unit';
    guitarUnit.position.y = GUITAR_DROP;
    guitarGrp.add(guitarUnit);

    // 2.1 True cutaway body outline (Shape + ExtrudeGeometry, beveled, 1 DrawCall)
    function makeBodyShape(k) {
      const s = new T.Shape();
      s.moveTo(0, -0.250 * k);
      // Lower bout, treble side
      s.bezierCurveTo(0.112 * k, -0.250 * k, 0.198 * k, -0.205 * k, 0.198 * k, -0.138 * k);
      s.bezierCurveTo(0.198 * k, -0.080 * k, 0.164 * k, -0.052 * k, 0.138 * k, -0.014 * k);
      // Waist -> upper bout shoulder
      s.bezierCurveTo(0.132 * k, 0.012 * k, 0.142 * k, 0.042 * k, 0.156 * k, 0.066 * k);
      // Smooth cutaway scoop sweeping into the neck heel
      s.bezierCurveTo(0.164 * k, 0.090 * k, 0.150 * k, 0.116 * k, 0.118 * k, 0.130 * k);
      s.bezierCurveTo(0.092 * k, 0.144 * k, 0.076 * k, 0.168 * k, 0.074 * k, 0.194 * k);
      s.bezierCurveTo(0.073 * k, 0.210 * k, 0.072 * k, 0.224 * k, 0.066 * k, 0.236 * k);
      // Top edge across neck joint
      s.lineTo(-0.066 * k, 0.240 * k);
      // Bass upper bout shoulder
      s.bezierCurveTo(-0.105 * k, 0.252 * k, -0.150 * k, 0.225 * k, -0.168 * k, 0.170 * k);
      s.bezierCurveTo(-0.174 * k, 0.150 * k, -0.176 * k, 0.130 * k, -0.170 * k, 0.104 * k);
      s.bezierCurveTo(-0.154 * k, 0.064 * k, -0.138 * k, 0.040 * k, -0.136 * k, 0.000 * k);
      // Waist -> lower bout, bass side
      s.bezierCurveTo(-0.134 * k, -0.042 * k, -0.198 * k, -0.078 * k, -0.198 * k, -0.140 * k);
      s.bezierCurveTo(-0.198 * k, -0.206 * k, -0.108 * k, -0.250 * k, 0, -0.250 * k);
      return s;
    }

    const bodyGeo = new T.ExtrudeGeometry(makeBodyShape(1), {
      depth: 0.092,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 3,
      curveSegments: 18,
      steps: 1,
    });
    bodyGeo.translate(0, 0, -0.046);
    ctx.addSolid(guitarUnit, bodyGeo, walnutMat, 0, BODY_Y, 0, {
      pick: true, interact: 'guitar', cast: true, receive: true,
    });

    // 2.2 Spruce top soundboard, slightly inset to leave a dark walnut rim (1 DrawCall)
    const topGeo = new T.ShapeGeometry(makeBodyShape(0.984), 18);
    {
      topGeo.computeBoundingBox();
      const bb = topGeo.boundingBox;
      const pos = topGeo.attributes.position;
      const uv = topGeo.attributes.uv;
      const dx = Math.max(1e-5, bb.max.x - bb.min.x);
      const dy = Math.max(1e-5, bb.max.y - bb.min.y);
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (pos.getY(i) - bb.min.y) / dy, (pos.getX(i) - bb.min.x) / dx);
      }
      uv.needsUpdate = true;
    }
    const soundboard = new T.MeshPhysicalMaterial({
      map:ctx.walnut, color:new T.Color(1.9,1.58,1.07),roughness:.38,clearcoat:.62,clearcoatRoughness:.25
    });
    const topMesh = addDetail(guitarUnit, topGeo, soundboard, false);
    topMesh.position.set(0, BODY_Y, 0.0530);

    // 2.3 Soundhole + double rosette rings, merged with vertex colours (1 DrawCall)
    const holeColor = new T.Color(0x030405);
    const creamColor = new T.Color(0xd8c7a4);
    const amberWoodColor = new T.Color(0xc98a3b);
    const rosetteParts = [
      {
        geo: new T.CircleGeometry(0.047, 36),
        matrix: makeMatrix(0, SOUND_Y, 0.0532, 0, 0, 0, 1, 1, 1),
        color: holeColor,
      },
      {
        geo: new T.RingGeometry(0.0505, 0.0535, 48),
        matrix: makeMatrix(0, SOUND_Y, 0.0537, 0, 0, 0, 1, 1, 1),
        color: creamColor,
      },
      {
        geo: new T.RingGeometry(0.0560, 0.0590, 48),
        matrix: makeMatrix(0, SOUND_Y, 0.0537, 0, 0, 0, 1, 1, 1),
        color: amberWoodColor,
      },
    ];
    addDetail(guitarUnit, mergeGeos(rosetteParts), rosetteMat, false);

    // Tortoiseshell guard with an arc following the rosette.
    const guard = new T.Shape();
    guard.moveTo(.065, SOUND_Y + .012);
    guard.bezierCurveTo(.13,SOUND_Y-.014, .128, BODY_Y-.038, .084, BODY_Y-.043);
    guard.quadraticCurveTo(.037, BODY_Y-.04,.028, SOUND_Y-.061);
    guard.quadraticCurveTo(.072, SOUND_Y-.037,.065, SOUND_Y+.012);
    addDetail(guitarUnit, new T.ShapeGeometry(guard), new T.MeshStandardMaterial({
      color:0x35120c, map:baseWood, roughness:.19
    }),false).position.z=.054;
    const binding = makeBodyShape(.969).getPoints(14).map(p=>new T.Vector3(p.x,p.y+BODY_Y,.0536));
    addDetail(guitarUnit, new T.TubeGeometry(new T.CatmullRomCurve3(binding,true),148,.0017,5,true),boneMat,false);

    // 2.4 Winged rosewood bridge (1 DrawCall)
    const bridgeParts = [
      { geo: roundedBoxGeo(0.100, 0.022, 0.011, 0.007, 0.0025), matrix: makeMatrix(0, BRIDGE_Y, 0.0565, 0, 0, 0, 1, 1, 1) },
      { geo: roundedBoxGeo(0.040, 0.012, 0.008, 0.005, 0.002), matrix: makeMatrix(-0.064, BRIDGE_Y + 0.002, 0.0560, 0, 0, 0.06, 1, 1, 1) },
      { geo: roundedBoxGeo(0.040, 0.012, 0.008, 0.005, 0.002), matrix: makeMatrix(0.064, BRIDGE_Y + 0.002, 0.0560, 0, 0, -0.06, 1, 1, 1) },
    ];
    addDetail(guitarUnit, mergeGeos(bridgeParts), rosewoodMat, false);

    // 2.5 Six white bridge pins (Instanced, 1 DrawCall)
    const pinX = [-0.0275, -0.0165, -0.0055, 0.0055, 0.0165, 0.0275];
    const pinMats = [];
    for (let i = 0; i < 6; i++) {
      pinMats.push(makeMatrix(pinX[i], BRIDGE_Y - 0.004, 0.0640, Math.PI / 2, 0, 0, 0.0040, 0.009, 0.0040));
    }
    ctx.addInstanced(guitarUnit, unitCyl, boneMat, pinMats, { pick: false, cast: false });

    // 2.6 Bone saddle + nut (Instanced, 1 DrawCall)
    const boneMats = [
      makeMatrix(0, BRIDGE_Y + 0.006, 0.0630, 0, 0, 0, 0.086, 0.0055, 0.0055),
      makeMatrix(0, NUT_Y, 0.0640, 0, 0, 0, 0.047, 0.0070, 0.0070),
    ];
    ctx.addInstanced(guitarUnit, unitBox, boneMat, boneMats, { pick: false, cast: false });

    // 2.7 Embedded dark pickup EQ panel on the upper bass shoulder side (1 DrawCall)
    const eqPanel = addDetail(guitarUnit, roundedBoxGeo(0.008, 0.028, 0.060, 0.004, 0.0015), eqPanelMat, false);
    eqPanel.position.set(-0.171, 0.582, 0);

    // 2.8 Tapered rosewood neck + fretboard + rear-tilted headstock (merged, 1 DrawCall)
    function taperedBoardGeo(wBottom, wTop, yBottom, yTop, depth, bevel, zBase) {
      const shape = new T.Shape();
      shape.moveTo(-wBottom / 2, yBottom);
      shape.lineTo(wBottom / 2, yBottom);
      shape.lineTo(wTop / 2, yTop);
      shape.lineTo(-wTop / 2, yTop);
      shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, {
        depth: depth,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        steps: 1,
      });
      geo.translate(0, 0, zBase);
      return geo;
    }

    const neckGeo = taperedBoardGeo(0.058, 0.044, NECK_Y0, NUT_Y, 0.038, 0.003, 0.011);
    const fretboardGeo = taperedBoardGeo(0.060, 0.046, NECK_Y0, NUT_Y, 0.007, 0.0015, 0.052);

    const headM = new T.Matrix4()
      .makeTranslation(0, NUT_Y, 0.045)
      .multiply(new T.Matrix4().makeRotationX(-0.22));
    const headShape = new T.Shape();
    headShape.moveTo(-0.022, 0);
    headShape.lineTo(0.022, 0);
    headShape.quadraticCurveTo(0.033, 0.024, 0.040, 0.050);
    headShape.lineTo(0.040, 0.108);
    headShape.quadraticCurveTo(0.038, 0.150, 0.0, 0.166);
    headShape.quadraticCurveTo(-0.038, 0.150, -0.040, 0.108);
    headShape.lineTo(-0.040, 0.050);
    headShape.quadraticCurveTo(-0.033, 0.024, -0.022, 0);
    const headGeo = new T.ExtrudeGeometry(headShape, {
      depth: 0.020,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
      curveSegments: 12,
      steps: 1,
    });
    headGeo.translate(0, 0, -0.010);
    headGeo.applyMatrix4(headM);

    addDetail(guitarUnit, mergeGeos([
      { geo: neckGeo },
      { geo: fretboardGeo },
      { geo: headGeo },
    ]), rosewoodMat, true);

    // 2.9 Twenty silver frets (Instanced, 1 DrawCall)
    function fretY(n) {
      return NUT_Y - SCALE_L * (1 - Math.pow(2, -n / 12));
    }
    function boardHalfWidth(y) {
      const t = Math.max(0, Math.min(1, (NUT_Y - y) / 0.56));
      return 0.023 + t * 0.007;
    }
    const fretMats = [];
    for (let n = 1; n <= 20; n++) {
      const fy = fretY(n);
      const fw = 2 * boardHalfWidth(fy) * 0.992;
      fretMats.push(makeMatrix(0, fy, 0.0610, 0, 0, 0, fw, 0.0030, 0.0040));
    }
    ctx.addInstanced(guitarUnit, unitBox, nickelMat, fretMats, { pick: false, cast: false });

    // 2.10 Five pearl fretboard markers: frets 3, 5, 7, 9, 12 (Instanced, 1 DrawCall)
    const markerFrets = [3, 5, 7, 9, 12];
    const markerMats = [];
    for (let i = 0; i < markerFrets.length; i++) {
      const n = markerFrets[i];
      const my = NUT_Y - SCALE_L * (1 - Math.pow(2, -(n - 0.5) / 12));
      markerMats.push(makeMatrix(0, my, 0.0611, 0, 0, 0, 0.0034, 0.0034, 1));
    }
    ctx.addInstanced(guitarUnit, new T.CircleGeometry(1, 12), pearlMat, markerMats, { pick: false, cast: false });

    // 2.11 Six tensioned steel strings, thick low-E to thin high-E (Instanced, 1 DrawCall)
    const stringRadii = [0.0022, 0.0018, 0.0015, 0.0012, 0.0010, 0.0008];
    const stringBases = [];
    const stringMats = [];
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const xb = pinX[i];
      const xn = -0.018 + t * 0.036;
      const a = new T.Vector3(xb, BRIDGE_Y + 0.009, 0.0662);
      const b = new T.Vector3(xn, NUT_Y + 0.0035, 0.0664);
      const dir = new T.Vector3().subVectors(b, a);
      const len = dir.length();
      dir.normalize();
      const mid = new T.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const quat = new T.Quaternion().setFromUnitVectors(UP, dir);
      const scl = new T.Vector3(stringRadii[i], len, stringRadii[i]);
      const m = new T.Matrix4();
      m.compose(mid, quat, scl);
      stringMats.push(m);
      stringBases.push({ matrix: m.clone(), pos: mid.clone(), quat: quat.clone(), scale: scl.clone() });
    }
    const stringsMesh = ctx.addInstanced(guitarUnit, unitCyl, nickelMat, stringMats, { pick: false, cast: false });

    // 2.12 3+3 matte gunmetal tuner buttons + 3 EQ micro knobs (ONE InstancedMesh, 1 DrawCall)
    const spindles = [];
    for (const side of [-1,1]) {
      for (let i=0; i<3; i++) {
        const post = new T.Vector3(side*.024,.045+.04*i,.019).applyMatrix4(headM);
        const nut = new T.Vector3(side*(.018-.0072*i),NUT_Y,.0664);
        spindles.push(rodBetween(nut,post,.00086));
        spindles.push(headM.clone().multiply(makeMatrix(side*.024,.045+.04*i,.016,Math.PI/2,0,0,.006,.014,.006)));
      }
    }
    ctx.addInstanced(guitarUnit,unitCyl,nickelMat,spindles,{pick:false,cast:false});
    ctx.addInstanced(guitarUnit,new T.CircleGeometry(.004,12),pearlMat,[
      headM.clone().multiply(makeMatrix(0,.132,.013,0,0,0,1,1,1))
    ],{pick:false,cast:false});
    const tunerMats = [];
    for (let side = -1; side <= 1; side += 2) {
      for (let k = 0; k < 3; k++) {
        const local = makeMatrix(side * 0.052, 0.045 + k * 0.040, 0.005, 0, 0, Math.PI / 2, 0.010, 0.024, 0.010);
        tunerMats.push(headM.clone().multiply(local));
      }
    }
    for (let k = 0; k < 3; k++) {
      tunerMats.push(makeMatrix(-0.1785, 0.582, (k - 1) * 0.018, 0, 0, Math.PI / 2, 0.0042, 0.007, 0.0042));
    }
    ctx.addInstanced(guitarUnit, unitCyl, gunmetalMat, tunerMats, { pick: false, cast: false });

    // ════════════════════════════════════════════════════════════════════════
    // 3. DUAL-AMBER VACUUM-TUBE MONITOR AMP (right of guitar: 0.46, 0, -0.10)
    // ════════════════════════════════════════════════════════════════════════
    const ampGrp = new T.Group();
    ampGrp.name = 'guitar-tube-amp';
    ampGrp.position.set(0.46, 0, -0.10);
    guitarGrp.add(ampGrp);

    // 3.1 Matte tolex cabinet + arched top handle merged (pick proxy, 1 DrawCall)
    const handleGeo = new T.TorusGeometry(0.064, 0.010, 8, 20, Math.PI);
    const ampBodyGeo = mergeGeos([
      { geo: roundedBoxGeo(0.40, 0.36, 0.25, 0.028, 0.007), matrix: makeMatrix(0, 0.18, 0, 0, 0, 0, 1, 1, 1) },
      { geo: handleGeo, matrix: makeMatrix(0, 0.357, -0.035, 0, 0, 0, 1, 0.72, 1) },
    ]);
    ctx.addSolid(ampGrp, ampBodyGeo, tolexMat, 0, 0, 0, {
      pick: true, interact: 'guitar', cast: true, receive: true,
    });

    // 3.2 Eight metal corner protectors (Instanced, 1 DrawCall)
    const cornerGeo = roundedBoxGeo(0.034, 0.034, 0.034, 0.006, 0.002);
    const cornerMats = [];
    for (let ix = -1; ix <= 1; ix += 2) {
      for (let iy = 0; iy <= 1; iy++) {
        for (let iz = -1; iz <= 1; iz += 2) {
          cornerMats.push(makeMatrix(ix * 0.187, iy === 0 ? 0.017 : 0.343, iz * 0.109, 0, 0, 0, 1, 1, 1));
        }
      }
    }
    ctx.addInstanced(ampGrp, cornerGeo, ampMetalMat, cornerMats, { pick: false, cast: false });

    // 3.3 Recessed dark-grey woven fabric grille (1 DrawCall)
    const grille = addDetail(ampGrp, roundedBoxGeo(0.33, 0.18, 0.008, 0.012, 0.003), grilleMat, false);
    grille.position.set(0, 0.108, 0.1275);

    // Fret cloth, edge piping and four fixing screws.
    const fabric = document.createElement('canvas');
    fabric.width=512; fabric.height=256;
    const cloth=fabric.getContext('2d');
    cloth.fillStyle='#120f10';cloth.fillRect(0,0,512,256);
    for(let x=0;x<512;x+=4){
      cloth.fillStyle=x%8?'#7d6852':'#594d3f';cloth.fillRect(x,0,2,256);
    }
    for(let y=0;y<256;y+=4){
      cloth.fillStyle=y%8?'#2e2a25':'#38322a';cloth.fillRect(0,y,512,2);
    }
    const webbing=new T.CanvasTexture(fabric);
    webbing.colorSpace=T.SRGBColorSpace;
    webbing.anisotropy=4;
    const weave = addDetail(ampGrp,new T.PlaneGeometry(.319,.166),new T.MeshStandardMaterial({
      map:webbing,roughness:.83,bumpMap:webbing,bumpScale:.0009
    }),false);
    weave.position.set(0,.108,.132);
    const pins=[];
    for(const side of [-1,1]){
      pins.push(makeMatrix(0,.108+side*.084,.133,0,0,0,.32,.002,.002));
      pins.push(makeMatrix(side*.16,.108,.133,0,0,0,.002,.17,.002));
      for(const other of [-1,1])pins.push(makeMatrix(side*.153,.108+other*.077,.134,0,0,0,.006,.006,.002));
    }
    ctx.addInstanced(ampGrp,unitBox,ctx.materials.get('gold-pin'),pins,{cast:false});
    // 3.4 Brushed-aluminium top control plate (1 DrawCall)
    const panel = addDetail(ampGrp, roundedBoxGeo(0.33, 0.008, 0.074, 0.006, 0.002), ampMetalMat, false);
    panel.position.set(0, 0.364, 0.070);

    // 3.5 Five knobs + top input jack (Instanced, 1 DrawCall)
    const ampKnobMats = [];
    const knobX = [-0.112, -0.064, -0.016, 0.032, 0.080];
    for (let i = 0; i < knobX.length; i++) {
      ampKnobMats.push(makeMatrix(knobX[i], 0.376, 0.066, 0, 0, 0, 0.0115, 0.016, 0.0115));
    }
    ampKnobMats.push(makeMatrix(0.132, 0.371, 0.068, 0, 0, 0, 0.0090, 0.010, 0.0090));
    ctx.addInstanced(ampGrp, unitCyl, ampMetalMat, ampKnobMats, { pick: false, cast: false });

    // 3.6 Inset dark tube bay: backing, deep bezel frame + two tube sockets (merged, 1 DrawCall)
    const windowDarkParts = [
      { geo: roundedBoxGeo(0.246, 0.096, 0.006, 0.010, 0.002), matrix: makeMatrix(0, 0.255, 0.1275, 0, 0, 0, 1, 1, 1) },
      { geo: unitBox, matrix: makeMatrix(0, 0.304, 0.145, 0, 0, 0, 0.256, 0.010, 0.030) },
      { geo: unitBox, matrix: makeMatrix(0, 0.206, 0.145, 0, 0, 0, 0.256, 0.010, 0.030) },
      { geo: unitBox, matrix: makeMatrix(-0.126, 0.255, 0.145, 0, 0, 0, 0.010, 0.108, 0.030) },
      { geo: unitBox, matrix: makeMatrix(0.126, 0.255, 0.145, 0, 0, 0, 0.010, 0.108, 0.030) },
      { geo: unitCyl, matrix: makeMatrix(-0.056, 0.220, 0.137, 0, 0, 0, 0.017, 0.016, 0.017) },
      { geo: unitCyl, matrix: makeMatrix(0.056, 0.220, 0.137, 0, 0, 0, 0.017, 0.016, 0.017) },
    ];
    addDetail(ampGrp, mergeGeos(windowDarkParts), windowTrimMat, false);

    // 3.7 Two transparent glass vacuum tube envelopes (merged, 1 DrawCall)
    const capsuleGeo = new T.CapsuleGeometry(0.0155, 0.036, 5, 12);
    const glassGeo = mergeGeos([
      { geo: capsuleGeo, matrix: makeMatrix(-0.056, 0.259, 0.141, 0, 0, 0, 1, 1, 1) },
      { geo: capsuleGeo, matrix: makeMatrix(0.056, 0.259, 0.141, 0, 0, 0, 1, 1, 1) },
    ]);
    addDetail(ampGrp, glassGeo, glassMat, false);

    // 3.8 Two warm-amber glowing filament cores (merged, 1 DrawCall)
    const filamentGeo = new T.CylinderGeometry(0.0044, 0.0060, 0.044, 8);
    const filamentMesh = addDetail(ampGrp, mergeGeos([
      { geo: filamentGeo, matrix: makeMatrix(-0.056, 0.257, 0.141, 0, 0, 0, 1, 1, 1) },
      { geo: filamentGeo, matrix: makeMatrix(0.056, 0.257, 0.141, 0, 0, 0, 1, 1, 1) },
    ]), filamentMat, false);

    // 3.9 Five thin vertical guard bars in front of the glowing tubes (Instanced, 1 DrawCall)
    const guardMats = [];
    for (let i = 0; i < 5; i++) {
      guardMats.push(makeMatrix(-0.078 + i * 0.039, 0.255, 0.158, 0, 0, 0, 0.0030, 0.102, 0.0030));
    }
    ctx.addInstanced(ampGrp, unitCyl, ampMetalMat, guardMats, { pick: false, cast: false });

    // ════════════════════════════════════════════════════════════════════════
    // 4. CYAN OVERDRIVE PEDAL + NATURAL CURVED INSTRUMENT CABLE
    // ════════════════════════════════════════════════════════════════════════
    const PEDAL_X = 0.26;
    const PEDAL_Z = 0.24;
    const PEDAL_RY = -0.32;
    const pedalGrp = new T.Group();
    pedalGrp.name = 'guitar-overdrive-pedal';
    pedalGrp.position.set(PEDAL_X, 0, PEDAL_Z);
    pedalGrp.rotation.y = PEDAL_RY;
    guitarGrp.add(pedalGrp);

    // 4.1 Beveled black-metal pedal enclosure (pick proxy, 1 DrawCall)
    ctx.addSolid(pedalGrp, roundedBoxGeo(0.095, 0.042, 0.13, 0.012, 0.005), pedalBodyMat, 0, 0.021, 0, {
      pick: true, interact: 'guitar', cast: true, receive: true,
    });

    // 4.2 Metal footswitch (1 DrawCall)
    const footswitch = addDetail(pedalGrp, new T.CylinderGeometry(0.014, 0.016, 0.012, 16), chromeMat, false);
    footswitch.position.set(-0.010, 0.046, 0.034);

    // 4.3 Three micro knobs + side output jack (Instanced, 1 DrawCall)
    const pedalKnobMats = [
      makeMatrix(-0.027, 0.046, -0.027, 0, 0, 0, 0.0075, 0.010, 0.0075),
      makeMatrix(0.000, 0.046, -0.027, 0, 0, 0, 0.0075, 0.010, 0.0075),
      makeMatrix(0.027, 0.046, -0.027, 0, 0, 0, 0.0075, 0.010, 0.0075),
      makeMatrix(0.047, 0.022, -0.010, 0, 0, Math.PI / 2, 0.0075, 0.010, 0.0075),
    ];
    ctx.addInstanced(pedalGrp, unitCyl, pedalKnobMat, pedalKnobMats, { pick: false, cast: false });

    // 4.4 Glowing electric-cyan indicator LED (1 DrawCall)
    const pedalLed = addDetail(pedalGrp, new T.SphereGeometry(0.0042, 10, 8), pedalLedMat, false);
    pedalLed.position.set(-0.033, 0.044, 0.048);

    // 4.5 Natural curved black instrument cable from pedal output to amp top input (1 DrawCall)
    const cableCurve = new T.CatmullRomCurve3([
      new T.Vector3(0.3125, 0.022, 0.2470),
      new T.Vector3(0.3500, 0.011, 0.2520),
      new T.Vector3(0.4050, 0.008, 0.2250),
      new T.Vector3(0.4700, 0.009, 0.1800),
      new T.Vector3(0.5450, 0.012, 0.1420),
      new T.Vector3(0.6150, 0.030, 0.1050),
      new T.Vector3(0.6680, 0.080, 0.0600),
      new T.Vector3(0.6740, 0.190, 0.0100),
      new T.Vector3(0.6640, 0.290, -0.0100),
      new T.Vector3(0.6300, 0.373, -0.0200),
      new T.Vector3(0.6060, 0.392, -0.0280),
      new T.Vector3(0.5920, 0.378, -0.0320),
    ], false, 'centripetal');
    addDetail(guitarGrp, new T.TubeGeometry(cableCurve, 56, 0.0042, 6, false), cableMat, false);

    // ════════════════════════════════════════════════════════════════════════
    // 5. INTERACTION REGISTRATION
    // ════════════════════════════════════════════════════════════════════════
    let strumT = -1;
    const STRUM_DUR = 0.7;

    function triggerStrum() {
      strumT = 0;
    }

    ctx.addInteractive({
      key: 'guitar',
      code: 'SND // 04',
      title: '单缺角电木吉他与电子管音箱',
      desc: '云杉面板 20 品缺角民谣电木琴，配双暖琥珀真空管监听音箱与电青单块踏板——脑子发紧时拨完一段和弦最直接。',
      anchor: new T.Vector3(1.43, 1.18, -1.12),
      station: 3,
      actions: [
        { label: '拨响 A3 泛音', id: 'strum-guitar' },
      ],
      onAction: function (id) {
        if (id !== 'strum-guitar') return;
        triggerStrum();
        if (ctx.actions && typeof ctx.actions.strumGuitar === 'function') ctx.actions.strumGuitar();
      },
    });

    // ════════════════════════════════════════════════════════════════════════
    // 6. TUBE GLOW PULSE + 0.7s STRUM AFTERSHOCK (frozen static when dt === 0)
    // ════════════════════════════════════════════════════════════════════════
    const amberBase = new T.Color(0xffaa2c);
    const cyanBase = new T.Color(0x3cf2e6);
    let animT = 0;

    ctx.animateCallbacks.push(function (t, dt) {
      if (!(dt > 0)) return;
      animT += dt;

      // Warm tube filament shimmer + cyan pedal LED breathing
      const tubeWave = 0.5 + 0.5 * Math.sin(animT * 2.15) * Math.sin(animT * 5.30 + 0.4);
      filamentMat.color.copy(amberBase).multiplyScalar(0.92 + 0.18 * tubeWave);
      glassMat.opacity = 0.21 + 0.035 * tubeWave;
      const ledWave = 0.5 + 0.5 * Math.sin(animT * 3.10);
      pedalLedMat.color.copy(cyanBase).multiplyScalar(0.84 + 0.20 * ledWave);

      if (strumT < 0) return;
      strumT += dt;

      if (strumT >= STRUM_DUR) {
        // Exact rest pose after 0.7s
        strumT = -1;
        guitarUnit.position.set(0, GUITAR_DROP, 0);
        guitarUnit.rotation.set(0, 0, 0);
        for (let i = 0; i < stringBases.length; i++) {
          stringsMesh.setMatrixAt(i, stringBases[i].matrix);
        }
        stringsMesh.instanceMatrix.needsUpdate = true;
        return;
      }

      const phase = strumT / STRUM_DUR;
      const decay = Math.exp(-5.2 * phase);
      const attack = Math.min(1, strumT * 70);
      const env = decay * attack;

      // Elastic high-frequency body aftershock
      const wBody = strumT * Math.PI * 2 * 17.0;
      guitarUnit.rotation.z = Math.sin(wBody) * 0.0055 * env;
      guitarUnit.position.z = Math.sin(wBody * 1.37 + 0.6) * 0.0026 * env;
      guitarUnit.position.x = Math.sin(wBody * 0.83 + 0.2) * 0.0014 * env;
      guitarUnit.position.y = GUITAR_DROP + Math.sin(wBody * 1.12 + 0.4) * 0.0012 * env;

      // Individual steel strings buzz laterally with staggered phase
      for (let i = 0; i < stringBases.length; i++) {
        const base = stringBases[i];
        const wStr = strumT * Math.PI * 2 * 24.0 + i * 0.72;
        const amp = 0.0033 * env * (0.80 + 0.20 * Math.sin((i + 1) * 0.9));
        _dummy.position.copy(base.pos);
        _dummy.position.z += Math.sin(wStr) * amp;
        _dummy.position.x += Math.sin(wStr * 0.5 + i) * amp * 0.16;
        _dummy.quaternion.copy(base.quat);
        _dummy.scale.copy(base.scale);
        _dummy.updateMatrix();
        stringsMesh.setMatrixAt(i, _dummy.matrix);
      }
      stringsMesh.instanceMatrix.needsUpdate = true;
    });

    return { name: 'guitar', drawCallBudget: 28 };
  }

  window.CyberRoomParts = window.CyberRoomParts || {};
  window.CyberRoomParts.guitar = buildGuitar;
})();
