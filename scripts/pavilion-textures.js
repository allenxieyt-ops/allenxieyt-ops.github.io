/**
 * Procedural PBR Micro-Textures & Safe Project Asset Loader for Kyoto Tea-Loft Pavilion
 * Works seamlessly in both http:// and local file:// environments (zero CORS taint).
 */
(() => {
  'use strict';

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  function finishTex(T, canvas, repX = 1, repY = 1, isColor = true) {
    const tex = new T.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repX, repY);
    if (isColor) tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // 1. Wood grain color + bump (hinoki | keyaki | yakisugi | engawa)
  function makeWoodPair(T, style, repX = 1, repY = 1) {
    const W = 256, H = 256;
    const cCol = makeCanvas(W, H), g = cCol.getContext('2d');
    const cBmp = makeCanvas(W, H), b = cBmp.getContext('2d');
    const imgC = g.createImageData(W, H);
    const imgB = b.createImageData(W, H);
    const dC = imgC.data, dB = imgB.data;

    const palettes = {
      hinoki:   { base: [188, 152, 108], dark: [132, 98, 64],  plank: 0 },
      keyaki:   { base: [118, 72, 42],   dark: [68, 38, 22],   plank: 0 },
      engawa:   { base: [122, 94, 65],   dark: [74, 54, 36],   plank: 8 },
      yakisugi: { base: [44, 37, 32],    dark: [20, 17, 15],   plank: 10 },
      bark:     { base: [66, 50, 38],    dark: [34, 24, 18],   plank: 0 },
    };
    const pal = palettes[style] || palettes.hinoki;

    for (let y = 0; y < H; y++) {
      const sy = y * 2;
      const plankIdx = pal.plank ? Math.floor((y / H) * pal.plank) : 0;
      const plankEdge = pal.plank ? Math.abs(((y / H) * pal.plank) % 1 - 0.5) > 0.478 : false;
      const plankShift = (hash2(plankIdx, 3.7) - 0.5) * 18;
      for (let x = 0; x < W; x++) {
        const sx = x * 2;
        const idx = (y * W + x) * 4;
        let grain;
        if (style === 'bark') {
          const ridge = Math.sin(sx * 0.14 + Math.sin(sy * 0.04) * 3.2) * 0.5 + 0.5;
          const crack = Math.pow(Math.sin(sy * 0.09 + Math.sin(sx * 0.06) * 2.4) * 0.5 + 0.5, 3);
          grain = ridge * 0.68 + crack * 0.32 + (hash2(sx * 0.25, sy * 0.25) - 0.5) * 0.14;
        } else {
          const warp = Math.sin(sx * 0.015 + plankIdx * 2.1) * 10 + Math.cos(sy * 0.025) * 3.5;
          const ring = Math.sin((sy + warp) * (style === 'yakisugi' ? 0.24 : 0.17)) * 0.5 + 0.5;
          const fine = Math.sin(sy * 1.1 + sx * 0.04) * 0.08 + (hash2(sx * 0.5, sy * 0.5) - 0.5) * 0.06;
          grain = Math.max(0, Math.min(1, ring * 0.8 + 0.12 + fine));
        }

        let r = pal.dark[0] + (pal.base[0] - pal.dark[0]) * grain + plankShift;
        let gr = pal.dark[1] + (pal.base[1] - pal.dark[1]) * grain + plankShift * 0.82;
        let bl = pal.dark[2] + (pal.base[2] - pal.dark[2]) * grain + plankShift * 0.65;
        let bv = Math.round(grain * 210 + 30);

        if (plankEdge) {
          r *= 0.42; gr *= 0.42; bl *= 0.42;
          bv = 18;
        }
        dC[idx] = Math.max(0, Math.min(255, r));
        dC[idx + 1] = Math.max(0, Math.min(255, gr));
        dC[idx + 2] = Math.max(0, Math.min(255, bl));
        dC[idx + 3] = 255;

        dB[idx] = dB[idx + 1] = dB[idx + 2] = bv;
        dB[idx + 3] = 255;
      }
    }
    g.putImageData(imgC, 0, 0);
    b.putImageData(imgB, 0, 0);
    return {
      map: finishTex(T, cCol, repX, repY, true),
      bumpMap: finishTex(T, cBmp, repX, repY, false),
    };
  }

  // 2. Woven Igusa Tatami mat texture + bump
  function makeTatamiPair(T, repX = 2, repY = 2) {
    const W = 256, H = 256;
    const cCol = makeCanvas(W, H), g = cCol.getContext('2d');
    const cBmp = makeCanvas(W, H), b = cBmp.getContext('2d');
    const imgC = g.createImageData(W, H);
    const imgB = b.createImageData(W, H);
    const dC = imgC.data, dB = imgB.data;

    for (let y = 0; y < H; y++) {
      const sy = y * 2;
      const rushBand = Math.sin(sy * 1.45) * 0.5 + 0.5;
      const shadeRow = Math.sin(sy * 0.045) * 7;
      for (let x = 0; x < W; x++) {
        const sx = x * 2;
        const idx = (y * W + x) * 4;
        const weave = Math.sin(sx * 0.55 + (y & 1) * 1.6) * 0.5 + 0.5;
        const n = (hash2(sx * 0.4, sy * 0.7) - 0.5) * 12;
        const v = rushBand * 0.65 + weave * 0.35;
        dC[idx] = Math.max(0, Math.min(255, 134 + v * 34 + shadeRow + n));
        dC[idx + 1] = Math.max(0, Math.min(255, 136 + v * 32 + shadeRow + n));
        dC[idx + 2] = Math.max(0, Math.min(255, 92 + v * 22 + shadeRow * 0.7 + n * 0.7));
        dC[idx + 3] = 255;
        const bv = Math.round(70 + v * 170);
        dB[idx] = dB[idx + 1] = dB[idx + 2] = bv;
        dB[idx + 3] = 255;
      }
    }
    g.putImageData(imgC, 0, 0);
    b.putImageData(imgB, 0, 0);
    return {
      map: finishTex(T, cCol, repX, repY, true),
      bumpMap: finishTex(T, cBmp, repX, repY, false),
    };
  }

  // 3. Kyoto Juraku earthen clay plaster wall (subtle warm sand & straw flecks)
  function makePlasterPair(T) {
    const W = 512, H = 512;
    const cCol = makeCanvas(W, H), g = cCol.getContext('2d');
    const cBmp = makeCanvas(W, H), b = cBmp.getContext('2d');
    g.fillStyle = '#8b8774';
    g.fillRect(0, 0, W, H);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, W, H);

    // Soft trowel clouds
    for (let i = 0; i < 240; i++) {
      const x = hash2(i, 1.3) * W;
      const y = hash2(i, 2.7) * H;
      const r = 24 + hash2(i, 4.1) * 58;
      const shade = hash2(i, 5.9) > 0.5 ? 'rgba(166,160,136,0.09)' : 'rgba(92,88,72,0.09)';
      g.fillStyle = shade;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      b.fillStyle = hash2(i, 5.9) > 0.5 ? 'rgba(200,200,200,0.08)' : 'rgba(60,60,60,0.08)';
      b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill();
    }
    // Fine Kyoto straw & mineral flecks
    for (let i = 0; i < 650; i++) {
      const x = hash2(i, 7.1) * W;
      const y = hash2(i, 8.3) * H;
      const len = 3 + hash2(i, 9.7) * 7;
      const ang = hash2(i, 11.2) * Math.PI;
      g.strokeStyle = i % 3 === 0 ? 'rgba(182,166,126,0.42)' : 'rgba(72,68,56,0.3)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();
    }
    return {
      map: finishTex(T, cCol, 2, 1, true),
      bumpMap: finishTex(T, cBmp, 2, 1, false),
    };
  }

  // 4. Mulberry Kozo Washi paper fiber texture for Shoji & Andon
  function makeWashiTex(T) {
    const W = 512, H = 512;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#f5eedc';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      const x = hash2(i, 1.7) * W;
      const y = hash2(i, 3.1) * H;
      const len = 8 + hash2(i, 5.3) * 28;
      const ang = hash2(i, 7.9) * Math.PI * 2;
      g.strokeStyle = i % 2 === 0 ? 'rgba(255,252,242,0.45)' : 'rgba(196,182,152,0.22)';
      g.lineWidth = 0.8 + hash2(i, 9.1) * 0.9;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + Math.cos(ang) * len * 0.5 + 3,
        y + Math.sin(ang) * len * 0.5 - 3,
        x + Math.cos(ang) * len,
        y + Math.sin(ang) * len
      );
      g.stroke();
    }
    return finishTex(T, c, 2, 2, true);
  }

  // 5. Shirakawa Kyoto Granite Stone + moss crevices
  function makeGranitePair(T, mossy = true) {
    const W = 256, H = 256;
    const cCol = makeCanvas(W, H), g = cCol.getContext('2d');
    const cBmp = makeCanvas(W, H), b = cBmp.getContext('2d');
    const imgC = g.createImageData(W, H);
    const imgB = b.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const idx = (y * W + x) * 4;
        const speck = hash2(x, y);
        const grain = hash2(Math.floor(x * 0.5), Math.floor(y * 0.5));
        const macro = Math.sin(x * 0.048 + Math.cos(y * 0.037) * 2.1) * Math.cos(y * 0.052 - Math.sin(x * 0.031) * 1.8) * 0.5 + 0.5;
        const micro = Math.sin(x * 0.19 + y * 0.14) * Math.cos(y * 0.23 - x * 0.17) * 0.5 + 0.5;
        const mossRaw = (macro * 0.58 + micro * 0.28 + grain * 0.14) - 0.62;
        const mossMask = mossy ? Math.max(0, mossRaw) * 1.85 : 0;
        const base = 94 + speck * 44 + macro * 18;
        let r = base * 0.98, gr = base * 1.0, bl = base * 0.96;
        if (mossMask > 0) {
          const m = Math.min(0.54, mossMask);
          r = r * (1 - m) + (48 + grain * 18) * m;
          gr = gr * (1 - m) + (74 + grain * 24) * m;
          bl = bl * (1 - m) + (44 + grain * 14) * m;
        }
        imgC.data[idx] = r; imgC.data[idx + 1] = gr; imgC.data[idx + 2] = bl; imgC.data[idx + 3] = 255;
        const bv = Math.round(68 + speck * 135 + macro * 36);
        imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bv; imgB.data[idx + 3] = 255;
      }
    }
    g.putImageData(imgC, 0, 0);
    b.putImageData(imgB, 0, 0);
    return {
      map: finishTex(T, cCol, 2, 2, true),
      bumpMap: finishTex(T, cBmp, 2, 2, false),
    };
  }

  // 6. Kyoto Courtyard Ground: lush Sugi-goke moss + raked Karesansui gravel apron in front of Engawa
  function makeCourtyardGroundPair(T) {
    const W = 512, H = 512;
    const cCol = makeCanvas(W, H), g = cCol.getContext('2d');
    const cBmp = makeCanvas(W, H), b = cBmp.getContext('2d');

    // Deep forest moss carpet base
    g.fillStyle = '#263928';
    g.fillRect(0, 0, W, H);
    b.fillStyle = '#707070';
    b.fillRect(0, 0, W, H);

    // Organic dappled moss mounds
    for (let i = 0; i < 600; i++) {
      const x = hash2(i, 1.1) * W;
      const y = hash2(i, 2.3) * H;
      const r = 5 + hash2(i, 3.7) * 22;
      const pick = hash2(i, 4.9);
      g.fillStyle = pick > 0.65
        ? 'rgba(66, 98, 54, 0.24)'
        : pick > 0.3
          ? 'rgba(42, 68, 42, 0.28)'
          : 'rgba(24, 42, 28, 0.28)';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      b.fillStyle = pick > 0.5 ? 'rgba(185,185,185,0.16)' : 'rgba(60,60,60,0.16)';
      b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill();
    }

    // Raked Shirakawa gravel apron right in front of the Engawa (world x: -4.2..4.2, z: 2.3..5.6)
    const toPx = (wx) => (wx / 34 + 0.5) * W;
    const toPy = (wz) => (wz / 34 + 0.5) * H;
    const rx0 = toPx(-4.4), rx1 = toPx(4.6), ry0 = toPy(2.15), ry1 = toPy(5.85);

    g.save();
    g.beginPath();
    g.roundRect(rx0, ry0, rx1 - rx0, ry1 - ry0, 17);
    g.clip();
    g.fillStyle = '#8b8b80';
    g.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
    // Fine gravel speckles
    for (let i = 0; i < 1600; i++) {
      const gx = rx0 + hash2(i, 6.1) * (rx1 - rx0);
      const gy = ry0 + hash2(i, 7.2) * (ry1 - ry0);
      g.fillStyle = i % 2 === 0 ? 'rgba(218,216,204,0.34)' : 'rgba(62,64,58,0.28)';
      g.fillRect(gx, gy, 1.1, 1.1);
    }
    // Zen raked horizontal wave grooves
    for (let gy = ry0 + 3; gy < ry1; gy += 3) {
      g.strokeStyle = 'rgba(54, 58, 52, 0.34)';
      g.lineWidth = 0.9;
      g.beginPath();
      for (let gx = rx0; gx <= rx1; gx += 6) {
        const wy = gy + Math.sin(gx * 0.13) * 1.1;
        if (gx === rx0) g.moveTo(gx, wy);
        else g.lineTo(gx, wy);
      }
      g.stroke();

      b.strokeStyle = 'rgba(235,235,235,0.5)';
      b.lineWidth = 1.2;
      b.beginPath();
      for (let gx = rx0; gx <= rx1; gx += 6) {
        const wy = gy + Math.sin(gx * 0.13) * 1.1;
        if (gx === rx0) b.moveTo(gx, wy);
        else b.lineTo(gx, wy);
      }
      b.stroke();
    }
    // Concentric ripples around key stepping stone & lantern points
    for (const [cx, cz] of [[-3.1, 2.2], [-0.5, 3.1], [1.4, 3.25], [2.45, 2.75]]) {
      const px = toPx(cx), py = toPy(cz);
      for (let r = 8; r <= 17; r += 3) {
        g.strokeStyle = 'rgba(58,62,56,0.28)';
        g.lineWidth = 0.8;
        g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.stroke();
      }
    }
    g.restore();

    // Soft mossy border blending gravel apron into surrounding moss
    g.strokeStyle = 'rgba(42, 66, 38, 0.65)';
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(rx0, ry0, rx1 - rx0, ry1 - ry0, 17);
    g.stroke();

    return {
      map: finishTex(T, cCol, 1, 1, true),
      bumpMap: finishTex(T, cBmp, 1, 1, false),
    };
  }

  // 7. Cast-iron Arare hobnail bump map for Nambu Tekki Tetsubin kettle
  function makeArareBump(T) {
    const W = 256, H = 128;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#303030';
    g.fillRect(0, 0, W, H);
    for (let row = 0; row < 10; row++) {
      const y = 16 + row * 10;
      const offset = (row % 2) * 5;
      for (let col = 0; col < 26; col++) {
        const x = (col * 10 + offset) % W;
        const grd = g.createRadialGradient(x, y, 0.5, x, y, 3.4);
        grd.addColorStop(0, '#ffffff');
        grd.addColorStop(1, '#303030');
        g.fillStyle = grd;
        g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.fill();
      }
    }
    return finishTex(T, c, 2, 1, false);
  }

  // 8. Open archival manuscript spread texture for Chabudai table
  function makeFolioTex(T) {
    const W = 512, H = 340;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#f5eee0';
    g.fillRect(0, 0, W, H);
    // Center gutter shadow
    const gut = g.createLinearGradient(W * 0.44, 0, W * 0.56, 0);
    gut.addColorStop(0, 'rgba(70,56,36,0)');
    gut.addColorStop(0.5, 'rgba(60,48,30,0.28)');
    gut.addColorStop(1, 'rgba(70,56,36,0)');
    g.fillStyle = gut;
    g.fillRect(W * 0.44, 0, W * 0.12, H);
    // Double editorial borders
    g.strokeStyle = 'rgba(84,70,50,0.38)';
    g.lineWidth = 1.5;
    g.strokeRect(20, 20, W * 0.5 - 32, H - 40);
    g.strokeRect(W * 0.5 + 12, 20, W * 0.5 - 32, H - 40);
    // Left page pine sketch & red seal
    g.strokeStyle = 'rgba(34,48,38,0.75)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(52, 230); g.quadraticCurveTo(118, 175, 198, 128);
    g.stroke();
    for (let i = 0; i < 5; i++) {
      const bx = 76 + i * 24, by = 212 - i * 18;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - 16, by - 26); g.stroke();
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + 18, by - 14); g.stroke();
    }
    g.fillStyle = '#a32e22';
    g.fillRect(172, 242, 22, 22);
    // Right page vertical calligraphy strokes
    g.fillStyle = '#2b241c';
    for (let col = 0; col < 7; col++) {
      const x = W - 46 - col * 27;
      for (let row = 0; row < 12; row++) {
        if (hash2(col, row) < 0.15) continue;
        const y = 46 + row * 19;
        const w = 4 + hash2(col * 3, row) * 8;
        const h = 5 + hash2(col, row * 5) * 9;
        g.fillRect(x - w * 0.5, y, w, h);
      }
    }
    return finishTex(T, c, 1, 1, true);
  }

  // 9. Procedural silk-mounted Tokonoma Kakejiku hanging scroll (upgraded in place once kyoto-ink-scroll.webp loads!)
  function paintKakejikuBase(canvas, img) {
    const W = canvas.width, H = canvas.height;
    const g = canvas.getContext('2d');
    // Outer Kyoto Nishijin gold-sage brocade mount
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#4d5444');
    bg.addColorStop(0.5, '#59604d');
    bg.addColorStop(1, '#444b3c');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    // Subtle woven gold damask lines
    g.strokeStyle = 'rgba(218, 196, 138, 0.14)';
    g.lineWidth = 1;
    for (let y = 8; y < H; y += 12) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    }
    // Inner cream silk mounting mat (中廻し)
    g.fillStyle = '#cfc5ab';
    g.fillRect(28, 76, W - 56, H - 152);
    // Gold silk hairline border (一文字)
    g.fillStyle = '#b99c62';
    g.fillRect(42, 92, W - 84, 14);
    g.fillRect(42, H - 106, W - 84, 14);
    // Artwork window
    const ax = 42, ay = 108, aw = W - 84, ah = H - 216;
    g.fillStyle = '#f2ead7';
    g.fillRect(ax, ay, aw, ah);

    if (img) {
      // Center-crop cover draw of project's kyoto-ink-scroll.webp
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const scale = Math.max(aw / iw, ah / ih);
      const dw = iw * scale, dh = ih * scale;
      g.save();
      g.beginPath(); g.rect(ax, ay, aw, ah); g.clip();
      g.drawImage(img, ax + (aw - dw) * 0.5, ay + (ah - dh) * 0.5, dw, dh);
      // Warm museum patina vignette
      const vig = g.createRadialGradient(W * 0.5, H * 0.5, aw * 0.25, W * 0.5, H * 0.5, ah * 0.65);
      vig.addColorStop(0, 'rgba(244,235,212,0)');
      vig.addColorStop(1, 'rgba(66,54,36,0.22)');
      g.fillStyle = vig;
      g.fillRect(ax, ay, aw, ah);
      g.restore();
    } else {
      // Crisp sumi-e pine & mountain fallback while image hydrates
      g.fillStyle = 'rgba(42,56,46,0.24)';
      g.beginPath();
      g.moveTo(ax, ay + ah * 0.72);
      g.quadraticCurveTo(ax + aw * 0.38, ay + ah * 0.42, ax + aw, ay + ah * 0.64);
      g.lineTo(ax + aw, ay + ah); g.lineTo(ax, ay + ah); g.closePath(); g.fill();
      g.fillStyle = '#a22c20';
      g.fillRect(ax + aw - 44, ay + ah - 54, 24, 24);
    }
    // Vertical wind-bands (风带) hanging from top bar
    g.fillStyle = '#c4a66a';
    g.fillRect(92, 0, 14, 152);
    g.fillRect(W - 106, 0, 14, 152);
  }

  // 10. Framed alcove artwork plaque (uses project's garden-specimen.webp)
  function paintPlaqueBase(canvas, img) {
    const W = canvas.width, H = canvas.height;
    const g = canvas.getContext('2d');
    g.fillStyle = '#efe7d4';
    g.fillRect(0, 0, W, H);
    if (img) {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const scale = Math.max(W / iw, H / ih);
      const dw = iw * scale, dh = ih * scale;
      g.drawImage(img, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
    } else {
      const grd = g.createRadialGradient(W * 0.5, H * 0.5, 16, W * 0.5, H * 0.5, W * 0.55);
      grd.addColorStop(0, '#446854');
      grd.addColorStop(1, '#182820');
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
    }
    g.strokeStyle = 'rgba(218,196,144,0.45)';
    g.lineWidth = 8;
    g.strokeRect(4, 4, W - 8, H - 8);
  }

  // 11. Distant Kyoto Cedar Forest Panorama (blends project hero-woodland.webp & footer-dusk-grove.webp,
  // with procedural atmospheric cedar mountains fallback on file://)
  function makeProceduralGroveTex(T, dusk) {
    const W = 1024, H = 384;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, H);
    if (dusk) {
      sky.addColorStop(0, '#0a141b');
      sky.addColorStop(0.52, '#1c2426');
      sky.addColorStop(1, '#121a16');
    } else {
      sky.addColorStop(0, '#2a4136');
      sky.addColorStop(0.48, '#4a6454');
      sky.addColorStop(1, '#1c2b22');
    }
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // Layered Arashiyama mountain ridges + misty cedar silhouettes
    const layers = dusk
      ? [[0.48, '#172124', 30], [0.62, '#121b1b', 42], [0.76, '#0d1413', 55]]
      : [[0.46, '#395244', 32], [0.60, '#293e32', 44], [0.75, '#1a2b21', 56]];
    for (const [baseY, col, amp] of layers) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) {
        const t = (x / W) * Math.PI * 2;
        const ridge = Math.sin(t * 3 + amp) * amp * 0.55 + Math.cos(t * 7 - amp) * amp * 0.28;
        const spire = Math.abs(Math.sin(x * 0.22 + amp)) * 14;
        g.lineTo(x, H * baseY + ridge - spire);
      }
      g.lineTo(W, H);
      g.closePath();
      g.fill();
    }
    // Valley mist ribbon
    const mist = g.createLinearGradient(0, H * 0.45, 0, H * 0.88);
    mist.addColorStop(0, 'rgba(220,230,216,0)');
    mist.addColorStop(0.5, dusk ? 'rgba(92,118,136,0.16)' : 'rgba(218,230,214,0.22)');
    mist.addColorStop(1, 'rgba(20,30,24,0.35)');
    g.fillStyle = mist;
    g.fillRect(0, H * 0.45, W, H * 0.45);
    return finishTex(T, c, 2, 1, true);
  }

  // 12. Soft radial steam / pine needle / maple leaf sprites
  function makeSteamTex(T) {
    const c = makeCanvas(128, 128), g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 58);
    grd.addColorStop(0, 'rgba(255,252,245,0.68)');
    grd.addColorStop(0.45, 'rgba(248,242,232,0.28)');
    grd.addColorStop(1, 'rgba(244,238,224,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return finishTex(T, c, 1, 1, true);
  }

  function makeMapleLeafTex(T) {
    const c = makeCanvas(128, 128), g = c.getContext('2d');
    g.translate(64, 70);
    const grd = g.createRadialGradient(0, -10, 4, 0, -6, 52);
    grd.addColorStop(0, '#df7438');
    grd.addColorStop(0.55, '#b83e22');
    grd.addColorStop(1, '#7c2214');
    g.fillStyle = grd;
    // 5-lobed Japanese momiji maple silhouette
    g.beginPath();
    const lobes = [-1.4, -0.7, 0, 0.7, 1.4];
    const lens = [34, 46, 54, 46, 34];
    g.moveTo(0, 22);
    for (let i = 0; i < lobes.length; i++) {
      const a = lobes[i] - Math.PI * 0.5;
      const aL = a - 0.28, aR = a + 0.28;
      g.lineTo(Math.cos(aL) * 14, Math.sin(aL) * 14);
      g.lineTo(Math.cos(a) * lens[i], Math.sin(a) * lens[i]);
      g.lineTo(Math.cos(aR) * 14, Math.sin(aR) * 14);
    }
    g.closePath();
    g.fill();
    // Delicate leaf veins & petiole
    g.strokeStyle = 'rgba(255,220,170,0.38)';
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(0, 22); g.lineTo(0, 42); g.stroke();
    for (let i = 0; i < lobes.length; i++) {
      const a = lobes[i] - Math.PI * 0.5;
      g.beginPath(); g.moveTo(0, 8); g.lineTo(Math.cos(a) * lens[i] * 0.82, Math.sin(a) * lens[i] * 0.82); g.stroke();
    }
    return finishTex(T, c, 1, 1, true);
  }

  // Safe image loader that uses data/local-images.js on file:// and direct relative URL on http://
  let localImagesPromise = null;
  function loadLocalImageMap() {
    if (location.protocol !== 'file:') return Promise.resolve({});
    if (window.GardenLocalImages) return Promise.resolve(window.GardenLocalImages);
    if (!localImagesPromise) {
      localImagesPromise = new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = './data/local-images.js';
        s.onload = s.onerror = () => resolve(window.GardenLocalImages || {});
        document.head.append(s);
      });
    }
    return localImagesPromise;
  }

  async function loadProjectImage(filename) {
    const map = await loadLocalImageMap();
    let src = null;
    if (location.protocol === 'file:') {
      if (!map[filename]) return null; // Skip non-embedded files on file:// to avoid WebGL taint
      src = map[filename];
    } else {
      src = './assets/' + filename;
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function createTextureBundle(T) {
    const kakeCanvas = makeCanvas(512, 1024);
    paintKakejikuBase(kakeCanvas, null);
    const kakeTex = finishTex(T, kakeCanvas, 1, 1, true);

    const plaqueCanvas = makeCanvas(512, 384);
    paintPlaqueBase(plaqueCanvas, null);
    const plaqueTex = finishTex(T, plaqueCanvas, 1, 1, true);

    const dayPanoTex = makeProceduralGroveTex(T, false);
    const duskPanoTex = makeProceduralGroveTex(T, true);

    const bundle = {
      hinoki: makeWoodPair(T, 'hinoki', 1, 1),
      keyaki: makeWoodPair(T, 'keyaki', 1, 1),
      engawa: makeWoodPair(T, 'engawa', 2, 1),
      yakisugi: makeWoodPair(T, 'yakisugi', 2, 1),
      bark: makeWoodPair(T, 'bark', 1, 4),
      tatami: makeTatamiPair(T, 2, 2),
      plaster: makePlasterPair(T),
      washi: makeWashiTex(T),
      granite: makeGranitePair(T, true),
      gravelStone: makeGranitePair(T, false),
      ground: makeCourtyardGroundPair(T),
      arareBump: makeArareBump(T),
      folio: makeFolioTex(T),
      kakejiku: kakeTex,
      plaque: plaqueTex,
      dayPano: dayPanoTex,
      duskPano: duskPanoTex,
      steam: makeSteamTex(T),
      mapleLeaf: makeMapleLeafTex(T),
    };

    // Hydrate project artwork asynchronously without blocking first paint
    loadProjectImage('kyoto-ink-scroll.webp').then((img) => {
      if (!img) return;
      paintKakejikuBase(kakeCanvas, img);
      kakeTex.needsUpdate = true;
    });
    loadProjectImage('garden-specimen.webp').then((img) => {
      if (!img) return;
      paintPlaqueBase(plaqueCanvas, img);
      plaqueTex.needsUpdate = true;
    });
    if (location.protocol !== 'file:') {
      const loader = new T.TextureLoader();
      loader.load('./assets/hero-woodland.webp', (tex) => {
        tex.colorSpace = T.SRGBColorSpace;
        tex.wrapS = T.MirroredRepeatWrapping;
        tex.wrapT = T.ClampToEdgeWrapping;
        tex.repeat.set(2, 1);
        bundle.dayPano = tex;
        bundle.onPanoReady?.();
      });
      loader.load('./assets/footer-dusk-grove.webp', (tex) => {
        tex.colorSpace = T.SRGBColorSpace;
        tex.wrapS = T.MirroredRepeatWrapping;
        tex.wrapT = T.ClampToEdgeWrapping;
        tex.repeat.set(2, 1);
        bundle.duskPano = tex;
        bundle.onPanoReady?.();
      });
    }

    return bundle;
  }

  window.PavilionTextures = { create: createTextureBundle };
})();
