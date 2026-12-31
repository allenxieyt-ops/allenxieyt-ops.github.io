/**
 * Neo-Kyoto Cyberpunk Room 07 — Batch R2: Rainy Neo-Kyoto Vista + 06 Sky Balcony (Three.js r188)
 * Zero-build classic IIFE (100% file:// compatible). Registers window.CyberRoomParts.kyoto = buildKyoto.
 *
 * DrawCall budget: ~38 meshes/instanced batches (<= 45 hard cap).
 * Palette lock: obsidian #05080f, electric cyan #3cf2e6, warm amber #ffaa2c — zero purple/magenta.
 */
(function () {
  'use strict';

  const T = window.THREE;
  if (!T) return;

  const PALETTE = {
    night: 0x05080f,
    cyan: 0x3cf2e6,
    amber: 0xffaa2c,
    lampAmber: 0xffaa38,
  };

  // Water ShaderMaterial renders into the linear HDR scene target (post pipeline applies ACES + sRGB).
  // Palette values below are linear-space equivalents of #040811 / #3cf2e6 / #ffaa2c.
  const WATER_VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}',
  ].join('\n');

  const WATER_FRAG = [
    'uniform float uTime;',
    'uniform float uRain;',
    'varying vec2 vUv;',
    '',
    'float hash21(vec2 p) {',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    '',
    'float rainRipples(vec2 uv, float t) {',
    '  vec2 grid = vec2(24.0, 17.0);',
    '  vec2 g = uv * grid;',
    '  vec2 id = floor(g);',
    '  vec2 f = fract(g);',
    '  float acc = 0.0;',
    '  for (int j = -1; j <= 1; j++) {',
    '    for (int i = -1; i <= 1; i++) {',
    '      vec2 o = vec2(float(i), float(j));',
    '      vec2 cid = id + o;',
    '      float h = hash21(cid);',
    '      if (h > 0.44) {',
    '        vec2 c = o + vec2(0.25 + hash21(cid + 2.3) * 0.5, 0.25 + hash21(cid + 5.1) * 0.5);',
    '        vec2 d = f - c;',
    '        float r = length(d * vec2(1.0, 1.28));',
    '        float age = fract(t * (0.55 + h * 0.4) + h * 17.0);',
    '        float radius = age * 0.62;',
    '        float ring = sin((r - radius) * 44.0) * smoothstep(0.085, 0.0, abs(r - radius));',
    '        acc += ring * (1.0 - age) * (1.0 - age);',
    '      }',
    '    }',
    '  }',
    '  return acc;',
    '}',
    '',
    'void main() {',
    '  vec2 uv = vUv;',
    '  float t = uTime;',
    '  float rain = clamp(uRain, 0.0, 1.0);',
    '',
    '  vec3 deep = vec3(0.0013, 0.0026, 0.0060);',
    '  vec3 cyan = vec3(0.0452, 0.8879, 0.7913);',
    '  vec3 amber = vec3(1.0000, 0.4020, 0.0254);',
    '',
    '  float rp = rainRipples(uv, t) * rain;',
    '  vec3 col = deep;',
    '  col += vec3(0.020, 0.045, 0.055) * rp;',
    '  col += vec3(0.003, 0.009, 0.013) * (0.5 + 0.5 * sin(uv.y * 38.0 - t * 0.6 + sin(uv.x * 9.0 + t * 0.25) * 1.4));',
    '',
    '  // Elongated Z-axis neon reflection strips (cyan + amber), broken and drifting softly',
    '  float wob = sin(uv.y * 36.0 + t * 0.9) * 0.003 + rp * 0.012;',
    '  float u2 = uv.x + wob;',
    '  float band = smoothstep(0.10, 0.24, uv.x) * smoothstep(0.90, 0.76, uv.x);',
    '  float x = u2 * 16.0;',
    '  float id = floor(x);',
    '  float fx = fract(x) - 0.5;',
    '  float h = hash21(vec2(id, 3.7));',
    '  float h2 = hash21(vec2(id, 8.9));',
    '  float isLit = step(0.30, h);',
    '  float halfW = 0.07 + h2 * 0.13;',
    '  float core = smoothstep(halfW, halfW * 0.12, abs(fx + sin(uv.y * 24.0 + t * 0.7 + id * 1.9) * 0.07));',
    '  float seg = fract(uv.y * (2.4 + h * 2.6) + h2 * 3.0 - t * (0.08 + h * 0.08));',
    '  float dash = smoothstep(0.03, 0.20, seg) * smoothstep(0.98, 0.70, seg);',
    '  dash = 0.28 + 0.72 * dash;',
    '  float shimmer = 0.70 + 0.30 * sin(uv.y * 62.0 + t * 2.1 + id * 4.1);',
    '  float mask = band * isLit * core * dash * shimmer;',
    '  vec3 neon = mix(cyan, amber, step(0.56, h2));',
    '  float halo = band * isLit * smoothstep(halfW * 2.3, 0.0, abs(fx)) * 0.20 * (0.4 + 0.6 * dash);',
    '  col += neon * (mask * 0.92 + halo);',
    '  col += vec3(0.006, 0.018, 0.024) * band * (0.5 + 0.5 * sin(uv.y * 10.0 + uv.x * 14.0 + t * 0.2));',
    '',
    '  gl_FragColor = vec4(col, 1.0);',
    '}',
  ].join('\n');

  function makeRand(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Normalized pagoda roof: square frustum with slightly upturned eave corners (width 1 at base, 0.62 at top).
  function createPagodaRoofGeometry(T3) {
    const segU = 6;
    const segV = 3;
    const b = 0.5;
    const t = 0.31;
    const lift = 0.22;
    const positions = [];
    const uvs = [];
    const indices = [];
    const sides = [
      function (u, hw) { return [u * 2 * hw, hw]; },
      function (u, hw) { return [-u * 2 * hw, -hw]; },
      function (u, hw) { return [hw, -u * 2 * hw]; },
      function (u, hw) { return [-hw, u * 2 * hw]; },
    ];
    for (let s = 0; s < 4; s++) {
      const base = positions.length / 3;
      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        const hw = b + (t - b) * Math.pow(v, 0.92);
        for (let iu = 0; iu <= segU; iu++) {
          const u = iu / segU - 0.5;
          const y = Math.pow(v, 0.86) - 0.5 + lift * Math.pow(Math.abs(u) * 2, 3) * Math.pow(1 - v, 2);
          const xz = sides[s](u, hw);
          positions.push(xz[0], y, xz[1]);
          uvs.push(iu / segU, 1 - v);
        }
      }
      for (let iv = 0; iv < segV; iv++) {
        for (let iu = 0; iu < segU; iu++) {
          const a = base + iv * (segU + 1) + iu;
          const bb = a + 1;
          const c = a + (segU + 1);
          const d = c + 1;
          indices.push(a, bb, c, bb, d, c);
        }
      }
    }
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T3.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // Streamlined beveled maglev car body (length along X, beveled across width in Z).
  function createTrainCarGeometry(T3) {
    const L = 4.3;
    const halfH = 0.32;
    const shape = new T3.Shape();
    shape.moveTo(-L / 2 + 0.28, -halfH);
    shape.lineTo(L / 2 - 0.28, -halfH);
    shape.quadraticCurveTo(L / 2, -halfH, L / 2, -halfH + 0.26);
    shape.lineTo(L / 2, halfH - 0.22);
    shape.quadraticCurveTo(L / 2, halfH, L / 2 - 0.46, halfH);
    shape.lineTo(-L / 2 + 0.46, halfH);
    shape.quadraticCurveTo(-L / 2, halfH, -L / 2, halfH - 0.22);
    shape.lineTo(-L / 2, -halfH + 0.26);
    shape.quadraticCurveTo(-L / 2, -halfH, -L / 2 + 0.28, -halfH);
    const bevel = 0.07;
    const width = 1.26;
    const geo = new T3.ExtrudeGeometry(shape, {
      depth: width - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 4,
      steps: 1,
    });
    geo.center();
    return geo;
  }

  function buildKyoto(ctx) {
    if (!ctx || !ctx.T) return null;
    const T3 = ctx.T;
    const craft = ctx.craft;
    const scene = ctx.scene;
    const addSolid = ctx.addSolid;
    const addInstanced = ctx.addInstanced;
    const textures = ctx.textures;
    const materials = ctx.materials;
    const state = ctx.state;

    const dummy = new T3.Object3D();
    function M(x, y, z, sx, sy, sz, rx, ry, rz) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx || 0, ry || 0, rz || 0);
      dummy.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    }

    const root = new T3.Group();
    root.name = 'kyoto-r2';
    scene.add(root);

    // ── Shared Geometries & Materials (cached in ctx) ──
    const unitBox = new T3.BoxGeometry(1, 1, 1);
    const pagodaRoofGeo = createPagodaRoofGeometry(T3);

    const wetTimberTex = textures.get('wet-timber', function () { return craft.makeWetTimberTexture(T3); });
    const wetTimberMat = materials.get('kyoto-wet-timber', function () {
      return new T3.MeshStandardMaterial({
        map: wetTimberTex, roughness: 0.22, metalness: 0.15, envMapIntensity: 1.15,
      });
    });
    const kawaraTex = textures.get('kawara-tile', function () { return craft.makeKawaraTileTexture(T3); });
    const kawaraMat = materials.get('kyoto-kawara', function () {
      return new T3.MeshStandardMaterial({
        map: kawaraTex, roughness: 0.34, metalness: 0.22, side: T3.DoubleSide,
      });
    });
    const machiyaWoodMat = materials.get('kyoto-machiya-wood', function () {
      return new T3.MeshStandardMaterial({ color: 0x241b15, roughness: 0.88, metalness: 0.05 });
    });
    const ridgeMat = materials.get('kyoto-ridge-lime', function () {
      return new T3.MeshStandardMaterial({ color: 0x9aa8ad, roughness: 0.74, metalness: 0.06 });
    });
    const stoneMat = materials.get('kyoto-stone', function () {
      return new T3.MeshStandardMaterial({ color: 0x2a3745, roughness: 0.86, metalness: 0.08 });
    });
    const concreteMat = materials.get('kyoto-concrete', function () {
      return new T3.MeshStandardMaterial({ color: 0x34414e, roughness: 0.90, metalness: 0.05 });
    });
    const copperMat = materials.get('kyoto-dark-copper', function () {
      return new T3.MeshStandardMaterial({ color: 0x54402a, roughness: 0.38, metalness: 0.78 });
    });
    const trainBodyMat = materials.get('kyoto-train-body', function () {
      return new T3.MeshStandardMaterial({ color: 0x273a4d, roughness: 0.30, metalness: 0.72 });
    });
    const skylineMat = materials.get('kyoto-skyline', function () {
      return new T3.MeshBasicMaterial({ color: 0x091320, fog: true });
    });
    const darkSteelMat = materials.get('dark-steel', function () {
      return new T3.MeshStandardMaterial({ color: 0x1d293a, roughness: 0.38, metalness: 0.62 });
    });
    const amberEmissive = materials.get('amber-emissive', function () {
      return new T3.MeshBasicMaterial({ color: PALETTE.amber });
    });
    const instancedGlowMat = materials.get('kyoto-instanced-glow', function () {
      return new T3.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    });
    const beaconMat = materials.get('kyoto-beacon-amber', function () {
      return new T3.MeshBasicMaterial({ color: PALETTE.amber, toneMapped: false });
    });

    // ════════════════════════════════════════════════════════════════════
    // 1. North Cantilevered Sky Balcony (06) — DrawCalls: 11
    // ════════════════════════════════════════════════════════════════════
    const balconyGrp = new T3.Group();
    balconyGrp.name = 'balcony-06';
    root.add(balconyGrp);

    // Wet dark timber deck
    addSolid(balconyGrp, new T3.BoxGeometry(5.4, 0.10, 2.2), wetTimberMat, 0, -0.03, -3.28, {
      pick: false, cast: false, receive: true,
    });

    // Dark steel outer edge beams, under-deck joists, lower rails & wall-lamp hood/bracket
    const balconySteelMats = [
      M(0, -0.085, -4.41, 5.52, 0.10, 0.10),
      M(-2.72, -0.085, -3.28, 0.10, 0.10, 2.26),
      M(2.72, -0.085, -3.28, 0.10, 0.10, 2.26),
      M(-1.6, -0.12, -3.28, 0.12, 0.12, 2.08),
      M(1.6, -0.12, -3.28, 0.12, 0.12, 2.08),
      M(0, 0.14, -4.30, 5.28, 0.055, 0.055),
      M(-2.62, 0.14, -3.26, 0.055, 0.055, 2.08),
      M(2.62, 0.14, -3.26, 0.055, 0.055, 2.08),
      M(1.68, 1.96, -2.21, 0.18, 0.26, 0.045),
      M(1.68, 2.08, -2.33, 0.24, 0.055, 0.30, -0.18),
    ];
    addInstanced(balconyGrp, unitBox, darkSteelMat, balconySteelMats, { cast: false, receive: true, pick: false });

    // 6 thick main posts (0.07 × 1.04 × 0.07)
    const postMats = [
      M(-2.62, 0.54, -4.30), M(2.62, 0.54, -4.30),
      M(-2.62, 0.54, -3.26), M(2.62, 0.54, -3.26),
      M(-2.62, 0.54, -2.25), M(2.62, 0.54, -2.25),
    ];
    addInstanced(balconyGrp, new T3.BoxGeometry(0.07, 1.04, 0.07), darkSteelMat, postMats, {
      cast: false, receive: true, pick: false,
    });

    // 28 thin steel balusters in a single InstancedMesh (14 north + 7 west + 7 east)
    const balusterMats = [];
    for (let i = 0; i < 14; i++) {
      balusterMats.push(M(-2.42 + (i / 13) * 4.84, 0.57, -4.30));
    }
    for (let i = 0; i < 7; i++) {
      const z = -4.02 + (i / 6) * 1.56;
      balusterMats.push(M(-2.62, 0.57, z));
      balusterMats.push(M(2.62, 0.57, z));
    }
    addInstanced(balconyGrp, new T3.BoxGeometry(0.022, 0.88, 0.022), darkSteelMat, balusterMats, {
      cast: false, receive: true, pick: false,
    });

    // North wide timber handrail doubles as the clickable balcony proxy (interact: 'balcony')
    addSolid(balconyGrp, new T3.BoxGeometry(5.36, 0.085, 0.13), wetTimberMat, 0, 1.04, -4.30, {
      interact: 'balcony', pick: true, cast: false, receive: true,
    });
    // West & east timber handrails (2 instances, 1 DrawCall)
    addInstanced(balconyGrp, unitBox, wetTimberMat, [
      M(-2.62, 1.04, -3.26, 0.13, 0.085, 2.08),
      M(2.62, 1.04, -3.26, 0.13, 0.085, 2.08),
    ], { cast: false, receive: true, pick: false });

    // Rain-proof dark steel wall lamp amber shade + single low-radius PointLight at (1.68, 1.98, -2.22)
    addSolid(balconyGrp, new T3.BoxGeometry(0.13, 0.15, 0.13), amberEmissive, 1.68, 1.945, -2.325, {
      pick: false, cast: false, receive: false,
    });
    const balconyLamp = new T3.PointLight(PALETTE.lampAmber, 1.35, 5.5, 1.8);
    balconyLamp.position.set(1.68, 1.92, -2.46);
    balconyGrp.add(balconyLamp);

    // Compact dark stone Japanese garden lantern at (-2.15, 0.02, -3.72): 4 simple parts
    const lanternX = -2.15;
    const lanternZ = -3.72;
    addSolid(balconyGrp, new T3.BoxGeometry(0.46, 0.12, 0.46), stoneMat, lanternX, 0.08, lanternZ, {
      pick: false, cast: false,
    });
    addSolid(balconyGrp, new T3.CylinderGeometry(0.075, 0.10, 0.58, 6), stoneMat, lanternX, 0.43, lanternZ, {
      pick: false, cast: false,
    });
    addSolid(balconyGrp, new T3.BoxGeometry(0.19, 0.21, 0.19), amberEmissive, lanternX, 0.825, lanternZ, {
      pick: false, cast: false, receive: false,
    });
    addSolid(balconyGrp, pagodaRoofGeo, stoneMat, lanternX, 0.94, lanternZ, {
      sx: 0.86, sy: 0.26, sz: 0.86, pick: false, cast: false,
    });

    // ════════════════════════════════════════════════════════════════════
    // 2. Left/Right Bank Black-Tile Machiya Townhouses — DrawCalls: 4
    // ════════════════════════════════════════════════════════════════════
    const townGrp = new T3.Group();
    townGrp.name = 'machiya-banks';
    root.add(townGrp);

    const townRand = makeRand(20261231);
    const bodyMats = [];
    const machiyaRoofMats = [];
    const ridgeMats = [];
    const shojiMats = [];
    const shojiColors = [];
    const amberBase = new T3.Color(PALETTE.amber);

    for (let side = -1; side <= 1; side += 2) {
      const zMin = -19.0;
      const zMax = -6.5;
      const slot = (zMax - zMin) / 6;
      for (let i = 0; i < 6; i++) {
        const zC = zMin + (i + 0.5) * slot + (townRand() - 0.5) * 0.08;
        const zW = slot - 0.14 - townRand() * 0.08;
        const facadeAbs = 5.24 + townRand() * 0.10;
        const depth = 7.4 + townRand() * 2.0;
        const bx = side * (facadeAbs + depth / 2);
        const height = 4.3 + townRand() * 1.35;
        const topY = -4.0 + height;

        // Dark timber body
        bodyMats.push(M(bx, -4.0 + height / 2, zC, depth, height, zW));

        // Kawara gable roof (ridge runs along X, two slopes descending to ±Z)
        const pitch = 0.46 + townRand() * 0.10;
        const halfSpan = zW / 2 + 0.26;
        const slopeLen = halfSpan / Math.cos(pitch);
        const rise = halfSpan * Math.tan(pitch);
        const roofLen = depth + 0.55;
        const roofY = topY + rise / 2 - 0.02;
        machiyaRoofMats.push(M(bx, roofY, zC + halfSpan / 2, roofLen, 0.11, slopeLen, pitch));
        machiyaRoofMats.push(M(bx, roofY, zC - halfSpan / 2, roofLen, 0.11, slopeLen, -pitch));

        // White-grey lime ridge trim
        ridgeMats.push(M(bx, topY + rise + 0.035, zC, roofLen + 0.08, 0.10, 0.18));

        // Staggered warm amber shoji lattice strips on canal-facing facade
        const frontX = side * (facadeAbs - 0.035);
        const addShoji = function (y, z, h, w, bright) {
          shojiMats.push(M(frontX, y, z, 0.08, h, w));
          shojiColors.push(amberBase.clone().multiplyScalar(bright));
        };

        const gfH = 0.78 + townRand() * 0.16;
        const gfW = zW * (0.52 + townRand() * 0.28);
        const gfZ = zC + (townRand() - 0.5) * (zW - gfW) * 0.6;
        addShoji(-2.85 + gfH / 2, gfZ, gfH, gfW, 0.40 + townRand() * 0.26);

        if (townRand() < 0.58) {
          const sideDir = gfZ > zC ? -1 : 1;
          addShoji(-2.38, zC + sideDir * zW * 0.35, 0.60, zW * 0.22, 0.34 + townRand() * 0.22);
        }

        const nUp = 2 + (townRand() < 0.45 ? 1 : 0);
        const upBaseY = topY - 1.06;
        for (let k = 0; k < nUp; k++) {
          const w = zW * (0.20 + townRand() * 0.10);
          const spread = zW * 0.56;
          let zOff;
          if (nUp === 2) zOff = (k === 0 ? -1 : 1) * spread * 0.42;
          else zOff = (k - 1) * spread * 0.42 + (townRand() - 0.5) * 0.08;
          const h = 0.62 + townRand() * 0.34;
          const y = upBaseY + (townRand() - 0.5) * 0.28;
          addShoji(y, zC + zOff, h, w, 0.52 + townRand() * 0.38);
        }
      }
    }

    addInstanced(townGrp, unitBox, machiyaWoodMat, bodyMats, { cast: false, receive: true, pick: false });
    addInstanced(townGrp, unitBox, kawaraMat, machiyaRoofMats, { cast: false, receive: true, pick: false });
    addInstanced(townGrp, unitBox, ridgeMat, ridgeMats, { cast: false, receive: true, pick: false });
    const shojiInst = addInstanced(townGrp, unitBox, instancedGlowMat, shojiMats, {
      cast: false, receive: false, pick: false,
    });
    if (shojiInst) {
      for (let i = 0; i < shojiColors.length; i++) shojiInst.setColorAt(i, shojiColors[i]);
      if (shojiInst.instanceColor) shojiInst.instanceColor.needsUpdate = true;
    }

    // ════════════════════════════════════════════════════════════════════
    // 3. Wetted Kamo Canal Rain Surface & Twin-Pier Stone Bridge — DrawCalls: 3
    // ════════════════════════════════════════════════════════════════════
    const canalGrp = new T3.Group();
    canalGrp.name = 'kamo-canal';
    root.add(canalGrp);

    const waterMat = materials.get('kyoto-water-shader', function () {
      return new T3.ShaderMaterial({
        uniforms: {
          uTime: { value: 0.0 },
          uRain: { value: 0.86 },
        },
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
        fog: false,
      });
    });
    addSolid(canalGrp, new T3.PlaneGeometry(36, 26), waterMat, 0, -4.1, -16.5, {
      rx: -Math.PI / 2, pick: false, cast: false, receive: false,
    });

    // Embankments + double-pier flat stone bridge + railings + 6 lamp posts (single stone batch)
    const stoneMats = [
      M(-4.85, -4.35, -16.5, 0.60, 1.20, 26.0),
      M(4.85, -4.35, -16.5, 0.60, 1.20, 26.0),
      M(0, -2.2, -12.6, 10.6, 0.30, 2.2),
      M(-2.2, -3.3, -12.6, 0.85, 2.2, 1.5),
      M(2.2, -3.3, -12.6, 0.85, 2.2, 1.5),
    ];
    const bridgeLampMats = [];
    [-13.58, -11.62].forEach(function (z) {
      stoneMats.push(M(0, -1.52, z, 10.6, 0.09, 0.10));
      stoneMats.push(M(0, -1.80, z, 10.6, 0.07, 0.07));
    });
    [-4.4, 0, 4.4].forEach(function (x) {
      [-13.58, -11.62].forEach(function (z) {
        stoneMats.push(M(x, -1.55, z, 0.16, 1.0, 0.16));
        bridgeLampMats.push(M(x, -0.98, z, 0.19, 0.16, 0.19));
      });
    });
    addInstanced(canalGrp, unitBox, stoneMat, stoneMats, { cast: false, receive: true, pick: false });
    addInstanced(canalGrp, unitBox, amberEmissive, bridgeLampMats, { cast: false, receive: false, pick: false });

    // ════════════════════════════════════════════════════════════════════
    // 4. Yasaka Five-Story Pagoda Silhouette — DrawCalls: 6
    // ════════════════════════════════════════════════════════════════════
    const pagodaGrp = new T3.Group();
    pagodaGrp.name = 'yasaka-pagoda';
    root.add(pagodaGrp);

    const pagodaX = -5.6;
    const pagodaZ = -23.5;
    const pagodaBaseY = -3.8;
    const pagodaRoofWidths = [3.6, 3.2, 2.8, 2.4, 2.0];
    const pagodaBodyH = [1.78, 1.70, 1.58, 1.46, 1.34];
    const pagodaRoofH = [0.82, 0.74, 0.66, 0.59, 0.53];
    const pagodaCoreMats = [];
    const pagodaRoofMats = [];
    const pagodaGlowMats = [];
    let pagodaY = pagodaBaseY;

    for (let i = 0; i < 5; i++) {
      const bw = pagodaRoofWidths[i] * 0.68;
      pagodaCoreMats.push(M(pagodaX, pagodaY + pagodaBodyH[i] / 2, pagodaZ, bw, pagodaBodyH[i], bw));
      const roofBase = pagodaY + pagodaBodyH[i];
      pagodaRoofMats.push(M(
        pagodaX, roofBase + pagodaRoofH[i] / 2, pagodaZ,
        pagodaRoofWidths[i], pagodaRoofH[i], pagodaRoofWidths[i]
      ));
      pagodaGlowMats.push(M(pagodaX, roofBase - 0.035, pagodaZ, bw * 1.09, 0.06, bw * 1.09));
      pagodaY = roofBase + pagodaRoofH[i];
    }
    // Total roof height lands exactly at y = -3.8 + 7.86 + 3.34 = 7.40
    addInstanced(pagodaGrp, unitBox, machiyaWoodMat, pagodaCoreMats, { cast: false, receive: true, pick: false });
    addInstanced(pagodaGrp, pagodaRoofGeo, kawaraMat, pagodaRoofMats, {
      cast: false, receive: true, pick: false,
    });
    addInstanced(pagodaGrp, unitBox, amberEmissive, pagodaGlowMats, { cast: false, receive: false, pick: false });

    // Dark copper finial spire (top at y = 10.6) + 5 instanced treasure rings
    addSolid(pagodaGrp, new T3.CylinderGeometry(0.035, 0.07, 3.2, 6), copperMat, pagodaX, 9.0, pagodaZ, {
      pick: false, cast: false, receive: false,
    });
    const ringY = [7.75, 8.35, 8.95, 9.55, 10.15];
    const ringScale = [1.0, 0.90, 0.82, 0.74, 0.66];
    const ringMats = [];
    for (let i = 0; i < 5; i++) {
      ringMats.push(M(pagodaX, ringY[i], pagodaZ, ringScale[i], ringScale[i], ringScale[i], Math.PI / 2));
    }
    addInstanced(pagodaGrp, new T3.TorusGeometry(0.15, 0.028, 6, 14), copperMat, ringMats, {
      cast: false, receive: false, pick: false,
    });
    const beacon = addSolid(pagodaGrp, new T3.SphereGeometry(0.075, 8, 6), beaconMat, pagodaX, 10.62, pagodaZ, {
      pick: false, cast: false, receive: false,
    });

    // ════════════════════════════════════════════════════════════════════
    // 5. Elevated Maglev Viaduct & 14s Synced Train — DrawCalls: 5
    // ════════════════════════════════════════════════════════════════════
    const viaductGrp = new T3.Group();
    viaductGrp.name = 'maglev-viaduct';
    root.add(viaductGrp);

    const viaZ = -17.6;
    addSolid(viaductGrp, new T3.BoxGeometry(58, 0.42, 1.35), darkSteelMat, 0, 0.85, viaZ, {
      pick: false, cast: false, receive: true,
    });

    const viaSteelMats = [
      M(0, 1.12, viaZ - 0.44, 58, 0.08, 0.11),
      M(0, 1.12, viaZ + 0.44, 58, 0.08, 0.11),
    ];
    [-22, -11, 0, 11, 22].forEach(function (x) {
      viaSteelMats.push(M(x, 1.90, viaZ - 0.64, 0.07, 1.55, 0.07));
      viaSteelMats.push(M(x, 2.58, viaZ - 0.28, 0.05, 0.05, 0.80));
    });
    viaSteelMats.push(M(0, 2.50, viaZ, 58, 0.022, 0.022));
    addInstanced(viaductGrp, unitBox, darkSteelMat, viaSteelMats, { cast: false, receive: true, pick: false });

    const pierMats = [];
    [-22.5, -13.5, -4.8, 4.8, 13.5, 22.5].forEach(function (x) {
      pierMats.push(M(x, -1.75, viaZ, 0.95, 5.0, 1.15));
    });
    addInstanced(viaductGrp, unitBox, concreteMat, pierMats, { cast: false, receive: true, pick: false });

    const trainGrp = new T3.Group();
    trainGrp.name = 'maglev-train';
    viaductGrp.add(trainGrp);

    const carOffsets = [-2, -1, 0, 1, 2].map(function (k) { return k * 4.65; });
    const trainBodyMats = carOffsets.map(function (ox) { return M(ox, 1.54, viaZ); });
    addInstanced(trainGrp, createTrainCarGeometry(T3), trainBodyMat, trainBodyMats, {
      cast: false, receive: false, pick: false,
    });

    const trainLightMats = [];
    const trainLightColors = [];
    const colorCyan = new T3.Color(PALETTE.cyan);
    const colorAmber = new T3.Color(PALETTE.amber);
    const colorHead = new T3.Color(0xd8f4ff);
    carOffsets.forEach(function (ox) {
      [-1, 1].forEach(function (sz) {
        const zSide = viaZ + sz * 0.645;
        // Cyan window band + amber lower accent light strip (dual color per car)
        trainLightMats.push(M(ox - 0.12, 1.65, zSide, 2.25, 0.125, 0.028));
        trainLightColors.push(colorCyan);
        trainLightMats.push(M(ox + 0.10, 1.42, zSide, 2.85, 0.045, 0.028));
        trainLightColors.push(colorAmber);
      });
    });
    const frontX = carOffsets[4] + 2.24;
    const rearX = carOffsets[0] - 2.24;
    [-0.34, 0.34].forEach(function (dz) {
      trainLightMats.push(M(frontX, 1.50, viaZ + dz, 0.07, 0.10, 0.26));
      trainLightColors.push(colorHead);
      trainLightMats.push(M(rearX, 1.50, viaZ + dz, 0.06, 0.08, 0.22));
      trainLightColors.push(colorAmber);
    });
    const trainLightInst = addInstanced(trainGrp, unitBox, instancedGlowMat, trainLightMats, {
      cast: false, receive: false, pick: false,
    });
    if (trainLightInst) {
      for (let i = 0; i < trainLightColors.length; i++) trainLightInst.setColorAt(i, trainLightColors[i]);
      if (trainLightInst.instanceColor) trainLightInst.instanceColor.needsUpdate = true;
    }
    trainGrp.position.x = state.trainX;

    // ════════════════════════════════════════════════════════════════════
    // 6. Restrained Kanji Neon Signboards (5) — DrawCalls: 6
    // ════════════════════════════════════════════════════════════════════
    const signGrp = new T3.Group();
    signGrp.name = 'kanji-signs';
    root.add(signGrp);

    const signSpecs = [
      { key: 'onban', chars: ['音', '盤'], hex: '#3cf2e6', side: 1, x: 4.55, y: 1.35, z: -8.65, ry: -0.58 },
      { key: 'chabo', chars: ['茶', '房'], hex: '#ffaa2c', side: 1, x: 4.65, y: 0.95, z: -11.45, ry: -0.46, flicker: true },
      { key: 'shinkyo', chars: ['新', '京', '都'], hex: '#3cf2e6', side: -1, x: -4.55, y: 1.48, z: -9.35, ry: 0.56 },
      { key: 'kamogawa', chars: ['鴨', '川'], hex: '#ffaa2c', side: -1, x: -4.65, y: 1.05, z: -13.95, ry: 0.44 },
      { key: 'tei', chars: ['静', '庭'], hex: '#3cf2e6', side: 1, x: 4.70, y: 1.25, z: -15.35, ry: -0.40 },
    ];
    const signBackMats = [];
    const signPlaneGeo = new T3.PlaneGeometry(0.86, 2.24);
    const signAnims = [];

    signSpecs.forEach(function (s, idx) {
      // Angled toward Room 07 window & 06 balcony so every Kanji sign reads crisply
      const bx = s.x - Math.sin(s.ry) * 0.14;
      const bz = s.z - Math.cos(s.ry) * 0.14;
      signBackMats.push(M(bx, s.y, bz, 0.96, 2.38, 0.24, 0, s.ry, 0));
      const tex = textures.get('kyoto-sign-' + s.key, function () {
        return craft.makeKanjiSignTexture(T3, s.chars, s.hex);
      });
      const mat = materials.get('kyoto-sign-mat-' + s.key, function () {
        return new T3.MeshBasicMaterial({ map: tex, toneMapped: false, side: T3.DoubleSide });
      });
      addSolid(signGrp, signPlaneGeo, mat, s.x, s.y, s.z, {
        ry: s.ry, pick: false, cast: false, receive: false,
      });
      signAnims.push({ mat: mat, phase: idx * 1.73, flicker: !!s.flicker });
    });
    addInstanced(signGrp, unitBox, darkSteelMat, signBackMats, { cast: false, receive: true, pick: false });

    // ════════════════════════════════════════════════════════════════════
    // 7. NB-01 Panorama Arc + 360° Skyline + Outdoor Rain — DrawCalls: 3
    // ════════════════════════════════════════════════════════════════════
    const farGrp = new T3.Group();
    farGrp.name = 'far-backdrop';
    root.add(farGrp);

    const panoTex = textures.get('cyber-panorama', function () {
      return craft.loadCyberTexture(T3, './assets/cyber/neo-kyoto-panorama.webp');
    });
    const panoMat = materials.get('kyoto-panorama', function () {
      return new T3.MeshBasicMaterial({
        map: panoTex, side: T3.BackSide, fog: true, depthWrite: false, color: 0xb8d4dc,
      });
    });
    const panoMesh = addSolid(
      farGrp,
      new T3.CylinderGeometry(46, 46, 38, 44, 1, true, Math.PI * 0.42, Math.PI * 1.16),
      panoMat,
      0, 7.6, -3.0,
      { pick: false, cast: false, receive: false }
    );
    panoMesh.renderOrder = -2;

    // 8 low dark city-silhouette blocks covering E/S/W so 360° balcony orbit never shows blank gaps
    const skyRand = makeRand(7741);
    const skylineMats = [];
    const skyAngles = [-102, -73, -44, -15, 15, 44, 73, 102];
    for (let i = 0; i < skyAngles.length; i++) {
      const a = (skyAngles[i] * Math.PI) / 180;
      const r = 26 + skyRand() * 5;
      const w = 15 + skyRand() * 5;
      const h = 7 + skyRand() * 5.5;
      const d = 6 + skyRand() * 2.2;
      skylineMats.push(M(
        Math.sin(a) * r, -4.0 + h / 2, Math.cos(a) * r,
        w, h, d, 0, a, 0
      ));
    }
    addInstanced(farGrp, unitBox, skylineMat, skylineMats, { cast: false, receive: false, pick: false });

    // Outdoor slanted 3D rain lines (320 desktop / 160 compact), visible only when raining
    const rainCount = ctx.isCompact ? 160 : 320;
    const RAIN_H = 11.5;
    const RAIN_TOP = 9.0;
    const SLANT_X = 0.16;
    const SLANT_Z = 0.06;
    const rainRand = makeRand(31415);
    const rainBaseX = new Float32Array(rainCount);
    const rainBaseY = new Float32Array(rainCount);
    const rainBaseZ = new Float32Array(rainCount);
    const rainLen = new Float32Array(rainCount);
    const rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      rainBaseX[i] = (rainRand() * 2 - 1) * 10.5;
      rainBaseY[i] = rainRand() * RAIN_H;
      rainBaseZ[i] = -14.8 + rainRand() * 12.58;
      rainLen[i] = 0.45 + rainRand() * 0.60;
    }
    const rainGeo = new T3.BufferGeometry();
    const rainAttr = new T3.BufferAttribute(rainPos, 3);
    rainAttr.setUsage(T3.DynamicDrawUsage);
    rainGeo.setAttribute('position', rainAttr);
    function writeRain(offset) {
      for (let i = 0; i < rainCount; i++) {
        const y = RAIN_TOP - ((rainBaseY[i] + offset) % RAIN_H);
        const len = rainLen[i];
        const bx = rainBaseX[i];
        const bz = rainBaseZ[i];
        const j = i * 6;
        rainPos[j] = bx;
        rainPos[j + 1] = y;
        rainPos[j + 2] = bz;
        rainPos[j + 3] = bx + SLANT_X * len;
        rainPos[j + 4] = y - len;
        rainPos[j + 5] = bz + SLANT_Z * len;
      }
      rainAttr.needsUpdate = true;
    }
    writeRain(0);
    const rainMat = materials.get('kyoto-rain-lines', function () {
      return new T3.LineBasicMaterial({
        color: 0x93d8e8, transparent: true, opacity: 0.36, depthWrite: false,
      });
    });
    const rainLines = new T3.LineSegments(rainGeo, rainMat);
    rainLines.frustumCulled = false;
    rainLines.visible = !!state.rainActive;
    farGrp.add(rainLines);

    // ════════════════════════════════════════════════════════════════════
    // Interactive Object & Camera Station 06
    // ════════════════════════════════════════════════════════════════════
    ctx.addInteractive({
      key: 'balcony',
      code: 'VISTA // 06',
      title: '06 露台 · 雨夜新京都全景',
      desc: '站上七号室北侧悬挑露台，360° 俯瞰黑瓦町家、鸭川雨面霓虹倒影、八坂五重塔剪影与高架磁浮列车。',
      anchor: new T3.Vector3(0, 1.55, -4.30),
      station: 5,
      actions: [
        { label: '退回百叶夜雨窗', id: 'to-window' },
        { label: '开关夜雨', id: 'toggle-rain' },
        { label: '京都茶阁 3D ↗', href: './pavilion.html' },
      ],
      onAction: function (id) {
        if (id === 'to-window') ctx.actions.focusStation(4);
        else if (id === 'toggle-rain') ctx.actions.toggleRain();
      },
    });

    ctx.addStation({
      id: 'balcony',
      label: '06',
      pos: new T3.Vector3(0.05, 1.98, -3.12),
      target: new T3.Vector3(-0.40, 0.35, -15.5),
      mapXY: ctx.worldToMap(0.05, -3.12),
      yawLimit: Math.PI * 2,
      pitchLimit: 0.58,
      rainBias: 0.22,
      rayStrength: 0.0,
      balcony: true,
    });

    // ════════════════════════════════════════════════════════════════════
    // Single registered animation callback (dt === 0 freezes everything)
    // ════════════════════════════════════════════════════════════════════
    let rainOffset = 0;
    ctx.animateCallbacks.push(function (t, dt, st) {
      const rainOn = !!(st && st.rainActive);
      const tx = st && typeof st.trainX === 'number' ? st.trainX : trainGrp.position.x;

      // Visibility + maglev sync always track runtime state
      rainLines.visible = rainOn;
      trainGrp.position.x = tx;

      const targetRain = rainOn ? 0.86 : 0.0;
      if (!(dt > 0)) {
        // Reduced-motion / paused freeze: signs stay steadily lit, no time advance
        for (let i = 0; i < signAnims.length; i++) signAnims[i].mat.color.setRGB(1, 1, 1);
        waterMat.uniforms.uRain.value = targetRain;
        beacon.scale.setScalar(1);
        return;
      }

      waterMat.uniforms.uTime.value = t;
      const curRain = waterMat.uniforms.uRain.value;
      waterMat.uniforms.uRain.value = curRain + (targetRain - curRain) * Math.min(1, dt * 2.4);

      if (rainOn) {
        rainOffset = (rainOffset + dt * 13.5) % RAIN_H;
        writeRain(rainOffset);
      }

      for (let i = 0; i < signAnims.length; i++) {
        const sa = signAnims[i];
        let k = 0.92 + 0.08 * Math.sin(t * (0.85 + i * 0.12) + sa.phase);
        if (sa.flicker) {
          const n = Math.sin(t * 2.1 + 0.8) * Math.sin(t * 11.3 + 1.7);
          if (n > 0.74) k *= 0.72 + 0.08 * Math.sin(t * 37.0);
        }
        sa.mat.color.setRGB(k, k, k);
      }

      const bp = 0.86 + 0.14 * Math.sin(t * 2.2 + 0.4);
      beacon.scale.setScalar(bp);
    });

    return { name: 'kyoto', drawCallBudget: 38 };
  }

  window.CyberRoomParts = window.CyberRoomParts || {};
  window.CyberRoomParts.kyoto = buildKyoto;
})();
