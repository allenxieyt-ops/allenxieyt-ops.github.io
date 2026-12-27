/**
 * Scene-Adaptive Atmospheric Cursor & Restrained Heading Kinetics
 * - Zero per-frame gradient allocations (pre-baked 96x96 offscreen sprite stamps)
 * - Automatic reading-zone attenuation (never obscures prose, controls, or buttons)
 * - Scene-specific character across all 6 main chapters + Pavilion 4 seasons:
 *     'forest' (Ch0)  : Morning dew mist & upward sunlit pollen motes + Hero 3D lean
 *     'ink'    (Ch1)  : Authentic Xuan-paper capillary sumi wash + settling wet-ink glyphs
 *     'study'  (Ch2)  : Warm archival paper-dust whisper + gentle page-breeze sway
 *     'prism'  (Ch3)  : Optical caustic cyan-gold glint rings + subtle refractive offset
 *     'topo'   (Ch4)  : Brass survey crosshair ticks & constellation sparks + elevation lift
 *     'dusk'   (Ch5)  : Warm tea-lantern incense wisps & amber embers + candle breath
 *     'pav-*'  (Pav)  : Season-synced sakura petals / summer dew / autumn maple / winter frost
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  function isPavilionPaused() {
    const btn = document.getElementById('pav-motion');
    return !!btn && btn.textContent.trim() === '动';
  }

  function isBlocked() {
    return (
      reducedMotion.matches ||
      document.documentElement.classList.contains('motion-paused') ||
      !finePointer.matches ||
      isPavilionPaused()
    );
  }

  let rng = 73856093;
  function rand() {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    return rng / 4294967296;
  }

  // ── Pre-Baked Offscreen Sprite Stamps (Baked ONCE at init -> GPU-fast drawImage!) ──
  function bakeStamp(drawFn) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d');
    if (g) drawFn(g, 48, 48, 44);
    return c;
  }

  function createSpriteBank() {
    return {
      // Ch 0: Morning woodland dew mist & sunlit celadon haze
      forest: bakeStamp((g, cx, cy, r) => {
        const gr = g.createRadialGradient(cx, cy, 2, cx, cy, r);
        gr.addColorStop(0, 'rgba(218, 238, 224, 0.56)');
        gr.addColorStop(0.48, 'rgba(146, 198, 178, 0.24)');
        gr.addColorStop(1, 'rgba(146, 198, 178, 0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      }),
      // Ch 1: Organic Xuan-paper capillary sumi watercolor wash (irregular lobes + subtle pigment rim)
      ink: bakeStamp((g, cx, cy, r) => {
        const gr = g.createRadialGradient(cx, cy, 3, cx, cy, r * 0.92);
        gr.addColorStop(0, 'rgba(26, 36, 30, 0.52)');
        gr.addColorStop(0.55, 'rgba(42, 56, 46, 0.30)');
        gr.addColorStop(0.84, 'rgba(30, 44, 36, 0.24)');
        gr.addColorStop(1, 'rgba(58, 56, 44, 0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, cy, r * 0.92, 0, Math.PI * 2); g.fill();
        // Secondary organic capillary lobe
        const g2 = g.createRadialGradient(cx + 9, cy - 7, 1, cx + 9, cy - 7, r * 0.62);
        g2.addColorStop(0, 'rgba(32, 46, 38, 0.32)');
        g2.addColorStop(1, 'rgba(32, 46, 38, 0)');
        g.fillStyle = g2;
        g.beginPath(); g.arc(cx + 9, cy - 7, r * 0.62, 0, Math.PI * 2); g.fill();
        // Faint Xuan-paper edge pooling ring
        g.strokeStyle = 'rgba(28, 40, 33, 0.22)';
        g.lineWidth = 1.4;
        g.beginPath(); g.arc(cx - 2, cy + 2, r * 0.78, 0, Math.PI * 2); g.stroke();
      }),
      // Ch 2: Warm archival sepia dust & tea-tinted paper breath
      study: bakeStamp((g, cx, cy, r) => {
        const gr = g.createRadialGradient(cx, cy, 2, cx, cy, r * 0.88);
        gr.addColorStop(0, 'rgba(136, 108, 72, 0.42)');
        gr.addColorStop(0.55, 'rgba(168, 138, 94, 0.18)');
        gr.addColorStop(1, 'rgba(168, 138, 94, 0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, cy, r * 0.88, 0, Math.PI * 2); g.fill();
      }),
      // Ch 3: Optical liquid-glass caustic ring (cyan-gold dispersion shoulder)
      prism: bakeStamp((g, cx, cy, r) => {
        const gr = g.createRadialGradient(cx, cy, r * 0.48, cx, cy, r * 0.94);
        gr.addColorStop(0, 'rgba(154, 214, 212, 0)');
        gr.addColorStop(0.62, 'rgba(154, 214, 212, 0.24)');
        gr.addColorStop(0.84, 'rgba(238, 214, 152, 0.38)');
        gr.addColorStop(1, 'rgba(238, 214, 152, 0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, cy, r * 0.94, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(235, 224, 186, 0.32)';
        g.lineWidth = 1.2;
        g.beginPath(); g.arc(cx, cy, r * 0.72, -0.9, 0.9); g.stroke();
      }),
      // Ch 4: Precision brass survey contour tick + starlight core
      topo: bakeStamp((g, cx, cy, r) => {
        const gr = g.createRadialGradient(cx, cy, 1, cx, cy, r * 0.65);
        gr.addColorStop(0, 'rgba(238, 218, 158, 0.48)');
        gr.addColorStop(1, 'rgba(238, 218, 158, 0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, cy, r * 0.65, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(230, 211, 156, 0.42)';
        g.lineWidth = 1.1;
        g.beginPath(); g.arc(cx, cy, r * 0.76, 0, Math.PI * 2); g.stroke();
        g.beginPath();
        g.moveTo(cx - r * 0.9, cy); g.lineTo(cx - r * 0.56, cy);
        g.moveTo(cx + r * 0.56, cy); g.lineTo(cx + r * 0.9, cy);
        g.moveTo(cx, cy - r * 0.9); g.lineTo(cx, cy - r * 0.56);
        g.moveTo(cx, cy + r * 0.56); g.lineTo(cx, cy + r * 0.9);
        g.stroke();
      }),
      // Ch 5: Dusk tea-house warm amber lantern wisp
      dusk: bakeStamp((g, cx, cy, r) => {
        const gr = g.createRadialGradient(cx, cy, 2, cx, cy, r * 0.9);
        gr.addColorStop(0, 'rgba(246, 198, 126, 0.52)');
        gr.addColorStop(0.5, 'rgba(218, 146, 86, 0.22)');
        gr.addColorStop(1, 'rgba(180, 112, 64, 0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, cy, r * 0.9, 0, Math.PI * 2); g.fill();
      }),
      // Pavilion Spring: Soft Sakura pink mist
      spring: bakeStamp((g, cx, cy, r) => {
        const gr = g.createRadialGradient(cx, cy, 2, cx, cy, r * 0.9);
        gr.addColorStop(0, 'rgba(248, 202, 218, 0.56)');
        gr.addColorStop(0.55, 'rgba(232, 166, 192, 0.22)');
        gr.addColorStop(1, 'rgba(232, 166, 192, 0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, cy, r * 0.9, 0, Math.PI * 2); g.fill();
      }),
      // Pavilion Winter: Crisp moonlit frost shimmer
      winter: bakeStamp((g, cx, cy, r) => {
        const gr = g.createRadialGradient(cx, cy, 2, cx, cy, r * 0.88);
        gr.addColorStop(0, 'rgba(226, 240, 252, 0.58)');
        gr.addColorStop(0.5, 'rgba(162, 196, 224, 0.22)');
        gr.addColorStop(1, 'rgba(162, 196, 224, 0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, cy, r * 0.88, 0, Math.PI * 2); g.fill();
      }),
    };
  }

  // Scene parameter presets: tailored drift, spread, spark tint & ring stroke per scene
  const SCENE_SPECS = {
    forest: { sprite: 'forest', baseAlpha: 0.22, rMin: 18, rMax: 40, driftY: -10, life: 1.25, spark: 'rgba(216,238,210,', ring: 'rgba(196,228,208,' },
    ink:    { sprite: 'ink',    baseAlpha: 0.22, rMin: 16, rMax: 42, driftY: 4,   life: 1.55, spark: 'rgba(30,42,34,',    ring: 'rgba(32,44,36,' },
    study:  { sprite: 'study',  baseAlpha: 0.17, rMin: 14, rMax: 30, driftY: -5,  life: 1.15, spark: 'rgba(138,108,74,',  ring: 'rgba(138,108,74,' },
    prism:  { sprite: 'prism',  baseAlpha: 0.26, rMin: 14, rMax: 34, driftY: 0,   life: 0.95, spark: 'rgba(176,226,222,', ring: 'rgba(176,226,222,' },
    topo:   { sprite: 'topo',   baseAlpha: 0.24, rMin: 14, rMax: 28, driftY: -3,  life: 1.00, spark: 'rgba(234,214,158,', ring: 'rgba(234,214,158,' },
    dusk:   { sprite: 'dusk',   baseAlpha: 0.22, rMin: 16, rMax: 36, driftY: -14, life: 1.35, spark: 'rgba(248,204,132,', ring: 'rgba(244,196,126,' },
    spring: { sprite: 'spring', baseAlpha: 0.24, rMin: 16, rMax: 34, driftY: 7,   life: 1.35, spark: 'rgba(248,198,216,', ring: 'rgba(248,198,216,' },
    winter: { sprite: 'winter', baseAlpha: 0.24, rMin: 14, rMax: 30, driftY: 11,  life: 1.25, spark: 'rgba(224,240,255,', ring: 'rgba(208,228,248,' },
  };

  // Detect active scene under cursor cleanly without layout thrashing
  const CHAPTER_MAP = [
    { id: 'top',     scene: 'forest' },
    { id: 'about',   scene: 'ink' },
    { id: 'notes',   scene: 'study' },
    { id: 'tools',   scene: 'prism' },
    { id: 'atlas',   scene: 'topo' },
    { id: 'connect', scene: 'dusk' },
  ];

  // Interactive / readable surfaces where cursor wash attenuates to stay 100% unobtrusive
  const QUIET_ZONE_SELECTOR =
    'p, li, a, button, input, label, select, textarea, .floating-dock-bar, .pav-bar, .pav-rail, .folio-paper-panel, .craft-showcase-ledger, .observatory-ledger, .pav-card, .lab-stage, dialog[open]';

  function detectPavilionScene() {
    if (!document.body.classList.contains('intro-ready')) return 'ink';
    const activeSeason = document.querySelector('#pav-seasons button[aria-pressed="true"]')?.dataset.season || 'fall';
    if (activeSeason === 'spring') return 'spring';
    if (activeSeason === 'summer') return 'forest';
    if (activeSeason === 'winter') return 'winter';
    return 'dusk'; // Autumn warm amber/maple atmosphere
  }

  function detectSceneAt(y) {
    if (document.getElementById('pavilion-canvas')) return detectPavilionScene();
    for (let i = 0; i < CHAPTER_MAP.length; i++) {
      const el = document.getElementById(CHAPTER_MAP[i].id);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (y >= r.top && y <= r.bottom) return CHAPTER_MAP[i].scene;
    }
    return 'forest';
  }

  function inferHeadingScene(el) {
    if (el.closest('.pav-card')) return 'pav';
    const sec = el.closest('section[id]');
    if (!sec) return 'ink';
    const hit = CHAPTER_MAP.find((c) => c.id === sec.id);
    return hit ? hit.scene : 'ink';
  }

  function createInkCanvas() {
    let canvas = document.getElementById('ink-cursor-canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'ink-cursor-canvas';
      canvas.className = 'ink-cursor-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
    }
    return canvas;
  }

  function init() {
    const canvas = createInkCanvas();
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const sprites = createSpriteBank();
    const MAX_STAMPS = 34;
    const MAX_SPARKS = 24;
    const MAX_RINGS = 5;

    let vw = 0, vh = 0, dpr = 1;
    let raf = 0;
    let lastMs = 0;

    // Preallocated fixed pools (zero per-frame GC allocation)
    const stamps = Array.from({ length: MAX_STAMPS }, () => ({
      alive: false, x: 0, y: 0, vx: 0, vy: 0,
      r0: 8, rMax: 28, age: 0, life: 1.2,
      alpha: 0.2, angle: 0, stretch: 1, sprite: 'ink',
    }));
    let stampCur = 0;

    const sparks = Array.from({ length: MAX_SPARKS }, () => ({
      alive: false, x: 0, y: 0, vx: 0, vy: 0,
      r: 1.6, age: 0, life: 0.65, alpha: 0.4, color: 'rgba(30,42,34,',
    }));
    let sparkCur = 0;

    const rings = Array.from({ length: MAX_RINGS }, () => ({
      alive: false, x: 0, y: 0, rMax: 44, age: 0, life: 0.68, color: 'rgba(32,44,36,',
    }));
    let ringCur = 0;

    const ptr = {
      active: false,
      x: -999, y: -999,
      sx: -999, sy: -999,
      prevX: null, prevY: null,
      vx: 0, vy: 0,
      carry: 0,
      scene: 'forest',
      quietMul: 1,       // 1.0 in open scenery, 0.26 over readable prose/controls
      lastMoveMs: 0,
      lastSceneCheckMs: 0,
      dragging: false,
    };

    function resize() {
      vw = window.innerWidth || 1280;
      vh = window.innerHeight || 800;
      // Cap ambient cursor canvas at 1.5x DPR (visually identical soft wash, ~44% less fill-rate!)
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rectsDirty = true;
    }

    function spawnStamp(x, y, dx, dy, dist, sceneKey, quietMul) {
      // Over dense reading/control zones, skip extra blot buildup when moving gently
      if (quietMul < 0.4 && rand() < 0.45) return;
      const spec = SCENE_SPECS[sceneKey] || SCENE_SPECS.forest;
      const s = stamps[stampCur];
      stampCur = (stampCur + 1) % MAX_STAMPS;
      const slow = 1 - Math.min(1, dist / 32);
      const sizeMul = quietMul < 0.5 ? 0.62 : 1.0;
      s.alive = true;
      s.x = x + (rand() - 0.5) * 3;
      s.y = y + (rand() - 0.5) * 3;
      s.vx = dx * 0.24 + (rand() - 0.5) * 4;
      s.vy = dy * 0.24 + spec.driftY + (rand() - 0.5) * 4;
      s.r0 = (spec.rMin * 0.45 + slow * 4) * sizeMul;
      s.rMax = (spec.rMin + (spec.rMax - spec.rMin) * (0.45 + slow * 0.55)) * sizeMul;
      s.age = 0;
      s.life = spec.life * (0.82 + rand() * 0.32);
      s.alpha = spec.baseAlpha * (0.75 + slow * 0.35) * quietMul;
      s.angle = sceneKey === 'topo' ? 0 : (Math.atan2(dy, dx) || rand() * Math.PI * 2);
      s.stretch = sceneKey === 'ink' || sceneKey === 'prism' ? 1 + Math.min(0.42, dist * 0.012) : 1;
      s.sprite = spec.sprite;
    }

    function spawnSpark(x, y, dx, dy, sceneKey, quietMul) {
      if (quietMul < 0.4) return;
      const spec = SCENE_SPECS[sceneKey] || SCENE_SPECS.forest;
      const f = sparks[sparkCur];
      sparkCur = (sparkCur + 1) % MAX_SPARKS;
      const ang = Math.atan2(dy, dx) + (rand() - 0.5) * 1.1;
      const push = 16 + Math.min(48, Math.hypot(dx, dy) * 1.1) * (0.4 + rand() * 0.7);
      f.alive = true;
      f.x = x + (rand() - 0.5) * 5;
      f.y = y + (rand() - 0.5) * 5;
      f.vx = Math.cos(ang) * push;
      f.vy = Math.sin(ang) * push + spec.driftY * 0.6;
      f.r = 1.0 + rand() * 1.7;
      f.age = 0;
      f.life = 0.48 + rand() * 0.38;
      f.alpha = 0.36 * quietMul;
      f.color = spec.spark;
    }

    function spawnRing(x, y, sceneKey, quietMul) {
      const spec = SCENE_SPECS[sceneKey] || SCENE_SPECS.forest;
      const r = rings[ringCur];
      ringCur = (ringCur + 1) % MAX_RINGS;
      r.alive = true;
      r.x = x;
      r.y = y;
      r.rMax = quietMul < 0.5 ? 26 : 46;
      r.age = 0;
      r.life = 0.65;
      r.color = spec.ring;
    }

    // ═════════════════════════════════════════════════════════════════════
    // SCENE-ADAPTIVE INTERACTIVE HEADING TYPOGRAPHY (NO CLIPPING / NO JITTER)
    // ═════════════════════════════════════════════════════════════════════
    const HEADING_QUERY =
      '#about-heading, #notes-heading, #tools-heading, #atlas-heading, #connect-heading, #folio-title, #about-prose h3, .pav-card h1, .pav-card h2';

    const headingEntries = [];
    let rectsDirty = true;

    function splitElementToGlyphs(targetEl) {
      const words = targetEl.querySelectorAll('.word');
      if (words.length > 0) {
        words.forEach((wordEl) => {
          if (wordEl.dataset.glyphSplit === '1') return;
          const text = wordEl.textContent || '';
          const frag = document.createDocumentFragment();
          for (const ch of [...text]) {
            if (!ch.trim()) {
              frag.appendChild(document.createTextNode(ch));
              continue;
            }
            const span = document.createElement('span');
            span.className = 'ink-glyph';
            span.textContent = ch;
            frag.appendChild(span);
          }
          wordEl.textContent = '';
          wordEl.appendChild(frag);
          wordEl.dataset.glyphSplit = '1';
        });
      } else {
        if (targetEl.dataset.glyphSplit === '1') return;
        const raw = targetEl.textContent || '';
        if (!raw.trim()) return;
        if (!targetEl.getAttribute('aria-label')) {
          targetEl.setAttribute('aria-label', raw.trim());
        }
        const nodes = [...targetEl.childNodes];
        const frag = document.createDocumentFragment();
        for (const node of nodes) {
          if (node.nodeType === Node.TEXT_NODE) {
            for (const ch of [...(node.textContent || '')]) {
              if (!ch.trim()) {
                frag.appendChild(document.createTextNode(ch));
                continue;
              }
              const span = document.createElement('span');
              span.className = 'ink-glyph';
              span.setAttribute('aria-hidden', 'true');
              span.textContent = ch;
              frag.appendChild(span);
            }
          } else {
            frag.appendChild(node.cloneNode(true));
          }
        }
        targetEl.textContent = '';
        targetEl.appendChild(frag);
        targetEl.dataset.glyphSplit = '1';
      }
      targetEl.classList.add('ink-interactive-heading');
    }

    function syncPavilionHeadingSeason() {
      if (!document.getElementById('pavilion-canvas')) return;
      const sc = detectPavilionScene();
      for (let i = 0; i < headingEntries.length; i++) {
        if (headingEntries[i].isPav) {
          headingEntries[i].scene = sc;
          headingEntries[i].el.dataset.inkScene = sc;
        }
      }
    }

    function collectHeadings() {
      headingEntries.length = 0;
      const found = document.querySelectorAll(HEADING_QUERY);
      found.forEach((el) => {
        if (!el.textContent.trim()) return;
        splitElementToGlyphs(el);
        const rawScene = inferHeadingScene(el);
        const isPav = rawScene === 'pav';
        const scene = isPav ? detectPavilionScene() : rawScene;
        el.dataset.inkScene = scene;
        const isLight =
          !el.classList.contains('on-dark') &&
          (!!el.closest('.ink-scroll-chapter') || !!el.closest('.folio-paper-panel'));
        el.classList.toggle('is-light-ink', isLight);
        el.classList.toggle('is-dark-ink', !isLight);

        const spans = [...el.querySelectorAll('.ink-glyph')];
        if (!spans.length) return;
        headingEntries.push({
          el,
          isPav,
          scene,
          rect: null,
          hx: 0, hy: 0,
          glyphs: spans.map((sp, idx) => ({
            el: sp,
            idx,
            cx: 0, cy: 0,
            x: 0, y: 0, rot: 0, sc: 1, wet: 0,
            vx: 0, vy: 0, vrot: 0,
            active: false,
            wetClass: false,
          })),
        });
      });
      rectsDirty = true;
    }

    const heroBrushImg = document.querySelector('#hero-heading .hero-brush-img');
    const heroState = { rx: 0, ry: 0, tx: 0, ty: 0 };
    let heroBrushRect = null;

    function measureVisibleRects() {
      rectsDirty = false;
      heroBrushRect = heroBrushImg ? heroBrushImg.getBoundingClientRect() : null;
      for (let i = 0; i < headingEntries.length; i++) {
        const entry = headingEntries[i];
        const hr = entry.el.getBoundingClientRect();
        entry.rect = hr;
        if (hr.bottom < -160 || hr.top > vh + 160 || hr.width === 0) continue;
        for (let j = 0; j < entry.glyphs.length; j++) {
          const g = entry.glyphs[j];
          const gr = g.el.getBoundingClientRect();
          g.cx = gr.left + gr.width * 0.5 - g.x;
          g.cy = gr.top + gr.height * 0.5 - g.y;
        }
      }
    }

    function resetAllHeadings() {
      for (let i = 0; i < headingEntries.length; i++) {
        const entry = headingEntries[i];
        entry.hx = entry.hy = 0;
        entry.el.style.removeProperty('--head-x');
        entry.el.style.removeProperty('--head-y');
        for (let j = 0; j < entry.glyphs.length; j++) {
          const g = entry.glyphs[j];
          g.x = g.y = g.rot = g.vx = g.vy = g.vrot = g.wet = 0;
          g.sc = 1;
          if (g.active || g.wetClass) {
            g.active = false;
            g.wetClass = false;
            g.el.style.transform = '';
            g.el.classList.remove('is-wet');
          }
        }
      }
      if (heroBrushImg) {
        heroState.rx = heroState.ry = heroState.tx = heroState.ty = 0;
        heroBrushImg.style.transform = '';
      }
    }

    function clearCanvasAndPools() {
      for (let i = 0; i < MAX_STAMPS; i++) stamps[i].alive = false;
      for (let i = 0; i < MAX_SPARKS; i++) sparks[i].alive = false;
      for (let i = 0; i < MAX_RINGS; i++) rings[i].alive = false;
      ctx.clearRect(0, 0, vw, vh);
    }

    // ── Scene-Specific Per-Glyph Target Kinematics (Restrained & Legible) ──
    function computeGlyphTarget(scene, g, dx, dy, dist, fall, vx, vy) {
      const invD = dist > 1 ? 1 / dist : 0;
      const wakeX = Math.max(-5, Math.min(5, vx * 0.08));
      const wakeY = Math.max(-4, Math.min(4, vy * 0.06));
      switch (scene) {
        case 'ink':
          // Wet Xuan-paper absorption: subtle grounded downward soak + calm brush tilt
          return {
            tx: wakeX * 0.55 * fall,
            ty: (2.2 + wakeY * 0.45) * fall,
            trot: (Math.max(-2.6, Math.min(2.6, vx * 0.05))) * fall,
            tsc: 1 + 0.045 * fall,
          };
        case 'study':
          // Page-turning breeze: soft horizontal drift along brush wind
          return {
            tx: (wakeX * 0.85 + dx * invD * 2.2) * fall,
            ty: (-2.8 + Math.sin(g.idx * 0.7) * 1.4) * fall,
            trot: (dx * invD * 2.4 + wakeX * 0.35) * fall,
            tsc: 1 + 0.032 * fall,
          };
        case 'prism':
          // Optical glass refraction: crisp lateral lens shift away from cursor center
          return {
            tx: (dx * invD * 4.8) * fall,
            ty: (dy * invD * 2.8) * fall,
            trot: (dx * invD * 2.2) * fall,
            tsc: 1 + 0.055 * fall,
          };
        case 'topo':
          // Topographic elevation contour: disciplined vertical lift like contour steps
          return {
            tx: 0,
            ty: (-5.2 * fall),
            trot: 0,
            tsc: 1 + 0.035 * fall,
          };
        case 'spring':
          // Spring sakura breeze: buoyant gentle petal lift & sway
          return {
            tx: (wakeX * 0.8 + Math.cos(g.idx) * 1.6) * fall,
            ty: (-4.2) * fall,
            trot: (dx * invD * 3.0) * fall,
            tsc: 1 + 0.042 * fall,
          };
        case 'winter':
          // Crisp quiet winter frost: minimal crystalline vertical shimmer
          return {
            tx: 0,
            ty: (-2.6) * fall,
            trot: 0,
            tsc: 1 + 0.03 * fall,
          };
        default: // 'dusk' & 'forest'
          // Warm ascending lantern/mist buoyancy
          return {
            tx: (wakeX * 0.6 + dx * invD * 2.4) * fall,
            ty: (-4.4 + wakeY * 0.4) * fall,
            trot: (dx * invD * 2.4) * fall,
            tsc: 1 + 0.045 * fall,
          };
      }
    }

    // ── Unified 120Hz-Ready Frame Loop (Zero Gradient Allocations, Auto-Sleeps) ──
    function tick(now) {
      raf = 0;
      if (document.hidden || isBlocked()) {
        clearCanvasAndPools();
        resetAllHeadings();
        lastMs = 0;
        return;
      }

      const dt = lastMs ? Math.min(0.034, (now - lastMs) / 1000) : 0.016;
      lastMs = now;
      if (rectsDirty) measureVisibleRects();

      let keepAlive = false;
      ctx.clearRect(0, 0, vw, vh);

      if (ptr.active) {
        if (ptr.sx < -500) { ptr.sx = ptr.x; ptr.sy = ptr.y; }
        const bk = 1 - Math.exp(-dt * 22);
        ptr.sx += (ptr.x - ptr.sx) * bk;
        ptr.sy += (ptr.y - ptr.sy) * bk;
        if (Math.hypot(ptr.x - ptr.sx, ptr.y - ptr.sy) > 0.35) keepAlive = true;
      }

      const vDecay = Math.exp(-dt * 13);
      ptr.vx *= vDecay;
      ptr.vy *= vDecay;

      // 1. Draw Pre-Baked Scene Stamps (GPU-fast drawImage, zero gradient allocations!)
      for (let i = 0; i < MAX_STAMPS; i++) {
        const s = stamps[i];
        if (!s.alive) continue;
        s.age += dt;
        if (s.age >= s.life) { s.alive = false; continue; }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.exp(-dt * 4.0);
        s.vy *= Math.exp(-dt * 3.6);

        const u = s.age / s.life;
        const spread = 1 - Math.pow(1 - u, 2.5);
        const fade = Math.sin(Math.min(1, u * 5.2) * Math.PI * 0.5) * Math.pow(1 - u, 1.5);
        const a = s.alpha * fade;
        if (a > 0.004) {
          const r = s.r0 + (s.rMax - s.r0) * spread;
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(s.x, s.y);
          if (s.angle) ctx.rotate(s.angle);
          if (s.stretch !== 1) ctx.scale(s.stretch, 1 / Math.sqrt(s.stretch));
          ctx.drawImage(sprites[s.sprite], -r, -r, r * 2, r * 2);
          ctx.restore();
        }
        keepAlive = true;
      }

      // 2. Scene Micro-Sparks (flying ink dots / sunlit spores / refraction glints / star sparks / snow)
      for (let i = 0; i < MAX_SPARKS; i++) {
        const f = sparks[i];
        if (!f.alive) continue;
        f.age += dt;
        if (f.age >= f.life) { f.alive = false; continue; }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= Math.exp(-dt * 4.8);
        f.vy *= Math.exp(-dt * 4.4);
        const a = f.alpha * Math.pow(1 - f.age / f.life, 1.45);
        if (a > 0.008) {
          ctx.fillStyle = `${f.color}${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        keepAlive = true;
      }

      // 3. Click Accent Rings
      for (let i = 0; i < MAX_RINGS; i++) {
        const rg = rings[i];
        if (!rg.alive) continue;
        rg.age += dt;
        if (rg.age >= rg.life) { rg.alive = false; continue; }
        const u = rg.age / rg.life;
        const r = 6 + rg.rMax * (1 - Math.pow(1 - u, 2.4));
        const a = (1 - u) * (1 - u) * 0.28;
        ctx.strokeStyle = `${rg.color}${a.toFixed(3)})`;
        ctx.lineWidth = 1.6 * (1 - u) + 0.5;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, r, 0, Math.PI * 2);
        ctx.stroke();
        keepAlive = true;
      }

      // 4. Scene-Specific Heading Kinetics (pauses gracefully during drag or text selection)
      const hasSelection = !!(window.getSelection && window.getSelection().toString());
      const allowGlyphs = ptr.active && !ptr.dragging && !hasSelection;
      const radius = 168;
      const radiusSq = radius * radius;
      const springK = 150;
      const damp = 16.5;

      for (let i = 0; i < headingEntries.length; i++) {
        const entry = headingEntries[i];
        const hr = entry.rect;
        if (!hr || hr.bottom < -120 || hr.top > vh + 120 || hr.width === 0) continue;

        // Subtle global atmospheric heading drift (max +-3.2px, zero readability impact)
        let targetHx = 0, targetHy = 0;
        if (allowGlyphs) {
          const hcx = hr.left + hr.width * 0.5;
          const hcy = hr.top + hr.height * 0.5;
          const nx = Math.max(-1, Math.min(1, (ptr.sx - hcx) / Math.max(280, vw * 0.55)));
          const ny = Math.max(-1, Math.min(1, (ptr.sy - hcy) / Math.max(240, vh * 0.55)));
          targetHx = nx * 3.2;
          targetHy = ny * 2.0;
        }
        const hk = 1 - Math.exp(-dt * 6.0);
        entry.hx += (targetHx - entry.hx) * hk;
        entry.hy += (targetHy - entry.hy) * hk;
        if (Math.abs(entry.hx) > 0.03 || Math.abs(entry.hy) > 0.03) {
          entry.el.style.setProperty('--head-x', entry.hx.toFixed(2) + 'px');
          entry.el.style.setProperty('--head-y', entry.hy.toFixed(2) + 'px');
          if (Math.abs(targetHx - entry.hx) > 0.04 || Math.abs(targetHy - entry.hy) > 0.04) keepAlive = true;
        }

        const nearBox =
          allowGlyphs &&
          ptr.sx >= hr.left - radius &&
          ptr.sx <= hr.right + radius &&
          ptr.sy >= hr.top - radius &&
          ptr.sy <= hr.bottom + radius;

        for (let j = 0; j < entry.glyphs.length; j++) {
          const g = entry.glyphs[j];
          let tx = 0, ty = 0, trot = 0, tsc = 1, wetHit = 0;

          if (nearBox) {
            const dx = g.cx - ptr.sx;
            const dy = g.cy - ptr.sy;
            const dSq = dx * dx + dy * dy;
            if (dSq < radiusSq) {
              const dist = Math.sqrt(dSq);
              const fall = Math.exp(-dSq / (radiusSq * 0.27));
              const kOut = computeGlyphTarget(entry.scene, g, dx, dy, dist, fall, ptr.vx, ptr.vy);
              tx = kOut.tx; ty = kOut.ty; trot = kOut.trot; tsc = kOut.tsc;
              wetHit = Math.min(1, fall * 1.35);
            }
          }

          g.vx += ((tx - g.x) * springK - g.vx * damp) * dt;
          g.vy += ((ty - g.y) * springK - g.vy * damp) * dt;
          g.vrot += ((trot - g.rot) * springK - g.vrot * damp) * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          g.rot += g.vrot * dt;
          g.sc += (tsc - g.sc) * (1 - Math.exp(-dt * 14));

          if (wetHit > g.wet) {
            g.wet += (wetHit - g.wet) * (1 - Math.exp(-dt * 20));
          } else {
            g.wet *= Math.exp(-dt * 2.4);
            if (g.wet < 0.01) g.wet = 0;
          }

          const wantWet = g.wet > 0.14;
          if (wantWet !== g.wetClass) {
            g.wetClass = wantWet;
            g.el.classList.toggle('is-wet', wantWet);
          }

          const moving =
            Math.abs(g.x) > 0.04 || Math.abs(g.y) > 0.04 ||
            Math.abs(g.rot) > 0.04 || Math.abs(g.sc - 1) > 0.002 ||
            Math.abs(g.vx) > 0.12 || Math.abs(g.vy) > 0.12 ||
            g.wet > 0.01;

          if (moving) {
            g.active = true;
            g.el.style.transform = `translate3d(${g.x.toFixed(2)}px, ${g.y.toFixed(2)}px, 0) rotate(${g.rot.toFixed(2)}deg) scale(${g.sc.toFixed(3)})`;
            keepAlive = true;
          } else if (g.active) {
            g.active = false;
            g.x = g.y = g.rot = g.vx = g.vy = g.vrot = g.wet = 0;
            g.sc = 1;
            g.el.style.transform = '';
            if (g.wetClass) {
              g.wetClass = false;
              g.el.classList.remove('is-wet');
            }
          }
        }
      }

      // 5. Hero Brush Calligraphy Image Gentle 3D Perspective Tilt (uses cached rect — zero forced reflow!)
      if (heroBrushImg && heroBrushRect) {
        const br = heroBrushRect;
        if (br.bottom > 0 && br.top < vh) {
          let trx = 0, tryy = 0, ttx = 0, tty = 0;
          if (allowGlyphs) {
            const cx = br.left + br.width * 0.5;
            const cy = br.top + br.height * 0.5;
            const nx = Math.max(-1, Math.min(1, (ptr.sx - cx) / Math.max(260, vw * 0.5)));
            const ny = Math.max(-1, Math.min(1, (ptr.sy - cy) / Math.max(220, vh * 0.5)));
            trx = -ny * 3.8;
            tryy = nx * 4.6;
            ttx = nx * 5.5;
            tty = ny * 3.5;
          }
          const k = 1 - Math.exp(-dt * 8.0);
          heroState.rx += (trx - heroState.rx) * k;
          heroState.ry += (tryy - heroState.ry) * k;
          heroState.tx += (ttx - heroState.tx) * k;
          heroState.ty += (tty - heroState.ty) * k;
          if (Math.abs(heroState.tx) > 0.03 || Math.abs(heroState.ty) > 0.03) {
            heroBrushImg.style.transform =
              `perspective(920px) translate3d(${heroState.tx.toFixed(2)}px, ${heroState.ty.toFixed(2)}px, 0) rotateX(${heroState.rx.toFixed(2)}deg) rotateY(${heroState.ry.toFixed(2)}deg)`;
            if (Math.abs(ttx - heroState.tx) > 0.04 || Math.abs(tty - heroState.ty) > 0.04) keepAlive = true;
          }
        }
      }

      if (keepAlive) raf = requestAnimationFrame(tick);
      else lastMs = 0;
    }

    function wake() {
      if (!raf && !document.hidden && !isBlocked()) {
        raf = requestAnimationFrame(tick);
      }
    }

    // ── Pointer & Lifecycle Listeners ──
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || isBlocked()) return;
      const now = performance.now();
      const x = e.clientX;
      const y = e.clientY;
      const stale = ptr.prevX === null || now - ptr.lastMoveMs > 180;

      ptr.active = true;
      ptr.dragging = e.buttons > 0;
      ptr.x = x;
      ptr.y = y;
      ptr.lastMoveMs = now;

      // Quiet attenuation over readable copy / interactive controls so text is NEVER obscured
      const inQuietZone = !!(e.target && e.target.closest && e.target.closest(QUIET_ZONE_SELECTOR));
      ptr.quietMul = inQuietZone ? 0.25 : 1.0;

      // Throttle scene detection to ~80ms (zero unnecessary layout scans)
      if (now - ptr.lastSceneCheckMs > 80) {
        ptr.lastSceneCheckMs = now;
        ptr.scene = detectSceneAt(y);
      }

      if (stale) {
        ptr.prevX = x;
        ptr.prevY = y;
        ptr.carry = 0;
      }

      const dx = x - ptr.prevX;
      const dy = y - ptr.prevY;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.6 && !ptr.dragging) {
        ptr.vx = ptr.vx * 0.55 + dx * 2.8;
        ptr.vy = ptr.vy * 0.55 + dy * 2.8;

        const stepPx = Math.max(18, Math.min(34, 20 + dist * 0.22));
        let traveled = stepPx - ptr.carry;
        let spawned = 0;
        while (traveled <= dist && spawned < 2) {
          const t = traveled / dist;
          const bx = ptr.prevX + dx * t;
          const by = ptr.prevY + dy * t;
          spawnStamp(bx, by, dx * 2.4, dy * 2.4, dist, ptr.scene, ptr.quietMul);
          if (dist > 14 && rand() < 0.48) {
            spawnSpark(bx, by, dx * 2.2, dy * 2.2, ptr.scene, ptr.quietMul);
          }
          traveled += stepPx;
          spawned++;
        }
        ptr.carry = Math.max(0, dist - (traveled - stepPx));
        ptr.prevX = x;
        ptr.prevY = y;
      } else if (ptr.dragging) {
        ptr.prevX = x;
        ptr.prevY = y;
      }

      wake();
    }, { passive: true });

    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button !== 0 || isBlocked()) return;
      ptr.dragging = true;
      // Never stamp ripples directly on form inputs or buttons (keeps UI crisp & distraction-free)
      if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, .lab-stage')) return;
      const sc = detectSceneAt(e.clientY);
      const quiet = !!(e.target && e.target.closest && e.target.closest(QUIET_ZONE_SELECTOR));
      const mul = quiet ? 0.35 : 1.0;
      spawnRing(e.clientX, e.clientY, sc, mul);
      spawnStamp(e.clientX, e.clientY, 0, 0, 2, sc, mul);
      wake();
    }, { passive: true });

    document.addEventListener('pointerup', () => { ptr.dragging = false; }, { passive: true });

    function onLeave() {
      ptr.active = false;
      ptr.dragging = false;
      ptr.prevX = ptr.prevY = null;
      wake();
    }
    window.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', () => {
      rectsDirty = true;
      ptr.lastSceneCheckMs = 0;
    }, { passive: true });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        lastMs = 0;
      } else if (!isBlocked()) {
        rectsDirty = true;
        wake();
      }
    });

    // Observe dynamic headings & Pavilion season switches
    const dynObserver = new MutationObserver(() => {
      if (isBlocked()) return;
      collectHeadings();
    });
    for (const id of ['folio-title', 'about-prose']) {
      const node = document.getElementById(id);
      if (node) dynObserver.observe(node, { childList: true, subtree: false });
    }
    document.getElementById('pav-seasons')?.addEventListener('click', () => {
      ptr.lastSceneCheckMs = 0;
      requestAnimationFrame(syncPavilionHeadingSeason);
    });
    document.getElementById('pav-motion')?.addEventListener('click', () => {
      requestAnimationFrame(sync);
    });

    function sync() {
      if (isBlocked()) {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        clearCanvasAndPools();
        resetAllHeadings();
      } else {
        collectHeadings();
        syncPavilionHeadingSeason();
        wake();
      }
    }

    reducedMotion.addEventListener('change', sync);

    resize();
    if (!isBlocked()) collectHeadings();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { rectsDirty = true; });
    }

    window.GardenInkCursorSync = sync;
    window.GardenInkCursorRefresh = () => { if (!isBlocked()) collectHeadings(); };
    window.GardenInkCursorState = () => ({ scene: ptr.scene, quietMul: ptr.quietMul, headings: headingEntries.length });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(init));
  } else {
    requestAnimationFrame(init);
  }

  window.GardenInkCursor = { init };
})();
