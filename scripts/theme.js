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

  let cyberLoadPromise = null;
  const loadedAssets = new Set();

  function getAssetVersion() {
    return (document.querySelector('meta[name="asset-version"]')?.getAttribute('content') || '').trim();
  }

  function withVersion(url, skipVersion) {
    if (skipVersion) return url;
    const v = getAssetVersion();
    return v ? `${url}?v=${encodeURIComponent(v)}` : url;
  }

  function loadStyleOnce(href) {
    if (loadedAssets.has(href)) return Promise.resolve();
    const existing = document.querySelector(`link[rel="stylesheet"][href^="${href}"]`);
    if (existing) {
      loadedAssets.add(href);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = withVersion(href, false);
      const done = () => { loadedAssets.add(href); resolve(); };
      link.onload = done;
      link.onerror = done;
      document.head.appendChild(link);
    });
  }

  function loadScriptOnce(src, skipVersion) {
    if (loadedAssets.has(src)) return Promise.resolve();
    const existing = document.querySelector(`script[src^="${src}"]`);
    if (existing) {
      loadedAssets.add(src);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = withVersion(src, skipVersion);
      s.async = false;
      const done = () => { loadedAssets.add(src); resolve(); };
      s.onload = done;
      s.onerror = done;
      document.head.appendChild(s);
    });
  }

  function hasDualShell() {
    return !!document.getElementById('cyber-shell');
  }

  function ensureCyberShellLoaded() {
    const host = document.getElementById('cyber-shell');
    if (!host) return Promise.resolve(false);
    if (cyberLoadPromise) return cyberLoadPromise;

    if (!host.childElementCount) {
      host.innerHTML = '<div class="cyber-boot-splash" style="min-height:100vh;display:grid;place-items:center;background:#06080d;color:#3cf2e6;font:500 12px/1.6 \'JetBrains Mono\',monospace;letter-spacing:0.16em;">NEO-KYOTO.OS // MOUNTING INTERFACE...</div>';
    }

    cyberLoadPromise = (async () => {
      await loadStyleOnce('./styles/cyber-shell.css');
      if (!window.THREE) {
        await loadScriptOnce('./scripts/vendor/three.min.js', true);
      }
      await Promise.all([
        loadScriptOnce('./scripts/cyber-bg-webgl.js', false),
        loadScriptOnce('./scripts/cyber-globe.js', false),
        loadScriptOnce('./scripts/cyber-cartridges.js', false),
        loadScriptOnce('./scripts/cyber-terminal.js', false),
        loadScriptOnce('./scripts/cyber-cursor-fx.js', false),
        loadScriptOnce('./scripts/cyber-widgets.js', false),
      ]);
      await loadScriptOnce('./scripts/cyber-shell.js', false);
      return true;
    })();
    return cyberLoadPromise;
  }

  function syncDualShell(isCyber) {
    const cyberHost = document.getElementById('cyber-shell');
    if (!cyberHost) return;
    const gardenHost = document.getElementById('garden-shell');
    const root = document.documentElement;
    root.dataset.shell = isCyber ? 'cyber' : 'garden';
    root.classList.toggle('garden-dormant', isCyber);
    if (gardenHost) gardenHost.inert = isCyber;

    if (isCyber) {
      window.GardenShellLifecycle?.suspend?.();
      cyberHost.hidden = false;
      cyberHost.inert = false;
      ensureCyberShellLoaded().then(() => {
        if (current !== 'cyberpunk') {
          window.CyberShell?.hibernate?.();
          return;
        }
        window.CyberShell?.activate?.();
      });
    } else {
      window.CyberShell?.hibernate?.();
      cyberHost.hidden = true;
      cyberHost.inert = true;
      window.GardenShellLifecycle?.resume?.();
    }
  }

  function syncMetaAndDom(name) {
    const isCyber = name === 'cyberpunk';
    if (isCyber) document.documentElement.dataset.theme = 'cyberpunk';
    else delete document.documentElement.dataset.theme;

    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', isCyber ? 'dark' : 'light dark');

    for (let i = 0; i < boundButtons.length; i++) {
      syncButton(boundButtons[i], isCyber);
    }
    syncDualShell(isCyber);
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
  if (document.readyState === 'loading' && current === 'cyberpunk') {
    document.addEventListener('DOMContentLoaded', () => {
      if (current === 'cyberpunk') syncDualShell(true);
    }, { once: true });
  }

  // Live cross-tab sync between index.html <-> pavilion.html <-> cyber-room.html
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
    isDualShell: hasDualShell,
    ensureCyberReady: () => ensureCyberShellLoaded().then(() => {
      if (current === 'cyberpunk') window.CyberShell?.activate?.();
      return !!window.CyberShell;
    }),
    set,
    toggle,
    bindButton,
    onChange,
  };
})();
