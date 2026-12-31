/**
 * Season Split · 光影分界 (<motion-season-split>)
 * Standalone native Web Component with open Shadow DOM, zero build dependencies,
 * and full file:// offline compatibility.
 *
 * Features:
 *   - Named slots ("left" / "right") for live dual-world content (Topography <-> Starry Sky),
 *     plus built-in offline procedural fallback (or optional `src` image) when used standalone.
 *   - Single mathematical curve drives BOTH the crisp white SVG divider stroke AND the left
 *     pane's clip-path polygon (0px mismatch + accurate curved pointer pass-through).
 *   - 30px pure-white circular handle morphs into a fluid teardrop on press, smoothly shifts
 *     Green (#5bea97) -> Yellow (#f2c94c) -> Red (#f05a5a) by drag speed, returns to pure white
 *     when still and floats upward to reveal live percentage.
 *   - Local velocity-coupled boundary bend rebounds via damped spring physics on release.
 *   - Double-click centers to 50%, full keyboard slider accessibility, edge-aware label hiding,
 *     prefers-reduced-motion & .motion-paused compliance, offscreen pause, clean unmount.
 */
(function () {
  'use strict';

  const TAG = 'motion-season-split';
  if (typeof customElements === 'undefined' || customElements.get(TAG)) return;

  const SAMPLES = 24;
  const DEFAULT_SPLIT = 46;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function isCyber() {
    return !!(window.GardenTheme && window.GardenTheme.isCyber());
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mixRgb(c1, c2, t) {
    const k = clamp(t, 0, 1);
    const r = Math.round(lerp(c1[0], c2[0], k));
    const g = Math.round(lerp(c1[1], c2[1], k));
    const b = Math.round(lerp(c1[2], c2[2], k));
    return `rgb(${r}, ${g}, ${b})`;
  }

  function mixRgba(c1, c2, t, a) {
    const k = clamp(t, 0, 1);
    const r = Math.round(lerp(c1[0], c2[0], k));
    const g = Math.round(lerp(c1[1], c2[1], k));
    const b = Math.round(lerp(c1[2], c2[2], k));
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
  }

  const COL_WHITE = [255, 255, 255];
  const COL_GREEN = [91, 234, 151];   // #5bea97 (--tone-7)
  const COL_YELLOW = [242, 201, 76];  // #f2c94c
  const COL_RED = [240, 90, 90];      // #f05a5a
  const COL_CYBER_CYAN = [60, 242, 230];     // #3cf2e6
  const COL_CYBER_AMBER = [255, 170, 44];    // #ffaa2c
  const COL_CYBER_VERMILION = [255, 59, 107]; // #ff3b6b

  function speedToColor(vNorm) {
    if (isCyber()) {
      const v = clamp(vNorm, 0, 1);
      if (v <= 0.04) return { bg: '#3cf2e6', glow: 'rgba(60, 242, 230, 0.42)', ink: '#07090d' };
      if (v < 0.50) {
        const t = (v - 0.04) / 0.46;
        const bg = mixRgb(COL_CYBER_CYAN, COL_CYBER_AMBER, t);
        return { bg, glow: mixRgba(COL_CYBER_CYAN, COL_CYBER_AMBER, t, 0.30 + 0.26 * t), ink: t > 0.72 ? '#1a1002' : '#07090d' };
      }
      const t = clamp((v - 0.50) / 0.50, 0, 1);
      const bg = mixRgb(COL_CYBER_AMBER, COL_CYBER_VERMILION, t);
      return { bg, glow: mixRgba(COL_CYBER_AMBER, COL_CYBER_VERMILION, t, 0.36 + 0.34 * t), ink: t > 0.55 ? '#ffffff' : '#140d02' };
    }
    if (vNorm <= 0.04) return { bg: '#ffffff', glow: 'rgba(255, 255, 255, 0.34)', ink: '#17181a' };
    if (vNorm < 0.34) {
      const t = (vNorm - 0.04) / 0.30;
      const bg = mixRgb(COL_WHITE, COL_GREEN, t);
      return { bg, glow: `rgba(91, 234, 151, ${(0.28 + 0.36 * t).toFixed(2)})`, ink: '#0d1b14' };
    }
    if (vNorm < 0.70) {
      const t = (vNorm - 0.34) / 0.36;
      const bg = mixRgb(COL_GREEN, COL_YELLOW, t);
      return { bg, glow: `rgba(242, 201, 76, ${(0.34 + 0.30 * t).toFixed(2)})`, ink: '#1e1908' };
    }
    const t = clamp((vNorm - 0.70) / 0.30, 0, 1);
    const bg = mixRgb(COL_YELLOW, COL_RED, t);
    return { bg, glow: `rgba(240, 90, 90, ${(0.38 + 0.34 * t).toFixed(2)})`, ink: '#ffffff' };
  }

  const STYLES = `
    :host {
      --tone-1: #17181a;
      --tone-2: #3869b8;
      --tone-3: #35495b;
      --tone-4: #19222c;
      --tone-5: #353942;
      --tone-6: #14211c;
      --tone-7: #5bea97;
      --speed-mid: #f2c94c;
      --speed-high: #f05a5a;

      display: block;
      position: relative;
      width: 100%;
      min-width: 280px;
      min-height: 360px;
      border-radius: var(--season-split-radius, 18px);
      overflow: hidden;
      background: var(--tone-4);
      color: #f1efe4;
      font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
      user-select: none;
      -webkit-user-select: none;
      touch-action: pan-y;
      box-sizing: border-box;
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    .stage {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: inherit;
      overflow: hidden;
      border-radius: inherit;
      isolation: isolate;
    }

    .pane {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
    }

    .pane-right {
      z-index: 1;
      background: radial-gradient(circle at 68% 36%, rgba(56, 105, 184, 0.24), var(--tone-4) 68%);
    }

    .pane-left {
      z-index: 2;
      background: radial-gradient(circle at 30% 42%, rgba(20, 33, 28, 0.32), var(--tone-6) 72%);
      will-change: clip-path;
    }

    .slot-wrap {
      position: relative;
      width: 100%;
      height: 100%;
    }

    /* Built-in offline fallback scenery when component is mounted standalone without slots */
    .fallback-scene {
      position: absolute;
      inset: 0;
      pointer-events: none;
      display: block;
    }

    :host([data-has-slots="1"]) .fallback-scene {
      display: none;
    }

    .fallback-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: none;
    }

    .fallback-img.is-loaded {
      display: block;
    }

    .fallback-left .fallback-img {
      filter: saturate(0.92) hue-rotate(-14deg) brightness(0.86) contrast(1.06);
    }

    .fallback-right .fallback-img {
      filter: saturate(1.18) sepia(0.26) hue-rotate(8deg) brightness(0.94) contrast(1.04);
    }

    .fallback-art {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }

    /* Crisp white elastic curve SVG synchronized 1:1 with clip-path */
    .divider-svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 6;
      pointer-events: none;
      overflow: visible;
      transition: opacity 260ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .divider-glow {
      fill: none;
      stroke: rgba(255, 255, 255, 0.28);
      stroke-width: 5;
      vector-effect: non-scaling-stroke;
      stroke-linecap: round;
      transition: stroke-width 220ms ease, stroke 220ms ease;
    }

    .divider-line {
      fill: none;
      stroke: rgba(255, 255, 255, 0.94);
      stroke-width: 1.75;
      vector-effect: non-scaling-stroke;
      stroke-linecap: round;
    }

    /* Project-Scan-UI inspired optical seam glow while sweeping between solo modes */
    :host(.is-sweeping) .divider-svg {
      opacity: 1 !important;
    }

    :host(.is-sweeping) .divider-glow {
      stroke: rgba(174, 218, 255, 0.52);
      stroke-width: 11;
    }

    :host(.is-sweeping) .divider-line {
      stroke: rgba(248, 244, 224, 0.98);
      stroke-width: 2.1;
    }

    /* Slim interactive grab rail following split X so users can drag anywhere along the divider */
    .grab-rail {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: 40px;
      margin-left: -20px;
      z-index: 7;
      cursor: ew-resize;
      touch-action: none;
      background: transparent;
      transform: translate3d(var(--split-px, 200px), 0, 0);
      transition: opacity 220ms ease;
    }

    /* Handle anchor positioned on the live curve (splitX + bendOffset, handleY) */
    .handle-anchor {
      position: absolute;
      top: 0;
      left: 0;
      z-index: 9;
      pointer-events: none;
      transform: translate3d(var(--handle-x, 200px), var(--handle-y, 50%), 0);
      will-change: transform, opacity;
      transition: opacity 240ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    /* Solo mode (pure Topography or pure Starfield): completely retract split divider, handle & badges */
    :host([solo]) .divider-svg,
    :host([solo]) .grab-rail,
    :host([solo]) .handle-anchor,
    :host([solo]) .edge-badge,
    :host([solo]) .split-hint {
      opacity: 0;
      pointer-events: none;
    }

    :host([solo]) .handle-btn {
      pointer-events: none;
    }

    .handle-btn {
      position: relative;
      width: 48px;
      height: 48px;
      margin: -24px 0 0 -24px;
      padding: 0;
      border: 0;
      background: transparent;
      display: grid;
      place-items: center;
      cursor: ew-resize;
      pointer-events: auto;
      touch-action: none;
      outline: none;
      -webkit-tap-highlight-color: transparent;
    }

    .handle-btn:focus-visible .knob-shell {
      box-shadow:
        0 0 0 3px var(--tone-1),
        0 0 0 5px var(--tone-7),
        0 10px 26px rgba(0, 0, 0, 0.45);
    }

    /* 30px pure-white circular knob that presses down & morphs into a velocity-colored teardrop */
    .knob-shell {
      position: relative;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: var(--knob-bg, #ffffff);
      color: var(--knob-ink, #17181a);
      box-shadow:
        0 0 0 1px rgba(23, 24, 26, 0.22),
        0 0 18px var(--knob-glow, rgba(255, 255, 255, 0.34)),
        0 8px 22px rgba(0, 0, 0, 0.44);
      display: grid;
      place-items: center;
      transform: translate3d(0, var(--knob-lift, 0px), 0)
        scale(var(--knob-scale, 1))
        rotate(var(--knob-rot, 0deg));
      transition:
        border-radius 240ms cubic-bezier(0.22, 1, 0.36, 1),
        transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
        background-color 140ms linear,
        box-shadow 180ms ease;
      will-change: transform, border-radius;
    }

    .handle-btn:hover .knob-shell {
      --knob-scale: 1.06;
    }

    /* Pressed: tactile sink + fluid teardrop silhouette pointing upward toward the percentage pill */
    :host(.is-pressed) .knob-shell {
      border-radius: 10% 50% 50% 50%;
      --knob-rot: 45deg;
      --knob-scale: 0.94;
      --knob-lift: 2px;
    }

    /* Pressed & settled still: pure white teardrop rises cleanly to present the percentage */
    :host(.is-pressed.is-settled) .knob-shell {
      --knob-scale: 1.02;
      --knob-lift: -5px;
    }

    /* Counter-rotate inner chevron icon so arrows always stay horizontal */
    .knob-glyph {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      transform: rotate(calc(var(--knob-rot, 0deg) * -1));
      transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease;
    }

    .knob-glyph svg {
      width: 15px;
      height: 15px;
      display: block;
    }

    /* Floating percentage readout above handle (400ms smooth fade-and-settle, zero blur jitter on number update) */
    .pct-pill {
      position: absolute;
      left: 0;
      bottom: 30px;
      transform: translate3d(-50%, 6px, 0) scale(0.94);
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(23, 24, 26, 0.88);
      border: 1px solid rgba(255, 255, 255, 0.22);
      color: #f6f3e8;
      font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
      font-size: 12px;
      font-weight: 500;
      letter-spacing: 0.04em;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      pointer-events: none;
      opacity: 0;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.38);
      transition:
        opacity 400ms cubic-bezier(0.16, 1, 0.3, 1),
        transform 400ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    :host(.show-pct) .pct-pill {
      opacity: 1;
      transform: translate3d(-50%, -4px, 0) scale(1);
    }

    /* Corner edge badges (auto-hide smoothly when divider nears either edge) */
    .edge-badge {
      position: absolute;
      top: 16px;
      z-index: 5;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 5px 11px;
      border-radius: 999px;
      font-family: var(--font-mono, ui-monospace, monospace);
      font-size: 11px;
      letter-spacing: 0.08em;
      pointer-events: none;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      transition:
        opacity 400ms cubic-bezier(0.16, 1, 0.3, 1),
        transform 400ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .edge-badge-left {
      left: 16px;
      background: rgba(20, 33, 28, 0.78);
      border: 1px solid rgba(230, 211, 156, 0.26);
      color: #efe9d6;
    }

    .edge-badge-right {
      right: 16px;
      background: rgba(25, 34, 44, 0.80);
      border: 1px solid rgba(143, 196, 224, 0.28);
      color: #e6eff8;
    }

    .edge-badge .dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .edge-badge-left .dot {
      background: #ebd39c;
      box-shadow: 0 0 8px rgba(235, 211, 156, 0.55);
    }

    .edge-badge-right .dot {
      background: #8fc4ff;
      box-shadow: 0 0 8px rgba(143, 196, 255, 0.65);
    }

    .edge-badge.is-hidden {
      opacity: 0;
      transform: translate3d(0, -6px, 0);
    }

    /* Subtle bottom interaction hint (fades out once dragged or near edges) */
    .split-hint {
      position: absolute;
      left: 50%;
      bottom: 14px;
      z-index: 5;
      transform: translate3d(-50%, 0, 0);
      padding: 4px 12px;
      border-radius: 999px;
      background: rgba(23, 24, 26, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: rgba(238, 240, 232, 0.78);
      font-size: 11.5px;
      letter-spacing: 0.03em;
      white-space: nowrap;
      pointer-events: none;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      transition:
        opacity 400ms cubic-bezier(0.16, 1, 0.3, 1),
        transform 400ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    :host(.is-pressed) .split-hint,
    :host([data-hide-hint="1"]) .split-hint {
      opacity: 0;
      transform: translate3d(-50%, 6px, 0);
    }

    /* Neo-Kyoto Dither Laser theme (host attribute penetrates Shadow DOM) */
    :host([theme="cyberpunk"]) {
      --tone-1: #07090d;
      --tone-4: #09101a;
      --tone-6: #060b12;
      --tone-7: #3cf2e6;
      --speed-mid: #ffaa2c;
      --speed-high: #ff3b6b;
      background: #07090d;
      color: #e8ffff;
    }

    :host([theme="cyberpunk"]) .pane-right {
      background: radial-gradient(circle at 68% 36%, rgba(60, 242, 230, 0.14), var(--tone-4) 68%);
    }

    :host([theme="cyberpunk"]) .pane-left {
      background: radial-gradient(circle at 30% 42%, rgba(9, 16, 26, 0.66), var(--tone-6) 72%);
    }

    :host([theme="cyberpunk"]) .divider-svg {
      filter: drop-shadow(0 0 6px rgba(60, 242, 230, 0.45));
    }

    :host([theme="cyberpunk"]) .divider-glow {
      stroke: rgba(60, 242, 230, 0.46);
      stroke-width: 6;
    }

    :host([theme="cyberpunk"]) .divider-line {
      stroke: rgba(232, 255, 255, 0.96);
      stroke-width: 1.85;
    }

    :host([theme="cyberpunk"]).is-sweeping .divider-glow {
      stroke: rgba(60, 242, 230, 0.66);
      stroke-width: 12;
    }

    :host([theme="cyberpunk"]).is-sweeping .divider-line {
      stroke: rgba(232, 255, 255, 1);
      stroke-width: 2.2;
    }

    :host([theme="cyberpunk"]) .edge-badge {
      background: rgba(7, 9, 13, 0.84);
      border: 1px solid rgba(60, 242, 230, 0.34);
      color: #e8ffff;
      box-shadow: 0 0 14px rgba(60, 242, 230, 0.10);
    }

    :host([theme="cyberpunk"]) .edge-badge-left .dot {
      background: #ffaa2c;
      box-shadow: 0 0 8px rgba(255, 170, 44, 0.50);
    }

    :host([theme="cyberpunk"]) .edge-badge-right .dot {
      background: #3cf2e6;
      box-shadow: 0 0 8px rgba(60, 242, 230, 0.55);
    }

    :host([theme="cyberpunk"]) .split-hint {
      background: rgba(7, 9, 13, 0.82);
      border: 1px solid rgba(60, 242, 230, 0.28);
      color: rgba(232, 255, 255, 0.82);
    }

    :host([theme="cyberpunk"]) .pct-pill {
      background: rgba(7, 9, 13, 0.90);
      border: 1px solid rgba(60, 242, 230, 0.36);
      color: #e8ffff;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.48), 0 0 12px rgba(60, 242, 230, 0.16);
    }

    :host([theme="cyberpunk"]) .knob-shell {
      box-shadow:
        0 0 0 1px rgba(60, 242, 230, 0.46),
        0 0 18px var(--knob-glow, rgba(60, 242, 230, 0.42)),
        0 8px 22px rgba(0, 0, 0, 0.50);
    }

    :host([theme="cyberpunk"]) .handle-btn:focus-visible .knob-shell {
      box-shadow:
        0 0 0 3px var(--tone-1),
        0 0 0 5px var(--tone-7),
        0 0 22px rgba(60, 242, 230, 0.35),
        0 10px 26px rgba(0, 0, 0, 0.45);
    }

    @media (max-width: 640px) {
      .edge-badge {
        top: 10px;
        padding: 4px 9px;
        font-size: 10px;
      }
      .edge-badge-left { left: 10px; }
      .edge-badge-right { right: 10px; }
      .split-hint {
        bottom: 10px;
        font-size: 10.5px;
        max-width: calc(100% - 24px);
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    @media (max-width: 380px) {
      .knob-shell {
        width: 28px;
        height: 28px;
      }
      .edge-badge {
        display: none;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .knob-shell,
      .knob-glyph,
      .pct-pill,
      .edge-badge,
      .split-hint {
        transition: none !important;
      }
      :host(.is-pressed) .knob-shell {
        border-radius: 50%;
        --knob-rot: 0deg;
        --knob-lift: 0px;
      }
    }
  `;

  let sharedSheet = null;
  if (typeof CSSStyleSheet !== 'undefined' && 'replaceSync' in CSSStyleSheet.prototype) {
    try {
      sharedSheet = new CSSStyleSheet();
      sharedSheet.replaceSync(STYLES);
    } catch {
      sharedSheet = null;
    }
  }

  const TEMPLATE = document.createElement('template');
  TEMPLATE.innerHTML = `
    <div class="stage" part="stage">
      <div class="pane pane-right" part="right-pane">
        <div class="fallback-scene fallback-right" aria-hidden="true">
          <svg class="fallback-art" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="ss-night-sky" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#141e2e"/>
                <stop offset="55%" stop-color="#223552"/>
                <stop offset="100%" stop-color="#35495b"/>
              </linearGradient>
            </defs>
            <rect width="800" height="500" fill="url(#ss-night-sky)"/>
            <path d="M0 370 L180 230 L340 315 L540 190 L800 345 L800 500 L0 500 Z" fill="#19222c" opacity="0.86"/>
            <path d="M0 430 L260 320 L510 385 L800 280 L800 500 L0 500 Z" fill="#121820"/>
          </svg>
          <img class="fallback-img" alt="" decoding="async" loading="lazy">
        </div>
        <div class="slot-wrap"><slot name="right"></slot></div>
      </div>

      <div class="pane pane-left" part="left-pane">
        <div class="fallback-scene fallback-left" aria-hidden="true">
          <svg class="fallback-art" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="ss-valley-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#192c25"/>
                <stop offset="60%" stop-color="#14211c"/>
                <stop offset="100%" stop-color="#0f1915"/>
              </linearGradient>
            </defs>
            <rect width="800" height="500" fill="url(#ss-valley-sky)"/>
            <path d="M0 370 L180 230 L340 315 L540 190 L800 345 L800 500 L0 500 Z" fill="#21352b" opacity="0.88"/>
            <path d="M0 430 L260 320 L510 385 L800 280 L800 500 L0 500 Z" fill="#14211c"/>
          </svg>
          <img class="fallback-img" alt="" decoding="async" loading="lazy">
        </div>
        <div class="slot-wrap"><slot name="left"></slot></div>
      </div>

      <span class="edge-badge edge-badge-left" part="left-badge">
        <span class="dot" aria-hidden="true"></span>
        <span class="badge-text">等高 · 地形</span>
      </span>
      <span class="edge-badge edge-badge-right" part="right-badge">
        <span class="dot" aria-hidden="true"></span>
        <span class="badge-text">星空 · 星图</span>
      </span>

      <svg class="divider-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="divider-glow" d="M 46 0 L 46 100"/>
        <path class="divider-line" d="M 46 0 L 46 100"/>
      </svg>

      <div class="grab-rail" aria-hidden="true"></div>

      <div class="handle-anchor">
        <div class="pct-pill" role="status" aria-live="off">46%</div>
        <button
          type="button"
          class="handle-btn"
          role="slider"
          aria-label="左右拖动分割等高线与星空，双击回到中间"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow="46"
          aria-valuetext="等高 46%，星空 54%"
        >
          <span class="knob-shell" part="handle">
            <span class="knob-glyph" aria-hidden="true">
              <svg viewBox="0 0 16 16" fill="none">
                <path d="M5.75 4.25 L2.5 8 L5.75 11.75 M10.25 4.25 L13.5 8 L10.25 11.75"
                  stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </span>
          </span>
        </button>
      </div>

      <div class="split-hint" aria-hidden="true">按住查看百分比 · 左右滑动分割 · 双击居中</div>
    </div>
  `;

  class MotionSeasonSplit extends HTMLElement {
    static get observedAttributes() {
      return ['split', 'solo', 'left-label', 'right-label', 'hint', 'src'];
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      if (sharedSheet && 'adoptedStyleSheets' in this.shadowRoot) {
        this.shadowRoot.adoptedStyleSheets = [sharedSheet];
      } else {
        const st = document.createElement('style');
        st.textContent = STYLES;
        this.shadowRoot.appendChild(st);
      }
      this.shadowRoot.appendChild(TEMPLATE.content.cloneNode(true));

      const sr = this.shadowRoot;
      this._stage = sr.querySelector('.stage');
      this._paneLeft = sr.querySelector('.pane-left');
      this._leftSlot = sr.querySelector('slot[name="left"]');
      this._rightSlot = sr.querySelector('slot[name="right"]');
      this._dividerGlow = sr.querySelector('.divider-glow');
      this._dividerLine = sr.querySelector('.divider-line');
      this._grabRail = sr.querySelector('.grab-rail');
      this._handleAnchor = sr.querySelector('.handle-anchor');
      this._handleBtn = sr.querySelector('.handle-btn');
      this._knobShell = sr.querySelector('.knob-shell');
      this._pctPill = sr.querySelector('.pct-pill');
      this._leftBadge = sr.querySelector('.edge-badge-left');
      this._rightBadge = sr.querySelector('.edge-badge-right');
      this._hintEl = sr.querySelector('.split-hint');
      this._fallbackImgs = [...sr.querySelectorAll('.fallback-img')];

      // Core simulation state
      this._split = DEFAULT_SPLIT;
      this._targetSplit = DEFAULT_SPLIT;
      this._springSplitActive = false;
      this._splitVel = 0;

      // Local curve bend damped spring (in CSS pixels)
      this._bendPx = 0;
      this._bendVel = 0;
      this._bendTarget = 0;
      this._bendY = 0.5;
      this._targetBendY = 0.5;

      // Pointer & velocity state
      this._dragging = false;
      this._activePointerId = null;
      this._lastClientX = 0;
      this._lastMoveTs = 0;
      this._speedFiltered = 0; // 0..1 normalized horizontal drag speed
      this._stillTimer = 0;
      this._hidePctTimer = 0;
      this._lastTapTs = 0;
      this._lastEmittedInt = Math.round(DEFAULT_SPLIT);

      // Dimensions & lifecycle flags
      this._width = 800;
      this._height = 500;
      this._visible = true;
      this._rafId = 0;
      this._lastFrameTs = 0;
      this._resizeObserver = null;
      this._intersectionObserver = null;

      // Bound listeners for clean removal in disconnectedCallback
      this._onPointerDown = this._handlePointerDown.bind(this);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerUp = this._handlePointerUp.bind(this);
      this._onDoubleClick = this._handleDoubleClick.bind(this);
      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onSlotChange = this._syncSlotMode.bind(this);
      this._onVisibilityChange = this._handleVisibility.bind(this);
      this._onMotionChange = this._handleMotionChange.bind(this);
      this._onThemeChange = this._handleThemeChange.bind(this);
      this._tick = this._step.bind(this);
    }

    get split() {
      return Number(this._split.toFixed(1));
    }

    set split(val) {
      const n = Number(val);
      if (!Number.isFinite(n)) return;
      const clamped = clamp(n, 0, 100);
      this._split = clamped;
      this._targetSplit = clamped;
      this._springSplitActive = false;
      this._splitVel = 0;
      this._syncAttribute();
      this._applyVisuals(true);
      this._emitSplitChange(false);
    }

    attributeChangedCallback(name, oldVal, newVal) {
      if (oldVal === newVal) return;
      if (name === 'split') {
        const n = Number(newVal);
        if (Number.isFinite(n)) {
          const clamped = clamp(n, 0, 100);
          if (Math.abs(clamped - this._split) > 0.05) {
            this._split = clamped;
            this._targetSplit = clamped;
            this._springSplitActive = false;
            this._applyVisuals(false);
          }
        }
      } else if (name === 'solo') {
        this._syncSoloState();
      } else if (name === 'left-label') {
        const el = this._leftBadge.querySelector('.badge-text');
        if (el && newVal) el.textContent = newVal;
      } else if (name === 'right-label') {
        const el = this._rightBadge.querySelector('.badge-text');
        if (el && newVal) el.textContent = newVal;
      } else if (name === 'hint') {
        if (newVal === 'none') {
          this.setAttribute('data-hide-hint', '1');
        } else if (newVal) {
          this.removeAttribute('data-hide-hint');
          this._hintEl.textContent = newVal;
        }
      } else if (name === 'src') {
        this._loadFallbackSrc(newVal);
      }
    }

    connectedCallback() {
      this.setAttribute('theme', isCyber() ? 'cyberpunk' : 'garden');
      const attrSplit = Number(this.getAttribute('split'));
      if (Number.isFinite(attrSplit)) {
        this._split = clamp(attrSplit, 0, 100);
        this._targetSplit = this._split;
      }
      this._syncLabelsFromAttrs();
      this._syncSlotMode();
      this._syncSoloState();

      this._handleBtn.addEventListener('pointerdown', this._onPointerDown);
      this._grabRail.addEventListener('pointerdown', this._onPointerDown);
      this._handleBtn.addEventListener('dblclick', this._onDoubleClick);
      this._grabRail.addEventListener('dblclick', this._onDoubleClick);
      this._handleBtn.addEventListener('keydown', this._onKeyDown);
      this._leftSlot.addEventListener('slotchange', this._onSlotChange);
      this._rightSlot.addEventListener('slotchange', this._onSlotChange);
      document.addEventListener('visibilitychange', this._onVisibilityChange);
      window.addEventListener('garden:motionchange', this._onMotionChange);
      window.addEventListener('garden:theme', this._onThemeChange);
      reducedMotionQuery.addEventListener('change', this._onMotionChange);

      if (typeof ResizeObserver !== 'undefined') {
        this._resizeObserver = new ResizeObserver(() => {
          this._measure();
          this._applyVisuals(false);
        });
        this._resizeObserver.observe(this._stage);
      }

      if (typeof IntersectionObserver !== 'undefined') {
        this._intersectionObserver = new IntersectionObserver(
          ([entry]) => {
            this._visible = !!entry.isIntersecting;
            if (!this._visible) {
              this._stopRaf();
            } else if (this._needsAnimation()) {
              this._startRaf();
            }
          },
          { threshold: 0.02 }
        );
        this._intersectionObserver.observe(this);
      }

      this._measure();
      this._applyVisuals(true);
    }

    disconnectedCallback() {
      this._stopRaf();
      clearTimeout(this._stillTimer);
      clearTimeout(this._hidePctTimer);
      this._stillTimer = 0;
      this._hidePctTimer = 0;

      this._handleBtn.removeEventListener('pointerdown', this._onPointerDown);
      this._grabRail.removeEventListener('pointerdown', this._onPointerDown);
      this._handleBtn.removeEventListener('dblclick', this._onDoubleClick);
      this._grabRail.removeEventListener('dblclick', this._onDoubleClick);
      this._handleBtn.removeEventListener('keydown', this._onKeyDown);
      this._leftSlot.removeEventListener('slotchange', this._onSlotChange);
      this._rightSlot.removeEventListener('slotchange', this._onSlotChange);
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      window.removeEventListener('pointercancel', this._onPointerUp);
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
      window.removeEventListener('garden:motionchange', this._onMotionChange);
      window.removeEventListener('garden:theme', this._onThemeChange);
      reducedMotionQuery.removeEventListener('change', this._onMotionChange);

      if (this._resizeObserver) {
        this._resizeObserver.disconnect();
        this._resizeObserver = null;
      }
      if (this._intersectionObserver) {
        this._intersectionObserver.disconnect();
        this._intersectionObserver = null;
      }

      this._dragging = false;
      this._activePointerId = null;
      this.classList.remove('is-pressed', 'is-settled', 'show-pct', 'is-sweeping');
    }

    /* Public API: smooth damped-spring glide to a target split percentage (e.g., 0% / 50% / 100%) */
    springTo(targetPct, opts) {
      const clamped = clamp(Number(targetPct), 0, 100);
      if (!Number.isFinite(clamped)) return;
      const instant = !!(opts && opts.instant) || this._isMotionReduced();
      this._targetSplit = clamped;
      if (instant) {
        this._split = clamped;
        this._springSplitActive = false;
        this._splitVel = 0;
        this._bendPx = 0;
        this._bendVel = 0;
        this._bendTarget = 0;
        this.classList.remove('is-sweeping');
        this._syncAttribute();
        this._applyVisuals(true);
        this._emitSplitChange(true);
        return;
      }
      // Gentle impulse kick on the curve proportional to jump direction (design-motion-for-shot-transitions)
      const delta = clamped - this._split;
      this._bendVel += clamp(-delta * 6.5, -240, 240);
      this._targetBendY = 0.5;
      this._springSplitActive = true;
      if (Math.abs(delta) > 4) this.classList.add('is-sweeping');
      this._startRaf();
    }

    _syncSoloState() {
      const isSolo = this.hasAttribute('solo') && this.getAttribute('solo') !== '';
      if (this._handleBtn) {
        this._handleBtn.tabIndex = isSolo ? -1 : 0;
        this._handleBtn.setAttribute('aria-hidden', String(isSolo));
      }
      if (this._grabRail) {
        this._grabRail.style.pointerEvents = isSolo ? 'none' : 'auto';
      }
    }

    _isMotionReduced() {
      return reducedMotionQuery.matches || document.documentElement.classList.contains('motion-paused');
    }

    _syncLabelsFromAttrs() {
      const ll = this.getAttribute('left-label');
      const rl = this.getAttribute('right-label');
      const hint = this.getAttribute('hint');
      const src = this.getAttribute('src');
      if (ll) this._leftBadge.querySelector('.badge-text').textContent = ll;
      if (rl) this._rightBadge.querySelector('.badge-text').textContent = rl;
      if (hint === 'none') this.setAttribute('data-hide-hint', '1');
      else if (hint) this._hintEl.textContent = hint;
      if (src) this._loadFallbackSrc(src);
    }

    _loadFallbackSrc(url) {
      if (!url) return;
      for (const img of this._fallbackImgs) {
        img.onload = () => img.classList.add('is-loaded');
        img.onerror = () => img.classList.remove('is-loaded');
        img.src = url;
      }
    }

    _syncSlotMode() {
      const hasLeft = this._leftSlot.assignedElements().length > 0;
      const hasRight = this._rightSlot.assignedElements().length > 0;
      if (hasLeft || hasRight) this.setAttribute('data-has-slots', '1');
      else this.removeAttribute('data-has-slots');
    }

    _measure() {
      const rect = this._stage.getBoundingClientRect();
      this._width = Math.max(240, rect.width || this.clientWidth || 800);
      this._height = Math.max(200, rect.height || this.clientHeight || 500);
    }

    _syncAttribute() {
      const rounded = String(Math.round(this._split));
      if (this.getAttribute('split') !== rounded) {
        this.setAttribute('split', rounded);
      }
    }

    _emitSplitChange(force) {
      const rounded = Math.round(this._split);
      if (!force && rounded === this._lastEmittedInt) return;
      this._lastEmittedInt = rounded;
      this.dispatchEvent(
        new CustomEvent('split-change', {
          detail: { split: rounded },
          bubbles: true,
          composed: true,
        })
      );
    }

    _handlePointerDown(e) {
      if (this.hasAttribute('solo') && this.getAttribute('solo') !== '') return;
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      this._measure();

      // Double-tap support for touchscreens
      const now = performance.now();
      if (e.pointerType !== 'mouse' && now - this._lastTapTs < 310) {
        this._lastTapTs = 0;
        this._handleDoubleClick();
        return;
      }
      this._lastTapTs = now;

      this._dragging = true;
      this._activePointerId = e.pointerId;
      this._springSplitActive = false;
      this._splitVel = 0;
      this._lastClientX = e.clientX;
      this._lastMoveTs = now;
      this._speedFiltered = 0;

      const rect = this._stage.getBoundingClientRect();
      this._targetBendY = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0.14, 0.86);
      if (this._isMotionReduced()) this._bendY = this._targetBendY;

      clearTimeout(this._hidePctTimer);
      clearTimeout(this._stillTimer);

      this.classList.add('is-pressed', 'is-settled', 'show-pct');
      this.setAttribute('data-hide-hint', '1');
      this._handleBtn.focus({ preventScroll: true });

      window.addEventListener('pointermove', this._onPointerMove, { passive: false });
      window.addEventListener('pointerup', this._onPointerUp);
      window.addEventListener('pointercancel', this._onPointerUp);

      // Update immediately if user clicked on the rail away from current split
      const nextPct = clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100);
      this._split = nextPct;
      this._targetSplit = nextPct;
      this._applyVisuals(true);
      this._emitSplitChange(false);
      this._startRaf();
    }

    _handlePointerMove(e) {
      if (!this._dragging || e.pointerId !== this._activePointerId) return;
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      const dtMs = Math.max(6, now - this._lastMoveTs);
      const dx = e.clientX - this._lastClientX;
      this._lastClientX = e.clientX;
      this._lastMoveTs = now;

      const rect = this._stage.getBoundingClientRect();
      const nextPct = clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100);
      this._split = nextPct;
      this._targetSplit = nextPct;
      this._targetBendY = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0.14, 0.86);

      if (!this._isMotionReduced()) {
        // Horizontal drag speed in px/s -> normalized 0..1 (green -> yellow -> red)
        const pxPerSec = Math.abs(dx) / (dtMs / 1000);
        const rawNorm = clamp(pxPerSec / 1350, 0, 1);
        this._speedFiltered = Math.max(rawNorm, this._speedFiltered * 0.74);

        // Local curve bends opposite drag direction (elastic lag behind finger)
        const maxBend = Math.min(72, this._width * 0.11);
        const signedSpeed = clamp(-dx / (dtMs / 16.67), -38, 38);
        this._bendTarget = clamp(signedSpeed * 2.4, -maxBend, maxBend);
        // Immediate elastic coupling so even rapid swipes visibly bow on the current frame
        this._bendPx = lerp(this._bendPx, this._bendTarget, 0.34);

        if (rawNorm > 0.06) {
          this.classList.remove('is-settled');
        }

        clearTimeout(this._stillTimer);
        this._stillTimer = setTimeout(() => {
          if (!this._dragging) return;
          this._bendTarget = 0;
          this._speedFiltered = 0;
          this.classList.add('is-settled', 'show-pct');
          this._startRaf();
        }, 125);
      } else {
        this._bendPx = 0;
        this._bendTarget = 0;
        this._speedFiltered = 0;
      }

      this._applyVisuals(true);
      this._emitSplitChange(false);
      this._startRaf();
    }

    _handlePointerUp(e) {
      if (!this._dragging || e.pointerId !== this._activePointerId) return;
      this._dragging = false;
      this._activePointerId = null;
      clearTimeout(this._stillTimer);

      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      window.removeEventListener('pointercancel', this._onPointerUp);

      this._bendTarget = 0;
      this._targetBendY = 0.5;
      this._speedFiltered = 0;
      this.classList.remove('is-pressed', 'is-settled');
      this._syncAttribute();
      this._emitSplitChange(true);

      // Keep percentage readable briefly before fading gently away
      clearTimeout(this._hidePctTimer);
      this._hidePctTimer = setTimeout(() => {
        if (!this._dragging) this.classList.remove('show-pct');
      }, 620);

      if (this._isMotionReduced()) {
        this._bendPx = 0;
        this._bendVel = 0;
        this._bendY = 0.5;
        this._applyVisuals(true);
      } else {
        this._startRaf();
      }
    }

    _handleDoubleClick() {
      this.setAttribute('data-hide-hint', '1');
      this.classList.add('show-pct');
      clearTimeout(this._hidePctTimer);
      this._hidePctTimer = setTimeout(() => {
        if (!this._dragging) this.classList.remove('show-pct');
      }, 950);
      this.springTo(50);
    }

    _handleKeyDown(e) {
      const step = e.shiftKey ? 10 : 2;
      let next = null;
      if (e.key === 'ArrowLeft') next = this._split - step;
      else if (e.key === 'ArrowRight') next = this._split + step;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = 100;
      else if (e.key === 'Enter' || e.key === ' ') next = 50;
      else return;

      e.preventDefault();
      this.setAttribute('data-hide-hint', '1');
      this.classList.add('show-pct');
      clearTimeout(this._hidePctTimer);
      this._hidePctTimer = setTimeout(() => {
        if (!this._dragging) this.classList.remove('show-pct');
      }, 950);

      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Home' || e.key === 'End') {
        this.springTo(next);
      } else {
        this._split = clamp(next, 0, 100);
        this._targetSplit = this._split;
        this._springSplitActive = false;
        this._syncAttribute();
        this._applyVisuals(true);
        this._emitSplitChange(true);
      }
    }

    _handleVisibility() {
      if (document.hidden) {
        this._stopRaf();
      } else if (this._visible && this._needsAnimation()) {
        this._startRaf();
      }
    }

    _handleThemeChange(e) {
      const detailTheme = e && e.detail && e.detail.theme;
      const next = detailTheme
        ? (detailTheme === 'cyberpunk' ? 'cyberpunk' : 'garden')
        : (isCyber() ? 'cyberpunk' : 'garden');
      if (this.getAttribute('theme') !== next) this.setAttribute('theme', next);
      this._applyVisuals(false);
    }

    _handleMotionChange() {
      if (this._isMotionReduced()) {
        this._stopRaf();
        this._split = this._targetSplit;
        this._springSplitActive = false;
        this._splitVel = 0;
        this._bendPx = 0;
        this._bendVel = 0;
        this._bendTarget = 0;
        this._speedFiltered = 0;
        this.classList.remove('is-sweeping');
        this._applyVisuals(true);
      }
    }

    _needsAnimation() {
      if (this._isMotionReduced()) return false;
      return (
        this._dragging ||
        this._springSplitActive ||
        Math.abs(this._bendPx - this._bendTarget) > 0.08 ||
        Math.abs(this._bendVel) > 0.15 ||
        Math.abs(this._bendY - this._targetBendY) > 0.002 ||
        this._speedFiltered > 0.01
      );
    }

    _startRaf() {
      if (!this._rafId && this._visible && !document.hidden) {
        this._lastFrameTs = 0;
        this._rafId = requestAnimationFrame(this._tick);
      }
    }

    _stopRaf() {
      if (this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = 0;
      }
      this._lastFrameTs = 0;
    }

    _step(now) {
      this._rafId = 0;
      if (!this._visible || document.hidden) {
        this._lastFrameTs = 0;
        return;
      }

      const dt = this._lastFrameTs ? Math.min(0.05, Math.max(0.001, (now - this._lastFrameTs) / 1000)) : 0.016;
      this._lastFrameTs = now;

      // 1. Optional damped-spring glide for split position (double-click / springTo)
      if (this._springSplitActive) {
        const kSplit = 180;
        const dSplit = 22;
        const f = (this._targetSplit - this._split) * kSplit - this._splitVel * dSplit;
        this._splitVel += f * dt;
        this._split = clamp(this._split + this._splitVel * dt, 0, 100);
        this._emitSplitChange(false);
        if (Math.abs(this._targetSplit - this._split) < 0.06 && Math.abs(this._splitVel) < 0.15) {
          this._split = this._targetSplit;
          this._splitVel = 0;
          this._springSplitActive = false;
          this.classList.remove('is-sweeping');
          this._syncAttribute();
          this._emitSplitChange(true);
        }
      }

      // 2. Second-order damped spring for the elastic boundary curve (rebounds smoothly on release)
      const stiffness = this._dragging ? 210 : 270;
      const damping = this._dragging ? 20 : 16.5;
      const accel = (this._bendTarget - this._bendPx) * stiffness - this._bendVel * damping;
      this._bendVel += accel * dt;
      this._bendPx += this._bendVel * dt;

      // Smooth vertical anchor tracking
      const yK = 1 - Math.exp(-14 * dt);
      this._bendY += (this._targetBendY - this._bendY) * yK;

      // Gentle decay of speed color & bend target when pointer pauses
      if (this._dragging) {
        const idleMs = now - this._lastMoveTs;
        if (idleMs > 70) {
          this._speedFiltered *= Math.exp(-10 * dt);
          this._bendTarget *= Math.exp(-8 * dt);
          if (this._speedFiltered < 0.03) {
            this._speedFiltered = 0;
            this.classList.add('is-settled');
          }
        }
      } else {
        this._speedFiltered *= Math.exp(-14 * dt);
        if (this._speedFiltered < 0.005) this._speedFiltered = 0;
      }

      this._applyVisuals(false);

      if (this._needsAnimation()) {
        this._rafId = requestAnimationFrame(this._tick);
      } else {
        // Snap cleanly to zero-bend straight line at rest
        this._bendPx = 0;
        this._bendVel = 0;
        this._speedFiltered = 0;
        this._applyVisuals(false);
        this._lastFrameTs = 0;
      }
    }

    /* Single source of truth: exact same curve coordinates for SVG path AND clip-path polygon */
    _applyVisuals(updateText) {
      const w = Math.max(1, this._width);
      const h = Math.max(1, this._height);
      const bendPct = (this._bendPx / w) * 100;
      const focusU = this._bendY;

      let svgPath = '';
      const polyPts = ['0% 0%'];

      for (let i = 0; i <= SAMPLES; i++) {
        const u = i / SAMPLES;
        const yPct = u * 100;
        const env = Math.exp(-Math.pow((u - focusU) / 0.27, 2)) * Math.sin(Math.PI * u);
        const xPct = clamp(this._split + bendPct * env, 0, 100);
        const xf = xPct.toFixed(3);
        const yf = yPct.toFixed(3);
        svgPath += i === 0 ? `M ${xf} ${yf}` : ` L ${xf} ${yf}`;
        polyPts.push(`${xf}% ${yf}%`);
      }
      polyPts.push('0% 100%');

      this._paneLeft.style.clipPath = `polygon(${polyPts.join(', ')})`;
      this._dividerLine.setAttribute('d', svgPath);
      this._dividerGlow.setAttribute('d', svgPath);

      // Position grab rail & curved handle exactly on the curve at focusU
      const splitPx = (this._split / 100) * w;
      const peakEnv = Math.sin(Math.PI * focusU);
      const handleX = clamp(splitPx + this._bendPx * peakEnv, 15, w - 15);
      const handleY = clamp(focusU * h, 44, h - 44);

      this._grabRail.style.setProperty('--split-px', `${splitPx.toFixed(1)}px`);
      this._handleAnchor.style.setProperty('--handle-x', `${handleX.toFixed(1)}px`);
      this._handleAnchor.style.setProperty('--handle-y', `${handleY.toFixed(1)}px`);

      // Velocity-driven handle color (White -> Green -> Yellow -> Red)
      const tone = speedToColor(this._dragging ? this._speedFiltered : 0);
      this._knobShell.style.setProperty('--knob-bg', tone.bg);
      this._knobShell.style.setProperty('--knob-glow', tone.glow);
      this._knobShell.style.setProperty('--knob-ink', tone.ink);

      // Edge badge auto-hiding near boundaries
      this._leftBadge.classList.toggle('is-hidden', this._split < 16);
      this._rightBadge.classList.toggle('is-hidden', this._split > 84);

      // Update numeric text & ARIA without retriggering blur transitions
      const rounded = Math.round(this._split);
      if (updateText || this._pctPill.textContent !== `${rounded}%`) {
        this._pctPill.textContent = `${rounded}%`;
        this._handleBtn.setAttribute('aria-valuenow', String(rounded));
        this._handleBtn.setAttribute('aria-valuetext', `等高 ${rounded}%，星空 ${100 - rounded}%`);
      }
    }
  }

  customElements.define(TAG, MotionSeasonSplit);
})();
