(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const cfg = window.SITE_CONFIG;
  const notes = cfg.notes.items;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const paused = () => reduce.matches || document.documentElement.classList.contains('motion-paused');
  const { Fuse } = window.GardenLib;

  function button(parent, text, action) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = text;
    el.onclick = action;
    parent.append(el);
    return el;
  }

  function enhanceGlass(el) {
    if (!el) return;
    if (!el.querySelector('strong[data-ink]')) {
      const label = el.textContent.trim();
      const strong = document.createElement('strong');
      strong.textContent = label;
      strong.setAttribute('data-ink', label);
      el.textContent = '';
      el.append(strong);
    }
    el.classList.add('glass-press');
    window.GardenLiquidGlass?.bindGlassPress(el);
  }

  function setGlassLabel(el, text) {
    if (!el) return;
    const strong = el.querySelector('strong[data-ink]');
    if (strong) {
      strong.textContent = text;
      strong.setAttribute('data-ink', text);
    } else {
      el.textContent = text;
    }
  }

  // ── 1. Creative Lab: 7 Interactive Works Sharing Center-Out Optical Refraction ──
  // 2D/WebGL2 works run eagerly (0 Three.js); 3D exhibits lazy-load a single shared Three.js context.
  const experiments = [
    {
      id: 'ripples',
      kind: 'ripples',
      name: '水波',
      param: '波幅',
      play: '释放水波',
      tip: '轻点标本，观察折射',
      note: 'guitar-and-late-listening',
    },
    {
      id: 'glass',
      kind: 'optical-refract',
      name: '液态玻璃',
      param: '折射',
      play: '滑动透镜',
      tip: '拖拽或移动真 1.46 折射玻璃透镜',
      note: 'mirror-personality-notes',
    },
    {
      id: 'relight',
      kind: 'optical-relight',
      name: '重打光',
      param: '光强',
      play: '切换光位',
      tip: '移动指针为深度标本实时打光',
      note: 'interpersonal-dissection',
    },
    {
      id: 'ink',
      kind: 'ink',
      name: '水墨',
      param: '笔锋',
      play: '试笔',
      tip: '在宣纸上拖动，切出后仍保留笔迹',
      note: 'persona-masks-and-plot',
    },
    {
      id: 'dither',
      kind: 'dither',
      name: '印版',
      param: '光圈',
      play: '固定对比',
      tip: '零 WebGL 暖砂抖动与 ASCII 印版，移动指针透视',
      note: 'cynicism-and-boundaries',
    },
    {
      id: 'inspect',
      kind: '3d-inspect',
      name: '器物·消融',
      param: '消融',
      play: '拿起把玩',
      tip: '悬停吹散粒子，轻点拿起 360° 把玩',
      note: 'vibe-coding-hand-and-mirror',
    },
    {
      id: 'paper',
      kind: '3d-paper',
      name: '和纸',
      param: '透光',
      play: '微距细看',
      tip: '移动观楮皮毛边，调滑杆透竹影',
      note: 'subjectivity-and-openness',
    },
    {
      id: 'flora',
      kind: '3d-flora',
      name: '秋英与蝶',
      param: '微风',
      play: '惊起蓝闪蝶',
      tip: '指针靠近花瓣，惊起停落的蓝青燕尾凤蝶',
      note: 'pitch-and-midnight-matches',
    },
  ];

  const labStage = $('lab-stage');
  const viewport = $('specimen-viewport');
  const surface = $('lab-surface');
  const ditherEl = $('lab-dither');
  const opticalCanvas = $('lab-optical');
  const threeCanvas = $('lab-3d');
  const brush = $('brush');
  const power = $('power');
  const transCanvas = $('lab-transition');
  const transCtx = transCanvas?.getContext('2d');
  const snapCanvas = document.createElement('canvas');
  const snapCtx = snapCanvas.getContext('2d');
  const ctx = brush.getContext('2d');
  brush.width = brush.height = 960;

  let ditherPinned = false;
  let ditherScanRaf = 0;
  let ditherPointerRaf = 0;
  let ditherPending = null;

  function stopDitherScan() {
    if (ditherScanRaf) {
      cancelAnimationFrame(ditherScanRaf);
      ditherScanRaf = 0;
    }
    ditherEl?.classList.remove('is-scanning');
  }

  function runDitherEntryScan() {
    if (!ditherEl || ditherPinned || paused()) return;
    stopDitherScan();
    ditherEl.classList.add('is-scanning');
    const dur = 1420;
    const t0 = performance.now();
    function tick(now) {
      if (!ditherEl || ditherEl.hidden || ditherPinned || paused()) {
        stopDitherScan();
        return;
      }
      const u = Math.min(1, (now - t0) / dur);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      ditherEl.style.setProperty('--dx', (16 + e * 68).toFixed(2) + '%');
      ditherEl.style.setProperty('--dy', (20 + e * 60).toFixed(2) + '%');
      if (u < 1) {
        ditherScanRaf = requestAnimationFrame(tick);
      } else {
        ditherScanRaf = 0;
        ditherEl.classList.remove('is-scanning');
      }
    }
    ditherScanRaf = requestAnimationFrame(tick);
  }

  const opticalCtrl = window.GardenLabOptical?.mount(opticalCanvas) || null;
  let lab3dCtrl = null;
  let lab3dLoading = null;

  let mode = 0;
  let stroke = null;
  let lensX = 50;
  let lensY = 50;
  let switchSeq = 0;
  let switchRaf = 0;
  let usingCssGlassFallback = false;

  const bgCache = new Map();
  function warmImage(src) {
    if (bgCache.has(src)) return bgCache.get(src);
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    bgCache.set(src, img);
    return img;
  }
  const woodlandImg = warmImage('./assets/hero-woodland.webp');
  const inkScrollImg = warmImage('./assets/kyoto-ink-scroll.webp');

  const modes = experiments.map((exp, i) => {
    const btn = button($('lab-modes'), exp.name, () => select(i, true));
    if (exp.kind.startsWith('3d-')) btn.classList.add('is-3d-tab');
    enhanceGlass(btn);
    return btn;
  });
  enhanceGlass($('lab-play'));

  async function ensureLab3D() {
    if (lab3dCtrl) return lab3dCtrl;
    if (!lab3dLoading) {
      const miniLoader = window.GardenFireLoader?.attachMini(labStage, { label: '按需载入 3D 展品' }) || null;
      miniLoader?.step(0.25);
      lab3dLoading = window.GardenLoadScript('./scripts/flora-specimen.js')
        .then(() => { miniLoader?.step(0.55); return window.GardenLoadScript('./scripts/lab-3d.js'); })
        .then(() => { miniLoader?.step(0.82); return window.GardenLab3D?.mount(threeCanvas); })
        .then((ctrl) => {
          lab3dCtrl = ctrl;
          miniLoader?.done();
          return ctrl;
        })
        .catch(() => {
          miniLoader?.done();
          return null;
        });
    }
    return lab3dLoading;
  }

  function lens(x, y) {
    lensX = Math.max(20, Math.min(80, x));
    lensY = Math.max(20, Math.min(80, y));
    const zoom = 1.1 + power.valueAsNumber / 65;
    const size = surface.clientWidth || labStage.clientWidth || 360;
    const ratio = 1344 / 756;
    Object.assign($('lens').style, {
      left: lensX + '%',
      top: lensY + '%',
      backgroundSize: size * zoom * ratio + 'px',
      backgroundPosition:
        size * (0.19 - (lensX / 100 + (ratio - 1) / 2) * zoom) +
        'px ' +
        size * (0.19 - (lensY * zoom) / 100) +
        'px',
    });
  }

  function mark(x, y, pressure) {
    const radius = (3 + power.valueAsNumber * 0.43) * pressure;
    const count = stroke ? Math.ceil(Math.hypot(x - stroke.x, y - stroke.y) / 2) : 1;
    for (let i = 1; i <= count; i++) {
      const xx = stroke ? stroke.x + ((x - stroke.x) * i) / count : x;
      const yy = stroke ? stroke.y + ((y - stroke.y) * i) / count : y;
      ctx.fillStyle = 'rgba(26,37,28,.32)';
      ctx.beginPath();
      ctx.ellipse(xx, yy, radius * 0.52, radius, -0.55, 0, Math.PI * 2);
      ctx.fill();
      for (let j = 0; j < 4; j++)
        ctx.fillRect(xx + (Math.random() - 0.5) * radius * 1.7, yy + radius * Math.random(), 2, 1);
    }
    stroke = { x, y };
  }

  function drawCover(c, img, w, h) {
    if (!img || !img.complete || !img.naturalWidth) return;
    const ir = img.naturalWidth / img.naturalHeight;
    const cr = w / h;
    let dw = w, dh = h, dx = 0, dy = 0;
    if (ir > cr) { dw = h * ir; dx = (w - dw) * 0.5; }
    else { dh = w / ir; dy = (h - dh) * 0.5; }
    try { c.drawImage(img, dx, dy, dw, dh); } catch {}
  }

  function activeSurfaceEl(idx) {
    const kind = experiments[idx]?.kind;
    if (kind === 'ripples') return viewport;
    if (kind === 'ink') return surface;
    if (kind === 'dither') return ditherEl;
    if (kind === 'optical-refract') return usingCssGlassFallback ? surface : opticalCanvas;
    if (kind === 'optical-relight') return opticalCanvas;
    if (kind?.startsWith('3d-')) return threeCanvas;
    return viewport;
  }

  function captureLabWork(fromIdx, w, h) {
    snapCanvas.width = w;
    snapCanvas.height = h;
    snapCtx.clearRect(0, 0, w, h);

    const kind = experiments[fromIdx]?.kind;
    if (kind === 'ripples') {
      if (window.GardenPhotoRipplesSnapshot) {
        window.GardenPhotoRipplesSnapshot(snapCtx, w, h);
      } else {
        const fb = viewport.querySelector('.specimen-fallback');
        if (fb && fb.complete && fb.naturalWidth) {
          try { snapCtx.drawImage(fb, 0, 0, w, h); } catch {}
        }
      }
      return;
    }

    if ((kind === 'optical-refract' && !usingCssGlassFallback) || kind === 'optical-relight') {
      if (opticalCtrl?.snapshot(snapCtx, w, h)) return;
    }

    if (kind?.startsWith('3d-')) {
      if (lab3dCtrl?.snapshot(snapCtx, w, h)) return;
    }

    // Fallback circular snapshot for CSS glass or ink pad
    snapCtx.save();
    snapCtx.beginPath();
    snapCtx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.5, 0, Math.PI * 2);
    snapCtx.clip();

    if (kind === 'optical-refract') {
      snapCtx.fillStyle = '#14231b';
      snapCtx.fillRect(0, 0, w, h);
      drawCover(snapCtx, woodlandImg, w, h);
    } else if (kind === 'ink') {
      snapCtx.fillStyle = '#f3eee1';
      snapCtx.fillRect(0, 0, w, h);
      snapCtx.save();
      snapCtx.globalAlpha = 0.24;
      drawCover(snapCtx, inkScrollImg, w, h);
      snapCtx.restore();
      try { snapCtx.drawImage(brush, 0, 0, w, h); } catch {}
    } else if (kind === 'dither') {
      const baseImg = ditherEl?.querySelector('.dither-base');
      snapCtx.fillStyle = '#141c17';
      snapCtx.fillRect(0, 0, w, h);
      drawCover(snapCtx, baseImg, w, h);
    }
    snapCtx.restore();
  }

  function clearLabTransition() {
    if (switchRaf) {
      cancelAnimationFrame(switchRaf);
      switchRaf = 0;
    }
    for (const el of [viewport, surface, ditherEl, opticalCanvas, threeCanvas]) {
      if (el) el.style.clipPath = '';
    }
    if (transCtx && transCanvas) {
      transCtx.clearRect(0, 0, transCanvas.width, transCanvas.height);
    }
  }

  async function applyModeDOM(i, token) {
    const exp = experiments[i];
    const kind = exp.kind;
    modes.forEach((el, n) => el.setAttribute('aria-pressed', String(n === i)));

    viewport.hidden = kind !== 'ripples';
    surface.hidden = true;
    if (ditherEl) ditherEl.hidden = true;
    stopDitherScan();
    opticalCanvas.hidden = true;
    threeCanvas.hidden = true;
    opticalCtrl?.setMode(null);
    lab3dCtrl?.setMode(null);

    if (kind === 'ink') {
      surface.hidden = false;
      surface.classList.add('paper');
      brush.hidden = false;
      $('lens').hidden = true;
    } else if (kind === 'dither') {
      if (ditherEl) {
        ditherEl.hidden = false;
        ditherEl.classList.toggle('is-pinned', ditherPinned);
        runDitherEntryScan();
      }
    } else if (kind === 'optical-refract') {
      usingCssGlassFallback = false;
      if (opticalCtrl) {
        opticalCanvas.hidden = false;
        const ok = await opticalCtrl.setMode('refract');
        if (token !== switchSeq) return false;
        if (ok) {
          opticalCtrl.setParam(power.valueAsNumber);
        } else {
          usingCssGlassFallback = true;
          opticalCanvas.hidden = true;
          surface.hidden = false;
          surface.classList.remove('paper');
          brush.hidden = true;
          $('lens').hidden = false;
        }
      } else {
        usingCssGlassFallback = true;
        surface.hidden = false;
        surface.classList.remove('paper');
        brush.hidden = true;
        $('lens').hidden = false;
      }
    } else if (kind === 'optical-relight') {
      if (opticalCtrl) {
        opticalCanvas.hidden = false;
        await opticalCtrl.setMode('relight');
        if (token !== switchSeq) return false;
        opticalCtrl.setParam(power.valueAsNumber);
      }
    } else if (kind.startsWith('3d-')) {
      $('lab-tip').textContent = '正在按需加载 3D 展品…';
      const ctrl = await ensureLab3D();
      if (token !== switchSeq) return false;
      if (ctrl) {
        threeCanvas.hidden = false;
        const sub = kind.replace('3d-', '');
        ctrl.setMode(sub);
        ctrl.setParam(power.valueAsNumber);
      } else {
        $('lab-tip').textContent = '当前设备暂不支持 3D WebGL 展品';
      }
    }

    setGlassLabel($('lab-play'), exp.play);
    $('power-name').textContent = exp.param;
    tune();
    window.GardenPhotoRipplesSync?.();
    return true;
  }

  async function runRefractiveTransition(fromIdx, toIdx) {
    const token = ++switchSeq;
    clearLabTransition();

    const size = Math.max(120, Math.round(labStage.clientWidth || 360));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pxW = Math.round(size * dpr);
    const pxH = Math.round(size * dpr);

    captureLabWork(fromIdx, pxW, pxH);
    const ok = await applyModeDOM(toIdx, token);
    if (!ok || token !== switchSeq) return;

    if (paused() || !transCtx || !transCanvas) return;

    transCanvas.width = pxW;
    transCanvas.height = pxH;

    const incomingEl = activeSurfaceEl(toIdx);
    const cx = pxW * 0.5;
    const cy = pxH * 0.5;
    const maxR = Math.hypot(cx, cy) * 1.06;
    const duration = 600;
    const start = performance.now();

    function step(now) {
      if (token !== switchSeq) return;
      if (paused()) {
        clearLabTransition();
        return;
      }

      const raw = Math.min(1, Math.max(0, (now - start) / duration));
      const t = 1 - Math.pow(1 - raw, 2.15);
      const r = t * maxR;
      const band = Math.max(18, pxW * (0.095 - raw * 0.03));

      if (incomingEl) {
        incomingEl.style.clipPath = `circle(${(r / dpr).toFixed(1)}px at 50% 50%)`;
      }

      transCtx.clearRect(0, 0, pxW, pxH);

      const outerAlpha = 1 - Math.max(0, (raw - 0.58) / 0.42);
      if (outerAlpha > 0.01 && r < maxR) {
        transCtx.save();
        transCtx.globalAlpha = outerAlpha;
        transCtx.beginPath();
        transCtx.rect(0, 0, pxW, pxH);
        transCtx.arc(cx, cy, Math.max(0, r + band * 0.12), 0, Math.PI * 2, true);
        transCtx.clip('evenodd');
        transCtx.drawImage(snapCanvas, 0, 0, pxW, pxH);
        transCtx.restore();
      }

      const ringAlpha = Math.sin(Math.min(1, raw * 1.15) * Math.PI) * (1 - raw * 0.42);
      if (ringAlpha > 0.015 && r > 4) {
        const slices = [
          { rIn: Math.max(0, r - band * 0.35), rOut: r + band * 0.22, scale: 1.068, alpha: 0.82 },
          { rIn: r + band * 0.16, rOut: r + band * 0.62, scale: 1.032, alpha: 0.66 },
          { rIn: r + band * 0.56, rOut: r + band * 1.05, scale: 0.982, alpha: 0.46 },
        ];
        for (const sl of slices) {
          transCtx.save();
          transCtx.globalAlpha = ringAlpha * sl.alpha;
          transCtx.beginPath();
          transCtx.arc(cx, cy, sl.rOut, 0, Math.PI * 2);
          if (sl.rIn > 0.5) transCtx.arc(cx, cy, sl.rIn, 0, Math.PI * 2, true);
          transCtx.clip('evenodd');
          transCtx.translate(cx, cy);
          transCtx.scale(sl.scale, sl.scale);
          transCtx.drawImage(snapCanvas, -cx, -cy, pxW, pxH);
          transCtx.restore();
        }

        transCtx.save();
        transCtx.globalCompositeOperation = 'lighter';
        transCtx.strokeStyle = `rgba(157, 216, 232, ${(ringAlpha * 0.52).toFixed(3)})`;
        transCtx.lineWidth = Math.max(1.5, band * 0.14);
        transCtx.beginPath();
        transCtx.arc(cx, cy, r + band * 0.16, 0, Math.PI * 2);
        transCtx.stroke();

        transCtx.strokeStyle = `rgba(242, 207, 160, ${(ringAlpha * 0.68).toFixed(3)})`;
        transCtx.lineWidth = Math.max(1.2, band * 0.1);
        transCtx.beginPath();
        transCtx.arc(cx, cy, Math.max(1, r - band * 0.06), 0, Math.PI * 2);
        transCtx.stroke();
        transCtx.restore();
      }

      if (raw < 1) switchRaf = requestAnimationFrame(step);
      else clearLabTransition();
    }

    switchRaf = requestAnimationFrame(step);
  }

  function play() {
    const kind = experiments[mode]?.kind;
    if (kind === 'ripples') {
      window.GardenPhotoRipplesPulse?.(0.46, 0.56);
      window.GardenAudio?.play('ripple');
    } else if (kind === 'dither') {
      ditherPinned = !ditherPinned;
      stopDitherScan();
      ditherEl?.classList.toggle('is-pinned', ditherPinned);
      setGlassLabel($('lab-play'), ditherPinned ? '解除固定' : '固定对比');
      window.GardenAudio?.play('paper');
    } else if (kind === 'optical-refract') {
      if (!usingCssGlassFallback && opticalCtrl) opticalCtrl.play();
      else lens(lensX < 55 ? 67 : 35, lensY < 50 ? 58 : 39);
    } else if (kind === 'optical-relight') {
      opticalCtrl?.play();
    } else if (kind === 'ink') {
      stroke = null;
      const y = 350 + Math.random() * 300;
      for (let i = 0; i <= 100; i++)
        mark(135 + i * 7, y - 110 * Math.sin(i * 0.031) - i * 1.9, 0.1 + Math.sin(i * 0.031) * 1.3);
      stroke = null;
    } else if (kind?.startsWith('3d-')) {
      const nextLabel = lab3dCtrl?.play();
      if (nextLabel) setGlassLabel($('lab-play'), nextLabel);
    }
  }

  function tune() {
    const exp = experiments[mode];
    const kind = exp.kind;
    const val = power.valueAsNumber;
    if (kind === 'optical-refract') {
      $('power-value').value = (1.1 + val / 65).toFixed(1) + '×';
      if (!usingCssGlassFallback) opticalCtrl?.setParam(val);
      else lens(lensX, lensY);
    } else if (kind === 'dither') {
      const rx = Math.round(112 + val * 1.35);
      const ry = Math.round(rx * 0.68);
      $('power-value').value = rx + 'px';
      if (ditherEl) {
        ditherEl.style.setProperty('--dither-target-rx', rx + 'px');
        ditherEl.style.setProperty('--dither-target-ry', ry + 'px');
      }
    } else if (kind === 'optical-relight') {
      $('power-value').value = val + '%';
      opticalCtrl?.setParam(val);
    } else if (kind.startsWith('3d-')) {
      $('power-value').value = val;
      lab3dCtrl?.setParam(val);
    } else {
      $('power-value').value = val;
    }
    $('lab-play').disabled = kind === 'ripples' && paused();
    $('lab-tip').textContent = kind === 'ripples' && paused() ? '已暂停动效' : exp.tip;
  }

  function reset() {
    power.value = 50;
    lensX = lensY = 50;
    ditherPinned = false;
    ditherEl?.classList.remove('is-pinned', 'is-hovering');
    stopDitherScan();
    ctx.clearRect(0, 0, 960, 960);
    opticalCtrl?.reset();
    lab3dCtrl?.reset();
    setGlassLabel($('lab-play'), experiments[mode].play);
    tune();
  }

  function select(i, animate) {
    if (i === mode && animate) return;
    const prev = mode;
    if (i !== mode) stroke = null;
    mode = i;
    if (animate && !paused()) {
      runRefractiveTransition(prev, i);
    } else {
      const token = ++switchSeq;
      clearLabTransition();
      applyModeDOM(i, token);
    }
  }

  // Pointer handling for #lab-surface (ink + CSS glass fallback)
  function touchSurface(e) {
    const r = surface.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const kind = experiments[mode]?.kind;
    if (kind === 'optical-refract') lens(x * 100, y * 100);
    if (kind === 'ink') mark(x * 960, y * 960, e.pointerType === 'pen' ? e.pressure * 2 : 1);
  }
  surface.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    surface.setPointerCapture(e.pointerId);
    stroke = null;
    touchSurface(e);
  };
  surface.onpointermove = (e) => {
    if (surface.hasPointerCapture(e.pointerId) || (experiments[mode]?.kind === 'optical-refract' && e.pointerType === 'mouse')) {
      touchSurface(e);
    }
  };
  surface.onlostpointercapture = () => { stroke = null; };

  // Pointer handling for #lab-dither (dither-ascii-ink-hover: fixed tile + single-rAF aperture tracking)
  if (ditherEl) {
    ditherEl.addEventListener('pointerenter', () => {
      if (ditherPinned) return;
      stopDitherScan();
      ditherEl.classList.add('is-hovering');
    });
    ditherEl.addEventListener('pointermove', (e) => {
      if (ditherPinned) return;
      stopDitherScan();
      ditherEl.classList.add('is-hovering');
      const r = ditherEl.getBoundingClientRect();
      ditherPending = [
        Math.max(0, Math.min(100, ((e.clientX - r.left) / Math.max(1, r.width)) * 100)),
        Math.max(0, Math.min(100, ((e.clientY - r.top) / Math.max(1, r.height)) * 100)),
      ];
      if (!ditherPointerRaf) {
        ditherPointerRaf = requestAnimationFrame(() => {
          ditherPointerRaf = 0;
          if (!ditherPending) return;
          ditherEl.style.setProperty('--dx', ditherPending[0].toFixed(2) + '%');
          ditherEl.style.setProperty('--dy', ditherPending[1].toFixed(2) + '%');
          ditherPending = null;
        });
      }
    }, { passive: true });
    ditherEl.addEventListener('pointerleave', () => {
      if (!ditherPinned) ditherEl.classList.remove('is-hovering');
    });
    ditherEl.addEventListener('pointercancel', () => {
      if (!ditherPinned) ditherEl.classList.remove('is-hovering');
    });
  }

  // Modern Web Guidance: pause off-screen heavy lab work when content-visibility skips rendering
  const specimenHost = $('specimen-stage');
  specimenHost?.addEventListener('contentvisibilityautostatechange', (ev) => {
    if (ev.skipped) {
      stopDitherScan();
      clearLabTransition();
    }
    window.GardenLab3DSync?.();
    window.GardenPhotoRipplesSync?.();
  });

  // Pointer handling for #lab-optical (WebGL2 Snell refract lens + depth relight)
  function touchOptical(e) {
    const r = opticalCanvas.getBoundingClientRect();
    const nx = (e.clientX - r.left) / Math.max(1, r.width);
    const ny = (e.clientY - r.top) / Math.max(1, r.height);
    opticalCtrl?.setPointer(nx, ny);
  }
  opticalCanvas?.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    opticalCanvas.setPointerCapture(e.pointerId);
    touchOptical(e);
  });
  opticalCanvas?.addEventListener('pointermove', (e) => {
    if (opticalCanvas.hasPointerCapture(e.pointerId) || e.pointerType !== 'touch') {
      touchOptical(e);
    }
  }, { passive: true });

  new ResizeObserver(tune).observe(labStage);
  $('motion-toggle').addEventListener('click', () => {
    if (paused()) clearLabTransition();
    tune();
  });
  reduce.addEventListener('change', () => {
    if (paused()) clearLabTransition();
    tune();
  });
  power.oninput = tune;
  power.onchange = () => {
    if (experiments[mode]?.kind === 'ripples' && !paused()) play();
  };
  $('lab-play').onclick = play;
  $('lab-reset').onclick = reset;
  $('lab-read').onclick = (e) => window.GardenRead(experiments[mode].note, e.currentTarget);
  select(0, false);

  // ── 2. Knowledge Constellation + 3D Valley Ascent Camera ──
  const atlas = $('atlas');
  const sky = $('sky');
  const skyToggle = $('sky-toggle');
  const topoBody = atlas.querySelector('.observatory-stage-body');
  const map = $('sky-map');
  enhanceGlass(skyToggle);

  const coords = new Map(
    notes.map((note, i) => {
      const a = (Math.PI * 2 * i) / notes.length - 0.95;
      return [note.id, [50 + 33 * Math.cos(a), 45 + 33 * Math.sin(a)]];
    })
  );
  for (const [i, note] of notes.entries()) {
    const [x, y] = coords.get(note.id);
    for (const link of note.links) {
      if (!coords.has(link)) continue;
      const [u, v] = coords.get(link);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      Object.entries({ x1: x, y1: y, x2: u, y2: v }).forEach(([key, val]) => line.setAttribute(key, val));
      map.firstElementChild.append(line);
    }
    const read = (e) => window.GardenRead(note.id, e.currentTarget);
    const node = button(map, note.shortTitle, read);
    node.style.left = x + '%';
    node.style.top = y + '%';
    node.setAttribute('aria-label', note.title);
    const item = button($('sky-list'), String(i + 1).padStart(2, '0') + '　' + note.title, read);
    for (const el of [item, node]) {
      el.onfocus = el.onmouseenter = () => node.classList.add('lit');
      el.onblur = el.onmouseleave = () => node.classList.remove('lit');
    }
  }

  // ── 2b. Procedural Deep-Night Twinkling Starfield Canvas (Right Pane of Season Split) ──
  const starCanvas = $('starfield-canvas');
  if (starCanvas) {
    const sCtx = starCanvas.getContext('2d');
    let sSeed = 202612;
    const sRand = () => {
      sSeed = (Math.imul(sSeed, 1664525) + 1013904223) >>> 0;
      return sSeed / 4294967296;
    };
    const starPalette = ['#eef5ff', '#d6e6ff', '#ffeec8', '#b8d7ff', '#ffffff'];
    const stars = Array.from({ length: 168 }, () => ({
      x: sRand(),
      y: sRand(),
      r: 0.45 + Math.pow(sRand(), 2.4) * 1.65,
      baseAlpha: 0.25 + sRand() * 0.65,
      speed: 0.65 + sRand() * 1.9,
      phase: sRand() * Math.PI * 2,
      col: starPalette[Math.floor(sRand() * starPalette.length)],
      cross: sRand() > 0.92,
    }));

    let sw = 1, sh = 1, sVisible = false, sRaf = 0;

    function resizeStars() {
      sw = Math.max(1, starCanvas.clientWidth || atlas.clientWidth || 800);
      sh = Math.max(1, starCanvas.clientHeight || atlas.clientHeight || 560);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      starCanvas.width = Math.round(sw * dpr);
      starCanvas.height = Math.round(sh * dpr);
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStars(performance.now(), true);
    }

    function drawStars(now, once) {
      sRaf = 0;
      sCtx.clearRect(0, 0, sw, sh);

      // Soft midnight cedar-blue nebula wash anchoring the constellation map
      const neb = sCtx.createRadialGradient(sw * 0.72, sh * 0.42, sw * 0.04, sw * 0.72, sh * 0.42, Math.max(sw, sh) * 0.62);
      neb.addColorStop(0, 'rgba(56, 105, 184, 0.20)');
      neb.addColorStop(0.45, 'rgba(53, 73, 91, 0.12)');
      neb.addColorStop(1, 'rgba(17, 25, 36, 0)');
      sCtx.fillStyle = neb;
      sCtx.fillRect(0, 0, sw, sh);

      const t = paused() ? 0 : (now || 0) * 0.001;
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const sx = st.x * sw;
        const sy = st.y * sh;
        const tw = paused() ? 0.85 : 0.52 + 0.48 * Math.sin(t * st.speed + st.phase);
        const alpha = st.baseAlpha * tw;
        sCtx.globalAlpha = alpha;
        sCtx.fillStyle = st.col;
        sCtx.beginPath();
        sCtx.arc(sx, sy, st.r, 0, Math.PI * 2);
        sCtx.fill();

        if (st.cross && tw > 0.72) {
          const arm = st.r * 3.8;
          sCtx.strokeStyle = st.col;
          sCtx.lineWidth = 0.65;
          sCtx.globalAlpha = alpha * 0.45;
          sCtx.beginPath();
          sCtx.moveTo(sx - arm, sy);
          sCtx.lineTo(sx + arm, sy);
          sCtx.moveTo(sx, sy - arm);
          sCtx.lineTo(sx, sy + arm);
          sCtx.stroke();
        }
      }
      sCtx.globalAlpha = 1;

      if (!once && sVisible && !document.hidden && !paused()) {
        sRaf = requestAnimationFrame(drawStars);
      }
    }

    function wakeStars() {
      if (sVisible && !document.hidden && !paused() && !sRaf) {
        sRaf = requestAnimationFrame(drawStars);
      } else {
        drawStars(performance.now(), true);
      }
    }

    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(resizeStars).observe(starCanvas);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      new IntersectionObserver(([entry]) => {
        sVisible = !!entry.isIntersecting;
        if (!sVisible && sRaf) {
          cancelAnimationFrame(sRaf);
          sRaf = 0;
        } else if (sVisible) {
          wakeStars();
        }
      }, { threshold: 0.02 }).observe(atlas);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && sRaf) { cancelAnimationFrame(sRaf); sRaf = 0; }
      else if (!document.hidden && sVisible) wakeStars();
    });
    window.addEventListener('garden:motionchange', wakeStars);
    reduce.addEventListener('change', wakeStars);
    resizeStars();
  }

  // ── 2c. Bidirectional Sync between <motion-season-split> and #sky-toggle ──
  const atlasSplit = $('atlas-split');
  const coordTag = $('atlas-coord-tag');
  let skyOpen = false;

  function syncAtlasSplitUi(pct) {
    const rounded = Math.round(Math.max(0, Math.min(100, Number(pct) || 0)));
    skyOpen = rounded <= 20;
    atlas.classList.toggle('star-focus', skyOpen);
    atlas.classList.toggle('star-view', skyOpen);
    atlas.classList.toggle('topo-narrow', rounded < 36);
    atlas.classList.toggle('topo-focus', rounded >= 68);
    atlas.classList.toggle('sky-index-open', rounded <= 14);
    if (sky) sky.inert = rounded >= 95;
    if (topoBody) topoBody.inert = rounded <= 5;
    skyToggle.setAttribute('aria-pressed', String(skyOpen));
    setGlassLabel(skyToggle, skyOpen ? '回到等高对分' : '✧ 展开星图');
    if (coordTag) {
      const yearText = window.GardenTopographyYear ? window.GardenTopographyYear() : '2022';
      coordTag.textContent = `等高 ${rounded}% · 星空 ${100 - rounded}% · ${yearText}`;
    }
  }

  function showSky(on) {
    skyOpen = !!on;
    const targetPct = skyOpen ? 0 : 48;
    if (atlasSplit && typeof atlasSplit.springTo === 'function') {
      atlasSplit.springTo(targetPct);
    } else if (atlasSplit) {
      atlasSplit.setAttribute('split', String(targetPct));
    }
    syncAtlasSplitUi(targetPct);
  }

  if (atlasSplit) {
    atlasSplit.addEventListener('split-change', (e) => {
      const pct = e?.detail?.split;
      if (typeof pct === 'number') syncAtlasSplitUi(pct);
    });
  }

  sky.hidden = false;
  syncAtlasSplitUi(atlasSplit ? Number(atlasSplit.getAttribute('split') || 48) : 48);
  skyToggle.onclick = () => showSky(!skyOpen);

  // ── 3. Full-Site Search with Single-Step Exact Craft Location ──
  const finder = $('finder');
  const query = $('query');
  const hits = $('hits');
  let locatedRow = null;

  function jump(el) {
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
  }

  const entries = [];
  function add(kind, title, detail, go) {
    entries.push({ kind, title, detail, go });
  }
  document.querySelectorAll('.field-dock a[href^="#"]').forEach((a) => {
    const chapter = document.querySelector(a.hash);
    if (!chapter) return;
    add('章节', a.textContent, chapter.querySelector('h1,h2').textContent.trim(), () => {
      window.GardenRevealNav?.();
      a.click();
    });
  });
  add('3D', '3D 实体手稿书', '翻书 曲面 3D 案头手稿 阅读', () => {
    window.GardenOpenBook3D?.(null, $('find-open'));
  });
  add('3D', '京都茶阁 3D 展馆', '平面图 折纸 建筑 漫游 茶室 Three.js', () => {
    window.location.href = './pavilion.html';
  });
  add('氛围', '京都夜雨氛围（切换）', '夜雨 下雨 雨丝 雨滴 玻璃水珠 雨声 氛围 开关', () => {
    window.GardenRevealNav?.();
    window.GardenKyotoRain?.toggle?.();
    $('rain-toggle')?.focus({ preventScroll: true });
  });
  add('氛围', '东方环境拟音（切换）', '声音 音效 拟音 鹿威 水滴 翻页 静音 开关', () => {
    window.GardenRevealNav?.();
    $('audio-toggle')?.click();
    $('audio-toggle')?.focus({ preventScroll: true });
  });
  add('星图', '知识星图', '关系 双链 星空 测绘 三维升空', () => {
    showSky(true);
    jump(skyToggle);
  });
  experiments.forEach((exp, i) =>
    add('实验', exp.name, '造物实验室 ' + exp.tip, () => {
      select(i, !paused());
      jump(modes[i]);
    })
  );
  for (const note of notes) {
    add('手稿', note.title, [note.shortTitle, ...note.tags, note.excerpt, ...note.content].join(' '), () =>
      window.GardenRead(note.id, $('find-open'))
    );
  }
  cfg.tools.groups.forEach((group, i) =>
    group.items.forEach((item, j) => {
      add('器物', item.name, item.role, () => {
        const rows = window.GardenSelectCraftGroup
          ? window.GardenSelectCraftGroup(i, { instant: true })
          : $('tools-grid')?.children;
        const row = rows?.[j];
        if (!row) return;
        if (locatedRow) locatedRow.classList.remove('is-located');
        row.tabIndex = -1;
        row.classList.add('is-located');
        locatedRow = row;
        jump(row);
      });
    })
  );

  const index = new Fuse(entries, {
    keys: ['title', 'detail', 'kind'],
    ignoreLocation: true,
    threshold: 0.32,
  });

  function search() {
    const q = query.value.trim().toLowerCase();
    const results = q ? index.search(q).map((r) => r.item) : entries;
    const rank = (r) => (r.title.toLowerCase().includes(q) ? 0 : r.detail.toLowerCase().includes(q) ? 1 : 2);
    if (q) results.sort((a, b) => rank(a) - rank(b));
    hits.replaceChildren();
    $('find-status').textContent = !results.length
      ? '未找到内容，试试「翻书」「和纸」「夜雨」或「茶阁」。'
      : (q ? results.length + ' 条结果' : '浏览花园') + '　·　↑ ↓ 选择　回车打开';
    if (!results.length) {
      const empty = document.createElement('div');
      empty.className = 'finder-empty';
      empty.innerHTML =
        '<img src="./assets/illo-empty-search.svg" alt="" width="220" height="120" decoding="async">' +
        '<p>空山未见墨迹，换一个关键词试试。</p>';
      hits.append(empty);
      hits.scrollTop = 0;
      return;
    }
    for (const entry of results) {
      const hit = button(hits, entry.title, () => {
        finder.close();
        requestAnimationFrame(() => entry.go());
      });
      const label = document.createElement('span');
      label.textContent = entry.kind;
      hit.prepend(label);
    }
    hits.scrollTop = 0;
  }

  function open() {
    if (document.querySelector('dialog[open]')) return;
    query.value = '';
    search();
    finder.showModal();
    query.focus();
    window.GardenParticlesControl?.stop();
  }

  finder.onclose = () => {
    if (!document.querySelector('dialog[open]') && !paused()) window.GardenParticlesControl?.start();
    window.GardenPhotoRipplesSync?.();
    window.GardenLiquidGlass?.onMotionChange();
    window.GardenFallingLeavesSync?.();
    window.GardenLab3DSync?.();
    window.GardenLabOpticalSync?.();
    window.GardenKyotoRain?.sync?.();
  };

  $('find-open').onclick = open;
  $('find-close').onclick = () => finder.close();
  query.oninput = search;
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      open();
    }
  });
  finder.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter' && e.target === query) hits.firstElementChild?.click();
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const items = [query, ...hits.children];
    items[(items.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
  };
})();
