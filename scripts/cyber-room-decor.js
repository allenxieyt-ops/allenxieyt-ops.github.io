/**
 * Neo-Tokyo Cyberpunk Room 07 — Decor Set: Monstera Planter, Walnut Wall Shelf, Retro-Future Tokyo Poster
 * Three.js r188. Zero-build classic IIFE (100% file:// compatible).
 * Registers window.CyberRoomParts.decor = buildDecor.
 *
 * Static-merge budget: 9 meshes / 9 draw calls total (5 shadow casters => max 14 including 1 shadow pass):
 *   pot(1) + foliage(1) + matte(1) + satin(1) + metal(1) + walnut(1) + poster(1) + LED(1) + glow(1)
 * No lights added, no external assets, procedural canvas textures only.
 */
(function () {
  'use strict';

  const T0 = window.THREE;
  if (!T0) return;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function makeRand(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PROCEDURAL TEXTURES (no external files)
  // ══════════════════════════════════════════════════════════════════════════

  function makePotTexture(T) {
    const W = 512, H = 512;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const R = makeRand(0x51a7c3);
    const TAU = Math.PI * 2;

    // warm beige stoneware base
    const base = g.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#d8c19b');
    base.addColorStop(0.5, '#e0cba7');
    base.addColorStop(1, '#cdb188');
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);

    function band(yc, h, color, alpha, amp, k, phase) {
      g.beginPath();
      const yTop = yc - h / 2, yBot = yc + h / 2;
      for (let x = 0; x <= W; x += 8) {
        const t = x / W;
        const w1 = Math.sin(TAU * k * t + phase) * amp + Math.sin(TAU * (k * 2) * t + phase * 1.8) * amp * 0.35;
        g.lineTo(x, yTop + w1);
      }
      for (let x = W; x >= 0; x -= 8) {
        const t = x / W;
        const w1 = Math.sin(TAU * k * t + phase + 0.9) * amp + Math.sin(TAU * (k * 2) * t + phase * 1.8 + 0.4) * amp * 0.35;
        g.lineTo(x, yBot + w1);
      }
      g.closePath();
      g.globalAlpha = alpha;
      g.fillStyle = color;
      g.fill();
      g.globalAlpha = 1;
    }

    // hand-painted horizontal beige / caramel stripes (wrapped seamlessly around pot)
    band(H * 0.14, 38, '#c49a68', 0.82, 5, 2, 0.4);
    band(H * 0.24, 9, '#9a6d48', 0.72, 3, 3, 1.7);
    band(H * 0.34, 34, '#eddcc0', 0.86, 5, 1, 2.2);
    band(H * 0.46, 11, '#9d7049', 0.68, 3, 2, 0.9);
    band(H * 0.60, 48, '#c79c6c', 0.78, 6, 2, 3.1);
    band(H * 0.72, 10, '#8f6644', 0.62, 3, 4, 0.3);
    band(H * 0.83, 24, '#d4b587', 0.74, 4, 1, 4.2);
    band(H * 0.91, 7, '#9c724d', 0.58, 2, 3, 2.6);

    // fine pinstripes
    band(H * 0.19, 3.2, '#7f5a3b', 0.55, 2, 5, 0.2);
    band(H * 0.53, 3.5, '#7f5a3b', 0.50, 2, 4, 1.1);
    band(H * 0.77, 3.0, '#7f5a3b', 0.48, 2, 5, 2.8);

    // subtle vertical throwing ribs (seamless because 32 ribs across texture)
    for (let i = 0; i < 32; i++) {
      const x = i * 16;
      const gr = g.createLinearGradient(x - 8, 0, x + 8, 0);
      gr.addColorStop(0, 'rgba(70,42,22,0)');
      gr.addColorStop(0.45, 'rgba(70,42,22,0.11)');
      gr.addColorStop(0.55, 'rgba(255,244,222,0.10)');
      gr.addColorStop(1, 'rgba(255,244,222,0)');
      g.fillStyle = gr;
      g.fillRect(x - 8, 0, 16, H);
    }

    // clay speckles and brushed glaze grain
    for (let i = 0; i < 2200; i++) {
      const x = R() * W, y = R() * H;
      const light = R() > 0.55;
      g.fillStyle = light
        ? `rgba(255,244,222,${(0.03 + R() * 0.10).toFixed(3)})`
        : `rgba(82,52,30,${(0.03 + R() * 0.10).toFixed(3)})`;
      const sz = 0.6 + R() * 1.8;
      g.fillRect(x, y, sz, sz * (0.5 + R()));
    }
    for (let i = 0; i < 160; i++) {
      const y = R() * H, x = R() * W, len = 18 + R() * 90;
      g.strokeStyle = `rgba(255,240,212,${(0.025 + R() * 0.05).toFixed(3)})`;
      g.lineWidth = 0.7 + R() * 1.3;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(Math.min(W, x + len), y + (R() - 0.5) * 2.2);
      g.stroke();
    }

    // top & bottom glaze shading, keeps texture seamless in U
    const shade = g.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(255,247,232,0.20)');
    shade.addColorStop(0.12, 'rgba(255,247,232,0.02)');
    shade.addColorStop(0.86, 'rgba(40,22,10,0.02)');
    shade.addColorStop(1, 'rgba(40,22,10,0.18)');
    g.fillStyle = shade;
    g.fillRect(0, 0, W, H);

    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    tex.repeat.set(2, 1);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  function makeWalnutTexture(T) {
    const W = 1024, H = 512;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const R = makeRand(0x3a17d);
    const TAU = Math.PI * 2;

    // rich oiled walnut base, tileable top-bottom
    const base = g.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#4b2e1c');
    base.addColorStop(0.30, '#5e3a23');
    base.addColorStop(0.52, '#6b4429');
    base.addColorStop(0.78, '#57351f');
    base.addColorStop(1, '#4b2e1c');
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);

    // broad tonal ribbons (periodic in x so the tile wraps cleanly)
    for (let i = 0; i < 38; i++) {
      const y0 = R() * H;
      const amp = 4 + R() * 18;
      const k = 1 + Math.floor(R() * 2);
      const ph = R() * TAU;
      const light = R() > 0.5;
      g.strokeStyle = light
        ? `rgba(154,101,62,${(0.05 + R() * 0.10).toFixed(3)})`
        : `rgba(34,18,10,${(0.05 + R() * 0.12).toFixed(3)})`;
      g.lineWidth = 3 + R() * 14;
      g.lineCap = 'butt';
      g.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const y = y0 + amp * Math.sin(TAU * k * x / W + ph) + amp * 0.32 * Math.sin(TAU * k * 2 * x / W + ph * 1.7);
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }

    // fine dark & light grain fibers
    for (let i = 0; i < 230; i++) {
      const y0 = R() * H;
      const amp = 1.5 + R() * 9;
      const k = 1 + Math.floor(R() * 3);
      const ph = R() * TAU;
      const light = R() > 0.64;
      g.strokeStyle = light
        ? `rgba(190,133,87,${(0.06 + R() * 0.16).toFixed(3)})`
        : `rgba(26,13,7,${(0.08 + R() * 0.22).toFixed(3)})`;
      g.lineWidth = 0.5 + R() * 1.7;
      g.beginPath();
      for (let x = 0; x <= W; x += 12) {
        const y = y0 + amp * Math.sin(TAU * k * x / W + ph) + amp * 0.28 * Math.sin(TAU * k * 3 * x / W + ph * 2.1);
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }

    // cathedral figure & two soft knots
    function knot(cx, cy, rx, ry, seedShift) {
      for (let i = 1; i <= 7; i++) {
        g.strokeStyle = i % 2 === 0
          ? `rgba(30,15,8,${(0.10 + i * 0.025).toFixed(3)})`
          : `rgba(150,98,58,${(0.06 + i * 0.012).toFixed(3)})`;
        g.lineWidth = 1.2 + i * 0.25;
        g.beginPath();
        g.ellipse(cx, cy, rx * i / 3.0, ry * i / 3.0, 0.08 * seedShift, 0, TAU);
        g.stroke();
      }
      const kg = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
      kg.addColorStop(0, 'rgba(18,9,5,0.72)');
      kg.addColorStop(0.55, 'rgba(36,19,10,0.36)');
      kg.addColorStop(1, 'rgba(36,19,10,0)');
      g.fillStyle = kg;
      g.beginPath();
      g.ellipse(cx, cy, rx * 1.35, ry * 1.35, 0, 0, TAU);
      g.fill();
    }
    knot(252, 246, 16, 46, 1);
    knot(802, 148, 12, 34, -1);

    // pores
    for (let i = 0; i < 520; i++) {
      const x = R() * W, y = R() * H, len = 5 + R() * 26;
      g.strokeStyle = R() > 0.65
        ? `rgba(200,146,98,${(0.05 + R() * 0.12).toFixed(3)})`
        : `rgba(24,12,6,${(0.08 + R() * 0.16).toFixed(3)})`;
      g.lineWidth = 0.5 + R() * 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len, y + (R() - 0.5) * 2.5);
      g.stroke();
    }

    // soft oil-sheen bands (periodic top-bottom)
    const sheen = g.createLinearGradient(0, 0, 0, H);
    sheen.addColorStop(0, 'rgba(255,214,160,0)');
    sheen.addColorStop(0.22, 'rgba(255,214,160,0.07)');
    sheen.addColorStop(0.5, 'rgba(255,214,160,0)');
    sheen.addColorStop(0.78, 'rgba(20,8,4,0.08)');
    sheen.addColorStop(1, 'rgba(255,214,160,0)');
    g.fillStyle = sheen;
    g.fillRect(0, 0, W, H);

    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  function makeGlowTexture(T) {
    const W = 64, H = 128;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const img = g.createImageData(W, H);
    const d = img.data;
    for (let y = 0; y < H; y++) {
      const v = y / (H - 1);
      const fall = Math.pow(Math.max(0, 1 - v), 2.15);
      for (let x = 0; x < W; x++) {
        const u = x / (W - 1);
        const edge = Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 0.55);
        const a = clamp(fall * edge, 0, 1);
        const i = (y * W + x) * 4;
        d[i] = 255; d[i + 1] = 255; d[i + 2] = 255;
        d[i + 3] = Math.round(a * 255);
      }
    }
    g.putImageData(img, 0, 0);
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = T.ClampToEdgeWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    tex.anisotropy = 1;
    tex.needsUpdate = true;
    return tex;
  }

  function makePosterTexture(T) {
    const W = 1088, H = 1468;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const R = makeRand(0x7099);
    const TAU = Math.PI * 2;

    const CREAM = '#f2e3c3';
    const CREAM_DIM = '#d7c29a';
    const VERM = '#e9482b';
    const AMBER = '#ffb45c';
    const CYAN = '#7fe7e2';
    const INK = '#050f22';
    const FS = '"Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP","MS PMincho","Songti SC",serif';
    const FK = '"Yu Gothic","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Meiryo",sans-serif';
    const FC = '"Arial Narrow","Helvetica Neue",Impact,"Yu Gothic",sans-serif';

    function rr(x, y, w, h, r) {
      r = Math.min(r, w * 0.5, h * 0.5);
      g.beginPath();
      g.moveTo(x + r, y);
      g.lineTo(x + w - r, y);
      g.quadraticCurveTo(x + w, y, x + w, y + r);
      g.lineTo(x + w, y + h - r);
      g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      g.lineTo(x + r, y + h);
      g.quadraticCurveTo(x, y + h, x, y + h - r);
      g.lineTo(x, y + r);
      g.quadraticCurveTo(x, y, x + r, y);
      g.closePath();
    }

    function spacedText(text, x, y, spacing, font, color, align) {
      g.font = font;
      g.fillStyle = color;
      g.textBaseline = 'alphabetic';
      const chars = Array.from(text);
      g.textAlign = 'left';
      let total = 0;
      const widths = [];
      for (let i = 0; i < chars.length; i++) {
        const w = g.measureText(chars[i]).width;
        widths.push(w);
        total += w + (i < chars.length - 1 ? spacing : 0);
      }
      let cx = x;
      if (align === 'right') cx = x - total;
      else if (align === 'center') cx = x - total / 2;
      const prevAlign = g.textAlign;
      g.textAlign = 'left';
      for (let i = 0; i < chars.length; i++) {
        g.fillText(chars[i], cx, y);
        cx += widths[i] + spacing;
      }
      g.textAlign = prevAlign;
      return total;
    }

    // ── 1. Deep indigo night sky ──
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0.00, '#030817');
    sky.addColorStop(0.22, '#071531');
    sky.addColorStop(0.44, '#0b2148');
    sky.addColorStop(0.62, '#10335c');
    sky.addColorStop(0.76, '#0c274c');
    sky.addColorStop(0.88, '#07162f');
    sky.addColorStop(1.00, '#040c1c');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // woodblock-style horizontal ink bands in the sky
    for (let i = 0; i < 70; i++) {
      const y = R() * H * 0.78;
      g.fillStyle = R() > 0.5
        ? `rgba(70,130,180,${(0.012 + R() * 0.035).toFixed(3)})`
        : `rgba(2,7,20,${(0.02 + R() * 0.06).toFixed(3)})`;
      g.fillRect(0, y, W, 1 + R() * 3);
    }

    // stars
    for (let i = 0; i < 190; i++) {
      const x = R() * W, y = R() * H * 0.68;
      const r = 0.6 + R() * 1.6;
      g.fillStyle = R() > 0.75
        ? `rgba(127,231,226,${(0.22 + R() * 0.55).toFixed(3)})`
        : `rgba(244,230,201,${(0.20 + R() * 0.62).toFixed(3)})`;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    function sparkle(x, y, r, color) {
      g.save();
      g.translate(x, y);
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, -r); g.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
      g.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
      g.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
      g.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
      g.fill();
      g.restore();
    }
    const sparkles = [[86, 222, 9], [392, 138, 7], [500, 264, 6], [1034, 212, 8], [958, 108, 5], [612, 86, 6], [272, 318, 5], [1038, 384, 6], [842, 62, 5]];
    for (let i = 0; i < sparkles.length; i++) sparkle(sparkles[i][0], sparkles[i][1], sparkles[i][2], 'rgba(244,229,197,0.82)');

    // ── 2. Distant Mt. Fuji silhouette ──
    g.fillStyle = '#143659';
    g.beginPath();
    g.moveTo(782, 1316);
    g.quadraticCurveTo(852, 1216, 898, 1100);
    g.quadraticCurveTo(907, 1080, 916, 1100);
    g.quadraticCurveTo(956, 1202, 1028, 1316);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(221,221,205,0.34)';
    g.beginPath();
    g.moveTo(884, 1130);
    g.lineTo(898, 1100);
    g.quadraticCurveTo(904, 1089, 908, 1095);
    g.lineTo(921, 1128);
    g.lineTo(912, 1120); g.lineTo(905, 1138); g.lineTo(897, 1120); g.lineTo(890, 1140);
    g.closePath();
    g.fill();

    // ── 3. Huge vermilion moon ──
    const MX = 716, MY = 432, MR = 252;
    const halo = g.createRadialGradient(MX, MY, MR * 0.92, MX, MY, MR * 1.55);
    halo.addColorStop(0, 'rgba(245,84,48,0.22)');
    halo.addColorStop(0.45, 'rgba(226,56,36,0.08)');
    halo.addColorStop(1, 'rgba(200,40,26,0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(MX, MY, MR * 1.55, 0, TAU); g.fill();

    // retro orbital ring accent
    g.strokeStyle = 'rgba(242,227,195,0.20)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(MX, MY, MR + 25, -0.4, 1.5); g.stroke();
    g.strokeStyle = 'rgba(242,227,195,0.10)';
    g.lineWidth = 1;
    g.beginPath(); g.arc(MX, MY, MR + 41, 1.7, 4.8); g.stroke();
    g.fillStyle = CREAM;
    g.beginPath(); g.arc(MX + Math.cos(-0.33) * (MR + 25), MY + Math.sin(-0.33) * (MR + 25), 5.5, 0, TAU); g.fill();
    g.fillStyle = VERM;
    g.beginPath(); g.arc(MX + Math.cos(1.42) * (MR + 25), MY + Math.sin(1.42) * (MR + 25), 4.5, 0, TAU); g.fill();

    const moonGrad = g.createRadialGradient(MX - 88, MY - 108, 22, MX + 44, MY + 58, MR * 1.10);
    moonGrad.addColorStop(0, '#ff7a46');
    moonGrad.addColorStop(0.34, '#f34a2b');
    moonGrad.addColorStop(0.74, '#d92a1d');
    moonGrad.addColorStop(1, '#b51916');
    g.fillStyle = moonGrad;
    g.beginPath(); g.arc(MX, MY, MR, 0, TAU); g.fill();

    g.save();
    g.beginPath(); g.arc(MX, MY, MR, 0, TAU); g.clip();
    // block-print moon mottling
    for (let i = 0; i < 26; i++) {
      const a = R() * TAU, rr2 = Math.sqrt(R()) * (MR - 20);
      const cx = MX + Math.cos(a) * rr2, cy = MY + Math.sin(a) * rr2;
      const r = 10 + R() * 38;
      g.fillStyle = R() > 0.48
        ? `rgba(255,172,112,${(0.035 + R() * 0.055).toFixed(3)})`
        : `rgba(96,10,10,${(0.04 + R() * 0.07).toFixed(3)})`;
      g.beginPath(); g.ellipse(cx, cy, r, r * (0.6 + R() * 0.5), R() * TAU, 0, TAU); g.fill();
    }
    // hand-carved horizontal woodgrain lines
    for (let i = 0; i < 46; i++) {
      const y = MY - MR + R() * MR * 2;
      g.strokeStyle = R() > 0.5
        ? `rgba(255,190,132,${(0.04 + R() * 0.06).toFixed(3)})`
        : `rgba(112,12,12,${(0.05 + R() * 0.10).toFixed(3)})`;
      g.lineWidth = 1 + R() * 3.2;
      g.beginPath();
      g.moveTo(MX - MR, y);
      for (let x = MX - MR; x <= MX + MR; x += 34) {
        g.lineTo(x, y + Math.sin(x * 0.022 + i) * (2 + R() * 5));
      }
      g.stroke();
    }
    const moonShade = g.createLinearGradient(0, MY - MR, 0, MY + MR);
    moonShade.addColorStop(0, 'rgba(255,170,110,0.10)');
    moonShade.addColorStop(0.55, 'rgba(0,0,0,0)');
    moonShade.addColorStop(1, 'rgba(74,6,8,0.38)');
    g.fillStyle = moonShade;
    g.fillRect(MX - MR, MY - MR, MR * 2, MR * 2);
    g.restore();

    // stylised cloud bands across the moon
    function cloudBand(x0, x1, y, th, color, alpha) {
      g.save();
      g.globalAlpha = alpha;
      g.fillStyle = color;
      rr(x0, y, x1 - x0, th, th * 0.5);
      g.fill();
      // a couple of small stepped cloud puffs on top
      rr(x0 + (x1 - x0) * 0.18, y - th * 0.34, (x1 - x0) * 0.28, th * 0.58, th * 0.29); g.fill();
      rr(x0 + (x1 - x0) * 0.56, y + th * 0.66, (x1 - x0) * 0.24, th * 0.48, th * 0.24); g.fill();
      g.restore();
    }
    cloudBand(568, 1006, 572, 22, '#0a2248', 0.92);
    cloudBand(486, 878, 604, 28, '#0e2d55', 0.88);
    cloudBand(680, 1040, 646, 20, '#102f58', 0.86);
    cloudBand(430, 560, 610, 15, '#0b254d', 0.78);
    cloudBand(62, 288, 386, 17, '#0d284e', 0.55);

    // ── 4. Skyline drawing helpers ──
    function windows(x, y, w, h, seed, density, cw, ch, alphaMul) {
      const rand = makeRand(seed);
      const cols = Math.max(1, Math.floor((w - 8) / cw));
      const rows = Math.max(1, Math.floor((h - 12) / ch));
      const xPad = (w - (cols - 1) * cw) / 2;
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rand() > density) continue;
          const t = rand();
          const a = (0.28 + rand() * 0.58) * (alphaMul == null ? 1 : alphaMul);
          if (t < 0.58) g.fillStyle = `rgba(244,215,160,${a.toFixed(3)})`;
          else if (t < 0.82) g.fillStyle = `rgba(255,176,88,${a.toFixed(3)})`;
          else g.fillStyle = `rgba(127,231,226,${(a * 0.82).toFixed(3)})`;
          g.fillRect(x + xPad + c * cw, y + 8 + r * ch, Math.max(2, cw - 4.2), Math.max(2.2, ch * 0.36));
        }
      }
    }

    function building(x, w, top, baseY, color, kind) {
      g.fillStyle = color;
      if (kind === 'setback') {
        g.fillRect(x + w * 0.18, top - 18, w * 0.64, 24);
        g.fillRect(x + w * 0.34, top - 38, w * 0.32, 24);
        g.fillRect(x, top, w, baseY - top);
        g.fillRect(x + w * 0.47, top - 62, Math.max(2, w * 0.05), 26);
      } else if (kind === 'spire') {
        g.fillRect(x, top, w, baseY - top);
        g.fillRect(x + w * 0.42, top - 48, Math.max(2, w * 0.13), 50);
        g.fillRect(x + w * 0.47, top - 76, Math.max(1.6, w * 0.05), 30);
      } else if (kind === 'supertall') {
        g.fillRect(x, top + 34, w, baseY - top - 34);
        g.fillRect(x + w * 0.14, top, w * 0.72, 38);
        g.fillRect(x + w * 0.32, top - 24, w * 0.36, 28);
        g.fillRect(x + w * 0.46, top - 64, w * 0.08, 42);
      } else {
        g.fillRect(x, top, w, baseY - top);
      }
    }

    // far skyline layer
    const far = [
      [8, 58, 1148], [66, 44, 1122], [112, 64, 1172], [178, 46, 1138],
      [430, 44, 1178], [478, 56, 1152], [536, 38, 1190], [576, 62, 1162],
      [640, 42, 1185], [684, 50, 1160], [736, 38, 1192],
      [786, 40, 1105], [828, 54, 1120], [884, 42, 1078], [930, 60, 1098],
      [1000, 48, 1128], [1052, 36, 1150]
    ];
    for (let i = 0; i < far.length; i++) {
      const b = far[i];
      g.fillStyle = '#153a5f';
      g.fillRect(b[0], b[2], b[1], 1316 - b[2]);
      if (i % 3 === 0) g.fillRect(b[0] + b[1] * 0.22, b[2] - 15, b[1] * 0.56, 15);
      const rf = makeRand(0x1200 + i * 97);
      const dots = 7 + Math.floor(rf() * 9);
      for (let k = 0; k < dots; k++) {
        g.fillStyle = rf() > 0.35 ? 'rgba(244,222,178,0.34)' : 'rgba(127,231,226,0.28)';
        g.fillRect(b[0] + 4 + rf() * (b[1] - 8), b[2] + 12 + rf() * (1280 - b[2]), 2.2, 3.4);
      }
    }

    // middle skyline layer
    const mid = [
      { x: -12, w: 74, top: 1088, c: '#0d2749' },
      { x: 62, w: 48, top: 1018, c: '#0b2140', k: 'spire' },
      { x: 110, w: 46, top: 1112, c: '#102c4f' },
      { x: 154, w: 56, top: 1048, c: '#0c2445', k: 'setback' },
      { x: 208, w: 34, top: 1136, c: '#0e294a' },
      { x: 438, w: 56, top: 1132, c: '#0d2849' },
      { x: 490, w: 46, top: 1092, c: '#0b2140', k: 'setback' },
      { x: 534, w: 62, top: 1152, c: '#102c4f' },
      { x: 594, w: 42, top: 1084, c: '#0b2040', k: 'spire' },
      { x: 634, w: 66, top: 1122, c: '#0e294a' },
      { x: 698, w: 46, top: 1150, c: '#0c2445' },
      { x: 742, w: 44, top: 1108, c: '#0d2849' },
      { x: 786, w: 58, top: 968, c: '#0b2140', k: 'setback' },
      { x: 842, w: 64, top: 1012, c: '#0e294a' },
      { x: 904, w: 86, top: 782, c: '#081b38', k: 'supertall' },
      { x: 994, w: 56, top: 892, c: '#0b2140', k: 'setback' },
      { x: 1046, w: 58, top: 844, c: '#0c2445', k: 'spire' }
    ];
    for (let i = 0; i < mid.length; i++) {
      const b = mid[i];
      building(b.x, b.w, b.top, 1316, b.c, b.k);
      const topOffset = b.k === 'supertall' ? 34 : 0;
      windows(b.x, b.top + topOffset, b.w, 1316 - b.top - topOffset, 0x3300 + i * 131, 0.22, 9.5, 13, 0.92);
      if (b.k === 'spire' || b.k === 'setback') {
        g.fillStyle = 'rgba(233,72,43,0.9)';
        g.beginPath(); g.arc(b.x + b.w * 0.5, b.top - 46, 2.4, 0, TAU); g.fill();
      }
    }

    // futuristic halo ring + skybridge on the right supertall
    g.save();
    g.translate(947, 792);
    g.strokeStyle = 'rgba(242,227,195,0.62)';
    g.lineWidth = 3.4;
    g.beginPath(); g.ellipse(0, 0, 68, 17, -0.08, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(127,231,226,0.55)';
    g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(0, 0, 84, 22, -0.08, 0.5, 2.7); g.stroke();
    g.restore();
    g.fillStyle = 'rgba(127,231,226,0.7)';
    g.fillRect(987, 916, 14, 5);
    g.fillRect(987, 925, 14, 2);
    g.fillStyle = 'rgba(255,180,92,0.72)';
    g.fillRect(912, 862, 3, 86);
    g.fillStyle = 'rgba(127,231,226,0.48)';
    g.fillRect(973, 826, 2.5, 120);

    // foreground skyline
    const fg = [
      { x: -14, w: 78, top: 1192, c: '#061226' },
      { x: 66, w: 58, top: 1160, c: '#07162c' },
      { x: 804, w: 70, top: 1118, c: '#061226' },
      { x: 878, w: 58, top: 1066, c: '#07162c', k: 'setback' },
      { x: 940, w: 84, top: 1012, c: '#061226' },
      { x: 1026, w: 70, top: 1082, c: '#07162c' }
    ];
    for (let i = 0; i < fg.length; i++) {
      const b = fg[i];
      building(b.x, b.w, b.top, 1316, b.c, b.k);
      windows(b.x, b.top, b.w, 1316 - b.top, 0x7700 + i * 173, 0.30, 10, 14, 1.0);
    }
    // rooftop neon signs (Tokyo flavour)
    g.save();
    g.shadowColor = 'rgba(255,170,80,0.65)';
    g.shadowBlur = 10;
    g.fillStyle = 'rgba(255,180,92,0.92)';
    g.font = `700 25px ${FK}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    ['ホ', 'テ', 'ル'].forEach((ch, i) => g.fillText(ch, 832, 1164 + i * 28));
    g.shadowColor = 'rgba(127,231,226,0.7)';
    g.fillStyle = 'rgba(127,231,226,0.9)';
    ['夜', '行'].forEach((ch, i) => g.fillText(ch, 964, 1044 + i * 28));
    g.restore();
    // vertical neon bars in foreground
    g.fillStyle = 'rgba(127,231,226,0.85)';
    g.fillRect(914, 1090, 3, 72);
    g.fillStyle = 'rgba(255,180,92,0.85)';
    g.fillRect(1046, 1100, 3, 58);
    g.fillStyle = 'rgba(233,72,43,0.85)';
    g.fillRect(972, 1078, 3, 20);

    // low mist / street glow
    const mist = g.createLinearGradient(0, 1210, 0, 1320);
    mist.addColorStop(0, 'rgba(80,160,190,0)');
    mist.addColorStop(0.72, 'rgba(80,160,190,0.10)');
    mist.addColorStop(1, 'rgba(6,16,34,0)');
    g.fillStyle = mist;
    g.fillRect(0, 1210, W, 110);

    // ── 5. Tokyo Tower silhouette / lattice ──
    const TCX = 318, TTOP = 456, TBASE = 1316, TSPIRE = 326;
    function towerHalf(y) {
      const t = clamp((y - TTOP) / (TBASE - TTOP), 0, 1);
      return 6 + 120 * Math.pow(t, 1.88);
    }
    function towerBody(expand) {
      g.beginPath();
      g.moveTo(TCX - 6 - expand, TTOP);
      for (let y = TTOP; y <= TBASE; y += 10) {
        const e = expand * Math.min(1, 0.25 + (y - TTOP) / 220);
        g.lineTo(TCX - towerHalf(y) - e, y);
      }
      g.lineTo(TCX - 120 - expand, TBASE);
      g.lineTo(TCX + 120 + expand, TBASE);
      for (let y = TBASE; y >= TTOP; y -= 10) {
        const e = expand * Math.min(1, 0.25 + (y - TTOP) / 220);
        g.lineTo(TCX + towerHalf(y) + e, y);
      }
      g.lineTo(TCX + 6 + expand, TTOP);
      g.closePath();
    }
    // dark print keyline silhouette
    towerBody(4.5);
    g.fillStyle = INK;
    g.fill();
    // vermilion tower field
    const tg = g.createLinearGradient(TCX - 128, 0, TCX + 128, 0);
    tg.addColorStop(0, '#f26a39');
    tg.addColorStop(0.42, '#ea4c2c');
    tg.addColorStop(0.72, '#db3823');
    tg.addColorStop(1, '#b9271c');
    towerBody(0);
    g.fillStyle = tg;
    g.fill();

    g.save();
    towerBody(0);
    g.clip();
    // engraved shading strips along both legs
    for (let y = TTOP; y < TBASE; y += 6) {
      const hw = towerHalf(y);
      g.fillStyle = 'rgba(5,15,34,0.16)';
      g.fillRect(TCX - hw, y, 20 + (y - TTOP) * 0.025, 3);
      g.fillStyle = 'rgba(255,192,130,0.10)';
      g.fillRect(TCX + hw - 24 - (y - TTOP) * 0.02, y, 24 + (y - TTOP) * 0.02, 3);
    }
    // horizontal rings
    const ringYs = [484, 520, 562, 610, 664, 724, 790, 862, 942, 1028, 1122, 1222, 1300];
    for (let i = 0; i < ringYs.length; i++) {
      const y = ringYs[i], hw = towerHalf(y) + 2;
      g.strokeStyle = 'rgba(5,15,34,0.72)';
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(TCX - hw, y); g.lineTo(TCX + hw, y); g.stroke();
    }
    // X lattice braces, cream ink
    const nodes = [];
    let ny = TTOP + 16;
    while (ny < TBASE) {
      nodes.push(ny);
      const t = (ny - TTOP) / (TBASE - TTOP);
      ny += 23 + t * 40;
    }
    nodes.push(TBASE);
    for (let i = 0; i < nodes.length - 1; i++) {
      const y0 = nodes[i], y1 = nodes[i + 1];
      const w0 = towerHalf(y0), w1 = towerHalf(y1);
      g.strokeStyle = 'rgba(5,15,34,0.55)';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(TCX - w0, y0); g.lineTo(TCX + w1, y1);
      g.moveTo(TCX + w0, y0); g.lineTo(TCX - w1, y1);
      g.stroke();
      g.strokeStyle = 'rgba(245,229,197,0.88)';
      g.lineWidth = 1.55;
      g.beginPath();
      g.moveTo(TCX - w0 + 1, y0); g.lineTo(TCX + w1 - 1, y1);
      g.moveTo(TCX + w0 - 1, y0); g.lineTo(TCX - w1 + 1, y1);
      g.stroke();
    }
    // outer rail lines
    g.strokeStyle = 'rgba(246,230,196,0.92)';
    g.lineWidth = 2.2;
    for (let s = -1; s <= 1; s += 2) {
      g.beginPath();
      for (let y = TTOP; y <= TBASE; y += 8) {
        const x = TCX + s * towerHalf(y);
        if (y === TTOP) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.restore();

    // top spire & crossbars
    g.strokeStyle = CREAM;
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(TCX, TTOP + 2); g.lineTo(TCX, TSPIRE); g.stroke();
    g.lineWidth = 2;
    [352, 378, 404, 430].forEach((y, i) => {
      const hw = 4 + i * 2.2;
      g.beginPath(); g.moveTo(TCX - hw, y); g.lineTo(TCX + hw, y); g.stroke();
    });
    g.fillStyle = VERM;
    g.beginPath(); g.arc(TCX, TSPIRE, 6.5, 0, TAU); g.fill();
    g.fillStyle = 'rgba(244,226,190,0.28)';
    g.beginPath(); g.arc(TCX, TSPIRE, 14, 0, TAU); g.fill();

    // observation decks
    function deck(y, extra, h, big) {
      const hw = towerHalf(y) + extra;
      g.fillStyle = INK;
      rr(TCX - hw - 3, y - h / 2 - 3, (hw + 3) * 2, h + 6, 4); g.fill();
      g.fillStyle = '#f0dfbf';
      rr(TCX - hw, y - h / 2, hw * 2, h, 4); g.fill();
      g.fillStyle = VERM;
      g.fillRect(TCX - hw, y - h / 2, hw * 2, 3);
      g.fillStyle = '#091a34';
      rr(TCX - hw + 5, y - h * 0.24, hw * 2 - 10, h * 0.44, 2); g.fill();
      const n = big ? 24 : 16;
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 5 === 0 ? 'rgba(127,231,226,0.9)' : 'rgba(255,188,98,0.9)';
        g.fillRect(TCX - hw + 8 + i * ((hw * 2 - 16) / n), y - h * 0.10, 4, 3);
      }
      // under-bracket
      g.fillStyle = '#c93522';
      g.beginPath();
      g.moveTo(TCX - hw * 0.55, y + h / 2);
      g.lineTo(TCX, y + h / 2 + (big ? 22 : 15));
      g.lineTo(TCX + hw * 0.55, y + h / 2);
      g.closePath(); g.fill();
    }
    deck(716, 14, 17, false);
    deck(940, 25, 29, true);

    // ── 6. Elevated maglev guideway + retro-future express ──
    const GX0 = 430, GX1 = 1104;
    function guideY(x) { return 1166 - 0.074 * (x - GX0) + 9 * Math.sin((x - GX0) * 0.007); }
    // piers
    const piers = [560, 748, 934];
    for (let i = 0; i < piers.length; i++) {
      const px = piers[i], py = guideY(px);
      g.fillStyle = '#061328';
      g.fillRect(px - 6, py + 8, 12, 1316 - py);
      g.beginPath();
      g.moveTo(px - 18, 1316); g.lineTo(px - 6, py + 34); g.lineTo(px + 6, py + 34); g.lineTo(px + 18, 1316);
      g.closePath(); g.fill();
    }
    // guideway
    g.beginPath();
    g.moveTo(GX0, guideY(GX0));
    for (let x = GX0; x <= GX1; x += 12) g.lineTo(x, guideY(x));
    g.lineTo(GX1, guideY(GX1) + 13);
    for (let x = GX1; x >= GX0; x -= 12) g.lineTo(x, guideY(x) + 13);
    g.closePath();
    g.fillStyle = '#07162e';
    g.fill();
    g.strokeStyle = 'rgba(242,227,195,0.66)';
    g.lineWidth = 2.4;
    g.beginPath();
    for (let x = GX0; x <= GX1; x += 12) {
      const y = guideY(x);
      if (x === GX0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    g.strokeStyle = 'rgba(127,231,226,0.75)';
    g.lineWidth = 1.8;
    g.beginPath();
    for (let x = GX0 + 20; x <= GX1; x += 14) {
      const y = guideY(x) + 5;
      if (x === GX0 + 20) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();

    // train: 3 cars sitting on the guideway
    g.save();
    g.translate(788, guideY(788) - 17);
    g.rotate(Math.atan(-0.074));
    // speed lines behind
    for (let i = 0; i < 6; i++) {
      g.strokeStyle = i % 2 === 0 ? 'rgba(127,231,226,0.32)' : 'rgba(242,227,195,0.28)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(-252 - i * 19, -8 + (i % 3) * 7);
      g.lineTo(-172 - i * 12, -8 + (i % 3) * 7);
      g.stroke();
    }
    for (let c = 0; c < 3; c++) {
      const cx = -138 + c * 99;
      g.fillStyle = 'rgba(2,8,20,0.85)';
      rr(cx - 2, -13, 90, 29, 7); g.fill();
      g.fillStyle = c === 2 ? '#f2e4c8' : '#ecdbbd';
      rr(cx, -16, 86, 25, 6); g.fill();
      g.fillStyle = VERM;
      g.fillRect(cx + 4, -16, 78, 4);
      g.fillStyle = '#0b203d';
      rr(cx + 5, 4, 76, 5, 2); g.fill();
      for (let w = 0; w < 6; w++) {
        g.fillStyle = w % 3 === 1 ? 'rgba(127,231,226,0.95)' : 'rgba(255,189,98,0.95)';
        rr(cx + 8 + w * 12, -8, 8.5, 7, 1.6); g.fill();
      }
    }
    // headlight glow
    const hl = g.createRadialGradient(162, -4, 1, 162, -4, 26);
    hl.addColorStop(0, 'rgba(255,244,206,0.95)');
    hl.addColorStop(0.28, 'rgba(255,196,104,0.55)');
    hl.addColorStop(1, 'rgba(255,196,104,0)');
    g.fillStyle = hl;
    g.beginPath(); g.arc(162, -4, 26, 0, TAU); g.fill();
    g.fillStyle = '#fff3cf';
    g.beginPath(); g.arc(160, -4, 3.6, 0, TAU); g.fill();
    g.fillStyle = '#d93523';
    g.beginPath(); g.arc(-138, -4, 2.6, 0, TAU); g.fill();
    g.restore();

    // bottom fade to navy for the typography
    const foot = g.createLinearGradient(0, 1240, 0, H);
    foot.addColorStop(0, 'rgba(4,11,24,0)');
    foot.addColorStop(0.42, 'rgba(4,11,24,0.86)');
    foot.addColorStop(0.62, 'rgba(4,10,22,0.98)');
    foot.addColorStop(1, '#030914');
    g.fillStyle = foot;
    g.fillRect(0, 1240, W, H - 1240);

    // ── 7. Japanese retro travel-poster typography ──
    // top rule and labels
    g.fillStyle = 'rgba(233,72,43,0.92)';
    g.fillRect(68, 115, 198, 2.4);
    g.fillStyle = 'rgba(244,229,197,0.5)';
    g.fillRect(276, 115, 100, 1);
    spacedText('NEO TOKYO', 68, 102, 6.5, `700 18px ${FC}`, 'rgba(244,229,197,0.95)', 'left');
    spacedText('JAPAN / 2099', W - 68, 102, 3.2, `700 17px ${FC}`, 'rgba(215,194,154,0.9)', 'right');

    // main vertical title: 未来東京
    const titleChars = ['未', '来', '東', '京'];
    g.font = `900 106px ${FS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < titleChars.length; i++) {
      const y = 184 + i * 106;
      g.fillStyle = 'rgba(208,52,32,0.82)';
      g.fillText(titleChars[i], 129, y + 5);
      g.fillStyle = CREAM;
      g.fillText(titleChars[i], 123, y);
    }
    // thin vermilion rule + vertical copy
    g.fillStyle = 'rgba(244,229,197,0.42)';
    g.fillRect(190, 150, 1.4, 380);
    const subCopy = ['夜', 'へ', '、', '旅', 'す', 'る', '都', '市'];
    g.font = `600 23px ${FS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < subCopy.length; i++) {
      g.fillStyle = i === 2 ? 'rgba(233,72,43,0.95)' : 'rgba(242,227,195,0.86)';
      g.fillText(subCopy[i], 218, 178 + i * 30);
    }
    // small red vertical tag beside the title
    g.fillStyle = '#cf3522';
    g.fillRect(62, 556, 32, 92);
    g.fillStyle = CREAM;
    g.font = `700 19px ${FS}`;
    g.fillText('東', 78, 580);
    g.fillText('京', 78, 620);
    // tiny star accent under the title column
    sparkle(218, 438, 7, 'rgba(242,227,195,0.8)');

    // bottom headline: TOKYO 2099
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.font = `900 108px ${FC}`;
    const wTokyo = g.measureText('TOKYO').width;
    g.fillStyle = 'rgba(208,52,32,0.72)';
    g.fillText('TOKYO', 69, 1389);
    g.fillStyle = CREAM;
    g.fillText('TOKYO', 64, 1384);
    const x2099 = 64 + wTokyo + 26;
    g.fillStyle = 'rgba(208,52,32,0.78)';
    g.fillText('2099', x2099 + 5, 1389);
    g.fillStyle = '#ff6f41';
    g.fillText('2099', x2099, 1384);

    // subtitle lines
    spacedText('未来東京 ・ 夜行エクスプレス', 66, 1427, 2.6, `600 22px ${FK}`, 'rgba(242,227,195,0.92)', 'left');
    spacedText('FUTURE TOKYO / NIGHT LINE', W - 68, 1427, 3.2, `700 15px ${FC}`, 'rgba(215,194,154,0.86)', 'right');

    // round red hanko seal
    g.save();
    g.fillStyle = '#cf3522';
    g.beginPath(); g.arc(986, 1350, 44, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(242,227,195,0.9)';
    g.lineWidth = 2.2;
    g.beginPath(); g.arc(986, 1350, 37, 0, TAU); g.stroke();
    g.fillStyle = CREAM;
    g.font = `700 27px ${FS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('東', 986, 1340);
    g.fillText('京', 986, 1368);
    g.restore();

    // ── 8. Paper grain, ink speckle, litho vignette ──
    g.save();
    for (let i = 0; i < 5200; i++) {
      const x = R() * W, y = R() * H;
      const light = R() > 0.52;
      g.fillStyle = light
        ? `rgba(248,236,210,${(0.015 + R() * 0.065).toFixed(3)})`
        : `rgba(3,8,18,${(0.015 + R() * 0.07).toFixed(3)})`;
      const sz = 0.6 + R() * 1.5;
      g.fillRect(x, y, sz, sz * (0.6 + R()));
    }
    for (let i = 0; i < 120; i++) {
      const x = R() * W, y = R() * H, len = 8 + R() * 36;
      g.strokeStyle = R() > 0.5
        ? `rgba(244,229,197,${(0.02 + R() * 0.035).toFixed(3)})`
        : `rgba(2,7,16,${(0.025 + R() * 0.04).toFixed(3)})`;
      g.lineWidth = 0.6 + R() * 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len, y + (R() - 0.5) * 3);
      g.stroke();
    }
    // very faint vintage fold creases
    g.strokeStyle = 'rgba(2,7,16,0.10)';
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(0, H * 0.5 + 1.5); g.lineTo(W, H * 0.5 + 1.5); g.stroke();
    g.strokeStyle = 'rgba(248,236,210,0.045)';
    g.beginPath(); g.moveTo(0, H * 0.5); g.lineTo(W, H * 0.5); g.stroke();
    g.strokeStyle = 'rgba(2,7,16,0.08)';
    g.beginPath(); g.moveTo(W * 0.5 + 1.4, 0); g.lineTo(W * 0.5 + 1.4, H); g.stroke();
    g.strokeStyle = 'rgba(248,236,210,0.035)';
    g.beginPath(); g.moveTo(W * 0.5, 0); g.lineTo(W * 0.5, H); g.stroke();

    const vig = g.createRadialGradient(W * 0.5, H * 0.46, 380, W * 0.5, H * 0.5, 900);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.72, 'rgba(0,0,0,0.08)');
    vig.addColorStop(1, 'rgba(0,0,0,0.34)');
    g.fillStyle = vig;
    g.fillRect(0, 0, W, H);
    g.restore();

    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = T.ClampToEdgeWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    tex.anisotropy = 8;
    tex.generateMipmaps = true;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MAIN BUILDER
  // ══════════════════════════════════════════════════════════════════════════

  function buildDecor(ctx) {
    if (!ctx) return null;
    const T = ctx.T || window.THREE;
    if (!T) return null;

    const fallbackTex = new Map();
    const fallbackMat = new Map();
    const TX = (key, factory) => (ctx.textures && typeof ctx.textures.get === 'function')
      ? ctx.textures.get(key, factory)
      : (fallbackTex.has(key) ? fallbackTex.get(key) : (function () { const v = factory(T, ctx.craft); fallbackTex.set(key, v); return v; })());
    const P = (key, factory) => (ctx.materials && typeof ctx.materials.get === 'function')
      ? ctx.materials.get(key, factory)
      : (fallbackMat.has(key) ? fallbackMat.get(key) : (function () { const v = factory(T, ctx.textures, ctx.craft); fallbackMat.set(key, v); return v; })());

    const TAU = Math.PI * 2;
    const colorCache = new Map();
    function col(c) {
      if (c && c.isColor) return c;
      if (!colorCache.has(c)) colorCache.set(c, new T.Color(c));
      return colorCache.get(c);
    }

    // ── Textures & Materials ────────────────────────────────────────────────
    const potTex = TX('decor-pot-stripe-tex', (t) => makePotTexture(t));
    const walnutTex = TX('decor-walnut-tex', (t) => makeWalnutTexture(t));
    const glowTex = TX('decor-led-glow-tex', (t) => makeGlowTexture(t));
    const posterTex = TX('decor-tokyo-poster-tex', (t) => makePosterTexture(t));

    const potMat = P('decor-pot-ceramic', () => new T.MeshPhysicalMaterial({
      map: potTex, roughness: 0.46, metalness: 0.02,
      clearcoat: 0.55, clearcoatRoughness: 0.28, envMapIntensity: 0.9,
    }));
    const leafMat = P('decor-foliage', () => new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.61, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.46,
    }));
    const matteMat = P('decor-matte-vc', () => new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.87, metalness: 0.02, envMapIntensity: 0.45,
    }));
    const satinMat = P('decor-satin-vc', () => new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.55, metalness: 0.12, envMapIntensity: 0.7,
    }));
    const metalMat = P('decor-metal-vc', () => new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.29, metalness: 0.86, envMapIntensity: 1.0,
    }));
    const woodMat = P('decor-walnut', () => new T.MeshPhysicalMaterial({
      map: walnutTex, roughness: 0.44, metalness: 0.03,
      clearcoat: 0.28, clearcoatRoughness: 0.4, envMapIntensity: 0.85,
    }));
    const posterMat = P('decor-poster-paper', () => new T.MeshStandardMaterial({
      map: posterTex, roughness: 0.58, metalness: 0.0, envMapIntensity: 0.48,
    }));
    const ledMat = P('decor-led-warm', () => new T.MeshBasicMaterial({
      color: 0xffa44a, toneMapped: false,
    }));
    const glowMat = P('decor-led-glow', () => new T.MeshBasicMaterial({
      map: glowTex, color: 0xff9740, transparent: true, opacity: 0.56,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.FrontSide,
    }));

    // ── Static-merge buckets (one draw call each) ───────────────────────────
    function Bucket(name, opts) {
      opts = opts || {};
      this.name = name;
      this.useUV = !!opts.uv;
      this.useColor = !!opts.color;
      this.pos = [];
      this.norm = [];
      this.uv = [];
      this.col = [];
      this._m = new T.Matrix4();
      this._nm = new T.Matrix3();
      this._v = new T.Vector3();
      this._n = new T.Vector3();
    }
    Bucket.prototype.append = function (geo, matrix, color, opts) {
      opts = opts || {};
      if (!geo) return;
      let g = geo;
      let owned = false;
      if (g.index) { g = g.toNonIndexed(); owned = true; }
      const pa = g.attributes.position;
      if (!pa) { if (owned) g.dispose(); return; }
      const na = g.attributes.normal;
      const ua = g.attributes.uv;
      const ca = g.attributes.color;
      const eff = this._m;
      if (opts.base) eff.copy(opts.base); else eff.identity();
      if (matrix) eff.multiply(matrix);
      const nm = this._nm.getNormalMatrix(eff);
      const pv = this._v, nv = this._n;
      const isFn = typeof color === 'function';
      const constColor = (!isFn && color != null) ? col(color) : null;
      const useVC = !!opts.useVertexColors && !!ca;
      const count = pa.count;
      for (let i = 0; i < count; i++) {
        const lx = pa.getX(i), ly = pa.getY(i), lz = pa.getZ(i);
        pv.set(lx, ly, lz).applyMatrix4(eff);
        this.pos.push(pv.x, pv.y, pv.z);
        if (na) {
          nv.set(na.getX(i), na.getY(i), na.getZ(i)).applyMatrix3(nm).normalize();
          this.norm.push(nv.x, nv.y, nv.z);
        } else {
          this.norm.push(0, 1, 0);
        }
        if (this.useUV) {
          if (ua) this.uv.push(ua.getX(i), ua.getY(i)); else this.uv.push(0, 0);
        }
        if (this.useColor) {
          if (useVC) {
            this.col.push(ca.getX(i), ca.getY(i), ca.getZ(i));
          } else if (isFn) {
            const c = color(lx, ly, lz);
            this.col.push(c.r, c.g, c.b);
          } else if (constColor) {
            this.col.push(constColor.r, constColor.g, constColor.b);
          } else {
            this.col.push(1, 1, 1);
          }
        }
      }
      if (owned) g.dispose();
    };
    Bucket.prototype.mesh = function (material, cast, receive) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(this.norm, 3));
      if (this.useUV) geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
      if (this.useColor) geo.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const mesh = new T.Mesh(geo, material);
      mesh.name = this.name;
      mesh.castShadow = !!cast;
      mesh.receiveShadow = receive !== false;
      return mesh;
    };

    const potBucket = new Bucket('decor-pot', { uv: true, color: false });
    const leafBucket = new Bucket('decor-foliage', { uv: false, color: true });
    const matteBucket = new Bucket('decor-matte', { uv: false, color: true });
    const satinBucket = new Bucket('decor-satin', { uv: false, color: true });
    const metalBucket = new Bucket('decor-metal', { uv: false, color: true });
    const woodBucket = new Bucket('decor-walnut', { uv: true, color: false });
    const posterBucket = new Bucket('decor-poster', { uv: true, color: false });
    const ledBucket = new Bucket('decor-led', { uv: false, color: false });
    const glowBucket = new Bucket('decor-led-glow', { uv: true, color: false });

    function transferBucket(dst, src, matrix) {
      const eff = matrix || new T.Matrix4();
      const nm = new T.Matrix3().getNormalMatrix(eff);
      const p = new T.Vector3(), n = new T.Vector3();
      const count = src.pos.length / 3;
      for (let i = 0; i < count; i++) {
        p.set(src.pos[i * 3], src.pos[i * 3 + 1], src.pos[i * 3 + 2]).applyMatrix4(eff);
        dst.pos.push(p.x, p.y, p.z);
        n.set(src.norm[i * 3], src.norm[i * 3 + 1], src.norm[i * 3 + 2]).applyMatrix3(nm).normalize();
        dst.norm.push(n.x, n.y, n.z);
        if (dst.useColor) dst.col.push(src.col[i * 3], src.col[i * 3 + 1], src.col[i * 3 + 2]);
        if (dst.useUV) {
          if (src.useUV) dst.uv.push(src.uv[i * 2], src.uv[i * 2 + 1]); else dst.uv.push(0, 0);
        }
      }
    }

    // ── Reusable geometry + matrix helpers ──────────────────────────────────
    const unitBox = new T.BoxGeometry(1, 1, 1);
    const _e = new T.Euler();
    const _q = new T.Quaternion();
    const _up = new T.Vector3(0, 1, 0);

    function composeM(px, py, pz, rx, ry, rz, sx, sy, sz) {
      _e.set(rx || 0, ry || 0, rz || 0, 'XYZ');
      _q.setFromEuler(_e);
      return new T.Matrix4().compose(
        new T.Vector3(px, py, pz), _q,
        new T.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz)
      );
    }
    function transM(px, py, pz) { return new T.Matrix4().makeTranslation(px, py, pz); }
    function rotYM(a) { return new T.Matrix4().makeRotationY(a); }
    function rotXM(a) { return new T.Matrix4().makeRotationX(a); }

    function box(bucket, sx, sy, sz, px, py, pz, color, base, rx, ry, rz) {
      const m = composeM(px, py, pz, rx, ry, rz, sx, sy, sz);
      if (base) m.premultiply(base);
      bucket.append(unitBox, m, color);
    }
    function addLathe(bucket, profile, segs, matrix, color) {
      const pts = profile.map((p) => new T.Vector2(p[0], p[1]));
      const geo = new T.LatheGeometry(pts, segs || 36);
      bucket.append(geo, matrix || null, color || null);
      geo.dispose();
    }
    function addCylinderY(bucket, cx, cy, cz, rTop, rBot, h, color, radial, base, open) {
      const geo = new T.CylinderGeometry(rTop, rBot, h, radial || 16, 1, !!open);
      const m = transM(cx, cy, cz);
      if (base) m.premultiply(base);
      bucket.append(geo, m, color);
      geo.dispose();
    }
    function addCylinderX(bucket, cx, cy, cz, radius, len, color, radial, base) {
      const geo = new T.CylinderGeometry(radius, radius, len, radial || 20);
      const m = composeM(cx, cy, cz, 0, 0, -Math.PI * 0.5, 1, 1, 1);
      if (base) m.premultiply(base);
      bucket.append(geo, m, color);
      geo.dispose();
    }
    function addCylinderZ(bucket, cx, cy, cz, radius, len, color, radial, base) {
      const geo = new T.CylinderGeometry(radius, radius, len, radial || 12);
      const m = composeM(cx, cy, cz, Math.PI * 0.5, 0, 0, 1, 1, 1);
      if (base) m.premultiply(base);
      bucket.append(geo, m, color);
      geo.dispose();
    }
    function addSphere(bucket, r, px, py, pz, color, base, sy) {
      const geo = new T.SphereGeometry(r, 14, 10);
      const m = composeM(px, py, pz, 0, 0, 0, 1, sy == null ? 1 : sy, 1);
      if (base) m.premultiply(base);
      bucket.append(geo, m, color);
      geo.dispose();
    }

    // Tapered smooth tube along control points, vertex-coloured, merged into a VC bucket.
    function addTaperedTube(bucket, pts, r0, r1, radial, segs, colorA, colorB, base) {
      const curve = new T.CatmullRomCurve3(pts, false, 'centripetal');
      const pos = [], cols = [], idx = [];
      const cA = col(colorA), cB = col(colorB);
      const rows = segs + 1;
      const n1 = new T.Vector3(), n2 = new T.Vector3(), ref = new T.Vector3();
      for (let i = 0; i < rows; i++) {
        const t = i / segs;
        const p = curve.getPointAt(t);
        const tan = curve.getTangentAt(t).normalize();
        if (Math.abs(tan.y) > 0.9) ref.set(1, 0, 0); else ref.set(0, 1, 0);
        n1.crossVectors(tan, ref).normalize();
        n2.crossVectors(tan, n1).normalize();
        const rr = r0 + (r1 - r0) * t;
        const cc = cA.clone().lerp(cB, t);
        for (let j = 0; j < radial; j++) {
          const ang = (j / radial) * TAU;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          pos.push(
            p.x + (n1.x * ca + n2.x * sa) * rr,
            p.y + (n1.y * ca + n2.y * sa) * rr,
            p.z + (n1.z * ca + n2.z * sa) * rr
          );
          cols.push(cc.r, cc.g, cc.b);
        }
      }
      for (let i = 0; i < segs; i++) {
        for (let j = 0; j < radial; j++) {
          const a = i * radial + j;
          const b = i * radial + ((j + 1) % radial);
          const c = (i + 1) * radial + j;
          const d = (i + 1) * radial + ((j + 1) % radial);
          idx.push(a, b, c, b, d, c);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      bucket.append(geo, base || null, null, { useVertexColors: true });
      geo.dispose();
    }

    // ── Monstera / pothos procedural leaf ───────────────────────────────────
    function makeLeafGeometry(cfg) {
      const L = cfg.length;
      const W = cfg.width != null ? cfg.width : L * 0.64;
      const pal = cfg.palette;
      const split = cfg.split !== false;
      const seed = cfg.seed || 1;
      const rnd = makeRand(seed * 7919 + 17);
      const positions = [], colors = [], indices = [];
      const cupK = cfg.cup != null ? cfg.cup : 0.145;
      const ruffK = cfg.ruffle != null ? cfg.ruffle : 0.012;

      function env(v) {
        v = clamp(v, 0, 1);
        const s = Math.sin(Math.PI * Math.pow(v, 0.86));
        return W * Math.pow(Math.max(0, s), 0.62);
      }
      function midY(v) { return L * (0.15 * Math.sin(Math.PI * v) - 0.18 * v * v); }
      function surfY(v, u) {
        const au = Math.min(1.25, Math.abs(u));
        const vc = clamp(v, 0, 1);
        const cup = cupK * L * Math.pow(au, 1.7) * Math.sin(Math.PI * (0.10 + 0.86 * vc));
        const wave = ruffK * L * Math.sin(v * 17 + (u >= 0 ? 0.9 : 0.35) + seed * 1.1) * Math.pow(au, 1.35)
          + ruffK * 0.55 * L * Math.sin(v * 29 + u * 5 + seed * 0.7) * Math.pow(au, 2.2);
        return midY(v) - cup + wave;
      }
      function baseColor(v, u, edge, extra) {
        const au = Math.min(1, Math.abs(u));
        const c = pal.dark.clone();
        const k1 = clamp(0.06 + 0.60 * v + 0.30 * au + 0.07 * Math.sin(v * 9 + seed * 1.7), 0, 1);
        c.lerp(pal.mid, k1);
        const k2 = clamp(0.12 * au * au + (edge || 0) * 0.30 + (extra || 0) + 0.04 * Math.sin(v * 23 + seed), 0, 1);
        c.lerp(pal.light, k2);
        return c;
      }
      function addGrid(cols, rows, fn, skip) {
        if (ctx.isCompact) {
          cols = Math.max(2, Math.ceil(cols * .56));
          rows = Math.max(3, Math.ceil(rows * .56));
        }
        const base = positions.length / 3;
        for (let r = 0; r <= rows; r++) {
          for (let c = 0; c <= cols; c++) {
            const p = fn(c / cols, r / rows);
            positions.push(p.x, p.y, p.z);
            colors.push(p.c.r, p.c.g, p.c.b);
          }
        }
        const stride = cols + 1;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (skip && skip((c + 0.5) / cols, (r + 0.5) / rows)) continue;
            const i0 = base + r * stride + c;
            const i1 = i0 + 1;
            const i2 = i0 + stride;
            const i3 = i2 + 1;
            indices.push(i0, i2, i1, i1, i2, i3);
          }
        }
      }
      function addRibbon(pts, widths, colorA, colorB) {
        // pts: [{x,y,z}] already including normal offset, widths per point
        const base = positions.length / 3;
        const n = pts.length;
        const cA = col(colorA), cB = col(colorB);
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          const prev = pts[Math.max(0, i - 1)];
          const next = pts[Math.min(n - 1, i + 1)];
          let tx = next.x - prev.x, tz = next.z - prev.z;
          const tl = Math.hypot(tx, tz);
          if (tl < 1e-6) { tx = 1; tz = 0; } else { tx /= tl; tz /= tl; }
          const sx = -tz, sz = tx;
          const w = widths[i];
          const c = cA.clone().lerp(cB, i / Math.max(1, n - 1));
          positions.push(p.x + sx * w, p.y, p.z + sz * w);
          colors.push(c.r, c.g, c.b);
          positions.push(p.x - sx * w, p.y, p.z - sz * w);
          colors.push(c.r, c.g, c.b);
        }
        for (let i = 0; i < n - 1; i++) {
          const a = base + i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, c, b, b, c, d);
        }
      }

      // continuous midrib core
      addGrid(2, 28, (a, b) => {
        const s = a * 2 - 1;
        const v = 0.006 + b * 0.936;
        const u = s * 0.135;
        const c = baseColor(v, u, 0, 0);
        return { x: u * env(v), y: surfY(v, u) + 0.0011, z: v * L, c };
      });

      if (split) {
        const centers = [0.15, 0.31, 0.47, 0.63, 0.79];
        const uStart = 0.105;
        const delta = 0.082;
        for (let side = -1; side <= 1; side += 2) {
          for (let k = 0; k < centers.length; k++) {
            const vc = centers[k];
            let hole = null;
            if (cfg.holes !== false && k >= 1 && k <= 3) {
              hole = {
                tC: 0.50 + 0.055 * (((k * 5 + seed) % 3) - 1),
                dt: 0.115,
                sH: 0.31 + 0.03 * (k % 2),
              };
            }
            addGrid(16, 10, (a, b) => {
              const s = b * 2 - 1;
              const u = uStart + a * (1 - uStart);
              const t = (u - uStart) / (1 - uStart);
              const vRaw = vc + (.035+.026*Math.sin(seed+k))*t + s * delta * (1 - .75 * Math.pow(t,4));
              const v = clamp(vRaw, 0.02, 0.986);
              const su = side * u;
              const edge = Math.pow(Math.abs(s), 5);
              const c = baseColor(v, su, edge, u > 0.94 ? 0.16 : 0);
              return { x: side * u * env(v), y: surfY(v, su), z: v * L, c };
            }, (ac, bc) => {
              if (!hole) return false;
              const s = bc * 2 - 1;
              const d = (ac - hole.tC) / hole.dt;
              const e = s / hole.sH;
              return d * d + e * e < 1;
            });
          }
        }
        // solid pointed tip cap above the top split
        addGrid(12, 8, (a, b) => {
          const u = a * 2 - 1;
          const v = 0.856 + b * (1 - 0.856);
          const c = baseColor(v, u, 0.28 * Math.pow(Math.abs(u), 4), 0);
          if (v > 0.94) c.lerp(pal.light, 0.15);
          if (v > 0.985) c.lerp(pal.light, 0.18);
          return { x: u * env(v), y: surfY(v, u) + 0.0004, z: v * L, c };
        });
        // lateral veins through each lobe + cap
        for (let side = -1; side <= 1; side += 2) {
          for (let k = 0; k < centers.length; k++) {
            const vc = centers[k];
            const pts = [], ws = [];
            const N = 10;
            for (let i = 0; i < N; i++) {
              const a = i / (N - 1);
              const u = 0.015 + a * 0.90;
              const v = vc + 0.003 + 0.007 * a + 0.010 * Math.sin(Math.PI * a);
              pts.push({ x: side * u * env(v), y: surfY(v, side * u) + 0.0028, z: v * L });
              ws.push(L * (0.0033 * (1 - 0.78 * a) + 0.0005));
            }
            addRibbon(pts, ws, pal.vein, pal.veinSoft || pal.vein);
          }
          for (let j = 0; j < 2; j++) {
            const pts = [], ws = [];
            const N = 7;
            const uEnd = j === 0 ? 0.44 : 0.72;
            for (let i = 0; i < N; i++) {
              const a = i / (N - 1);
              const u = 0.015 + a * uEnd;
              const v = 0.862 + 0.106 * a + (j === 0 ? -0.012 : 0.008) * a + 0.012 * Math.sin(Math.PI * a);
              pts.push({ x: side * u * env(v), y: surfY(v, side * u) + 0.0026, z: v * L });
              ws.push(L * (0.0026 * (1 - 0.72 * a) + 0.0004));
            }
            addRibbon(pts, ws, pal.vein, pal.veinSoft || pal.vein);
          }
        }
      } else {
        // whole, un-split small leaf (pothos / philodendron)
        addGrid(8, 10, (a, b) => {
          const u = a * 2 - 1;
          const v = 0.005 + b * 0.985;
          const c = baseColor(v, u, 0.35 * Math.pow(Math.abs(u), 4), 0);
          if (v > 0.9) c.lerp(pal.light, 0.15);
          return { x: u * env(v), y: surfY(v, u), z: v * L, c };
        });
        for (let side = -1; side <= 1; side += 2) {
          const starts = [0.16, 0.34, 0.52, 0.69];
          for (let k = 0; k < starts.length; k++) {
            const pts = [], ws = [];
            const N = 7;
            for (let i = 0; i < N; i++) {
              const a = i / (N - 1);
              const u = 0.015 + a * 0.88;
              const v = starts[k] + 0.075 * a + 0.035 * Math.sin(Math.PI * a);
              pts.push({ x: side * u * env(v), y: surfY(v, side * u) + 0.0022, z: v * L });
              ws.push(L * (0.0046 * (1 - 0.8 * a) + 0.0005));
            }
            addRibbon(pts, ws, pal.vein, pal.veinSoft || pal.vein);
          }
        }
      }

      // midrib ribbon, two layered strips for a raised ridge
      {
        const pts = [], ws = [];
        const N = 26;
        for (let i = 0; i < N; i++) {
          const v = 0.012 + (i / (N - 1)) * 0.966;
          pts.push({ x: 0, y: surfY(v, 0) + 0.0030, z: v * L });
          ws.push(L * (0.0115 * (1 - 0.9 * v) + 0.0014));
        }
        addRibbon(pts, ws, pal.vein, pal.rib);
        const pts2 = [], ws2 = [];
        for (let i = 0; i < N; i++) {
          const v = 0.016 + (i / (N - 1)) * 0.955;
          pts2.push({ x: 0, y: surfY(v, 0) + 0.0042, z: v * L });
          ws2.push(L * (0.0050 * (1 - 0.9 * v) + 0.0006));
        }
        addRibbon(pts2, ws2, pal.rib, pal.rib);
      }

      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function makePalette(dark, mid, light, vein, rib, veinSoft) {
      return {
        dark: new T.Color(dark), mid: new T.Color(mid), light: new T.Color(light),
        vein: new T.Color(vein), rib: new T.Color(rib), veinSoft: new T.Color(veinSoft || vein),
      };
    }
    const PAL_MATURE_A = makePalette(0x0f4024, 0x1f6337, 0x4c8a49, 0x8bb06a, 0xb3c987, 0x769e5c);
    const PAL_MATURE_B = makePalette(0x0d3b25, 0x1c5d3a, 0x458044, 0x86aa66, 0xadc383, 0x739858);
    const PAL_YOUNG = makePalette(0x1f5c2d, 0x47873f, 0x8eb55e, 0xb0c780, 0xc9d696, 0x9fbb71);
    const PAL_VINE_A = makePalette(0x174d2d, 0x2f7a40, 0x6ea754, 0x9ebf77, 0xbfd192, 0x8caf6b);
    const PAL_VINE_B = makePalette(0x1e502f, 0x387c4a, 0x74a55c, 0xa1c47e, 0xc2d495, 0x8fb071);
    const PAL_VINE_GOLD = makePalette(0x3e6029, 0x789642, 0xc6c982, 0xd7d596, 0xe4dfab, 0xc9c88b);

    function leafMatrix(px, py, pz, yaw, tilt, roll) {
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      const cr = Math.cos(roll || 0), sr = Math.sin(roll || 0);
      // roll around forward (local Z), tilt around local X, then yaw around world Y
      const r2 = [cr, ct * sr, st * sr];
      const u2 = [-sr, ct * cr, st * cr];
      const f1 = [0, -st, ct];
      function yawV(v) { return [v[0] * cy + v[2] * sy, v[1], -v[0] * sy + v[2] * cy]; }
      const r3 = yawV(r2), u3 = yawV(u2), f3 = yawV(f1);
      const m = new T.Matrix4().makeBasis(
        new T.Vector3(r3[0], r3[1], r3[2]),
        new T.Vector3(u3[0], u3[1], u3[2]),
        new T.Vector3(f3[0], f3[1], f3[2])
      );
      m.setPosition(px, py, pz);
      return m;
    }
    function lookLeafMatrix(px, py, pz, forward, normal) {
      const f = forward.clone().normalize();
      const n = normal.clone().addScaledVector(f, -normal.dot(f)).normalize();
      const r = new T.Vector3().crossVectors(n, f).normalize();
      const m = new T.Matrix4().makeBasis(r, n, f);
      m.setPosition(px, py, pz);
      return m;
    }

    // ══════════════════════════════════════════════════════════════════════
    // 1. MONSTERA DELICIOSA IN STRIPED BEIGE STONEWARE POT
    //    world anchor (1.84, 0, -1.73), finished height 1.55, canopy Ø 0.73
    // ══════════════════════════════════════════════════════════════════════
    const PLANT_X = 1.31, PLANT_Z = -1.73;

    // saucer
    addLathe(potBucket, [
      [0.001, 0.0], [0.170, 0.0], [0.192, 0.008], [0.205, 0.030], [0.205, 0.038],
      [0.196, 0.039], [0.186, 0.028], [0.174, 0.014], [0.001, 0.012],
    ], 46, transM(PLANT_X, 0, PLANT_Z), null);

    // throw-lined planter wall, rolled lip and inner wall
    addLathe(potBucket, [
      [0.001, 0.040], [0.118, 0.040], [0.132, 0.052], [0.146, 0.165], [0.158, 0.262],
      [0.176, 0.286], [0.181, 0.306], [0.174, 0.326], [0.160, 0.330], [0.151, 0.314],
      [0.146, 0.288], [0.138, 0.282],
    ], 46, transM(PLANT_X, 0, PLANT_Z), null);

    // soil mound inside pot (matte)
    {
      const soilGeo = new T.SphereGeometry(1, 22, 10, 0, TAU, 0, Math.PI * 0.5);
      const soilM = composeM(PLANT_X, 0.292, PLANT_Z, 0, 0, 0, 0.141, 0.030, 0.141);
      matteBucket.append(soilGeo, soilM, 0x1a130e);
      soilGeo.dispose();
      const r = makeRand(0x5011);
      // bark chips & pebbles on soil surface
      for (let i = 0; i < 16; i++) {
        const a = r() * TAU, rad = Math.sqrt(r()) * 0.118;
        box(matteBucket, 0.012 + r() * 0.014, 0.005 + r() * 0.004, 0.009 + r() * 0.012,
          PLANT_X + Math.cos(a) * rad, 0.317 + r() * 0.004, PLANT_Z + Math.sin(a) * rad,
          r() > 0.5 ? 0x4a3524 : 0x2a1c12, null, r() * 0.6, r() * 3, r() * 0.5);
      }
    }

    // plant foliage is built around local origin then normalized to H = 1.55, radius = 0.365
    const leafLocal = new Bucket('tmp-leaf', { uv: false, color: true });
    const stemLocal = new Bucket('tmp-stem', { uv: false, color: true });
    const LEAF_BASE_Y = 0.30;

    const MONSTERA = [
      // ax, ay, az, yaw(deg), tilt, roll, length, palette, splits, lobes
      { ax: 0.070, ay: 1.55, az: -0.050, yaw: -26, tilt: 0.160, roll: 0.05, L: 0.420, pal: PAL_MATURE_A, split: true },
      { ax: 0.100, ay: 1.42, az: 0.020, yaw: 43, tilt: -0.100, roll: -0.04, L: 0.400, pal: PAL_MATURE_B, split: true },
      { ax: -0.100, ay: 1.31, az: 0.030, yaw: -66, tilt: -0.040, roll: 0.03, L: 0.410, pal: PAL_MATURE_A, split: true },
      { ax: -0.030, ay: 1.170, az: 0.040, yaw: 88, tilt: 0.270, roll: -0.05, L: 0.420, pal: PAL_MATURE_B, split: true },
      { ax: -0.070, ay: 1.090, az: -0.040, yaw: 22, tilt: 0.360, roll: 0.04, L: 0.360, pal: PAL_MATURE_A, split: true },
      { ax: 0.060, ay: 1.060, az: -0.080, yaw: -18, tilt: 0.400, roll: -0.03, L: 0.390, pal: PAL_MATURE_B, split: true },
      { ax: 0.130, ay: 0.980, az: -0.020, yaw: -72, tilt: 0.340, roll: 0.06, L: 0.380, pal: PAL_MATURE_A, split: true },
      { ax: 0.100, ay: 0.900, az: 0.020, yaw: -90, tilt: 0.340, roll: -0.04, L: 0.505, pal: PAL_MATURE_B, split: true },
      { ax: -0.080, ay: 0.840, az: -0.030, yaw: 58, tilt: 0.540, roll: 0.05, L: 0.340, pal: PAL_MATURE_A, split: true },
      { ax: -0.060, ay: 0.740, az: 0.080, yaw: 132, tilt: 0.440, roll: -0.03, L: 0.350, pal: PAL_MATURE_B, split: true },
      { ax: 0.030, ay: 0.700, az: -0.090, yaw: -42, tilt: 0.720, roll: 0.04, L: 0.310, pal: PAL_MATURE_A, split: true },
      { ax: -0.020, ay: 1.240, az: -0.020, yaw: 42, tilt: 0.200, roll: 0.02, L: 0.270, pal: PAL_YOUNG, split: false },
    ];

    for (let i = 0; i < MONSTERA.length; i++) {
      const sp = MONSTERA[i];
      const ang = i * 2.38 + 0.45;
      const bx = Math.cos(ang) * 0.050, bz = Math.sin(ang) * 0.050;
      const yawR = sp.yaw * Math.PI / 180;
      const fx = Math.sin(yawR), fz = Math.cos(yawR);
      const px = -fz, pz = fx; // perpendicular in XZ
      const bow = (i % 2 === 0 ? 1 : -1) * (0.030 + 0.012 * Math.sin(i * 1.7));
      const p0 = new T.Vector3(bx, LEAF_BASE_Y - 0.006, bz);
      const p1 = new T.Vector3(bx + fx * 0.050 + px * bow * 0.4, 0.50 + 0.02 * (i % 3), bz + fz * 0.050 + pz * bow * 0.4);
      const p2 = new T.Vector3(
        bx + (sp.ax - bx) * 0.48 + px * bow,
        LEAF_BASE_Y + (sp.ay - LEAF_BASE_Y) * 0.56,
        bz + (sp.az - bz) * 0.48 + pz * bow
      );
      const p3 = new T.Vector3(sp.ax - fx * 0.012, sp.ay - 0.016, sp.az - fz * 0.012);
      const stemColorA = (i % 3 === 0) ? 0x355c2d : 0x2a4c27;
      addTaperedTube(stemLocal, [p0, p1, p2, p3], 0.0115, 0.0052, 6, 18, stemColorA, 0x5a7d3d, null);

      // small sheath at the leaf joint
      const nodeM = leafMatrix(p3.x, p3.y, p3.z, yawR, 0, 0);
      const nodeGeo = new T.SphereGeometry(1, 8, 6);
      leafLocal.append(nodeGeo, composeM(0, 0, 0.010, 0, 0, 0, 0.011, 0.009, 0.024), 0x4c6d35, { base: nodeM });
      nodeGeo.dispose();

      const geo = makeLeafGeometry({
        length: sp.L,
        width: sp.L * (sp.split ? 0.56 : 0.46),
        palette: sp.pal,
        split: sp.split,
        seed: 11 + i * 7,
        cup: sp.split ? 0.145 : 0.10,
        ruffle: sp.split ? 0.012 : 0.008,
      });
      const tilt = [.91,.66,.85,1.19,.96,.56,1.07,.84,.65,.94,.81,.65,1.05];
      const lm = leafMatrix(sp.ax, sp.ay, sp.az, yawR, tilt[i%tilt.length], sp.roll + Math.sin(i*3.9)*.36);
      leafLocal.append(geo, lm, null, { useVertexColors: true });
      geo.dispose();
    }

    // normalize foliage: finished top 1.55, canopy radius 0.365 (Ø 0.73)
    {
      let maxY = 0.34, maxR = 0.02;
      for (let i = 0; i < leafLocal.pos.length; i += 3) {
        const x = leafLocal.pos[i], y = leafLocal.pos[i + 1], z = leafLocal.pos[i + 2];
        if (y > maxY) maxY = y;
        const r = Math.sqrt(x * x + z * z);
        if (r > maxR) maxR = r;
      }
      for (let i = 0; i < stemLocal.pos.length; i += 3) {
        const x = stemLocal.pos[i], y = stemLocal.pos[i + 1], z = stemLocal.pos[i + 2];
        if (y > maxY) maxY = y;
        const r = Math.sqrt(x * x + z * z);
        if (r > maxR) maxR = r;
      }
      const sy = (1.48 - LEAF_BASE_Y) / Math.max(0.1, maxY - LEAF_BASE_Y);
      const sxz = 0.354 / Math.max(0.05, maxR);
      const plantM = new T.Matrix4().makeTranslation(PLANT_X, LEAF_BASE_Y, PLANT_Z)
        .multiply(new T.Matrix4().makeScale(sxz, sy, sxz))
        .multiply(new T.Matrix4().makeTranslation(0, -LEAF_BASE_Y, 0));
      transferBucket(leafBucket, leafLocal, plantM);
      transferBucket(matteBucket, stemLocal, plantM);
      leafLocal.pos.length = leafLocal.norm.length = leafLocal.col.length = 0;
      stemLocal.pos.length = stemLocal.norm.length = stemLocal.col.length = 0;
    }

    // ══════════════════════════════════════════════════════════════════════
    // 2. WALNUT WALL SHELF  (x -2.27 .. -2.03, y 1.85 .. 2.90, z -1.40 .. 1.00)
    // ══════════════════════════════════════════════════════════════════════
    const X_WALL = -2.27, X_FRONT = -2.03, X_BACK_FACE = -2.256;
    const Z_C = -0.20, Z0 = -1.40, Z1 = 1.00;
    const Y_BOT = 1.85, Y_TOP = 2.90;
    const Y_R1 = 1.886, Y_R2 = 2.185, Y_R3 = 2.519;
    const Y_S1_BOT = 2.159, Y_S1_TOP = 2.185, Y_S2_BOT = 2.493, Y_S2_TOP = 2.519;
    const X_BOOK_PX = -2.222;
    const UV_S = 0.78;
    let woodUVOff = 0.13;

    // walnut textured board with grain following the requested local axis
    function addWoodBox(w, h, d, cx, cy, cz, grainAxis) {
      const geo = new T.BoxGeometry(w, h, d);
      const pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv;
      const off = woodUVOff;
      woodUVOff += 0.173;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
        const nx = Math.abs(na.getX(i)), ny = Math.abs(na.getY(i));
        let u = 0, v = 0;
        if (grainAxis === 'z') {
          if (nx > 0.5) { u = z * UV_S; v = y * UV_S; }
          else if (ny > 0.5) { u = z * UV_S; v = x * UV_S; }
          else { u = y * UV_S; v = x * UV_S; }
        } else if (grainAxis === 'y') {
          if (Math.abs(na.getZ(i)) > 0.5) { u = y * UV_S; v = x * UV_S; }
          else if (nx > 0.5) { u = y * UV_S; v = z * UV_S; }
          else { u = z * UV_S; v = x * UV_S; }
        } else { // 'x'
          if (Math.abs(na.getZ(i)) > 0.5) { u = x * UV_S; v = y * UV_S; }
          else if (ny > 0.5) { u = x * UV_S; v = z * UV_S; }
          else { u = z * UV_S; v = y * UV_S; }
        }
        ua.setXY(i, u + off, v + off * 0.37);
      }
      const m = transM(cx, cy, cz);
      woodBucket.append(geo, m, null);
      geo.dispose();
    }

    // carcass
    addWoodBox(0.014, Y_TOP - Y_BOT, Z1 - Z0, (X_WALL + X_BACK_FACE) * 0.5, (Y_TOP + Y_BOT) * 0.5, Z_C, 'z'); // back panel
    addWoodBox(0.24, 1.05, 0.028, -2.15, 2.375, -1.386, 'y');   // left side (near window)
    addWoodBox(0.24, 1.05, 0.028, -2.15, 2.375, 0.986, 'y');    // right side
    addWoodBox(0.24, 0.045, 2.40, -2.15, 2.8775, Z_C, 'z');     // top board (2.855..2.900)
    addWoodBox(0.234, 0.036, 2.36, -2.153, 1.868, Z_C, 'z');    // bottom board (1.850..1.886)
    addWoodBox(0.220, 0.026, 2.336, -2.146, 2.172, Z_C, 'z');   // lower shelf (2.159..2.185)
    addWoodBox(0.220, 0.026, 2.336, -2.146, 2.506, Z_C, 'z');   // upper shelf (2.493..2.519)
    addWoodBox(0.218, 0.969, 0.026, -2.147, 2.3705, -0.540, 'y'); // divider A
    addWoodBox(0.218, 0.969, 0.026, -2.147, 2.3705, 0.400, 'y');  // divider B

    // slim dark reveal under the top slab front edge (joinery shadow line)
    box(matteBucket, 0.006, 0.007, 2.30, -2.033, 2.852, Z_C, 0x1a110b);

    // ── warm orange LED bars + recessed channels + glow wash ────────────────
    function addLedStrip(boardBottomY) {
      const chY = boardBottomY - 0.006;
      const ledY = boardBottomY - 0.012 - 0.0035;
      box(metalBucket, 0.022, 0.012, 2.28, -2.052, chY, Z_C, 0x17191c);
      box(ledBucket, 0.010, 0.007, 2.26, -2.052, ledY, Z_C, null);
      // warm additive glow wash on the walnut back panel
      const gh = 0.275;
      const plane = new T.PlaneGeometry(2.22, gh);
      const gm = composeM(X_BACK_FACE + 0.0018, ledY - 0.004 - gh * 0.5, Z_C, 0, Math.PI * 0.5, 0, 1, 1, 1);
      glowBucket.append(plane, gm, null);
      plane.dispose();
    }
    addLedStrip(2.855); // under top board
    addLedStrip(Y_S1_BOT); // under middle shelf
    addLedStrip(Y_S2_BOT); // under upper shelf

    // ── BOOKS (merged: covers in satin / page blocks & labels in matte / foil bands in metal) ──
    const GOLD = 0xbe9a58;
    function addUprightBook(px, baseY, pz, spec) {
      const d = spec.d || 0.152;
      const t = spec.t, h = spec.h;
      const cover = spec.c;
      const label = spec.l == null ? 0xd8c7a5 : spec.l;
      const paper = spec.p == null ? 0xcfc2aa : spec.p;
      const lean = spec.lean || 0;
      const base = transM(px, baseY, pz).multiply(rotXM(lean));
      // page block
      box(matteBucket, d - 0.010, h - 0.012, t - 0.006, d / 2, h / 2, 0, paper, base);
      // covers (front & back boards)
      box(satinBucket, d + 0.003, h, 0.0034, d / 2, h / 2, -(t / 2 - 0.0017), cover, base);
      box(satinBucket, d + 0.003, h, 0.0034, d / 2, h / 2, (t / 2 - 0.0017), cover, base);
      // spine
      box(satinBucket, 0.004, h, t, d + 0.0015, h / 2, 0, cover, base);
      // title label & foil bands
      box(matteBucket, 0.0012, h * 0.23, t * 0.58, d + 0.0038, h * 0.62, 0, label, base);
      if (spec.b !== false) {
        box(metalBucket, 0.0013, 0.0042, t * 0.86, d + 0.0038, h * 0.20, 0, GOLD, base);
        box(metalBucket, 0.0013, 0.0042, t * 0.86, d + 0.0038, h * 0.84, 0, GOLD, base);
      }
    }
    function addFlatBook(px, baseY, pz, spec) {
      const d = spec.d, w = spec.w, t = spec.t;
      const cover = spec.c;
      const label = spec.l == null ? 0xd8c7a5 : spec.l;
      const paper = spec.p == null ? 0xcfc2aa : spec.p;
      const base = transM(px, baseY, pz).multiply(rotYM(spec.yaw || 0));
      // page block
      box(matteBucket, d - 0.010, t - 0.006, w - 0.012, d / 2, t / 2, 0, paper, base);
      // cover boards
      box(satinBucket, d, 0.0032, w, d / 2, 0.0016, 0, cover, base);
      box(satinBucket, d, 0.0032, w, d / 2, t - 0.0016, 0, cover, base);
      // spine at the room-facing (+X) edge
      box(satinBucket, 0.004, t, w, d - 0.002, t / 2, 0, cover, base);
      // label
      box(matteBucket, 0.0012, t * 0.50, w * 0.36, d + 0.0007, t / 2, 0, label, base);
      if (spec.b !== false) {
        box(metalBucket, 0.0013, t * 0.82, 0.0040, d + 0.0007, t / 2, -w * 0.31, GOLD, base);
        box(metalBucket, 0.0013, t * 0.82, 0.0040, d + 0.0007, t / 2, w * 0.31, GOLD, base);
      }
    }
    function placeRow(px, baseY, zStart, specs) {
      let cursor = zStart;
      for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        const gap = s.gap == null ? 0.004 : s.gap;
        const zc = cursor + s.t / 2 + (s.dz || 0);
        addUprightBook(px + (s.dx || 0), baseY, zc, s);
        cursor += s.t + gap;
      }
    }
    function placeStack(px, baseY, zc, specs) {
      let y = baseY;
      for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        addFlatBook(px + (s.dx || 0), y, zc + (s.dz || 0), s);
        y += s.t;
      }
      return y;
    }

    // ROW 1 — bay A: upright group + leaning book + flat stack
    placeRow(X_BOOK_PX, Y_R1, -1.345, [
      { t: 0.036, h: 0.252, d: 0.158, c: 0x1c2f45, l: 0xd9c8a3 },
      { t: 0.027, h: 0.237, d: 0.150, c: 0x6e2a24, l: 0xe7d9bc },
      { t: 0.044, h: 0.262, d: 0.164, c: 0x2f3d2b, l: 0xc9a25c },
      { t: 0.031, h: 0.245, d: 0.155, c: 0x191d24, l: 0xd9c8a3 },
      { t: 0.029, h: 0.226, d: 0.148, c: 0xb07a2e, l: 0x2a221a },
      { t: 0.032, h: 0.238, d: 0.155, c: 0x223b3a, l: 0xe7d9bc, lean: -0.24, gap: 0.012, dz: 0.052 },
    ]);
    placeStack(-2.224, Y_R1, -0.780, [
      { w: 0.205, d: 0.156, t: 0.038, c: 0x8a4b24, l: 0xe9dcc0, yaw: 0.03 },
      { w: 0.185, d: 0.148, t: 0.029, c: 0x133c3a, l: 0xd9c8a3, yaw: -0.05, dx: 0.006 },
      { w: 0.160, d: 0.140, t: 0.025, c: 0xd8c9a8, l: 0x4a3424, yaw: 0.07, dx: 0.013 },
    ]);

    // ROW 1 — bay B: long upright row + leaner + flat stack (with small ceramic bowl)
    placeRow(X_BOOK_PX, Y_R1, -0.505, [
      { t: 0.034, h: 0.238, c: 0x3c4d57, l: 0xe7d9bc },
      { t: 0.026, h: 0.264, c: 0x7a2f22, l: 0xe7d9bc },
      { t: 0.042, h: 0.224, c: 0x2f3d2b, l: 0xd9c8a3 },
      { t: 0.030, h: 0.252, c: 0xd8c9a8, l: 0x35261c },
      { t: 0.028, h: 0.232, c: 0x1c2f45, l: 0xd9c8a3 },
      { t: 0.037, h: 0.270, c: 0x9b6a36, l: 0x2a221a },
      { t: 0.027, h: 0.246, c: 0x191d24, l: 0xe1cf9e },
      { t: 0.033, h: 0.230, c: 0x223b3a, l: 0xe7d9bc },
      { t: 0.032, h: 0.242, c: 0x6e2a24, l: 0xe7d9bc, lean: -0.20, gap: 0.014, dz: 0.048 },
    ]);
    const topBowlStack = placeStack(-2.220, Y_R1, 0.255, [
      { w: 0.205, d: 0.155, t: 0.034, c: 0x1c2f45, l: 0xd9c8a3, yaw: -0.035 },
      { w: 0.180, d: 0.145, t: 0.028, c: 0x6e2a24, l: 0xe7d9bc, yaw: 0.055 },
    ]);
    addLathe(satinBucket, [
      [0.001, 0.0], [0.020, 0.0], [0.040, 0.010], [0.050, 0.030], [0.049, 0.050],
      [0.045, 0.052], [0.042, 0.031], [0.024, 0.022], [0.001, 0.021],
    ], 28, transM(-2.137, topBowlStack, 0.255), 0xd7c8ae);

    // ROW 1 — bay C: large flat art-book stack + two upright volumes
    placeStack(-2.225, Y_R1, 0.640, [
      { w: 0.232, d: 0.162, t: 0.042, c: 0x9b6a36, l: 0x2a221a, yaw: 0.02 },
      { w: 0.212, d: 0.154, t: 0.032, c: 0x133c3a, l: 0xe1cf9e, yaw: -0.04, dx: 0.004 },
      { w: 0.185, d: 0.146, t: 0.027, c: 0xb07a2e, l: 0x2a221a, yaw: 0.05, dx: 0.008 },
    ]);
    placeRow(X_BOOK_PX, Y_R1, 0.790, [
      { t: 0.036, h: 0.214, c: 0x3c4d57, l: 0xe7d9bc },
      { t: 0.030, h: 0.232, c: 0x7a2f22, l: 0xe7d9bc },
      { t: 0.028, h: 0.206, c: 0xd8c9a8, l: 0x35261c },
    ]);

    // ROW 2 — bay A: flat stack + celadon bud vase with dry twigs + uprights + leaner
    const topVaseStack = placeStack(-2.222, Y_R2, -1.095, [
      { w: 0.255, d: 0.165, t: 0.038, c: 0x1c2f45, l: 0xd9c8a3, yaw: 0.02 },
      { w: 0.235, d: 0.156, t: 0.030, c: 0x6e2a24, l: 0xe7d9bc, yaw: -0.04 },
    ]);
    const VASE_X = -2.137, VASE_Z = -1.090;
    addLathe(satinBucket, [
      [0.001, 0.0], [0.030, 0.0], [0.039, 0.006], [0.049, 0.032], [0.048, 0.056],
      [0.034, 0.078], [0.023, 0.090], [0.025, 0.100], [0.029, 0.104], [0.024, 0.105],
      [0.020, 0.096], [0.019, 0.086], [0.030, 0.060], [0.030, 0.034], [0.001, 0.016],
    ], 30, transM(VASE_X, topVaseStack, VASE_Z), 0x5f8174);
    // dried twigs & seed heads
    {
      const twigs = [
        [[VASE_X - 0.004, topVaseStack + 0.094, VASE_Z], [VASE_X - 0.020, topVaseStack + 0.132, VASE_Z + 0.010], [VASE_X - 0.046, topVaseStack + 0.188, VASE_Z + 0.032]],
        [[VASE_X + 0.004, topVaseStack + 0.096, VASE_Z], [VASE_X + 0.020, topVaseStack + 0.136, VASE_Z - 0.012], [VASE_X + 0.028, topVaseStack + 0.208, VASE_Z - 0.034]],
        [[VASE_X + 0.002, topVaseStack + 0.096, VASE_Z], [VASE_X + 0.010, topVaseStack + 0.132, VASE_Z + 0.022], [VASE_X + 0.004, topVaseStack + 0.181, VASE_Z + 0.056]],
      ];
      for (let i = 0; i < twigs.length; i++) {
        const pts = twigs[i].map((p) => new T.Vector3(p[0], p[1], p[2]));
        addTaperedTube(matteBucket, pts, 0.0026, 0.0010, 5, 10, 0x4a3525, 0x6b5138, null);
        const tip = pts[2];
        addSphere(satinBucket, 0.0075 + i * 0.001, tip.x, tip.y + 0.004, tip.z, 0xc4a36d, null, 1.25);
      }
    }
    placeRow(X_BOOK_PX, Y_R2, -0.805, [
      { t: 0.038, h: 0.246, c: 0x2f3d2b, l: 0xd9c8a3 },
      { t: 0.028, h: 0.268, c: 0x191d24, l: 0xe1cf9e },
      { t: 0.035, h: 0.232, c: 0xb07a2e, l: 0x2a221a },
      { t: 0.031, h: 0.240, c: 0x6e2a24, l: 0xe7d9bc, lean: 0.18, gap: 0.012, dz: -0.043 },
    ]);

    // ROW 2 — bay B: uprights + leaner + flat stack with brass paperweight
    placeRow(X_BOOK_PX, Y_R2, -0.505, [
      { t: 0.036, h: 0.242, c: 0x3c4d57, l: 0xe7d9bc },
      { t: 0.030, h: 0.268, c: 0x7a2f22, l: 0xe7d9bc },
      { t: 0.044, h: 0.228, c: 0xd8c9a8, l: 0x35261c },
      { t: 0.028, h: 0.252, c: 0x1c2f45, l: 0xd9c8a3 },
      { t: 0.038, h: 0.236, c: 0x223b3a, l: 0xe7d9bc },
      { t: 0.032, h: 0.262, c: 0x9b6a36, l: 0x2a221a },
      { t: 0.034, h: 0.238, c: 0x133c3a, l: 0xe1cf9e, lean: -0.22, gap: 0.014, dz: 0.018 },
    ]);
    const topWeightStack = placeStack(-2.218, Y_R2, 0.170, [
      { w: 0.225, d: 0.158, t: 0.034, c: 0x6e2a24, l: 0xe7d9bc, yaw: 0.04 },
      { w: 0.195, d: 0.150, t: 0.028, c: 0x2f3d2b, l: 0xd9c8a3, yaw: -0.06, dx: 0.006 },
    ]);
    addSphere(metalBucket, 0.027, -2.134, topWeightStack + 0.027, 0.166, 0xb88f4d, null, 0.92);

    // ROW 2 — bay C: vintage rangefinder camera displayed on a flat art book + 3 upright volumes
    const topCamBook = placeStack(-2.226, Y_R2, 0.625, [
      { w: 0.235, d: 0.160, t: 0.024, c: 0x133c3a, l: 0xe1cf9e, yaw: 0.02 },
    ]);
    {
      const camBase = transM(-2.202, topCamBook, 0.635).multiply(rotYM(-0.28));
      // leather body & metal top/bottom plates
      box(satinBucket, 0.062, 0.074, 0.136, 0.036, 0.044, 0, 0x2e211b, camBase);
      box(metalBucket, 0.068, 0.007, 0.140, 0.036, 0.0065, 0, 0xb7b0a1, camBase);
      box(metalBucket, 0.068, 0.010, 0.140, 0.036, 0.085, 0, 0xc3bcac, camBase);
      box(metalBucket, 0.003, 0.012, 0.136, 0.066, 0.022, 0, 0xa9a294, camBase);
      // lens stack
      addCylinderX(metalBucket, 0.070, 0.047, 0, 0.033, 0.012, 0x3a3d41, 24, camBase);
      addCylinderX(metalBucket, 0.090, 0.047, 0, 0.0280, 0.028, 0x202327, 24, camBase);
      addCylinderX(metalBucket, 0.092, 0.047, 0, 0.0295, 0.010, 0xb7a47d, 24, camBase);
      addCylinderX(metalBucket, 0.107, 0.047, 0, 0.0255, 0.008, 0xd2cabb, 24, camBase);
      addCylinderX(metalBucket, 0.1115, 0.047, 0, 0.0225, 0.005, 0x1a1d20, 24, camBase);
      addCylinderX(satinBucket, 0.1140, 0.047, 0, 0.0198, 0.002, 0x16424a, 24, camBase);
      box(satinBucket, 0.0009, 0.006, 0.009, 0.1154, 0.053, -0.006, 0x8fd0d4, camBase);
      // rangefinder windows, badge
      box(satinBucket, 0.004, 0.013, 0.022, 0.0675, 0.068, -0.036, 0x0b1820, camBase);
      box(satinBucket, 0.003, 0.010, 0.010, 0.0685, 0.069, 0.004, 0x0b1820, camBase);
      box(satinBucket, 0.002, 0.005, 0.006, 0.068, 0.046, -0.052, 0xb22920, camBase);
      // top controls: shutter, rewind, advance lever, lugs
      addCylinderY(metalBucket, 0.040, 0.092, -0.042, 0.008, 0.008, 0.010, 0xbfb8aa, 14, camBase);
      addCylinderY(metalBucket, 0.040, 0.088, -0.042, 0.011, 0.011, 0.005, 0x5a5a58, 16, camBase);
      addCylinderY(metalBucket, 0.018, 0.094, 0.048, 0.011, 0.011, 0.014, 0xb9b2a4, 16, camBase);
      box(metalBucket, 0.032, 0.004, 0.006, 0.056, 0.094, 0.032, 0xb9b2a4, camBase, 0, 0.45, 0);
      addCylinderZ(metalBucket, 0.028, 0.078, -0.071, 0.0045, 0.010, 0xa9a294, 12, camBase);
      addCylinderZ(metalBucket, 0.028, 0.078, 0.071, 0.0045, 0.010, 0xa9a294, 12, camBase);
    }
    placeRow(X_BOOK_PX, Y_R2, 0.800, [
      { t: 0.036, h: 0.248, c: 0x7a2f22, l: 0xe7d9bc },
      { t: 0.030, h: 0.226, c: 0xd8c9a8, l: 0x35261c },
      { t: 0.038, h: 0.262, c: 0x1c2f45, l: 0xd9c8a3 },
    ]);

    // helper: small trailing pothos planter on the top shelf
    function addTrailingPot(px, baseY, pz, potBase, potRim, scale, vines) {
      // glazed planter body with two-tone lip
      const cBase = new T.Color(potBase), cRim = new T.Color(potRim);
      const colFn = function (lx, ly, lz) {
        const k = clamp((ly - 0.068) / 0.038, 0, 1);
        const c = cBase.clone();
        c.lerp(cRim, k * k * 0.72);
        return c;
      };
      addLathe(satinBucket, [
        [0.001, 0.0], [0.045, 0.0], [0.056, 0.009], [0.065, 0.034], [0.066, 0.064],
        [0.059, 0.086], [0.062, 0.096], [0.069, 0.101], [0.069, 0.108], [0.061, 0.108],
        [0.057, 0.098], [0.059, 0.082],
      ], 26, composeM(px, baseY, pz, 0, 0, 0, scale, scale, scale), colFn);
      // soil
      const soil = new T.CylinderGeometry(0.0565 * scale, 0.052 * scale, 0.011 * scale, 22);
      satinBucket.append(soil, transM(px, baseY + 0.090 * scale, pz), 0x22170f);
      soil.dispose();
      // vines & cascade leaves
      const potTopY = baseY + 0.108 * scale;
      for (let v = 0; v < vines.length; v++) {
        const vn = vines[v];
        const pts = vn.pts.map((p) => {
          const X = p[0], Y = p[1], Z = p[2];
          return new T.Vector3(
            X == null ? px : X,
            Y == null ? potTopY - 0.008 : Y,
            Z == null ? pz : Z
          );
        });
        addTaperedTube(matteBucket, pts, 0.0034, 0.0020, 5, 30, 0x3c5a2c, 0x4f7636, null);
        const curve = new T.CatmullRomCurve3(pts, false, 'centripetal');
        const nLeaves = vn.n || 9;
        const leafSeed = vn.seed || (v * 31 + 5);
        const lr = makeRand(leafSeed);
        for (let li = 0; li < nLeaves; li++) {
          const t = 0.16 + (li / (nLeaves - 1)) * 0.82 - 0.02 * lr();
          const p = curve.getPointAt(clamp(t, 0.02, 0.995));
          const tan = curve.getTangentAt(clamp(t, 0.02, 0.995));
          const side = (li % 2 === 0 ? 1 : -1) * (lr() > 0.15 ? 1 : -1);
          const fwd = new T.Vector3(
            0.0,
            -0.46 - 0.25 * lr() + tan.y * 0.28,
            side * (0.60 + 0.26 * lr()) + tan.z * 0.34
          ).normalize();
          const nrm = new T.Vector3(1, 0, 0);
          const L = (0.050 + lr() * 0.022) * (vn.scale || 1);
          const pal = vn.gold && (li % 4 === 2) ? PAL_VINE_GOLD : (li % 3 === 0 ? PAL_VINE_B : PAL_VINE_A);
          const geo = makeLeafGeometry({
            length: L, width: L * 0.47, palette: pal, split: false,
            seed: leafSeed * 3 + li, cup: 0.10, ruffle: 0.010,
          });
          const lm = lookLeafMatrix(p.x + 0.004, p.y, p.z, fwd, nrm);
          leafBucket.append(geo, lm, null, { useVertexColors: true });
          geo.dispose();
        }
      }
      // crown of upright leaves around the pot rim
      const crown = 7;
      const cr = makeRand((potBase * 13 + 7) >>> 0);
      for (let i = 0; i < crown; i++) {
        const a = (i / crown) * TAU + cr() * 0.5;
        const yaw = a;
        const tilt = 0.28 + cr() * 0.42;
        const L = (0.058 + cr() * 0.024) * scale;
        const ax = px + Math.cos(a) * 0.020 * scale;
        const az = pz + Math.sin(a) * 0.020 * scale;
        const geo = makeLeafGeometry({
          length: L, width: L * 0.50, palette: i % 5 === 2 ? PAL_VINE_B : (i === 4 ? PAL_VINE_GOLD : PAL_VINE_A),
          split: false, seed: 211 + i * 17 + vnSeed(pz), cup: 0.10, ruffle: 0.010,
        });
        const lm = leafMatrix(ax, potTopY - 0.010 * scale, az, yaw, tilt, (cr() - 0.5) * 0.5);
        leafBucket.append(geo, lm, null, { useVertexColors: true });
        geo.dispose();
      }
    }
    function vnSeed(z) { return Math.round((z + 5) * 100) % 997; }

    // ROW 3 — bay A: trailing pothos planter + upright volumes + leaner
    addTrailingPot(-2.150, Y_R3, -1.020, 0xd3c09c, 0xf0e2c2, 0.96, [
      {
        seed: 5, n: 11, scale: 1.0, gold: false,
        pts: [
          [-2.148, 2.612, -1.020], [-2.108, 2.662, -0.998], [-2.066, 2.636, -0.986],
          [-2.040, 2.566, -0.979], [-2.024, 2.470, -0.986], [-2.025, 2.340, -1.004],
          [-2.027, 2.210, -1.044], [-2.024, 2.095, -1.030], [-2.027, 2.020, -1.068],
        ],
      },
      {
        seed: 9, n: 9, scale: 0.95, gold: true,
        pts: [
          [-2.144, 2.610, -1.040], [-2.104, 2.654, -1.066], [-2.064, 2.628, -1.080],
          [-2.040, 2.560, -1.096], [-2.024, 2.455, -1.088], [-2.025, 2.345, -1.122],
          [-2.027, 2.248, -1.104], [-2.025, 2.170, -1.118],
        ],
      },
      {
        seed: 13, n: 7, scale: 0.9, gold: false,
        pts: [
          [-2.132, 2.610, -0.982], [-2.092, 2.648, -0.944], [-2.058, 2.612, -0.918],
          [-2.039, 2.556, -0.904], [-2.025, 2.470, -0.918], [-2.027, 2.385, -0.902],
        ],
      },
    ]);
    placeRow(X_BOOK_PX, Y_R3, -0.800, [
      { t: 0.040, h: 0.255, c: 0x1c2f45, l: 0xd9c8a3 },
      { t: 0.030, h: 0.282, c: 0xb07a2e, l: 0x2a221a },
      { t: 0.036, h: 0.264, c: 0x2f3d2b, l: 0xd9c8a3 },
      { t: 0.028, h: 0.235, c: 0x6e2a24, l: 0xe7d9bc },
      { t: 0.030, h: 0.242, c: 0x9b6a36, l: 0x2a221a, lean: 0.18, gap: 0.012, dz: -0.044 },
    ]);

    // ROW 3 — bay B: full run of books + leaner + flat stack with brass weight + 2 slim uprights
    placeRow(X_BOOK_PX, Y_R3, -0.505, [
      { t: 0.034, h: 0.250, c: 0x3c4d57, l: 0xe7d9bc },
      { t: 0.028, h: 0.278, c: 0x6e2a24, l: 0xe7d9bc },
      { t: 0.042, h: 0.236, c: 0xd8c9a8, l: 0x35261c },
      { t: 0.030, h: 0.262, c: 0x1c2f45, l: 0xd9c8a3 },
      { t: 0.036, h: 0.244, c: 0x133c3a, l: 0xe1cf9e },
      { t: 0.028, h: 0.286, c: 0x191d24, l: 0xe1cf9e },
      { t: 0.038, h: 0.256, c: 0x8a4b24, l: 0xe9dcc0 },
      { t: 0.034, h: 0.246, c: 0x2f3d2b, l: 0xd9c8a3, lean: -0.22, gap: 0.014, dz: 0.020 },
    ]);
    const topBrassStack = placeStack(-2.220, Y_R3, 0.118, [
      { w: 0.225, d: 0.158, t: 0.034, c: 0x9b6a36, l: 0x2a221a, yaw: -0.03 },
      { w: 0.195, d: 0.148, t: 0.028, c: 0x1c2f45, l: 0xd9c8a3, yaw: 0.05, dx: 0.005 },
    ]);
    addSphere(metalBucket, 0.025, -2.136, topBrassStack + 0.025, 0.116, 0xb88f4d, null, 0.9);
    placeRow(X_BOOK_PX, Y_R3, 0.288, [
      { t: 0.030, h: 0.230, c: 0x7a2f22, l: 0xe7d9bc },
      { t: 0.034, h: 0.214, c: 0x3c4d57, l: 0xe7d9bc },
    ]);

    // ROW 3 — bay C: upright trio + leaner + long cascading pothos to y≈1.76
    placeRow(X_BOOK_PX, Y_R3, 0.443, [
      { t: 0.038, h: 0.262, c: 0x1c2f45, l: 0xd9c8a3 },
      { t: 0.028, h: 0.238, c: 0xb07a2e, l: 0x2a221a },
      { t: 0.034, h: 0.270, c: 0x6e2a24, l: 0xe7d9bc },
      { t: 0.030, h: 0.230, c: 0x2f3d2b, l: 0xd9c8a3, lean: 0.16, gap: 0.012, dz: -0.037 },
    ]);
    addTrailingPot(-2.150, Y_R3, 0.790, 0x305b56, 0x8a9c85, 1.04, [
      {
        seed: 23, n: 13, scale: 1.05, gold: false,
        pts: [
          [-2.146, 2.618, 0.790], [-2.108, 2.672, 0.810], [-2.066, 2.646, 0.826],
          [-2.040, 2.572, 0.836], [-2.024, 2.452, 0.806], [-2.025, 2.310, 0.772],
          [-2.027, 2.160, 0.806], [-2.024, 2.010, 0.752], [-2.027, 1.868, 0.778],
          [-2.025, 1.762, 0.736],
        ],
      },
      {
        seed: 27, n: 11, scale: 1.0, gold: true,
        pts: [
          [-2.148, 2.616, 0.755], [-2.108, 2.662, 0.716], [-2.066, 2.632, 0.706],
          [-2.040, 2.562, 0.696], [-2.024, 2.430, 0.722], [-2.026, 2.300, 0.678],
          [-2.025, 2.160, 0.704], [-2.027, 2.030, 0.668], [-2.025, 1.940, 0.686],
        ],
      },
      {
        seed: 31, n: 8, scale: 0.95, gold: false,
        pts: [
          [-2.140, 2.616, 0.822], [-2.100, 2.660, 0.862], [-2.060, 2.630, 0.892],
          [-2.040, 2.564, 0.914], [-2.025, 2.448, 0.896], [-2.026, 2.350, 0.932],
        ],
      },
      {
        seed: 37, n: 8, scale: 1.0, gold: false,
        pts: [
          [-2.146, 2.614, 0.738], [-2.108, 2.650, 0.672], [-2.066, 2.624, 0.606],
          [-2.040, 2.560, 0.572], [-2.025, 2.468, 0.540], [-2.026, 2.360, 0.566],
          [-2.025, 2.282, 0.534],
        ],
      },
    ]);

    // ══════════════════════════════════════════════════════════════════════
    // 3. FRAMED RETRO-FUTURE TOKYO TRAVEL POSTER
    //    back wall z≈2.07, center (-1.15, 1.65), framed outer size 1.12 × 1.50
    // ══════════════════════════════════════════════════════════════════════
    const POSTER_CX = -1.15, POSTER_CY = 1.65;
    const FRAME_W = 1.12, FRAME_H = 1.50, RAIL = 0.018;
    const PRINT_W = FRAME_W - RAIL * 2;   // 1.084
    const PRINT_H = FRAME_H - RAIL * 2;   // 1.464
    const FRAME_ZC = 2.072, FRAME_DEPTH = 0.050; // 2.047..2.097, clear of wall face 2.10
    const PRINT_Z = 2.061;

    // frame boards: top/bottom grain along X, sides grain along Y
    addWoodBox(FRAME_W, RAIL, FRAME_DEPTH, POSTER_CX, POSTER_CY + FRAME_H / 2 - RAIL / 2, FRAME_ZC, 'x');
    addWoodBox(FRAME_W, RAIL, FRAME_DEPTH, POSTER_CX, POSTER_CY - FRAME_H / 2 + RAIL / 2, FRAME_ZC, 'x');
    addWoodBox(RAIL, FRAME_H - RAIL * 2, FRAME_DEPTH, POSTER_CX - FRAME_W / 2 + RAIL / 2, POSTER_CY, FRAME_ZC, 'y');
    addWoodBox(RAIL, FRAME_H - RAIL * 2, FRAME_DEPTH, POSTER_CX + FRAME_W / 2 - RAIL / 2, POSTER_CY, FRAME_ZC, 'y');

    // slim inner walnut slip / bevel framing the print
    const SLIP = 0.006;
    const SLIP_D = 0.010;
    addWoodBox(PRINT_W, SLIP, SLIP_D, POSTER_CX, POSTER_CY + PRINT_H / 2 - SLIP / 2, PRINT_Z + 0.006, 'x');
    addWoodBox(PRINT_W, SLIP, SLIP_D, POSTER_CX, POSTER_CY - PRINT_H / 2 + SLIP / 2, PRINT_Z + 0.006, 'x');
    addWoodBox(SLIP, PRINT_H - SLIP * 2, SLIP_D, POSTER_CX - PRINT_W / 2 + SLIP / 2, POSTER_CY, PRINT_Z + 0.006, 'y');
    addWoodBox(SLIP, PRINT_H - SLIP * 2, SLIP_D, POSTER_CX + PRINT_W / 2 - SLIP / 2, POSTER_CY, PRINT_Z + 0.006, 'y');

    // dark backing plate behind the print (blocks wall bleed at oblique angles)
    addWoodBox(PRINT_W - 0.002, PRINT_H - 0.002, 0.008, POSTER_CX, POSTER_CY, 2.091, 'x');

    // printed art plane (rotated to face the room, -Z)
    {
      const innerW = PRINT_W - SLIP * 2 + 0.002;
      const innerH = PRINT_H - SLIP * 2 + 0.002;
      const plane = new T.PlaneGeometry(innerW, innerH);
      const m = transM(POSTER_CX, POSTER_CY, PRINT_Z).multiply(rotYM(Math.PI));
      posterBucket.append(plane, m, null);
      plane.dispose();
    }

    // ══════════════════════════════════════════════════════════════════════
    // FINALIZE: 9 merged meshes => 9 main draw calls (5 shadow casters)
    // ══════════════════════════════════════════════════════════════════════
    const root = new T.Group();
    root.name = 'cyber-room-decor';

    const meshes = [
      potBucket.mesh(potMat, true, true),
      leafBucket.mesh(leafMat, true, true),
      matteBucket.mesh(matteMat, false, true),
      satinBucket.mesh(satinMat, true, true),
      metalBucket.mesh(metalMat, true, true),
      woodBucket.mesh(woodMat, true, true),
      posterBucket.mesh(posterMat, false, true),
      ledBucket.mesh(ledMat, false, false),
      glowBucket.mesh(glowMat, false, false),
    ];
    for (let i = 0; i < meshes.length; i++) {
      meshes[i].matrixAutoUpdate = false;
      meshes[i].updateMatrix();
      root.add(meshes[i]);
    }
    ctx.scene.add(root);

    return {
      group: root,
      meshes,
      drawCalls: meshes.length,
      summary: { plant: [PLANT_X, 0, PLANT_Z], shelf: [X_WALL, 1.85, Z_C], poster: [POSTER_CX, POSTER_CY, 2.07] },
    };
  }

  window.CyberRoomParts = window.CyberRoomParts || {};
  window.CyberRoomParts.decor = buildDecor;
})();
