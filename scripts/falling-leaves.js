/**
 * Falling Leaves (2D Canvas Aerodynamic Tumble + Coupled Slip + Dual Face/Back Sprites)
 * Adapted from MengTo/Skills: agent-skills/web-design/falling-leaves
 * Renders restrained autumn Kyoto maple & ginkgo leaves across woodland chapters
 * with 0 WebGL overhead, viewport-scaled density, visibility pausing, and composed reduced-motion still.
 */
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }
  function isDialogOpen() {
    return !!document.querySelector('dialog[open]');
  }

  // Pre-render dual-face botanical leaf sprites (maple & ginkgo) once at high-res
  function bakeLeafSprite(kind, faceColor, veinColor, backColor) {
    function drawOne(fill, vein, isBack) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      g.translate(32, 34);
      g.fillStyle = fill;
      g.strokeStyle = vein;
      g.lineWidth = 1.1;
      g.lineCap = 'round';
      g.lineJoin = 'round';

      if (kind === 'maple') {
        g.beginPath();
        g.moveTo(0, 18);
        g.lineTo(0, 8);
        // 5-lobed Japanese momiji silhouette
        g.bezierCurveTo(6, 10, 14, 12, 20, 6);
        g.bezierCurveTo(15, 3, 12, 1, 14, -2);
        g.bezierCurveTo(20, -4, 24, -10, 22, -16);
        g.bezierCurveTo(15, -13, 10, -10, 8, -12);
        g.bezierCurveTo(10, -19, 6, -26, 0, -29);
        g.bezierCurveTo(-6, -26, -10, -19, -8, -12);
        g.bezierCurveTo(-10, -10, -15, -13, -22, -16);
        g.bezierCurveTo(-24, -10, -20, -4, -14, -2);
        g.bezierCurveTo(-12, 1, -15, 3, -20, 6);
        g.bezierCurveTo(-14, 12, -6, 10, 0, 8);
        g.closePath();
        g.fill();
        g.globalAlpha = isBack ? 0.35 : 0.55;
        g.beginPath();
        g.moveTo(0, 18);
        g.lineTo(0, -23);
        g.moveTo(0, 2);
        g.lineTo(16, -12);
        g.moveTo(0, 2);
        g.lineTo(-16, -12);
        g.moveTo(0, 5);
        g.lineTo(14, 6);
        g.moveTo(0, 5);
        g.lineTo(-14, 6);
        g.stroke();
      } else {
        // Fan-shaped Kyoto ginkgo leaf
        g.beginPath();
        g.moveTo(0, 18);
        g.quadraticCurveTo(2, 6, 18, -8);
        g.bezierCurveTo(22, -18, 12, -26, 2, -23);
        g.lineTo(0, -16);
        g.lineTo(-2, -23);
        g.bezierCurveTo(-12, -26, -22, -18, -18, -8);
        g.quadraticCurveTo(-2, 6, 0, 18);
        g.closePath();
        g.fill();
        g.globalAlpha = isBack ? 0.3 : 0.5;
        g.beginPath();
        g.moveTo(0, 18);
        g.lineTo(0, -15);
        g.moveTo(0, 4);
        g.lineTo(11, -17);
        g.moveTo(0, 4);
        g.lineTo(-11, -17);
        g.stroke();
      }
      return c;
    }
    return {
      face: drawOne(faceColor, veinColor, false),
      back: drawOne(backColor, veinColor, true),
    };
  }

  let spriteBank = null;
  function getSprites() {
    if (spriteBank) return spriteBank;
    spriteBank = [
      bakeLeafSprite('maple', '#a63e28', '#5c1e12', '#c47b60'),
      bakeLeafSprite('maple', '#c25b32', '#6e2e16', '#d49a76'),
      bakeLeafSprite('maple', '#8d3322', '#4c170e', '#ab6c58'),
      bakeLeafSprite('ginkgo', '#cfab58', '#836726', '#dfc98d'),
      bakeLeafSprite('ginkgo', '#b8883e', '#6f4e1c', '#cfb07a'),
    ];
    return spriteBank;
  }

  const controllers = [];

  function mountStage(section, opts) {
    if (!section) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'falling-leaves-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    if (opts.overContent) canvas.classList.add('over-content');
    section.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    const sprites = getSprites();
    let w = 0, h = 0;
    let leaves = [];
    let visible = false;
    let raf = 0;
    let last = 0;
    let seed = opts.seed || 7331;

    function rand() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function makeLeaf(layer, randomY) {
      // Three depth layers: far (0), mid (1), near (2)
      const scale =
        layer === 0 ? 0.34 + rand() * 0.16 :
        layer === 1 ? 0.56 + rand() * 0.28 :
        1.02 + rand() * 0.52;
      const fall =
        layer === 0 ? 18 + rand() * 14 :
        layer === 1 ? 30 + rand() * 20 :
        48 + rand() * 26;
      const alpha =
        layer === 0 ? 0.26 + rand() * 0.14 :
        layer === 1 ? 0.48 + rand() * 0.26 :
        0.54 + rand() * 0.24;
      const startX = opts.rightBiased
        ? w * (0.32 + rand() * 0.72)
        : rand() * (w + 60) - 30;
      return {
        layer,
        sprite: sprites[Math.floor(rand() * sprites.length)],
        x: startX,
        y: randomY ? rand() * h : -34 - rand() * 80,
        size: 28 * scale,
        fall,
        spin: rand() * Math.PI * 2,
        spinRate: (0.9 + rand() * 1.45) * (rand() < 0.5 ? -1 : 1),
        roll: rand() * Math.PI * 2,
        rollRate: (0.28 + rand() * 0.62) * (rand() < 0.5 ? -1 : 1),
        slip: 26 + rand() * 34 + layer * 14,
        wind: -(6 + rand() * 10),
        alpha,
      };
    }

    function rebuild() {
      const rect = section.getBoundingClientRect();
      w = Math.round(rect.width);
      h = Math.round(rect.height);
      if (w < 40 || h < 40) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Scale authored count by viewport area so phones never look overcrowded
      const k = Math.max(0.45, Math.min(1.25, Math.sqrt((w * h) / (1440 * 900))));
      const total = Math.max(4, Math.round((opts.count || 12) * k));
      const nearN = Math.max(1, Math.min(3, Math.round(total * 0.18)));
      const farN = Math.max(1, Math.round(total * 0.32));
      const midN = Math.max(2, total - nearN - farN);

      leaves = [];
      for (let i = 0; i < farN; i++) leaves.push(makeLeaf(0, true));
      for (let i = 0; i < midN; i++) leaves.push(makeLeaf(1, true));
      for (let i = 0; i < nearN; i++) leaves.push(makeLeaf(2, true));
      draw(0);
    }

    function draw(dt) {
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);

      for (const l of leaves) {
        if (dt > 0) {
          l.spin += l.spinRate * dt;
          l.roll += l.rollRate * dt;
          // Aerodynamic slip coupled 90 deg out of phase with tumble (fastest edge-on)
          l.x += (Math.sin(l.spin) * l.slip + l.wind) * dt;
          l.y += l.fall * dt;

          if (l.y > h + 44) {
            l.y = -36 - rand() * 44;
            l.x = opts.rightBiased ? w * (0.28 + rand() * 0.76) : rand() * (w + 60) - 30;
          }
          if (l.x < -56) l.x = w + 46;
          else if (l.x > w + 56) l.x = -46;
        }

        const c = Math.cos(l.spin);
        const img = c < 0 ? l.sprite.back : l.sprite.face;
        const quietFactor = opts.rightBiased && l.x < w * 0.44 ? 0.48 : 1;

        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.roll);
        // True long-axis tumble crossing zero (edge-on thinness)
        ctx.scale(Math.abs(c) < 0.04 ? (c < 0 ? -0.04 : 0.04) : c, 1);
        ctx.globalAlpha = l.alpha * quietFactor;
        ctx.drawImage(img, -l.size * 0.5, -l.size * 0.5, l.size, l.size);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      raf = 0;
      if (!visible || document.hidden || isMotionBlocked() || isDialogOpen()) return;
      if (!last || now - last >= 32) {
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.033;
        last = now;
        draw(dt);
      }
      raf = requestAnimationFrame(tick);
    }

    function sync() {
      if (visible && !document.hidden && !isMotionBlocked() && !isDialogOpen()) {
        if (!raf) {
          last = 0;
          raf = requestAnimationFrame(tick);
        }
      } else {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        // Under reduced/paused motion keep one composed still frame rather than hiding
        if (visible) draw(0);
      }
    }

    new ResizeObserver(rebuild).observe(section);
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.02 }
    ).observe(section);

    controllers.push(sync);
    rebuild();
  }

  function init() {
    mountStage(document.getElementById('top'), { count: 9, rightBiased: true, overContent: true, seed: 4109 });
    mountStage(document.getElementById('connect'), { count: 13, rightBiased: false, overContent: true, seed: 8821 });
  }

  function syncAll() {
    for (const fn of controllers) fn();
  }

  document.addEventListener('visibilitychange', syncAll);
  reducedMotion.addEventListener('change', syncAll);

  window.GardenFallingLeaves = { init };
  window.GardenFallingLeavesSync = syncAll;
})();
