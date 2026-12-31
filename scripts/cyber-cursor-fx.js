/**
 * Neo-Kyoto Cyber Shell — Cursor Halftone Laser Trail & Optical Ripple Overlay
 * Adapted from MengTo/Skills:
 *   - shaders-cursor-ripples (fluid chromatic water-ripple pulse on specimen/hero hover)
 *   - add-shader-cursor-trail (twinkling cyan/white halftone dot-grid laser trail behind fine cursor)
 * Pure zero-build classic IIFE (100% file:// compatible, zero npm/WebGPU lock-in).
 * Strict guardrails: fine hover pointer only, zero will-change, auto-sleeps rAF on idle/hidden/hibernate.
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  const finePointer = window.matchMedia
    ? window.matchMedia('(hover: hover) and (pointer: fine)')
    : { matches: false };
  const forcedColors = window.matchMedia
    ? window.matchMedia('(forced-colors: active)')
    : { matches: false };

  let canvas = null;
  let ctx2d = null;
  let host = null;
  let active = false;
  let mounted = false;
  let rafId = 0;
  let lastTs = 0;
  let lastMoveTs = 0;
  let vw = 0;
  let vh = 0;
  let dpr = 1;

  const MAX_TRAIL = 26;
  const MAX_RIPPLES = 10;
  const trail = [];
  const ripples = [];
  let pointerX = -999;
  let pointerY = -999;
  let overPlate = false;

  function isAllowed() {
    if (!active || document.hidden) return false;
    if (reducedMotion.matches || forcedColors.matches || !finePointer.matches) return false;
    if (document.documentElement.classList.contains('motion-paused')) return false;
    return true;
  }

  function resize() {
    if (!canvas) return;
    vw = Math.max(1, window.innerWidth);
    vh = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    if (ctx2d) ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function clearCanvas() {
    if (ctx2d && vw && vh) {
      ctx2d.clearRect(0, 0, vw, vh);
    }
  }

  function stopLoop(clear) {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (clear) {
      trail.length = 0;
      ripples.length = 0;
      clearCanvas();
    }
  }

  function ensureLoop() {
    if (!rafId && isAllowed()) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  function spawnRipple(x, y, strong) {
    if (ripples.length >= MAX_RIPPLES) ripples.shift();
    ripples.push({
      x,
      y,
      r: strong ? 10 : 6,
      maxR: strong ? 118 : 74,
      alpha: strong ? 0.52 : 0.34,
      speed: strong ? 155 : 120,
      split: strong ? 2.4 : 1.5,
    });
  }

  function onPointerMove(e) {
    if (!isAllowed()) return;
    const x = e.clientX;
    const y = e.clientY;
    const dx = x - pointerX;
    const dy = y - pointerY;
    const dist = Math.hypot(dx, dy);
    pointerX = x;
    pointerY = y;
    lastMoveTs = performance.now();

    const target = e.target;
    overPlate = !!(target && typeof target.closest === 'function' && target.closest('#cyber-ascii-plate, .cyber-lab-stage, .cyber-archive-banner'));

    if (dist > 3.5) {
      if (trail.length >= MAX_TRAIL) trail.shift();
      trail.push({
        x,
        y,
        life: 1.0,
        size: overPlate ? 3.2 : 2.3,
        amber: overPlate && (trail.length % 4 === 0),
      });
      if (overPlate && dist > 18) {
        spawnRipple(x, y, false);
      }
      ensureLoop();
    }
  }

  function onPointerDown(e) {
    if (!isAllowed() || e.button !== 0) return;
    lastMoveTs = performance.now();
    spawnRipple(e.clientX, e.clientY, true);
    ensureLoop();
  }

  function onPointerLeave() {
    overPlate = false;
  }

  function tick(now) {
    rafId = 0;
    if (!isAllowed() || !ctx2d) {
      stopLoop(true);
      return;
    }

    const dt = Math.min(0.05, Math.max(0.004, (now - (lastTs || now)) * 0.001));
    lastTs = now;
    ctx2d.clearRect(0, 0, vw, vh);

    // 1. Halftone Dot-Grid Laser Trail (snapped softly to an 8px halftone lattice, MengTo add-shader-cursor-trail)
    const grid = 8;
    for (let i = trail.length - 1; i >= 0; i--) {
      const p = trail[i];
      p.life -= dt * 2.55;
      if (p.life <= 0.01) {
        trail.splice(i, 1);
        continue;
      }
      const gx = Math.round(p.x / grid) * grid;
      const gy = Math.round(p.y / grid) * grid;
      const a = p.life * p.life * 0.56;
      const r = Math.max(0.8, p.size * (0.45 + 0.55 * p.life));

      // Primary cyan/white halftone dot
      ctx2d.fillStyle = p.amber
        ? `rgba(255, 170, 44, ${(a * 0.92).toFixed(3)})`
        : `rgba(60, 242, 230, ${a.toFixed(3)})`;
      ctx2d.beginPath();
      ctx2d.arc(gx, gy, r, 0, Math.PI * 2);
      ctx2d.fill();

      // Secondary twinkling white halftone neighbor on fresh trail heads
      if (p.life > 0.55) {
        const spark = (p.life - 0.55) * 0.72;
        ctx2d.fillStyle = `rgba(232, 255, 255, ${spark.toFixed(3)})`;
        ctx2d.fillRect(gx + grid - 1, gy - 1, 2, 2);
        ctx2d.fillRect(gx - grid - 1, gy + grid - 1, 1.5, 1.5);
      }
    }

    // 2. Chromatic Fluid Cursor Ripples (cyan + offset amber/white refraction ring, MengTo shaders-cursor-ripples)
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += rp.speed * dt;
      rp.alpha *= Math.exp(-3.6 * dt);
      if (rp.r >= rp.maxR || rp.alpha <= 0.012) {
        ripples.splice(i, 1);
        continue;
      }
      ctx2d.lineWidth = 1.25;
      // Primary cyan wavefront
      ctx2d.strokeStyle = `rgba(60, 242, 230, ${rp.alpha.toFixed(3)})`;
      ctx2d.beginPath();
      ctx2d.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx2d.stroke();

      // Subtle chromatic split ring (warm amber inner, crisp white outer arc)
      ctx2d.strokeStyle = `rgba(255, 170, 44, ${(rp.alpha * 0.45).toFixed(3)})`;
      ctx2d.beginPath();
      ctx2d.arc(rp.x - rp.split, rp.y + rp.split * 0.5, Math.max(2, rp.r - 2.2), 0, Math.PI * 2);
      ctx2d.stroke();

      ctx2d.strokeStyle = `rgba(232, 255, 255, ${(rp.alpha * 0.35).toFixed(3)})`;
      ctx2d.beginPath();
      ctx2d.arc(rp.x + rp.split * 0.7, rp.y - rp.split * 0.5, rp.r + 1.8, -0.5, 1.1);
      ctx2d.stroke();
    }

    // Auto-sleep immediately once all particles/ripples decay and pointer is idle > 380ms
    const hasParticles = trail.length > 0 || ripples.length > 0;
    if (hasParticles || (now - lastMoveTs < 380 && active)) {
      rafId = requestAnimationFrame(tick);
    } else {
      clearCanvas();
    }
  }

  function syncState() {
    if (!canvas) return;
    const ok = isAllowed();
    canvas.hidden = !ok;
    if (!ok) stopLoop(true);
  }

  function mount(hostEl) {
    if (mounted) return;
    host = hostEl || document.getElementById('cyber-shell');
    if (!host) return;
    canvas = document.createElement('canvas');
    canvas.id = 'cyber-cursor-canvas';
    canvas.className = 'cyber-cursor-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    host.appendChild(canvas);
    ctx2d = canvas.getContext('2d', { alpha: true });
    resize();

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', syncState);
    window.addEventListener('garden:motionchange', syncState);
    if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', syncState);

    mounted = true;
    syncState();
  }

  function setActive(next) {
    active = !!next;
    if (active && !mounted) mount();
    syncState();
  }

  window.CyberCursorFX = {
    mount,
    setActive,
    state: () => ({
      mounted,
      active,
      allowed: isAllowed(),
      loopActive: !!rafId,
      ripples: ripples.length,
      trail: trail.length,
    }),
  };
})();
