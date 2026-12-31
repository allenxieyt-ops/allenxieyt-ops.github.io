/**
 * Future Tokyo Transit — Elevated Shinkansen + Rain-Slick Curved Interchange (Three.js r188)
 * Classic zero-build IIFE (100% file:// compatible).
 * Registers window.CyberRoomParts.transit = buildTransit.
 *
 * Design contract:
 *   - World Y up. Door camera (0, 1.4, 1.7) looks toward -Z, balcony camera (0, 1.55, -3.5) orbits.
 *   - Train: 5 cars, 3.9 m pitch, height 0.68, centre y = -1.35, z = -17.5, driven by ctx.state.trainX * 4.
 *   - Interchange: wet black elevated expressway arcing from (6, -5, -14) to (-7, -5, -31),
 *     dense animated red/white traffic, dynamic wet-road reflection overlay.
 *   - Budget: 11 draw calls for this module, zero lights, zero shadow casters/receivers, no imports/exports.
 */
(function () {
  'use strict';

  const T = window.THREE;
  if (!T) return;

  function buildTransit(ctx) {
    const scene = ctx && ctx.scene;
    if (!scene) return null;

    const state = ctx.state || {};
    const renderer = ctx.renderer || null;
    const isCompact = !!ctx.isCompact;
    const maxAniso = Math.min(8, renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy
      ? renderer.capabilities.getMaxAnisotropy()
      : 4);


    const ZERO2 = [0, 0];
    const clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
    function smoothstep(a, b, x) {
      const t = clamp((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    }
    function sgn(v) { return v < 0 ? -1 : 1; }
    function makeRand(seed) {
      let s = seed >>> 0;
      return function () {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        return s / 4294967296;
      };
    }
    function makeTexture(canvas, opts) {
      const o = opts || {};
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = Math.min(o.aniso || 4, maxAniso);
      if (o.repeat) {
        tex.wrapS = T.RepeatWrapping;
        tex.wrapT = T.RepeatWrapping;
      }
      tex.needsUpdate = true;
      return tex;
    }

    // ─────────────────────────────────────────────────────────────────────
    // Merged buffer builder (positions + optional uv + optional HDR colors)
    // ─────────────────────────────────────────────────────────────────────
    function Builder(useUV, useColor) {
      this.pos = [];
      this.uv = useUV ? [] : null;
      this.col = useColor ? [] : null;
    }
    Builder.prototype.vert = function (p, u, v, c) {
      this.pos.push(p[0], p[1], p[2]);
      if (this.uv) this.uv.push(u || 0, v || 0);
      if (this.col) this.col.push(c ? c[0] : 1, c ? c[1] : 1, c ? c[2] : 1);
    };
    Builder.prototype.tri = function (p0, p1, p2, u0, v0, u1, v1, u2, v2, c0, c1, c2) {
      this.vert(p0, u0, v0, c0);
      this.vert(p1, u1, v1, c1);
      this.vert(p2, u2, v2, c2);
    };
    Builder.prototype.quad = function (p0, p1, p2, p3, uv0, uv1, uv2, uv3, c0, c1, c2, c3) {
      const a = uv0 || ZERO2, b = uv1 || ZERO2, c = uv2 || ZERO2, d = uv3 || ZERO2;
      this.tri(p0, p1, p2, a[0], a[1], b[0], b[1], c[0], c[1], c0, c1, c2);
      this.tri(p0, p2, p3, a[0], a[1], c[0], c[1], d[0], d[1], c0, c2, c3);
    };
    Builder.prototype.geometry = function () {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
      if (this.uv) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
      if (this.col) g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
      g.computeBoundingSphere();
      return g;
    };

    function addOrientedBox(b, center, ax, ay, az, hx, hy, hz, cTop, cSideTop, cSideBot, cBottom, tile) {
      const cx = center[0], cy = center[1], cz = center[2];
      function P(sx, sy, sz) {
        return [
          cx + ax[0] * sx * hx + ay[0] * sy * hy + az[0] * sz * hz,
          cy + ax[1] * sx * hx + ay[1] * sy * hy + az[1] * sz * hz,
          cz + ax[2] * sx * hx + ay[2] * sy * hy + az[2] * sz * hz,
        ];
      }
      const inv = tile ? 1 / tile : 0;
      function UV(a, c) { return inv ? [a * inv, c * inv] : ZERO2; }
      // +Y / -Y
      b.quad(P(-1, 1, -1), P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1),
        UV(-hx, -hz), UV(-hx, hz), UV(hx, hz), UV(hx, -hz), cTop, cTop, cTop, cTop);
      b.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1),
        UV(-hx, -hz), UV(hx, -hz), UV(hx, hz), UV(-hx, hz), cBottom, cBottom, cBottom, cBottom);
      // +X / -X
      b.quad(P(1, 1, -1), P(1, 1, 1), P(1, -1, 1), P(1, -1, -1),
        UV(-hz, hy), UV(hz, hy), UV(hz, -hy), UV(-hz, -hy), cSideTop, cSideTop, cSideBot, cSideBot);
      b.quad(P(-1, 1, -1), P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1),
        UV(-hz, hy), UV(-hz, -hy), UV(hz, -hy), UV(hz, hy), cSideTop, cSideBot, cSideBot, cSideTop);
      // +Z / -Z
      b.quad(P(1, 1, 1), P(-1, 1, 1), P(-1, -1, 1), P(1, -1, 1),
        UV(hx, hy), UV(-hx, hy), UV(-hx, -hy), UV(hx, -hy), cSideTop, cSideTop, cSideBot, cSideBot);
      b.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1),
        UV(hx, -hy), UV(-hx, -hy), UV(-hx, hy), UV(hx, hy), cSideBot, cSideBot, cSideTop, cSideTop);
    }

    const AX_X = [1, 0, 0], AX_Y = [0, 1, 0], AX_Z = [0, 0, 1];
    function addBox(b, cx, cy, cz, sx, sy, sz, cTop, cSideTop, cSideBot, cBottom, tile) {
      addOrientedBox(b, [cx, cy, cz], AX_X, AX_Y, AX_Z, sx * 0.5, sy * 0.5, sz * 0.5,
        cTop, cSideTop, cSideBot, cBottom, tile);
    }

    function addBar(b, p0, p1, r, c, tile) {
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 1e-6) return;
      const ax = [dx / len, dy / len, dz / len];
      const ref = Math.abs(ax[1]) > 0.92 ? AX_X : AX_Y;
      let az = [
        ax[1] * ref[2] - ax[2] * ref[1],
        ax[2] * ref[0] - ax[0] * ref[2],
        ax[0] * ref[1] - ax[1] * ref[0],
      ];
      const zl = Math.sqrt(az[0] * az[0] + az[1] * az[1] + az[2] * az[2]) || 1;
      az = [az[0] / zl, az[1] / zl, az[2] / zl];
      const ay = [
        az[1] * ax[2] - az[2] * ax[1],
        az[2] * ax[0] - az[0] * ax[2],
        az[0] * ax[1] - az[1] * ax[0],
      ];
      const center = [(p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5];
      addOrientedBox(b, center, ax, ay, az, len * 0.5, r, r, c, c, c, c, tile || 0);
    }

    function addCylinderY(b, cx, cz, topY, botY, radius, segs, cTop, cTopSide, cBotSide, cCap, tile) {
      const ringTop = [], ringBot = [];
      for (let j = 0; j < segs; j++) {
        const ang = (j / segs) * Math.PI * 2;
        const x = cx + Math.cos(ang) * radius;
        const z = cz + Math.sin(ang) * radius;
        ringTop.push([x, topY, z]);
        ringBot.push([x, botY, z]);
      }
      const inv = tile ? 1 / tile : 0;
      for (let j = 0; j < segs; j++) {
        const k = (j + 1) % segs;
        const uvA = inv ? [j * radius * 1.4 * inv, topY * inv] : ZERO2;
        const uvB = inv ? [(j + 1) * radius * 1.4 * inv, topY * inv] : ZERO2;
        const uvC = inv ? [(j + 1) * radius * 1.4 * inv, botY * inv] : ZERO2;
        const uvD = inv ? [j * radius * 1.4 * inv, botY * inv] : ZERO2;
        b.quad(ringTop[j], ringTop[k], ringBot[k], ringBot[j], uvA, uvB, uvC, uvD,
          cTopSide, cTopSide, cBotSide, cBotSide);
      }
      const topC = [cx, topY, cz];
      const botC = [cx, botY, cz];
      for (let j = 0; j < segs; j++) {
        const k = (j + 1) % segs;
        b.tri(topC, ringTop[j], ringTop[k], 0, 0, 0, 0, 0, 0, cCap, cCap, cCap);
        b.tri(botC, ringBot[k], ringBot[j], 0, 0, 0, 0, 0, 0, cBotSide, cBotSide, cBotSide);
      }
    }

    function addCylinderZ(b, cx, cy, cz, radius, halfLen, segs, cSide, cCap) {
      const ringA = [], ringB = [];
      for (let j = 0; j < segs; j++) {
        const ang = (j / segs) * Math.PI * 2;
        const x = cx + Math.cos(ang) * radius;
        const y = cy + Math.sin(ang) * radius;
        ringA.push([x, y, cz - halfLen]);
        ringB.push([x, y, cz + halfLen]);
      }
      for (let j = 0; j < segs; j++) {
        const k = (j + 1) % segs;
        b.quad(ringA[j], ringA[k], ringB[k], ringB[j], null, null, null, null, cSide, cSide, cSide, cSide);
      }
      const cA = [cx, cy, cz - halfLen], cB = [cx, cy, cz + halfLen];
      for (let j = 0; j < segs; j++) {
        const k = (j + 1) % segs;
        b.tri(cA, ringA[k], ringA[j], null, null, null, null, null, null, cCap, cCap, cCap);
        b.tri(cB, ringB[j], ringB[k], null, null, null, null, null, null, cCap, cCap, cCap);
      }
    }

    // ─────────────────────────────────────────────────────────────────────
    // Procedural texture atlas: Shinkansen body (wrap v) + sweeping nose region
    // ─────────────────────────────────────────────────────────────────────
    function createTrainAtlas() {
      const W = 2048, H = 1024;
      const cvs = document.createElement('canvas');
      cvs.width = W; cvs.height = H;
      const g = cvs.getContext('2d');

      const halfStops = [
        [0.000, '#05070a'], [0.038, '#0a0d12'], [0.072, '#1a222b'], [0.102, '#2c3641'],
        [0.118, '#4d5865'], [0.150, '#8f9ba8'], [0.190, '#c3ccd6'], [0.219, '#dce4eb'],
        [0.225, '#163a70'], [0.245, '#0a2450'], [0.282, '#0d2d60'], [0.312, '#15417c'],
        [0.326, '#123568'], [0.332, '#0b2248'], [0.336, '#7f8d9d'], [0.350, '#bcc7d2'],
        [0.400, '#d7dfe7'], [0.445, '#bcc6d0'], [0.480, '#909ca8'], [0.500, '#7e8a97'],
      ];
      const stops = [];
      for (let i = 0; i < halfStops.length; i++) stops.push({ v: halfStops[i][0], c: halfStops[i][1] });
      for (let i = halfStops.length - 2; i >= 0; i--) stops.push({ v: 1 - halfStops[i][0], c: halfStops[i][1] });

      // Canvas linear gradient runs from bottom (v=0) to top (v=1).
      const grad = g.createLinearGradient(0, H, 0, 0);
      for (let i = 0; i < stops.length; i++) grad.addColorStop(clamp(stops[i].v, 0, 1), stops[i].c);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      const noseStart = Math.round(W * 0.74);
      const rnd = makeRand(1337);
      function vPx(v) { return (1 - v) * H; }

      // Brushed aluminium streaks in the silver zones only.
      const silverRanges = [[0.122, 0.219], [0.338, 0.500], [0.500, 0.662], [0.781, 0.878]];
      for (let i = 0; i < 720; i++) {
        const rg = silverRanges[Math.floor(rnd() * silverRanges.length)];
        const v = rg[0] + rnd() * (rg[1] - rg[0]);
        const y = vPx(v);
        const x = rnd() * W;
        const len = 24 + rnd() * 300;
        const light = rnd() < 0.55;
        g.fillStyle = light
          ? 'rgba(255,255,255,' + (0.025 + rnd() * 0.07).toFixed(3) + ')'
          : 'rgba(0,6,14,' + (0.025 + rnd() * 0.06).toFixed(3) + ')';
        g.fillRect(x, y, len, 1 + rnd() * 2);
      }

      // Crisp livery highlights hugging both edges of the deep-blue window band.
      g.fillStyle = 'rgba(120,180,250,0.24)';
      g.fillRect(0, vPx(0.3335), noseStart, 2);
      g.fillRect(0, vPx(0.6665), noseStart, 2);
      g.fillStyle = 'rgba(4,10,20,0.30)';
      g.fillRect(0, vPx(0.2245), noseStart, 2);
      g.fillRect(0, vPx(0.7755), noseStart, 2);

      // Car-body panel seams and door outlines (u fraction along one car body).
      function seam(u, vTop, vBot, alpha) {
        const x = u * noseStart;
        const yT = vPx(vTop), yB = vPx(vBot);
        g.fillStyle = 'rgba(4,8,14,' + alpha + ')';
        g.fillRect(x - 1, yT, 2, yB - yT);
        g.fillStyle = 'rgba(255,255,255,0.11)';
        g.fillRect(x + 1, yT, 1, yB - yT);
      }
      [0.092, 0.188, 0.812, 0.908].forEach(function (u) { seam(u, 0.442, 0.102, 0.52); });
      // Door upper/lower frames.
      [0.092, 0.812].forEach(function (uL) {
        const uR = uL + 0.096;
        const x0 = uL * noseStart, w = (uR - uL) * noseStart;
        g.fillStyle = 'rgba(4,8,14,0.42)';
        g.fillRect(x0, vPx(0.442), w, 2);
        g.fillRect(x0, vPx(0.102), w, 2);
      });
      // Roof and belt-line seams.
      [0.346, 0.654].forEach(function (v) {
        g.fillStyle = 'rgba(4,8,14,0.22)';
        g.fillRect(0, vPx(v), noseStart, 2);
      });
      [0.405, 0.595].forEach(function (v) {
        g.fillStyle = 'rgba(8,14,22,0.18)';
        g.fillRect(0, vPx(v), noseStart, 1);
        g.fillStyle = 'rgba(255,255,255,0.10)';
        g.fillRect(0, vPx(v) + 1, noseStart, 1);
      });

      // Nose atlas region: drape the blue band toward the top ridge + paint cockpit canopy.
      const noseW = W - noseStart;
      const img = g.getImageData(noseStart, 0, noseW, H);
      const data = img.data;
      for (let py = 0; py < H; py++) {
        const v = 1 - (py + 0.5) / H;
        const dv = Math.abs(v - 0.5);
        for (let px = 0; px < noseW; px++) {
          const idx = (py * noseW + px) * 4;
          let r = data[idx], gg = data[idx + 1], bb = data[idx + 2];
          const t = (px + 0.5) / noseW;

          // Silver dorsal ridge sheen.
          const ridge = 1 - smoothstep(0.010, 0.052, dv);
          const rg = ridge * (0.20 - 0.08 * smoothstep(0.2, 0.8, t));
          r += 62 * rg; gg += 66 * rg; bb += 70 * rg;

          // Swept deep-blue band converging to the nose ridge.
          const om = Math.max(0, 1 - t);
          const c = 0.2215 * Math.pow(om, 1.35);
          const hwv = 0.0535 * (1 - 0.25 * t);
          const band = 1 - smoothstep(hwv - 0.004, hwv + 0.004, Math.abs(dv - c));
          if (band > 0.001) {
            const local = clamp((dv - (c - hwv)) / (2 * hwv + 1e-6), 0, 1);
            const topness = 1 - local;
            const t3 = topness * topness * topness;
            const br = 6 + 18 * topness + 28 * t3;
            const bg = 24 + 42 * topness + 42 * t3;
            const bB = 56 + 68 * topness + 54 * t3;
            const a = band * 0.96;
            r = r * (1 - a) + br * a;
            gg = gg * (1 - a) + bg * a;
            bb = bb * (1 - a) + bB * a;
          }

          // Dark wraparound cockpit canopy (almond lens on both shoulders).
          const tc = (t - 0.60) / 0.245;
          const dc = (dv - 0.094) / 0.068;
          const f = tc * tc + dc * dc;
          if (f < 1.12) {
            const inside = 1 - smoothstep(0.92, 1.01, f);
            if (inside > 0.001) {
              const depth = clamp((dv - 0.024) / 0.131, 0, 1);
              const stripe = Math.pow(0.5 + 0.5 * Math.sin(t * 44 + dv * 150 + 0.7), 5);
              const gr = 4 + 12 * (1 - depth) + 7 * stripe;
              const g2 = 11 + 24 * (1 - depth) + 13 * stripe;
              const b2 = 22 + 40 * (1 - depth) + 22 * stripe;
              r = r * (1 - inside) + gr * inside;
              gg = gg * (1 - inside) + g2 * inside;
              bb = bb * (1 - inside) + b2 * inside;
            }
            const frame = smoothstep(0.90, 0.985, f) * (1 - smoothstep(1.03, 1.11, f));
            if (frame > 0.001) {
              const fa = frame * 0.82;
              r = r * (1 - fa) + 150 * fa;
              gg = gg * (1 - fa) + 178 * fa;
              bb = bb * (1 - fa) + 206 * fa;
            }
          }

          // Tail tip condenses into lacquer blue.
          const tip = smoothstep(0.86, 1.0, t) * 0.62;
          r = r * (1 - tip) + 8 * tip;
          gg = gg * (1 - tip) + 36 * tip;
          bb = bb * (1 - tip) + 82 * tip;

          data[idx] = r; data[idx + 1] = gg; data[idx + 2] = bb;
        }
      }
      g.putImageData(img, noseStart, 0);

      // Nose-base panel seam.
      g.fillStyle = 'rgba(4,8,14,0.58)';
      g.fillRect(noseStart - 2, 0, 3, H);
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.fillRect(noseStart + 1, 0, 2, H);

      return {
        tex: makeTexture(cvs, { aniso: isCompact ? 4 : 8 }),
        bodyEnd: noseStart / W,
      };
    }

    function createConcreteTexture() {
      const S = 512;
      const cvs = document.createElement('canvas');
      cvs.width = S; cvs.height = S;
      const g = cvs.getContext('2d');
      const rnd = makeRand(909);
      g.fillStyle = '#8e979f';
      g.fillRect(0, 0, S, S);

      // Cloudy cement patches.
      for (let i = 0; i < 30; i++) {
        const x = rnd() * S, y = rnd() * S, r = 26 + rnd() * 90;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const light = rnd() < 0.45;
        gr.addColorStop(0, light ? 'rgba(225,235,245,0.10)' : 'rgba(14,20,28,0.12)');
        gr.addColorStop(1, light ? 'rgba(225,235,245,0)' : 'rgba(14,20,28,0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      // Fine aggregate noise.
      for (let i = 0; i < 5200; i++) {
        const light = rnd() < 0.5;
        g.fillStyle = light
          ? 'rgba(235,242,250,' + (0.03 + rnd() * 0.06).toFixed(3) + ')'
          : 'rgba(10,16,24,' + (0.04 + rnd() * 0.08).toFixed(3) + ')';
        g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      // Formwork panel seams.
      for (let k = 0; k < 4; k++) {
        const x = k * 128;
        g.fillStyle = 'rgba(10,16,24,0.34)';
        g.fillRect(x, 0, 2, S);
        g.fillStyle = 'rgba(230,240,250,0.13)';
        g.fillRect(x + 2, 0, 1, S);
        const y = k * 128;
        g.fillStyle = 'rgba(10,16,24,0.22)';
        g.fillRect(0, y, S, 1);
      }
      // Tie holes.
      for (let ix = 0; ix < 4; ix++) {
        for (let iy = 0; iy < 4; iy++) {
          const x = 64 + ix * 128 + (iy % 2 ? 30 : -24), y = 64 + iy * 128;
          g.fillStyle = 'rgba(18,24,32,0.42)';
          g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(220,232,244,0.14)';
          g.beginPath(); g.arc(x + 1, y + 1.4, 1.3, 0, Math.PI * 2); g.fill();
        }
      }
      // Rain drips.
      for (let i = 0; i < 28; i++) {
        const x = rnd() * S, w = 4 + rnd() * 22, h = 70 + rnd() * 260, y = rnd() * 140 - 40;
        const gr = g.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, 'rgba(8,14,22,' + (0.16 + rnd() * 0.16).toFixed(3) + ')');
        gr.addColorStop(0.55, 'rgba(8,14,22,0.07)');
        gr.addColorStop(1, 'rgba(8,14,22,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, w, h);
      }
      return makeTexture(cvs, { repeat: true, aniso: isCompact ? 2 : 4 });
    }

    function createGlowTexture() {
      const S = 128;
      const cvs = document.createElement('canvas');
      cvs.width = S; cvs.height = S;
      const g = cvs.getContext('2d');
      const gr = g.createRadialGradient(S * 0.5, S * 0.5, 0, S * 0.5, S * 0.5, S * 0.5);
      gr.addColorStop(0.0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.16, 'rgba(255,255,255,0.88)');
      gr.addColorStop(0.38, 'rgba(255,255,255,0.36)');
      gr.addColorStop(0.68, 'rgba(255,255,255,0.09)');
      gr.addColorStop(1.0, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, S, S);
      return makeTexture(cvs, { aniso: 1 });
    }

    // ─────────────────────────────────────────────────────────────────────
    // Road texture: rain-black asphalt, worn lane paint, glossy wheel tracks
    // ─────────────────────────────────────────────────────────────────────
    function createRoadTexture() {
      const W = 2048, H = 512;
      const cvs = document.createElement('canvas');
      cvs.width = W; cvs.height = H;
      const g = cvs.getContext('2d');
      const rnd = makeRand(4242);
      const py = function (a) { return (1 - a) * H; };
      g.fillStyle = '#070a0f';
      g.fillRect(0, 0, W, H);

      // Broad wet tonal streaks running along the carriageway.
      for (let i = 0; i < 96; i++) {
        const y = rnd() * H, hh = 4 + rnd() * 30;
        const light = rnd() < 0.52;
        const col = light ? '110,140,170' : '0,0,0';
        const gr = g.createLinearGradient(0, y - hh, 0, y + hh);
        gr.addColorStop(0, 'rgba(' + col + ',0)');
        gr.addColorStop(0.5, 'rgba(' + col + ',' + (0.018 + rnd() * 0.035).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(' + col + ',0)');
        g.fillStyle = gr;
        g.fillRect(0, y - hh, W, hh * 2);
      }

      // Twin polished wheel tracks with a wet sheen per lane.
      [0.17, 0.345, 0.655, 0.83].forEach(function (ac) {
        [-0.045, 0.045].forEach(function (off) {
          const yc = py(ac + off), hh = H * 0.048;
          const gr = g.createLinearGradient(0, yc - hh, 0, yc + hh);
          gr.addColorStop(0, 'rgba(92,124,156,0)');
          gr.addColorStop(0.5, 'rgba(108,146,180,0.13)');
          gr.addColorStop(1, 'rgba(92,124,156,0)');
          g.fillStyle = gr;
          g.fillRect(0, yc - hh, W, hh * 2);
        });
      });

      // Standing puddles with stretched cold/warm sky reflections.
      for (let i = 0; i < 54; i++) {
        const x = rnd() * W, y = rnd() * H, rx = 44 + rnd() * 150, ry = 8 + rnd() * 24;
        g.save();
        g.translate(x, y);
        g.scale(1, ry / rx);
        const cold = rnd() < 0.64;
        const rgb = cold ? '86,122,158' : '150,118,78';
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        gr.addColorStop(0, 'rgba(' + rgb + ',' + (0.07 + rnd() * 0.09).toFixed(3) + ')');
        gr.addColorStop(0.55, 'rgba(' + rgb + ',' + (0.03 + rnd() * 0.04).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
        g.restore();
      }

      // Fine wet aggregate speckle.
      for (let i = 0; i < 3600; i++) {
        g.fillStyle = rnd() < 0.5
          ? 'rgba(200,218,236,0.05)'
          : 'rgba(0,0,0,0.12)';
        g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1);
      }

      // Dark centre median reservation.
      g.fillStyle = 'rgba(2,4,8,0.80)';
      g.fillRect(0, py(0.5) - H * 0.032, W, H * 0.064);

      // Continuous edge lines.
      g.fillStyle = 'rgba(188,200,212,0.40)';
      g.fillRect(0, py(0.045) - 3, W, 6);
      g.fillRect(0, py(0.955) - 3, W, 6);

      // Dashed lane separators.
      function dashes(across, phase) {
        const y = py(across) - 3.5;
        for (let x = phase; x < W; x += 82) {
          g.fillStyle = 'rgba(202,210,218,0.60)';
          g.fillRect(x, y, 34, 7);
        }
      }
      dashes(0.2575, 12);
      dashes(0.7425, 58);

      // Faded double amber centre line.
      g.fillStyle = 'rgba(190,164,102,0.46)';
      g.fillRect(0, py(0.481) - 2.5, W, 5);
      g.fillRect(0, py(0.519) - 2.5, W, 5);

      // Worn paint: dark scuffs over markings.
      [0.045, 0.2575, 0.7425, 0.955].forEach(function (ac, idx) {
        for (let i = 0; i < 180; i++) {
          const x = rnd() * W;
          g.fillStyle = 'rgba(5,8,12,' + (0.16 + rnd() * 0.34).toFixed(3) + ')';
          g.fillRect(x, py(ac) - 4 + (idx % 2) * 0.5, 4 + rnd() * 26, 8);
        }
      });

      // Expansion joints across the deck.
      for (let x = 64; x < W; x += 170) {
        g.fillStyle = 'rgba(0,0,0,0.34)';
        g.fillRect(x, 0, 2, H);
        g.fillStyle = 'rgba(150,172,194,0.07)';
        g.fillRect(x + 2, 0, 1, H);
      }

      return makeTexture(cvs, { aniso: isCompact ? 4 : 8 });
    }

    // ─────────────────────────────────────────────────────────────────────
    // Highway sign atlas (two weathered green boards, 1024 x 192)
    // ─────────────────────────────────────────────────────────────────────
    function createSignTexture() {
      const W = 1024, H = 192;
      const cvs = document.createElement('canvas');
      cvs.width = W; cvs.height = H;
      const g = cvs.getContext('2d');
      function panel(x0, title, sub, arrow) {
        const w = 512;
        g.save();
        g.beginPath(); g.rect(x0, 0, w, H); g.clip();
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#0f6242');
        gr.addColorStop(1, '#073827');
        g.fillStyle = gr;
        g.fillRect(x0, 0, w, H);
        g.strokeStyle = 'rgba(235,245,240,0.92)';
        g.lineWidth = 7;
        g.strokeRect(x0 + 12, 12, w - 24, H - 24);
        g.fillStyle = '#f2f8f4';
        g.textBaseline = 'middle';
        g.textAlign = 'left';
        g.font = '700 23px Arial, Helvetica, sans-serif';
        g.fillText(sub, x0 + 34, 44);
        g.font = '800 54px Arial, Helvetica, sans-serif';
        g.fillText(title, x0 + 34, 106);
        g.font = '700 22px Arial, Helvetica, sans-serif';
        g.fillText(arrow, x0 + 34, 158);
        // Small route shield on the right.
        g.fillStyle = 'rgba(245,250,246,0.94)';
        g.beginPath();
        g.moveTo(x0 + w - 96, 46);
        g.lineTo(x0 + w - 52, 38);
        g.lineTo(x0 + w - 40, 80);
        g.lineTo(x0 + w - 68, 112);
        g.lineTo(x0 + w - 104, 92);
        g.closePath();
        g.fill();
        g.fillStyle = '#0c5238';
        g.font = '800 25px Arial, Helvetica, sans-serif';
        g.textAlign = 'center';
        g.fillText('07', x0 + w - 72, 80);
        // Rain streaks / wear on the sign face.
        const rnd = makeRand(x0 + 77);
        for (let i = 0; i < 18; i++) {
          g.fillStyle = 'rgba(0,10,6,' + (0.05 + rnd() * 0.09).toFixed(3) + ')';
          g.fillRect(x0 + rnd() * w, rnd() * 30, 2 + rnd() * 8, 60 + rnd() * 120);
        }
        g.restore();
      }
      panel(0, 'SHIBUYA', 'EXPWY 07  ·  INNER LOOP', '↑  CITY CENTER   ↗  BAY LOOP');
      panel(512, 'TOKYO BAY', 'BAY SHORE  ·  OVERHEAD', '↖  BAY BRIDGE   ↑  WATERFRONT');
      return makeTexture(cvs, { aniso: 4 });
    }

    // ═════════════════════════════════════════════════════════════════════
    // 1. ELEVATED SHINKANSEN
    // ═════════════════════════════════════════════════════════════════════
    const TRAIN_Z = -17.5;
    const TRAIN_Y = -1.35;
    const CAR_SPACING = 3.96;
    const CAR_HALF = 1.92;
    const NOSE_BASE = 1.25;
    const NOSE_LEN = 0.95;
    const NOSE_TIP = NOSE_BASE + NOSE_LEN; // 2.20
    const BODY_HW = 0.33;
    const BODY_HH = 0.34;
    const BODY_E = 0.72;
    const RING_N = 28;
    const RAIL_TOP = TRAIN_Y - BODY_HH - 0.05; // -1.74: wheels sit exactly on rail head

    const atlas = createTrainAtlas();
    const BODY_UV_END = atlas.bodyEnd;
    const NOSE_UV_LEN = 1 - BODY_UV_END;

    const CAR_OFFSETS = [-2, -1, 0, 1, 2].map(function (k) { return k * CAR_SPACING; });
    const cars = CAR_OFFSETS.map(function (center, ci) {
      const isRear = ci === 0;
      const isFront = ci === CAR_OFFSETS.length - 1;
      const x0 = isRear ? center - NOSE_BASE : center - CAR_HALF;
      const x1 = isFront ? center + NOSE_BASE : center + CAR_HALF;
      return {
        ci: ci,
        center: center,
        isRear: isRear,
        isFront: isFront,
        x0: x0,
        x1: x1,
        noseDir: isFront ? 1 : (isRear ? -1 : 0),
        noseBaseX: isFront ? center + NOSE_BASE : (isRear ? center - NOSE_BASE : 0),
      };
    });

    function noseShape(t) {
      const hh = BODY_HH * Math.pow(Math.max(0, 1 - Math.pow(t, 1.55)), 0.70) + 0.009 * t;
      const hw = BODY_HW * Math.pow(Math.max(0, 1 - Math.pow(t, 1.62)), 0.62) + 0.006 * t;
      return {
        hh: hh,
        hw: hw,
        cy: -BODY_HH * 0.46 * Math.pow(t, 1.75),
        e: BODY_E + (0.94 - BODY_E) * t,
      };
    }

    // --- 1a. Lofted shell (one merged, textured mesh) ---
    const shell = new Builder(true, false);

    function bodyRing(car, x, s, uFrac) {
      const arr = [];
      const hh = BODY_HH * s, hw = BODY_HW * s;
      const u = uFrac * BODY_UV_END;
      for (let j = 0; j <= RING_N; j++) {
        const v = j / RING_N;
        const phi = Math.PI * 2 * v;
        const c = Math.cos(phi), sn = Math.sin(phi);
        const y = -hh * sgn(c) * Math.pow(Math.abs(c), BODY_E);
        const z = hw * sgn(sn) * Math.pow(Math.abs(sn), BODY_E);
        arr.push({ p: [x, y, z], u: u, v: v });
      }
      return arr;
    }

    function noseRing(car, t) {
      const arr = [];
      const sh = noseShape(t);
      const x = car.noseBaseX + car.noseDir * NOSE_LEN * t;
      const u = BODY_UV_END + t * NOSE_UV_LEN;
      for (let j = 0; j <= RING_N; j++) {
        const v = j / RING_N;
        const phi = Math.PI * 2 * v;
        const c = Math.cos(phi), sn = Math.sin(phi);
        const y = sh.cy - sh.hh * sgn(c) * Math.pow(Math.abs(c), sh.e);
        const z = sh.hw * sgn(sn) * Math.pow(Math.abs(sn), sh.e);
        arr.push({ p: [x, y, z], u: u, v: v });
      }
      return arr;
    }

    function addEndCap(cx, cy, cz, ring, sign, u0, v0) {
      const center = [cx, cy, cz];
      for (let j = 0; j < RING_N; j++) {
        const A = ring[j].p, B = ring[j + 1].p;
        if (sign < 0) shell.tri(center, A, B, u0, v0, u0, v0, u0, v0, null, null, null);
        else shell.tri(center, B, A, u0, v0, u0, v0, u0, v0, null, null, null);
      }
    }

    const NOSE_TS = [0.05, 0.11, 0.18, 0.26, 0.35, 0.45, 0.55, 0.65, 0.75, 0.84, 0.91, 0.96, 1.0];

    cars.forEach(function (car) {
      const len = car.x1 - car.x0;
      const uf = function (x) { return (x - car.x0) / len; };
      const rings = [];

      if (car.isRear) {
        for (let k = NOSE_TS.length - 1; k >= 0; k--) rings.push(noseRing(car, NOSE_TS[k]));
        rings.push(noseRing(car, 0));
        rings.push(bodyRing(car, car.x0, 1, 0));
        rings.push(bodyRing(car, car.x1 - 0.075, 1, uf(car.x1 - 0.075)));
        rings.push(bodyRing(car, car.x1 - 0.028, 0.975, uf(car.x1 - 0.028)));
        rings.push(bodyRing(car, car.x1, 0.875, 1));
      } else if (car.isFront) {
        rings.push(bodyRing(car, car.x0, 0.875, 0));
        rings.push(bodyRing(car, car.x0 + 0.028, 0.975, uf(car.x0 + 0.028)));
        rings.push(bodyRing(car, car.x0 + 0.075, 1, uf(car.x0 + 0.075)));
        rings.push(bodyRing(car, car.x1, 1, 1));
        for (let k = 0; k < NOSE_TS.length; k++) rings.push(noseRing(car, NOSE_TS[k]));
      } else {
        rings.push(bodyRing(car, car.x0, 0.875, 0));
        rings.push(bodyRing(car, car.x0 + 0.028, 0.975, uf(car.x0 + 0.028)));
        rings.push(bodyRing(car, car.x0 + 0.075, 1, uf(car.x0 + 0.075)));
        rings.push(bodyRing(car, car.x1 - 0.075, 1, uf(car.x1 - 0.075)));
        rings.push(bodyRing(car, car.x1 - 0.028, 0.975, uf(car.x1 - 0.028)));
        rings.push(bodyRing(car, car.x1, 0.875, 1));
      }

      for (let r = 0; r < rings.length - 1; r++) {
        const A = rings[r], B = rings[r + 1];
        for (let j = 0; j < RING_N; j++) {
          const pA = A[j], pB = A[j + 1], pC = B[j + 1], pD = B[j];
          shell.tri(pA.p, pD.p, pC.p, pA.u, pA.v, pD.u, pD.v, pC.u, pC.v, null, null, null);
          shell.tri(pA.p, pC.p, pB.p, pA.u, pA.v, pC.u, pC.v, pB.u, pB.v, null, null, null);
        }
      }

      // Dark gangway coupling caps + lacquer-blue nose tip caps.
      if (!car.isRear) {
        addEndCap(car.x0, 0, 0, bodyRing(car, car.x0, 0.875, 0), -1, 0.02, 0.10);
      }
      if (!car.isFront) {
        addEndCap(car.x1, 0, 0, bodyRing(car, car.x1, 0.875, 1), 1, 0.02, 0.10);
      }
      if (car.isFront) {
        const shTip = noseShape(1);
        addEndCap(car.noseBaseX + NOSE_LEN + 0.006, shTip.cy, 0, noseRing(car, 1), 1, 0.992, 0.5);
      }
      if (car.isRear) {
        const shTip = noseShape(1);
        addEndCap(car.noseBaseX - NOSE_LEN - 0.006, shTip.cy, 0, noseRing(car, 1), -1, 0.992, 0.5);
      }
    });

    // Surface helpers used by glow panels and strips.
    function bodyPoint(car, side, u, v, zExtra) {
      const x = car.x0 + (car.x1 - car.x0) * u;
      const vv = side > 0 ? v : 1 - v;
      const phi = Math.PI * 2 * vv;
      const c = Math.cos(phi), sn = Math.sin(phi);
      const y = -BODY_HH * sgn(c) * Math.pow(Math.abs(c), BODY_E);
      const z = BODY_HW * sgn(sn) * Math.pow(Math.abs(sn), BODY_E);
      return [x, y, z + side * (zExtra || 0)];
    }

    function noseSurface(car, t, v, extra) {
      const sh = noseShape(t);
      const phi = Math.PI * 2 * v;
      const c = Math.cos(phi), sn = Math.sin(phi);
      const x = car.noseBaseX + car.noseDir * NOSE_LEN * t;
      const y0 = sh.cy - sh.hh * sgn(c) * Math.pow(Math.abs(c), sh.e);
      const z0 = sh.hw * sgn(sn) * Math.pow(Math.abs(sn), sh.e);
      const ny = (y0 - sh.cy) / Math.max(0.02, sh.hh);
      return [x, y0 + ny * extra * 0.35, z0 + (z0 >= 0 ? 1 : -1) * extra];
    }

    // --- 1b. Roof hardware, bogies, wheels, bellows, pantograph (one merged mesh) ---
    const hardware = new Builder(false, true);
    const HW = {
      dark: [0.024, 0.029, 0.037],
      mid: [0.072, 0.089, 0.112],
      steel: [0.15, 0.18, 0.215],
      steelHi: [0.34, 0.39, 0.45],
      roof: [0.20, 0.235, 0.275],
      roofTop: [0.42, 0.48, 0.55],
      rubber: [0.022, 0.025, 0.030],
    };

    cars.forEach(function (car) {
      const c = car.center;
      // Roof air-conditioning / traction packs.
      const acX = (car.isFront || car.isRear) ? [c + (car.isFront ? -0.36 : 0.36)] : [c - 0.42, c + 0.42];
      acX.forEach(function (bx) {
        addBox(hardware, bx, 0.343, 0, 0.84, 0.014, 0.50, HW.mid, HW.mid, HW.dark, HW.dark, 0);
        addBox(hardware, bx, 0.360, 0, 0.68, 0.036, 0.40, HW.roofTop, HW.roof, HW.mid, HW.dark, 0);
        addBox(hardware, bx - 0.425, 0.354, 0, 0.075, 0.022, 0.30, HW.steel, HW.steel, HW.mid, HW.dark, 0);
        addBox(hardware, bx + 0.36, 0.362, 0, 0.10, 0.026, 0.34, HW.steel, HW.steel, HW.mid, HW.dark, 0);
      });

      // Bogie frames + wheelsets sitting on the rail head.
      [c - CAR_HALF * 0.62, c + CAR_HALF * 0.62].forEach(function (bx) {
        addBox(hardware, bx, -0.313, 0, 0.52, 0.068, 0.46, HW.mid, HW.mid, HW.dark, HW.dark, 0);
        [-0.175, 0.175].forEach(function (dx) {
          [-0.216, 0.216].forEach(function (z) {
            addCylinderZ(hardware, bx + dx, -0.33, z, 0.06, 0.022, 10, [0.055, 0.064, 0.078], [0.125, 0.145, 0.17]);
            addBox(hardware, bx + dx, -0.326, z * 1.2, 0.11, 0.055, 0.035, HW.steel, HW.steel, HW.dark, HW.dark, 0);
          });
        });
      });

      // Radio / antenna fins.
      if (car.ci === 3) {
        addBox(hardware, c - 0.3, 0.365, 0.06, 0.09, 0.055, 0.018, HW.steelHi, HW.steel, HW.mid, HW.dark, 0);
        addBar(hardware, [c - 0.32, 0.385, 0.06], [c - 0.32, 0.50, 0.06], 0.010, HW.steel, 0);
      }
    });

    // Car-to-car gangway bellows.
    for (let k = 0; k < cars.length - 1; k++) {
      const mx = (cars[k].center + cars[k + 1].center) * 0.5;
      addBox(hardware, mx, 0, 0, 0.15, 0.45, 0.45, HW.rubber, HW.rubber, HW.rubber, HW.dark, 0);
      [-0.238, 0.238].forEach(function (z) {
        addBox(hardware, mx, 0, z, 0.11, 0.48, 0.035, [0.045, 0.052, 0.062], [0.030, 0.034, 0.041], HW.rubber, HW.rubber, 0);
        addBox(hardware, mx - 0.045, 0, z, 0.025, 0.48, 0.042, [0.06, 0.068, 0.08], [0.038, 0.043, 0.052], HW.rubber, HW.rubber, 0);
        addBox(hardware, mx + 0.045, 0, z, 0.025, 0.48, 0.042, [0.06, 0.068, 0.08], [0.038, 0.043, 0.052], HW.rubber, HW.rubber, 0);
      });
    }

    // Single-arm pantograph on the centre car; contact strip meets overhead wire at local y=0.73.
    (function () {
      const c = cars[2].center, px = c + 0.04;
      [-0.14, 0.14].forEach(function (dx) {
        [-0.11, 0.11].forEach(function (dz) {
          addBox(hardware, px + dx, 0.365, dz, 0.055, 0.042, 0.055, HW.steelHi, HW.steel, HW.mid, HW.dark, 0);
        });
      });
      const arm = [0.17, 0.205, 0.245], armHi = [0.34, 0.39, 0.45];
      addBar(hardware, [px - 0.13, 0.386, -0.03], [px + 0.10, 0.565, -0.03], 0.011, arm, 0);
      addBar(hardware, [px - 0.13, 0.386, 0.03], [px + 0.10, 0.565, 0.03], 0.011, arm, 0);
      addBar(hardware, [px + 0.10, 0.565, -0.03], [px - 0.035, 0.722, -0.022], 0.010, armHi, 0);
      addBar(hardware, [px + 0.10, 0.565, 0.03], [px - 0.035, 0.722, 0.022], 0.010, armHi, 0);
      addBar(hardware, [px + 0.10, 0.565, -0.04], [px + 0.10, 0.565, 0.04], 0.012, arm, 0);
      addBar(hardware, [px - 0.16, 0.386, 0], [px + 0.03, 0.468, 0], 0.009, arm, 0);
      addBar(hardware, [px + 0.03, 0.468, 0], [px + 0.10, 0.565, 0], 0.008, arm, 0);
      addBar(hardware, [px - 0.035, 0.726, -0.17], [px - 0.035, 0.726, 0.17], 0.013, armHi, 0);
      addBar(hardware, [px - 0.058, 0.730, -0.15], [px - 0.058, 0.730, 0.15], 0.010, [0.50, 0.55, 0.62], 0);
      addBar(hardware, [px - 0.035, 0.726, -0.17], [px - 0.088, 0.705, -0.205], 0.008, armHi, 0);
      addBar(hardware, [px - 0.035, 0.726, 0.17], [px - 0.088, 0.705, 0.205], 0.008, armHi, 0);
    })();

    // --- 1c. Emissive geometry: windows, interior silhouettes, cyan strips, head/tail lamps ---
    const CYAN = [0.28, 2.30, 2.10];
    const CYAN_FAR = [0.15, 1.35, 1.24];
    const WIN_VB = 0.250, WIN_VT = 0.313;
    const DOOR_VB = 0.252, DOOR_VT = 0.311;
    const WIN_START = 0.228, WIN_W = 0.080, WIN_GAP = 0.036, WIN_COUNT = 5, DOOR_HALF = 0.026;
    const DOOR_CENTERS = [0.14, 0.86];
    const glow = new Builder(false, true);
    const halos = [];

    function pickWindowColor(rng, isDoor) {
      const r = rng();
      if (r < (isDoor ? 0.34 : 0.15)) return null;
      let br = 0.56 + rng() * 0.72;
      const c = rng();
      let col;
      if (c < 0.58) col = [1.98, 1.29, 0.67];
      else if (c < 0.80) col = [2.22, 1.60, 0.88];
      else if (c < 0.92) col = [1.72, 0.98, 0.40];
      else col = [1.80, 1.78, 1.62];
      if (isDoor) br *= 0.82;
      return [col[0] * br, col[1] * br, col[2] * br];
    }

    function addPanel(b, car, side, u0, u1, v0, v1, zExtra, color) {
      const a = bodyPoint(car, side, u0, v0, zExtra);
      const b2 = bodyPoint(car, side, u1, v0, zExtra);
      const c = bodyPoint(car, side, u1, v1, zExtra);
      const d = bodyPoint(car, side, u0, v1, zExtra);
      b.quad(a, b2, c, d, null, null, null, null, color, color, color, color);
    }

    function addRoundedWindow(b, car, side, uL, uR, vB, vT, color, zExtra) {
      const cu = (uR - uL) * 0.15, cv = (vT - vB) * 0.15;
      const pts = [
        [uL + cu, vB], [uR - cu, vB], [uR, vB + cv], [uR, vT - cv],
        [uR - cu, vT], [uL + cu, vT], [uL, vT - cv], [uL, vB + cv],
      ];
      const pc = bodyPoint(car, side, (uL + uR) * 0.5, (vB + vT) * 0.5, zExtra + 0.0008);
      const cc = [color[0] * 1.12, color[1] * 1.12, color[2] * 1.12];
      const ce = [color[0] * 0.92, color[1] * 0.92, color[2] * 0.92];
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k], b2 = pts[(k + 1) % pts.length];
        const pa = bodyPoint(car, side, a[0], a[1], zExtra);
        const pb = bodyPoint(car, side, b2[0], b2[1], zExtra);
        b.tri(pc, pa, pb, 0, 0, 0, 0, 0, 0, cc, ce, ce);
      }
    }

    function addWindowSlot(car, side, uL, uR, vB, vT, color, isDoor, rng, haloK) {
      const zMain = 0.0072, zOver = 0.0118;
      const wU = uR - uL, hV = vT - vB;
      if (!color) {
        // Unlit glass: deep blue reflection + a faint sky streak.
        addRoundedWindow(glow, car, side, uL, uR, vB, vT, [0.010, 0.019, 0.038], zMain);
        addPanel(glow, car, side, uL + wU * 0.12, uR - wU * 0.12, vB + hV * 0.60, vB + hV * 0.68,
          zMain + 0.003, [0.028, 0.052, 0.086]);
        return;
      }
      addRoundedWindow(glow, car, side, uL, uR, vB, vT, color, zMain);
      // Warm ceiling-light strip across the top of the pane.
      addPanel(glow, car, side, uL + wU * 0.10, uR - wU * 0.10, vT - hV * 0.13, vT - hV * 0.04,
        zMain + 0.0028, [Math.min(3.6, color[0] * 1.32), Math.min(3.6, color[1] * 1.32), Math.min(3.6, color[2] * 1.32)]);
      // Seat backs and headrests as dark occluding silhouettes.
      const sil = [0.017, 0.013, 0.010];
      const iu = wU * 0.09;
      addPanel(glow, car, side, uL + iu, uR - iu, vB + hV * 0.055, vB + hV * 0.255, zOver, sil);
      [-0.20, 0.19].forEach(function (off) {
        const uc = (uL + uR) * 0.5 + off * wU;
        addPanel(glow, car, side, uc - wU * 0.065, uc + wU * 0.065, vB + hV * 0.20, vB + hV * 0.39,
          zOver + 0.0005, [0.024, 0.019, 0.014]);
      });
      // Occasional standing passenger silhouette breaks the repetition.
      if (rng && rng() < 0.26) {
        const uc = uL + wU * (0.32 + 0.36 * rng());
        addPanel(glow, car, side, uc - wU * 0.055, uc + wU * 0.055, vB + hV * 0.22, vT - hV * 0.12,
          zOver + 0.0009, [0.014, 0.011, 0.009]);
        addPanel(glow, car, side, uc - wU * 0.034, uc + wU * 0.034, vT - hV * 0.26, vT - hV * 0.09,
          zOver + 0.0011, [0.014, 0.011, 0.009]);
      }
      if (side > 0) {
        const pc = bodyPoint(car, side, (uL + uR) * 0.5, (vB + vT) * 0.5, 0.052);
        halos.push({
          x: pc[0], y: pc[1], z: pc[2],
          w: wU * (car.x1 - car.x0) * 2.45 + 0.15,
          h: hV * 0.62 + 0.28,
          c: [color[0] * haloK, color[1] * haloK, color[2] * haloK],
        });
      }
    }

    cars.forEach(function (car) {
      [1, -1].forEach(function (side) {
        const rng = makeRand(9001 + car.ci * 977 + (side > 0 ? 13 : 71));
        DOOR_CENTERS.forEach(function (uc) {
          addWindowSlot(car, side, uc - DOOR_HALF, uc + DOOR_HALF, DOOR_VB, DOOR_VT,
            pickWindowColor(rng, true), true, rng, 0.085);
        });
        for (let k = 0; k < WIN_COUNT; k++) {
          const uL = WIN_START + k * (WIN_W + WIN_GAP);
          addWindowSlot(car, side, uL, uL + WIN_W, WIN_VB, WIN_VT,
            pickWindowColor(rng, false), false, rng, 0.105);
        }
      });
    });

    // Cyan LED light strip under the blue window band + sweeping nose strip.
    function addBodyStrip(car, side) {
      const col = side > 0 ? CYAN : CYAN_FAR;
      const v0 = 0.2245 - 0.0030, v1 = 0.2245 + 0.0030;
      const N = 12;
      // Extend right up to the nose base on end cars so body and nose strips stay continuous.
      const uStart = car.isRear ? 0.0 : 0.032;
      const uEnd = car.isFront ? 1.0 : 0.968;
      for (let k = 0; k < N; k++) {
        const u0 = uStart + (uEnd - uStart) * k / N;
        const u1 = uStart + (uEnd - uStart) * (k + 1) / N;
        const a = bodyPoint(car, side, u0, v0, 0.0072);
        const b = bodyPoint(car, side, u1, v0, 0.0072);
        const c = bodyPoint(car, side, u1, v1, 0.0072);
        const d = bodyPoint(car, side, u0, v1, 0.0072);
        glow.quad(a, b, c, d, null, null, null, null, col, col, col, col);
      }
    }

    function noseStripD(t) {
      const om = Math.max(0, 1 - t);
      const c = 0.2215 * Math.pow(om, 1.35);
      const hwv = 0.0535 * (1 - 0.25 * t);
      return c + hwv + 0.0015 * om;
    }

    function addNoseStrip(car) {
      if (!car.noseDir) return;
      const t0 = 0.012, t1 = 0.94, N = 22;
      [1, -1].forEach(function (side) {
        const col = side > 0 ? [0.27, 2.25, 2.08] : [0.15, 1.35, 1.24];
        for (let k = 0; k < N; k++) {
          const ta = t0 + (t1 - t0) * k / N;
          const tb = t0 + (t1 - t0) * (k + 1) / N;
          const da = noseStripD(ta), db = noseStripD(tb);
          const va0 = side > 0 ? 0.5 - (da + 0.0032) : 0.5 + (da + 0.0032);
          const va1 = side > 0 ? 0.5 - (da - 0.0032) : 0.5 + (da - 0.0032);
          const vb0 = side > 0 ? 0.5 - (db + 0.0032) : 0.5 + (db + 0.0032);
          const vb1 = side > 0 ? 0.5 - (db - 0.0032) : 0.5 + (db - 0.0032);
          const pA = noseSurface(car, ta, va0, 0.0065);
          const pB = noseSurface(car, tb, vb0, 0.0065);
          const pC = noseSurface(car, tb, vb1, 0.0065);
          const pD = noseSurface(car, ta, va1, 0.0065);
          glow.quad(pA, pB, pC, pD, null, null, null, null, col, col, col, col);
        }
      });
    }

    function addNosePatch(car, ta, tb, va, vb, extra, color) {
      const a = noseSurface(car, ta, va, extra);
      const b = noseSurface(car, tb, va, extra);
      const c = noseSurface(car, tb, vb, extra);
      const d = noseSurface(car, ta, vb, extra);
      glow.quad(a, b, c, d, null, null, null, null, color, color, color, color);
    }

    cars.forEach(function (car) {
      addBodyStrip(car, 1);
      addBodyStrip(car, -1);
      addNoseStrip(car);
    });

    // Nose lamps: cool-white headlights on the front, lacquer-red tail lamps on the rear.
    cars.forEach(function (car) {
      if (!car.noseDir) return;
      const isFront = car.noseDir > 0;
      const lampCol = isFront ? [3.5, 3.65, 4.0] : [3.6, 0.17, 0.12];
      addNosePatch(car, 0.775, 0.905, 0.336, 0.370, 0.0065, lampCol);
      addNosePatch(car, 0.775, 0.905, 1 - 0.370, 1 - 0.336, 0.0065, lampCol);
      // Small inner projector lamps.
      addNosePatch(car, 0.805, 0.875, 0.378, 0.392, 0.0065, lampCol);
      addNosePatch(car, 0.805, 0.875, 1 - 0.392, 1 - 0.378, 0.0065, lampCol);

      const hp = noseSurface(car, 0.84, 0.354, 0.030);
      if (isFront) {
        halos.push({ x: hp[0], y: hp[1], z: hp[2], w: 0.72, h: 0.62, c: [0.50, 0.60, 0.76] });
        halos.push({
          x: car.noseBaseX + NOSE_LEN * 0.95 + 0.28, y: -0.09, z: 0.17,
          w: 1.70, h: 0.54, c: [0.20, 0.26, 0.36],
        });
        halos.push({
          x: car.noseBaseX + NOSE_LEN * 0.93, y: -0.11, z: 0.22,
          w: 1.05, h: 0.72, c: [0.28, 0.36, 0.50],
        });
      } else {
        halos.push({ x: hp[0], y: hp[1], z: hp[2], w: 0.56, h: 0.46, c: [0.62, 0.07, 0.05] });
        halos.push({
          x: car.noseBaseX - NOSE_LEN * 0.95 - 0.12, y: -0.10, z: 0.16,
          w: 0.95, h: 0.55, c: [0.42, 0.05, 0.04],
        });
      }
    });

    // Rear-end tail lamps on the coupling cap.
    (function () {
      const car = cars[0];
      const xt = car.noseBaseX - NOSE_LEN - 0.016;
      [-0.19, 0.19].forEach(function (zc) {
        const col = [3.3, 0.15, 0.11];
        glow.quad([xt, -0.052, zc - 0.055], [xt, 0.012, zc - 0.055], [xt, 0.012, zc + 0.055], [xt, -0.052, zc + 0.055],
          null, null, null, null, col, col, col, col);
      });
    })();

    // Car-level warm interior wash + cyan under-band wash (additive halos).
    cars.forEach(function (car) {
      const len = car.x1 - car.x0;
      const midx = (car.x0 + car.x1) * 0.5;
      const wc = bodyPoint(car, 1, 0.5, 0.282, 0.055);
      halos.push({ x: midx, y: wc[1], z: wc[2], w: len * 0.97, h: 0.50, c: [0.052, 0.032, 0.014] });
      const sc = bodyPoint(car, 1, 0.5, 0.2245, 0.048);
      halos.push({ x: midx, y: sc[1], z: sc[2], w: len * 0.99, h: 0.32, c: [0.018, 0.17, 0.15] });
      if (car.noseDir) {
        [[0.42, 0.46, 0.24, [0.018, 0.155, 0.14]], [0.72, 0.30, 0.20, [0.014, 0.12, 0.11]]].forEach(function (spec) {
          const t = spec[0], d = noseStripD(t);
          const np = noseSurface(car, t, 0.5 - d, 0.032);
          halos.push({ x: np[0], y: np[1], z: np[2], w: spec[1], h: spec[2], c: spec[3] });
        });
      }
    });

    // --- 1d. Additive bloom quads (halos / lens glow / headlight beam) ---
    const bloom = new Builder(true, true);
    function addSpriteQuad(b, cx, cy, cz, w, h, color) {
      const p0 = [cx - w * 0.5, cy - h * 0.5, cz];
      const p1 = [cx + w * 0.5, cy - h * 0.5, cz];
      const p2 = [cx + w * 0.5, cy + h * 0.5, cz];
      const p3 = [cx - w * 0.5, cy + h * 0.5, cz];
      b.quad(p0, p1, p2, p3, [0, 0], [1, 0], [1, 1], [0, 1], color, color, color, color);
    }
    for (let i = 0; i < halos.length; i++) {
      const h = halos[i];
      addSpriteQuad(bloom, h.x, h.y, h.z, h.w, h.h, h.c);
    }

    // --- 1e. Train meshes ---
    const trainRoot = new T.Group();
    trainRoot.name = 'transit-train';
    scene.add(trainRoot);

    const shellMat = new T.MeshBasicMaterial({
      map: atlas.tex, color: 0x8597b0,
      side: T.DoubleSide,
      fog: true,
    });
    const shellMesh = new T.Mesh(shell.geometry(), shellMat);
    shellMesh.name = 'transit:train-shell';
    trainRoot.add(shellMesh);

    const hardwareMat = new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      fog: true,
    });
    const hardwareMesh = new T.Mesh(hardware.geometry(), hardwareMat);
    hardwareMesh.name = 'transit:train-hardware';
    trainRoot.add(hardwareMesh);

    const glowMat = new T.MeshBasicMaterial({
      color:0xa9b8cd,
      vertexColors: true,
      side: T.DoubleSide,
      fog: true,
    });
    const glowMesh = new T.Mesh(glow.geometry(), glowMat);
    glowMesh.name = 'transit:train-glow';
    trainRoot.add(glowMesh);

    const glowTex = createGlowTexture();
    const bloomMat = new T.MeshBasicMaterial({
      map: glowTex,
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: T.DoubleSide,
    });
    const bloomMesh = new T.Mesh(bloom.geometry(), bloomMat);
    bloomMesh.name = 'transit:train-bloom';
    bloomMesh.renderOrder = 4;
    trainRoot.add(bloomMesh);

    const initialTrainX = (typeof state.trainX === 'number' ? state.trainX : -9) * 4;
    trainRoot.position.set(initialTrainX, TRAIN_Y, TRAIN_Z);

    // ═════════════════════════════════════════════════════════════════════
    // 2. CURVED INTERCHANGE — geometry, arc-length table, structure
    // ═════════════════════════════════════════════════════════════════════
    const ROAD = {
      y: -4.25,
      halfW: 1.65,
      deckDrop: 0.30,
      rx: 13.0,
      rz: 17.0,
      cx: -7.0,
      cz: -14.0,
      u0: -1.95,
      u1: Math.PI * 0.5 + 1.80,
    };
    const ARC_N = 256;

    function frameAtU(u, out) {
      const f = out || {};
      f.u = u;
      // Continue tangentially beneath the apartment and behind the west buildings.
      u = clamp(u, 0, Math.PI / 2);
      f.x = ROAD.cx + ROAD.rx * Math.cos(u);
      f.z = ROAD.cz - ROAD.rz * Math.sin(u);
      let tx = -ROAD.rx * Math.sin(u), tz = -ROAD.rz * Math.cos(u);
      f.x += tx * (f.u - u);
      f.z += tz * (f.u - u);
      const tl = Math.sqrt(tx * tx + tz * tz) || 1;
      f.tx = tx / tl; f.tz = tz / tl;
      let lx = ROAD.rz * Math.cos(u), lz = -ROAD.rx * Math.sin(u);
      const ll = Math.sqrt(lx * lx + lz * lz) || 1;
      f.lx = lx / ll; f.lz = lz / ll;
      return f;
    }

    const arcU = new Float64Array(ARC_N + 1);
    const arcCum = new Float64Array(ARC_N + 1);
    let totalArc = 0;
    for (let i = 0; i <= ARC_N; i++) {
      arcU[i] = ROAD.u0 + (ROAD.u1 - ROAD.u0) * (i / ARC_N);
      if (i > 0) {
        const fa = frameAtU(arcU[i - 1]), fb = frameAtU(arcU[i]);
        totalArc += Math.hypot(fb.x - fa.x, fb.z - fa.z);
      }
      arcCum[i] = totalArc;
    }
    function sToU(s) {
      // Static deck geometry must include the final point. Vehicles wrap before this lookup.
      s = clamp(s, 0, 1);
      const target = s * totalArc;
      let lo = 0, hi = ARC_N;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (arcCum[mid] <= target) lo = mid; else hi = mid;
      }
      const seg = arcCum[hi] - arcCum[lo] || 1;
      const t = (target - arcCum[lo]) / seg;
      return arcU[lo] + (arcU[hi] - arcU[lo]) * t;
    }

    const concreteTex = createConcreteTexture();
    const struct = new Builder(true, true);
    const TILE = 1.9;

    // Concrete palette (vertex colors multiply the cement texture in linear space).
    const C = {
      top: [0.90, 0.93, 0.98],
      up: [0.84, 0.88, 0.94],
      low: [0.42, 0.47, 0.55],
      bot: [0.21, 0.25, 0.32],
      deckTop: [0.52, 0.56, 0.62],
      deckUp: [0.78, 0.82, 0.88],
      deckLow: [0.36, 0.41, 0.49],
      deckBot: [0.18, 0.22, 0.29],
      barrierTop: [1.02, 1.06, 1.12],
      barrierUp: [0.95, 0.99, 1.05],
      barrierLow: [0.44, 0.49, 0.57],
      pierTop: [0.80, 0.84, 0.90],
      pierLow: [0.24, 0.29, 0.37],
      steelDark: [0.060, 0.074, 0.095],
      steelMid: [0.16, 0.19, 0.235],
      steelRailTop: [1.25, 1.34, 1.45],
      steelSide: [0.17, 0.20, 0.24],
      railLow: [0.06, 0.075, 0.095],
      wire: [0.46, 0.52, 0.60],
      railStrip: [0.55, 0.63, 0.72],
    };

    // --- 2a. Elevated rail viaduct (deck, piers, rails, barriers, catenary) ---
    const VIA_LEN = 88;
    const VIA_Z = TRAIN_Z;
    addBox(struct, 0, -1.93, VIA_Z, VIA_LEN, 0.26, 1.42, C.deckTop, C.deckUp, C.deckLow, C.deckBot, TILE);
    // Slab track bed.
    addBox(struct, 0, -1.79, VIA_Z, VIA_LEN, 0.028, 1.08, C.deckTop, C.deckLow, C.deckBot, C.deckBot, TILE);
    // Two polished rails.
    [-0.216, 0.216].forEach(function (dz) {
      addBox(struct, 0, RAIL_TOP - 0.03, VIA_Z + dz, VIA_LEN, 0.06, 0.042,
        C.steelRailTop, C.steelSide, C.railLow, C.railLow, TILE);
      addBox(struct, 0, RAIL_TOP + 0.002, VIA_Z + dz, VIA_LEN, 0.008, 0.020,
        [1.7, 1.82, 1.96], C.railStrip, C.railStrip, C.railStrip, 0);
    });
    // Low sound-barrier walls with steel handrail + posts.
    const wallTopY = -1.69;
    [-0.70, 0.70].forEach(function (dz) {
      addBox(struct, 0, (RAIL_TOP - 0.06 + wallTopY) * 0.5, VIA_Z + dz, VIA_LEN, wallTopY - (RAIL_TOP - 0.06), 0.07,
        C.barrierTop, C.barrierUp, C.barrierLow, C.deckBot, TILE);
      addBox(struct, 0, wallTopY + 0.025, VIA_Z + dz, VIA_LEN, 0.028, 0.032,
        C.railStrip, C.steelSide, C.steelDark, C.steelDark, 0.8);
    });
    for (let x = -44; x <= 44; x += 4.4) {
      [-0.70, 0.70].forEach(function (dz) {
        addBox(struct, x, wallTopY + 0.035, VIA_Z + dz, 0.036, 0.185, 0.045,
          C.steelMid, C.steelMid, C.steelDark, C.steelDark, 0);
      });
    }
    // Pier columns + flared cap beams every 10 m.
    for (let x = -40; x <= 40; x += 10) {
      addBox(struct, x, -2.34, VIA_Z, 1.22, 0.52, 1.30, C.pierTop, C.deckUp, C.deckLow, C.deckBot, TILE);
      addBox(struct, x, -16.2, VIA_Z, 0.56, 28.24, 0.98, C.pierTop, [0.70, 0.75, 0.82], C.pierLow, C.deckBot, 2.5);
      // Chamfered knee blocks under the cap.
      [-0.56, 0.56].forEach(function (dx) {
        addBox(struct, x + dx, -2.72, VIA_Z, 0.20, 0.26, 0.86, C.deckUp, C.deckLow, C.deckBot, C.deckBot, TILE);
      });
    }
    // Overhead catenary portals, contact/messenger wires and droppers.
    const WIRE_Y = -0.62;
    for (let x = -36; x <= 36; x += 9) {
      [-0.74, 0.74].forEach(function (dz) {
        addBox(struct, x, -1.08, VIA_Z + dz, 0.044, 1.44, 0.044,
          C.steelMid, C.steelMid, C.steelDark, C.steelDark, 0.9);
      });
      addBox(struct, x, -0.385, VIA_Z, 0.05, 0.06, 1.56, C.steelMid, C.steelMid, C.steelDark, C.steelDark, 0.9);
      addBar(struct, [x, -0.43, VIA_Z + 0.72], [x, WIRE_Y, VIA_Z + 0.02], 0.010, C.steelDark, 1.2);
      addBar(struct, [x, -0.43, VIA_Z - 0.72], [x, WIRE_Y, VIA_Z - 0.02], 0.010, C.steelDark, 1.2);
      addBar(struct, [x, WIRE_Y, VIA_Z], [x, -0.53, VIA_Z], 0.007, C.steelDark, 1.2);
    }
    addBox(struct, 0, WIRE_Y, VIA_Z, VIA_LEN, 0.012, 0.012, C.wire, C.wire, C.wire, C.wire, 0);
    addBox(struct, 0, -0.53, VIA_Z, VIA_LEN, 0.010, 0.010, C.wire, C.wire, C.wire, C.wire, 0);
    for (let x = -31.5; x <= 40; x += 4.5) {
      addBar(struct, [x, -0.53, VIA_Z], [x, WIRE_Y, VIA_Z], 0.0055, C.steelDark, 1.2);
    }

    // --- 2b. Curved expressway deck, parapet barriers and piers ---
    const ROAD_SEGS = 156;
    const deckBotY = ROAD.y - ROAD.deckDrop;
    const deckTopY = ROAD.y - 0.012;
    const barrierH = 0.27;
    const barrierBaseY = ROAD.y - 0.005;
    const barrierTopY = barrierBaseY + barrierH;

    function roadFrameS(s) { return frameAtU(sToU(s)); }
    function roadPos(f, lat, y) {
      return [f.x + f.lx * lat, y, f.z + f.lz * lat];
    }

    // Sample the curve once for all ribbon extrusions.
    const roadFrames = [];
    for (let i = 0; i <= ROAD_SEGS; i++) roadFrames.push(roadFrameS(i / ROAD_SEGS));

    for (let i = 0; i < ROAD_SEGS; i++) {
      const f0 = roadFrames[i], f1 = roadFrames[i + 1];
      const s0 = i / ROAD_SEGS, s1 = (i + 1) / ROAD_SEGS;
      const len0 = s0 * totalArc, len1 = s1 * totalArc;
      const lw = ROAD.halfW;

      // Deck side walls.
      [-1, 1].forEach(function (side) {
        const lat = side * lw;
        const a0 = roadPos(f0, lat, deckTopY), a1 = roadPos(f1, lat, deckTopY);
        const b0 = roadPos(f0, lat, deckBotY), b1 = roadPos(f1, lat, deckBotY);
        struct.quad(a0, b0, b1, a1,
          [len0 / TILE, deckTopY / TILE], [len0 / TILE, deckBotY / TILE],
          [len1 / TILE, deckBotY / TILE], [len1 / TILE, deckTopY / TILE],
          C.deckUp, C.deckLow, C.deckLow, C.deckUp);
      });
      // Deck underside.
      const u0 = roadPos(f0, -lw, deckBotY), u1 = roadPos(f1, -lw, deckBotY);
      const u2 = roadPos(f1, lw, deckBotY), u3 = roadPos(f0, lw, deckBotY);
      struct.quad(u0, u1, u2, u3,
        [len0 / TILE, 0], [len1 / TILE, 0], [len1 / TILE, 2 * lw / TILE], [len0 / TILE, 2 * lw / TILE],
        C.deckBot, C.deckBot, C.deckBot, C.deckBot);
      // Hidden/unhidden top slab edge under the road overlay.
      const t0 = roadPos(f0, -lw, deckTopY), t1 = roadPos(f1, -lw, deckTopY);
      const t2 = roadPos(f1, lw, deckTopY), t3 = roadPos(f0, lw, deckTopY);
      struct.quad(t0, t1, t2, t3,
        [len0 / TILE, 0], [len1 / TILE, 0], [len1 / TILE, 2 * lw / TILE], [len0 / TILE, 2 * lw / TILE],
        C.deckLow, C.deckLow, C.deckLow, C.deckLow);

      // Parapet barriers: inner face, outer face, top capless cap + steel rail.
      [-1, 1].forEach(function (side) {
        const latC = side * (lw - 0.052);
        const inner = latC - side * 0.042;
        const outer = latC + side * 0.042;
        const iT0 = roadPos(f0, inner, barrierTopY), iT1 = roadPos(f1, inner, barrierTopY);
        const iB0 = roadPos(f0, inner, barrierBaseY), iB1 = roadPos(f1, inner, barrierBaseY);
        const oT0 = roadPos(f0, outer, barrierTopY), oT1 = roadPos(f1, outer, barrierTopY);
        const oB0 = roadPos(f0, outer, barrierBaseY), oB1 = roadPos(f1, outer, barrierBaseY);
        // outer face
        struct.quad(oT0, oB0, oB1, oT1,
          [len0 / TILE, barrierTopY / TILE], [len0 / TILE, barrierBaseY / TILE],
          [len1 / TILE, barrierBaseY / TILE], [len1 / TILE, barrierTopY / TILE],
          C.barrierUp, C.barrierLow, C.barrierLow, C.barrierUp);
        // inner face
        struct.quad(iT0, iT1, iB1, iB0,
          [len0 / TILE, barrierTopY / TILE], [len1 / TILE, barrierTopY / TILE],
          [len1 / TILE, barrierBaseY / TILE], [len0 / TILE, barrierBaseY / TILE],
          C.barrierUp, C.barrierUp, C.barrierLow, C.barrierLow);
        // top face
        struct.quad(oT0, oT1, iT1, iT0,
          [len0 / TILE, 0], [len1 / TILE, 0], [len1 / TILE, 0.09 / TILE], [len0 / TILE, 0.09 / TILE],
          C.barrierTop, C.barrierTop, C.barrierTop, C.barrierTop);
        // steel guard rail on top of the parapet
        const grIn = latC - 0.016, grOut = latC + 0.016;
        const gy = barrierTopY + 0.016;
        const g0 = roadPos(f0, grIn, gy), g1 = roadPos(f1, grIn, gy);
        const g2 = roadPos(f1, grOut, gy), g3 = roadPos(f0, grOut, gy);
        struct.quad(g0, g1, g2, g3,
          [len0 / TILE, 0], [len1 / TILE, 0], [len1 / TILE, 0.03 / TILE], [len0 / TILE, 0.03 / TILE],
          C.railStrip, C.railStrip, C.railStrip, C.railStrip);
      });
    }

    // Span piers under the curved deck (round columns + transverse cap beams).
    const PIER_FRACS = Array.from({ length: 14 }, (_,i) => (i+.5)/14);
    const CAP_Y = ROAD.y - .42;
    PIER_FRACS.forEach(function (sFr) {
      const f = roadFrameS(sFr);
      const axL = [f.lx, 0, f.lz];
      const axT = [f.tx, 0, f.tz];
      addOrientedBox(struct, [f.x, CAP_Y, f.z], axL, AX_Y, axT, 1.30, 0.14, 0.38,
        C.pierTop, C.pierTop, C.pierLow, C.deckBot, TILE);
      addCylinderY(struct, f.x, f.z, CAP_Y - .02, -30.4, 0.37, 14, C.barrierLow, C.pierTop, C.pierLow, C.pierTop, 2.4);
    });

    // Lamp posts + overhead sign gantry (structure part). Points are added below.
    const roadLampSpecs = [];
    const LAMP_S = [0.055, 0.17, 0.285, 0.40, 0.515, 0.63, 0.745, 0.86, 0.955];
    LAMP_S.forEach(function (sPos, idx) {
      const f = roadFrameS(sPos);
      const side = idx % 2 === 0 ? 1 : -1;
      const lat = side * (ROAD.halfW - 0.052);
      const base = [f.x + f.lx * lat, barrierTopY, f.z + f.lz * lat];
      const top = [base[0], base[1] + 0.92, base[2]];
      const end = [top[0] - f.lx * side * 0.42, top[1] + 0.055, top[2] - f.lz * side * 0.42];
      addBar(struct, base, top, 0.023, C.steelDark, 1.2);
      addBar(struct, top, end, 0.019, C.steelDark, 1.2);
      addOrientedBox(struct, [end[0], end[1] - 0.02, end[2]], [f.lx, 0, f.lz], AX_Y, [f.tx, 0, f.tz],
        0.11, 0.022, 0.055, C.steelMid, C.steelMid, C.steelDark, C.steelDark, 0);
      const warm = idx % 3 !== 2;
      roadLampSpecs.push({
        p: [end[0], end[1] - 0.042, end[2]],
        c: warm ? [2.85, 1.62, 0.68] : [1.55, 1.86, 2.22],
      });
    });

    // Overhead green direction signs at s ≈ 0.56.
    const SIGN_S = 0.58;
    const gantryF = roadFrameS(SIGN_S);
    const gantryAxL = [gantryF.lx, 0, gantryF.lz];
    const gantryAxT = [gantryF.tx, 0, gantryF.tz];
    const GANTRY_Y = ROAD.y + 1.26;
    [-1, 1].forEach(function (side) {
      const lat = side * (ROAD.halfW - 0.052);
      const pB = [gantryF.x + gantryF.lx * lat, barrierTopY, gantryF.z + gantryF.lz * lat];
      const pT = [pB[0], GANTRY_Y + 0.02, pB[2]];
      addBar(struct, pB, pT, 0.034, C.steelMid, 1.2);
    });
    addBar(struct,
      [gantryF.x - gantryF.lx * 1.62, GANTRY_Y, gantryF.z - gantryF.lz * 1.62],
      [gantryF.x + gantryF.lx * 1.62, GANTRY_Y, gantryF.z + gantryF.lz * 1.62],
      0.034, C.steelMid, 1.2);

    const signPanels = [
      { lat: -0.72, width: 1.02, height: 0.36, u0: 0.0, u1: 0.5 },
      { lat: 0.78, width: 1.02, height: 0.36, u0: 0.5, u1: 1.0 },
    ];
    const SIGN_Y = GANTRY_Y - 0.075 - 0.18;
    const signBuilder = new Builder(true, false);
    signPanels.forEach(function (sp) {
      // Dark backing box behind the printed face.
      const backCenter = [
        gantryF.x + gantryF.lx * sp.lat - gantryF.tx * 0.035,
        SIGN_Y,
        gantryF.z + gantryF.lz * sp.lat - gantryF.tz * 0.035,
      ];
      addOrientedBox(struct, backCenter, gantryAxL, AX_Y, gantryAxT, sp.width * 0.5 + 0.02, sp.height * 0.5 + 0.02, 0.025,
        C.steelDark, C.steelDark, C.steelDark, C.steelDark, 0);
      const c = [
        gantryF.x + gantryF.lx * sp.lat,
        SIGN_Y,
        gantryF.z + gantryF.lz * sp.lat,
      ];
      const hw = sp.width * 0.5, hh = sp.height * 0.5;
      const bl = [c[0] - gantryF.lx * hw, c[1] - hh, c[2] - gantryF.lz * hw];
      const br = [c[0] + gantryF.lx * hw, c[1] - hh, c[2] + gantryF.lz * hw];
      const tr = [c[0] + gantryF.lx * hw, c[1] + hh, c[2] + gantryF.lz * hw];
      const tl = [c[0] - gantryF.lx * hw, c[1] + hh, c[2] - gantryF.lz * hw];
      signBuilder.quad(bl, br, tr, tl,
        [sp.u0, 0], [sp.u1, 0], [sp.u1, 1], [sp.u0, 1], null, null, null, null);
      // Cool floodlight fixtures above each sign.
      roadLampSpecs.push({
        p: [c[0], c[1] + hh + 0.09, c[2] - gantryF.tx * 0.10 + 0.0],
        c: [1.55, 1.78, 2.05],
      });
    });

    const structMat = new T.MeshBasicMaterial({
      map: concreteTex, color: 0x475576,
      vertexColors: true,
      side: T.DoubleSide,
      fog: true,
    });
    const structMesh = new T.Mesh(struct.geometry(), structMat);
    structMesh.name = 'transit:concrete-structure';
    scene.add(structMesh);

    const signMat = new T.MeshBasicMaterial({
      map: createSignTexture(),
      side: T.DoubleSide,
      fog: true,
    });
    const signMesh = new T.Mesh(signBuilder.geometry(), signMat);
    signMesh.name = 'transit:highway-signs';
    scene.add(signMesh);

    // ═════════════════════════════════════════════════════════════════════
    // 3. WET ROAD SURFACE + DYNAMIC REFLECTION OVERLAY
    // ═════════════════════════════════════════════════════════════════════
    const roadTex = createRoadTexture();
    const roadBuilder = new Builder(true, false);
    const ACROSS_N = 3;
    for (let i = 0; i < ROAD_SEGS; i++) {
      const f0 = roadFrames[i], f1 = roadFrames[i + 1];
      const s0 = i / ROAD_SEGS, s1 = (i + 1) / ROAD_SEGS;
      for (let j = 0; j < ACROSS_N; j++) {
        const a0 = j / ACROSS_N, a1 = (j + 1) / ACROSS_N;
        const lat0 = (a0 * 2 - 1) * ROAD.halfW, lat1 = (a1 * 2 - 1) * ROAD.halfW;
        const p00 = roadPos(f0, lat0, ROAD.y), p10 = roadPos(f0, lat1, ROAD.y);
        const p11 = roadPos(f1, lat1, ROAD.y), p01 = roadPos(f1, lat0, ROAD.y);
        // Top-facing winding (lateral × tangent = +Y).
        roadBuilder.quad(p00, p10, p11, p01,
          [s0, a0], [s0, a1], [s1, a1], [s1, a0], null, null, null, null);
      }
    }
    const roadGeo = roadBuilder.geometry();
    const roadMat = new T.MeshBasicMaterial({
      map: roadTex,
      side: T.DoubleSide,
      fog: true,
    });
    const roadMesh = new T.Mesh(roadGeo, roadMat);
    roadMesh.name = 'transit:wet-road';
    scene.add(roadMesh);

    // Additive wet-reflection ribbon (slightly lifted to avoid z-fighting).
    const roadReflectBuilder = new Builder(true, false);
    const REFLECT_LIFT = 0.014;
    for (let i = 0; i < ROAD_SEGS; i++) {
      const f0 = roadFrames[i], f1 = roadFrames[i + 1];
      const s0 = i / ROAD_SEGS, s1 = (i + 1) / ROAD_SEGS;
      for (let j = 0; j < ACROSS_N; j++) {
        const a0 = j / ACROSS_N, a1 = (j + 1) / ACROSS_N;
        const lat0 = (a0 * 2 - 1) * ROAD.halfW, lat1 = (a1 * 2 - 1) * ROAD.halfW;
        const p00 = roadPos(f0, lat0, ROAD.y + REFLECT_LIFT), p10 = roadPos(f0, lat1, ROAD.y + REFLECT_LIFT);
        const p11 = roadPos(f1, lat1, ROAD.y + REFLECT_LIFT), p01 = roadPos(f1, lat0, ROAD.y + REFLECT_LIFT);
        roadReflectBuilder.quad(p00, p10, p11, p01,
          [s0, a0], [s0, a1], [s1, a1], [s1, a0], null, null, null, null);
      }
    }
    const roadReflectUniforms = {
      uTime: { value: 0 },
      uWet: { value: 1 },
    };
    const roadReflectMat = new T.ShaderMaterial({
      uniforms: roadReflectUniforms,
      vertexShader: [
        'varying vec2 vUv;',
        'void main() {',
        '  vUv = uv;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}',
      ].join('\n'),
      fragmentShader: [
        'varying vec2 vUv;',
        'uniform float uTime;',
        'uniform float uWet;',
        'float hash21(vec2 p) {',
        '  p = fract(p * vec2(123.34, 456.21));',
        '  p += dot(p, p + 45.32);',
        '  return fract(p.x * p.y);',
        '}',
        'float noise2(vec2 p) {',
        '  vec2 i = floor(p);',
        '  vec2 f = fract(p);',
        '  f = f * f * (3.0 - 2.0 * f);',
        '  float a = hash21(i);',
        '  float b = hash21(i + vec2(1.0, 0.0));',
        '  float c = hash21(i + vec2(0.0, 1.0));',
        '  float d = hash21(i + vec2(1.0, 1.0));',
        '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
        '}',
        'float fbm2(vec2 p) {',
        '  float s = 0.0;',
        '  float a = 0.5;',
        '  for (int i = 0; i < 3; i++) {',
        '    s += a * noise2(p);',
        '    p = p * 2.07 + vec2(13.1, 7.7);',
        '    a *= 0.5;',
        '  }',
        '  return s;',
        '}',
        'float laneBand(float across, float center, float width, float along) {',
        '  float wob = sin(along * 63.0 + across * 27.0) * 0.006;',
        '  wob += (noise2(vec2(along * 90.0, across * 22.0 + 2.0)) - 0.5) * 0.022;',
        '  float d = across - center - wob;',
        '  return exp(-(d * d) / (width * width));',
        '}',
        'void main() {',
        '  float along = vUv.x;',
        '  float across = vUv.y;',
        '  float t = uTime;',
        '  float n1 = fbm2(vec2(along * 170.0 - t * 0.55, across * 32.0));',
        '  float n2 = fbm2(vec2(along * 64.0 + t * 0.22, across * 17.0 + 4.7));',
        '  float fine = noise2(vec2(along * 520.0 - t * 3.2, across * 118.0));',
        '  float puddle = smoothstep(0.34, 0.70, fbm2(vec2(along * 15.0, across * 8.0 + 2.0)));',
        '  float wLane = laneBand(across, 0.17, 0.074, along) + laneBand(across, 0.345, 0.074, along) * 0.9;',
        '  float rLane = laneBand(across, 0.655, 0.074, along) * 0.9 + laneBand(across, 0.83, 0.074, along);',
        '  float pulseW = 0.52 + 0.48 * sin(along * 96.0 - t * 2.6 + n1 * 7.0);',
        '  float pulseR = 0.52 + 0.48 * sin(along * 82.0 + t * 2.3 + across * 8.0 + n2 * 7.0);',
        '  float dashW = smoothstep(0.42, 0.74, noise2(vec2(along * 58.0 - t * 1.8, 1.3)));',
        '  float dashR = smoothstep(0.42, 0.74, noise2(vec2(along * 54.0 + t * 1.6, 7.9)));',
        '  float shimmer = 0.30 + 0.70 * smoothstep(0.22, 0.86, n1 * 0.56 + fine * 0.62);',
        '  vec3 col = vec3(0.0);',
        '  col += vec3(0.58, 0.72, 0.88) * wLane * (0.28 + 0.72 * pulseW * dashW) * shimmer * 0.46;',
        '  col += vec3(1.00, 0.10, 0.055) * rLane * (0.28 + 0.72 * pulseR * dashR) * shimmer * 0.52;',
        '  float pn = smoothstep(0.50, 0.80, fbm2(vec2(along * 26.0 + 13.0, across * 5.0)));',
        '  vec3 neon = mix(vec3(0.07, 0.66, 0.62), vec3(0.92, 0.46, 0.10), smoothstep(0.30, 0.72, n2));',
        '  col += neon * puddle * (pn * 0.58 + n1 * 0.24) * 0.22 * shimmer;',
        '  col += vec3(0.42, 0.54, 0.66) * fine * puddle * 0.075;',
        '  float edge = smoothstep(0.03, 0.10, across) * (1.0 - smoothstep(0.90, 0.97, across));',
        '  float ends = smoothstep(0.0, 0.065, along) * (1.0 - smoothstep(0.935, 1.0, along));',
        '  float medianCut = 0.28 + 0.72 * smoothstep(0.012, 0.055, abs(across - 0.5));',
        '  col *= edge * ends * medianCut * mix(0.35, 1.0, clamp(uWet, 0.0, 1.0));',
        '  gl_FragColor = vec4(col, 1.0);',
        '}',
      ].join('\n'),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
    });
    const roadReflectMesh = new T.Mesh(roadReflectBuilder.geometry(), roadReflectMat);
    roadReflectMesh.name = 'transit:wet-road-reflections';
    roadReflectMesh.renderOrder = 2;
    scene.add(roadReflectMesh);

    // ═════════════════════════════════════════════════════════════════════
    // 4. DYNAMIC TRAFFIC — 4 lanes, dense red/white lights, instanced bodies
    // ═════════════════════════════════════════════════════════════════════
    const LANES = [
      { across: 0.170, dir: -1, speed: 0.060, count: 31, white: true },
      { across: 0.345, dir: -1, speed: 0.067, count: 32, white: true },
      { across: 0.655, dir: 1, speed: 0.058, count: 32, white: false },
      { across: 0.830, dir: 1, speed: 0.064, count: 31, white: false },
    ];
    const BODY_COLORS = [
      [0.66, 0.69, 0.72], [0.86, 0.86, 0.85], [0.30, 0.33, 0.37], [0.065, 0.075, 0.095],
      [0.30, 0.055, 0.045], [0.05, 0.085, 0.16], [0.12, 0.19, 0.16], [0.42, 0.37, 0.30],
      [0.78, 0.76, 0.70], [0.14, 0.15, 0.17],
    ];
    const vehicles = [];
    (function () {
      const rnd = makeRand(77123);
      LANES.forEach(function (lane, li) {
        for (let k = 0; k < lane.count; k++) {
          const s0 = (k + li * 0.19 + 0.04) / lane.count + (rnd() - 0.5) * 0.012;
          vehicles.push({
            lane: li,
            white: lane.white,
            across: lane.across,
            dir: lane.dir,
            speed: lane.speed * .39,
            s0: s0 - Math.floor(s0),
            scaleX: 0.90 + rnd() * 0.24,
            scaleY: 0.92 + rnd() * 0.20,
            color: BODY_COLORS[Math.floor(rnd() * BODY_COLORS.length)],
            whiteWarm: rnd() < 0.24,
            power: 0.82 + rnd() * 0.36,
            phase: rnd() * Math.PI * 2,
            brake: 0.80 + rnd() * 0.20,
          });
        }
      });
    })();

    // Low-poly two-box car geometry with baked gloss (roof > 1 for HDR highlights).
    const carBodyBuilder = new Builder(false, true);
    addOrientedBox(carBodyBuilder, [0, 0.058, 0], AX_X, AX_Y, AX_Z, 0.21, 0.042, 0.085,
      [1.20, 1.26, 1.34], [0.66, 0.69, 0.74], [0.27, 0.29, 0.33], [0.055, 0.065, 0.08], 0);
    addOrientedBox(carBodyBuilder, [-0.018, 0.118, 0], AX_X, AX_Y, AX_Z, 0.112, 0.036, 0.074,
      [1.80, 1.92, 2.04], [0.24, 0.27, 0.32], [0.075, 0.086, 0.105], [0.04, 0.05, 0.06], 0);
    const carBodyGeo = carBodyBuilder.geometry();
    const carBodyMat = new T.MeshBasicMaterial({
      vertexColors: true,
      fog: true,
    });
    const trafficBodies = new T.InstancedMesh(carBodyGeo, carBodyMat, vehicles.length);
    trafficBodies.name = 'transit:traffic-bodies';
    trafficBodies.castShadow = false;
    trafficBodies.receiveShadow = false;
    trafficBodies.frustumCulled = false;
    trafficBodies.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const tmpColor = new T.Color();
    for (let i = 0; i < vehicles.length; i++) {
      const c = vehicles[i].color;
      tmpColor.setRGB(c[0], c[1], c[2]);
      trafficBodies.setColorAt(i, tmpColor);
    }
    if (trafficBodies.instanceColor) trafficBodies.instanceColor.needsUpdate = true;
    scene.add(trafficBodies);

    // Traffic lamp sprites: 3 HDR points per vehicle.
    const TRAFFIC_PTS_PER_CAR = 3;
    const trafficCount = vehicles.length * TRAFFIC_PTS_PER_CAR;
    const trafficPos = new Float32Array(trafficCount * 3);
    const trafficCol = new Float32Array(trafficCount * 3);
    const trafficGeo = new T.BufferGeometry();
    const trafficPosAttr = new T.BufferAttribute(trafficPos, 3);
    const trafficColAttr = new T.BufferAttribute(trafficCol, 3);
    trafficPosAttr.setUsage(T.DynamicDrawUsage);
    trafficColAttr.setUsage(T.DynamicDrawUsage);
    trafficGeo.setAttribute('position', trafficPosAttr);
    trafficGeo.setAttribute('color', trafficColAttr);
    const trafficMat = new T.PointsMaterial({
      map: glowTex,
      size: 0.39,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: true,
    });
    const trafficLights = new T.Points(trafficGeo, trafficMat);
    trafficLights.name = 'transit:traffic-lights';
    trafficLights.frustumCulled = false;
    trafficLights.renderOrder = 5;
    scene.add(trafficLights);

    // Static road lamps + sign floods (second points draw call, larger sprites).
    const lampCount = roadLampSpecs.length;
    const lampPos = new Float32Array(lampCount * 3);
    const lampCol = new Float32Array(lampCount * 3);
    for (let i = 0; i < lampCount; i++) {
      const sp = roadLampSpecs[i];
      lampPos[i * 3] = sp.p[0]; lampPos[i * 3 + 1] = sp.p[1]; lampPos[i * 3 + 2] = sp.p[2];
      lampCol[i * 3] = sp.c[0]; lampCol[i * 3 + 1] = sp.c[1]; lampCol[i * 3 + 2] = sp.c[2];
    }
    const lampGeo = new T.BufferGeometry();
    lampGeo.setAttribute('position', new T.BufferAttribute(lampPos, 3));
    lampGeo.setAttribute('color', new T.BufferAttribute(lampCol, 3));
    const lampMat = new T.PointsMaterial({
      map: glowTex,
      size: 0.58,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: true,
    });
    const roadLamps = new T.Points(lampGeo, lampMat);
    roadLamps.name = 'transit:road-lamps';
    roadLamps.frustumCulled = false;
    roadLamps.renderOrder = 5;
    scene.add(roadLamps);

    // Per-frame traffic simulation.
    const carDummy = new T.Object3D();
    const scratchFrame = {};

    function lamp(index, x, y, z, red, green, blue) {
      trafficPos[index] = x;
      trafficPos[index + 1] = y;
      trafficPos[index + 2] = z;
      trafficCol[index] = red;
      trafficCol[index + 1] = green;
      trafficCol[index + 2] = blue;
    }

    function updateTraffic(time) {
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const raw = v.s0 + v.dir * v.speed * time;
        const s = raw - Math.floor(raw);
        const fade = smoothstep(0.0, 0.045, s) * (1 - smoothstep(0.955, 1.0, s));
        const u = sToU(s);
        const f = frameAtU(u, scratchFrame);
        const lat = (v.across * 2 - 1) * ROAD.halfW;
        const px = f.x + f.lx * lat;
        const pz = f.z + f.lz * lat;
        const py = ROAD.y - 0.012;

        // Travel direction vector.
        const dx = v.dir * f.tx, dz = v.dir * f.tz;
        const heading = Math.atan2(-dz, dx);

        // Body matrix (shrinks to zero at the fogged wrap ends).
        carDummy.position.set(px, py, pz);
        carDummy.rotation.set(0, heading, 0);
        const sc = Math.max(0.0001, fade);
        carDummy.scale.set(v.scaleX * sc, v.scaleY * sc, sc);
        carDummy.updateMatrix();
        trafficBodies.setMatrixAt(i, carDummy.matrix);

        // Lamp sprites. fwdOff runs from body centre toward the front (+travel direction).
        const base = i * TRAFFIC_PTS_PER_CAR * 3;
        const glowY = ROAD.y + 0.108;
        const latHalf = 0.050;
        const fwdOff = 0.219 * v.scaleX * v.dir;
        const fx = f.tx * fwdOff, fz = f.tz * fwdOff;
        if (v.white) {
          // Approaching lanes: twin cool/warm headlights + low wet-road mirror glint.
          const wr = v.whiteWarm ? 3.05 : 2.72;
          const wg = v.whiteWarm ? 2.45 : 2.95;
          const wb = v.whiteWarm ? 1.75 : 3.22;
          const k = v.power * fade;
          lamp(base + 0, px + fx + f.lx * latHalf, glowY, pz + fz + f.lz * latHalf, wr * k, wg * k, wb * k);
          lamp(base + 3, px + fx - f.lx * latHalf, glowY, pz + fz - f.lz * latHalf, wr * k, wg * k, wb * k);
          lamp(base + 6, px + fx, ROAD.y + 0.022, pz + fz, wr * k * 0.30, wg * k * 0.30, wb * k * 0.34);
        } else {
          // Receding lanes: twin lacquer-red tail lamps at the rear + high-mount brake lamp.
          const flick = 0.90 + 0.10 * Math.sin(time * 1.7 + v.phase);
          const k = v.power * v.brake * flick * fade;
          const rr = 3.35, rg = 0.15, rb = 0.095;
          lamp(base + 0, px - fx + f.lx * latHalf, glowY, pz - fz + f.lz * latHalf, rr * k, rg * k, rb * k);
          lamp(base + 3, px - fx - f.lx * latHalf, glowY, pz - fz - f.lz * latHalf, rr * k, rg * k, rb * k);
          lamp(base + 6, px - fx, glowY + 0.085, pz - fz, rr * k * 0.82, rg * k * 0.82, rb * k * 0.82);
        }
      }
      trafficBodies.instanceMatrix.needsUpdate = true;
      trafficPosAttr.needsUpdate = true;
      trafficColAttr.needsUpdate = true;
    }

    // ═════════════════════════════════════════════════════════════════════
    // 5. SINGLE ANIMATION CALLBACK — train clock + traffic + wet shimmer
    // ═════════════════════════════════════════════════════════════════════
    let wetSmoothed = 1.0;
    updateTraffic(0);

    ctx.animateCallbacks.push(function (time, dt, st) {
      const trainX = st && typeof st.trainX === 'number' ? st.trainX : (-9 + ((time / 14) % 1) * 18);
      trainRoot.position.x = trainX * 4;
      trainRoot.position.y = TRAIN_Y;
      trainRoot.position.z = TRAIN_Z;

      if (dt > 0) updateTraffic(time);

      roadReflectUniforms.uTime.value = time;
      const targetWet = st && st.rainActive === false ? 0.42 : 1.0;
      if (dt > 0) wetSmoothed += (targetWet - wetSmoothed) * Math.min(1, dt * 2.2);
      roadReflectUniforms.uWet.value = wetSmoothed;
    });

    // Hard guarantees: no shadow pass, no per-module lights.
    [shellMesh, hardwareMesh, glowMesh, bloomMesh, structMesh, signMesh,
      roadMesh, roadReflectMesh, trafficBodies, trafficLights, roadLamps].forEach(function (obj) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    });

    return { name: 'transit', drawCallBudget: 11 };
  }

  window.CyberRoomParts = window.CyberRoomParts || {};
  window.CyberRoomParts.transit = buildTransit;
})();
