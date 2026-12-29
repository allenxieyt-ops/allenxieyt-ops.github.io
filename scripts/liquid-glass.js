/**
 * Black Liquid Glass Rim Physics + Shade Glass Button Press
 * Adapted from MengTo/Skills:
 *   - agent-skills/ui/black-liquid-glass/assets/rim-physics.mjs
 *   - agent-skills/ui/shade-glass-button-press/demo/index.html
 */
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }
  function isDialogOpen() {
    return !!document.querySelector('dialog[open]');
  }

  /* ------------------------------------------------------------------------
     1. Viscous Ink Rim Simulation (from black-liquid-glass rim-physics.mjs)
     ------------------------------------------------------------------------ */
  const BEADS_PER_GLASS = 8;
  const SPLASHES_PER_GLASS = 5;
  const STEP = 1 / 90;
  const GRAVITY = 310;

  function boundary(x, y, w, h, r, out) {
    const qx = Math.abs(x) - w + r;
    const qy = Math.abs(y) - h + r;
    const ax = Math.max(qx, 0);
    const ay = Math.max(qy, 0);
    const n = Math.hypot(ax, ay);
    out.nx = (Math.sign(x) || 1) * (n ? ax / n : Number(qx > qy));
    out.ny = (Math.sign(y) || 1) * (n ? ay / n : Number(qy >= qx));
    return n + Math.min(Math.max(qx, qy), 0) - r;
  }

  function createRimPhysics(index) {
    const drops = Array.from({ length: BEADS_PER_GLASS }, () => ({ state: 'empty' }));
    const splashes = Array.from({ length: SPLASHES_PER_GLASS }, () => ({ radius: 0 }));
    let w = 0, h = 0, r = 0, delay = 0, remainder = 0;
    let seed = 18317 + index * 2467;
    const normal = { nx: 0, ny: 0 };

    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function place(d, state, x, y, radius) {
      Object.assign(d, {
        state, x, y, radius,
        volume: radius ** 3,
        vx: 0, vy: 0, age: 0,
        ax: x, ay: y,
        extension: 0, extensionV: 0, strain: 0, neck: 0,
        angle: 0, aspect: 1,
        hold: 0.9 + random() * 1.4,
      });
    }

    function splash(d, x, y, strength) {
      if (strength < 78 || d.radius < 2.2) return;
      let count = strength > 135 ? 3 : 2;
      for (const s of splashes) {
        if (s.radius > 0) continue;
        const radius = 0.65 + random() * 0.6;
        if (d.volume < 2 * radius ** 3) break;
        d.volume -= radius ** 3;
        d.radius = Math.cbrt(d.volume);
        const sign = count % 2 ? -1 : 1;
        Object.assign(s, {
          radius,
          x: x + sign * d.radius * 0.65,
          y: y - 0.6,
          vx: sign * (13 + random() * 24),
          vy: -strength * (0.17 + random() * 0.16),
          age: 0,
        });
        if (!--count) break;
      }
    }

    function flySplashes() {
      for (const s of splashes) {
        if (s.radius <= 0) continue;
        s.vy += GRAVITY * 1.3 * STEP;
        s.x += s.vx * STEP;
        s.y += s.vy * STEP;
        s.age += STEP;
        if (s.vy > 0 && boundary(s.x, s.y, w, h, r, normal) <= s.radius) {
          const receiver = drops.find(
            (d) => (d.state === 'crest' || d.state === 'rim' || d.state === 'face') &&
              Math.hypot(d.x - s.x, d.y - s.y) < d.radius + 5
          );
          if (receiver) {
            receiver.volume += s.radius ** 3;
            receiver.radius = Math.cbrt(receiver.volume);
          } else {
            const spare = drops.find((d) => d.state === 'empty');
            if (spare) place(spare, 'face', s.x, s.y, s.radius);
          }
          s.radius = 0;
        } else if (s.age > 0.8 || s.y > h + 28) {
          s.radius = 0;
        }
      }
    }

    function emit() {
      const d = drops.find((item) => item.state === 'empty');
      if (!d) return;
      const side = random() < 0.5 ? -1 : 1;
      const wet = drops.filter((item) => item.state === 'crest');
      let x = side * (random() < 0.48 ? w - r + r * (0.46 + 0.5 * random()) : random() * (w - 2));
      if (wet.length && random() < 0.54) {
        const target = wet[Math.floor(random() * wet.length)];
        x = Math.max(-w + 2, Math.min(w - 2, target.x + (random() - 0.5) * 9));
      }
      place(d, 'fall', x, -h - 24 - random() * 24, 1.9 + random() * 1.55);
      d.vx = side * 2;
      d.vy = 82 + random() * 34;
    }

    function updateDrop(d, dt, touch) {
      d.age += dt;
      let dx = 0, dy = 0;
      if (touch && d.state !== 'fall' && d.state !== 'free') {
        const x = d.x - touch.x;
        const y = d.y - touch.y;
        const distance = Math.hypot(x, y);
        const k = Math.max(0, 1 - distance / 29) ** 2;
        dx = k * (x * (touch.down ? 31 : 4) + touch.vx * 0.8);
        dy = k * (y * (touch.down ? 31 : 4) + touch.vy * 0.8);
      }

      if (d.state === 'fall' || d.state === 'free') {
        d.vy += GRAVITY * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.neck = 0;
        const target = d.state === 'fall' ? 1.45 : 1 + 0.34 * Math.exp(-d.age * 8);
        d.aspect += (target - d.aspect) * 0.15;
        d.angle = Math.atan2(d.vx, Math.max(1, d.vy));
        if (d.state === 'fall') {
          const gap = boundary(d.x, d.y, w, h, r, normal);
          if (gap <= d.radius * 0.5 && normal.ny <= 0) {
            d.state = normal.ny < -0.49 ? 'crest' : 'rim';
            d.age = 0;
            d.ax = d.x - gap * normal.nx;
            d.ay = d.y - gap * normal.ny;
            const normalSpeed = d.vx * normal.nx + d.vy * normal.ny;
            d.vx = (d.vx - normalSpeed * normal.nx) * 0.24;
            d.vy = (d.vy - normalSpeed * normal.ny) * 0.24;
            d.aspect = 0.62;
            splash(d, d.ax, d.ay, -normalSpeed);
          }
        }
        if (d.y > h + 62 || Math.abs(d.x) > w + 24) d.state = 'empty';
        return;
      }

      if (d.state === 'crest') {
        boundary(d.ax, d.ay, w, h, r, normal);
        const tx = -normal.ny, ty = normal.nx;
        const acceleration = (GRAVITY + dy) * ty + dx * tx;
        const speed = (d.vx * tx + d.vy * ty + acceleration * dt) / (1 + 24 * dt);
        d.ax += tx * speed * dt;
        d.ay += ty * speed * dt;
        const gap = boundary(d.ax, d.ay, w, h, r, normal);
        d.ax -= normal.nx * gap;
        d.ay -= normal.ny * gap;
        d.vx = -normal.ny * speed;
        d.vy = normal.nx * speed;
        d.x = d.ax + normal.nx * d.radius * 0.28;
        d.y = d.ay + normal.ny * d.radius * 0.28;
        d.angle = Math.atan2(-normal.nx, -normal.ny);
        d.aspect += (0.56 - d.aspect) * 0.13;
        const load = Math.max(1, d.radius / 4);
        const pressed = touch?.down && Math.hypot(d.x - touch.x, d.y - touch.y) < 18;
        if (!pressed && normal.ny < -0.42 && d.age * load < 3.9 * d.hold) return;
        d.state = normal.ny < -0.72 ? 'face' : 'rim';
        if (d.state === 'face') {
          d.x = d.ax - normal.nx * d.radius * 0.65;
          d.y = d.ay - normal.ny * d.radius * 0.65;
          d.vy += 5;
        }
        d.age = 0;
        return;
      }

      if (d.state === 'face') {
        if (d.radius < 1.4 && d.age > 1.7) {
          d.radius = Math.max(0, d.radius - 1.3 * dt);
          d.volume = d.radius ** 3;
          if (d.radius < 0.12) {
            d.state = 'empty';
            return;
          }
        }
        const pinned =
          d.age < d.hold &&
          d.radius < 5.4 &&
          !(touch?.down && Math.hypot(d.x - touch.x, d.y - touch.y) < 20);
        const drag = pinned ? 16 : 8;
        d.vx += (dx - drag * d.vx) * dt;
        d.vy += (GRAVITY * (pinned ? 0.032 : 0.5) + dy - drag * d.vy) * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.angle = pinned ? d.angle * 0.88 : Math.atan2(d.vx, Math.max(1, d.vy));
        d.aspect += ((pinned ? 0.59 : 1.14) - d.aspect) * 0.12;
        const gap = boundary(d.x, d.y, w, h, r, normal);
        if (gap < -0.6 || d.vx * normal.nx + d.vy * normal.ny <= 0) return;
        d.ax = d.x - normal.nx * gap;
        d.ay = d.y - normal.ny * gap;
        d.age = 0;
        d.state = 'rim';
      }

      boundary(d.ax, d.ay, w, h, r, normal);
      const tx = -normal.ny, ty = normal.nx;
      let speed = d.vx * tx + d.vy * ty;
      speed += ((GRAVITY + dy) * ty + dx * tx - 3.7 * speed) * dt;
      d.ax += tx * speed * dt;
      d.ay += ty * speed * dt;
      const gap = boundary(d.ax, d.ay, w, h, r, normal);
      d.ax -= gap * normal.nx;
      d.ay -= gap * normal.ny;
      d.vx = -normal.ny * speed;
      d.vy = normal.nx * speed;

      if (normal.ny < -0.88 && d.age > 0.28 && Math.abs(speed) < 26) {
        d.state = 'face';
        d.x = d.ax - normal.nx * d.radius * 0.8;
        d.y = d.ay - normal.ny * d.radius * 0.8;
        d.vy = 5;
        d.age = 0;
        d.neck = 0;
        return;
      }

      const underside = Math.max(0, normal.ny);
      const load = (underside * d.volume) / (5.5 * d.radius);
      d.strain += Math.max(0, load - 0.13) * dt;
      const rest = d.radius * (0.27 + underside * 0.28 + load * 0.78 + d.strain * 1.85);
      d.extensionV += (66 * (rest - d.extension) - 15 * d.extensionV) * dt;
      d.extension += d.extensionV * dt;
      d.x = d.ax + normal.nx * Math.min(d.extension, d.radius * 0.4);
      d.y = d.ay + normal.ny * Math.min(d.extension, d.radius * 0.4) + Math.max(0, d.extension - d.radius * 0.4);
      const pinch = Math.max(0, Math.min(1, (d.extension / d.radius - 2.3) / 0.95));
      d.neck = Math.max(0, d.radius * (0.79 - 0.22 * d.strain)) * (1 - pinch * pinch * (3 - 2 * pinch));
      d.angle = Math.atan2(normal.nx * 0.6, 0.7 + underside);
      d.aspect += (1 + 0.2 * underside + 0.17 * Math.min(2, d.strain) - d.aspect) * 0.12;
      if (d.extension > d.radius * 3.25 && underside > 0.42) {
        d.state = 'free';
        d.age = 0;
        d.vy += d.extensionV;
        d.neck = 0;
      }
    }

    function combine() {
      for (let i = 0; i < drops.length; i++) {
        const a = drops[i];
        if (a.state === 'empty') continue;
        for (let j = i + 1; j < drops.length; j++) {
          const b = drops[j];
          if (b.state !== a.state) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const distance = Math.hypot(dx, dy);
          const pooled = a.state === 'face' || a.state === 'crest';
          const reach = (a.radius + b.radius) * (pooled ? 1.35 : 1);
          if (distance >= reach) continue;
          if (distance > 0.6 * reach) {
            const fraction = b.volume / (a.volume + b.volume);
            const pull = STEP * 125 * (1 - distance / reach);
            a.vx += dx * pull * fraction;
            a.vy += dy * pull * fraction;
            b.vx -= dx * pull * (1 - fraction);
            b.vy -= dy * pull * (1 - fraction);
            continue;
          }
          const volume = a.volume + b.volume;
          const weight = b.volume / volume;
          for (const key of ['x', 'y', 'vx', 'vy', 'ax', 'ay', 'extension', 'extensionV', 'strain']) {
            a[key] += (b[key] - a[key]) * weight;
          }
          a.volume = volume;
          a.radius = Math.cbrt(volume);
          if (pooled) {
            if (a.state === 'face') a.age = 0;
            a.aspect = 0.62;
          }
          b.state = 'empty';
        }
      }
    }

    function integrate(touch) {
      delay -= STEP;
      if (delay <= 0) {
        emit();
        delay = 0.55 + random() * 0.72;
      }
      for (const d of drops) if (d.state !== 'empty') updateDrop(d, STEP, touch);
      combine();
      flySplashes();
    }

    return {
      drops,
      splashes,
      fit(width, height, radius) {
        if (width === w && height === h && radius === r) return;
        w = width; h = height; r = radius;
        for (const d of drops) d.state = 'empty';
        for (const s of splashes) s.radius = 0;
        delay = remainder = 0;
        if (w && h) {
          for (const [i, side] of [-1, 1].entries()) {
            const x = side * Math.max(0, w - r * 0.9) * (0.68 + random() * 0.22);
            const corner = Math.max(0, Math.abs(x) - w + r);
            const y = -h + r - Math.sqrt(Math.max(0, r * r - corner * corner));
            place(drops[i], 'crest', x, y, 2.7 + random() * 1.1);
            drops[i].aspect = 0.59;
          }
          for (let i = 0; i < 84; i++) integrate(null);
        }
      },
      advance(dt, touch) {
        if (!w || !h) return;
        remainder += Math.min(dt, 0.08);
        while (remainder >= STEP) {
          integrate(touch);
          remainder -= STEP;
        }
      },
      press(x, y) {
        if (!w || !h) return;
        const gap = boundary(x, y, w, h, r, normal);
        x -= Math.max(0, gap + 1) * normal.nx;
        y -= Math.max(0, gap + 1) * normal.ny;
        const close = drops.find(
          (d) => (d.state === 'face' || d.state === 'rim' || d.state === 'crest') &&
            Math.hypot(d.x - x, d.y - y) < 16
        );
        if (close) {
          close.volume += 8;
          close.radius = Math.cbrt(close.volume);
          splash(close, close.x, close.y, 105);
          close.aspect = 0.56;
          if (close.state === 'crest') close.age = 4 * close.hold;
          close.vy += 14;
          return;
        }
        const d = drops.find((item) => item.state === 'empty') || drops.find((item) => item.state === 'fall');
        if (d) {
          place(d, 'face', x, y, 2.25);
          d.vy = 10;
        }
      },
    };
  }

  function mountHeroRimInk() {
    const cta = document.getElementById('liquid-primary-cta');
    const canvas = document.getElementById('rim-ink-canvas');
    if (!cta || !canvas) return null;

    const ctx = canvas.getContext('2d');
    const sim = createRimPhysics(0);
    let visible = true;
    let raf = 0;
    let prev = 0;
    let cx = 0, cy = 0;

    function resize() {
      const cRect = canvas.getBoundingClientRect();
      const bRect = cta.getBoundingClientRect();
      if (!cRect.width || !bRect.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cRect.width * dpr);
      canvas.height = Math.round(cRect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = bRect.left - cRect.left + bRect.width * 0.5;
      cy = bRect.top - cRect.top + bRect.height * 0.5;
      const radius = Math.min(bRect.width * 0.5, bRect.height * 0.5);
      sim.fit(bRect.width * 0.5, bRect.height * 0.5, radius);
      renderDrops();
    }

    function renderDrops() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Draw viscous obsidian ink drops & specular catchlights
      for (const d of sim.drops) {
        if (d.state === 'empty' || d.radius < 0.4) continue;
        const x = cx + d.x;
        const y = cy + d.y;
        const rx = d.radius / Math.sqrt(Math.max(0.4, d.aspect));
        const ry = d.radius * Math.sqrt(Math.max(0.4, d.aspect));

        // Hanging neck bridge
        if (d.neck > 0.35 && d.state === 'rim') {
          ctx.beginPath();
          ctx.moveTo(cx + d.ax - d.neck * 0.6, cy + d.ay);
          ctx.quadraticCurveTo(cx + (d.ax + d.x) * 0.5, cy + (d.ay + d.y) * 0.5, x - rx * 0.5, y);
          ctx.lineTo(x + rx * 0.5, y);
          ctx.quadraticCurveTo(cx + (d.ax + d.x) * 0.5, cy + (d.ay + d.y) * 0.5, cx + d.ax + d.neck * 0.6, cy + d.ay);
          ctx.closePath();
          ctx.fillStyle = 'rgba(8, 12, 18, 0.9)';
          ctx.fill();
        }

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(d.angle);
        ctx.drawImage(beadSprite, -rx * 1.15, -ry * 1.15, rx * 2.3, ry * 2.3);
        ctx.restore();
      }

      for (const s of sim.splashes) {
        if (s.radius <= 0.25) continue;
        ctx.beginPath();
        ctx.arc(cx + s.x, cy + s.y, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(180, 224, 242, 0.62)';
        ctx.fill();
      }
    }

    // Bake obsidian ink bead sprite once (eliminates 480 createRadialGradient allocations/sec)
    const beadSprite = document.createElement('canvas');
    beadSprite.width = beadSprite.height = 64;
    {
      const bctx = beadSprite.getContext('2d');
      bctx.translate(32, 32);
      const r = 24;
      const grad = bctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.1, 0, 0, r * 1.25);
      grad.addColorStop(0, 'rgba(56, 74, 58, 0.94)');
      grad.addColorStop(0.55, 'rgba(20, 32, 24, 0.96)');
      grad.addColorStop(1, 'rgba(9, 16, 12, 0.92)');
      bctx.beginPath();
      bctx.arc(0, 0, r, 0, Math.PI * 2);
      bctx.fillStyle = grad;
      bctx.fill();
      bctx.strokeStyle = 'rgba(235, 224, 184, 0.45)';
      bctx.lineWidth = 2.4;
      bctx.stroke();
      bctx.beginPath();
      bctx.ellipse(-r * 0.28, -r * 0.3, r * 0.36, r * 0.22, -0.4, 0, Math.PI * 2);
      bctx.fillStyle = 'rgba(255, 252, 236, 0.82)';
      bctx.fill();
    }

    let pressBurstUntil = 0;

    function stop() {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    function tick(now) {
      raf = 0;
      if (!visible || document.hidden || isMotionBlocked() || isDialogOpen()) return;
      const minStep = now < pressBurstUntil ? 0 : 32;
      if (!prev || now - prev >= minStep) {
        const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0.032;
        prev = now;
        sim.advance(dt, null);
        renderDrops();
      }
      raf = requestAnimationFrame(tick);
    }

    function wake() {
      if (!raf && visible && !document.hidden && !isMotionBlocked() && !isDialogOpen()) {
        prev = 0;
        raf = requestAnimationFrame(tick);
      }
    }

    cta.addEventListener('pointerdown', (e) => {
      if (isMotionBlocked()) return;
      const r = cta.getBoundingClientRect();
      pressBurstUntil = performance.now() + 1200;
      sim.press(e.clientX - r.left - r.width * 0.5, e.clientY - r.top - r.height * 0.5);
      wake();
    });

    new ResizeObserver(resize).observe(cta);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }, { threshold: 0.05 }).observe(cta);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else {
        wake();
      }
    });

    resize();
    wake();
    return { wake, stop, renderDrops };
  }

  /* ------------------------------------------------------------------------
     2. Shade Glass Button Press + Surface-Only Magnetic Attraction & Glint
     ------------------------------------------------------------------------ */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const activeWaves = new Map();
  const magStates = new Map();
  let waveRaf = 0;
  let magRaf = 0;
  let magPointer = null;

  function isMagneticCandidate(el) {
    return (
      el.classList.contains('moss-rim-btn') ||
      el.classList.contains('sumi-btn') ||
      el.classList.contains('folio-expand-btn') ||
      el.classList.contains('folio-step-btn') ||
      el.classList.contains('dialog-close') ||
      el.classList.contains('pill-toggle') ||
      el.id === 'sky-toggle' ||
      el.id === 'lab-play'
    );
  }

  function clearMagnetic(el, st) {
    st.tx = 0;
    st.ty = 0;
    st.cx = 0;
    st.cy = 0;
    st.tga = 0;
    st.ga = 0;
    el.style.setProperty('--mag-x', '0px');
    el.style.setProperty('--mag-y', '0px');
    el.style.setProperty('--glint-a', '0');
  }

  function stepMagnetic(now) {
    magRaf = 0;
    const blocked = isMotionBlocked();
    const openDlg = document.querySelector('dialog[open]');
    let keepAlive = false;

    // Phase 1: batch all layout reads before any style writes (prevents per-button forced reflow)
    const magBatch = [];
    for (const [el, st] of magStates) {
      if (!el.isConnected) {
        magStates.delete(el);
        continue;
      }
      if (blocked || !finePointer.matches || el.disabled) {
        magBatch.push({ el, st, reset: true, rect: null, allowShift: false });
        continue;
      }
      const lockedByDialog = openDlg && !openDlg.contains(el);
      const allowShift = isMagneticCandidate(el);
      let rect = null;
      if (magPointer && !lockedByDialog && el.offsetWidth > 0 && el.offsetHeight > 0) {
        rect = el.getBoundingClientRect();
      }
      magBatch.push({ el, st, reset: false, rect, allowShift });
    }

    // Phase 2: compute springs & batch all style writes
    for (let i = 0; i < magBatch.length; i++) {
      const { el, st, reset, rect, allowShift } = magBatch[i];
      if (reset) {
        if (st.cx || st.cy || st.ga) clearMagnetic(el, st);
        continue;
      }

      const dt = st.prev ? Math.min(0.04, (now - st.prev) / 1000) : 0.016;
      st.prev = now;

      if (rect) {
        const isPrimary = el.classList.contains('moss-rim-btn') || el.classList.contains('sumi-btn');
        const prox = allowShift ? (isPrimary ? 30 : 14) : 0;
        const dxOut = Math.max(0, rect.left - magPointer.x, magPointer.x - rect.right);
        const dyOut = Math.max(0, rect.top - magPointer.y, magPointer.y - rect.bottom);
        const distOut = Math.hypot(dxOut, dyOut);
        const inside = dxOut === 0 && dyOut === 0;

        if (inside || (prox > 0 && distOut < prox)) {
          const pull = inside ? 1 : Math.pow(1 - distOut / prox, 1.45);
          const nx = Math.max(-1, Math.min(1, (magPointer.x - (rect.left + rect.width * 0.5)) / (rect.width * 0.5 + prox)));
          const ny = Math.max(-1, Math.min(1, (magPointer.y - (rect.top + rect.height * 0.5)) / (rect.height * 0.5 + prox)));
          const maxX = isPrimary ? 5.5 : 3.2;
          const maxY = isPrimary ? 3.8 : 2.2;
          st.tx = allowShift ? nx * maxX * pull : 0;
          st.ty = allowShift ? ny * maxY * pull : 0;
          st.gx = Math.max(0, Math.min(rect.width, magPointer.x - rect.left));
          st.gy = Math.max(0, Math.min(rect.height, magPointer.y - rect.top));
          st.tga = inside ? 1 : pull * 0.55;
        } else {
          st.tx = 0;
          st.ty = 0;
          st.tga = 0;
        }
      } else {
        st.tx = 0;
        st.ty = 0;
        st.tga = 0;
      }

      const k = 1 - Math.exp(-dt * 15);
      const prevCx = st.cx;
      st.cx += (st.tx - st.cx) * k;
      st.cy += (st.ty - st.cy) * k;
      st.ga += (st.tga - st.ga) * (1 - Math.exp(-dt * 12));
      // Elastic shear lagging behind pointer velocity (refract-liquid-glass shoulder feel)
      const velX = dt > 0 ? (st.cx - prevCx) / dt : 0;
      const targetSkew = Math.max(-2.6, Math.min(2.6, velX * -0.022));
      st.skew = (st.skew || 0) + (targetSkew - (st.skew || 0)) * (1 - Math.exp(-dt * 14));

      if (Math.abs(st.cx) < 0.03 && st.tx === 0) st.cx = 0;
      if (Math.abs(st.cy) < 0.03 && st.ty === 0) st.cy = 0;
      if (Math.abs(st.skew) < 0.02 && st.tx === 0) st.skew = 0;
      if (st.ga < 0.01 && st.tga === 0) st.ga = 0;

      el.style.setProperty('--mag-x', st.cx.toFixed(2) + 'px');
      el.style.setProperty('--mag-y', st.cy.toFixed(2) + 'px');
      el.style.setProperty('--mag-skew', st.skew.toFixed(2) + 'deg');
      if (st.ga > 0.005) {
        el.style.setProperty('--glint-x', st.gx.toFixed(1) + 'px');
        el.style.setProperty('--glint-y', st.gy.toFixed(1) + 'px');
      }
      el.style.setProperty('--glint-a', st.ga.toFixed(3));

      if (
        Math.abs(st.tx - st.cx) > 0.04 ||
        Math.abs(st.ty - st.cy) > 0.04 ||
        Math.abs(st.skew) > 0.03 ||
        Math.abs(st.tga - st.ga) > 0.012
      ) {
        keepAlive = true;
      } else {
        st.prev = 0;
      }
    }

    if (keepAlive) {
      magRaf = requestAnimationFrame(stepMagnetic);
    }
  }

  function wakeMagnetic() {
    if (!magRaf && magStates.size > 0 && !isMotionBlocked() && finePointer.matches) {
      magRaf = requestAnimationFrame(stepMagnetic);
    }
  }

  function resetAllMagnetic() {
    magPointer = null;
    for (const [el, st] of magStates) {
      if (isMotionBlocked()) clearMagnetic(el, st);
      else {
        st.tx = 0;
        st.ty = 0;
        st.tga = 0;
      }
    }
    if (!isMotionBlocked()) wakeMagnetic();
  }

  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch' || isMotionBlocked() || !finePointer.matches) return;
      magPointer = { x: e.clientX, y: e.clientY };
      wakeMagnetic();
    },
    { passive: true }
  );
  window.addEventListener('pointerleave', resetAllMagnetic);
  window.addEventListener('pointercancel', resetAllMagnetic);
  window.addEventListener('blur', resetAllMagnetic);
  window.addEventListener('scroll', () => {
    if (magPointer) wakeMagnetic();
  }, { passive: true });

  function stepWaves(now) {
    waveRaf = 0;
    const blocked = isMotionBlocked();

    // Phase 1: read all button & ink rects before writing any style properties
    const waveBatch = [];
    for (const [el, state] of activeWaves) {
      const rect = el.getBoundingClientRect();
      const ink = el.querySelector('strong[data-ink]');
      const inkRect = ink ? ink.getBoundingClientRect() : null;
      waveBatch.push({ el, state, rect, ink, inkRect });
    }

    // Phase 2: apply wave physics & style updates
    for (let i = 0; i < waveBatch.length; i++) {
      const { el, state, rect, ink, inkRect } = waveBatch[i];
      const dt = state.prev ? Math.min(0.04, (now - state.prev) / 1000) : 0.016;
      state.prev = now;
      state.hold += (state.targetHold - state.hold) * (1 - Math.exp(-dt * 24));
      if (blocked) state.hold = state.targetHold;

      const cx = rect.width * state.contact[0];
      const cy = rect.height * state.contact[1];
      const reach = Math.hypot(
        Math.max(cx, rect.width - cx),
        1.18 * Math.max(cy, rect.height - cy)
      );

      const age = (now - state.releasedAt) / 1000;
      const duration = 0.82;
      const waveActive = !blocked && age >= 0 && age < duration;
      const t = waveActive ? age / duration : 0;
      const front = waveActive ? (1 - Math.pow(1 - t, 1.65)) * (reach + 36) : 1;
      const alpha = waveActive ? Math.sin(Math.min(1, t * 1.15) * Math.PI) * (1 - t * 0.72) : 0;

      const pressSx = blocked ? 1 : 1 - state.hold * 0.024 + (waveActive ? Math.sin(t * Math.PI) * 0.012 : 0);
      const pressSy = blocked ? 1 : 1 - state.hold * 0.042 + (waveActive ? Math.sin(t * Math.PI) * 0.014 : 0);

      el.style.setProperty('--btn-cx', cx.toFixed(1) + 'px');
      el.style.setProperty('--btn-cy', cy.toFixed(1) + 'px');
      el.style.setProperty('--hold', state.hold.toFixed(3));
      el.style.setProperty('--press-sx', pressSx.toFixed(4));
      el.style.setProperty('--press-sy', pressSy.toFixed(4));
      el.style.setProperty('--wave-r', Math.max(1, front).toFixed(1) + 'px');
      el.style.setProperty('--wave-alpha', alpha.toFixed(3));

      if (ink && inkRect) {
        ink.style.setProperty('--rx', Math.max(1, front).toFixed(1) + 'px');
        ink.style.setProperty('--ry', Math.max(1, front / 1.18).toFixed(1) + 'px');
        ink.style.setProperty('--contact-x', (rect.left + cx - inkRect.left).toFixed(1) + 'px');
        ink.style.setProperty('--contact-y', (rect.top + cy - inkRect.top).toFixed(1) + 'px');
        ink.style.setProperty('--fringe', waveActive ? (0.85 * (1 - t)).toFixed(3) : '0');
        ink.style.setProperty('--ink-x', '0px');
        ink.style.setProperty('--ink-y', '0px');
      }

      const settled = Math.abs(state.targetHold - state.hold) < 0.004 && !waveActive;
      if (settled) {
        el.style.setProperty('--hold', '0');
        el.style.setProperty('--press-sx', '1');
        el.style.setProperty('--press-sy', '1');
        el.style.setProperty('--wave-alpha', '0');
        if (ink) {
          ink.style.setProperty('--fringe', '0');
          ink.style.setProperty('--ink-x', '0px');
          ink.style.setProperty('--ink-y', '0px');
        }
        activeWaves.delete(el);
      }
    }

    if (activeWaves.size > 0) {
      waveRaf = requestAnimationFrame(stepWaves);
    }
  }

  function ensureWaveLoop() {
    if (!waveRaf && activeWaves.size > 0) {
      waveRaf = requestAnimationFrame(stepWaves);
    }
  }

  function getState(el) {
    let state = activeWaves.get(el);
    if (!state) {
      state = { contact: [0.5, 0.5], hold: 0, targetHold: 0, releasedAt: -Infinity, prev: 0 };
      activeWaves.set(el, state);
    }
    return state;
  }

  function bindGlassPress(el) {
    if (!el || el.dataset.glassBound === '1') return;
    el.dataset.glassBound = '1';

    if (!el.querySelector('.btn-wave-layer')) {
      const layer = document.createElement('span');
      layer.className = 'btn-wave-layer';
      layer.setAttribute('aria-hidden', 'true');
      el.prepend(layer);
    }

    magStates.set(el, { tx: 0, ty: 0, cx: 0, cy: 0, gx: 0, gy: 0, ga: 0, tga: 0, prev: 0 });
    el.classList.add('has-glass-surface');

    let pointerId = null;

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const r = el.getBoundingClientRect();
      const state = getState(el);
      state.contact = [
        Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))),
        Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height))),
      ];
      state.targetHold = 1;
      state.releasedAt = -Infinity;
      pointerId = e.pointerId;
      el.classList.add('is-held');
      ensureWaveLoop();
    });

    function release(triggerWave) {
      if (pointerId === null && !el.classList.contains('is-held')) return;
      pointerId = null;
      el.classList.remove('is-held');
      const state = getState(el);
      state.targetHold = 0;
      if (triggerWave && !isMotionBlocked()) {
        state.releasedAt = performance.now();
      }
      ensureWaveLoop();
    }

    el.addEventListener('pointerup', (e) => {
      if (pointerId !== null && e.pointerId !== pointerId) return;
      const r = el.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      release(inside);
    });

    el.addEventListener('pointercancel', () => {
      release(false);
      const st = magStates.get(el);
      if (st) {
        st.tx = st.ty = st.tga = 0;
        wakeMagnetic();
      }
    });
    el.addEventListener('pointerleave', () => {
      if (pointerId !== null) release(false);
      const st = magStates.get(el);
      if (st) {
        st.tx = st.ty = st.tga = 0;
        wakeMagnetic();
      }
    });
    el.addEventListener('blur', () => {
      release(false);
      const st = magStates.get(el);
      if (st) {
        st.tx = st.ty = st.tga = 0;
        wakeMagnetic();
      }
    });

    el.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
        const state = getState(el);
        state.contact = [0.5, 0.5];
        state.targetHold = 1;
        state.releasedAt = -Infinity;
        el.classList.add('is-held');
        ensureWaveLoop();
      }
    });

    el.addEventListener('keyup', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        release(true);
      }
    });
  }

  let rimHandle = null;

  function init() {
    document.querySelectorAll('.glass-press').forEach(bindGlassPress);
    if (!rimHandle) rimHandle = mountHeroRimInk();
  }

  function onMotionChange() {
    if (isMotionBlocked()) {
      for (const [el, st] of magStates) clearMagnetic(el, st);
    }
    if (rimHandle) {
      if (isMotionBlocked() || isDialogOpen()) {
        rimHandle.stop();
        if (isMotionBlocked()) rimHandle.renderDrops();
      } else {
        rimHandle.wake();
      }
    }
  }

  reducedMotion.addEventListener('change', onMotionChange);

  window.GardenLiquidGlass = { init, bindGlassPress, onMotionChange };
})();
