/**
 * Ambient Section Particles + Distance-Spaced Pollen Pointer Trail
 * Adapted from MengTo/Skills:
 *   - agent-skills/web-design/ambient-section-particles
 *   - agent-skills/web-design/pollen-pointer-trail (fixed pool, distance spacing)
 */
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused') || document.documentElement.classList.contains('garden-dormant');
  }

  function isCyber() {
    return !!(window.GardenTheme && window.GardenTheme.isCyber());
  }

  // Neo-Kyoto Dither Laser restrained palette (static strings: zero per-frame allocation)
  const CYBER_PARTICLE_CYAN = 'rgba(60, 242, 230, 1)';
  const CYBER_PARTICLE_ICE = 'rgba(232, 255, 255, 1)';
  const CYBER_PARTICLE_AMBER = 'rgba(255, 170, 44, 1)';
  const CYBER_PARTICLE_VERMILION = 'rgba(255, 59, 107, 1)';

  function seeded(index) {
    const x = Math.sin(index * 9283.13) * 43758.5453;
    return x - Math.floor(x);
  }

  function init() {
    const section = document.querySelector('.hero-stage');
    const canvas = document.getElementById('hero-particles');
    if (!section || !canvas) return;

    const ctx = canvas.getContext('2d');
    const pointer = { x: -9999, y: -9999, force: 0 };
    let width = 0, height = 0, ratio = 1;
    let particles = [];
    let frame = 0;
    let visible = false;
    let last = 0;

    // Pre-allocated fixed pollen trail pool (zero per-event allocations)
    const POLLEN_POOL_SIZE = 48;
    const POLLEN_STEP_PX = 15;
    const pollenPool = Array.from({ length: POLLEN_POOL_SIZE }, () => ({
      alive: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      life: 0.9,
      size: 2,
      hue: 0,
    }));
    let poolCursor = 0;
    let trailPrevX = null;
    let trailPrevY = null;
    let trailCarry = 0;
    let trailLastTime = 0;
    let trailSeed = 4219;

    function nextRand() {
      trailSeed = (Math.imul(1664525, trailSeed) + 1013904223) >>> 0;
      return trailSeed / 4294967296;
    }

    function resetTrailAnchor() {
      trailPrevX = null;
      trailPrevY = null;
      trailCarry = 0;
    }

    function spawnPollen(x, y) {
      const grain = pollenPool[poolCursor];
      poolCursor = (poolCursor + 1) % POLLEN_POOL_SIZE;
      const spread = 6;
      grain.alive = true;
      grain.x = x + (nextRand() - 0.5) * spread * 2;
      grain.y = y + (nextRand() - 0.5) * spread * 2;
      grain.vx = (nextRand() - 0.5) * 18 - 4;
      grain.vy = -(8 + nextRand() * 16);
      grain.age = 0;
      grain.life = 0.65 + nextRand() * 0.52;
      grain.size = 1.4 + nextRand() * 2.1;
      grain.hue = nextRand();
    }

    function emitTrailSegment(nx, ny, now) {
      if (isMotionBlocked() || !finePointer.matches) return;
      if (trailPrevX === null || now - trailLastTime > 180) {
        trailPrevX = nx;
        trailPrevY = ny;
        trailCarry = 0;
        trailLastTime = now;
        return;
      }
      trailLastTime = now;

      const dx = nx - trailPrevX;
      const dy = ny - trailPrevY;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) return;

      let traveled = POLLEN_STEP_PX - trailCarry;
      let spawned = 0;
      while (traveled <= dist && spawned < 3) {
        const t = traveled / dist;
        spawnPollen(trailPrevX + dx * t, trailPrevY + dy * t);
        traveled += POLLEN_STEP_PX;
        spawned++;
      }
      trailCarry = Math.max(0, dist - (traveled - POLLEN_STEP_PX));
      trailPrevX = nx;
      trailPrevY = ny;
    }

    function makeParticle(index, randomY) {
      const depth = 0.25 + seeded(index + 5) * 0.75;
      return {
        x: seeded(index + 1) * width,
        y: randomY ? seeded(index + 2) * height : -24,
        size: 1.8 + depth * 3.6,
        speed: 6 + depth * 12,
        sway: 8 + seeded(index + 3) * 16,
        phase: seeded(index + 4) * Math.PI * 2,
        rotation: seeded(index + 8) * Math.PI * 2,
        spin: (seeded(index + 9) - 0.5) * 0.9,
        alpha: 0.14 + depth * 0.38,
        depth,
      };
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      resetTrailAnchor();
      const target = isMotionBlocked()
        ? 14
        : Math.max(20, Math.min(48, Math.round((width * height) / 28000)));
      particles = Array.from({ length: target }, (_, i) => particles[i] || makeParticle(i, true));
      last = 0;
      draw(0);
    }

    let hasActivePollen = false;
    function draw(time) {
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 0;
      last = time;
      const blocked = isMotionBlocked();
      const cyber = isCyber();
      ctx.clearRect(0, 0, width, height);

      // 1. Ambient woodland sunlit motes / Neo-Kyoto data motes
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!blocked && dt) {
          const quietZone = p.x < width * 0.52 ? 0.35 : 1;
          if (pointer.force > 0.02) {
            const dx = p.x - pointer.x;
            const dy = p.y - pointer.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 13225) {
              const dist = Math.sqrt(distSq);
              const push = (1 - dist / 115) * pointer.force * 68 * dt;
              p.x += (dx / Math.max(1, dist)) * push;
              p.y += (dy / Math.max(1, dist)) * push;
            }
          }
          p.phase += dt * (0.7 + p.depth * 0.8);
          p.x += (-2.2 + Math.sin(p.phase) * p.sway) * dt * quietZone;
          p.y += p.speed * dt;
          p.rotation += p.spin * dt;

          if (p.y > height + 24 || p.x < -36 || p.x > width + 36) {
            Object.assign(p, makeParticle(i + Math.round(time), false), {
              x: seeded(i + time * 0.13) * width,
            });
          }
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        if (cyber) {
          ctx.globalAlpha = Math.min(1, p.alpha * (p.x < width * 0.5 ? 0.48 : 1) * 1.25);
          ctx.fillStyle =
            i % 17 === 0 ? CYBER_PARTICLE_VERMILION :
            i % 7 === 0 ? CYBER_PARTICLE_AMBER :
            i % 3 === 0 ? CYBER_PARTICLE_ICE :
            CYBER_PARTICLE_CYAN;
          // Crisp faceted data diamond instead of soft organic mote
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.44, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.44, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.globalAlpha = p.alpha * (p.x < width * 0.5 ? 0.48 : 1);
          ctx.fillStyle = i % 5 === 0 ? '#f4e4b5' : i % 3 === 0 ? '#cfe0b7' : '#f7f5e8';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.42, p.size, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Distance-spaced golden pollen pointer trail
      hasActivePollen = false;
      if (!blocked && dt) {
        for (let i = 0; i < POLLEN_POOL_SIZE; i++) {
          const g = pollenPool[i];
          if (!g.alive) continue;
          g.age += dt;
          if (g.age >= g.life) {
            g.alive = false;
            continue;
          }
          hasActivePollen = true;
          const t = g.age / g.life;
          const fade = Math.sin(Math.min(1, t * 4.5) * (Math.PI * 0.5)) * (1 - t) * (1 - t);
          g.vx *= 1 - 1.4 * dt;
          g.vy += 9 * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;

          const radius = g.size * (0.7 + 0.45 * (1 - t));
          if (cyber) {
            ctx.globalAlpha = fade * 0.72;
            ctx.fillStyle =
              g.hue > 0.96 ? CYBER_PARTICLE_VERMILION :
              g.hue > 0.84 ? CYBER_PARTICLE_AMBER :
              g.hue > 0.45 ? CYBER_PARTICLE_ICE :
              CYBER_PARTICLE_CYAN;
            // Tiny pixel-pulse trail grain
            ctx.fillRect(g.x - radius, g.y - radius, radius * 2, radius * 2);
          } else {
            ctx.globalAlpha = fade * 0.62;
            ctx.fillStyle = g.hue > 0.45 ? '#f5e2a8' : '#d6e7c4';
            ctx.beginPath();
            ctx.arc(g.x, g.y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      }

      pointer.force *= 0.93;
      if (pointer.force < 0.01) pointer.force = 0;
    }

    function loop(time) {
      const dialogOpen = !!document.querySelector('dialog[open]');
      if (!visible || isMotionBlocked() || document.hidden || dialogOpen) {
        frame = 0;
        return;
      }
      // Run full 60fps during pointer trail interaction; calm 30fps when gently drifting idle
      const minInterval = hasActivePollen || pointer.force > 0.05 ? 0 : 32;
      if (!last || time - last >= minInterval) {
        draw(time);
      }
      frame = requestAnimationFrame(loop);
    }

    function start() {
      const dialogOpen = !!document.querySelector('dialog[open]');
      if (!frame && visible && !isMotionBlocked() && !document.hidden && !dialogOpen) {
        last = 0;
        frame = requestAnimationFrame(loop);
      } else if (isMotionBlocked()) {
        draw(0);
      }
    }

    function stop() {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }

    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else {
          resetTrailAnchor();
          stop();
        }
      },
      { threshold: 0.04 }
    ).observe(section);

    let cachedRect = null;
    let rectDirty = true;
    const markRectDirty = () => { rectDirty = true; };
    window.addEventListener('scroll', markRectDirty, { passive: true });
    window.addEventListener('resize', markRectDirty, { passive: true });

    section.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        if (rectDirty || !cachedRect) {
          cachedRect = canvas.getBoundingClientRect();
          rectDirty = false;
        }
        const lx = e.clientX - cachedRect.left;
        const ly = e.clientY - cachedRect.top;
        pointer.x = lx;
        pointer.y = ly;
        pointer.force = 1;
        emitTrailSegment(lx, ly, performance.now());
      },
      { passive: true }
    );
    section.addEventListener('pointerleave', () => {
      pointer.x = pointer.y = -9999;
      resetTrailAnchor();
    });
    section.addEventListener('pointercancel', resetTrailAnchor);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        resetTrailAnchor();
        stop();
      } else {
        start();
      }
    });
    reducedMotion.addEventListener('change', () => {
      if (isMotionBlocked()) {
        resetTrailAnchor();
        stop();
        draw(0);
      } else {
        start();
      }
    });
    window.addEventListener('garden:theme', () => {
      // Immediate palette refresh even while idle / reduced-motion still frame
      draw(0);
    });

    window.GardenParticlesControl = { start, stop };
    resize();
  }

  window.GardenParticles = { init };
})();
