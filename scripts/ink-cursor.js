/**
 * Global Sumi Watercolor Ink-Bleed Cursor + Interactive Ink-Wake Typography Field
 * Works across both index.html (all 6 chapters + dynamic tabs/folios) and pavilion.html:
 *   1. Full-viewport pointer-transparent 2D Canvas ink-bloom engine (auto-adapts between
 *      dark sumi capillary wash on light Xuan paper & gilded pine-mist ink on dark scenes).
 *   2. Global pointer-reactive typography: every major chapter heading responds smoothly
 *      to pointer movement with atmospheric parallax, brush-wake buoyancy, velocity tilt,
 *      and lingering wet-ink bleed halos (plus 3D brush lean on Hero calligraphy title).
 * Zero dependencies, preallocated ring pools, auto-sleeps at rest, honors motion-paused
 * and prefers-reduced-motion, and disables cleanly on coarse/touch-only pointers.
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  function isMotionBlocked() {
    return (
      reducedMotion.matches ||
      document.documentElement.classList.contains('motion-paused') ||
      !finePointer.matches
    );
  }

  function isPavilionPaused() {
    const btn = document.getElementById('pav-motion');
    return !!btn && btn.textContent.trim() === '动';
  }

  function isBlocked() {
    return isMotionBlocked() || isPavilionPaused();
  }

  // Deterministic lightweight PRNG (zero allocations, organic brush randomness)
  let rngState = 73856093;
  function rand() {
    rngState = (Math.imul(1664525, rngState) + 1013904223) >>> 0;
    return rngState / 4294967296;
  }

  // ── Detect whether viewport point (x, y) sits over a Light Washi Paper surface ──
  const LIGHT_SELECTORS = '.ink-scroll-chapter, .folio-paper-panel, .note-dialog[open]';
  function isOverLightPaper(x, y) {
    // Pavilion page is dark atmospheric 3D except Act 1 floorplan
    if (document.getElementById('pavilion-canvas')) {
      return !document.body.classList.contains('intro-ready');
    }
    const dlg = document.querySelector('dialog[open]');
    if (dlg) {
      return dlg.id === 'note-dialog';
    }
    const els = document.querySelectorAll(LIGHT_SELECTORS);
    for (let i = 0; i < els.length; i++) {
      const r = els[i].getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        return true;
      }
    }
    return false;
  }

  function isHeadingLight(el) {
    if (!el) return false;
    if (el.classList.contains('on-dark') || el.classList.contains('dusk-headline') || el.classList.contains('observatory-title')) {
      return false;
    }
    if (el.closest('.pav-card') || el.closest('.book-3d-dialog') || el.closest('.gallery-stage') || el.closest('.observatory-stage') || el.closest('.dusk-stage') || el.closest('.hero-stage')) {
      return false;
    }
    if (el.closest('.ink-scroll-chapter') || el.closest('.folio-paper-panel') || el.closest('.note-dialog')) {
      return true;
    }
    return false;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // 1. GLOBAL WATERCOLOR SUMI INK-BLEED CURSOR ENGINE
  // ═══════════════════════════════════════════════════════════════════════
  const MAX_BLOTS = 92;
  const MAX_FLICKS = 48;
  const MAX_RINGS = 10;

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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = 0, vh = 0, dpr = 1;
    let raf = 0;
    let lastMs = 0;

    // Preallocated ink blot, flying droplet, and click-stamp ripple pools
    const blots = Array.from({ length: MAX_BLOTS }, () => ({
      alive: false, x: 0, y: 0, vx: 0, vy: 0,
      r0: 6, rMax: 24, age: 0, life: 1.4,
      light: true, alpha: 0.25, angle: 0, stretch: 1,
      lobeA: 0, lobeB: 0, lobeC: 0,
    }));
    let blotCur = 0;

    const flicks = Array.from({ length: MAX_FLICKS }, () => ({
      alive: false, x: 0, y: 0, vx: 0, vy: 0,
      r: 2, age: 0, life: 0.75, light: true, alpha: 0.4,
    }));
    let flickCur = 0;

    const rings = Array.from({ length: MAX_RINGS }, () => ({
      alive: false, x: 0, y: 0, rMax: 60, age: 0, life: 0.85, light: true,
    }));
    let ringCur = 0;

    // Live pointer kinematics
    const ptr = {
      active: false,
      x: -999, y: -999,
      sx: -999, sy: -999, // smoothed brush tip
      prevX: null, prevY: null,
      vx: 0, vy: 0,
      speed: 0,
      carry: 0,
      light: false,
      lastMoveMs: 0,
    };

    function resize() {
      vw = window.innerWidth || 1280;
      vh = window.innerHeight || 800;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      markRectsDirty();
    }

    function spawnBlot(x, y, vx, vy, speed, light) {
      const b = blots[blotCur];
      blotCur = (blotCur + 1) % MAX_BLOTS;
      // Slow brush stroke pools deeper & wider; fast flick stays sleek & feathered
      const slowness = 1 - Math.min(1, speed / 34);
      const r0 = 5 + slowness * 6 + rand() * 3.5;
      const rMax = r0 + 14 + slowness * 22 + rand() * 11;
      b.alive = true;
      b.x = x + (rand() - 0.5) * 4;
      b.y = y + (rand() - 0.5) * 4;
      b.vx = vx * 0.08 + (rand() - 0.5) * 5;
      b.vy = vy * 0.08 + (rand() - 0.5) * 5 + (light ? 2.5 : -2.0);
      b.r0 = r0;
      b.rMax = rMax;
      b.age = 0;
      b.life = 1.15 + slowness * 0.65 + rand() * 0.4;
      b.light = light;
      b.alpha = light ? (0.17 + slowness * 0.14) : (0.15 + slowness * 0.12);
      b.angle = Math.atan2(vy, vx) || (rand() * Math.PI * 2);
      b.stretch = 1 + Math.min(0.68, speed * 0.016);
      b.lobeA = rand() * Math.PI * 2;
      b.lobeB = rand() * Math.PI * 2;
      b.lobeC = 0.22 + rand() * 0.24;
    }

    function spawnFlick(x, y, vx, vy, light) {
      const f = flicks[flickCur];
      flickCur = (flickCur + 1) % MAX_FLICKS;
      const spread = (rand() - 0.5) * 0.85;
      const spd = Math.hypot(vx, vy);
      const ang = Math.atan2(vy, vx) + spread;
      const push = Math.min(95, 22 + spd * 0.45) * (0.45 + rand() * 0.75);
      f.alive = true;
      f.x = x + (rand() - 0.5) * 6;
      f.y = y + (rand() - 0.5) * 6;
      f.vx = Math.cos(ang) * push;
      f.vy = Math.sin(ang) * push;
      f.r = 1.1 + rand() * 2.2;
      f.age = 0;
      f.life = 0.45 + rand() * 0.42;
      f.light = light;
      f.alpha = light ? (0.34 + rand() * 0.24) : (0.28 + rand() * 0.22);
    }

    function spawnRing(x, y, light) {
      const r = rings[ringCur];
      ringCur = (ringCur + 1) % MAX_RINGS;
      r.alive = true;
      r.x = x;
      r.y = y;
      r.rMax = 44 + rand() * 20;
      r.age = 0;
      r.life = 0.78;
      r.light = light;
    }

    // ═════════════════════════════════════════════════════════════════════
    // 2. GLOBAL MOUSE-REACTIVE HEADING TYPOGRAPHY ENGINE
    // ═════════════════════════════════════════════════════════════════════
    const HEADING_QUERY =
      '#about-heading, #notes-heading, #tools-heading, #atlas-heading, #connect-heading, #folio-title, #about-prose h3, .pav-card h1, .pav-card h2';

    const headingEntries = [];
    let rectsDirty = true;

    function markRectsDirty() {
      rectsDirty = true;
    }

    function splitElementToGlyphs(targetEl) {
      // If masked-reveal already split this heading into .word spans, split inside each .word!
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
        // Regular heading (folio title, prose subheading, pavilion card heading)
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

    function collectHeadings() {
      headingEntries.length = 0;
      const found = document.querySelectorAll(HEADING_QUERY);
      found.forEach((el) => {
        if (!el.textContent.trim()) return;
        splitElementToGlyphs(el);
        const light = isHeadingLight(el);
        el.classList.toggle('is-light-ink', light);
        el.classList.toggle('is-dark-ink', !light);
        const spans = [...el.querySelectorAll('.ink-glyph')];
        if (!spans.length) return;
        headingEntries.push({
          el,
          light,
          rect: null,
          hx: 0, hy: 0, // whole-heading subtle far-field atmospheric breath
          glyphs: spans.map((sp) => ({
            el: sp,
            cx: 0, cy: 0,
            x: 0, y: 0, rot: 0, sc: 1, wet: 0,
            vx: 0, vy: 0, vrot: 0,
            active: false,
          })),
        });
      });
      rectsDirty = true;
    }

    // Hero brush-calligraphy image title reactive tilt & wet sheen
    const heroBrushImg = document.querySelector('#hero-heading .hero-brush-img');
    const heroState = { rx: 0, ry: 0, tx: 0, ty: 0, glow: 0 };

    function measureVisibleRects() {
      rectsDirty = false;
      for (let i = 0; i < headingEntries.length; i++) {
        const entry = headingEntries[i];
        const hr = entry.el.getBoundingClientRect();
        entry.rect = hr;
        // Skip off-viewport headings to stay blazing fast
        if (hr.bottom < -240 || hr.top > vh + 240 || hr.width === 0) continue;
        for (let j = 0; j < entry.glyphs.length; j++) {
          const g = entry.glyphs[j];
          const gr = g.el.getBoundingClientRect();
          // Undo current glyph translation so anchor center stays rock-solid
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
          if (g.active) {
            g.active = false;
            g.el.style.transform = '';
            g.el.style.removeProperty('--ink-wet');
            g.el.classList.remove('is-wet');
          }
        }
      }
      if (heroBrushImg) {
        heroState.rx = heroState.ry = heroState.tx = heroState.ty = heroState.glow = 0;
        heroBrushImg.style.transform = '';
        heroBrushImg.style.removeProperty('--brush-glow');
      }
    }

    function clearCanvasAndPools() {
      for (let i = 0; i < MAX_BLOTS; i++) blots[i].alive = false;
      for (let i = 0; i < MAX_FLICKS; i++) flicks[i].alive = false;
      for (let i = 0; i < MAX_RINGS; i++) rings[i].alive = false;
      ctx.clearRect(0, 0, vw, vh);
    }

    // ── Draw One Organic Capillary Ink Blot ──
    function drawBlot(b) {
      const u = Math.min(1, b.age / b.life);
      // Fast initial Xuan-paper soak, long gentle evaporation
      const spread = 1 - Math.pow(1 - u, 2.7);
      const fade = Math.sin(Math.min(1, u * 5.5) * Math.PI * 0.5) * Math.pow(1 - u, 1.48);
      const alpha = b.alpha * fade;
      if (alpha <= 0.002) return;

      const r = b.r0 + (b.rMax - b.r0) * spread;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.scale(b.stretch, 1 / Math.sqrt(b.stretch));

      // Primary radial watercolor body with subtle capillary edge darkening
      const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
      if (b.light) {
        // Real wet sumi-e pine soot ink on warm Xuan paper
        grad.addColorStop(0, `rgba(22, 32, 26, ${(alpha * 0.92).toFixed(3)})`);
        grad.addColorStop(0.54, `rgba(38, 52, 44, ${(alpha * 0.62).toFixed(3)})`);
        grad.addColorStop(0.84, `rgba(30, 44, 36, ${(alpha * 0.44).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(62, 58, 44, 0)');
      } else {
        // Luminous gilded mist & celadon pine-smoke wash over dark chapters
        grad.addColorStop(0, `rgba(236, 214, 156, ${(alpha * 0.72).toFixed(3)})`);
        grad.addColorStop(0.48, `rgba(134, 184, 170, ${(alpha * 0.46).toFixed(3)})`);
        grad.addColorStop(0.84, `rgba(226, 198, 134, ${(alpha * 0.24).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(120, 168, 156, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Secondary offset watercolor feather lobe (breaks mechanical circle look!)
      const ox = Math.cos(b.lobeA) * r * b.lobeC;
      const oy = Math.sin(b.lobeA) * r * b.lobeC;
      const r2 = r * 0.72;
      const g2 = ctx.createRadialGradient(ox, oy, 0, ox, oy, r2);
      if (b.light) {
        g2.addColorStop(0, `rgba(32, 46, 38, ${(alpha * 0.56).toFixed(3)})`);
        g2.addColorStop(0.75, `rgba(54, 68, 56, ${(alpha * 0.26).toFixed(3)})`);
        g2.addColorStop(1, 'rgba(54, 68, 56, 0)');
      } else {
        g2.addColorStop(0, `rgba(164, 212, 198, ${(alpha * 0.42).toFixed(3)})`);
        g2.addColorStop(1, 'rgba(164, 212, 198, 0)');
      }
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(ox, oy, r2, 0, Math.PI * 2);
      ctx.fill();

      // Delicate Xuan-paper capillary rim line as ink spreads outward
      if (u > 0.1 && u < 0.85) {
        ctx.strokeStyle = b.light
          ? `rgba(28, 40, 33, ${(alpha * 0.34).toFixed(3)})`
          : `rgba(238, 216, 158, ${(alpha * 0.26).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(Math.cos(b.lobeB) * r * 0.08, Math.sin(b.lobeB) * r * 0.08, r * 0.86, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // ── Main Unified Frame Loop (Auto-Sleeps at Zero Idle Cost) ──
    function tick(now) {
      raf = 0;
      if (document.hidden || isBlocked()) {
        clearCanvasAndPools();
        resetAllHeadings();
        lastMs = 0;
        return;
      }

      const dt = lastMs ? Math.min(0.036, (now - lastMs) / 1000) : 0.016;
      lastMs = now;

      if (rectsDirty) measureVisibleRects();

      let keepAlive = false;

      // 1. Render Ink-Bleed Cursor Canvas
      ctx.clearRect(0, 0, vw, vh);

      // Smooth damped brush tip following cursor
      if (ptr.active) {
        if (ptr.sx < -500) { ptr.sx = ptr.x; ptr.sy = ptr.y; }
        const bk = 1 - Math.exp(-dt * 20);
        ptr.sx += (ptr.x - ptr.sx) * bk;
        ptr.sy += (ptr.y - ptr.sy) * bk;
        if (Math.hypot(ptr.x - ptr.sx, ptr.y - ptr.sy) > 0.35) keepAlive = true;
      }

      // Decay pointer velocity smoothly between moves
      const vDecay = Math.exp(-dt * 12);
      ptr.vx *= vDecay;
      ptr.vy *= vDecay;
      ptr.speed = Math.hypot(ptr.vx, ptr.vy);

      // Update & draw ink blots
      for (let i = 0; i < MAX_BLOTS; i++) {
        const b = blots[i];
        if (!b.alive) continue;
        b.age += dt;
        if (b.age >= b.life) { b.alive = false; continue; }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= Math.exp(-dt * 3.8);
        b.vy *= Math.exp(-dt * 3.8);
        drawBlot(b);
        keepAlive = true;
      }

      // Update & draw flying micro-droplets (飞墨)
      for (let i = 0; i < MAX_FLICKS; i++) {
        const f = flicks[i];
        if (!f.alive) continue;
        f.age += dt;
        if (f.age >= f.life) { f.alive = false; continue; }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= Math.exp(-dt * 5.2);
        f.vy = f.vy * Math.exp(-dt * 5.2) + 26 * dt;
        const a = f.alpha * Math.pow(1 - f.age / f.life, 1.4);
        ctx.fillStyle = f.light
          ? `rgba(24, 34, 28, ${a.toFixed(3)})`
          : `rgba(238, 218, 162, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        keepAlive = true;
      }

      // Update & draw click-stamp expanding ink rings
      for (let i = 0; i < MAX_RINGS; i++) {
        const rg = rings[i];
        if (!rg.alive) continue;
        rg.age += dt;
        if (rg.age >= rg.life) { rg.alive = false; continue; }
        const u = rg.age / rg.life;
        const r = 8 + rg.rMax * (1 - Math.pow(1 - u, 2.5));
        const a = (1 - u) * (1 - u) * (rg.light ? 0.34 : 0.28);
        ctx.strokeStyle = rg.light
          ? `rgba(26, 38, 30, ${a.toFixed(3)})`
          : `rgba(234, 212, 154, ${a.toFixed(3)})`;
        ctx.lineWidth = 2.2 * (1 - u) + 0.6;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, r, 0, Math.PI * 2);
        ctx.stroke();
        keepAlive = true;
      }

      // Delicate wet brush-nib halo beneath active cursor
      if (ptr.active && now - ptr.lastMoveMs < 2400) {
        const idleFade = 1 - Math.max(0, (now - ptr.lastMoveMs - 1400) / 1000);
        const nibR = 11 + Math.min(7, ptr.speed * 0.22);
        const ng = ctx.createRadialGradient(ptr.sx, ptr.sy, 1, ptr.sx, ptr.sy, nibR);
        if (ptr.light) {
          ng.addColorStop(0, `rgba(20, 30, 24, ${(0.32 * idleFade).toFixed(3)})`);
          ng.addColorStop(0.55, `rgba(38, 54, 44, ${(0.12 * idleFade).toFixed(3)})`);
          ng.addColorStop(1, 'rgba(38, 54, 44, 0)');
        } else {
          ng.addColorStop(0, `rgba(242, 222, 168, ${(0.34 * idleFade).toFixed(3)})`);
          ng.addColorStop(0.55, `rgba(148, 198, 184, ${(0.13 * idleFade).toFixed(3)})`);
          ng.addColorStop(1, 'rgba(148, 198, 184, 0)');
        }
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(ptr.sx, ptr.sy, nibR, 0, Math.PI * 2);
        ctx.fill();
        if (idleFade > 0.02) keepAlive = true;
      }

      // 2. Update Global Pointer-Reactive Heading Typography
      const radius = 195;
      const radiusSq = radius * radius;
      const springK = 140;
      const damp = 14.5;

      for (let i = 0; i < headingEntries.length; i++) {
        const entry = headingEntries[i];
        const hr = entry.rect;
        if (!hr || hr.bottom < -180 || hr.top > vh + 180 || hr.width === 0) continue;

        // Global subtle atmospheric heading breath (reacts smoothly even across the whole viewport!)
        let targetHx = 0, targetHy = 0;
        if (ptr.active) {
          const hcx = hr.left + hr.width * 0.5;
          const hcy = hr.top + hr.height * 0.5;
          const nx = Math.max(-1, Math.min(1, (ptr.sx - hcx) / Math.max(260, vw * 0.55)));
          const ny = Math.max(-1, Math.min(1, (ptr.sy - hcy) / Math.max(220, vh * 0.55)));
          targetHx = nx * 5.2;
          targetHy = ny * 3.4;
        }
        const hk = 1 - Math.exp(-dt * 6.5);
        entry.hx += (targetHx - entry.hx) * hk;
        entry.hy += (targetHy - entry.hy) * hk;
        if (Math.abs(entry.hx) > 0.03 || Math.abs(entry.hy) > 0.03) {
          entry.el.style.setProperty('--head-x', entry.hx.toFixed(2) + 'px');
          entry.el.style.setProperty('--head-y', entry.hy.toFixed(2) + 'px');
          if (Math.abs(targetHx - entry.hx) > 0.04 || Math.abs(targetHy - entry.hy) > 0.04) {
            keepAlive = true;
          }
        }

        // Per-character brush wake, buoyancy, velocity tilt & lingering wet-ink bloom
        const nearBox =
          ptr.active &&
          ptr.sx >= hr.left - radius &&
          ptr.sx <= hr.right + radius &&
          ptr.sy >= hr.top - radius &&
          ptr.sy <= hr.bottom + radius;

        for (let j = 0; j < entry.glyphs.length; j++) {
          const g = entry.glyphs[j];
          let tx = 0, ty = 0, trot = 0, tsc = 1;
          let wetHit = 0;

          if (nearBox) {
            const dx = g.cx - ptr.sx;
            const dy = g.cy - ptr.sy;
            const dSq = dx * dx + dy * dy;
            if (dSq < radiusSq) {
              const dist = Math.sqrt(dSq);
              // Smooth Gaussian ink-field influence
              const fall = Math.exp(-(dSq) / (radiusSq * 0.28));
              const invD = dist > 1 ? 1 / dist : 0;
              // Gentle outward ink-wave ripple + upward calligraphic lift + brush velocity wake
              const wakeX = Math.max(-10, Math.min(10, ptr.vx * 0.14));
              const wakeY = Math.max(-8, Math.min(8, ptr.vy * 0.10));
              tx = (dx * invD * 5.5 + wakeX) * fall;
              ty = (dy * invD * 3.2 - 7.5 + wakeY) * fall;
              trot = ((dx * invD * 3.8) + Math.max(-5, Math.min(5, ptr.vx * 0.09))) * fall;
              tsc = 1 + 0.095 * fall;
              wetHit = Math.min(1, fall * 1.32);
            }
          }

          // Damped spring integration per glyph
          g.vx += ((tx - g.x) * springK - g.vx * damp) * dt;
          g.vy += ((ty - g.y) * springK - g.vy * damp) * dt;
          g.vrot += ((trot - g.rot) * springK - g.vrot * damp) * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          g.rot += g.vrot * dt;
          g.sc += (tsc - g.sc) * (1 - Math.exp(-dt * 14));

          // Fast ink soak on touch, slow Xuan-paper drying decay after cursor departs
          if (wetHit > g.wet) {
            g.wet += (wetHit - g.wet) * (1 - Math.exp(-dt * 22));
          } else {
            g.wet *= Math.exp(-dt * 2.1);
            if (g.wet < 0.006) g.wet = 0;
          }

          const moving =
            Math.abs(g.x) > 0.04 || Math.abs(g.y) > 0.04 ||
            Math.abs(g.rot) > 0.04 || Math.abs(g.sc - 1) > 0.002 ||
            Math.abs(g.vx) > 0.12 || Math.abs(g.vy) > 0.12 ||
            g.wet > 0.008;

          if (moving) {
            g.active = true;
            g.el.style.transform = `translate3d(${g.x.toFixed(2)}px, ${g.y.toFixed(2)}px, 0) rotate(${g.rot.toFixed(2)}deg) scale(${g.sc.toFixed(3)})`;
            g.el.style.setProperty('--ink-wet', g.wet.toFixed(3));
            g.el.classList.toggle('is-wet', g.wet > 0.04);
            keepAlive = true;
          } else if (g.active) {
            g.active = false;
            g.x = g.y = g.rot = g.vx = g.vy = g.vrot = g.wet = 0;
            g.sc = 1;
            g.el.style.transform = '';
            g.el.style.removeProperty('--ink-wet');
            g.el.classList.remove('is-wet');
          }
        }
      }

      // 3. Hero Calligraphic Brush Title Image 3D Tilt & Wet-Ink Sheen
      if (heroBrushImg) {
        const br = heroBrushImg.getBoundingClientRect();
        if (br.bottom > 0 && br.top < vh) {
          let trx = 0, tryy = 0, ttx = 0, tty = 0, tglow = 0;
          if (ptr.active) {
            const cx = br.left + br.width * 0.5;
            const cy = br.top + br.height * 0.5;
            const nx = Math.max(-1, Math.min(1, (ptr.sx - cx) / Math.max(240, vw * 0.5)));
            const ny = Math.max(-1, Math.min(1, (ptr.sy - cy) / Math.max(220, vh * 0.5)));
            trx = -ny * 4.8;
            tryy = nx * 5.8;
            ttx = nx * 7.5;
            tty = ny * 5.0;
            const dNorm = Math.hypot((ptr.sx - cx) / (br.width * 0.72), (ptr.sy - cy) / (br.height * 0.72));
            tglow = Math.max(0, 1 - dNorm);
          }
          const k = 1 - Math.exp(-dt * 8.5);
          heroState.rx += (trx - heroState.rx) * k;
          heroState.ry += (tryy - heroState.ry) * k;
          heroState.tx += (ttx - heroState.tx) * k;
          heroState.ty += (tty - heroState.ty) * k;
          heroState.glow += (tglow - heroState.glow) * k;

          if (Math.abs(heroState.tx) > 0.04 || Math.abs(heroState.ty) > 0.04 || heroState.glow > 0.01) {
            heroBrushImg.style.transform =
              `perspective(920px) translate3d(${heroState.tx.toFixed(2)}px, ${heroState.ty.toFixed(2)}px, 0) rotateX(${heroState.rx.toFixed(2)}deg) rotateY(${heroState.ry.toFixed(2)}deg)`;
            heroBrushImg.style.setProperty('--brush-glow', heroState.glow.toFixed(3));
            if (
              Math.abs(ttx - heroState.tx) > 0.05 ||
              Math.abs(tty - heroState.ty) > 0.05 ||
              Math.abs(tglow - heroState.glow) > 0.01
            ) {
              keepAlive = true;
            }
          }
        }
      }

      if (keepAlive) {
        raf = requestAnimationFrame(tick);
      } else {
        lastMs = 0;
      }
    }

    function wake() {
      if (!raf && !document.hidden && !isBlocked()) {
        raf = requestAnimationFrame(tick);
      }
    }

    // ── Global Pointer Events ──
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || isBlocked()) return;
      const now = performance.now();
      const x = e.clientX;
      const y = e.clientY;
      const stale = ptr.prevX === null || now - ptr.lastMoveMs > 180;

      ptr.active = true;
      ptr.x = x;
      ptr.y = y;
      ptr.lastMoveMs = now;
      ptr.light = isOverLightPaper(x, y);

      if (stale) {
        ptr.prevX = x;
        ptr.prevY = y;
        ptr.carry = 0;
      }

      const dx = x - ptr.prevX;
      const dy = y - ptr.prevY;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.5) {
        ptr.vx = ptr.vx * 0.52 + dx * 3.2;
        ptr.vy = ptr.vy * 0.52 + dy * 3.2;
        ptr.speed = Math.hypot(ptr.vx, ptr.vy);

        // Distance-spaced capillary ink blooms along the brush path
        const stepPx = Math.max(11, Math.min(24, 13 + dist * 0.16));
        let traveled = stepPx - ptr.carry;
        let spawned = 0;
        while (traveled <= dist && spawned < 4) {
          const t = traveled / dist;
          const bx = ptr.prevX + dx * t;
          const by = ptr.prevY + dy * t;
          spawnBlot(bx, by, dx * 4.5, dy * 4.5, dist, ptr.light);
          if (dist > 14 && rand() < 0.55) {
            spawnFlick(bx, by, dx * 3.6, dy * 3.6, ptr.light);
          }
          traveled += stepPx;
          spawned++;
        }
        ptr.carry = Math.max(0, dist - (traveled - stepPx));
        ptr.prevX = x;
        ptr.prevY = y;
      }

      wake();
    }, { passive: true });

    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button !== 0 || isBlocked()) return;
      const light = isOverLightPaper(e.clientX, e.clientY);
      spawnRing(e.clientX, e.clientY, light);
      spawnBlot(e.clientX, e.clientY, 0, 0, 2, light);
      for (let i = 0; i < 3; i++) {
        spawnFlick(e.clientX, e.clientY, (rand() - 0.5) * 40, (rand() - 0.5) * 40, light);
      }
      wake();
    }, { passive: true });

    function onLeave() {
      ptr.active = false;
      ptr.prevX = ptr.prevY = null;
      wake();
    }
    window.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', markRectsDirty, { passive: true });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        lastMs = 0;
      } else if (!isBlocked()) {
        markRectsDirty();
        wake();
      }
    });

    // Auto-observe dynamic headings (#folio-title, #about-prose) so tab/note switches keep live ink glyphs!
    const dynObserver = new MutationObserver(() => {
      if (isBlocked()) return;
      collectHeadings();
      markRectsDirty();
    });
    for (const id of ['folio-title', 'about-prose']) {
      const node = document.getElementById(id);
      if (node) dynObserver.observe(node, { childList: true, subtree: false });
    }

    // Also allow pavilion #pav-motion button to immediately sync/clear
    document.getElementById('pav-motion')?.addEventListener('click', () => {
      requestAnimationFrame(() => sync());
    });

    function sync() {
      if (isBlocked()) {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        clearCanvasAndPools();
        resetAllHeadings();
      } else {
        collectHeadings();
        markRectsDirty();
        wake();
      }
    }

    reducedMotion.addEventListener('change', sync);

    resize();
    if (!isBlocked()) {
      collectHeadings();
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        markRectsDirty();
      });
    }

    window.GardenInkCursorSync = sync;
    window.GardenInkCursorRefresh = () => {
      if (!isBlocked()) {
        collectHeadings();
        markRectsDirty();
      }
    };
  }

  // Boot cleanly after DOM & masked-reveal init
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(init));
  } else {
    requestAnimationFrame(init);
  }

  window.GardenInkCursor = { init };
})();
