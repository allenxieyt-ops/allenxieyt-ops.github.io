/**
 * 秋英凤蝶标本 · 独立三维建模模块（依据 5 张参考图重制）
 * Standalone, drop-in replacement for the `flora` exhibit in scripts/lab-3d.js.
 *
 * 参考图要素：
 *   - 苔藓丘底座（密实苔藓、黄绿高光）+ 3 颗灰色卵石 + 细长孢蒴小梗
 *   - 波斯菊（秋英）花束：粉 / 白 / 洋红 3 朵花，8 瓣带缺刻花瓣 + 黄色管状花盘 + 绿萼
 *   - 羽状细丝叶、2 枚花苞（粉尖 / 绿尖）
 *   - 蓝青色燕尾凤蝶：黑边、奶白边斑、蓝斑、橙眼圈、长尾突
 *
 * Public API (identical to lab-3d.js exhibit contract):
 *   const ex = window.GardenFloraSpecimen.build(THREE);
 *   scene.add(ex.root);
 *   ex.cameraPos  // [0, 0.62, 3.25]
 *   ex.update(dt, clock, camera, blocked)
 *   ex.onPointerMove(nx, ny) / onPointerDown() / onPointerUp() / onPointerLeave()
 *   ex.setParam(val 0..100)   // wind
 *   ex.play()                 // startle the butterfly
 *   ex.reset()
 *   ex.setSpin(bool)          // standalone-only helper
 */
(function () {
  'use strict';

  const TAU = Math.PI * 2;

  // ──────────────────────────────────────────────────────────────
  // Deterministic value noise
  // ──────────────────────────────────────────────────────────────
  function hash(x, y, z) {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
    return s - Math.floor(s);
  }
  function smooth01(t) { return t * t * (3 - 2 * t); }
  function clamp01(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
  function vnoise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = smooth01(xf), v = smooth01(yf), w = smooth01(zf);
    const n000 = hash(xi, yi, zi), n100 = hash(xi + 1, yi, zi);
    const n010 = hash(xi, yi + 1, zi), n110 = hash(xi + 1, yi + 1, zi);
    const n001 = hash(xi, yi, zi + 1), n101 = hash(xi + 1, yi, zi + 1);
    const n011 = hash(xi, yi + 1, zi + 1), n111 = hash(xi + 1, yi + 1, zi + 1);
    const x00 = n000 + (n100 - n000) * u, x10 = n010 + (n110 - n010) * u;
    const x01 = n001 + (n101 - n001) * u, x11 = n011 + (n111 - n011) * u;
    const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
    return y0 + (y1 - y0) * w;
  }
  function fbm(x, y, z, oct) {
    let amp = 0.5, f = 1, sum = 0, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += amp * vnoise(x * f, y * f, z * f);
      norm += amp;
      amp *= 0.5;
      f *= 2.03;
    }
    return sum / norm;
  }

  // ──────────────────────────────────────────────────────────────
  // Geometry accumulation
  // ──────────────────────────────────────────────────────────────
  function Builder() {
    this.pos = [];
    this.col = [];
    this.bend = [];
    this.phase = [];
    this.wind = [];
  }
  Builder.prototype.vert = function (p, c, bend, phase, wd) {
    this.pos.push(p.x, p.y, p.z);
    this.col.push(c.r, c.g, c.b);
    this.bend.push(bend);
    this.phase.push(phase);
    this.wind.push(wd.x, wd.y, wd.z);
  };
  Builder.prototype.tri = function (p0, p1, p2, c0, c1, c2, b0, b1, b2, phase, wd) {
    this.vert(p0, c0, b0, phase, wd);
    this.vert(p1, c1, b1, phase, wd);
    this.vert(p2, c2, b2, phase, wd);
  };
  // Smooth normals: area-weighted accumulation across coincident vertices
  Builder.prototype.build = function (T) {
    const g = new T.BufferGeometry();
    const posArr = new Float32Array(this.pos);
    const n = posArr.length / 3;
    g.setAttribute('position', new T.BufferAttribute(posArr, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aBend', new T.Float32BufferAttribute(this.bend, 1));
    g.setAttribute('aPhase', new T.Float32BufferAttribute(this.phase, 1));
    g.setAttribute('aWind', new T.Float32BufferAttribute(this.wind, 3));
    const nor = new Float32Array(n * 3);
    const keys = new Array(n);
    const acc = new Map();
    for (let i = 0; i < n; i++) {
      keys[i] = Math.round(posArr[i * 3] * 1e4) + '_' + Math.round(posArr[i * 3 + 1] * 1e4) + '_' + Math.round(posArr[i * 3 + 2] * 1e4);
    }
    for (let i = 0; i < n; i += 3) {
      const ax = posArr[i * 3], ay = posArr[i * 3 + 1], az = posArr[i * 3 + 2];
      const bx = posArr[i * 3 + 3] - ax, by = posArr[i * 3 + 4] - ay, bz = posArr[i * 3 + 5] - az;
      const cx = posArr[i * 3 + 6] - ax, cy = posArr[i * 3 + 7] - ay, cz = posArr[i * 3 + 8] - az;
      const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
      for (let j = 0; j < 3; j++) {
        let a = acc.get(keys[i + j]);
        if (!a) { a = [0, 0, 0]; acc.set(keys[i + j], a); }
        a[0] += nx; a[1] += ny; a[2] += nz;
      }
    }
    for (let i = 0; i < n; i++) {
      const a = acc.get(keys[i]);
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      nor[i * 3] = a[0] / l; nor[i * 3 + 1] = a[1] / l; nor[i * 3 + 2] = a[2] / l;
    }
    g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    return g;
  };

  // Append an arbitrary geometry (flat, transformed, vertex-coloured) into a wind Builder
  function appendGeo(T, B, geo, matrix, colorFn, bend, phase, wd) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position;
    const v = new T.Vector3();
    const c = new T.Color();
    for (let i = 0; i < p.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        v.fromBufferAttribute(p, i + j).applyMatrix4(matrix);
        colorFn(v, c);
        B.vert(v, c, bend, phase, wd);
      }
    }
  }

  // Merge non-indexed geometries sharing position / normal / color
  function mergeGeos(T, geos) {
    let total = 0;
    for (const g of geos) total += g.attributes.position.count;
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    let o = 0;
    for (const g of geos) {
      const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
      pos.set(p.array, o * 3);
      if (n) nor.set(n.array, o * 3);
      if (c) col.set(c.array, o * 3);
      else col.fill(1, o * 3, (o + p.count) * 3);
      o += p.count;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    out.setAttribute('color', new T.BufferAttribute(col, 3));
    return out;
  }

  // Merge static coloured parts (body, antennae, legs) into one geometry
  function mergeStatic(T, parts) {
    const list = parts.map((p) => {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
      return { g, matrix: p.matrix, color: p.color };
    });
    let total = 0;
    for (const it of list) total += it.g.attributes.position.count;
    const pos = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const v = new T.Vector3();
    let o = 0;
    for (const it of list) {
      const gp = it.g.attributes.position;
      for (let i = 0; i < gp.count; i++) {
        v.fromBufferAttribute(gp, i).applyMatrix4(it.matrix);
        pos[(o + i) * 3] = v.x; pos[(o + i) * 3 + 1] = v.y; pos[(o + i) * 3 + 2] = v.z;
        col[(o + i) * 3] = it.color.r; col[(o + i) * 3 + 1] = it.color.g; col[(o + i) * 3 + 2] = it.color.b;
      }
      o += gp.count;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('color', new T.BufferAttribute(col, 3));
    out.computeVertexNormals();
    return out;
  }

  function makeGrainTexture(T, seed, size) {
    const S = size || 128;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const n = fbm(x * 0.16 + seed, y * 0.16 + seed * 1.7, seed * 0.6, 4);
        const speck = hash(x + seed, y, seed * 2.3);
        const pore = hash(x * 0.5 + seed * 3.1, y * 0.5 + 7.7, seed);
        let v = 126 + (n - 0.5) * 130 + (speck - 0.5) * 72 + (pore - 0.5) * 52;
        v = Math.max(0, Math.min(255, v));
        const k = (y * S + x) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
        img.data[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  function makeMossBumpTexture(T) {
    const S = 128;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const b1 = fbm(x * 0.14 + 1.3, y * 0.14 + 4.1, 2.7, 3);
        const b2 = fbm(x * 0.38 + 5.1, y * 0.38 + 1.9, 7.3, 2);
        const fine = hash(x + 3.1, y + 7.7, 1.9);
        let v = 128 + (b1 - 0.5) * 190 + (b2 - 0.5) * 110 + (fine - 0.5) * 34;
        v = Math.max(0, Math.min(255, v));
        const k = (y * S + x) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
        img.data[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  // Shared wind shader (stems bend from base, petals flutter slightly)
  function attachWind(T, mat, uTime, uWind) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.uniforms.uWind = uWind;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           attribute float aBend;
           attribute float aPhase;
           attribute vec3 aWind;
           uniform float uTime;
           uniform float uWind;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           {
             float b = aBend * aBend;
             float gust = sin(uTime * 1.35 + aPhase) * 0.05 + sin(uTime * 2.7 + aPhase * 1.7 + aBend * 2.6) * 0.016;
             float flutter = sin(uTime * 3.4 + aPhase * 2.1 + aBend * 5.0) * 0.006;
             transformed += aWind * ((gust + flutter) * b * uWind);
             transformed.y -= abs(gust) * b * uWind * 0.3;
           }`
        );
    };
    mat.customProgramCacheKey = () => 'garden-flora-wind-v2';
    return mat;
  }

  // JS mirror of the wind shader (anchors the butterfly on the moving flower)
  function windOffset(bend, phase, windDir, wind, time) {
    const b = bend * bend;
    const gust = Math.sin(time * 1.35 + phase) * 0.05 + Math.sin(time * 2.7 + phase * 1.7 + bend * 2.6) * 0.016;
    const flutter = Math.sin(time * 3.4 + phase * 2.1 + bend * 5.0) * 0.006;
    return {
      x: windDir.x * (gust + flutter) * b * wind,
      y: -Math.abs(gust) * b * wind * 0.3,
      z: windDir.z * (gust + flutter) * b * wind,
    };
  }

  // ──────────────────────────────────────────────────────────────
  // Moss mound (height field shared with stones / plant bases)
  // ──────────────────────────────────────────────────────────────
  const MOUND_R = 0.98, MOUND_H = 0.30;
  function moundHeight(x, z) {
    const q = 1 - (x / MOUND_R) * (x / MOUND_R) - (z / MOUND_R) * (z / MOUND_R);
    return q > 0 ? MOUND_H * Math.pow(q, 0.62) : 0;
  }

  function moundR(nx, ny, nz) {
    const az = Math.atan2(nz, nx);
    const lobe = 1 + 0.05 * Math.sin(az * 3 + 0.4) + 0.03 * Math.sin(az * 5 - 1.0) + 0.018 * Math.sin(az * 8 + 2.4);
    const n1 = fbm(nx * 1.5 + 3.1, ny * 1.5 + 1.7, nz * 1.5 + 5.3, 3);
    const n2 = fbm(nx * 4.4 + 7.7, ny * 4.4 + 2.2, nz * 4.4 + 1.1, 2);
    const n3 = fbm(nx * 9.5 + 1.3, ny * 9.5 + 4.7, nz * 9.5 + 8.1, 2);
    return { r: lobe * (1 + 0.19 * (n1 - 0.5) + 0.08 * (n2 - 0.5) + 0.06 * (n3 - 0.5)), n1, n2, n3 };
  }
  // Exact height of the deformed moss mesh above (x, z)
  function moundSurface(x, z) {
    let nx = x / MOUND_R, nz = z / MOUND_R;
    let ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz));
    let r = 1;
    for (let k = 0; k < 3; k++) {
      r = moundR(nx, ny, nz).r;
      nx = x / (MOUND_R * r);
      nz = z / (MOUND_R * r);
      ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz));
    }
    r = moundR(nx, ny, nz).r;
    return ny * r * MOUND_H;
  }

  function buildMossMound(T) {
    const geo = new T.SphereGeometry(1, 48, 24);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cDeep = new T.Color(0x13220e), cMid = new T.Color(0x2b451a), cTop = new T.Color(0x5a782a), cTip = new T.Color(0x9ea645);
    const tmp = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i), ny = pos.getY(i), nz = pos.getZ(i);
      const mr = moundR(nx, ny, nz);
      const r = mr.r;
      const n2 = mr.n2, n3 = mr.n3;
      const px = nx * r * MOUND_R;
      const pz = nz * r * MOUND_R;
      let py = ny >= 0 ? ny * r * MOUND_H : ny * r * 0.030 - 0.006;
      if (py < -0.018) py = -0.018 - (py + 0.018) * 0.12;
      pos.setXYZ(i, px, py, pz);

      const hN = clamp01((ny + 0.35) / 1.2);
      tmp.copy(cDeep)
        .lerp(cMid, clamp01(hN * 1.6))
        .lerp(cTop, clamp01((hN - 0.45) * 1.7))
        .lerp(cTip, clamp01((n2 - 0.54) * 3.2) * 0.65);
      const shade = (0.56 + 0.62 * n2) * (0.74 + 0.5 * n3);
      colors[i * 3] = tmp.r * shade;
      colors[i * 3 + 1] = tmp.g * shade;
      colors[i * 3 + 2] = tmp.b * shade;
    }
    geo.setAttribute('color', new T.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const bump = makeMossBumpTexture(T);
    bump.repeat.set(4, 4);
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.97,
      metalness: 0,
      bumpMap: bump,
      bumpScale: 4.2,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.name = 'moss-mound';
    return mesh;
  }

  // Tiny moss rosette (5 splayed blades, instanced across the mound)
  function makeSprigGeometry(T) {
    const b = new Builder();
    const cRoot = new T.Color(0x233d17), cMid = new T.Color(0x587b2c), cTip = new T.Color(0x9ab548);
    const zero = new T.Vector3(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.35 * k;
      const dx = Math.cos(a), dz = Math.sin(a);
      const px = -dz, pz = dx; // lateral
      const w0 = 0.26, w1 = 0.05;
      const p0 = new T.Vector3(-px * w0, 0.02, -pz * w0);
      const p1 = new T.Vector3(px * w0, 0.02, pz * w0);
      const p2 = new T.Vector3(dx * 0.62 + px * w1, 0.72, dz * 0.62 + pz * w1);
      const p3 = new T.Vector3(dx * 0.62 - px * w1, 0.72, dz * 0.62 - pz * w1);
      b.tri(p0, p1, p2, cRoot, cRoot, cTip, 0, 0, 0, 0, zero);
      b.tri(p0, p2, p3, cRoot, cTip, cMid, 0, 0, 0, 0, zero);
    }
    const g = b.build(T);
    g.deleteAttribute('aBend');
    g.deleteAttribute('aPhase');
    g.deleteAttribute('aWind');
    return g;
  }

  function buildSprigs(T, count, blockers) {
    const geo = makeSprigGeometry(T);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: T.DoubleSide });
    const inst = new T.InstancedMesh(geo, mat, count);
    inst.name = 'moss-sprigs';
    inst.frustumCulled = false;
    const dummy = new T.Object3D();
    const up = new T.Vector3(0, 1, 0);
    const dir = new T.Vector3();
    const n = new T.Vector3();
    const tint = new T.Color();
    let placed = 0;
    for (let i = 0; i < count; i++) {
      const ang = i * 2.399963 + hash(i * 1.31, 2.7, 9.1) * 0.7;
      const rr = Math.sqrt((i + 0.5) / count) * 0.99;
      const rim = rr > 0.90 ? (rr - 0.90) / 0.09 : 0; // 0..1 toward the edge
      const rrS = rim > 0 ? 0.955 : rr;
      const rrOut = rrS + rim * 0.045 * hash(i * 4.3, 1.1, 7.7);
      const x = Math.cos(ang) * rrS, z = Math.sin(ang) * rrS;
      if (blockers) {
        let blocked = false;
        for (const b of blockers) {
          const bx = (x - b.x) / (b.sx * 1.30), bz = (z - b.z) / (b.sz * 1.30);
          if (bx * bx + bz * bz < 1) { blocked = true; break; }
        }
        if (blocked) continue;
      }
      const y = moundSurface(x, z);
      if (y <= 0.004) continue;
      const e = 0.03;
      const dx = (moundSurface(x + e, z) - moundSurface(x - e, z)) / (2 * e);
      const dz = (moundSurface(x, z + e) - moundSurface(x, z - e)) / (2 * e);
      n.set(-dx, 1, -dz).normalize();
      const r1 = hash(i * 0.73, 4.1, 1.9), r2 = hash(i * 2.11, 7.3, 3.3), r3 = hash(i * 3.7, 1.3, 6.1);
      dummy.position.set(
        rim > 0 ? Math.cos(ang) * rrOut : x,
        y - 0.004 - rim * 0.018,
        rim > 0 ? Math.sin(ang) * rrOut : z
      );
      dir.copy(n).lerp(up, (0.35 + r3 * 0.25) * (1 - rim * 0.75)).normalize();
      dummy.quaternion.setFromUnitVectors(up, dir);
      dummy.rotateY(r1 * TAU);
      const rimBoost = rim > 0 ? 1.25 : rr > 0.78 ? 1.12 : 1;
      const sc = (0.026 + r2 * 0.024) * rimBoost;
      dummy.scale.set(sc * (0.95 + r3 * 0.4), sc * (0.75 + r1 * 0.55), sc * (0.95 + r3 * 0.4));
      dummy.updateMatrix();
      inst.setMatrixAt(placed, dummy.matrix);
      tint.setRGB(0.78 + r2 * 0.38, 0.86 + r3 * 0.3, 0.6 + r1 * 0.4);
      inst.setColorAt(placed, tint);
      placed++;
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    return inst;
  }

  // ──────────────────────────────────────────────────────────────
  // River stones (smooth grey pebbles)
  // ──────────────────────────────────────────────────────────────
  function buildStoneGeo(T, sx, sy, sz, seed, cx, cy, cz) {
    const geo = new T.IcosahedronGeometry(1, 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cDark = new T.Color(0x484d48), cMid = new T.Color(0x8a8e87), cLight = new T.Color(0xb6b8ad), cSpeck = new T.Color(0xdad9cc);
    const tmp = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      let nx = pos.getX(i), ny = pos.getY(i), nz = pos.getZ(i);
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const n1 = fbm(nx * 1.25 + seed, ny * 1.25 + seed * 0.6, nz * 1.25 + seed * 1.4, 3);
      const n2 = fbm(nx * 4.8 + seed * 1.9, ny * 4.8 + seed * 0.3, nz * 4.8 + seed, 2);
      const n3 = fbm(nx * 17 + seed, ny * 17 + seed * 2, nz * 17 + seed * 0.5, 2);
      const r = 1 + 0.30 * (n1 - 0.5) + 0.11 * (n2 - 0.5) + 0.04 * (n3 - 0.5);
      pos.setXYZ(i, nx * r * sx + cx, ny * r * sy + cy, nz * r * sz + cz);

      tmp.copy(cDark).lerp(cMid, clamp01(ny * 0.55 + 0.55));
      tmp.lerp(cLight, clamp01((n1 - 0.5) * 3.0) * 0.65);
      tmp.lerp(cSpeck, clamp01((n3 - 0.55) * 5.5) * 0.7);
      const shade = 0.84 + 0.3 * n2;
      colors[i * 3] = tmp.r * shade;
      colors[i * 3 + 1] = tmp.g * shade;
      colors[i * 3 + 2] = tmp.b * shade;
    }
    const nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const nx = (pos.getX(i) - cx) / sx, ny = (pos.getY(i) - cy) / sy, nz = (pos.getZ(i) - cz) / sz;
      const l = Math.hypot(nx, ny, nz) || 1;
      nor.setXYZ(i, nx / l, ny / l, nz / l);
    }
    geo.setAttribute('color', new T.BufferAttribute(colors, 3));
    return geo;
  }

  // ──────────────────────────────────────────────────────────────
  // Generic tube along a curve (stems, rachises, antennae, stalks)
  // ──────────────────────────────────────────────────────────────
  function addTube(T, B, curve, segs, radial, radFn, colFn, bendFn, phase, wd) {
    const UP = new T.Vector3(0, 1, 0);
    const rings = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      let side = new T.Vector3().crossVectors(tan, UP);
      if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
      side.normalize();
      const nrm = new T.Vector3().crossVectors(side, tan).normalize();
      const r = radFn(t);
      const ring = [];
      for (let k = 0; k < radial; k++) {
        const a = (k / radial) * TAU;
        ring.push(p.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(nrm, Math.sin(a) * r));
      }
      rings.push({ ring, t });
    }
    for (let i = 0; i < segs; i++) {
      const A = rings[i], Bn = rings[i + 1];
      const ca = colFn(A.t), cb = colFn(Bn.t);
      for (let k = 0; k < radial; k++) {
        const k2 = (k + 1) % radial;
        B.tri(A.ring[k], Bn.ring[k], Bn.ring[k2], ca, cb, cb, bendFn(A.t), bendFn(Bn.t), bendFn(Bn.t), phase, wd);
        B.tri(A.ring[k], Bn.ring[k2], A.ring[k2], ca, cb, ca, bendFn(A.t), bendFn(Bn.t), bendFn(A.t), phase, wd);
      }
    }
  }

  // ──────────────────────────────────────────────────────────────
  // Cosmos feathery leaf (thread-like leaflets on a thin rachis)
  // ──────────────────────────────────────────────────────────────
  function addThread(T, B, Q, D, L, W, droop, c0, c1, bend0, bend1, phase, wd) {
    const UP = new T.Vector3(0, 1, 0);
    const SEG = 4;
    const Wv = new T.Vector3().crossVectors(D, UP);
    if (Wv.lengthSq() < 1e-5) Wv.set(1, 0, 0);
    Wv.normalize();
    const Uv = new T.Vector3().crossVectors(Wv, D).normalize();
    const nodes = [];
    for (let i = 0; i <= SEG; i++) {
      const s = i / SEG;
      const c = Q.clone().addScaledVector(D, L * s);
      c.y -= droop * L * s * s;
      const w = W * Math.pow(1 - s, 0.62) + 0.0008;
      nodes.push({
        mid: c.clone().addScaledVector(Uv, w * 0.35),
        lft: c.clone().addScaledVector(Uv, -w * 0.15).addScaledVector(Wv, -w),
        rgt: c.clone().addScaledVector(Uv, -w * 0.15).addScaledVector(Wv, w),
        s,
      });
    }
    for (let i = 0; i < SEG; i++) {
      const a = nodes[i], b = nodes[i + 1];
      const cmA = c0.clone().lerp(c1, a.s), cmB = c0.clone().lerp(c1, b.s);
      const ceA = c0.clone().lerp(c1, a.s * 0.5), ceB = c0.clone().lerp(c1, b.s * 0.5);
      const bA = bend0 + (bend1 - bend0) * a.s, bB = bend0 + (bend1 - bend0) * b.s;
      B.tri(a.mid, a.lft, b.lft, cmA, ceA, ceB, bA, bA, bB, phase, wd);
      B.tri(a.mid, b.lft, b.mid, cmA, ceB, cmB, bA, bB, bB, phase, wd);
      B.tri(a.mid, b.rgt, a.rgt, cmA, ceB, ceA, bA, bB, bA, phase, wd);
      B.tri(a.mid, b.mid, b.rgt, cmA, cmB, ceB, bA, bB, bB, phase, wd);
    }
  }

  function addLeaf(T, B, P, dir, len, phase, wd, bendBase, seed) {
    const UP = new T.Vector3(0, 1, 0);
    const SEG = 8;
    const pts = [];
    for (let i = 0; i <= SEG; i++) {
      const s = i / SEG;
      const p = P.clone().addScaledVector(dir, len * 0.92 * s);
      p.y -= 0.30 * len * s * s;
      pts.push(p);
    }
    const curve = new T.CatmullRomCurve3(pts);
    addTube(
      T, B, curve, 8, 4,
      (t) => 0.0042 * (1 - 0.6 * t) + 0.0012,
      (t) => new T.Color(0x4d6f2d).lerp(new T.Color(0x6c8f3b), t),
      (t) => bendBase + t * 0.10, phase, wd
    );
    const c0 = new T.Color(0x3b5e26), c1 = new T.Color(0x6e9440);
    const pairs = 6;
    for (let k = 0; k < pairs; k++) {
      const s = 0.15 + k * 0.155;
      const Q = curve.getPoint(s);
      const Tn = curve.getTangent(s).normalize();
      const sideAxis = new T.Vector3().crossVectors(Tn, UP).normalize();
      for (const sd of [-1, 1]) {
        const L = len * 0.36 * (1 - 0.34 * s) * (0.88 + 0.24 * hash(k * 1.7 + sd, seed, 2.1));
        const D = new T.Vector3().addScaledVector(sideAxis, sd * 0.86).addScaledVector(Tn, 0.42).addScaledVector(UP, -0.30).normalize();
        addThread(T, B, Q, D, L, 0.0078, 0.36, c0, c1, bendBase + s * 0.10, bendBase + s * 0.10 + 0.05, phase, wd);
      }
    }
    const Qe = curve.getPoint(0.94);
    const Te = curve.getTangent(0.94).normalize();
    const Dt = Te.clone().addScaledVector(UP, -0.24).normalize();
    addThread(T, B, Qe, Dt, len * 0.34, 0.008, 0.18, c0, c1, bendBase + 0.10, bendBase + 0.16, phase, wd);
  }

  // ──────────────────────────────────────────────────────────────
  // Cosmos petal texture (veins + colour gradient)
  // ──────────────────────────────────────────────────────────────
  function makePetalTexture(T, kind) {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const pal = {
      pink: {
        stops: [[0, '#fff4f8'], [0.16, '#fcd6e2'], [0.48, '#f7afc9'], [0.8, '#f296b9'], [1, '#ea85ad']],
        vein: 'rgba(196, 86, 124, 0.40)', vein2: 'rgba(255, 255, 255, 0.34)', edge: 'rgba(214, 110, 148, 0.32)',
      },
      white: {
        stops: [[0, '#fdfbf4'], [0.34, '#f8f4e8'], [0.72, '#f3eddd'], [1, '#ebe2cf']],
        vein: 'rgba(158, 146, 118, 0.42)', vein2: 'rgba(255, 255, 255, 0.55)', edge: 'rgba(190, 174, 140, 0.36)',
      },
      magenta: {
        stops: [[0, '#fde4ef'], [0.15, '#f19fc2'], [0.4, '#e15290'], [0.76, '#d02b78'], [1, '#bc1c64']],
        vein: 'rgba(126, 16, 60, 0.44)', vein2: 'rgba(255, 190, 215, 0.3)', edge: 'rgba(150, 20, 74, 0.32)',
      },
    }[kind];
    const Y = (v) => (1 - v) * S;
    const grad = g.createLinearGradient(0, Y(0), 0, Y(1));
    for (const [t, col] of pal.stops) grad.addColorStop(t, col);
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);

    // soft longitudinal sheen
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.5) / 9;
      g.strokeStyle = i % 2 ? pal.vein2 : 'rgba(0,0,0,0.045)';
      g.lineWidth = 3 + (i % 3);
      g.beginPath();
      g.moveTo(S * 0.5, Y(0.0));
      g.quadraticCurveTo(S * (0.25 + u * 0.5), Y(0.5), S * u, Y(1));
      g.stroke();
    }
    // radial veins
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      g.strokeStyle = pal.vein;
      g.lineWidth = 1.1 + 0.7 * hash(i * 1.3, 2.2, 4.4);
      g.beginPath();
      g.moveTo(S * 0.5, Y(0.02));
      g.quadraticCurveTo(S * (0.5 + (u - 0.5) * 0.55), Y(0.5), S * (0.04 + u * 0.92), Y(0.985));
      g.stroke();
    }
    // fine secondary veins
    for (let i = 0; i < 26; i++) {
      const u = (i + 0.5) / 26;
      g.strokeStyle = 'rgba(255,255,255,0.11)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(S * 0.5, Y(0.06));
      g.quadraticCurveTo(S * (0.5 + (u - 0.5) * 0.5), Y(0.55), S * (0.05 + u * 0.9), Y(0.94));
      g.stroke();
    }
    // tip edge shading
    const eg = g.createLinearGradient(0, Y(0.8), 0, Y(1));
    eg.addColorStop(0, 'rgba(0,0,0,0)');
    eg.addColorStop(1, pal.edge);
    g.fillStyle = eg;
    g.fillRect(0, 0, S, S * 0.2);

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // ──────────────────────────────────────────────────────────────
  // Cosmos flower head: 8 notched petals + yellow disc florets + calyx
  // ──────────────────────────────────────────────────────────────
  function addFlower(T, o, builders, W) {
    const { greenB, discB } = builders;
    const PB = builders.petals[o.color];
    const C = o.center;
    const N = o.normal.clone().normalize();
    const X = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), N);
    if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
    X.normalize();
    const Y = new T.Vector3().crossVectors(N, X).normalize();

    const COLS = 7, ROWS = 10;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * TAU + (hash(i * 1.7, o.seed, 3.1) - 0.5) * 0.16 + o.spin;
      const len = o.radius * (0.89 + 0.17 * hash(i * 2.3, o.seed, 5.2));
      const wid = len * (0.58 + 0.09 * hash(i * 3.1, o.seed, 1.4));
      const twist = (hash(i * 4.3, o.seed, 7.7) - 0.5) * 0.38;
      const lift = 0.06 + 0.16 * hash(i * 5.1, o.seed, 2.2);
      const ruffleA = (hash(i * 6.7, o.seed, 3.9) - 0.5) * 0.15;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const axis = new T.Vector3().addScaledVector(X, ca).addScaledVector(Y, sa);
      const lat0 = new T.Vector3().addScaledVector(X, -sa).addScaledVector(Y, ca);

      const grid = [];
      for (let r = 0; r <= ROWS; r++) {
        const v = r / ROWS;
        const row = [];
        for (let cIdx = 0; cIdx <= COLS; cIdx++) {
          const xi = (cIdx / COLS) * 2 - 1;
          const notch = 0.085 * Math.exp(-(xi / 0.16) * (xi / 0.16));
          const Lf = Math.sqrt(Math.max(0.04, 1 - 0.78 * xi * xi)) - notch;
          const wenv = 0.13 + 0.87 * smooth01(Math.min(1, v / 0.58));
          const along = v * len * Lf;
          const lat = xi * (wid * 0.5) * wenv;
          const tw = twist * v;
          const latV = lat0.clone().multiplyScalar(Math.cos(tw)).addScaledVector(N, Math.sin(tw) * 0.8);
          const z = len * (lift * v * 0.5 - 0.20 * v * v * Lf)
            + len * ruffleA * Math.sin(xi * Math.PI * 1.5 + i * 1.3) * v * v
            + len * 0.02 * Math.sin(v * Math.PI * 2 + i) * Math.abs(xi);
          const p = C.clone().addScaledVector(axis, along).addScaledVector(latV, lat).addScaledVector(N, z);
          const shade = (0.76 + 0.24 * smooth01(Math.min(1, v / 0.32))) * (0.95 + 0.08 * hash(i * 2.1 + xi, o.seed, 1.1));
          row.push({ p, u: (xi + 1) / 2, v, shade });
        }
        grid.push(row);
      }
      const cTmp = new T.Color();
      for (let r = 0; r < ROWS; r++) {
        for (let cIdx = 0; cIdx < COLS; cIdx++) {
          const a = grid[r][cIdx], b = grid[r][cIdx + 1], c2 = grid[r + 1][cIdx], d = grid[r + 1][cIdx + 1];
          const vert = (nd) => {
            cTmp.setRGB(nd.shade, nd.shade, nd.shade);
            PB.vertUV(nd.p, cTmp, 1.0 + 0.16 * nd.v, o.phase, W, nd.u, nd.v);
          };
          vert(a); vert(b); vert(d);
          vert(a); vert(d); vert(c2);
        }
      }
    }

    // ── disc florets ──
    const up = new T.Vector3(0, 1, 0);
    const cBase = new T.Color(0xd08a16), cTip = new T.Color(0xffd23c);
    const floretGeo = new T.CylinderGeometry(0.0062, 0.0048, 1, 4, 1, false);
    const mat4 = new T.Matrix4();
    const quat = new T.Quaternion();
    const pos = new T.Vector3();
    const scl = new T.Vector3();
    for (let k = 0; k < 64; k++) {
      const rr = 0.056 * Math.sqrt((k + 0.5) / 64);
      const phi = k * 2.399963;
      const h = 0.022 + 0.020 * (rr / 0.056) + 0.004 * hash(k * 1.7, o.seed, 3.3);
      const radial = new T.Vector3().addScaledVector(X, Math.cos(phi)).addScaledVector(Y, Math.sin(phi));
      const dir = N.clone().addScaledVector(radial, 0.22 + 0.55 * (rr / 0.056)).normalize();
      const base = C.clone().addScaledVector(radial, rr).addScaledVector(N, -0.004);
      quat.setFromUnitVectors(up, dir);
      pos.copy(base).addScaledVector(dir, h * 0.5);
      scl.set(1, h, 1);
      mat4.compose(pos, quat, scl);
      const bCol = cBase.clone().lerp(cTip, 0.3 + 0.5 * (rr / 0.056));
      appendGeo(T, discB, floretGeo, mat4, (v, c) => {
        const t = clamp01(v.distanceTo(base) / h);
        c.copy(bCol).lerp(cTip, Math.pow(t, 1.4));
      }, 1.05, o.phase, W);
    }
    // outer ray florets
    for (let k = 0; k < 16; k++) {
      const phi = (k / 16) * TAU + 0.17;
      const h = 0.046 + 0.012 * hash(k * 2.1, o.seed, 6.2);
      const radial = new T.Vector3().addScaledVector(X, Math.cos(phi)).addScaledVector(Y, Math.sin(phi));
      const dir = N.clone().addScaledVector(radial, 0.95).normalize();
      const base = C.clone().addScaledVector(radial, 0.059).addScaledVector(N, -0.008);
      quat.setFromUnitVectors(up, dir);
      pos.copy(base).addScaledVector(dir, h * 0.5);
      scl.set(1.25, h, 1.25);
      mat4.compose(pos, quat, scl);
      const bCol = cBase.clone().lerp(cTip, 0.6);
      const tCol = new T.Color(0xffe066);
      appendGeo(T, discB, floretGeo, mat4, (v, c) => {
        const t = clamp01(v.distanceTo(base) / h);
        c.copy(bCol).lerp(tCol, Math.pow(t, 1.2));
      }, 1.06, o.phase, W);
    }
    // green receptacle dome
    const recGeo = new T.SphereGeometry(1, 14, 10);
    const recQ = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), N);
    const recM = new T.Matrix4().compose(C.clone().addScaledVector(N, -0.012), recQ, new T.Vector3(0.056, 0.056, 0.022));
    const rc0 = new T.Color(0x8a5a1c), rc1 = new T.Color(0xb07a22);
    appendGeo(T, greenB, recGeo, recM, (v, c) => {
      c.copy(rc0).lerp(rc1, clamp01((v.y - C.y) * 2 + 0.5));
    }, 1.0, o.phase, W);

    // calyx sepals (behind petals)
    const s0 = new T.Color(0x4a6c2b), s1 = new T.Color(0x6d8e3b);
    for (let i = 0; i < 8; i++) {
      const phi = (i / 8) * TAU + 0.33;
      const R = new T.Vector3().addScaledVector(X, Math.cos(phi)).addScaledVector(Y, Math.sin(phi));
      const D = R.clone().multiplyScalar(0.82).addScaledVector(N, -0.42).normalize();
      const Q = C.clone().addScaledVector(R, 0.022).addScaledVector(N, -0.02);
      addThread(T, greenB, Q, D, 0.088, 0.021, -0.10, s0, s1, 1.0, 1.03, o.phase, W);
    }
    return { X, Y, N, C };
  }

  // Petal geometry with UVs (separate pass so the builder keeps uv per vertex)
  function PetalBuilder() {
    Builder.call(this);
    this.uv = [];
  }
  PetalBuilder.prototype = Object.create(Builder.prototype);
  PetalBuilder.prototype.constructor = PetalBuilder;
  PetalBuilder.prototype.vertUV = function (p, c, bend, phase, wd, u, v) {
    this.vert(p, c, bend, phase, wd);
    this.uv.push(u, v);
  };
  PetalBuilder.prototype.buildWithUV = function (T) {
    const g = this.build(T);
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    return g;
  };

  // ──────────────────────────────────────────────────────────────
  // Swallowtail butterfly (blue morpho-swallowtail per references)
  // ──────────────────────────────────────────────────────────────
  const WING_BOX = {
    fore: { x0: -0.02, x1: 0.335, y0: -0.045, y1: 0.25 },
    hind: { x0: -0.02, x1: 0.25, y0: -0.39, y1: 0.05 },
  };

  function wingPath(kind, px, py) {
    const p = new Path2D();
    if (kind === 'fore') {
      p.moveTo(px(0.00), py(0.00));
      p.bezierCurveTo(px(0.015), py(0.085), px(0.075), py(0.185), px(0.185), py(0.222));
      p.bezierCurveTo(px(0.245), py(0.240), px(0.305), py(0.222), px(0.315), py(0.180));
      p.bezierCurveTo(px(0.302), py(0.135), px(0.275), py(0.095), px(0.240), py(0.068));
      p.bezierCurveTo(px(0.185), py(0.025), px(0.105), py(-0.012), px(0.0), py(-0.022));
    } else {
      p.moveTo(px(0.00), py(0.012));
      p.bezierCurveTo(px(0.055), py(0.038), px(0.135), py(0.032), px(0.188), py(0.006));
      p.bezierCurveTo(px(0.222), py(-0.018), px(0.236), py(-0.062), px(0.228), py(-0.108));
      p.bezierCurveTo(px(0.220), py(-0.145), px(0.200), py(-0.172), px(0.178), py(-0.200));
      p.bezierCurveTo(px(0.186), py(-0.238), px(0.192), py(-0.300), px(0.178), py(-0.368));
      p.bezierCurveTo(px(0.162), py(-0.312), px(0.152), py(-0.252), px(0.142), py(-0.214));
      p.bezierCurveTo(px(0.118), py(-0.236), px(0.078), py(-0.232), px(0.056), py(-0.202));
      p.bezierCurveTo(px(0.032), py(-0.150), px(0.012), py(-0.072), px(0.00), py(-0.020));
    }
    p.closePath();
    return p;
  }

  function makeWingTexture(T, kind) {
    const box = WING_BOX[kind];
    const S = 1200;
    const Wd = Math.round((box.x1 - box.x0) * S);
    const Hd = Math.round((box.y1 - box.y0) * S);
    const canvas = document.createElement('canvas');
    canvas.width = Wd;
    canvas.height = Hd;
    const g = canvas.getContext('2d');
    const px = (x) => (x - box.x0) * S;
    const py = (y) => (box.y1 - y) * S;
    const path = wingPath(kind, px, py);
    const BLACK = '#0a0b11';

    g.save();
    g.clip(path);
    // deep black base
    g.fillStyle = BLACK;
    g.fillRect(0, 0, Wd, Hd);
    // iridescent blue field
    const grad = kind === 'fore'
      ? g.createLinearGradient(px(0.01), py(0.01), px(0.31), py(0.20))
      : g.createLinearGradient(px(0.0), py(0.0), px(0.17), py(-0.34));
    if (kind === 'fore') {
      grad.addColorStop(0, '#62f1e6');
      grad.addColorStop(0.3, '#34d5df');
      grad.addColorStop(0.62, '#22a9dd');
      grad.addColorStop(0.86, '#2079d8');
      grad.addColorStop(1, '#235dcc');
    } else {
      grad.addColorStop(0, '#5cede2');
      grad.addColorStop(0.34, '#2fcfdc');
      grad.addColorStop(0.68, '#209fdb');
      grad.addColorStop(1, '#2262d0');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, Wd, Hd);

    // lighter cyan shimmer streaks in the cells
    g.globalAlpha = 0.35;
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.5) / 7;
      g.strokeStyle = '#9ff4ec';
      g.lineWidth = 9;
      g.beginPath();
      if (kind === 'fore') {
        g.moveTo(px(0.02), py(0.01));
        g.quadraticCurveTo(px(0.06 + u * 0.16), py(0.03 + u * 0.11), px(0.14 + u * 0.14), py(0.06 + u * 0.13));
      } else {
        g.moveTo(px(0.01), py(0.0));
        g.quadraticCurveTo(px(0.05 + u * 0.08), py(-0.04 - u * 0.08), px(0.10 + u * 0.09), py(-0.09 - u * 0.16));
      }
      g.stroke();
    }
    g.globalAlpha = 1;

    // hindwing bright-blue submarginal ovals
    if (kind === 'hind') {
      const ovals = [
        [0.198, -0.072, 0.010, 0.016, -0.5],
        [0.194, -0.106, 0.011, 0.019, -0.35],
        [0.180, -0.146, 0.011, 0.019, -0.25],
        [0.158, -0.180, 0.010, 0.018, -0.15],
        [0.130, -0.206, 0.009, 0.016, -0.05],
      ];
      for (const [ox, oy, rx, ry, rot] of ovals) {
        g.save();
        g.translate(px(ox), py(oy));
        g.rotate(rot);
        g.fillStyle = '#2c60f4';
        g.beginPath();
        g.ellipse(0, 0, rx * S, ry * S, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#4d86ff';
        g.beginPath();
        g.ellipse(0, 0, rx * S * 0.55, ry * S * 0.62, 0, 0, TAU);
        g.fill();
        g.restore();
      }
    }

    // veins
    g.strokeStyle = BLACK;
    g.lineCap = 'round';
    const vein = (bx, by, tx, ty, bend, w) => {
      const dx = tx - bx, dy = ty - by;
      const l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(px(bx), py(by));
      g.quadraticCurveTo(px(bx + dx * 0.5 + nx * bend), py(by + dy * 0.5 + ny * bend), px(tx), py(ty));
      g.stroke();
    };
    if (kind === 'fore') {
      const targets = [[0.305, 0.196], [0.300, 0.156], [0.276, 0.116], [0.236, 0.076], [0.180, 0.040], [0.110, 0.012]];
      for (let i = 0; i < targets.length; i++) {
        vein(0.012, 0.004, targets[i][0], targets[i][1], 0.035 * (i % 2 ? -1 : 1), 5.6);
      }
      // cross vein near apex
      vein(0.205, 0.155, 0.262, 0.120, 0.015, 3.4);
      vein(0.150, 0.115, 0.215, 0.078, 0.012, 3.4);
    } else {
      const targets = [[0.218, -0.078], [0.206, -0.118], [0.184, -0.156], [0.156, -0.188], [0.112, -0.206], [0.064, -0.178], [0.030, -0.100]];
      for (let i = 0; i < targets.length; i++) {
        vein(0.010, 0.0, targets[i][0], targets[i][1], 0.03 * (i % 2 ? -1 : 1), 5.4);
      }
      vein(0.095, -0.115, 0.150, -0.148, 0.01, 3.2);
    }

    // black margin band
    g.strokeStyle = BLACK;
    g.lineWidth = 42;
    g.stroke(path);

    // cream marginal spots
    g.fillStyle = '#f3e7c2';
    const spots = kind === 'fore'
      ? [[0.300, 0.202, 0.008], [0.301, 0.178, 0.0085], [0.290, 0.153, 0.0085], [0.270, 0.125, 0.0085],
         [0.242, 0.099, 0.0085], [0.207, 0.075, 0.008], [0.168, 0.052, 0.008], [0.126, 0.030, 0.0075], [0.084, 0.011, 0.0065]]
      : [[0.222, -0.092, 0.0075], [0.216, -0.118, 0.008], [0.206, -0.146, 0.008], [0.190, -0.168, 0.008],
         [0.170, -0.190, 0.008], [0.146, -0.208, 0.0075], [0.165, -0.250, 0.007], [0.114, -0.222, 0.0075], [0.080, -0.214, 0.0075]];
    for (const [sx, sy, sr] of spots) {
      g.beginPath();
      g.ellipse(px(sx), py(sy), sr * S, sr * S, 0, 0, TAU);
      g.fill();
    }

    // orange-ringed eyespots on hindwing
    if (kind === 'hind') {
      const eye = (ex, ey, r) => {
        g.fillStyle = BLACK;
        g.beginPath(); g.ellipse(px(ex), py(ey), r * 1.16 * S, r * 1.16 * S, 0, 0, TAU); g.fill();
        g.fillStyle = '#f18a1e';
        g.beginPath(); g.ellipse(px(ex), py(ey), r * 0.94 * S, r * 0.94 * S, 0, 0, TAU); g.fill();
        g.fillStyle = BLACK;
        g.beginPath(); g.ellipse(px(ex), py(ey), r * 0.46 * S, r * 0.46 * S, 0, 0, TAU); g.fill();
        g.fillStyle = '#a9dcff';
        g.beginPath(); g.ellipse(px(ex - r * 0.30), py(ey + r * 0.30), r * 0.13 * S, r * 0.13 * S, 0, 0, TAU); g.fill();
      };
      eye(0.118, -0.152, 0.023);
      eye(0.070, -0.132, 0.020);
    }
    g.restore();

    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function makeWingGeo(T, kind) {
    const sh = new T.Shape();
    if (kind === 'fore') {
      sh.moveTo(0.00, 0.00);
      sh.bezierCurveTo(0.015, 0.085, 0.075, 0.185, 0.185, 0.222);
      sh.bezierCurveTo(0.245, 0.240, 0.305, 0.222, 0.315, 0.180);
      sh.bezierCurveTo(0.302, 0.135, 0.275, 0.095, 0.240, 0.068);
      sh.bezierCurveTo(0.185, 0.025, 0.105, -0.012, 0.0, -0.022);
    } else {
      sh.moveTo(0.00, 0.012);
      sh.bezierCurveTo(0.055, 0.038, 0.135, 0.032, 0.188, 0.006);
      sh.bezierCurveTo(0.222, -0.018, 0.236, -0.062, 0.228, -0.108);
      sh.bezierCurveTo(0.220, -0.145, 0.200, -0.172, 0.178, -0.200);
      sh.bezierCurveTo(0.186, -0.238, 0.192, -0.300, 0.178, -0.368);
      sh.bezierCurveTo(0.162, -0.312, 0.152, -0.252, 0.142, -0.214);
      sh.bezierCurveTo(0.118, -0.236, 0.078, -0.232, 0.056, -0.202);
      sh.bezierCurveTo(0.032, -0.150, 0.012, -0.072, 0.00, -0.020);
    }
    sh.closePath();
    const geo = new T.ShapeGeometry(sh, 16);
    const box = WING_BOX[kind];
    const p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      uv.setXY(i, (p.getX(i) - box.x0) / (box.x1 - box.x0), (p.getY(i) - box.y0) / (box.y1 - box.y0));
    }
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  function buildButterfly(T) {
    const bfly = new T.Group();
    bfly.name = 'blue-swallowtail';
    bfly.scale.setScalar(0.76);
    bfly.rotation.set(0.08, 1.2, 0);

    // ── static body merged into one mesh ──
    const parts = [];
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const Q = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
    const compose = (px, py, pz, q, sx, sy, sz) => new T.Matrix4().compose(V(px, py, pz), q || new T.Quaternion(), V(sx, sy, sz));
    const bodyCol = new T.Color(0x17151c), eyeCol = new T.Color(0x050507), antCol = new T.Color(0x141218), legCol = new T.Color(0x1b1920);

    parts.push({ geo: new T.SphereGeometry(1, 16, 12), matrix: compose(0, 0, 0.008, null, 0.031, 0.031, 0.044), color: bodyCol }); // thorax
    parts.push({ geo: new T.SphereGeometry(1, 14, 10), matrix: compose(0, 0.002, 0.072, null, 0.023, 0.023, 0.024), color: bodyCol }); // head
    parts.push({ geo: new T.SphereGeometry(1, 10, 8), matrix: compose(0.017, 0.005, 0.084, null, 0.012, 0.012, 0.012), color: eyeCol });
    parts.push({ geo: new T.SphereGeometry(1, 10, 8), matrix: compose(-0.017, 0.005, 0.084, null, 0.012, 0.012, 0.012), color: eyeCol });
    parts.push({ geo: new T.ConeGeometry(1, 1, 12), matrix: new T.Matrix4().compose(V(0, -0.004, -0.088), Q(-Math.PI / 2, 0, 0), V(0.026, 0.155, 0.022)), color: bodyCol }); // abdomen
    // antennae with clubs
    for (const side of [-1, 1]) {
      const curve = new T.CatmullRomCurve3([
        V(side * 0.008, 0.018, 0.088),
        V(side * 0.028, 0.060, 0.128),
        V(side * 0.058, 0.088, 0.176),
        V(side * 0.082, 0.086, 0.214),
      ]);
      const tube = new T.TubeGeometry(curve, 12, 0.0028, 4, false);
      parts.push({ geo: tube, matrix: new T.Matrix4(), color: antCol });
      const tip = curve.getPoint(1);
      parts.push({ geo: new T.SphereGeometry(1, 8, 6), matrix: compose(tip.x, tip.y, tip.z, Q(0.5, 0, side * 0.5), 0.0065, 0.0065, 0.010), color: antCol });
    }
    // legs
    const legGeo = new T.CylinderGeometry(0.0021, 0.0013, 0.055, 4);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const m = new T.Matrix4().compose(
          V(side * 0.028, -0.032, 0.026 - i * 0.024),
          Q(0.5 - i * 0.42, 0, side * 0.85),
          V(1, 1, 1)
        );
        parts.push({ geo: legGeo, matrix: m, color: legCol });
      }
    }
    const body = new T.Mesh(
      mergeStatic(T, parts),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.04 })
    );
    bfly.add(body);

    // ── wings ──
    const wingMat = (kind) => {
      const tex = makeWingTexture(T, kind);
      return new T.MeshPhysicalMaterial({
        map: tex,
        emissiveMap: tex,
        side: T.DoubleSide,
        roughness: 0.44,
        metalness: 0.04,
        sheen: 0.65,
        sheenColor: new T.Color(0xa6ecff),
        sheenRoughness: 0.38,
        clearcoat: 0.24,
        clearcoatRoughness: 0.42,
        emissive: new T.Color(0x66cfff),
        emissiveIntensity: 0.36,
      });
    };
    const foreGeo = makeWingGeo(T, 'fore');
    const hindGeo = makeWingGeo(T, 'hind');
    const foreMat = wingMat('fore');
    const hindMat = wingMat('hind');
    const wings = [];
    for (const side of [1, -1]) {
      const fPivot = new T.Group();
      fPivot.position.set(0, 0.014, 0.022);
      const fMesh = new T.Mesh(foreGeo, foreMat);
      fMesh.scale.x = side;
      fMesh.rotation.x = Math.PI / 2;
      fPivot.add(fMesh);
      bfly.add(fPivot);

      const hPivot = new T.Group();
      hPivot.position.set(0, 0.010, -0.004);
      const hMesh = new T.Mesh(hindGeo, hindMat);
      hMesh.scale.x = side;
      hMesh.rotation.x = Math.PI / 2;
      hPivot.add(hMesh);
      bfly.add(hPivot);

      wings.push({ side, fPivot, hPivot });
    }
    return { bfly, wings };
  }

  // ──────────────────────────────────────────────────────────────
  // Exhibit assembly
  // ──────────────────────────────────────────────────────────────
  function build(T) {
    const root = new T.Group();
    const specimen = new T.Group();
    specimen.position.y = -0.34;
    specimen.scale.setScalar(0.88);
    root.add(specimen);

    const uTime = { value: 0 };
    const uWind = { value: 0.9 };
    const W = new T.Vector3(0.94, 0, 0.34).normalize(); // shared wind direction

    // 1 · river stones resting on the moss (defined first so moss avoids their footprints)
    const stoneDefs = [
      { x: -0.30, z: 0.44, sx: 0.165, sy: 0.125, sz: 0.145, seed: 2.2 },
      { x: 0.34, z: 0.38, sx: 0.135, sy: 0.102, sz: 0.120, seed: 5.6 },
      { x: 0.02, z: 0.63, sx: 0.080, sy: 0.062, sz: 0.074, seed: 8.1 },
    ];
    // 2 · moss mound + dense sprigs
    specimen.add(buildMossMound(T));
    specimen.add(buildSprigs(T, 3200, stoneDefs));

    const stoneGeos = stoneDefs.map((s) => {
      const cy = moundSurface(s.x, s.z) - s.sy * 0.16;
      return buildStoneGeo(T, s.sx, s.sy, s.sz, s.seed, s.x, cy, s.z);
    });
    const stones = new T.Mesh(
      mergeGeos(T, stoneGeos),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 })
    );
    stones.name = 'river-stones';
    specimen.add(stones);

    // 3 · cosmos plants (merged builders)
    const greenB = new Builder();
    const discB = new Builder();
    const petalsB = {
      pink: new PetalBuilder(),
      white: new PetalBuilder(),
      magenta: new PetalBuilder(),
    };

    const S0 = new T.Color(0x4a6a2c), S1 = new T.Color(0x628636), S2 = new T.Color(0x779a44);
    const stemColor = (t) => {
      const c = new T.Color();
      if (t < 0.5) c.copy(S0).lerp(S1, t / 0.5);
      else c.copy(S1).lerp(S2, (t - 0.5) / 0.5);
      return c;
    };
    const UP = new T.Vector3(0, 1, 0);

    function addStem(curve, phase, baseR, topR, segs) {
      addTube(
        T, greenB, curve, segs || 26, 6,
        (t) => baseR + (topR - baseR) * t + 0.0022 * Math.max(0, (t - 0.9) / 0.1),
        stemColor, (t) => t, phase, W
      );
    }

    function addStemLeaves(curve, specs, phase, seedBase) {
      for (const lf of specs) {
        const P = curve.getPoint(lf.t);
        const Tn = curve.getTangent(lf.t).normalize();
        const sideAxis = new T.Vector3().crossVectors(Tn, UP).normalize().multiplyScalar(lf.side);
        const dir = sideAxis.multiplyScalar(0.86)
          .addScaledVector(Tn, 0.30)
          .add(new T.Vector3(0, -0.32, 0.26))
          .normalize();
        addLeaf(T, greenB, P, dir, lf.len, phase, W, lf.t, seedBase + lf.t * 9);
      }
    }

    const flowerDefs = [
      {
        key: 'pink', color: 'pink', phase: 0.35,
        ctrl: [[0.03, 0.24, 0.02], [0.05, 0.56, 0.045], [0.09, 0.86, 0.085], [0.13, 1.05, 0.10]],
        normal: [0.20, 0.34, 0.92], radius: 0.315, seed: 1.7, spin: 0.35,
        leaves: [
          { t: 0.20, side: 1, len: 0.50 }, { t: 0.26, side: -1, len: 0.46 },
          { t: 0.32, side: -1, len: 0.40 }, { t: 0.38, side: 1, len: 0.38 },
          { t: 0.46, side: -1, len: 0.34 }, { t: 0.54, side: 1, len: 0.28 },
        ],
      },
      {
        key: 'white', color: 'white', phase: 1.45,
        ctrl: [[-0.10, 0.24, 0.04], [-0.20, 0.45, 0.075], [-0.34, 0.60, 0.115], [-0.43, 0.72, 0.14]],
        normal: [-0.44, 0.24, 0.86], radius: 0.29, seed: 4.3, spin: 0.1,
        leaves: [
          { t: 0.20, side: -1, len: 0.48 }, { t: 0.26, side: 1, len: 0.44 },
          { t: 0.32, side: 1, len: 0.38 }, { t: 0.38, side: -1, len: 0.36 },
          { t: 0.46, side: 1, len: 0.32 }, { t: 0.54, side: -1, len: 0.26 },
        ],
      },
      {
        key: 'magenta', color: 'magenta', phase: 2.35,
        ctrl: [[0.10, 0.24, 0.06], [0.23, 0.38, 0.115], [0.39, 0.465, 0.175], [0.52, 0.52, 0.215]],
        normal: [0.42, 0.26, 0.87], radius: 0.265, seed: 7.9, spin: -0.2,
        leaves: [
          { t: 0.20, side: 1, len: 0.46 }, { t: 0.26, side: -1, len: 0.42 },
          { t: 0.32, side: -1, len: 0.36 }, { t: 0.38, side: 1, len: 0.34 },
          { t: 0.46, side: -1, len: 0.30 }, { t: 0.54, side: 1, len: 0.24 },
        ],
      },
    ];

    let pinkInfo = null;
    for (const f of flowerDefs) {
      const curve = new T.CatmullRomCurve3(f.ctrl.map((p) => new T.Vector3(p[0], p[1], p[2])));
      addStem(curve, f.phase, 0.0172, 0.0108, 26);
      addStemLeaves(curve, f.leaves, f.phase, f.seed);
      const N = new T.Vector3(f.normal[0], f.normal[1], f.normal[2]).normalize();
      const C = curve.getPoint(1).addScaledVector(N, 0.028);
      const frame = addFlower(T, {
        center: C, normal: N, radius: f.radius, color: f.color,
        phase: f.phase, seed: f.seed, spin: f.spin,
      }, { greenB, discB, petals: petalsB }, W);
      if (f.key === 'pink') pinkInfo = { frame, phase: f.phase, radius: f.radius };
    }

    // base foliage sprays (airy cosmos leaves draping over the moss)
    const sprays = [
      { p: [0.02, 0.30, 0.03], d: [-0.92, -0.05, 0.38], len: 0.58, phase: 0.35, seed: 3.1 },
      { p: [-0.06, 0.30, 0.05], d: [0.80, -0.10, 0.58], len: 0.50, phase: 1.45, seed: 6.4 },
      { p: [0.09, 0.30, 0.06], d: [-0.70, -0.10, 0.68], len: 0.46, phase: 2.35, seed: 9.2 },
    ];
    for (const sp of sprays) {
      addLeaf(T, greenB, new T.Vector3(sp.p[0], sp.p[1], sp.p[2]),
        new T.Vector3(sp.d[0], sp.d[1], sp.d[2]).normalize(), sp.len, sp.phase, W, 0.26, sp.seed);
    }

    // buds
    const budDefs = [
      {
        phase: 0.95, size: 0.043, tint: 'pink',
        ctrl: [[-0.05, 0.24, 0.02], [-0.16, 0.52, 0.03], [-0.28, 0.82, 0.035], [-0.36, 1.02, 0.04]],
        leaves: [{ t: 0.45, side: 1, len: 0.20 }],
      },
      {
        phase: 2.9, size: 0.038, tint: 'green',
        ctrl: [[0.11, 0.24, 0.05], [0.26, 0.46, 0.06], [0.42, 0.68, 0.055], [0.50, 0.80, 0.05]],
        leaves: [{ t: 0.40, side: -1, len: 0.20 }],
      },
    ];
    const budSph = new T.SphereGeometry(1, 14, 12);
    for (const b of budDefs) {
      const curve = new T.CatmullRomCurve3(b.ctrl.map((p) => new T.Vector3(p[0], p[1], p[2])));
      addStem(curve, b.phase, 0.0112, 0.0078, 18);
      addStemLeaves(curve, b.leaves, b.phase, b.phase * 5);
      const tip = curve.getTangent(1).normalize();
      const C = curve.getPoint(1);
      const q = new T.Quaternion().setFromUnitVectors(UP, tip);
      const mat = new T.Matrix4().compose(C, q, new T.Vector3(b.size * 0.88, b.size * 1.28, b.size * 0.88));
      const cLo = new T.Color(0x5a7c33), cHi = new T.Color(b.tint === 'pink' ? 0xf3c4d6 : 0xe9edd2);
      appendGeo(T, greenB, budSph, mat, (v, c) => {
        const h = (v.y - C.y) * tip.y / b.size;
        c.copy(cLo).lerp(cHi, clamp01((h + 0.15) * 0.72));
      }, 1.0, b.phase, W);
      // wrapping sepals
      const A = new T.Vector3().crossVectors(tip, UP);
      if (A.lengthSq() < 1e-4) A.set(1, 0, 0);
      A.normalize();
      const Bv = new T.Vector3().crossVectors(tip, A).normalize();
      const gs0 = new T.Color(0x4c6d2c), gs1 = new T.Color(0x72943d);
      for (let i = 0; i < 7; i++) {
        const phi = (i / 7) * TAU + 0.2;
        const R = new T.Vector3().addScaledVector(A, Math.cos(phi)).addScaledVector(Bv, Math.sin(phi));
        const Q0 = C.clone().addScaledVector(tip, -b.size * 1.05).addScaledVector(R, b.size * 0.55);
        const D = tip.clone().addScaledVector(R, 0.62).normalize();
        addThread(T, greenB, Q0, D, b.size * 2.25, b.size * 0.36, -0.05, gs0, gs1, 1.0, 1.02, b.phase, W);
      }
    }

    // sporophyte pins on the moss
    const pinSph = new T.SphereGeometry(1, 8, 6);
    const pinC0 = new T.Color(0x9c5c2e), pinC1 = new T.Color(0xbb7a3e);
    const capC0 = new T.Color(0xc47a34), capC1 = new T.Color(0xdfa14e);
    for (let i = 0; i < 26; i++) {
      const ang = hash(i * 1.9, 3.1, 5.7) * TAU;
      const rr = 0.30 + hash(i * 2.7, 1.3, 8.1) * 0.56;
      const x = Math.cos(ang) * rr, z = Math.sin(ang) * rr;
      const y0 = moundSurface(x, z) - 0.012;
      const h = 0.085 + hash(i * 3.3, 6.1, 2.2) * 0.08;
      const lean = (hash(i * 4.1, 2.2, 9.3) - 0.5) * 0.06;
      const ph = 1.3 + i * 0.37;
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(x, y0, z),
        new T.Vector3(x + lean * 0.4, y0 + h * 0.5, z + lean * 0.25),
        new T.Vector3(x + lean, y0 + h, z + lean * 0.55),
      ]);
      addTube(T, greenB, curve, 6, 4, (t) => 0.0034 * (1 - 0.35 * t),
        (t) => pinC0.clone().lerp(pinC1, t), (t) => 0.18 + t * 0.14, ph, W);
      const tip = curve.getTangent(1).normalize();
      const capC = curve.getPoint(1);
      const q = new T.Quaternion().setFromUnitVectors(UP, tip);
      const mat = new T.Matrix4().compose(capC.clone().addScaledVector(tip, 0.008), q, new T.Vector3(0.0085, 0.0145, 0.0085));
      appendGeo(T, greenB, pinSph, mat, (v, c) => { c.copy(capC0).lerp(capC1, 0.55); }, 0.32, ph, W);
    }

    // ── materials + meshes ──
    const greenMat = attachWind(T, new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.6, metalness: 0, side: T.DoubleSide,
    }), uTime, uWind);
    const greenMesh = new T.Mesh(greenB.build(T), greenMat);
    greenMesh.name = 'cosmos-stems-leaves';
    specimen.add(greenMesh);

    const discMat = attachWind(T, new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.52, metalness: 0,
    }), uTime, uWind);
    const discMesh = new T.Mesh(discB.build(T), discMat);
    discMesh.name = 'cosmos-discs';
    specimen.add(discMesh);

    const petalMeshes = {};
    for (const kind of ['pink', 'white', 'magenta']) {
      const mat = attachWind(T, new T.MeshPhysicalMaterial({
        map: makePetalTexture(T, kind),
        vertexColors: true,
        side: T.DoubleSide,
        roughness: 0.58,
        metalness: 0,
        sheen: 0.45,
        sheenColor: new T.Color(0xffffff),
        sheenRoughness: 0.6,
      }), uTime, uWind);
      const mesh = new T.Mesh(petalsB[kind].buildWithUV(T), mat);
      mesh.name = 'cosmos-petals-' + kind;
      specimen.add(mesh);
      petalMeshes[kind] = mesh;
    }

    // 4 · butterfly
    const { bfly, wings } = buildButterfly(T);
    root.add(bfly);

    // Perch anchor: poised slightly above upper-left petal rim so hindwing tails stay clear of petals
    const pf = pinkInfo.frame;
    const phi = 2.62;
    const rad = new T.Vector3().addScaledVector(pf.X, Math.cos(phi)).addScaledVector(pf.Y, Math.sin(phi));
    const perchBase = pf.C.clone().addScaledVector(rad, pinkInfo.radius * 1.03).addScaledVector(pf.N, 0.046);
    const PERCH_BEND = 1.15;

    // ── flight state machine ──
    let state = 'perched'; // perched | takeoff | cruise | approach
    let stateT = 0;
    let windStrength = 0.9;
    let aimX = 0, aimY = 0;
    let spinOn = true;
    let spinAngle = 0;
    const bPos = new T.Vector3(0.4, 0.45, 0.2);
    const bVel = new T.Vector3();
    let orbitAngle = 0;
    let cooldown = 0;
    const perchLocal = new T.Vector3();
    const perchWorld = new T.Vector3();

    function startTakeoff() {
      if (state === 'cruise' || state === 'takeoff') return;
      state = 'takeoff';
      stateT = 0;
      cooldown = 1.6;
      const ol = Math.hypot(perchWorld.x, perchWorld.z) || 1;
      bVel.set((perchWorld.x / ol) * 0.42, 0.95, (perchWorld.z / ol) * 0.42 + 0.12);
    }

    return {
      root,
      cameraPos: [0, 0.62, 3.25],
      update(dt, clock, camera, blocked) {
        uTime.value = clock;
        uWind.value = blocked ? 0 : windStrength;

        if (!blocked && spinOn) spinAngle += dt * 0.12;
        specimen.rotation.y = (blocked ? 0.2 : spinAngle) + aimX * 0.45;
        specimen.updateMatrixWorld(true);

        // Perch anchor on the real moving pink petal (specimen-local → world)
        const off = blocked ? { x: 0, y: 0, z: 0 } : windOffset(PERCH_BEND, pinkInfo.phase, W, windStrength, clock);
        perchLocal.set(perchBase.x + off.x, perchBase.y + off.y, perchBase.z + off.z);
        perchWorld.copy(perchLocal).applyMatrix4(specimen.matrixWorld);

        if (blocked) {
          bPos.copy(perchWorld);
          bfly.position.copy(bPos);
          bfly.rotation.set(-0.22, specimen.rotation.y + 0.62, -0.08);
          for (const w of wings) {
            w.fPivot.rotation.z = w.side * 0.54;
            w.hPivot.rotation.z = w.side * 0.48;
          }
          return true;
        }

        cooldown = Math.max(0, cooldown - dt);
        stateT += dt;
        let flapFreq = 1.6, flapAmp = 0.055, wingBase = 0.52;

        if (state === 'perched') {
          bPos.copy(perchWorld);
          bfly.rotation.y += (specimen.rotation.y + 0.62 - bfly.rotation.y) * Math.min(1, dt * 6);
          bfly.rotation.z += (-0.08 - bfly.rotation.z) * Math.min(1, dt * 6);
          bfly.rotation.x += (-0.22 - bfly.rotation.x) * Math.min(1, dt * 6);
          if (stateT > 5.5) startTakeoff();
        } else if (state === 'takeoff') {
          flapFreq = 16; flapAmp = 1.02; wingBase = 0.42;
          bPos.addScaledVector(bVel, dt);
          bVel.y -= 0.45 * dt;
          bfly.rotation.x = -0.35;
          if (stateT > 0.65) {
            state = 'cruise';
            stateT = 0;
            orbitAngle = Math.atan2(bPos.z, bPos.x);
          }
        } else if (state === 'cruise') {
          flapFreq = 13.5; flapAmp = 0.92; wingBase = 0.42;
          orbitAngle += dt * 1.35;
          const tx = Math.cos(orbitAngle) * 0.85;
          const tz = Math.sin(orbitAngle) * 0.72;
          const ty = 0.68 + Math.sin(orbitAngle * 2.1) * 0.22;
          const dx = tx - bPos.x, dy = ty - bPos.y, dz = tz - bPos.z;
          bPos.x += dx * Math.min(1, dt * 3.8);
          bPos.y += dy * Math.min(1, dt * 3.8);
          bPos.z += dz * Math.min(1, dt * 3.8);
          bfly.rotation.y = Math.atan2(dx, dz);
          bfly.rotation.z = -0.34;
          bfly.rotation.x = -dy * 0.4;
          if (stateT > 3.2) {
            state = 'approach';
            stateT = 0;
          }
        } else if (state === 'approach') {
          flapFreq = 10; flapAmp = 0.72; wingBase = 0.42;
          const dist = Math.hypot(perchWorld.x - bPos.x, perchWorld.y - bPos.y, perchWorld.z - bPos.z);
          const fade = Math.min(1, dist / 0.45);
          const ol = Math.hypot(perchWorld.x, perchWorld.z) || 1;
          const tx = perchWorld.x + (perchWorld.x / ol) * 0.22 * fade;
          const ty = perchWorld.y + 0.28 * fade;
          const tz = perchWorld.z + (perchWorld.z / ol) * 0.22 * fade;
          const dx = tx - bPos.x, dy = ty - bPos.y, dz = tz - bPos.z;
          const k = Math.min(1, dt * 3.6);
          bPos.x += dx * k;
          bPos.y += dy * k;
          bPos.z += dz * k;
          if (Math.hypot(dx, dz) > 0.02) bfly.rotation.y = Math.atan2(dx, dz);
          bfly.rotation.z *= 0.88;
          bfly.rotation.x = 0.1;
          if (dist < 0.04 || stateT > 2.6) {
            state = 'perched';
            stateT = 0;
          }
        }

        bfly.position.copy(bPos);
        const foreFlap = Math.sin(clock * flapFreq) * flapAmp + wingBase;
        const hindFlap = Math.sin(clock * flapFreq - 0.32) * (flapAmp * 0.88) + (wingBase - 0.05);
        for (const w of wings) {
          w.fPivot.rotation.z = w.side * foreFlap;
          w.hPivot.rotation.z = w.side * hindFlap;
        }
        return true;
      },
      onPointerMove(nx, ny) {
        aimX = (nx - 0.5) * 1.4;
        aimY = ny - 0.5;
        if (state === 'perched' && cooldown <= 0 && Math.hypot(nx - 0.5, ny - 0.42) < 0.3) {
          startTakeoff();
        }
      },
      onPointerDown() { startTakeoff(); },
      onPointerUp() {},
      onPointerLeave() { aimX = 0; aimY = 0; },
      setParam(val) {
        windStrength = 0.15 + (val / 100) * 1.4;
      },
      play() {
        startTakeoff();
        return '惊起蓝闪蝶';
      },
      reset() {
        windStrength = 0.9;
        state = 'perched';
        stateT = 0;
        cooldown = 0;
        spinAngle = 0;
        aimX = 0; aimY = 0;
      },
      setSpin(on) { spinOn = !!on; },
      resetSpin() { spinAngle = 0; aimX = 0; aimY = 0; },
    };
  }

  window.GardenFloraSpecimen = { build };
})();
