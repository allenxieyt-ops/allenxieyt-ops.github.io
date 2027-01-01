/**
 * Neo-Tokyo Cyberpunk Room 07 — Procedural Materials, PBR Maps, Studio PMREM & Offline Asset Loader
 * Zero-build classic IIFE (100% file:// offline safe, Three.js r188).
 */
(function () {
  'use strict';

  let localImagesPromise = null;

  function ensureLocalImagesLoaded() {
    if (window.location.protocol !== 'file:') return Promise.resolve(null);
    if (window.CyberLocalImages) return Promise.resolve(window.CyberLocalImages);
    if (localImagesPromise) return localImagesPromise;
    localImagesPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = './data/cyber-local-images.js';
      s.async = false;
      const done = () => resolve(window.CyberLocalImages || null);
      s.onload = done;
      s.onerror = done;
      document.head.appendChild(s);
    });
    return localImagesPromise;
  }

  /**
   * Loads a compressed WebP asset cleanly over HTTP, or falls back to data/cyber-local-images.js under file://
   * to guarantee zero WebGL CORS taint on offline double-click.
   */
  function loadCyberTexture(T, url, opts) {
    const o = opts || {};
    const tex = new T.Texture();
    tex.colorSpace = o.linear ? T.NoColorSpace : T.SRGBColorSpace;
    tex.wrapS = o.wrapS || T.ClampToEdgeWrapping;
    tex.wrapT = o.wrapT || T.ClampToEdgeWrapping;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    if (o.anisotropy) tex.anisotropy = o.anisotropy;

    ensureLocalImagesLoaded().then((map) => {
      const src = (map && map[url]) ? map[url] : url;
      const img = new Image();
      if (src.indexOf('data:') !== 0) img.crossOrigin = 'anonymous';
      img.onload = () => {
        tex.image = img;
        tex.needsUpdate = true;
        if (typeof o.onLoad === 'function') o.onLoad(tex);
      };
      img.onerror = () => {
        if (typeof o.onError === 'function') o.onError();
      };
      img.src = src;
    });
    return tex;
  }

  function makeBrushedMetalTexture(T, baseHex, scratchAlpha) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = baseHex || '#182230';
    g.fillRect(0, 0, 512, 512);
    let s = 8821;
    const rand = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let y = 0; y < 512; y++) {
      const v = Math.round(135 + rand() * 62);
      g.fillStyle = `rgba(${v},${v + 12},${v + 24},${(0.03 + rand() * (scratchAlpha || 0.055)).toFixed(3)})`;
      g.fillRect(0, y, 512, 1);
    }
    // Satin wear lip near front edge (MengTo build-ultra-realistic-game-interiors)
    const edge = g.createLinearGradient(0, 430, 0, 512);
    edge.addColorStop(0, 'rgba(60, 242, 230, 0)');
    edge.addColorStop(0.68, 'rgba(180, 214, 228, 0.09)');
    edge.addColorStop(1, 'rgba(232, 255, 255, 0.18)');
    g.fillStyle = edge;
    g.fillRect(0, 430, 512, 82);

    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function makeBrushedMetalRoughness(T) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#5e5e5e';
    g.fillRect(0, 0, 256, 256);
    let s = 4113;
    const rand = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let y = 0; y < 256; y++) {
      const v = Math.round(72 + rand() * 44);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, y, 256, 1);
    }
    // Hand-worn smoother band along desk front
    const grd = g.createLinearGradient(0, 200, 0, 256);
    grd.addColorStop(0, 'rgba(55,55,55,0)');
    grd.addColorStop(1, 'rgba(40,40,40,0.65)');
    g.fillStyle = grd;
    g.fillRect(0, 200, 256, 56);
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.NoColorSpace;
    return tex;
  }

  function makeConcreteWallTexture(T) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#151f2e';
    g.fillRect(0, 0, 512, 512);
    let s = 19451;
    const rand = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 4800; i++) {
      const x = rand() * 512, y = rand() * 512;
      const v = Math.round(26 + rand() * 38);
      g.fillStyle = `rgba(${v},${v + 8},${v + 18},0.22)`;
      g.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 3);
    }
    // Architectural formwork panel seams, tie holes & faint moisture streaks
    g.strokeStyle = 'rgba(4, 7, 12, 0.72)';
    g.lineWidth = 2;
    g.strokeRect(2, 2, 252, 252);
    g.strokeRect(256, 2, 254, 252);
    g.strokeRect(2, 256, 252, 254);
    g.strokeRect(256, 256, 254, 254);
    g.fillStyle = 'rgba(4, 7, 12, 0.85)';
    [[40, 40], [216, 40], [40, 216], [216, 216], [296, 40], [472, 40], [296, 216], [472, 216]].forEach(([cx, cy]) => {
      g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();
      const streak = g.createLinearGradient(cx, cy, cx, cy + 36);
      streak.addColorStop(0, 'rgba(6, 10, 16, 0.42)');
      streak.addColorStop(1, 'rgba(6, 10, 16, 0)');
      g.fillStyle = streak;
      g.fillRect(cx - 2, cy + 4, 4, 34);
      g.fillStyle = 'rgba(4, 7, 12, 0.85)';
    });
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(2.5, 1.5);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function makeConcreteBumpTexture(T) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    let s = 3301;
    const rand = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 3200; i++) {
      const v = Math.round(108 + rand() * 44);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    g.strokeStyle = '#383838';
    g.lineWidth = 2;
    g.strokeRect(1, 1, 126, 126);
    g.strokeRect(128, 1, 127, 126);
    g.strokeRect(1, 128, 126, 127);
    g.strokeRect(128, 128, 127, 127);
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(2.5, 1.5);
    tex.colorSpace = T.NoColorSpace;
    return tex;
  }

  function makeFabricTexture(T) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#17202c';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      g.fillStyle = y % 8 === 0 ? 'rgba(60, 242, 230, 0.055)' : 'rgba(255, 255, 255, 0.045)';
      g.fillRect(0, y, 256, 2);
    }
    for (let x = 0; x < 256; x += 4) {
      g.fillStyle = x % 8 === 0 ? 'rgba(6, 10, 16, 0.36)' : 'rgba(255, 255, 255, 0.03)';
      g.fillRect(x, 0, 2, 256);
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(4, 4);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function makeSpruceWoodTexture(T) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#9e6b3a');
    grad.addColorStop(0.28, '#c69056');
    grad.addColorStop(0.5, '#d6a468');
    grad.addColorStop(0.72, '#be874e');
    grad.addColorStop(1, '#8c5b2f');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    let s = 5521;
    const rand = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let x = 0; x < 512; x += 2) {
      const dark = x % 6 === 0;
      g.fillStyle = dark
        ? `rgba(62, 34, 14, ${(0.12 + rand() * 0.12).toFixed(3)})`
        : `rgba(255, 228, 184, ${(0.05 + rand() * 0.07).toFixed(3)})`;
      g.fillRect(x, 0, 1.4, 512);
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function makeWetTimberTexture(T) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#141922';
    g.fillRect(0, 0, 512, 512);
    const plankW = 64;
    let s = 9187;
    const rand = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let p = 0; p < 8; p++) {
      const x0 = p * plankW;
      const shade = Math.round(18 + rand() * 14);
      g.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      g.fillRect(x0 + 2, 0, plankW - 4, 512);
      for (let i = 0; i < 16; i++) {
        g.fillStyle = `rgba(120, 150, 175, ${(0.02 + rand() * 0.04).toFixed(3)})`;
        g.fillRect(x0 + 4 + rand() * (plankW - 8), 0, 1.5, 512);
      }
      g.fillStyle = '#05070b';
      g.fillRect(x0, 0, 2, 512);
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function makeKawaraTileTexture(T) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#0e141f';
    g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      const grd = g.createLinearGradient(0, y, 0, y + 32);
      grd.addColorStop(0, '#1c2738');
      grd.addColorStop(0.75, '#0f1622');
      grd.addColorStop(1, '#060a10');
      g.fillStyle = grd;
      g.fillRect(0, y, 256, 31);
      g.strokeStyle = 'rgba(60, 242, 230, 0.06)';
      g.lineWidth = 1;
      for (let col = 0; col < 8; col++) {
        g.strokeRect(col * 32, y, 32, 32);
      }
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  /**
   * Procedural high-crisp vertical or horizontal Japanese Kanji Neon Sign texture
   * Implements MengTo animate-a-station-sign (dark border margin, bright glyph core).
   */
  function makeKanjiSignTexture(T, lines, accentHex, opts) {
    const o = opts || {};
    const vertical = o.vertical !== false;
    const c = document.createElement('canvas');
    c.width = vertical ? 192 : 512;
    c.height = vertical ? 512 : 160;
    const g = c.getContext('2d');
    g.fillStyle = '#060a12';
    g.fillRect(0, 0, c.width, c.height);

    // Subtle recessed LED dot-matrix texture
    g.fillStyle = 'rgba(255, 255, 255, 0.025)';
    for (let y = 8; y < c.height; y += 8) {
      for (let x = 8; x < c.width; x += 8) g.fillRect(x, y, 2, 2);
    }

    // Recessed frame margin
    g.strokeStyle = accentHex;
    g.lineWidth = 4;
    g.strokeRect(10, 10, c.width - 20, c.height - 20);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1;
    g.strokeRect(16, 16, c.width - 32, c.height - 32);

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = accentHex;
    g.shadowBlur = 16;
    g.fillStyle = '#f2ffff';

    const list = Array.isArray(lines) ? lines : String(lines || '').split('');
    if (vertical) {
      const fontSize = list.length <= 2 ? 78 : list.length === 3 ? 66 : 54;
      g.font = `700 ${fontSize}px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "Microsoft YaHei", serif`;
      const step = (c.height - 96) / Math.max(1, list.length);
      list.forEach((ch, idx) => {
        const y = 48 + step * (idx + 0.5);
        g.fillStyle = accentHex;
        g.fillText(ch, c.width * 0.5, y);
        g.shadowBlur = 4;
        g.fillStyle = '#f4ffff';
        g.fillText(ch, c.width * 0.5, y);
        g.shadowBlur = 16;
      });
    } else {
      g.font = '700 44px "JetBrains Mono", "Microsoft YaHei", sans-serif';
      g.fillStyle = accentHex;
      g.fillText(list.join(''), c.width * 0.5, c.height * 0.44);
      g.shadowBlur = 4;
      g.fillStyle = '#f4ffff';
      g.fillText(list.join(''), c.width * 0.5, c.height * 0.44);
      if (o.sub) {
        g.shadowBlur = 0;
        g.fillStyle = accentHex;
        g.font = '600 18px "JetBrains Mono", monospace';
        g.fillText(o.sub, c.width * 0.5, c.height * 0.78);
      }
    }

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // Live Essay Terminal Screen Texture (draws real SITE_CONFIG essay onto 3D center monitor!)
  function createTerminalScreen(T) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;

    function draw(essay, idx, total) {
      g.fillStyle = '#050a12';
      g.fillRect(0, 0, 1024, 512);

      g.fillStyle = 'rgba(60, 242, 230, 0.035)';
      for (let y = 0; y < 512; y += 4) g.fillRect(0, y, 1024, 1);

      g.strokeStyle = 'rgba(60, 242, 230, 0.48)';
      g.lineWidth = 2;
      g.strokeRect(16, 16, 992, 480);

      g.fillStyle = 'rgba(60, 242, 230, 0.14)';
      g.fillRect(16, 16, 992, 46);
      g.fillStyle = '#3cf2e6';
      g.font = '600 20px "JetBrains Mono", monospace';
      g.fillText(`XINGSU@ROOM-07 // ARCHIVE DECODER   [LOG-0${idx + 1} / 0${total}]`, 34, 46);
      g.fillStyle = '#ffaa2c';
      g.fillText((essay?.stageLabel || 'ARCHIVE').toUpperCase(), 820, 46);

      g.fillStyle = '#eef7f6';
      g.font = '600 30px "Inter", "LXGW WenKai", sans-serif';
      const title = essay?.title || '静谧花园 · 个人档案终端';
      g.fillText(title.slice(0, 26), 36, 114);
      if (title.length > 26) g.fillText(title.slice(26, 52), 36, 152);

      g.fillStyle = 'rgba(60, 242, 230, 0.28)';
      g.fillRect(36, 174, 952, 2);

      g.fillStyle = '#b4cfd4';
      g.font = '400 21px "Inter", "LXGW WenKai", sans-serif';
      const body = essay?.excerpt || (essay?.content && essay.content[0]) || '';
      const charsPerLine = 38;
      let y = 218;
      for (let i = 0; i < body.length && y < 410; i += charsPerLine) {
        g.fillText(body.slice(i, i + charsPerLine), 36, y);
        y += 34;
      }

      const tags = (essay?.tags || []).map((t) => `#${t}`).join('   ');
      g.fillStyle = '#3cf2e6';
      g.font = '500 18px "JetBrains Mono", monospace';
      g.fillText(tags, 36, 446);
      g.fillStyle = '#6f8e98';
      g.fillText('CLICK MONITOR OR PRESS [切屏手稿] TO CYCLE ARCHIVES · KEEP THINKING', 36, 478);

      tex.needsUpdate = true;
    }

    return { texture: tex, draw };
  }

  // Secondary telemetry oscilloscope monitor texture
  function createScopeScreen(T) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;

    // Only the printed grid and captions need a canvas. Sweep the trace on the GPU.
    const phase={value:0};
    let previousRain;
    function bind(material) {
      material.onBeforeCompile = shader => {
        shader.uniforms.uSweep = phase;
        shader.fragmentShader='uniform float uSweep;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          vec2 scope=vec2(vMapUv.x,1.-vMapUv.y)*512.;
          float x=(scope.x-24.)/464.;
          float y=205.+sin(x*18.8+uSweep*2.8)*48.+cos(x*31.-uSweep*4.2)*14.;
          float aa=max(fwidth(scope.y-y),1.);
          float trace=1.-smoothstep(.7,1.6+aa,abs(scope.y-y));
          diffuseColor.rgb+=vec3(.035,.89,.8)*trace*step(0.,x)*step(x,1.);
        `);
      };
    }
    function update(t, rainOn) {
      phase.value=t;
      if (previousRain===rainOn) return;
      previousRain=rainOn;
      g.fillStyle = '#040810';
      g.fillRect(0, 0, 512, 512);
      g.strokeStyle = 'rgba(60, 242, 230, 0.14)';
      g.lineWidth = 1;
      for (let i = 32; i < 512; i += 48) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
      }


      g.fillStyle = '#ffaa2c';
      g.font = '600 18px "JetBrains Mono", monospace';
      g.fillText('NEO-TOKYO // SIGNAL RECEIVER', 28, 48);
      g.fillStyle = '#eef7f6';
      g.fillText(`WEATHER: ${rainOn ? 'NIGHT RAIN [HDR]' : 'CLEAR OBSIDIAN'}`, 28, 354);
      g.fillStyle = '#3cf2e6';
      g.fillText('COORD: 35.66°N 139.70°E', 28, 390);
      g.fillStyle = '#9ab7bd';
      g.fillText('VISTA: BALCONY 06 ONLINE', 28, 426);
      g.fillText('PORTAL: PAVILION.HTML READY', 28, 462);
      tex.needsUpdate = true;
    }

    update(0, true);
    return { texture: tex, update, bind };
  }

  // Live Holographic Desk Clock ("23:40" real local clock on beveled smoked glass, NB-02!)
  function createDeskClockTexture(T) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    let lastStr = '';

    function update() {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const colon = now.getSeconds() % 2 === 0 ? ':' : ' ';
      const str = `${hh}${colon}${mm}`;
      if (str === lastStr) return;
      lastStr = str;
      g.fillStyle = '#060c14';
      g.fillRect(0, 0, 256, 128);
      g.strokeStyle = 'rgba(60, 242, 230, 0.35)';
      g.lineWidth = 2;
      g.strokeRect(6, 6, 244, 116);
      g.fillStyle = '#3cf2e6';
      g.shadowColor = '#3cf2e6';
      g.shadowBlur = 12;
      g.font = '700 62px "JetBrains Mono", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(str, 128, 58);
      g.shadowBlur = 0;
      g.fillStyle = '#ffaa2c';
      g.font = '600 13px "JetBrains Mono", monospace';
      g.fillText('NEO-TOKYO · ROOM 07', 128, 102);
      tex.needsUpdate = true;
    }

    update();
    return { texture: tex, update };
  }

  // Holographic Miniature Man City Pitch Texture (NB-05 right ornament!)
  function makeHoloPitchTexture(T) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 320;
    const g = c.getContext('2d');
    g.fillStyle = '#050c14';
    g.fillRect(0, 0, 512, 320);

    // Subtle pitch grid
    g.strokeStyle = 'rgba(60, 242, 230, 0.14)';
    g.lineWidth = 1;
    for (let x = 24; x <= 488; x += 29) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 300); g.stroke(); }
    for (let y = 20; y <= 300; y += 28) { g.beginPath(); g.moveTo(24, y); g.lineTo(488, y); g.stroke(); }

    // Pitch outline, halfway, center circle, penalty boxes
    g.strokeStyle = '#3cf2e6';
    g.lineWidth = 2.5;
    g.strokeRect(24, 20, 464, 280);
    g.beginPath(); g.moveTo(256, 20); g.lineTo(256, 300); g.stroke();
    g.beginPath(); g.arc(256, 160, 44, 0, Math.PI * 2); g.stroke();
    g.strokeRect(24, 82, 74, 156);
    g.strokeRect(414, 82, 74, 156);

    // KDB -> Haaland through-ball & Doku wing cut-in trajectories
    g.setLineDash([7, 5]);
    g.strokeStyle = '#ffaa2c';
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(318, 128); g.quadraticCurveTo(378, 118, 434, 152); g.stroke();
    g.beginPath(); g.moveTo(312, 266); g.quadraticCurveTo(374, 262, 422, 206); g.stroke();
    g.setLineDash([]);

    // 3-2-4-1 player nodes
    const nodes = [
      [56, 160], [134, 90], [126, 160], [134, 230],
      [216, 126], [216, 194],
      [312, 56], [318, 128], [318, 196], [312, 266],
      [414, 156],
    ];
    nodes.forEach(([x, y], idx) => {
      g.fillStyle = idx === 7 || idx === 9 || idx === 10 ? '#ffaa2c' : '#3cf2e6';
      g.beginPath(); g.arc(x, y, idx >= 7 ? 7 : 5.5, 0, Math.PI * 2); g.fill();
    });

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // Indigo Dyed Noren Fabric Texture with Warm Amber Geometric Crest (NB-05 center ornament!)
  function makeNorenTexture(T) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 384;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 384);
    grd.addColorStop(0, '#132136');
    grd.addColorStop(0.55, '#192b45');
    grd.addColorStop(1, '#0e1828');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 384);
    // Indigo weave grain
    for (let y = 0; y < 384; y += 3) {
      g.fillStyle = y % 6 === 0 ? 'rgba(60, 242, 230, 0.035)' : 'rgba(5, 9, 16, 0.18)';
      g.fillRect(0, y, 256, 1.5);
    }
    // Minimalist hexagonal crest split cleanly across panel center
    g.strokeStyle = '#ffaa2c';
    g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const x = 128 + Math.cos(a) * 56;
      const y = 178 + Math.sin(a) * 56;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.stroke();
    g.strokeStyle = '#3cf2e6';
    g.lineWidth = 2;
    g.beginPath(); g.arc(128, 178, 28, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(128, 134); g.lineTo(128, 222); g.stroke();

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // Build rich Neo-Tokyo room + night skyline PMREM reflection env
  function createRoomEnv(T, renderer) {
    const pmrem = new T.PMREMGenerator(renderer);
    const envScene = new T.Scene();
    envScene.background = new T.Color(0x060b14);
    // Cool cyan north window softbox
    const winPanel = new T.Mesh(
      new T.PlaneGeometry(5.2, 2.8),
      new T.MeshBasicMaterial({ color: new T.Color(0.065, 0.14, 0.32), side: T.DoubleSide })
    );
    winPanel.position.set(0, 1.4, -4.2);
    envScene.add(winPanel);
    // Warm amber service tube + Machiya eave glow
    const tube = new T.Mesh(
      new T.BoxGeometry(3.2, 0.22, 0.22),
      new T.MeshBasicMaterial({ color: new T.Color(1.75, 1.02, 0.30) })
    );
    tube.position.set(0.4, 2.7, -2.2);
    envScene.add(tube);
    // Warm right-side guitar tube-amp bounce
    const warmBounce = new T.Mesh(
      new T.PlaneGeometry(2.4, 1.6),
      new T.MeshBasicMaterial({ color: new T.Color(1.15, 0.65, 0.22), side: T.DoubleSide })
    );
    warmBounce.position.set(4.0, 1.1, 0.8);
    warmBounce.rotation.y = -Math.PI * 0.5;
    envScene.add(warmBounce);
    // Subtle crimson console rack accent
    const crim = new T.Mesh(
      new T.BoxGeometry(0.22, 1.6, 0.22),
      new T.MeshBasicMaterial({ color: new T.Color(1.35, 0.24, 0.44) })
    );
    crim.position.set(-4.0, 1.4, 0.4);
    envScene.add(crim);

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt;
  }

  function makeKeyboardTexture(T) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#0c121c';
    g.fillRect(0, 0, 512, 192);
    g.strokeStyle = 'rgba(60, 242, 230, 0.45)';
    g.lineWidth = 3;
    g.strokeRect(4, 4, 504, 184);
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 15; col++) {
        if (r === 4 && col >= 4 && col <= 9) continue;
        const x = 14 + col * 32;
        const y = 16 + r * 32;
        const isAccent = (r === 0 && col === 0) || (r === 2 && col === 14);
        const isWasd = (r === 1 && col === 2) || (r === 2 && col >= 1 && col <= 3);
        g.fillStyle = isAccent ? '#ff3b6b' : isWasd ? '#183c48' : '#1b2636';
        g.fillRect(x, y, 26, 24);
        g.strokeStyle = isWasd ? 'rgba(60, 242, 230, 0.85)' : 'rgba(180, 220, 228, 0.22)';
        g.lineWidth = 1;
        g.strokeRect(x, y, 26, 24);
      }
    }
    g.fillStyle = '#182434';
    g.fillRect(14 + 4 * 32, 16 + 4 * 32, 6 * 32 - 6, 24);
    g.fillStyle = '#3cf2e6';
    g.fillRect(14 + 6 * 32, 26 + 4 * 32, 52, 4);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function makeMiniCartridgeTexture(T, code, title, tag, accentHex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#0e1520';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = accentHex;
    g.fillRect(12, 12, 232, 36);
    g.fillStyle = '#060a10';
    g.font = '700 16px "JetBrains Mono", monospace';
    g.fillText(`${code} // ${tag}`, 20, 36);

    g.strokeStyle = accentHex;
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(128, 116, 38, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#e8ffff';
    g.lineWidth = 1.5;
    g.strokeRect(108, 96, 40, 40);
    g.fillStyle = accentHex;
    g.beginPath(); g.arc(128, 116, 5.5, 0, Math.PI * 2); g.fill();

    g.fillStyle = '#eef7f6';
    g.font = '600 20px "Inter", sans-serif';
    g.fillText(title, 18, 194);
    for (let i = 0; i < 24; i++) {
      g.fillStyle = i % 4 === 0 ? accentHex : 'rgba(232, 255, 255, 0.55)';
      g.fillRect(18 + i * 7, 214, (i % 3) + 1.5, 22);
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  window.CyberRoomCraft = {
    loadCyberTexture,
    makeBrushedMetalTexture,
    makeBrushedMetalRoughness,
    makeConcreteWallTexture,
    makeConcreteBumpTexture,
    makeFabricTexture,
    makeSpruceWoodTexture,
    makeWetTimberTexture,
    makeKawaraTileTexture,
    makeKanjiSignTexture,
    makeHoloPitchTexture,
    makeNorenTexture,
    makeKeyboardTexture,
    makeMiniCartridgeTexture,
    createTerminalScreen,
    createScopeScreen,
    createDeskClockTexture,
    createRoomEnv,
  };
})();
