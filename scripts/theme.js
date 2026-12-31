/**
 * Quiet Garden & Kyoto Pavilion — Unified Theme Controller
 * Modes: 'garden' (default Oriental Quiet Garden) | 'cyberpunk' (Neo-Kyoto Dither Laser)
 * Zero-build classic IIFE (100% file:// compatible), FOUC-free, cross-tab synced,
 * progressive View Transitions radial reveal with reduced-motion & .motion-paused fallback.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'qg-theme';
  const VALID = { garden: true, cyberpunk: true };
  const listeners = new Set();
  const boundButtons = [];
  const reducedMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  function readStored() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return VALID[v] ? v : null;
    } catch {
      return null;
    }
  }

  function writeStored(name) {
    try {
      if (name === 'garden') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, name);
    } catch {
      /* Ignore storage quota or private/file:// restrictions */
    }
  }

  let current =
    document.documentElement.dataset.theme === 'cyberpunk'
      ? 'cyberpunk'
      : (readStored() || 'garden');

  function syncMetaAndDom(name) {
    const isCyber = name === 'cyberpunk';
    if (isCyber) document.documentElement.dataset.theme = 'cyberpunk';
    else delete document.documentElement.dataset.theme;

    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', isCyber ? 'dark' : 'light dark');

    for (let i = 0; i < boundButtons.length; i++) {
      syncButton(boundButtons[i], isCyber);
    }
  }

  function syncButton(entry, isCyber) {
    const { el, gardenLabel, cyberLabel, gardenTitle, cyberTitle } = entry;
    if (!el) return;
    const text = isCyber ? cyberLabel : gardenLabel;
    const strong = el.querySelector('strong');
    if (strong) {
      strong.textContent = text;
      strong.setAttribute('data-ink', text);
    } else {
      el.textContent = text;
    }
    el.setAttribute('aria-pressed', String(isCyber));
    el.classList.toggle('is-theme-cyber', isCyber);
    const title = isCyber ? cyberTitle : gardenTitle;
    if (title) {
      el.title = title;
      el.setAttribute('aria-label', title);
    }
  }

  function emitChange(prev) {
    const detail = { theme: current, prev, isCyber: current === 'cyberpunk' };
    listeners.forEach((fn) => {
      try { fn(detail); } catch {}
    });
    try {
      window.dispatchEvent(new CustomEvent('garden:theme', { detail }));
    } catch {}
  }

  function shouldAnimateTransition() {
    if (typeof document.startViewTransition !== 'function') return false;
    if (reducedMotion.matches) return false;
    if (document.documentElement.classList.contains('motion-paused')) return false;
    return true;
  }

  function computeOrigin(evt) {
    let x = window.innerWidth - 48;
    let y = 32;
    if (evt && typeof evt.clientX === 'number' && typeof evt.clientY === 'number' && (evt.clientX || evt.clientY)) {
      x = evt.clientX;
      y = evt.clientY;
    } else if (evt && evt.currentTarget && typeof evt.currentTarget.getBoundingClientRect === 'function') {
      const r = evt.currentTarget.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        x = r.left + r.width * 0.5;
        y = r.top + r.height * 0.5;
      }
    }
    const maxX = Math.max(x, window.innerWidth - x);
    const maxY = Math.max(y, window.innerHeight - y);
    const radius = Math.hypot(maxX, maxY);
    return { x, y, radius };
  }

  function set(nextTheme, opts) {
    const target = nextTheme === 'cyberpunk' ? 'cyberpunk' : 'garden';
    const o = opts || {};
    const prev = current;
    if (target === prev && !o.force) return current;

    const commit = () => {
      current = target;
      if (!o.skipStorage) writeStored(target);
      syncMetaAndDom(target);
      emitChange(prev);
    };

    if (!o.instant && shouldAnimateTransition()) {
      const { x, y, radius } = computeOrigin(o.event);
      const root = document.documentElement;
      root.style.setProperty('--vt-x', `${Math.round(x)}px`);
      root.style.setProperty('--vt-y', `${Math.round(y)}px`);
      root.style.setProperty('--vt-r', `${Math.ceil(radius)}px`);
      root.setAttribute('data-theme-vt', '1');
      try {
        const vt = document.startViewTransition(() => {
          commit();
        });
        vt.finished.finally(() => {
          root.removeAttribute('data-theme-vt');
        });
      } catch {
        root.removeAttribute('data-theme-vt');
        commit();
      }
    } else {
      commit();
    }
    return current;
  }

  function toggle(evt) {
    const next = current === 'cyberpunk' ? 'garden' : 'cyberpunk';
    set(next, { event: evt });
    window.GardenAudio?.play?.('ripple', { step: next === 'cyberpunk' ? 4 : 1 });
    return current;
  }

  function bindButton(el, opts) {
    if (!el || el.dataset.themeBound === '1') return;
    el.dataset.themeBound = '1';
    const o = opts || {};
    const entry = {
      el,
      gardenLabel: o.gardenLabel || '赛',
      cyberLabel: o.cyberLabel || '境',
      gardenTitle: o.gardenTitle || '切换至新京都赛博朋克主题',
      cyberTitle: o.cyberTitle || '切回东方静谧花园主题',
    };
    boundButtons.push(entry);
    syncButton(entry, current === 'cyberpunk');
    el.addEventListener('click', (e) => toggle(e));
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // Keep DOM/meta synchronized on script boot
  syncMetaAndDom(current);

  // Live cross-tab sync between index.html <-> pavilion.html
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY && e.key !== null) return;
    const synced = e.newValue === 'cyberpunk' ? 'cyberpunk' : 'garden';
    if (synced !== current) {
      set(synced, { instant: true, skipStorage: true });
    }
  });

  window.GardenTheme = {
    get: () => current,
    isCyber: () => current === 'cyberpunk',
    set,
    toggle,
    bindButton,
    onChange,
  };
})();
