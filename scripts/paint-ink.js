/**
 * Paint Ink on Scroll
 * Adapted directly from MengTo/Skills:
 *   agent-skills/web-design/paint-ink-on-scroll/demo/assets/painted-drawings.js
 * Paints a transparent sumi-e ink illustration pixel-by-pixel along a
 * custom Kyoto bridge & pine brush path with irregular bristle waves and
 * wet-to-dry optical density overshoot.
 */
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }
  function isDialogOpen() {
    return !!document.querySelector('dialog[open]');
  }

  // Two-pass landscape brushwork (animate-ink-landscapes):
  // Pass 1 lays 3 broad overlapping sumi contour strokes (trunk/rocks -> arched bridge -> boughs);
  // Pass 2 settles lighter misty watercolor washes downward with gentle capillary granulation.
  function gardenPath(x, y) {
    const bridgeArc = y - (0.64 - 0.08 * Math.sin(Math.min(1, Math.max(0, (x - 0.15) / 0.65)) * Math.PI));
    const trunkDist = Math.hypot((x - 0.84) * 1.25, (y - 0.56) * 0.9);
    const boughDist = Math.hypot((x - 0.62) * 1.05, (y - 0.28) * 1.35);
    const bridgeWave = 0.15 + 0.48 * (1 - x) + Math.min(0.24, Math.abs(bridgeArc) * 0.65);
    const pineSweep = 0.05 + 0.58 * trunkDist + 0.08 * (1 - y);
    const canopySweep = 0.24 + 0.46 * boughDist;
    const ridgeWash = 0.34 + 0.40 * (1 - y) + 0.22 * (1 - x);
    return Math.min(bridgeWave, pineSweep, canopySweep, ridgeWash) + 0.016 * Math.sin(36 * y + 9 * x);
  }

  function buildBrushTimes(w, h) {
    const times = new Uint8Array(w * h);
    const tooth = new Uint8Array(w * h);
    let seed = 17;
    for (let j = 0; j < h; j++) {
      const y = j / h;
      for (let i = 0; i < w; i++) {
        const x = i / w;
        const v = x * 0.72 + y + 0.036 * Math.sin(14 * y);
        const grain = Math.sin(420 * v + 3 * Math.sin(38 * x)) + 0.57 * Math.sin(1080 * v);
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        const rnd = seed / 4294967296;
        const edge = 0.014 * grain + 0.018 * Math.sin(39 * x + Math.cos(y * 33) * 3) + 0.028 * (rnd - 0.5);
        times[j * w + i] = Math.round(138 * Math.min(0.96, Math.max(0.01, gardenPath(x, y) + edge)));
        // Fine cold-pressed paper tooth granulation for watercolor wash settlement
        const fibers = Math.sin(x * 190 + Math.cos(y * 74) * 2.5) * 0.5 + 0.5;
        tooth[j * w + i] = Math.round((fibers * 0.45 + rnd * 0.55) * 255);
      }
    }
    return { times, tooth };
  }

  function createWetPrint(image) {
    const canvas = document.createElement('canvas');
    const maxW = 540;
    const scale = image.naturalWidth > maxW ? maxW / image.naturalWidth : 1;
    const w = (canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)));
    const h = (canvas.height = Math.max(1, Math.round(image.naturalHeight * scale)));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(image, 0, 0, w, h);
    let frame;
    try {
      frame = ctx.getImageData(0, 0, w, h);
    } catch {
      // file:// CORS guard — fall back cleanly to static dry ink image
      return null;
    }

    const rgba = frame.data;
    const sourceRgba = new Uint8ClampedArray(rgba);
    ctx.clearRect(0, 0, w, h);

    const mw = Math.min(480, w);
    const mh = Math.max(1, Math.round((mw * h) / w));
    const { times: field, tooth } = buildBrushTimes(mw, mh);
    const marks = new Uint32Array(w * h);
    const arrival = new Uint8Array(w * h);
    const ink = new Uint8Array(w * h);
    const origR = new Uint8Array(w * h);
    const origG = new Uint8Array(w * h);
    const origB = new Uint8Array(w * h);
    const isWash = new Uint8Array(w * h);
    const settled = new Uint8Array(w * h);

    let count = 0;
    for (let y = 0; y < h; y++) {
      const ny = y / h;
      const row = Math.floor((y * mh) / h) * mw;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const a = rgba[idx + 3];
        if (!a) continue;
        const r = rgba[idx], g = rgba[idx + 1], b = rgba[idx + 2];
        const luma = (r * 77 + g * 150 + b * 29) >> 8;
        // Classify dense dark sumi contours vs lighter misty watercolor washes
        const inkWeight = ((255 - luma) / 255) * (a / 255);
        const fIdx = row + Math.floor((x * mw) / w);
        const baseT = field[fIdx];
        const tGrain = tooth[fIdx];

        marks[count] = idx;
        ink[count] = a;
        origR[count] = r;
        origG[count] = g;
        origB[count] = b;

        if (inkWeight >= 0.30) {
          // Pass 1: Broad dark sumi-e contour strokes arrive first with crisp bristle stagger
          isWash[count] = 0;
          arrival[count] = Math.min(165, baseT + ((1 - inkWeight) * 26) | 0);
        } else {
          // Pass 2: Lighter watercolor washes bloom afterward & settle gently downward into paper tooth
          isWash[count] = 1;
          const washOffset = 74 + Math.round(ny * 24 + (tGrain / 255) * 22);
          arrival[count] = Math.min(232, Math.round(baseT * 0.78) + washOffset);
        }
        count++;
      }
    }

    // Wet sumi contour curve: brisk bristle contact + deep wet pigment sheen drying smoothly
    const wetLine = new Float32Array(256);
    const wetDarken = new Float32Array(256);
    // Watercolor wash settlement curve: softer bloom + subtle pooling edge darkening as pigment settles
    const wetWash = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const tL = Math.min(1, i / 8);
      const dryL = Math.max(0, 1 - i / 42);
      wetLine[i] = tL * tL * (3 - 2 * tL) * (1 + 1.95 * dryL * dryL);
      wetDarken[i] = 1 - 0.28 * dryL * dryL;

      const tW = Math.min(1, i / 22);
      const settle = Math.max(0, 1 - i / 58);
      wetWash[i] = tW * tW * (3 - 2 * tW) * (1 + 0.55 * Math.sin(settle * Math.PI));
    }

    image.after(canvas);
    image.style.visibility = 'hidden';

    let builtProofCanvas = null;
    function buildProofCanvas() {
      if (builtProofCanvas) return builtProofCanvas;
      const proofCanvas = document.createElement('canvas');
      proofCanvas.className = 'ink-proof-canvas';
      proofCanvas.width = w;
      proofCanvas.height = h;
      proofCanvas.setAttribute('aria-hidden', 'true');
      const pCtx = proofCanvas.getContext('2d');
      if (pCtx) {
        const proofData = pCtx.createImageData(w, h);
        const pd = proofData.data;
        // Extract registered sumi contour plate on warm archival washi paper inside silhouette
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const a = sourceRgba[idx + 3];
            if (a < 18) continue;
            const r = sourceRgba[idx], g = sourceRgba[idx + 1], b = sourceRgba[idx + 2];
            const luma = (r * 77 + g * 150 + b * 29) >> 8;
            // Local edge contrast against right/down neighbor emphasizes fine pine & bridge linework
            const rIdx = (y * w + Math.min(w - 1, x + 1)) * 4;
            const dIdx = (Math.min(h - 1, y + 1) * w + x) * 4;
            const lR = (sourceRgba[rIdx] * 77 + sourceRgba[rIdx + 1] * 150 + sourceRgba[rIdx + 2] * 29) >> 8;
            const lD = (sourceRgba[dIdx] * 77 + sourceRgba[dIdx + 1] * 150 + sourceRgba[dIdx + 2] * 29) >> 8;
            const edge = Math.min(1, (Math.abs(luma - lR) + Math.abs(luma - lD)) / 62);
            const contour = Math.max(0, Math.min(1, (175 - luma) / 135));
            const inkAmt = Math.min(1, contour * 0.82 + edge * 0.72);
            // Warm washi ground (#f2f0e6) -> deep sumi charcoal (#172019)
            pd[idx] = Math.round(242 * (1 - inkAmt) + 23 * inkAmt);
            pd[idx + 1] = Math.round(240 * (1 - inkAmt) + 32 * inkAmt);
            pd[idx + 2] = Math.round(230 * (1 - inkAmt) + 25 * inkAmt);
            pd[idx + 3] = Math.min(255, Math.round(a * (0.76 + 0.24 * inkAmt)));
          }
        }
        pCtx.putImageData(proofData, 0, 0);
      }
      builtProofCanvas = proofCanvas;
      return proofCanvas;
    }

    return {
      buildProofCanvas,
      clear() {
        settled.fill(0);
        for (let k = 0; k < count; k++) rgba[marks[k] + 3] = 0;
        ctx.putImageData(frame, 0, 0);
      },
      draw(step) {
        for (let k = 0; k < count; k++) {
          if (settled[k]) continue;
          const dt = step - arrival[k];
          if (dt <= 0) continue;
          const idx = marks[k];
          if (isWash[k]) {
            if (dt >= 58) {
              rgba[idx] = origR[k];
              rgba[idx + 1] = origG[k];
              rgba[idx + 2] = origB[k];
              rgba[idx + 3] = ink[k];
              settled[k] = 1;
            } else {
              const mult = wetWash[dt];
              const settleTint = dt < 48 ? 0.91 + (dt / 48) * 0.09 : 1;
              rgba[idx] = (origR[k] * settleTint) | 0;
              rgba[idx + 1] = (origG[k] * settleTint) | 0;
              rgba[idx + 2] = (origB[k] * settleTint) | 0;
              rgba[idx + 3] = Math.min(255, (ink[k] * mult) | 0);
            }
          } else {
            if (dt >= 42) {
              rgba[idx] = origR[k];
              rgba[idx + 1] = origG[k];
              rgba[idx + 2] = origB[k];
              rgba[idx + 3] = ink[k];
              settled[k] = 1;
            } else {
              const mult = wetLine[dt];
              const dark = wetDarken[dt];
              rgba[idx] = (origR[k] * dark) | 0;
              rgba[idx + 1] = (origG[k] * dark) | 0;
              rgba[idx + 2] = (origB[k] * dark) | 0;
              rgba[idx + 3] = Math.min(255, (ink[k] * mult) | 0);
            }
          }
        }
        ctx.putImageData(frame, 0, 0);
      },
      finish() {
        image.style.removeProperty('visibility');
        canvas.remove();
      },
    };
  }

  function init() {
    const chapter = document.getElementById('about');
    const wrapper = document.querySelector('.ink-drawing');
    const glowEl = wrapper ? wrapper.querySelector('.ink-hover-glow') : null;
    const image = wrapper ? wrapper.querySelector('img') : null;
    const replayBtn = document.getElementById('ink-replay-btn');
    const proofBtn = document.getElementById('ink-proof-btn');
    if (!wrapper || !image) return;

    let stopCurrent = null;
    let isPainting = false;
    let hasPaintedOnce = false;
    let proofEl = null;
    let proofPinned = false;
    let lastScrollY = window.scrollY;
    let navDirected = location.hash === '#about';
    let checkTrigger = null;

    // Gentle eased wet-ink hover glaze + registered ink-proof brush window (reveal-ink-on-hover)
    let gx = 420, gy = 300, tx = 420, ty = 300;
    let glow = 0, targetGlow = 0;
    let glowRaf = 0;

    function attachProof(canvasEl) {
      if (!canvasEl || !wrapper) return;
      if (proofEl && proofEl !== canvasEl) proofEl.remove();
      proofEl = canvasEl;
      if (!proofEl.isConnected) {
        if (glowEl) wrapper.insertBefore(proofEl, glowEl);
        else wrapper.appendChild(proofEl);
      }
      proofEl.classList.toggle('is-full-proof', proofPinned);
    }

    function setProofPinned(on) {
      proofPinned = !!on;
      wrapper.classList.toggle('is-proof-pinned', proofPinned);
      if (proofEl) proofEl.classList.toggle('is-full-proof', proofPinned);
      if (proofBtn) {
        proofBtn.setAttribute('aria-pressed', String(proofPinned));
        const st = proofBtn.querySelector('strong');
        const txt = proofPinned ? '还原水彩画卷' : '墨稿透窗';
        if (st) { st.textContent = txt; st.dataset.ink = txt; }
      }
    }
    if (proofBtn) {
      proofBtn.addEventListener('click', () => setProofPinned(!proofPinned));
    }

    function clearGlow() {
      targetGlow = 0;
      glow = 0;
      if (glowRaf) {
        cancelAnimationFrame(glowRaf);
        glowRaf = 0;
      }
      if (glowEl) glowEl.style.setProperty('--ink-glow', '0');
      if (proofEl && !proofPinned) proofEl.style.setProperty('--proof-o', '0');
    }

    function stepGlow() {
      glowRaf = 0;
      if (!glowEl || isMotionBlocked() || isDialogOpen() || isPainting || !finePointer.matches) {
        clearGlow();
        return;
      }
      gx += (tx - gx) * 0.1;
      gy += (ty - gy) * 0.1;
      glow += (targetGlow - glow) * 0.1;
      glowEl.style.setProperty('--ink-mx', gx.toFixed(1) + 'px');
      glowEl.style.setProperty('--ink-my', gy.toFixed(1) + 'px');
      glowEl.style.setProperty('--ink-glow', glow.toFixed(3));
      if (proofEl && !proofPinned) {
        proofEl.style.setProperty('--proof-x', gx.toFixed(1) + 'px');
        proofEl.style.setProperty('--proof-y', gy.toFixed(1) + 'px');
        proofEl.style.setProperty('--proof-o', (glow * 0.92).toFixed(3));
      }

      if (Math.hypot(tx - gx, ty - gy) > 0.4 || Math.abs(targetGlow - glow) > 0.005) {
        glowRaf = requestAnimationFrame(stepGlow);
      } else if (targetGlow === 0) {
        glowEl.style.setProperty('--ink-glow', '0');
        if (proofEl && !proofPinned) proofEl.style.setProperty('--proof-o', '0');
      }
    }

    function wakeGlow() {
      if (!glowRaf && glowEl && finePointer.matches && !isMotionBlocked() && !isDialogOpen() && !isPainting) {
        glowRaf = requestAnimationFrame(stepGlow);
      }
    }

    if (chapter && glowEl) {
      chapter.addEventListener(
        'pointermove',
        (e) => {
          if (e.pointerType === 'touch' || !finePointer.matches || isMotionBlocked() || isDialogOpen() || isPainting) return;
          const rect = wrapper.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const lx = e.clientX - rect.left;
          const ly = e.clientY - rect.top;
          if (targetGlow === 0) {
            gx = lx;
            gy = ly;
          }
          tx = lx;
          ty = ly;
          targetGlow = 1;
          wakeGlow();
        },
        { passive: true }
      );
      chapter.addEventListener('pointerleave', () => {
        targetGlow = 0;
        wakeGlow();
      });
    }

    function mount(immediate) {
      if (stopCurrent) stopCurrent();
      stopCurrent = null;

      if (replayBtn) {
        replayBtn.disabled = isMotionBlocked();
      }
      if (isMotionBlocked() || !window.IntersectionObserver) {
        isPainting = false;
        image.style.removeProperty('visibility');
        return;
      }

      let print = null;
      let raf = 0;
      let done = false;
      let entered = !!immediate;
      let loading = false;

      function setReplayState(painting) {
        if (!replayBtn) return;
        replayBtn.dataset.painting = painting ? 'true' : 'false';
        const label = replayBtn.querySelector('strong');
        const txt = painting ? '落墨沉降中…' : '重绘水墨松桥';
        if (label) {
          label.textContent = txt;
          label.dataset.ink = txt;
        }
      }

      function finish() {
        done = true;
        isPainting = false;
        hasPaintedOnce = true;
        setReplayState(false);
        cancelAnimationFrame(raf);
        if (print) {
          const buildProof = print.buildProofCanvas;
          print.finish();
          print = null;
          if (!proofEl && typeof buildProof === 'function') {
            const scheduleIdle = window.requestIdleCallback || ((cb) => setTimeout(cb, 260));
            scheduleIdle(() => {
              if (!proofEl) attachProof(buildProof());
            });
          }
        }
        if (checkTrigger === evaluateScroll) checkTrigger = null;
        prepare.disconnect();
      }

      function start() {
        if (!entered || !print || done) return;
        isPainting = true;
        hasPaintedOnce = true;
        setReplayState(true);
        clearGlow();
        print.clear();
        const leadBreath = immediate ? 120 : 0;
        const startTime = performance.now() + leadBreath;
        const duration = 3100;
        let prev = -1;

        function tick(now) {
          if (done || isMotionBlocked()) {
            finish();
            return;
          }
          if (now < startTime) {
            raf = requestAnimationFrame(tick);
            return;
          }
          const t = Math.max(0, (now - startTime) / duration);
          if (t >= 1) {
            finish();
            return;
          }
          const step = Math.floor(t * 255);
          if (step !== prev) {
            print.draw(step);
            prev = step;
          }
          raf = requestAnimationFrame(tick);
        }
        raf = requestAnimationFrame(tick);
      }

      async function preparePlate() {
        if (loading || done) return;
        loading = true;
        try {
          const src = await window.GardenCanvasSource(image.src);
          if (done) return;
          if (image.src !== src) image.src = src;
          if (image.decode) await image.decode();
          if (done) return;
          print = createWetPrint(image);
          if (!print) {
            finish();
            return;
          }
          if (entered) start();
          else evaluateScroll();
        } catch {
          finish();
        }
      }

      function evaluateScroll() {
        if (done || entered || !chapter) return;
        const rect = chapter.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        const y = window.scrollY;
        const scrollingForward = y >= lastScrollY - 2;
        lastScrollY = y;

        // If the visitor jumped or fast-scrolled completely past Chapter 1,
        // settle the dry ink so reverse scrolling never encounters a blank sheet.
        if (rect.bottom < 0) {
          finish();
          return;
        }

        // Only begin wet-ink brushwork once Chapter 1 genuinely enters past the hero mist
        // on forward scroll or direct navigation into #about.
        const inZone = rect.top <= vh * 0.62 && rect.bottom >= vh * 0.22;
        if (inZone && (scrollingForward || navDirected || y <= 4)) {
          navDirected = false;
          entered = true;
          if (print) start();
          else preparePlate();
        }
      }

      const prepare = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          preparePlate();
        },
        { rootMargin: '420px 0px' }
      );

      if (immediate) {
        preparePlate();
      } else if (hasPaintedOnce) {
        finish();
      } else {
        checkTrigger = evaluateScroll;
        prepare.observe(image);
        evaluateScroll();
      }

      stopCurrent = finish;
    }

    if (replayBtn) {
      replayBtn.addEventListener('click', () => mount(true));
    }

    window.addEventListener('hashchange', () => {
      if (location.hash === '#about') {
        navDirected = true;
        if (checkTrigger) checkTrigger();
      }
    });

    window.GardenPaintInkCheck = () => {
      if (checkTrigger) checkTrigger();
      else lastScrollY = window.scrollY;
    };
    window.GardenPaintInkTrigger = () => {
      navDirected = true;
      if (checkTrigger) checkTrigger();
    };

    reducedMotion.addEventListener('change', () => mount(false));
    window.GardenPaintInkSync = () => {
      if (isMotionBlocked() || isDialogOpen()) {
        if (isMotionBlocked() && stopCurrent) stopCurrent();
        clearGlow();
      }
      if (replayBtn) replayBtn.disabled = isMotionBlocked();
    };

    mount(false);
  }

  window.GardenPaintInk = { init };
})();
