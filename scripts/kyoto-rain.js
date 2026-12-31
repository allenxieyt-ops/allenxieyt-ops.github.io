/**
 * Kyoto Night Rain — Opt-in Rain-on-Controls & Peripheral Window Beads
 * Adapted from MengTo/Skills:
 *   - agent-skills/web-design/rain-on-controls
 *   - agent-skills/game-development/build-lens-raindrops
 *
 * Strictly opt-in (default OFF -> zero canvas, zero RAF, zero GPU/CPU cost).
 * When enabled, fine Kyoto rain meets visible glass control rims (.moss-rim-btn,
 * .dock-shell, .observatory-ledger), gathers into tiny beads that trickle down,
 * and keeps central prose completely clear. Respects prefers-reduced-motion,
 * motion-paused, hidden tabs, and open dialogs. 100% file:// safe.
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = false;
  let canvas = null;
  let ctx = null;
  let raf = 0;
  let lastTs = 0;
  let cw = 0;
  let ch = 0;
  let dpr = 1;
  let rects = [];
  let rectTimer = 0;
  const boundButtons = new Set();

  // Pre-allocated fixed pools (zero per-frame GC allocations)
  const STREAK_COUNT = 34;
  const DROP_COUNT = 26;
  const BEAD_COUNT = 22;
  const streaks = [];
  const rimDrops = [];
  const windowBeads = [];

  function isCyber() {
    return !!(window.GardenTheme && window.GardenTheme.isCyber());
  }

  function isBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused') || document.documentElement.classList.contains('garden-dormant');
  }
  function isDialogOpen() {
    return !!document.querySelector('dialog[open]');
  }

  function seedPools() {
    if (streaks.length) return;
    for (let i = 0; i < STREAK_COUNT; i++) {
      streaks.push({
        x: Math.random(),
        y: Math.random(),
        len: 16 + Math.random() * 24,
        speed: 440 + Math.random() * 260,
        alpha: 0.10 + Math.random() * 0.14,
      });
    }
    for (let i = 0; i < DROP_COUNT; i++) {
      rimDrops.push({
        alive: 0,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        r: 1.5,
        stage: 0, // 0: bead on rim, 1: sliding face, 2: dripping off bottom
        bottomY: 0,
        life: 0,
      });
    }
    for (let i = 0; i < BEAD_COUNT; i++) {
      // Pin beads near left/right viewport margins so prose center stays clear
      const side = i % 2 === 0 ? Math.random() * 0.14 : 0.86 + Math.random() * 0.14;
      windowBeads.push({
        nx: side,
        ny: Math.random(),
        r: 1.4 + Math.random() * 2.4,
        runner: i % 4 === 0,
        vy: 14 + Math.random() * 26,
        phase: Math.random() * 6.28,
        tail: 0,
      });
    }
  }

  function measureControls() {
    if (!active) return;
    const nodes = document.querySelectorAll('.dock-shell, .moss-rim-btn, .observatory-ledger');
    const out = [];
    const vh = window.innerHeight || 900;
    const vw = window.innerWidth || 1280;
    for (let i = 0; i < nodes.length && out.length < 6; i++) {
      const r = nodes[i].getBoundingClientRect();
      if (r.width < 32 || r.height < 18) continue;
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      out.push({
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        radius: Math.min(r.height * 0.5, 18),
      });
    }
    rects = out;
  }

  function scheduleMeasure() {
    if (!active || rectTimer) return;
    rectTimer = requestAnimationFrame(() => {
      rectTimer = 0;
      measureControls();
    });
  }

  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.className = 'kyoto-rain-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resize();
  }

  function resize() {
    if (!canvas) return;
    const compact = window.innerWidth <= 820;
    dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.35 : 1.75);
    cw = window.innerWidth || 1280;
    ch = window.innerHeight || 800;
    canvas.width = Math.max(1, Math.round(cw * dpr));
    canvas.height = Math.max(1, Math.round(ch * dpr));
    measureControls();
    if (active && isBlocked()) drawStaticDew();
  }

  function spawnRimBead(x, rect) {
    for (let i = 0; i < DROP_COUNT; i++) {
      const d = rimDrops[i];
      if (d.alive) continue;
      d.alive = 1;
      d.x = x;
      d.y = rect.top + 1.5;
      d.vx = (Math.random() - 0.5) * 14;
      d.vy = 10 + Math.random() * 14;
      d.r = 1.4 + Math.random() * 1.4;
      d.stage = 0;
      d.bottomY = rect.bottom;
      d.life = 0;
      return;
    }
  }

  function drawStaticDew() {
    if (!ctx) return;
    const cyber = isCyber();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    for (let i = 0; i < windowBeads.length; i++) {
      const b = windowBeads[i];
      const bx = b.nx * cw;
      const by = b.ny * ch;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fillStyle = cyber ? 'rgba(60, 242, 230, 0.16)' : 'rgba(218, 236, 232, 0.22)';
      ctx.fill();
      if (cyber) {
        ctx.strokeStyle = 'rgba(6, 14, 24, 0.55)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(bx - b.r * 0.28, by - b.r * 0.28, b.r * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = cyber ? 'rgba(232, 255, 255, 0.56)' : 'rgba(255, 252, 240, 0.42)';
      ctx.fill();
      if (cyber) {
        if (i % 9 === 3) {
          ctx.beginPath();
          ctx.arc(bx + b.r * 0.30, by + b.r * 0.24, Math.max(0.35, b.r * 0.16), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 170, 44, 0.42)';
          ctx.fill();
        } else if (i % 13 === 7) {
          ctx.beginPath();
          ctx.arc(bx + b.r * 0.26, by + b.r * 0.28, Math.max(0.35, b.r * 0.15), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 59, 107, 0.34)';
          ctx.fill();
        }
      }
    }
  }

  function tick(ts) {
    raf = 0;
    if (!active || !ctx || document.hidden || isDialogOpen()) return;
    if (isBlocked()) {
      drawStaticDew();
      return;
    }
    const dt = lastTs ? Math.min(0.04, Math.max(0.004, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;

    const cyber = isCyber();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    const windX = -0.17;
    // 1. Incoming diagonal rain streaks stopping cleanly on curved control rims
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    for (let i = 0; i < STREAK_COUNT; i++) {
      const s = streaks[i];
      let px = s.x * cw;
      let py = s.y * ch;
      py += s.speed * dt;
      px += s.speed * windX * dt;

      // Test collision against top rims of visible glass controls
      let hit = false;
      for (let r = 0; r < rects.length; r++) {
        const rc = rects[r];
        if (px >= rc.left + 6 && px <= rc.right - 6 && py >= rc.top - 2 && py <= rc.top + 14) {
          spawnRimBead(px, rc);
          hit = true;
          break;
        }
      }

      if (hit || py > ch + 28 || px < -24) {
        s.x = Math.random() * 1.15;
        s.y = -0.04 - Math.random() * 0.14;
        continue;
      }
      s.x = px / cw;
      s.y = py / ch;

      // Attenuate streaks slightly across central prose band for crisp reading legibility
      const edgeBias = Math.min(1, Math.abs(s.x - 0.5) * 2.25 + 0.32);
      if (cyber) {
        ctx.strokeStyle = i % 7 === 0
          ? `rgba(232, 255, 255, ${(s.alpha * edgeBias * 0.82).toFixed(3)})`
          : `rgba(60, 242, 230, ${(s.alpha * edgeBias * 1.12).toFixed(3)})`;
      } else {
        ctx.strokeStyle = `rgba(206, 228, 224, ${(s.alpha * edgeBias).toFixed(3)})`;
      }
      ctx.beginPath();
      ctx.moveTo(px - s.len * windX, py - s.len);
      ctx.lineTo(px, py);
      ctx.stroke();
    }

    // 2. Collected beads on control rims -> slow rivulet down face -> hanging drop release
    for (let i = 0; i < DROP_COUNT; i++) {
      const d = rimDrops[i];
      if (!d.alive) continue;
      d.life += dt;
      if (d.stage === 0) {
        d.x += d.vx * dt;
        d.vx *= 0.88;
        if (d.life > 0.22) d.stage = 1;
      } else if (d.stage === 1) {
        d.y += d.vy * dt;
        d.vy = Math.min(68, d.vy + 34 * dt);
        if (d.y >= d.bottomY) d.stage = 2;
      } else {
        d.y += d.vy * dt;
        d.vy += 320 * dt;
      }

      if (d.y > ch + 18 || d.life > 2.4) {
        d.alive = 0;
        continue;
      }

      const fade = d.life > 1.8 ? Math.max(0, 1 - (d.life - 1.8) / 0.6) : 1;
      const rx = d.r * (d.stage === 2 ? 0.76 : 0.92);
      const ry = d.r * (d.stage === 2 ? 1.72 : d.stage === 1 ? 1.24 : 0.84);
      // Capillary surface-tension neck stretching cleanly between bottom rim and detaching drop (water.glsl)
      if (d.stage === 2 && d.y > d.bottomY && d.y - d.bottomY < 16) {
        const neckW = Math.max(0.45, d.r * 0.42 * (1 - (d.y - d.bottomY) / 16));
        ctx.strokeStyle = cyber
          ? `rgba(60, 242, 230, ${(0.36 * fade).toFixed(3)})`
          : `rgba(220, 240, 236, ${(0.34 * fade).toFixed(3)})`;
        ctx.lineWidth = neckW;
        ctx.beginPath();
        ctx.moveTo(d.x, d.bottomY - 0.5);
        ctx.lineTo(d.x, d.y - ry * 0.5);
        ctx.stroke();
      }
      // Subtle dark refractive contour + translucent water body
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = cyber
        ? `rgba(60, 242, 230, ${(0.26 * fade).toFixed(3)})`
        : `rgba(216, 236, 232, ${(0.30 * fade).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = cyber
        ? `rgba(6, 14, 24, ${(0.56 * fade).toFixed(3)})`
        : `rgba(18, 36, 40, ${(0.34 * fade).toFixed(3)})`;
      ctx.lineWidth = 0.7;
      ctx.stroke();
      // Bottom-arc lens caustic glow + upper-left specular catchlight
      ctx.beginPath();
      ctx.arc(d.x, d.y + ry * 0.46, rx * 0.52, 0, Math.PI);
      ctx.fillStyle = cyber
        ? `rgba(232, 255, 255, ${(0.46 * fade).toFixed(3)})`
        : `rgba(244, 250, 244, ${(0.44 * fade).toFixed(3)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(d.x - rx * 0.30, d.y - ry * 0.32, Math.max(0.55, d.r * 0.32), 0, Math.PI * 2);
      ctx.fillStyle = cyber
        ? `rgba(232, 255, 255, ${(0.78 * fade).toFixed(3)})`
        : `rgba(255, 252, 242, ${(0.74 * fade).toFixed(3)})`;
      ctx.fill();
      if (cyber) {
        // Restrained warm refraction micro-speck on a few drops only
        if (i % 7 === 2) {
          ctx.beginPath();
          ctx.arc(d.x + rx * 0.22, d.y + ry * 0.18, Math.max(0.35, d.r * 0.18), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 170, 44, ${(0.42 * fade).toFixed(3)})`;
          ctx.fill();
        } else if (i % 11 === 5) {
          ctx.beginPath();
          ctx.arc(d.x + rx * 0.20, d.y + ry * 0.22, Math.max(0.35, d.r * 0.16), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 59, 107, ${(0.36 * fade).toFixed(3)})`;
          ctx.fill();
        }
      }
    }

    // 3. Soft peripheral lens droplets pinned to window edges
    for (let i = 0; i < BEAD_COUNT; i++) {
      const b = windowBeads[i];
      if (b.runner) {
        const pulse = Math.sin(ts * 0.0011 + b.phase);
        if (pulse > 0.35) {
          b.ny += (b.vy * dt) / Math.max(1, ch);
          b.nx += (Math.sin(ts * 0.003 + b.phase) * 4 * dt) / Math.max(1, cw);
          b.tail = Math.min(22, b.tail + 46 * dt);
        } else {
          b.tail = Math.max(0, b.tail - 28 * dt);
        }
        if (b.ny > 1.04) {
          b.ny = -0.02;
          b.tail = 0;
        }
      }
      const bx = b.nx * cw;
      const by = b.ny * ch;
      if (b.tail > 1.5) {
        ctx.strokeStyle = cyber ? 'rgba(60, 242, 230, 0.17)' : 'rgba(206, 228, 224, 0.14)';
        ctx.lineWidth = Math.max(0.8, b.r * 0.42);
        ctx.beginPath();
        ctx.moveTo(bx, by - b.tail);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fillStyle = cyber ? 'rgba(60, 242, 230, 0.18)' : 'rgba(204, 228, 224, 0.20)';
      ctx.fill();
      ctx.strokeStyle = cyber ? 'rgba(6, 14, 24, 0.50)' : 'rgba(240, 248, 244, 0.22)';
      ctx.lineWidth = 0.65;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx - b.r * 0.28, by - b.r * 0.30, b.r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = cyber ? 'rgba(232, 255, 255, 0.62)' : 'rgba(255, 252, 242, 0.50)';
      ctx.fill();
      if (cyber && i % 9 === 3) {
        ctx.beginPath();
        ctx.arc(bx + b.r * 0.30, by + b.r * 0.24, Math.max(0.35, b.r * 0.15), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 170, 44, 0.42)';
        ctx.fill();
      } else if (cyber && i % 13 === 7) {
        ctx.beginPath();
        ctx.arc(bx + b.r * 0.26, by + b.r * 0.28, Math.max(0.35, b.r * 0.14), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 59, 107, 0.34)';
        ctx.fill();
      }
    }

    raf = requestAnimationFrame(tick);
  }

  function syncLoop() {
    if (!active) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (ctx) ctx.clearRect(0, 0, cw, ch);
      return;
    }
    if (document.hidden || isDialogOpen()) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      return;
    }
    if (isBlocked()) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      drawStaticDew();
      return;
    }
    if (!raf) {
      lastTs = 0;
      raf = requestAnimationFrame(tick);
    }
  }

  function updateButtons() {
    boundButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('is-rain-on', active);
      btn.title = active ? '关闭京都夜雨氛围' : '开启京都夜雨氛围（雨丝与玻璃水珠）';
    });
  }

  function setActive(next) {
    const want = !!next;
    if (want === active) return active;
    active = want;
    document.documentElement.classList.toggle('kyoto-rain-on', active);
    if (active) {
      seedPools();
      ensureCanvas();
      canvas.classList.add('is-active');
      measureControls();
    } else if (canvas) {
      canvas.classList.remove('is-active');
    }
    updateButtons();
    window.GardenAudio?.setRain?.(active);
    window.dispatchEvent(new CustomEvent('garden:rainchange', { detail: { active } }));
    syncLoop();
    return active;
  }

  function bindButton(btn) {
    if (!btn || boundButtons.has(btn)) return;
    boundButtons.add(btn);
    btn.addEventListener('click', () => setActive(!active));
    updateButtons();
  }

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', scheduleMeasure, { passive: true });
  document.addEventListener('visibilitychange', syncLoop);
  reducedMotion.addEventListener('change', syncLoop);
  window.addEventListener('garden:motionchange', syncLoop);
  window.addEventListener('garden:theme', () => {
    if (!active || !ctx) return;
    if (isBlocked()) drawStaticDew();
  });

  window.GardenKyotoRain = {
    setActive,
    toggle: () => setActive(!active),
    bindButton,
    sync: syncLoop,
    isActive: () => active,
  };
})();
