/**
 * Main Application Orchestrator — Kyoto Art Monograph & Multi-World Garden
 * Connects all 6 MengTo/Skills worlds:
 *   0. Kyoto Morning Cedar Hero (woodland + ink-brush + moss-glass + particles)
 *   1. Paint Ink on Scroll (washi paper + wet-to-dry sumi bridge + editorial tabs)
 *   2. Kyoto Study Open Manuscript Spread (neoclassical ledger + live book folio + <dialog>)
 *   3. Yakisugi Gallery Exhibit (frameless WebGL2 photo-ripples + curated craft tabs)
 *   4. Full-Bleed Topographic Observatory (interactive contour + relief + seismic wave)
 *   5. Dusk Cedar Tea-House Finale
 */
(function () {
  const cfg = window.SITE_CONFIG;
  if (!cfg) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isGardenDormant() {
    return document.documentElement.classList.contains('garden-dormant');
  }
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused') || isGardenDormant();
  }

  /* Shared Morphing Indicator Helpers (MengTo/Skills: animation-systems Primitive D) */
  function syncUnderlineGlider(container, activeBtn) {
    if (!container || !activeBtn) return;
    let glider = container.querySelector('.tab-glider');
    if (!glider) {
      glider = document.createElement('span');
      glider.className = 'tab-glider';
      glider.setAttribute('aria-hidden', 'true');
      container.appendChild(glider);
    }
    const x = activeBtn.offsetLeft;
    const w = activeBtn.offsetWidth;
    if (!w) return;
    glider.style.transform = `translate3d(${x}px, 0, 0) scaleX(${w})`;
  }

  function syncPillGlider(container, activeBtn) {
    if (!container || !activeBtn) return;
    container.classList.add('has-pill-glider');
    let glider = container.querySelector('.pill-glider');
    if (!glider) {
      glider = document.createElement('span');
      glider.className = 'pill-glider';
      glider.setAttribute('aria-hidden', 'true');
      container.prepend(glider);
    }
    const x = activeBtn.offsetLeft;
    const y = activeBtn.offsetTop;
    const bw = activeBtn.offsetWidth;
    const bh = activeBtn.offsetHeight;
    if (!bw || !bh) return;
    glider.style.width = bw + 'px';
    glider.style.height = bh + 'px';
    glider.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function syncVerticalRail(container, activeBtn) {
    if (!container || !activeBtn) return;
    if (window.innerWidth <= 720) return;
    let rail = container.querySelector('.catalog-active-rail');
    if (!rail) {
      rail = document.createElement('span');
      rail.className = 'catalog-active-rail';
      rail.setAttribute('aria-hidden', 'true');
      container.appendChild(rail);
    }
    const li = activeBtn.closest('li') || activeBtn;
    const y = li.offsetTop + 6;
    const h = Math.max(20, activeBtn.offsetHeight - 12);
    rail.style.opacity = '1';
    rail.style.transform = `translate3d(0, ${y}px, 0) scaleY(${h})`;
  }

  function syncDockGlider(navEl, activeLink) {
    if (!navEl || !activeLink) return;
    navEl.classList.add('has-dock-glider');
    let glider = navEl.querySelector('.dock-glider');
    if (!glider) {
      glider = document.createElement('span');
      glider.className = 'dock-glider';
      glider.setAttribute('aria-hidden', 'true');
      navEl.prepend(glider);
    }
    const x = activeLink.offsetLeft;
    const y = activeLink.offsetTop;
    const w = activeLink.offsetWidth;
    const h = activeLink.offsetHeight;
    if (!w || !h) return;
    glider.style.width = w + 'px';
    glider.style.height = h + 'px';
    glider.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resolvePath(obj, path) {
    return path.split('.').reduce((acc, key) => (acc ? acc[key] : undefined), obj);
  }

  /* 1. Hydrate [data-bind] elements */
  document.title = cfg.meta.siteTitle || document.title;
  document.querySelectorAll('[data-bind]').forEach((el) => {
    const val = resolvePath(cfg, el.dataset.bind);
    if (typeof val === 'string') el.textContent = val;
  });

  const mailto = document.getElementById('mailto-link');
  if (mailto && cfg.meta.email) {
    mailto.href = `mailto:${cfg.meta.email}`;
  }

  /* 2. Chapter 1: Literary Editorial Tabs beside the Live Wet-Ink Scroll */
  const aboutTabsEl = document.getElementById('about-tabs');
  const aboutProseEl = document.getElementById('about-prose');
  const inkSealEl = document.querySelector('.ink-seal');
  const inkDrawingEl = document.querySelector('.ink-drawing');
  if (aboutTabsEl && aboutProseEl && cfg.about.cards?.length) {
    let activeTab = 0;
    let aboutSeq = 0;

    function paintAboutProse(animate) {
      const item = cfg.about.cards[activeTab];
      if (!item) return;
      const cls = animate && !isMotionBlocked() ? 'anim-enter' : '';
      const noteLine = item.detailSummary && item.detailBody
        ? `<p class="ink-note ${cls}" style="--enter-delay:65ms">${escapeHTML(item.detailSummary)} · ${escapeHTML(item.detailBody)}</p>`
        : '';
      aboutProseEl.innerHTML = `
        <p class="${cls}" style="--enter-delay:0ms">${escapeHTML(item.body)}</p>
        ${noteLine}
      `;
    }

    function switchAboutTab(nextIdx) {
      if (nextIdx === activeTab) return;
      activeTab = nextIdx;
      const btns = [...aboutTabsEl.querySelectorAll('[data-about-idx]')];
      btns.forEach((b) => {
        b.setAttribute('aria-selected', String(Number(b.dataset.aboutIdx) === activeTab));
      });
      syncUnderlineGlider(aboutTabsEl, btns[activeTab]);

      if (inkDrawingEl) {
        inkDrawingEl.style.setProperty('--ink-shift-x', isMotionBlocked() ? '0px' : `${-activeTab * 10}px`);
      }

      if (inkSealEl && !isMotionBlocked()) {
        inkSealEl.classList.remove('is-stamped');
        void inkSealEl.offsetWidth;
        inkSealEl.classList.add('is-stamped');
      }

      if (isMotionBlocked()) {
        paintAboutProse(false);
        return;
      }

      const token = ++aboutSeq;
      aboutProseEl.classList.add('is-exiting');
      setTimeout(() => {
        if (token !== aboutSeq) return;
        aboutProseEl.classList.remove('is-exiting');
        paintAboutProse(true);
      }, 125);
    }

    aboutTabsEl.innerHTML = cfg.about.cards
      .map(
        (card, idx) => `
          <button
            type="button"
            class="ink-tab-btn"
            role="tab"
            aria-selected="${String(idx === 0)}"
            data-about-idx="${idx}"
          >${escapeHTML(card.tab || card.title)}</button>
        `
      )
      .join('');

    const aboutBtns = [...aboutTabsEl.querySelectorAll('[data-about-idx]')];
    aboutBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchAboutTab(Number(btn.dataset.aboutIdx) || 0));
    });

    paintAboutProse(false);
    requestAnimationFrame(() => syncUnderlineGlider(aboutTabsEl, aboutBtns[0]));
    window.addEventListener('resize', () => syncUnderlineGlider(aboutTabsEl, aboutBtns[activeTab]));
  }

  /* 3. Chapter 2: Live Open Archival Manuscript Spread + Full-Screen Focus <dialog> */
  const notesSection = document.getElementById('notes');
  const filtersEl = document.getElementById('notes-filters');
  const notesListEl = document.getElementById('notes-grid');
  const folioExpandBtn = document.getElementById('folio-expand-btn');
  const folioBook3DBtn = document.getElementById('folio-book3d-btn');
  const folioPrevBtn = document.getElementById('folio-prev-btn');
  const folioNextBtn = document.getElementById('folio-next-btn');
  const dialog = document.getElementById('note-dialog');
  const dialogCloseBtn = document.getElementById('dialog-close-btn');
  const dialogArticle = document.getElementById('dialog-article');
  const dialogProgressFill = document.getElementById('dialog-progress-fill');
  const dialogPrevBtn = document.getElementById('dialog-prev-btn');
  const dialogNextBtn = document.getElementById('dialog-next-btn');
  const dialogCounter = document.getElementById('dialog-counter');

  function parseNoteHash() {
    const match = window.location.hash.match(/^#note=([^&]+)/);
    if (!match) return null;
    try {
      const id = decodeURIComponent(match[1]);
      return cfg.notes.items.some((item) => item.id === id) ? id : null;
    } catch {
      return null;
    }
  }

  function updateNoteHash(id) {
    if (!id || !window.history || !window.history.replaceState) return;
    const nextHash = `#note=${encodeURIComponent(id)}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }

  function getVisibleNotes() {
    return activeFilter === 'all'
      ? cfg.notes.items
      : cfg.notes.items.filter((item) => item.stage === activeFilter);
  }

  let activeFilter = 'all';
  const initialHashNoteId = parseNoteHash();
  let activeNoteId = initialHashNoteId || cfg.notes.items[0]?.id || '';
  let lastTriggerEl = null;

  // Modern Web Guidance: probe discrete display transition support
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return !!(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
  }

  async function closeTopLayer(dlg) {
    if (!dlg || !dlg.open) return;
    if (!supportsTopLayerExit()) {
      dlg.setAttribute('data-closing', '');
      const animations = dlg.getAnimations ? dlg.getAnimations({ subtree: true }) : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 400)),
        ]);
      }
      if (!dlg.hasAttribute('data-closing')) return;
      dlg.removeAttribute('data-closing');
    }
    dlg.close();
  }

  const folioEl = document.getElementById('manuscript-folio');
  let folioSeq = 0;

  function syncFolioStepButtons() {
    const visibleList = getVisibleNotes();
    const idx = visibleList.findIndex((n) => n.id === activeNoteId);
    if (folioPrevBtn) folioPrevBtn.disabled = idx <= 0;
    if (folioNextBtn) folioNextBtn.disabled = idx < 0 || idx >= visibleList.length - 1;
    const countNote = document.getElementById('folio-count-note');
    if (countNote && idx >= 0) {
      countNote.textContent = `手稿 0${idx + 1} / 0${visibleList.length}`;
    }
  }

  function renderLinks(body, note) {
    const links = document.createElement('nav');
    links.className = 'related';
    links.setAttribute('aria-label', '关联手稿');
    for (const other of cfg.notes.items) {
      const forward = note.links.includes(other.id);
      if (!forward && !other.links.includes(note.id)) continue;
      const button = document.createElement('button');
      button.textContent = (forward ? '延伸阅读　' : '引用本文　') + other.shortTitle + ' ↗';
      button.title = other.title;
      button.onclick = () => readNote(other.id, button);
      links.append(button);
    }
    if (links.childElementCount) body.append(links);
  }

  // Keep the reading dialog independent of the originating scene and its scroll position.
  function readNote(id, trigger) {
    if (!cfg.notes.items.some((n) => n.id === id)) return;
    const prevList = getVisibleNotes();
    const prevIdx = prevList.findIndex((n) => n.id === activeNoteId);
    if (!prevList.some((n) => n.id === id)) {
      activeFilter = 'all';
      filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === 'all')));
      const allBtn = filterBtns.find((b) => b.dataset.filter === 'all');
      if (allBtn) syncPillGlider(filtersEl, allBtn);
      renderNotesCatalog(false);
    }
    const nextList = getVisibleNotes();
    const nextIdx = nextList.findIndex((n) => n.id === id);
    const dir = prevIdx >= 0 && nextIdx >= 0 && nextIdx !== prevIdx ? (nextIdx > prevIdx ? 1 : -1) : 1;
    selectNoteById(id, { animate: false, scrollMobile: false, updateHash: false });
    updateNoteHash(id);
    if (dialog.open) {
      populateNoteDialog(id, dir);
      dialogCloseBtn.focus({ preventScroll: true });
    } else {
      openNoteDialog(id, trigger && trigger.isConnected ? trigger : folioExpandBtn);
    }
  }
  window.GardenRead = readNote;

  function paintFolioContent(note, animate) {
    const stageEl = document.getElementById('folio-stage');
    if (stageEl) {
      stageEl.textContent = note.stageLabel;
      stageEl.setAttribute('data-stage', note.stage);
    }
    const dateEl = document.getElementById('folio-date');
    if (dateEl) dateEl.textContent = note.date;
    const rtEl = document.getElementById('folio-readtime');
    if (rtEl) rtEl.textContent = `约 ${note.readTime}`;

    const titleEl = document.getElementById('folio-title');
    if (titleEl) {
      titleEl.textContent = note.title;
      titleEl.classList.remove('folio-enter');
      if (animate) {
        void titleEl.offsetWidth;
        titleEl.style.setProperty('--enter-delay', '30ms');
        titleEl.classList.add('folio-enter');
      }
    }

    const tagsEl = document.getElementById('folio-tags');
    if (tagsEl) {
      const cls = animate ? 'anim-enter' : '';
      tagsEl.innerHTML = note.tags
        .map((t, i) => `<span class="${cls}" style="--enter-delay:${95 + i * 35}ms">${escapeHTML(t)}</span>`)
        .join('');
    }

    const bodyEl = document.getElementById('folio-body');
    if (bodyEl) {
      bodyEl.scrollTop = 0;
      const cls = animate ? 'folio-enter' : '';
      const vignetteSrc = note.vignette
        || (/craft|glass|motion|ink/.test(note.id) ? './assets/illo-craft-vessel.svg' : './assets/illo-note-woodland.svg');
      const vignetteHtml =
        `<figure class="folio-vignette-wrap ${cls}" style="--enter-delay:95ms" aria-hidden="true">` +
        `<img class="folio-vignette" src="${vignetteSrc}" alt="" width="240" height="120" decoding="async">` +
        `<span class="folio-vignette-code">${escapeHTML(note.date)} · ${escapeHTML(note.stageLabel)}</span>` +
        `</figure>`;
      const firstSubIdx = note.content.findIndex((p) => p.startsWith('## '));
      const leadPool = firstSubIdx > 0 ? note.content.slice(0, firstSubIdx) : note.content.slice(0, 2);
      const previewBlocks = leadPool.length > 1 && leadPool[0].length < 145
        ? leadPool.slice(0, 2)
        : leadPool.slice(0, 1);
      const hasMore = note.content.length > previewBlocks.length;
      const sectionCount = note.content.filter((p) => p.startsWith('## ')).length;
      const previewHtml = previewBlocks
        .map((p, i) => `<p class="${cls}" style="--enter-delay:${125 + i * 55}ms">${escapeHTML(p)}</p>`)
        .join('');
      const readMoreHtml = hasMore
        ? `<div class="folio-readmore ${cls}" style="--enter-delay:${125 + previewBlocks.length * 55}ms">` +
            `<span class="folio-readmore-meta">正文共 ${sectionCount} 节 · 约 ${escapeHTML(note.readTime)}</span>` +
            `<button type="button" class="folio-readmore-btn" data-open-dialog="${escapeHTML(note.id)}">全屏静读全文 ↗</button>` +
          `</div>`
        : '';
      bodyEl.innerHTML = vignetteHtml + previewHtml + readMoreHtml;

      const readMoreBtn = bodyEl.querySelector('.folio-readmore-btn');
      if (readMoreBtn) {
        readMoreBtn.addEventListener('click', () => openNoteDialog(note.id, readMoreBtn));
      }
    }

    renderLinks(bodyEl, note);
    syncFolioStepButtons();
  }

  function renderFolio(animate, dir) {
    const note = cfg.notes.items.find((n) => n.id === activeNoteId) || cfg.notes.items[0];
    if (!note) return;
    activeNoteId = note.id;

    ++folioSeq;
    if (!animate || !folioEl || isMotionBlocked()) {
      if (folioEl) {
        folioEl.classList.remove('is-exiting', 'is-exiting-back', 'is-turning', 'is-turning-back');
      }
      paintFolioContent(note, false);
      return;
    }

    const back = dir === 'prev';
    const token = folioSeq;
    window.GardenAudio?.play('paper');
    folioEl.classList.remove('is-exiting', 'is-exiting-back', 'is-turning', 'is-turning-back');
    void folioEl.offsetWidth;
    folioEl.classList.add(back ? 'is-exiting-back' : 'is-exiting', back ? 'is-turning-back' : 'is-turning');

    setTimeout(() => {
      if (token !== folioSeq) return;
      folioEl.classList.remove('is-exiting', 'is-exiting-back');
      paintFolioContent(note, true);
    }, 150);
  }

  function syncDialogProgress() {
    if (!dialogArticle || !dialogProgressFill) return;
    const maxScroll = dialogArticle.scrollHeight - dialogArticle.clientHeight;
    const ratio = maxScroll <= 2 ? 1 : Math.min(1, Math.max(0, dialogArticle.scrollTop / maxScroll));
    dialogProgressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  const dialogStage = document.getElementById('dialog-book-stage');
  const dialogTurnLight = document.getElementById('dialog-turn-light');
  let readerPage = -1;
  let pageIn, pageOut, lightAnim;
  let savedScrollY = 0;

  function stopPageTurn() {
    pageIn?.cancel();
    pageOut?.cancel();
    lightAnim?.cancel();
    dialogStage?.querySelectorAll('.turning-sheet').forEach((n) => n.remove());
    if (dialogTurnLight) {
      dialogTurnLight.style.opacity = '0';
      dialogTurnLight.style.transform = '';
    }
  }

  // Turn only the archival paper sheet inside the book stage while the footer controls stay fixed.
  function turnPage(nextIdx, explicitDir) {
    stopPageTurn();
    const previous = readerPage;
    readerPage = nextIdx;
    if (!dialog.open || previous < 0 || previous === nextIdx || isMotionBlocked() || !dialogArticle.animate) return;

    const direction = explicitDir || (nextIdx > previous ? 1 : -1);
    window.GardenAudio?.play('paper');
    const old = dialogArticle.cloneNode(true);
    old.removeAttribute('id');
    old.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
    old.inert = true;
    old.setAttribute('aria-hidden', 'true');
    old.classList.add('turning-sheet', direction > 0 ? 'turn-next' : 'turn-prev');
    dialogStage.appendChild(old);
    old.scrollTop = dialogArticle.scrollTop;

    const origin = direction > 0 ? '0% 50%' : '100% 50%';
    old.style.transformOrigin = origin;
    dialogArticle.style.transformOrigin = origin;

    const easing = 'cubic-bezier(0.22, 0.72, 0.24, 1)';
    pageOut = old.animate(
      [
        { opacity: 1, transform: 'rotateY(0deg) translateX(0%)', filter: 'brightness(1)' },
        {
          opacity: 0,
          transform: `rotateY(${-direction * 24}deg) translateX(${-direction * 9}%)`,
          filter: 'brightness(0.84)',
        },
      ],
      { duration: 360, easing }
    );
    pageOut.onfinish = () => old.remove();

    pageIn = dialogArticle.animate(
      [
        {
          opacity: 0.28,
          transform: `rotateY(${direction * 11}deg) translateX(${direction * 5}%)`,
          filter: 'brightness(0.93)',
        },
        { opacity: 1, transform: 'rotateY(0deg) translateX(0%)', filter: 'brightness(1)' },
      ],
      { duration: 440, delay: 45, easing, fill: 'backwards' }
    );

    if (dialogTurnLight && dialogTurnLight.animate) {
      dialogTurnLight.classList.toggle('is-prev', direction < 0);
      lightAnim = dialogTurnLight.animate(
        [
          { opacity: 0, transform: `translate3d(${direction * 52}%, 0, 0)` },
          { opacity: 0.85, transform: 'translate3d(0%, 0, 0)', offset: 0.42 },
          { opacity: 0, transform: `translate3d(${-direction * 56}%, 0, 0)` },
        ],
        { duration: 460, easing }
      );
    }
  }
  reducedMotion.addEventListener('change', stopPageTurn);

  function populateNoteDialog(noteId, explicitDir) {
    const note = cfg.notes.items.find((n) => n.id === noteId);
    if (!note || !dialog) return;

    const visibleList = getVisibleNotes();
    const idx = visibleList.findIndex((n) => n.id === note.id);
    turnPage(idx >= 0 ? idx : cfg.notes.items.indexOf(note), explicitDir);

    const stageEl = document.getElementById('dialog-stage');
    stageEl.textContent = note.stageLabel;
    stageEl.setAttribute('data-stage', note.stage);
    document.getElementById('dialog-date').textContent = note.date;
    document.getElementById('dialog-readtime').textContent = `预计阅读 ${note.readTime}`;
    document.getElementById('dialog-title').textContent = note.title;
    document.getElementById('dialog-tags').innerHTML = note.tags
      .map((t) => `<span>${escapeHTML(t)}</span>`)
      .join('');
    document.getElementById('dialog-body').innerHTML = note.content
      .map((para) => {
        if (para.startsWith('## ')) {
          return `<h2 class="note-subhead">${escapeHTML(para.slice(3))}</h2>`;
        }
        return `<p>${escapeHTML(para)}</p>`;
      })
      .join('');

    renderLinks(document.getElementById('dialog-body'), note);
    if (dialogCounter && idx >= 0) {
      dialogCounter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(visibleList.length).padStart(2, '0')}`;
    }
    if (dialogPrevBtn) dialogPrevBtn.disabled = idx <= 0;
    if (dialogNextBtn) dialogNextBtn.disabled = idx < 0 || idx >= visibleList.length - 1;

    if (dialogArticle) dialogArticle.scrollTop = 0;
    requestAnimationFrame(syncDialogProgress);
  }

  function syncBackgroundModulesForDialog(isOpen) {
    if (isOpen) {
      if (window.GardenFlashlight) window.GardenFlashlight.clear();
      if (window.GardenParticlesControl) window.GardenParticlesControl.stop();
    } else {
      if (window.GardenParticlesControl) window.GardenParticlesControl.start();
    }
    if (window.GardenFallingLeavesSync) window.GardenFallingLeavesSync();
      if (window.GardenInkCursorSync) window.GardenInkCursorSync();
    if (window.GardenWaxSealSync) window.GardenWaxSealSync();
    if (window.GardenLab3DSync) window.GardenLab3DSync();
    if (window.GardenLabOpticalSync) window.GardenLabOpticalSync();
    if (window.GardenLiquidGlass) window.GardenLiquidGlass.onMotionChange();
    if (window.GardenPhotoRipplesSync) window.GardenPhotoRipplesSync();
    if (window.GardenPaintInkSync) window.GardenPaintInkSync();
    if (window.GardenKyotoRain) window.GardenKyotoRain.sync();
  }

  function openNoteDialog(noteId, trigger) {
    if (!dialog) return;
    savedScrollY = window.scrollY;
    lastTriggerEl = trigger || null;
    readerPage = -1;
    populateNoteDialog(noteId);
    dialog.removeAttribute('data-closing');
    dialog.showModal();
    if (window.GardenPaperCinder) {
      window.GardenPaperCinder.sweep(dialog, { theme: 'paper', dir: 1, duration: 960 });
    } else if (window.GardenLoadScript) {
      window.GardenLoadScript('./scripts/paper-cinder.js')
        .then(() => { if (dialog.open) window.GardenPaperCinder?.sweep(dialog, { theme: 'paper', dir: 1, duration: 960 }); })
        .catch(() => {});
    }
    syncBackgroundModulesForDialog(true);
    requestAnimationFrame(syncDialogProgress);
  }

  if (dialogArticle) {
    dialogArticle.addEventListener('scroll', syncDialogProgress, { passive: true });
  }

  if (folioExpandBtn) {
    folioExpandBtn.addEventListener('click', () => openNoteDialog(activeNoteId, folioExpandBtn));
  }

  async function openBook3D(noteId, trigger) {
    try {
      await window.GardenLoadScript('./scripts/book-3d.js');
      window.GardenBook3D?.open(noteId || activeNoteId, trigger || folioBook3DBtn);
    } catch {}
  }
  window.GardenOpenBook3D = openBook3D;
  if (folioBook3DBtn) {
    folioBook3DBtn.addEventListener('click', () => openBook3D(activeNoteId, folioBook3DBtn));
  }

  if (dialog) {
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeTopLayer(dialog);
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (event) => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (event) => {
        pressedOutside = outside(event);
      });
      dialog.addEventListener('pointerup', (event) => {
        if (pressedOutside && outside(event)) closeTopLayer(dialog);
        pressedOutside = false;
      });
    }

    dialog.addEventListener('close', () => {
      stopPageTurn();
      readerPage = -1;
      syncBackgroundModulesForDialog(false);
      if (lastTriggerEl && lastTriggerEl.isConnected && typeof lastTriggerEl.focus === 'function') {
        lastTriggerEl.focus({ preventScroll: true });
      }
      if (Math.abs(window.scrollY - savedScrollY) > 4) {
        window.scrollTo({ top: savedScrollY, behavior: 'instant' });
      }
    });

    if (dialogCloseBtn) {
      dialogCloseBtn.addEventListener('click', () => closeTopLayer(dialog));
    }
  }

  function selectNoteById(nextId, opts) {
    const options = Object.assign({ animate: true, dir: 'auto', updateHash: true, scrollMobile: true }, opts);
    if (!nextId || nextId === activeNoteId) return false;
    const list = getVisibleNotes();
    const oldIdx = list.findIndex((item) => item.id === activeNoteId);
    const newIdx = list.findIndex((item) => item.id === nextId);
    if (newIdx < 0) return false;

    const dir = options.dir === 'auto' ? (newIdx < oldIdx ? 'prev' : 'next') : options.dir;
    activeNoteId = nextId;

    const itemBtns = notesListEl ? [...notesListEl.querySelectorAll('[data-note-id]')] : [];
    let targetBtn = null;
    itemBtns.forEach((b) => {
      const isTarget = b.dataset.noteId === activeNoteId;
      b.setAttribute('aria-current', String(isTarget));
      b.classList.remove('is-beaming');
      if (isTarget) targetBtn = b;
    });

    if (targetBtn) {
      if (options.animate && !isMotionBlocked()) {
        void targetBtn.offsetWidth;
        targetBtn.classList.add('is-beaming');
      }
      syncVerticalRail(notesListEl, targetBtn);
      if (options.scrollMobile && window.innerWidth <= 720 && typeof targetBtn.scrollIntoView === 'function') {
        targetBtn.scrollIntoView({
          behavior: isMotionBlocked() ? 'auto' : 'smooth',
          inline: 'nearest',
          block: 'nearest',
        });
      }
    }

    renderFolio(options.animate, dir);
    if (options.updateHash) updateNoteHash(activeNoteId);
    return true;
  }

  function stepVisibleNote(delta, opts) {
    const list = getVisibleNotes();
    const idx = list.findIndex((item) => item.id === activeNoteId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return false;
    return selectNoteById(list[nextIdx].id, {
      animate: opts ? opts.animate !== false : true,
      dir: delta < 0 ? 'prev' : 'next',
      updateHash: true,
      scrollMobile: opts ? opts.scrollMobile !== false : true,
    });
  }

  if (folioPrevBtn) {
    folioPrevBtn.addEventListener('click', () => stepVisibleNote(-1));
  }
  if (folioNextBtn) {
    folioNextBtn.addEventListener('click', () => stepVisibleNote(1));
  }
  if (dialogPrevBtn) {
    dialogPrevBtn.addEventListener('click', () => {
      if (stepVisibleNote(-1, { animate: false, scrollMobile: false })) {
        populateNoteDialog(activeNoteId, -1);
      }
    });
  }
  if (dialogNextBtn) {
    dialogNextBtn.addEventListener('click', () => {
      if (stepVisibleNote(1, { animate: false, scrollMobile: false })) {
        populateNoteDialog(activeNoteId, 1);
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const delta = e.key === 'ArrowLeft' ? -1 : 1;

    if (dialog && dialog.open) {
      e.preventDefault();
      if (stepVisibleNote(delta, { animate: false, scrollMobile: false })) {
        populateNoteDialog(activeNoteId, delta);
      }
      return;
    }

    if (notesSection && notesSection.contains(document.activeElement)) {
      e.preventDefault();
      stepVisibleNote(delta);
    }
  });

  function renderNotesCatalog(animateList) {
    if (!notesListEl) return;
    const list = getVisibleNotes();

    const prevId = activeNoteId;
    if (list.length && !list.some((item) => item.id === activeNoteId)) {
      activeNoteId = list[0].id;
    }

    const rowCls = animateList && !isMotionBlocked() ? 'anim-enter' : '';
    notesListEl.innerHTML = list
      .map((item, idx) => {
        const isCurrent = item.id === activeNoteId;
        return `
          <li class="${rowCls}" style="--enter-delay:${idx * 42}ms">
            <button
              type="button"
              class="catalog-item-btn"
              data-note-id="${escapeHTML(item.id)}"
              aria-current="${String(isCurrent)}"
            >
              <span class="catalog-item-top">
                <span>0${idx + 1} · ${escapeHTML(item.date)}</span>
                <span>${escapeHTML(item.stageLabel)}</span>
              </span>
              <span class="catalog-item-title">${escapeHTML(item.title)}</span>
            </button>
          </li>
        `;
      })
      .join('');

    const itemBtns = [...notesListEl.querySelectorAll('[data-note-id]')];
    itemBtns.forEach((btn) => {
      btn.addEventListener('click', () => selectNoteById(btn.dataset.noteId));
    });

    const activeBtn = itemBtns.find((b) => b.dataset.noteId === activeNoteId) || itemBtns[0];
    requestAnimationFrame(() => syncVerticalRail(notesListEl, activeBtn));
    renderFolio(animateList && prevId !== activeNoteId, 'next');
  }

  let filterBtns = [];
  if (filtersEl && cfg.notes.categories) {
    filtersEl.innerHTML = cfg.notes.categories
      .map(
        (cat) => `
          <button
            type="button"
            class="pill-toggle sm filter-btn glass-press"
            data-filter="${escapeHTML(cat.id)}"
            aria-pressed="${String(cat.id === activeFilter)}"
          >
            <span class="btn-wave-layer" aria-hidden="true"></span>
            <strong data-ink="${escapeHTML(cat.label)}">${escapeHTML(cat.label)}</strong>
          </button>
        `
      )
      .join('');

    filterBtns = [...filtersEl.querySelectorAll('[data-filter]')];
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.filter === activeFilter) return;
        activeFilter = btn.dataset.filter;
        filterBtns.forEach((b) => {
          b.setAttribute('aria-pressed', String(b.dataset.filter === activeFilter));
        });
        syncPillGlider(filtersEl, btn);
        renderNotesCatalog(true);
      });
    });

    requestAnimationFrame(() => syncPillGlider(filtersEl, filterBtns[0]));
    window.addEventListener('resize', () => {
      const curr = filterBtns.find((b) => b.dataset.filter === activeFilter);
      syncPillGlider(filtersEl, curr);
      const activeItem = notesListEl?.querySelector('[aria-current="true"]');
      if (activeItem) syncVerticalRail(notesListEl, activeItem);
      if (dialog && dialog.open) syncDialogProgress();
    });
  }
  renderNotesCatalog(false);

  window.addEventListener('hashchange', () => {
    const hashedId = parseNoteHash();
    if (!hashedId) return;
    if (activeFilter !== 'all' && !getVisibleNotes().some((item) => item.id === hashedId)) {
      activeFilter = 'all';
      filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === 'all')));
      const allBtn = filterBtns.find((b) => b.dataset.filter === 'all');
      if (allBtn) syncPillGlider(filtersEl, allBtn);
      activeNoteId = hashedId;
      renderNotesCatalog(false);
    } else if (hashedId !== activeNoteId) {
      selectNoteById(hashedId, { animate: true, updateHash: false });
    }
    if (notesSection) notesSection.scrollIntoView({ behavior: isMotionBlocked() ? 'auto' : 'smooth' });
  });

  /* 4. Chapter 3: Curated Yakisugi Craft Exhibition Switcher (Sylva Field Guide + Painted Product Showcase) */
  const toolsTabsEl = document.getElementById('tools-tabs');
  const toolsGridEl = document.getElementById('tools-grid');
  const craftPlateCodeEl = document.getElementById('craft-plate-code');
  const craftDetailEl = document.getElementById('craft-detail-strip');
  const SPECIMEN_LABELS = ['水波标本', '液态玻璃透镜', '深度重打光', '宣纸水墨', '抖动印版', '3D 器物·消融', '3D 楮皮和纸', '3D 秋英凤蝶'];
  if (toolsTabsEl && toolsGridEl && cfg.tools.groups?.length) {
    let activeGroup = 0;
    let activeItemIdx = 0;
    let craftSeq = 0;

    function syncCraftDetail() {
      const group = cfg.tools.groups[activeGroup];
      const item = group?.items?.[activeItemIdx] || group?.items?.[0];
      if (!item) return;
      if (craftPlateCodeEl) {
        craftPlateCodeEl.textContent = group.plate || `PLATE III · ${group.category}`;
      }
      toolsGridEl.querySelectorAll('.craft-plate-row').forEach((li, idx) => {
        li.classList.toggle('is-selected', idx === activeItemIdx);
        const btn = li.querySelector('.craft-row-btn');
        if (btn) btn.setAttribute('aria-pressed', String(idx === activeItemIdx));
      });
      if (craftDetailEl) {
        const modeIdx = Number.isInteger(item.specimen) ? item.specimen : 0;
        const modeName = SPECIMEN_LABELS[modeIdx] || '造物实验室';
        craftDetailEl.innerHTML = `
          <div class="craft-detail-meta">
            <span class="meta-mono">${escapeHTML(item.code || `FIG. 0${activeItemIdx + 1}`)} · ${escapeHTML(item.material || group.category)}</span>
            <span class="craft-detail-cadence">${escapeHTML(item.cadence || '')}</span>
          </div>
          <button type="button" class="craft-mirror-btn" data-specimen-mode="${modeIdx}">
            映照左侧「${escapeHTML(modeName)}」 ↗
          </button>
        `;
      }
    }

    function paintCraftPlate(animate) {
      const group = cfg.tools.groups[activeGroup];
      if (!group) return;
      activeItemIdx = Math.min(activeItemIdx, Math.max(0, group.items.length - 1));
      const cls = animate && !isMotionBlocked() ? 'anim-enter' : '';
      toolsGridEl.innerHTML = group.items
        .map(
          (item, idx) => `
            <li class="craft-plate-row flashlight-card ${idx === activeItemIdx ? 'is-selected' : ''} ${cls}" style="--enter-delay:${idx * 65}ms">
              <span class="lamp" aria-hidden="true"></span>
              <button type="button" class="craft-row-btn" data-item-idx="${idx}" aria-pressed="${idx === activeItemIdx}">
                <span class="craft-num">${escapeHTML(item.code || `0${idx + 1}`)}</span>
                <span class="craft-row-body">
                  <strong>${escapeHTML(item.name)}</strong>
                  <span class="craft-role">${escapeHTML(item.role)}</span>
                </span>
              </button>
              <button type="button" class="craft-obj-thumb" aria-label="放大查看${escapeHTML(item.name)}三维模型" aria-haspopup="dialog" disabled>
                <canvas class="craft-obj-canvas" style="--figure-x:${idx * 50}%;--figure-y:${activeGroup * 50}%" width="192" height="192" data-craft-code="${escapeHTML(item.code || `0${idx + 1}`)}"></canvas>
              </button>
            </li>
          `
        )
        .join('');
      syncCraftDetail();
      if (window.GardenFlashlight) window.GardenFlashlight.refresh();
      if (window.GardenCraftObjects) window.GardenCraftObjects.refresh();
    }

    toolsGridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.craft-row-btn');
      if (!btn) return;
      const idx = Number(btn.dataset.itemIdx);
      if (Number.isNaN(idx)) return;
      activeItemIdx = idx;
      syncCraftDetail();
      if (!isMotionBlocked() && window.GardenPhotoRipplesPulse) {
        window.GardenPhotoRipplesPulse(0.42 + idx * 0.08, 0.48 + (idx % 2) * 0.1);
      }
    });

    craftDetailEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-specimen-mode]');
      if (!btn) return;
      const modeIdx = Number(btn.dataset.specimenMode);
      const labBtns = document.querySelectorAll('#lab-modes button');
      if (labBtns[modeIdx]) {
        labBtns[modeIdx].click();
        if (window.innerWidth <= 860) {
          document.getElementById('specimen-stage')?.scrollIntoView({ behavior: isMotionBlocked() ? 'auto' : 'smooth', block: 'nearest' });
        }
      }
    });

    function switchCraftGroup(nextIdx, opts) {
      const instant = !!(opts && opts.instant);
      if (nextIdx === activeGroup && !instant) return;
      activeGroup = nextIdx;
      activeItemIdx = 0;
      const btns = [...toolsTabsEl.querySelectorAll('[data-craft-idx]')];
      btns.forEach((b) => {
        b.setAttribute('aria-selected', String(Number(b.dataset.craftIdx) === activeGroup));
      });
      syncUnderlineGlider(toolsTabsEl, btns[activeGroup]);

      // Send a gentle synchronized optical ripple through the left WebGL2 specimen
      if (!isMotionBlocked() && window.GardenPhotoRipplesPulse) {
        const origins = [
          [0.44, 0.52],
          [0.54, 0.44],
          [0.50, 0.62],
        ];
        const pt = origins[activeGroup % origins.length];
        window.GardenPhotoRipplesPulse(pt[0], pt[1]);
      }

      if (instant || isMotionBlocked()) {
        ++craftSeq;
        toolsGridEl.classList.remove('is-exiting');
        paintCraftPlate(false);
        return;
      }

      const token = ++craftSeq;
      toolsGridEl.classList.add('is-exiting');
      setTimeout(() => {
        if (token !== craftSeq) return;
        toolsGridEl.classList.remove('is-exiting');
        paintCraftPlate(true);
      }, 125);
    }

    window.GardenSelectCraftGroup = (idx, opts) => {
      switchCraftGroup(idx, opts);
      return toolsGridEl.children;
    };

    toolsTabsEl.innerHTML = cfg.tools.groups
      .map(
        (group, idx) => `
          <button
            type="button"
            class="craft-tab-btn"
            role="tab"
            aria-selected="${String(idx === 0)}"
            data-craft-idx="${idx}"
          >${escapeHTML(group.category)}</button>
        `
      )
      .join('');

    const craftBtns = [...toolsTabsEl.querySelectorAll('[data-craft-idx]')];
    craftBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchCraftGroup(Number(btn.dataset.craftIdx) || 0));
    });

    paintCraftPlate(false);
    requestAnimationFrame(() => syncUnderlineGlider(toolsTabsEl, craftBtns[0]));
    window.addEventListener('resize', () => syncUnderlineGlider(toolsTabsEl, craftBtns[activeGroup]));
  }

  /* 5. Chapter 5: Hairline Social Ledger & Credits */
  const socialGrid = document.getElementById('social-grid');
  if (socialGrid && cfg.connect.links) {
    socialGrid.innerHTML = cfg.connect.links
      .map((link) => {
        const isExternal = /^https?:\/\//.test(link.href);
        return `
          <li>
            <a
              class="social-link-row"
              href="${escapeHTML(link.href)}"
              ${isExternal ? 'target="_blank" rel="noopener noreferrer"' : ''}
            >
              <strong>${escapeHTML(link.label)} ↗</strong>
              <span>${escapeHTML(link.handle)}</span>
            </a>
          </li>
        `;
      })
      .join('');
  }

  /* 6. Copy Email Action */
  const copyBtn = document.getElementById('copy-email-btn');
  const copyFeedback = document.getElementById('copy-feedback');
  if (copyBtn && cfg.meta.email) {
    let feedbackTimer = 0;
    copyBtn.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(cfg.meta.email);
        } else {
          const temp = document.createElement('textarea');
          temp.value = cfg.meta.email;
          temp.style.position = 'fixed';
          temp.style.opacity = '0';
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          temp.remove();
        }
        if (copyFeedback) {
          copyFeedback.textContent = `已复制邮箱地址：${cfg.meta.email}`;
          window.GardenAudio?.play('ripple', { step: 4 });
          clearTimeout(feedbackTimer);
          feedbackTimer = setTimeout(() => {
            copyFeedback.textContent = '';
          }, 2800);
        }
      } catch {
        if (copyFeedback) copyFeedback.textContent = `请手动复制：${cfg.meta.email}`;
      }
    });
  }

  /* 7. WCAG 2.2.2 Motion Pause / Play Control + Opt-in Audio Control */
  const audioToggle = document.getElementById('audio-toggle');
  if (audioToggle && window.GardenAudio) {
    window.GardenAudio.bindButton(audioToggle);
  }

  const rainToggle = document.getElementById('rain-toggle');
  let rainLoading = null;
  async function toggleKyotoRain() {
    if (!window.GardenKyotoRain) {
      if (!rainLoading) {
        rainLoading = window.GardenLoadScript('./scripts/kyoto-rain.js').catch(() => {
          rainLoading = null;
        });
      }
      await rainLoading;
      if (rainToggle && window.GardenKyotoRain) {
        window.GardenKyotoRain.bindButton(rainToggle);
      }
    }
    return window.GardenKyotoRain?.toggle?.();
  }
  window.GardenToggleRain = toggleKyotoRain;
  if (rainToggle) {
    if (window.GardenKyotoRain) {
      window.GardenKyotoRain.bindButton(rainToggle);
    } else {
      rainToggle.title = '开启京都夜雨氛围（雨丝与玻璃水珠）';
      const firstRainClick = () => {
        rainToggle.removeEventListener('click', firstRainClick);
        toggleKyotoRain();
      };
      rainToggle.addEventListener('click', firstRainClick);
    }
  }

  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle && window.GardenTheme) {
    window.GardenTheme.bindButton(themeToggle, {
      gardenLabel: '赛',
      cyberLabel: '境',
      gardenTitle: '切换至新京都赛博朋克主题',
      cyberTitle: '切回东方静谧花园主题',
    });
    window.GardenTheme.onChange(() => {
      if (!isGardenDormant()) requestAnimationFrame(() => scheduleDockNav(true));
    });
  }

  let savedGardenScrollY = 0;
  function suspendGardenShell() {
    savedGardenScrollY = window.scrollY || 0;
    if (dockNavRaf) {
      cancelAnimationFrame(dockNavRaf);
      dockNavRaf = 0;
    }
    document.querySelectorAll('#garden-shell dialog[open], dialog.craft-view[open]').forEach((dlg) => {
      try { dlg.close(); } catch {}
    });
    if (window.GardenParticlesControl) window.GardenParticlesControl.stop();
    if (window.GardenFallingLeavesSync) window.GardenFallingLeavesSync();
    if (window.GardenInkCursorSync) window.GardenInkCursorSync();
    if (window.GardenKyotoRain) window.GardenKyotoRain.setActive(false);
    if (window.GardenWaxSealSync) window.GardenWaxSealSync();
    if (window.GardenLab3DSync) window.GardenLab3DSync();
    if (window.GardenLabOpticalSync) window.GardenLabOpticalSync();
    if (window.GardenBook3DSync) window.GardenBook3DSync();
    if (window.GardenLiquidGlass) window.GardenLiquidGlass.onMotionChange();
    if (window.GardenPaintInkSync) window.GardenPaintInkSync();
    if (window.GardenPhotoRipplesSync) window.GardenPhotoRipplesSync();
    if (window.GardenTopographySync) window.GardenTopographySync();
    if (window.GardenScrollSync) window.GardenScrollSync();
    if (window.GardenFlashlight) window.GardenFlashlight.clear();
    try { window.dispatchEvent(new CustomEvent('garden:shellchange', { detail: { dormant: true } })); } catch {}
  }

  function resumeGardenShell() {
    const blocked = isMotionBlocked();
    if (window.GardenParticlesControl && !blocked) window.GardenParticlesControl.start();
    if (window.GardenFallingLeavesSync) window.GardenFallingLeavesSync();
    if (window.GardenInkCursorSync) window.GardenInkCursorSync();
    if (window.GardenWaxSealSync) window.GardenWaxSealSync();
    if (window.GardenLab3DSync) window.GardenLab3DSync();
    if (window.GardenLabOpticalSync) window.GardenLabOpticalSync();
    if (window.GardenBook3DSync) window.GardenBook3DSync();
    if (window.GardenLiquidGlass) window.GardenLiquidGlass.onMotionChange();
    if (window.GardenPaintInkSync) window.GardenPaintInkSync();
    if (window.GardenPhotoRipplesSync) window.GardenPhotoRipplesSync();
    if (window.GardenTopographySync) window.GardenTopographySync();
    if (window.GardenScrollSync) window.GardenScrollSync();
    if (window.GardenKyotoRain) window.GardenKyotoRain.sync();
    if (savedGardenScrollY > 0) {
      window.scrollTo({ top: savedGardenScrollY, behavior: 'instant' });
    }
    requestAnimationFrame(() => scheduleDockNav(true));
    try { window.dispatchEvent(new CustomEvent('garden:shellchange', { detail: { dormant: false } })); } catch {}
  }
  window.GardenShellLifecycle = { suspend: suspendGardenShell, resume: resumeGardenShell };

  const motionToggle = document.getElementById('motion-toggle');
  if (motionToggle) {
    let userPaused = false;
    motionToggle.addEventListener('click', () => {
      // Removing the two sticky tracks must not move the reader to another chapter.
      const anchor = [...document.querySelectorAll('.chapter')].find(section => {
        const box = section.getBoundingClientRect();
        return box.top <= innerHeight * .45 && box.bottom > innerHeight * .45;
      });
      const before = anchor?.getBoundingClientRect().top;
      userPaused = !userPaused;
      document.documentElement.classList.toggle('motion-paused', userPaused);
      if (anchor) {
        const delta = anchor.getBoundingClientRect().top - before;
        if (delta) window.scrollBy({top:delta, behavior:'instant'});
      }
      const label = userPaused ? '动' : '静';
      const strong = motionToggle.querySelector('strong');
      if (strong) {
        strong.textContent = label;
        strong.setAttribute('data-ink', label);
      }
      motionToggle.setAttribute('aria-label', userPaused ? '恢复背景与交互动效' : '暂停背景与交互动效');

      if (window.GardenParticlesControl) {
        if (userPaused) window.GardenParticlesControl.stop();
        else window.GardenParticlesControl.start();
      }
      if (window.GardenFallingLeavesSync) window.GardenFallingLeavesSync();
      if (window.GardenInkCursorSync) window.GardenInkCursorSync();
      if (window.GardenWaxSealSync) window.GardenWaxSealSync();
      if (window.GardenLab3DSync) window.GardenLab3DSync();
      if (window.GardenLabOpticalSync) window.GardenLabOpticalSync();
      if (window.GardenBook3DSync) window.GardenBook3DSync();
      if (inkDrawingEl && userPaused) {
        inkDrawingEl.style.setProperty('--ink-shift-x', '0px');
      }
      if (window.GardenLiquidGlass) window.GardenLiquidGlass.onMotionChange();
      if (window.GardenPaintInkSync) window.GardenPaintInkSync();
      if (window.GardenPhotoRipplesSync) window.GardenPhotoRipplesSync();
      if (window.GardenTopographySync) window.GardenTopographySync();
      if (window.GardenScrollSync) window.GardenScrollSync();
      if (window.GardenKyotoRain) window.GardenKyotoRain.sync();
      if (window.GardenFlashlight && userPaused) window.GardenFlashlight.clear();
    });
  }

  /* 8. Smart Implicit Navigation + Stable Reading-Line Segmented Field Menu */
  const dockBar = document.querySelector('.floating-dock-bar');
  const chapterPill = document.getElementById('chapter-pill');
  const chapterPillNum = document.getElementById('chapter-pill-num');
  const chapterPillName = document.getElementById('chapter-pill-name');
  const fieldDockEl = document.querySelector('.field-dock');
  const dockLinks = [...document.querySelectorAll('.field-dock a[href^="#"]')];
  const destinations = [...new Set(dockLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean))];
  const chapterMeta = new Map(
    dockLinks.map((a, idx) => [
      a.getAttribute('href').slice(1),
      { num: `0${idx} / 0${Math.max(1, dockLinks.length - 1)}`, name: a.textContent.trim() },
    ])
  );

  let lastNavY = window.scrollY;
  let scrollAccum = 0;
  let navHidden = false;
  let navFocused = false;
  let navHoldUntil = 0;

  function setNavHidden(hide) {
    const blockedByState =
      navFocused ||
      window.scrollY <= 48 ||
      !!document.querySelector('dialog[open]') ||
      performance.now() < navHoldUntil;
    const next = hide && !blockedByState;
    if (next === navHidden) return;
    navHidden = next;
    if (dockBar) dockBar.classList.toggle('is-hidden', navHidden);
    if (chapterPill) {
      chapterPill.classList.toggle('is-visible', navHidden);
      chapterPill.setAttribute('aria-expanded', String(!navHidden));
    }
  }

  function updateNavVisibility() {
    const y = window.scrollY;
    const dy = y - lastNavY;
    lastNavY = y;

    if (y <= 48) {
      scrollAccum = 0;
      setNavHidden(false);
      return;
    }

    // Ignore micro scroll jitter (< 3px)
    if (Math.abs(dy) < 3) return;
    if ((dy > 0 && scrollAccum < 0) || (dy < 0 && scrollAccum > 0)) {
      scrollAccum = 0;
    }
    scrollAccum += dy;

    if (scrollAccum >= 28 && y > 96) {
      setNavHidden(true);
      scrollAccum = 0;
    } else if (scrollAccum <= -12) {
      setNavHidden(false);
      scrollAccum = 0;
    }
  }

  if (dockBar) {
    dockBar.addEventListener('focusin', () => {
      navFocused = true;
      setNavHidden(false);
    });
    dockBar.addEventListener('focusout', () => {
      requestAnimationFrame(() => {
        navFocused = dockBar.contains(document.activeElement);
      });
    });
  }

  if (chapterPill) {
    chapterPill.addEventListener('click', () => {
      navHoldUntil = performance.now() + 900;
      setNavHidden(false);
      const current = fieldDockEl?.querySelector('a[aria-current="location"]') || dockLinks[0];
      current?.focus({ preventScroll: true });
    });
  }

  dockLinks.forEach((a) => {
    a.addEventListener('click', () => {
      navHoldUntil = performance.now() + 650;
      if (a.getAttribute('href') === '#about' && window.GardenPaintInkTrigger) {
        window.GardenPaintInkTrigger();
      }
    });
  });

  let lastActiveDockId = '';
  let dockNavRaf = 0;
  let dockGliderDirty = true;

  function syncDockNav(forceGlider = false) {
    dockNavRaf = 0;
    if (!destinations.length) return;
    const vh = window.innerHeight || 900;
    let active = destinations[0];
    for (const sec of destinations) {
      if (sec.getBoundingClientRect().top <= vh * 0.45) {
        active = sec;
      }
    }
    if (window.scrollY + vh >= document.documentElement.scrollHeight - 4) {
      active = destinations[destinations.length - 1];
    }
    const changed = active.id !== lastActiveDockId;
    if (changed || forceGlider || dockGliderDirty) {
      lastActiveDockId = active.id;
      dockGliderDirty = false;
      let activeLink = dockLinks[0];
      for (const a of dockLinks) {
        if (a.getAttribute('href') === '#' + active.id) {
          a.setAttribute('aria-current', 'location');
          activeLink = a;
        } else {
          a.removeAttribute('aria-current');
        }
      }
      const meta = chapterMeta.get(active.id);
      if (meta) {
        if (chapterPillNum) chapterPillNum.textContent = meta.num;
        if (chapterPillName) chapterPillName.textContent = meta.name;
        if (chapterPill) chapterPill.setAttribute('aria-label', `展开顶部导航 · 当前章节 ${meta.num} ${meta.name}`);
      }
      syncDockGlider(fieldDockEl, activeLink);
    }
    updateNavVisibility();
  }
  function scheduleDockNav(forceGlider = false) {
    if (isGardenDormant()) return;
    if (forceGlider) dockGliderDirty = true;
    if (!dockNavRaf) {
      dockNavRaf = requestAnimationFrame(() => syncDockNav(false));
    }
  }
  window.addEventListener('scroll', () => scheduleDockNav(false), { passive: true });
  window.addEventListener('scrollend', () => scheduleDockNav(false), { passive: true });
  window.addEventListener('hashchange', () => {
    navHoldUntil = performance.now() + 650;
    setNavHidden(false);
    scheduleDockNav(true);
  });
  window.addEventListener('resize', () => scheduleDockNav(true));
  window.GardenRevealNav = () => {
    navHoldUntil = performance.now() + 800;
    setNavHidden(false);
  };
  scheduleDockNav(true);

  /* 9. Boot All MengTo/Skills Visual & Physics Modules */
  if (window.GardenFlashlight) window.GardenFlashlight.refresh();
  if (window.GardenLiquidGlass) window.GardenLiquidGlass.init();
  if (window.GardenParticles) window.GardenParticles.init();
  if (window.GardenFallingLeaves) window.GardenFallingLeaves.init();
  // On-demand script & Three.js lazy loader (classic <script> works in both http:// and file://)
  const assetVersion = (document.querySelector('meta[name="asset-version"]')?.getAttribute('content') || '').trim();
  const scriptCache = new Map();
  window.GardenLoadScript = (src) => {
    const versioned =
      assetVersion &&
      location.protocol !== 'file:' &&
      !src.includes('?') &&
      !src.includes('/vendor/')
        ? `${src}?v=${encodeURIComponent(assetVersion)}`
        : src;
    if (scriptCache.has(versioned)) return scriptCache.get(versioned);
    const p = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = versioned;
      s.async = true;
      s.onload = () => resolve(true);
      s.onerror = () => {
        scriptCache.delete(versioned);
        reject(new Error('Failed to load ' + versioned));
      };
      document.head.append(s);
    });
    scriptCache.set(versioned, p);
    return p;
  };
  window.GardenLoadThree = async () => {
    if (window.THREE) return window.THREE;
    await window.GardenLoadScript('./scripts/vendor/three.min.js');
    return window.THREE;
  };

  // file: images can be displayed but Chrome disallows reading their pixels.
  // Only local previews need the embedded equivalents. HTTP uses the original URLs.
  let localImages;
  window.GardenCanvasSource = async (src) => {
    if (location.protocol !== 'file:') return src;
    if (!localImages) {
      localImages = new Promise(resolve => {
        const script = document.createElement('script');
        script.onload = script.onerror = () => resolve(window.GardenLocalImages || {});
        script.src = './data/local-images.js';
        document.head.append(script);
      });
    }
    return (await localImages)[src.split('/').pop()] || src;
  };
  if (window.GardenPaintInk) window.GardenPaintInk.init();
  function nearScene(id, init, rootMargin = '420px 0px') {
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      init();
    }, { rootMargin });
    observer.observe(el);
  }
  nearScene('about', () => {
    window.GardenLoadScript('./scripts/wax-seal-3d.js')
      .then(() => window.GardenWaxSeal3D?.init())
      .catch(() => {});
  }, '0px 0px -10% 0px');
  nearScene('notes', () => {
    window.GardenLoadScript('./scripts/paper-cinder.js').catch(() => {});
  }, '480px 0px');
  nearScene('tools', () => {
    window.GardenLoadScript('./scripts/photo-ripples.js')
      .then(() => window.GardenPhotoRipples?.init(cfg.hero.specimen))
      .catch(() => {});
    Promise.all([
      window.GardenLoadScript('./scripts/craft-models.js'),
      window.GardenLoadScript('./scripts/craft-objects-3d.js'),
    ])
      .then(() => window.GardenCraftObjects?.init())
      .catch(() => {});
  }, '480px 0px');
  let topoInitPromise = null;
  window.GardenEnsureTopography = () => {
    if (window.GardenTopographyState) return Promise.resolve();
    if (!topoInitPromise) {
      topoInitPromise = window.GardenLoadScript('./scripts/topography.js')
        .then(() => { window.GardenTopography?.init(cfg.atlas); })
        .catch(() => { topoInitPromise = null; });
    }
    return topoInitPromise;
  };
  nearScene('atlas', () => {
    window.GardenEnsureTopography();
  }, '480px 0px');
  if (window.GardenScrollStory) {
    window.GardenScrollStory.initMaskedReveals();
    window.GardenScrollStory.initOffscreenObserver();
    window.GardenScrollStory.initWordScrubReveals();
    window.GardenScrollStory.initScrollAtmosphere();
  }
  if (initialHashNoteId && notesSection) {
    requestAnimationFrame(() => {
      notesSection.scrollIntoView({ behavior: 'instant' });
      scheduleDockNav(true);
    });
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      window.dispatchEvent(new Event('resize'));
      scheduleDockNav(true);
    });
  }
})();
