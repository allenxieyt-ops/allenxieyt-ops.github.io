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

  let opticalCtrl = window.GardenLabOptical?.mount(opticalCanvas) || null;
  let opticalLoading = null;
  let lab3dCtrl = null;
  let lab3dLoading = null;

  async function ensureOptical() {
    if (opticalCtrl) return opticalCtrl;
    if (window.GardenLabOptical) {
      opticalCtrl = window.GardenLabOptical.mount(opticalCanvas) || null;
      return opticalCtrl;
    }
    if (!opticalLoading && window.GardenLoadScript) {
      opticalLoading = window.GardenLoadScript('./scripts/lab-optical.js')
        .then(() => {
          opticalCtrl = window.GardenLabOptical?.mount(opticalCanvas) || null;
          return opticalCtrl;
        })
        .catch(() => {
          opticalLoading = null;
          return null;
        });
    }
    return opticalLoading;
  }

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
      const ctrl = await ensureOptical();
      if (token !== switchSeq) return false;
      if (ctrl) {
        opticalCanvas.hidden = false;
        const ok = await ctrl.setMode('refract');
        if (token !== switchSeq) return false;
        if (ok) {
          ctrl.setParam(power.valueAsNumber);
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
      const ctrl = await ensureOptical();
      if (token !== switchSeq) return false;
      if (ctrl) {
        opticalCanvas.hidden = false;
        await ctrl.setMode('relight');
        if (token !== switchSeq) return false;
        ctrl.setParam(power.valueAsNumber);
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
  const starsPane = atlas.querySelector('.atlas-pane-stars');
  const map = $('sky-map');
  enhanceGlass(skyToggle);

  const coords = new Map(
    notes.map((note, i) => {
      const a = (Math.PI * 2 * i) / notes.length - 0.95;
      return [note.id, [50 + 33 * Math.cos(a), 45 + 33 * Math.sin(a)]];
    })
  );

  // Build bidirectional adjacency graph + interactive constellation nodes & SVG links
  const nodeMap = new Map();
  const itemMap = new Map();
  const neighbors = new Map(notes.map((n) => [n.id, new Set()]));
  const edges = [];

  for (const note of notes) {
    for (const link of note.links) {
      if (!coords.has(link)) continue;
      neighbors.get(note.id)?.add(link);
      neighbors.get(link)?.add(note.id);
    }
  }

  let focusedStarId = null;
  function focusStar(id) {
    focusedStarId = id;
    map.classList.add('has-focus');
    const adj = neighbors.get(id) || new Set();
    for (const [nid, btn] of nodeMap) {
      btn.classList.toggle('lit', nid === id);
      btn.classList.toggle('neighbor', adj.has(nid));
    }
    for (const [nid, row] of itemMap) {
      row.classList.toggle('is-lit', nid === id);
      row.classList.toggle('is-neighbor', adj.has(nid));
    }
    for (const edge of edges) {
      edge.el.classList.toggle('lit', edge.from === id || edge.to === id);
    }
  }

  function clearStarFocus() {
    if (!focusedStarId) return;
    focusedStarId = null;
    map.classList.remove('has-focus');
    for (const btn of nodeMap.values()) btn.classList.remove('lit', 'neighbor');
    for (const row of itemMap.values()) row.classList.remove('is-lit', 'is-neighbor');
    for (const edge of edges) edge.el.classList.remove('lit');
  }

  for (const [i, note] of notes.entries()) {
    const [x, y] = coords.get(note.id);
    for (const link of note.links) {
      if (!coords.has(link)) continue;
      const [u, v] = coords.get(link);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      Object.entries({ x1: x, y1: y, x2: u, y2: v }).forEach(([key, val]) => line.setAttribute(key, val));
      line.dataset.from = note.id;
      line.dataset.to = link;
      map.firstElementChild.append(line);
      edges.push({ el: line, from: note.id, to: link });
    }
    const read = (e) => window.GardenRead(note.id, e.currentTarget);
    const node = button(map, note.shortTitle, read);
    node.style.left = x + '%';
    node.style.top = y + '%';
    node.style.setProperty('--star-i', String(i));
    node.dataset.stage = note.stage;
    node.setAttribute('aria-label', note.title);
    nodeMap.set(note.id, node);

    const item = button($('sky-list'), String(i + 1).padStart(2, '0') + '　' + note.title, read);
    item.style.setProperty('--star-i', String(i));
    item.dataset.stage = note.stage;
    itemMap.set(note.id, item);

    for (const el of [item, node]) {
      el.onfocus = el.onmouseenter = () => focusStar(note.id);
      el.onblur = el.onmouseleave = () => {
        if (focusedStarId === note.id) clearStarFocus();
      };
    }
  }

  // ── 2b. Procedural Night Sky: Drifting Atmosphere Folds + Twinkling Stars + Distance-Emitted Stardust ──
  const starCanvas = $('starfield-canvas');
  let starPulseAlpha = 0;
  let wakeStarsApi = null;
  if (starCanvas) {
    const sCtx = starCanvas.getContext('2d');
    let sSeed = 202612;
    const sRand = () => {
      sSeed = (Math.imul(sSeed, 1664525) + 1013904223) >>> 0;
      return sSeed / 4294967296;
    };
    const starPalette = ['#eef5ff', '#d6e6ff', '#ffeec8', '#b8d7ff', '#ffffff'];
    const stars = Array.from({ length: 176 }, () => ({
      x: sRand(),
      y: sRand(),
      r: 0.45 + Math.pow(sRand(), 2.35) * 1.65,
      baseAlpha: 0.24 + sRand() * 0.66,
      speed: 0.62 + sRand() * 1.85,
      phase: sRand() * Math.PI * 2,
      col: starPalette[Math.floor(sRand() * starPalette.length)],
      cross: sRand() > 0.91,
    }));

    // Slow overlapping atmospheric curtains (atmosphere-background)
    const curtains = [
      { xBase: 0.24, width: 0.34, amp: 0.055, speed: 0.21, phase: 0.4, r: 44, g: 88, b: 158, alpha: 0.085 },
      { xBase: 0.54, width: 0.40, amp: 0.065, speed: 0.16, phase: 2.1, r: 58, g: 112, b: 186, alpha: 0.105 },
      { xBase: 0.78, width: 0.36, amp: 0.050, speed: 0.24, phase: 3.9, r: 52, g: 124, b: 142, alpha: 0.085 },
      { xBase: 0.90, width: 0.30, amp: 0.042, speed: 0.19, phase: 5.2, r: 108, g: 138, b: 196, alpha: 0.065 },
    ];

    // Recycled fixed-size stardust trail pool emitted by pointer distance (build-interactive-particle-trail)
    const TRAIL_POOL = 72;
    const trail = Array.from({ length: TRAIL_POOL }, () => ({
      alive: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 1,
      age: 0,
      life: 0.75,
      col: '#e8f1ff',
    }));
    let trailCursor = 0;
    let prevTrail = null;

    function spawnStardust(x, y) {
      const p = trail[trailCursor];
      trailCursor = (trailCursor + 1) % TRAIL_POOL;
      const ang = sRand() * Math.PI * 2;
      const spd = 4 + sRand() * 14;
      p.alive = true;
      p.x = x + (sRand() - 0.5) * 4;
      p.y = y + (sRand() - 0.5) * 4;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 6;
      p.r = 0.75 + sRand() * 1.45;
      p.age = 0;
      p.life = 0.58 + sRand() * 0.42;
      p.col = sRand() > 0.36 ? '#dceeff' : '#ffe8ba';
    }

    if (starsPane) {
      starsPane.addEventListener(
        'pointermove',
        (e) => {
          if (paused() || atlas.dataset.atlasMode === 'topo') return;
          const rect = starCanvas.getBoundingClientRect();
          const cx = e.clientX - rect.left;
          const cy = e.clientY - rect.top;
          if (!prevTrail) {
            prevTrail = { x: cx, y: cy };
            return;
          }
          const dist = Math.hypot(cx - prevTrail.x, cy - prevTrail.y);
          const count = Math.min(8, Math.floor(dist / 12));
          if (count > 0) {
            for (let i = 1; i <= count; i++) {
              const frac = i / count;
              spawnStardust(
                prevTrail.x + (cx - prevTrail.x) * frac,
                prevTrail.y + (cy - prevTrail.y) * frac
              );
            }
            prevTrail.x = cx;
            prevTrail.y = cy;
            wakeStars();
          }
        },
        { passive: true }
      );
      const resetTrail = () => { prevTrail = null; };
      starsPane.addEventListener('pointerleave', resetTrail);
      starsPane.addEventListener('pointercancel', resetTrail);
    }

    let sw = 1, sh = 1, sVisible = false, sRaf = 0, sLastNow = 0;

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
      const dt = sLastNow ? Math.min(0.05, Math.max(0.001, ((now || performance.now()) - sLastNow) / 1000)) : 0.016;
      sLastNow = now || performance.now();
      sCtx.clearRect(0, 0, sw, sh);

      const isPaused = paused();
      const t = isPaused ? 0 : sLastNow * 0.001;

      // 1. Slow atmospheric luminous light curtains (atmosphere-background)
      sCtx.save();
      sCtx.globalCompositeOperation = 'screen';
      for (let i = 0; i < curtains.length; i++) {
        const c = curtains[i];
        const drift = isPaused ? 0 : Math.sin(t * c.speed + c.phase) * c.amp;
        const breathe = isPaused ? 1 : 0.86 + 0.14 * Math.sin(t * (c.speed * 1.4) + c.phase);
        const cx = (c.xBase + drift) * sw;
        const halfW = c.width * sw * 0.5;
        const grad = sCtx.createRadialGradient(cx, sh * 0.78, halfW * 0.08, cx, sh * 0.55, Math.max(halfW * 1.45, sh * 0.78));
        const a = (c.alpha * breathe + starPulseAlpha * 0.035).toFixed(3);
        grad.addColorStop(0, `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`);
        grad.addColorStop(0.52, `rgba(${c.r}, ${c.g}, ${c.b}, ${(Number(a) * 0.42).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);
        sCtx.fillStyle = grad;
        sCtx.fillRect(0, 0, sw, sh);
      }

      // Focal nebula glow anchoring lower-right constellation quadrant
      const neb = sCtx.createRadialGradient(sw * 0.74, sh * 0.52, sw * 0.04, sw * 0.74, sh * 0.52, Math.max(sw, sh) * 0.60);
      neb.addColorStop(0, `rgba(62, 118, 202, ${(0.18 + starPulseAlpha * 0.08).toFixed(3)})`);
      neb.addColorStop(0.46, 'rgba(50, 74, 102, 0.10)');
      neb.addColorStop(1, 'rgba(14, 22, 34, 0)');
      sCtx.fillStyle = neb;
      sCtx.fillRect(0, 0, sw, sh);
      sCtx.restore();

      if (starPulseAlpha > 0.004) {
        starPulseAlpha *= Math.exp(-3.2 * dt);
        if (starPulseAlpha < 0.004) starPulseAlpha = 0;
      }

      // 2. Twinkling deep-night starfield
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const sx = st.x * sw;
        const sy = st.y * sh;
        const tw = isPaused ? 0.85 : 0.52 + 0.48 * Math.sin(t * st.speed + st.phase);
        const alpha = Math.min(1, st.baseAlpha * tw + starPulseAlpha * 0.18);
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

      // 3. Distance-emitted interactive stardust motes
      if (isPaused) {
        for (let i = 0; i < TRAIL_POOL; i++) trail[i].alive = false;
      } else {
        for (let i = 0; i < TRAIL_POOL; i++) {
          const p = trail[i];
          if (!p.alive) continue;
          p.age += dt;
          if (p.age >= p.life) {
            p.alive = false;
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.exp(-2.2 * dt);
          p.vy *= Math.exp(-2.2 * dt);
          const u = p.age / p.life;
          const a = Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * Math.pow(1 - u, 1.45) * 0.82;
          sCtx.globalAlpha = a;
          sCtx.fillStyle = p.col;
          sCtx.beginPath();
          sCtx.arc(p.x, p.y, p.r * (1 - u * 0.35), 0, Math.PI * 2);
          sCtx.fill();
        }
      }
      sCtx.globalAlpha = 1;

      if (!once && sVisible && !document.hidden && !isPaused && atlas.dataset.atlasMode !== 'topo') {
        sRaf = requestAnimationFrame(drawStars);
      } else {
        sLastNow = 0;
      }
    }

    function wakeStars() {
      if (sVisible && !document.hidden && !paused() && atlas.dataset.atlasMode !== 'topo' && !sRaf) {
        sRaf = requestAnimationFrame(drawStars);
      } else {
        drawStars(performance.now(), true);
      }
    }
    wakeStarsApi = wakeStars;

    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(resizeStars).observe(starCanvas);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      new IntersectionObserver(([entry]) => {
        sVisible = !!entry.isIntersecting;
        if (!sVisible && sRaf) {
          cancelAnimationFrame(sRaf);
          sRaf = 0;
          sLastNow = 0;
        } else if (sVisible) {
          wakeStars();
        }
      }, { threshold: 0.02 }).observe(atlas);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && sRaf) { cancelAnimationFrame(sRaf); sRaf = 0; sLastNow = 0; }
      else if (!document.hidden && sVisible) wakeStars();
    });
    window.addEventListener('garden:motionchange', wakeStars);
    reduce.addEventListener('change', wakeStars);
    resizeStars();
  }

  // ── 2c. 3-State Cycle Controller: 1) 纯等高线 (Default) -> 2) 手稿星图 -> 3) 等高×星空对半分 ──
  const atlasSplit = $('atlas-split');
  const coordTag = $('atlas-coord-tag');
  const splitCaption = $('atlas-split-caption');
  const ATLAS_MODES = ['topo', 'stars', 'split'];
  const MODE_META = {
    topo: {
      idx: 0,
      split: 100,
      solo: 'left',
      nextLabel: '✧ 切换星图',
      ariaCurrent: '纯等高线',
      caption: '纯等高线视图 · 点击地形释放测绘扫波，点右上角切换手稿星图',
    },
    stars: {
      idx: 1,
      split: 0,
      solo: 'right',
      nextLabel: '◫ 切换对分',
      ariaCurrent: '手稿星图',
      caption: '手稿知识星图 · 悬停星点聚焦双链与星尘，点右上角进入对半分',
    },
    split: {
      idx: 2,
      split: 50,
      solo: null,
      nextLabel: '◎ 回到等高',
      ariaCurrent: '等高星空对半分',
      caption: '光影对半分 · 左右拖动弹性分界或双击居中，再点回到纯等高线',
    },
  };

  let atlasMode = 'topo';
  let currentSplitPct = 100;
  let revealTimer = 0;

  function syncAtlasTag() {
    if (!coordTag) return;
    const yearText = window.GardenTopographyYear ? window.GardenTopographyYear() : '2022';
    if (atlasMode === 'topo') {
      coordTag.textContent = `等高 · 100% · ${yearText}`;
    } else if (atlasMode === 'stars') {
      coordTag.textContent = `星空 · ${String(notes.length).padStart(2, '0')} 篇星点`;
    } else {
      coordTag.textContent = `等高 ${currentSplitPct}% · 星空 ${100 - currentSplitPct}% · ${yearText}`;
    }
  }
  window.GardenAtlasSyncTag = syncAtlasTag;

  function syncAtlasUi(pct) {
    const rounded = Math.round(Math.max(0, Math.min(100, Number(pct) || 0)));
    currentSplitPct = rounded;
    const meta = MODE_META[atlasMode] || MODE_META.topo;
    const inStars = atlasMode === 'stars' || (atlasMode === 'split' && rounded <= 18);
    const inTopo = atlasMode === 'topo' || (atlasMode === 'split' && rounded >= 68);

    atlas.dataset.atlasMode = atlasMode;
    atlas.classList.toggle('star-focus', inStars);
    atlas.classList.toggle('star-view', inStars);
    atlas.classList.toggle('topo-narrow', atlasMode === 'stars' || (atlasMode === 'split' && rounded < 36));
    atlas.classList.toggle('topo-focus', inTopo);
    atlas.classList.toggle('sky-index-open', atlasMode === 'stars' || (atlasMode === 'split' && rounded <= 14));

    if (sky) sky.inert = atlasMode === 'topo' || rounded >= 95;
    if (topoBody) topoBody.inert = atlasMode === 'stars' || rounded <= 5;

    if (skyToggle) {
      skyToggle.removeAttribute('aria-pressed');
      skyToggle.dataset.atlasMode = atlasMode;
      setGlassLabel(skyToggle, meta.nextLabel);
      skyToggle.setAttribute('aria-label', `${meta.nextLabel}（当前：${meta.ariaCurrent}）`);
      const pips = skyToggle.querySelectorAll('.atlas-mode-pips .pip');
      pips.forEach((pip, idx) => pip.classList.toggle('is-active', idx === meta.idx));
    }

    if (splitCaption) splitCaption.textContent = meta.caption;
    syncAtlasTag();
  }

  function setAtlasMode(nextMode, opts) {
    if (!MODE_META[nextMode]) return;
    const prevMode = atlasMode;
    atlasMode = nextMode;
    const meta = MODE_META[nextMode];
    clearStarFocus();

    if (atlasSplit) {
      if (meta.solo) atlasSplit.setAttribute('solo', meta.solo);
      else atlasSplit.removeAttribute('solo');

      if (typeof atlasSplit.springTo === 'function') {
        atlasSplit.springTo(meta.split, opts);
      } else {
        atlasSplit.setAttribute('split', String(meta.split));
      }
    }

    syncAtlasUi(meta.split);

    if (nextMode === 'stars') {
      starPulseAlpha = 1;
      wakeStarsApi?.();
      clearTimeout(revealTimer);
      atlas.classList.remove('is-stars-entering');
      if (!paused() && !(opts && opts.instant)) {
        void atlas.offsetWidth;
        atlas.classList.add('is-stars-entering');
        revealTimer = setTimeout(() => atlas.classList.remove('is-stars-entering'), 900);
      }
    } else if (nextMode === 'split') {
      window.GardenEnsureTopography?.();
      starPulseAlpha = 0.55;
      wakeStarsApi?.();
    } else if (nextMode === 'topo' && prevMode !== 'topo' && !(opts && opts.instant)) {
      if (window.GardenTopographyPulse) {
        window.GardenTopographyPulse();
      } else {
        window.GardenEnsureTopography?.()?.then(() => window.GardenTopographyPulse?.());
      }
    }
  }

  if (atlasSplit) {
    atlasSplit.addEventListener('split-change', (e) => {
      const pct = e?.detail?.split;
      if (typeof pct === 'number') syncAtlasUi(pct);
    });
  }

  sky.hidden = false;
  setAtlasMode('topo', { instant: true });
  if (skyToggle) {
    skyToggle.onclick = () => {
      const nextIdx = (ATLAS_MODES.indexOf(atlasMode) + 1) % ATLAS_MODES.length;
      setAtlasMode(ATLAS_MODES[nextIdx]);
    };
  }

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
  add('氛围', '新京都赛博朋克主题（切换）', '主题 赛博 赛博朋克 暗夜 激光 静谧 切换 皮肤 theme cyberpunk', () => {
    window.GardenRevealNav?.();
    window.GardenTheme?.toggle?.();
    $('theme-toggle')?.focus({ preventScroll: true });
  });
  add('氛围', '京都夜雨氛围（切换）', '夜雨 下雨 雨丝 雨滴 玻璃水珠 雨声 氛围 开关', () => {
    window.GardenRevealNav?.();
    if (window.GardenToggleRain) window.GardenToggleRain();
    else window.GardenKyotoRain?.toggle?.();
    $('rain-toggle')?.focus({ preventScroll: true });
  });
  add('氛围', '东方环境拟音（切换）', '声音 音效 拟音 鹿威 水滴 翻页 静音 开关', () => {
    window.GardenRevealNav?.();
    $('audio-toggle')?.click();
    $('audio-toggle')?.focus({ preventScroll: true });
  });
  add('星图', '知识星图', '关系 双链 星空 测绘 三态切换', () => {
    setAtlasMode('stars');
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
    if (document.documentElement.classList.contains('garden-dormant')) return;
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
    if (document.documentElement.classList.contains('garden-dormant')) return;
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
