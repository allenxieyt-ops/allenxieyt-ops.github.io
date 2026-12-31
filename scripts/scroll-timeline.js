/**
 * Masked Reveal + Six-Chapter Continuous Camera Choreography + Global Scroll Rail
 * Each chapter holds an authored scroll-driven camera curve that transitions smoothly
 * between worlds while staying completely still whenever the user stops to read.
 */
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused') || document.documentElement.classList.contains('garden-dormant');
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function smooth(edge0, edge1, x) {
    const t = clamp01((x - edge0) / Math.max(1e-4, edge1 - edge0));
    return t * t * (3 - 2 * t);
  }

  function escapeHTML(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function segmentText(text) {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' });
      return [...segmenter.segment(text)].map((s) => s.segment);
    }
    return text.split(/(\s+|[，。、：；！？])/);
  }

  function initMaskedReveals() {
    const targets = [...document.querySelectorAll('[data-masked-reveal]')];
    if (!targets.length) return;

    if (isMotionBlocked()) {
      targets.forEach((el) => {
        el.classList.add('is-split', 'is-revealed', 'ink-unclipped');
      });
      return;
    }

    targets.forEach((el) => {
      if (el.dataset.maskedReady === 'true') return;
      const raw = el.textContent.trim();
      if (!raw) return;
      el.setAttribute('aria-label', raw);

      const parts = segmentText(raw);
      let idx = 0;
      el.innerHTML = parts
        .map((part) => {
          if (!part) return '';
          if (!part.trim()) return part;
          const delay = Math.min(idx * 34, 420);
          idx++;
          return `<span class="word-mask" aria-hidden="true"><span class="word" style="--word-delay:${delay}ms">${escapeHTML(part)}</span></span>`;
        })
        .join('');
      el.dataset.maskedReady = 'true';
      el.classList.add('is-split');
    });

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target;
            target.classList.add('is-revealed');
            setTimeout(() => target.classList.add('ink-unclipped'), 920);
            io.unobserve(target);
          }
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.05 }
    );

    targets.forEach((el) => io.observe(el));
  }

  // Offscreen section CSS animation pause observer (MengTo/Skills: optimize-web-animations)
  function initOffscreenObserver() {
    if (!window.IntersectionObserver) return;
    const sections = [...document.querySelectorAll('main section.chapter')];
    if (!sections.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const on = entry.isIntersecting;
          entry.target.classList.toggle('is-offscreen', !on);
          entry.target.dataset.animationActive = on ? 'true' : 'false';
        }
      },
      { rootMargin: '180px 0px', threshold: 0 }
    );
    sections.forEach((sec) => io.observe(sec));
  }

  // Scroll-scrubbed word-by-word reveal preserving screen-reader semantics (.sr-only + visual mirror)
  const scrubBlocks = [];
  function initWordScrubReveals() {
    const targets = [...document.querySelectorAll('[data-word-scrub]')];
    if (!targets.length) return;

    targets.forEach((el) => {
      if (el.dataset.scrubReady === 'true') return;
      const raw = el.textContent.trim();
      if (!raw) return;

      const sr = document.createElement('span');
      sr.className = 'sr-only';
      sr.textContent = raw;

      const visual = document.createElement('span');
      visual.className = 'word-scrub-visual';
      visual.setAttribute('aria-hidden', 'true');
      while (el.firstChild) visual.appendChild(el.firstChild);

      const walker = document.createTreeWalker(visual, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const p = node.parentElement;
          if (!p || p.closest('script, style, [data-no-split]')) return NodeFilter.FILTER_REJECT;
          return node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        },
      });
      const textNodes = [];
      let cur;
      while ((cur = walker.nextNode())) textNodes.push(cur);

      const tokens = [];
      textNodes.forEach((node) => {
        const frag = document.createDocumentFragment();
        const parts = segmentText(node.nodeValue);
        for (const part of parts) {
          if (!part) continue;
          if (!part.trim()) {
            frag.appendChild(document.createTextNode(part));
            continue;
          }
          const span = document.createElement('span');
          span.className = 'word-scrub-token';
          span.textContent = part;
          frag.appendChild(span);
          tokens.push({ el: span, lastP: -1 });
        }
        node.parentNode.replaceChild(frag, node);
      });

      el.appendChild(sr);
      el.appendChild(visual);
      el.dataset.scrubReady = 'true';
      el.classList.add('is-word-scrub');
      if (tokens.length) scrubBlocks.push({ el, tokens });
    });
  }

  function updateWordScrub(vh, blocked, scrubRects) {
    if (!scrubBlocks.length) return;
    for (let b = 0; b < scrubBlocks.length; b++) {
      const { tokens } = scrubBlocks[b];
      if (blocked) {
        for (let i = 0; i < tokens.length; i++) {
          if (tokens[i].lastP !== 1) {
            tokens[i].lastP = 1;
            tokens[i].el.style.setProperty('--word-p', '1');
          }
        }
        continue;
      }
      const rect = scrubRects[b];
      if (!rect || rect.top > vh + 120 || rect.bottom < -120) continue;
      const prog = clamp01((vh * 0.92 - rect.top) / Math.max(120, vh * 0.44));
      const n = tokens.length;
      const overlap = 2.4;
      for (let i = 0; i < n; i++) {
        const local = clamp01((prog * (n + overlap) - i) / overlap);
        if (Math.abs(local - tokens[i].lastP) >= 0.004) {
          tokens[i].lastP = local;
          tokens[i].el.style.setProperty('--word-p', local.toFixed(3));
        }
      }
    }
  }

  function initScrollAtmosphere() {
    const { easeInOut } = window.GardenLib;

    const opening = document.querySelector('.opening');
    const heroSec = document.getElementById('top');
    const heroImg = heroSec?.querySelector('.scene-img');
    const heroBeams = heroSec?.querySelector('.hero-sunbeams');
    const mistFar = heroSec?.querySelector('.hero-mist-far');

    const aboutSec = document.getElementById('about');
    const inkDrawing = aboutSec?.querySelector('.ink-drawing');

    const notesSec = document.getElementById('notes');
    const studyImg = notesSec?.querySelector('.study-img');
    const studyVeil = notesSec?.querySelector('.study-exit-veil');

    const toolsSec = document.getElementById('tools');
    const galleryImg = toolsSec?.querySelector('.gallery-img');
    const galleryLight = toolsSec?.querySelector('.gallery-sidelight');
    const specimenStage = document.getElementById('specimen-stage');

    const night = document.querySelector('.night');
    const atlasSec = document.getElementById('atlas');
    const stars = night?.querySelector('.starlight');
    const terrain = night?.querySelector('.observatory-canvas');

    const duskSec = document.getElementById('connect');
    const duskImg = duskSec?.querySelector('.dusk-img');

    const progressFill = document.getElementById('global-scroll-fill');

    function sceneProgress(reel) {
      if (!reel || !reel.firstElementChild) return 0;
      const { top, height } = reel.getBoundingClientRect();
      const distance = height - reel.firstElementChild.offsetHeight;
      return distance > 2 ? clamp01(-top / distance) : 0;
    }

    function resetCamera() {
      if (heroImg) heroImg.style.transform = '';
      if (heroBeams) {
        heroBeams.style.opacity = '';
        heroBeams.style.transform = '';
      }
      if (mistFar) {
        mistFar.style.opacity = '';
        mistFar.style.transform = '';
      }
      if (inkDrawing) inkDrawing.style.setProperty('--ink-scroll-y', '0px');
      if (studyImg) {
        studyImg.style.setProperty('--parallax-y', '0px');
        studyImg.style.setProperty('--cam-scale', '1');
      }
      if (studyVeil) studyVeil.style.opacity = '0';
      if (galleryImg) {
        galleryImg.style.setProperty('--parallax-y', '0px');
        galleryImg.style.setProperty('--cam-x', '0px');
        galleryImg.style.setProperty('--cam-scale', '1');
      }
      if (galleryLight) {
        galleryLight.style.opacity = '0.78';
        galleryLight.style.transform = '';
      }
      if (specimenStage) specimenStage.style.setProperty('--specimen-reveal', '1');
      if (stars) {
        stars.style.setProperty('--starlight', '0.42');
        stars.style.transform = '';
      }
      if (terrain) terrain.style.setProperty('--terrain', '1');
      if (duskImg) {
        duskImg.style.setProperty('--parallax-y', '0px');
        duskImg.style.setProperty('--cam-scale', '1');
      }
    }

    let raf = 0;

    function render() {
      raf = 0;
      const vh = window.innerHeight || 900;
      const narrow = window.innerWidth <= 720;
      const blocked = isMotionBlocked();

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
      const progress = clamp01(window.scrollY / maxScroll);
      if (progressFill) {
        progressFill.style.setProperty('--scroll-p', progress.toFixed(4));
      }

      if (window.GardenPaintInkCheck) window.GardenPaintInkCheck();

      // Batch ALL layout reads (word-scrub + sections) before writing any inline styles
      const scrubRects = blocked ? null : scrubBlocks.map((b) => b.el.getBoundingClientRect());

      if (blocked) {
        updateWordScrub(vh, true, null);
        resetCamera();
        return;
      }

      const heroRect = heroSec ? heroSec.getBoundingClientRect() : null;
      const aboutRect = aboutSec ? aboutSec.getBoundingClientRect() : null;
      const notesRect = notesSec ? notesSec.getBoundingClientRect() : null;
      const toolsRect = toolsSec ? toolsSec.getBoundingClientRect() : null;
      const nightRect = night ? night.getBoundingClientRect() : null;
      const nightChildH = night && night.firstElementChild ? night.firstElementChild.offsetHeight : 0;
      const nightDist = nightRect ? nightRect.height - nightChildH : 0;
      const nightProg = nightRect && nightDist > 2 ? clamp01(-nightRect.top / nightDist) : 0;
      const duskRect = duskSec ? duskSec.getBoundingClientRect() : null;

      updateWordScrub(vh, false, scrubRects);

      // ── CHAPTER 0: Woodland Hero — always stays intact & legible; subtle depth parallax only ──
      if (heroRect && heroRect.bottom > -120) {
        const leave = clamp01(-heroRect.top / Math.max(1, heroRect.height));
        const pushScale = 1.04 + easeInOut(leave) * (narrow ? 0.03 : 0.06);
        const pushY = leave * (narrow ? 12 : 28);
        if (heroImg) {
          heroImg.style.transform = `scale(${pushScale.toFixed(4)}) translate3d(0, ${pushY.toFixed(1)}px, 0)`;
        }
        if (heroBeams) {
          heroBeams.style.transform = `translate3d(${(leave * (narrow ? 8 : 20)).toFixed(1)}px, ${(leave * 10).toFixed(1)}px, 0)`;
        }
        if (mistFar) {
          mistFar.style.transform = `translate3d(${(-leave * (narrow ? 12 : 28)).toFixed(1)}px, ${(leave * 14).toFixed(1)}px, 0)`;
        }
      }

      // ── CHAPTER 1: Washi Paper Scroll — gentle ink plane drift, calm prose ──
      if (aboutRect && inkDrawing) {
        if (!narrow && aboutRect.bottom > -120 && aboutRect.top < vh + 120) {
          const center = (aboutRect.top + aboutRect.height * 0.5 - vh * 0.5) / Math.max(1, vh);
          const drift = Math.max(-16, Math.min(16, center * 18));
          inkDrawing.style.setProperty('--ink-scroll-y', drift.toFixed(1) + 'px');
        } else {
          inkDrawing.style.setProperty('--ink-scroll-y', '0px');
        }
      }

      // ── CHAPTER 2: Kyoto Study — warm paper handoff & dimming exit into gallery ──
      if (notesRect) {
        if (studyImg && notesRect.bottom > -120 && notesRect.top < vh + 120) {
          const span = Math.max(1, notesRect.height + vh);
          const transit = clamp01((vh - notesRect.top) / span);
          const shift = narrow ? 0 : (transit - 0.5) * -32;
          const sc = narrow ? 1.03 : 1.09 - transit * 0.04;
          studyImg.style.setProperty('--parallax-y', shift.toFixed(1) + 'px');
          studyImg.style.setProperty('--cam-scale', sc.toFixed(4));
        }
        if (studyVeil) {
          const pastBottom = Math.max(0, vh - notesRect.bottom);
          const dim = smooth(0, vh * 0.55, pastBottom) * 0.58;
          studyVeil.style.opacity = dim.toFixed(3);
        }
      }

      // ── CHAPTER 3: Yakisugi Gallery — specimen emerges from warm side-light ──
      if (toolsRect) {
        const enter = smooth(0.06, 0.58, (vh - toolsRect.top) / Math.max(1, vh));
        const exitToAtlas = nightRect ? smooth(0.08, 0.72, (vh - nightRect.top) / Math.max(1, vh)) : 0;
        if (galleryImg && toolsRect.bottom > -120 && toolsRect.top < vh + 120) {
          const center = (toolsRect.top + toolsRect.height * 0.5 - vh * 0.5) / Math.max(1, vh);
          const py = narrow ? 0 : Math.max(-22, Math.min(22, center * 24));
          const px = narrow ? 0 : (1 - enter) * 14;
          galleryImg.style.setProperty('--parallax-y', py.toFixed(1) + 'px');
          galleryImg.style.setProperty('--cam-x', px.toFixed(1) + 'px');
          galleryImg.style.setProperty('--cam-scale', (narrow ? 1.03 : 1.07 - enter * 0.02).toFixed(4));
        }
        if (galleryLight) {
          const lightOp = (0.18 + enter * 0.82) * (1 - exitToAtlas * 0.55);
          const lx = narrow ? 0 : (1 - enter) * -28;
          galleryLight.style.opacity = lightOp.toFixed(3);
          galleryLight.style.transform = `translate3d(${lx.toFixed(1)}px, 0, 0)`;
        }
        if (specimenStage) {
          specimenStage.style.setProperty('--specimen-reveal', (0.72 + enter * 0.28).toFixed(3));
        }
      }

      // ── CHAPTER 4: Topographic Observatory — seamless valley entry & star fade into dusk ──
      if (nightRect && atlasSec) {
        const entry = clamp01(1 - nightRect.top / Math.max(1, vh));
        const b = entry * 0.62 + nightProg * 0.38;
        const duskFade = duskRect ? smooth(0.06, 0.76, (vh - duskRect.top) / Math.max(1, vh)) : 0;
        const inStarView = atlasSec.classList.contains('star-view') || atlasSec.classList.contains('is-ascending');

        if (stars) {
          const baseStar = 0.16 + 0.66 * easeInOut(b);
          const starOp = inStarView ? 1 : baseStar * (1 - duskFade * 0.92);
          stars.style.setProperty('--starlight', starOp.toFixed(3));
          if (!inStarView) {
            stars.style.transform = `scale(${(1.22 - b * 0.22).toFixed(4)})`;
          }
        }
        if (terrain && !inStarView) {
          const terrOp = (0.78 + 0.22 * smooth(0, 0.45, entry)) * (1 - duskFade * 0.32);
          terrain.style.setProperty('--terrain', terrOp.toFixed(3));
        }
      }

      // ── CHAPTER 5: Dusk Grove Finale — calm dolly-out into calling card ──
      if (duskRect && duskImg) {
        if (duskRect.bottom > -120 && duskRect.top < vh + 120) {
          const enter = clamp01((vh - duskRect.top) / Math.max(1, vh));
          const sc = narrow ? 1.02 : 1.11 - easeInOut(enter) * 0.06;
          const py = narrow ? 0 : (1 - enter) * 16;
          duskImg.style.setProperty('--parallax-y', py.toFixed(1) + 'px');
          duskImg.style.setProperty('--cam-scale', sc.toFixed(4));
        }
      }
    }

    function requestRender() {
      if (document.documentElement.classList.contains('garden-dormant')) return;
      if (!raf) raf = requestAnimationFrame(render);
    }

    window.addEventListener('scroll', requestRender, { passive: true });
    window.addEventListener('resize', requestRender);
    reducedMotion.addEventListener('change', requestRender);
    window.GardenScrollSync = requestRender;
    render();
  }

  window.GardenScrollStory = {
    initMaskedReveals,
    initOffscreenObserver,
    initWordScrubReveals,
    initScrollAtmosphere,
  };
})();
