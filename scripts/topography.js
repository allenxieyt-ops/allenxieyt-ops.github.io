/**
 * Interactive Topography (Plan View Atlas + Raised Relief + Seismic Wave)
 * Adapted from MengTo/Skills: agent-skills/3d/interactive-topography/demo/index.html
 */
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused') || document.documentElement.classList.contains('garden-dormant');
  }

  function init(atlasConfig) {
    const canvas = document.getElementById('topography-canvas');
    const yearsWrap = document.getElementById('topo-years');
    const pulseBtn = document.getElementById('topo-pulse-btn');
    const hintEl = document.getElementById('topo-hint');
    const readoutEl = document.getElementById('topo-readout');
    const modeTabs = [...document.querySelectorAll('[data-topo-mode]')];
    if (!canvas || !atlasConfig?.stations?.length) return;

    const ctx = canvas.getContext('2d');
    const stations = atlasConfig.stations;
    const cols = 96;
    const rows = 58;

    // Deterministic topographic height field
    function height(x, y) {
      const ridge = (cx, cy, sx, sy, amp) =>
        amp * Math.exp(-(((x - cx) ** 2) / sx + ((y - cy) ** 2) / sy));
      const u = x + 0.045 * Math.sin(8 * y + 2 * x);
      const v = y + 0.035 * Math.sin(10 * x - 3 * y);
      return (
        ridge(0.61, 0.38, 0.055, 0.064, 0.95) +
        ridge(0.31, 0.66, 0.064, 0.044, 0.7) -
        ridge(0.45, 0.31, 0.025, 0.035, 0.36) +
        0.12 * Math.sin(10 * u + 4 * v) +
        0.06 * Math.cos(16 * v - 4 * u) +
        0.038 * Math.sin(26 * u + 11 * v)
      );
    }

    const vertices = Array.from({ length: (cols + 1) * (rows + 1) }, (_, i) => {
      const x = (i % (cols + 1)) / cols;
      const y = Math.floor(i / (cols + 1)) / rows;
      return [x, y, height(x, y)];
    });

    const levels = new Map();
    function slice(a, b, c) {
      const tri = [a, b, c];
      const step = 0.045;
      const low = Math.ceil(Math.min(a[2], b[2], c[2]) / step);
      const high = Math.floor(Math.max(a[2], b[2], c[2]) / step);
      for (let k = low; k <= high; k++) {
        const h = k * step;
        const pts = [];
        for (let i = 0; i < 3; i++) {
          const v = tri[i];
          const wv = tri[(i + 1) % 3];
          if ((v[2] < h) === (wv[2] < h)) continue;
          const t = (h - v[2]) / (wv[2] - v[2]);
          pts.push([v[0] + t * (wv[0] - v[0]), v[1] + t * (wv[1] - v[1]), h]);
        }
        if (pts.length === 2) {
          if (!levels.has(k)) levels.set(k, []);
          levels.get(k).push(pts);
        }
      }
    }

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * (cols + 1) + x;
        const a = vertices[i];
        const b = vertices[i + 1];
        const c = vertices[i + cols + 1];
        const d = vertices[i + cols + 2];
        slice(a, b, d);
        slice(a, d, c);
      }
    }

    let seed = 8703;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const dust = Array.from({ length: 1650 }, () => [random(), random(), random()]);

    let mode = 0;
    let selected = 0;
    let w = 1, h = 1;
    let aim = null;
    let wave = null;
    let frame = 0;
    let visible = true;
    const alreadyStarView = document.getElementById('atlas')?.classList.contains('star-view');
    let ascent = alreadyStarView ? 1 : 0;
    let ascentTarget = ascent;
    let ascentStart = 0;
    let ascentFrom = ascent;
    let ascentOnProgress = null;
    let ascentOnDone = null;
    const ASCENT_DURATION = 960;

    function clamp01(v) {
      return v < 0 ? 0 : v > 1 ? 1 : v;
    }
    function easeAscent(t) {
      return t * t * (3 - 2 * t);
    }

    const base = document.createElement('canvas');

    // Render keyboard-accessible year buttons
    yearsWrap.innerHTML = '';
    const yearButtons = stations.map((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-toggle topo-year-btn glass-press';
      btn.setAttribute('aria-pressed', String(idx === 0));
      btn.innerHTML = `<span class="btn-wave-layer" aria-hidden="true"></span><strong data-ink="${st.year}">${st.year}</strong>`;
      btn.addEventListener('click', () => select(idx, true));
      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'touch' && selected !== idx) select(idx, true);
      });
      yearsWrap.appendChild(btn);
      if (window.GardenLiquidGlass) window.GardenLiquidGlass.bindGlassPress(btn);
      return btn;
    });

    const modeWrap = document.querySelector('.topo-mode-tabs');
    let lastSelected = 0;
    let readoutSeq = 0;
    let surveyFront = 0.5;
    let surveyEnergy = 0;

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
      if (!bw || !bh) {
        glider.style.opacity = '0';
        return;
      }
      glider.style.opacity = '1';
      glider.style.width = bw + 'px';
      glider.style.height = bh + 'px';
      glider.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }

    function updateReadout(animate) {
      const st = stations[selected];
      if (!readoutEl || !st) return;

      const fill = document.getElementById('year-progress-fill');
      if (fill) {
        fill.style.transform = `scaleX(${((selected + 1) / stations.length).toFixed(3)})`;
      }
      const tag = document.getElementById('atlas-coord-tag');
      if (tag) {
        if (typeof window.GardenAtlasSyncTag === 'function') {
          window.GardenAtlasSyncTag();
        } else {
          const splitEl = document.getElementById('atlas-split');
          const splitPct = splitEl ? Math.round(Number(splitEl.split ?? splitEl.getAttribute('split') ?? 100)) : 100;
          tag.textContent = splitPct >= 98 ? `等高 · 100% · ${st.year}` : `等高 ${splitPct}% · 星空 ${100 - splitPct}% · ${st.year}`;
        }
      }

      const paintContent = () => {
        readoutEl.innerHTML = `<strong>${st.year} · ${st.title}</strong><span>${st.summary}</span>`;
      };

      if (!animate || isMotionBlocked()) {
        readoutEl.classList.remove('is-exiting', 'is-entering');
        paintContent();
        return;
      }

      const token = ++readoutSeq;
      readoutEl.style.setProperty('--shift-dir', selected >= lastSelected ? '-8px' : '8px');
      readoutEl.classList.remove('is-entering');
      readoutEl.classList.add('is-exiting');
      setTimeout(() => {
        if (token !== readoutSeq) return;
        paintContent();
        readoutEl.classList.remove('is-exiting');
        void readoutEl.offsetWidth;
        readoutEl.classList.add('is-entering');
      }, 115);
    }

    function schedule() {
      if (!frame && !document.hidden && (visible || ascent !== ascentTarget)) {
        frame = requestAnimationFrame(draw);
      }
    }

    function project(p, raised) {
      if (!raised) return [p[0] * w, p[1] * h];
      const portrait = w < 720;
      const offsetX = w >= 900 ? 0.25 : portrait ? 0.06 : 0.10;
      const spanX = w >= 900 ? 0.60 : portrait ? 0.78 : 0.72;
      const baseY = portrait ? 0.30 : 0.47;
      const spanY = portrait ? 0.34 : 0.43;
      const ampZ = portrait ? 0.23 : 0.30;
      return [
        (offsetX + spanX * p[0] + 0.13 * p[1]) * w,
        (baseY - 0.14 * p[0] + spanY * p[1] - ampZ * p[2]) * h,
      ];
    }

    // 3D ascending perspective projection using the existing heightfield (x, y, z).
    // Near foreground ridges (larger y) accelerate downward and exit first;
    // distant valleys (smaller y) recede into mountain mist.
    function projectAscent(pt, p) {
      const rest = project(pt, mode === 1);
      if (p <= 0.0005) return [rest[0], rest[1], 1];

      const wx = (pt[0] - 0.5) * (w >= 900 ? 2.25 : 1.75);
      const wy = (pt[1] - 0.52) * 2.05;
      const wz = pt[2] * 0.62;

      const camY = 1.72 - p * 0.18;
      const camZ = 0.68 + p * 3.25;
      const pitch = 0.36 + p * 0.68;
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      const dy = camY - wy;
      const dz = wz - camZ;
      const forward = dy * cosP - dz * sinP;
      const up = dy * sinP + dz * cosP;
      const safeF = Math.max(0.18, forward);
      const focal = Math.min(w, h) * (0.94 + p * 0.16);

      const sx = w * 0.5 + (wx / safeF) * focal;
      const sy = h * (0.48 + p * 0.42) - (up / safeF) * focal + Math.max(0, 0.26 - forward) * h * 1.4;

      const blend = Math.min(1, p * 2.15);
      const k = blend * blend * (3 - 2 * blend);
      const x = rest[0] + (sx - rest[0]) * k;
      const y = rest[1] + (sy - rest[1]) * k;
      // Distant valleys fade gently into mist earlier; near ridges stay crisp until exiting bottom.
      const depthFade = clamp01(1 - Math.max(0, 0.62 - pt[1]) * p * 1.15);
      return [x, y, depthFade];
    }

    function isCyber() {
      return !!(window.GardenTheme && window.GardenTheme.isCyber());
    }

    function drawAscendingFrame(p) {
      const cyber = isCyber();
      // Shift sky tint subtly from deep valley toward starry night
      const r0 = cyber ? Math.round(6 + p * 2) : Math.round(15 - p * 5);
      const g0 = cyber ? Math.round(9 + p * 4) : Math.round(27 - p * 3);
      const b0 = cyber ? Math.round(15 + p * 12) : Math.round(21 + p * 9);
      ctx.fillStyle = `rgb(${r0}, ${g0}, ${b0})`;
      ctx.fillRect(0, 0, w, h);

      const terrainVis = clamp01(1 - Math.pow(p, 1.35) * 1.06);
      if (terrainVis > 0.01) {
        if (mode === 1 && p < 0.78) {
          const polyAlpha = clamp01((0.78 - p) / 0.78) * 0.85;
          ctx.save();
          ctx.globalAlpha = polyAlpha;
          for (let y = 0; y < rows; y += 2) {
            for (let x = cols - 2; x >= 0; x -= 2) {
              const i = y * (cols + 1) + x;
              const a = vertices[i];
              const b = vertices[i + 2] || vertices[i + 1];
              const c = vertices[Math.min(vertices.length - 1, i + (cols + 1) * 2)];
              const d = vertices[Math.min(vertices.length - 1, i + (cols + 1) * 2 + 2)];
              const pa = projectAscent(a, p);
              const pb = projectAscent(b, p);
              const pd = projectAscent(d, p);
              const pc = projectAscent(c, p);
              if (pa[1] > h + 80 && pb[1] > h + 80 && pc[1] > h + 80 && pd[1] > h + 80) continue;
              const shade = Math.round(
                22 + 24 * a[2] + Math.max(-12, Math.min(18, 175 * (b[2] - a[2]) - 125 * (c[2] - a[2])))
              );
              ctx.fillStyle = cyber
                ? `rgb(${Math.max(8, shade - 10)}, ${shade + 2}, ${shade + 16})`
                : `rgb(${shade}, ${shade + 16}, ${shade + 10})`;
              ctx.beginPath();
              ctx.moveTo(pa[0], pa[1]);
              ctx.lineTo(pb[0], pb[1]);
              ctx.lineTo(pd[0], pd[1]);
              ctx.lineTo(pc[0], pc[1]);
              ctx.closePath();
              ctx.fill();
            }
          }
          ctx.restore();
        }

        ctx.lineJoin = 'round';
        for (const [k, segments] of levels) {
          const isIndex = k % 5 === 0;
          const baseAlpha = (mode === 1 ? (isIndex ? 0.86 : 0.54) : isIndex ? 0.7 : 0.46) * terrainVis;
          if (baseAlpha < 0.015) continue;
          ctx.strokeStyle = cyber
            ? (isIndex
              ? `rgba(255, 170, 44, ${baseAlpha.toFixed(3)})`
              : `rgba(60, 242, 230, ${baseAlpha.toFixed(3)})`)
            : (isIndex
              ? `rgba(232, 214, 160, ${baseAlpha.toFixed(3)})`
              : `rgba(138, 178, 156, ${baseAlpha.toFixed(3)})`);
          ctx.lineWidth = isIndex ? 1.0 : 0.58;
          ctx.beginPath();
          for (const [a, b] of segments) {
            const pa = projectAscent(a, p);
            const pb = projectAscent(b, p);
            if ((pa[1] > h + 60 && pb[1] > h + 60) || (pa[1] < -60 && pb[1] < -60)) continue;
            ctx.moveTo(pa[0], pa[1]);
            ctx.lineTo(pb[0], pb[1]);
          }
          ctx.stroke();
        }

        // Valley station markers descending cleanly with the terrain in plan mode
        if (mode === 0 && p < 0.65) {
          const stAlpha = clamp01(1 - p / 0.62);
          stations.forEach((st, i) => {
            const [cx, cy] = stationCoord(st);
            const sp = projectAscent([cx, cy, height(cx, cy)], p);
            if (sp[1] > h + 40) return;
            const active = i === selected;
            ctx.fillStyle = cyber
              ? (active
                ? `rgba(255, 59, 107, ${stAlpha.toFixed(3)})`
                : `rgba(60, 242, 230, ${(stAlpha * 0.8).toFixed(3)})`)
              : (active
                ? `rgba(235, 214, 156, ${stAlpha.toFixed(3)})`
                : `rgba(167, 190, 174, ${(stAlpha * 0.8).toFixed(3)})`);
            ctx.beginPath();
            ctx.arc(sp[0], sp[1], active ? 4.8 : 3.1, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }

      // Layered highland mist passing the camera as we ascend through the cloud ceiling
      const mistWave = Math.sin(clamp01((p - 0.06) / 0.82) * Math.PI);
      if (mistWave > 0.01) {
        const bandY = h * (0.28 + p * 0.58);
        const mistGrad = ctx.createLinearGradient(0, bandY - h * 0.45, 0, bandY + h * 0.45);
        if (cyber) {
          mistGrad.addColorStop(0, 'rgba(60, 242, 230, 0)');
          mistGrad.addColorStop(0.45, `rgba(60, 242, 230, ${(mistWave * 0.16).toFixed(3)})`);
          mistGrad.addColorStop(0.62, `rgba(130, 214, 248, ${(mistWave * 0.12).toFixed(3)})`);
          mistGrad.addColorStop(1, 'rgba(6, 9, 15, 0)');
        } else {
          mistGrad.addColorStop(0, 'rgba(182, 206, 198, 0)');
          mistGrad.addColorStop(0.45, `rgba(174, 202, 194, ${(mistWave * 0.22).toFixed(3)})`);
          mistGrad.addColorStop(0.62, `rgba(218, 224, 208, ${(mistWave * 0.16).toFixed(3)})`);
          mistGrad.addColorStop(1, 'rgba(12, 24, 26, 0)');
        }
        ctx.fillStyle = mistGrad;
        ctx.fillRect(0, 0, w, h);

        // Soft drifting cloud veil flecks passing downward
        ctx.fillStyle = cyber
          ? `rgba(160, 244, 248, ${(mistWave * 0.24).toFixed(3)})`
          : `rgba(226, 234, 220, ${(mistWave * 0.26).toFixed(3)})`;
        for (let i = 0; i < 90; i++) {
          const [du, dv, ds] = dust[i];
          const mx = du * w;
          const my = ((dv + p * (0.65 + ds * 0.85)) % 1.15 - 0.08) * h;
          ctx.fillRect(mx, my, 1.4 + ds * 2.2, 1.4 + ds * 1.4);
        }
      }

      // Emerging crisp starlight flecks as camera rises above the mountain mist
      const starReveal = clamp01((p - 0.42) / 0.52);
      if (starReveal > 0.01) {
        for (let i = 100; i < 210; i++) {
          const [su, sv, ss] = dust[i];
          const sy = (sv - (1 - starReveal) * 0.08) * h;
          const sa = starReveal * (0.22 + ss * 0.58);
          ctx.fillStyle = cyber
            ? (ss > 0.65
              ? `rgba(255, 170, 44, ${sa.toFixed(3)})`
              : `rgba(120, 246, 244, ${sa.toFixed(3)})`)
            : (ss > 0.65
              ? `rgba(248, 232, 186, ${sa.toFixed(3)})`
              : `rgba(196, 226, 246, ${sa.toFixed(3)})`);
          ctx.beginPath();
          ctx.arc(su * w, sy, 0.7 + ss * 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function stationCoord(st) {
      if (w >= 900) return st.coords;
      if (w < 720) {
        // Place stations in upper half on narrow portrait screens so they stay clearly visible above the observatory card
        const rx = 0.16 + (st.coords[0] - 0.45) * 1.45;
        const ry = 0.16 + (st.coords[1] - 0.25) * 0.52;
        return [Math.max(0.14, Math.min(0.84, rx)), Math.max(0.15, Math.min(0.44, ry))];
      }
      return [0.18 + (st.coords[0] - 0.5) * 1.65, st.coords[1]];
    }

    function drawDotGrid(alphaDot, alphaCross) {
      const cyber = isCyber();
      const step = w < 640 ? 28 : 34;
      const ox = (w % step) * 0.5;
      const oy = (h % step) * 0.5;
      ctx.fillStyle = cyber
        ? `rgba(60, 242, 230, ${alphaDot})`
        : `rgba(174, 212, 192, ${alphaDot})`;
      let col = 0;
      for (let gx = ox; gx < w; gx += step, col++) {
        let row = 0;
        for (let gy = oy; gy < h; gy += step, row++) {
          if (col % 4 === 0 && row % 4 === 0) continue;
          ctx.fillRect(gx - 0.6, gy - 0.6, 1.2, 1.2);
        }
      }
      ctx.strokeStyle = cyber
        ? `rgba(255, 170, 44, ${alphaCross})`
        : `rgba(224, 210, 162, ${alphaCross})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      col = 0;
      for (let gx = ox; gx < w; gx += step, col++) {
        if (col % 4 !== 0) continue;
        let row = 0;
        for (let gy = oy; gy < h; gy += step, row++) {
          if (row % 4 !== 0) continue;
          ctx.moveTo(gx - 3, gy);
          ctx.lineTo(gx + 3, gy);
          ctx.moveTo(gx, gy - 3);
          ctx.lineTo(gx, gy + 3);
        }
      }
      ctx.stroke();
    }

    function lineLayer(raised, muted) {
      const cyber = isCyber();
      ctx.lineJoin = 'round';
      for (const [k, segments] of levels) {
        const isIndex = k % 5 === 0;
        ctx.strokeStyle = cyber
          ? (raised
            ? isIndex ? 'rgba(255, 170, 44, 0.88)' : 'rgba(60, 242, 230, 0.56)'
            : muted
            ? isIndex ? 'rgba(48, 96, 114, 0.48)' : 'rgba(28, 60, 78, 0.34)'
            : isIndex ? 'rgba(60, 242, 230, 0.72)' : 'rgba(38, 134, 158, 0.48)')
          : (raised
            ? isIndex ? 'rgba(232, 214, 160, 0.88)' : 'rgba(138, 178, 156, 0.56)'
            : muted
            ? isIndex ? 'rgba(84, 108, 92, 0.48)' : 'rgba(54, 74, 62, 0.36)'
            : isIndex ? 'rgba(182, 198, 162, 0.68)' : 'rgba(92, 122, 104, 0.46)');
        ctx.lineWidth = isIndex ? 0.95 : 0.55;
        ctx.beginPath();
        for (const [a, b] of segments) {
          const p = project(a, raised);
          const q = project(b, raised);
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(q[0], q[1]);
        }
        ctx.stroke();
      }
    }

    let flatSegs = new Float32Array(0);

    function rebuildFlatSegs() {
      let total = 0;
      for (const seg of levels.values()) total += seg.length;
      const out = new Float32Array(total * 4);
      let o = 0;
      const raised = mode === 1;
      for (const seg of levels.values()) {
        for (let i = 0; i < seg.length; i++) {
          const [a, b] = seg[i];
          const p = project(a, raised);
          const q = project(b, raised);
          out[o++] = p[0];
          out[o++] = p[1];
          out[o++] = q[0];
          out[o++] = q[1];
        }
      }
      flatSegs = out;
    }

    function buildBase() {
      const cyber = isCyber();
      ctx.fillStyle = cyber ? '#06090f' : '#0f1b15';
      ctx.fillRect(0, 0, w, h);
      drawDotGrid(0.085, 0.14);
      lineLayer(false, mode === 1);

      if (mode === 1) {
        const perimeter = [
          [0, 0, 0],
          [1, 0, 0],
          [1, 1, 0],
          [0, 1, 0],
        ].map((p) => project(p, true));
        ctx.beginPath();
        perimeter.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.fillStyle = cyber ? '#0a101b' : '#16261d';
        ctx.fill();

        for (let y = 0; y < rows; y++) {
          for (let x = cols - 1; x >= 0; x--) {
            const i = y * (cols + 1) + x;
            const a = vertices[i];
            const b = vertices[i + 1];
            const c = vertices[i + cols + 1];
            const d = vertices[i + cols + 2];
            const shade = Math.round(
              24 + 24 * a[2] + Math.max(-12, Math.min(18, 175 * (b[2] - a[2]) - 125 * (c[2] - a[2])))
            );
            ctx.fillStyle = cyber
              ? `rgb(${Math.max(8, shade - 10)}, ${shade + 2}, ${shade + 16})`
              : `rgb(${shade}, ${shade + 16}, ${shade + 9})`;
            ctx.beginPath();
            [a, b, d, c].forEach((pt, idx) => {
              const pr = project(pt, true);
              if (idx === 0) ctx.moveTo(pr[0], pr[1]);
              else ctx.lineTo(pr[0], pr[1]);
            });
            ctx.closePath();
            ctx.fill();
          }
        }
        lineLayer(true, false);

        // Softly feather the raised relief edges into the surrounding valley floor
        const portrait = w < 720;
        const cx = (w >= 900 ? 0.62 : 0.5) * w;
        const cy = (portrait ? 0.34 : 0.54) * h;
        const innerR = Math.min(w, h) * 0.28;
        const outerR = Math.max(w, h) * (w >= 900 ? 0.44 : portrait ? 0.54 : 0.62);
        const edgeFade = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
        edgeFade.addColorStop(0, cyber ? 'rgba(6, 9, 15, 0)' : 'rgba(15, 27, 21, 0)');
        edgeFade.addColorStop(0.75, cyber ? 'rgba(6, 9, 15, 0.28)' : 'rgba(15, 27, 21, 0.28)');
        edgeFade.addColorStop(1, cyber ? 'rgba(6, 9, 15, 0.86)' : 'rgba(15, 27, 21, 0.84)');
        ctx.fillStyle = edgeFade;
        ctx.fillRect(0, 0, w, h);
      }

      base.width = canvas.width;
      base.height = canvas.height;
      base.getContext('2d').drawImage(canvas, 0, 0);
      rebuildFlatSegs();
    }

    function draw(now) {
      frame = 0;
      if (w <= 1 || h <= 1) return;

      // Advance 3D valley ascent / descent when switching between topography and constellation
      if (ascent !== ascentTarget) {
        if (isMotionBlocked()) {
          ascent = ascentTarget;
        } else {
          const elapsed = Math.max(0, (now || performance.now()) - ascentStart);
          const span = Math.max(220, ASCENT_DURATION * Math.abs(ascentTarget - ascentFrom));
          const rawT = clamp01(elapsed / span);
          ascent = ascentFrom + (ascentTarget - ascentFrom) * easeAscent(rawT);
          if (rawT >= 1) ascent = ascentTarget;
        }
        if (ascentOnProgress) ascentOnProgress(ascent);
        if (ascent === ascentTarget) {
          const doneCb = ascentOnDone;
          ascentOnDone = null;
          if (doneCb) doneCb(ascentTarget === 1);
          if (ascent === 0) {
            requestAnimationFrame(() => {
              syncPillGlider(modeWrap, modeTabs[mode]);
              if (!yearsWrap.hidden) syncPillGlider(yearsWrap, yearButtons[selected]);
            });
          }
        }
      }

      if (ascent !== ascentTarget) schedule();

      if (ascent > 0.0005) {
        drawAscendingFrame(ascent);
        return;
      }

      ctx.drawImage(base, 0, 0, w, h);
      const cyber = isCyber();

      // Bidirectional Scroll-Scrubbed Topology Survey Band (scroll-mesh-survey)
      if (surveyEnergy > 0.006 && !isMotionBlocked()) {
        const bandY = surveyFront * h;
        const bandH = Math.max(46, h * 0.13);
        const alpha = surveyEnergy * 0.42;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, bandY - bandH, w, bandH * 2);
        ctx.clip();

        // Survey wash centered on wavefront
        const grad = ctx.createLinearGradient(0, bandY - bandH, 0, bandY + bandH);
        const washRgb = cyber ? '60, 242, 230' : '230, 211, 156';
        grad.addColorStop(0, `rgba(${washRgb}, 0)`);
        grad.addColorStop(0.5, `rgba(${washRgb}, ${(alpha * 0.22).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${washRgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, bandY - bandH, w, bandH * 2);

        // Retrace actual contour linework inside the moving wavefront band (zero allocations)
        ctx.beginPath();
        for (let i = 0; i < flatSegs.length; i += 4) {
          const py = flatSegs[i + 1];
          if (Math.abs(py - bandY) > bandH) continue;
          ctx.moveTo(flatSegs[i], py);
          ctx.lineTo(flatSegs[i + 2], flatSegs[i + 3]);
        }
        ctx.strokeStyle = cyber
          ? `rgba(60, 242, 230, ${(alpha * 0.92).toFixed(3)})`
          : `rgba(235, 214, 156, ${(alpha * 0.92).toFixed(3)})`;
        ctx.lineWidth = 1.05;
        ctx.stroke();

        // Hairline survey scan axis & fine tick graduations
        ctx.beginPath();
        ctx.moveTo(0, bandY);
        ctx.lineTo(w, bandY);
        const tickStep = Math.max(36, Math.round(w / 24));
        for (let tx = tickStep; tx < w; tx += tickStep) {
          ctx.moveTo(tx, bandY - 3.5);
          ctx.lineTo(tx, bandY + 3.5);
        }
        ctx.strokeStyle = `rgba(${washRgb}, ${(alpha * 0.55).toFixed(3)})`;
        ctx.lineWidth = 0.75;
        ctx.stroke();
        ctx.restore();

        surveyEnergy *= 0.90;
        if (surveyEnergy < 0.008) surveyEnergy = 0;
        else schedule();
      }

      if (aim && !isMotionBlocked()) {
        ctx.save();
        const glowR = Math.min(w, h) * 0.22;
        const glowRSq = (glowR + 24) * (glowR + 24);
        ctx.beginPath();
        ctx.arc(aim.x, aim.y, glowR, 0, Math.PI * 2);
        ctx.clip();
        drawDotGrid(0.24, 0.36);
        const glow = ctx.createRadialGradient(aim.x, aim.y, 0, aim.x, aim.y, glowR);
        glow.addColorStop(0, cyber ? 'rgba(60, 242, 230, 0.94)' : 'rgba(235, 214, 156, 0.92)');
        glow.addColorStop(1, cyber ? 'rgba(60, 242, 230, 0)' : 'rgba(235, 214, 156, 0)');
        ctx.beginPath();
        for (let i = 0; i < flatSegs.length; i += 4) {
          const px = flatSegs[i];
          const py = flatSegs[i + 1];
          const dx = px - aim.x;
          const dy = py - aim.y;
          if (dx * dx + dy * dy > glowRSq) continue;
          ctx.moveTo(px, py);
          ctx.lineTo(flatSegs[i + 2], flatSegs[i + 3]);
        }
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1.15;
        ctx.stroke();
        ctx.restore();
      }

      if (mode === 0) {
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        stations.forEach((st, i) => {
          const [cx, cy] = stationCoord(st);
          const sx = cx * w;
          const sy = cy * h;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.strokeStyle = cyber ? 'rgba(60, 242, 230, 0.46)' : 'rgba(218, 212, 180, 0.58)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);

        stations.forEach((st, i) => {
          const [cx, cy] = stationCoord(st);
          const sx = cx * w;
          const sy = cy * h;
          const active = i === selected;

          if (active) {
            // Spatial AR reticle brackets + subtle halo (design-spatial-ar-readouts)
            ctx.beginPath();
            ctx.arc(sx, sy, 15, 0, Math.PI * 2);
            ctx.fillStyle = cyber ? 'rgba(255, 59, 107, 0.16)' : 'rgba(230, 211, 156, 0.14)';
            ctx.fill();

            ctx.strokeStyle = cyber ? 'rgba(255, 59, 107, 0.76)' : 'rgba(235, 214, 156, 0.62)';
            ctx.lineWidth = 0.95;
            const br = 11;
            const arm = 4.2;
            ctx.beginPath();
            ctx.moveTo(sx - br, sy - br + arm); ctx.lineTo(sx - br, sy - br); ctx.lineTo(sx - br + arm, sy - br);
            ctx.moveTo(sx + br - arm, sy - br); ctx.lineTo(sx + br, sy - br); ctx.lineTo(sx + br, sy - br + arm);
            ctx.moveTo(sx - br, sy + br - arm); ctx.lineTo(sx - br, sy + br); ctx.lineTo(sx - br + arm, sy + br);
            ctx.moveTo(sx + br - arm, sy + br); ctx.lineTo(sx + br, sy + br); ctx.lineTo(sx + br, sy + br - arm);
            ctx.stroke();
          }

          ctx.fillStyle = cyber
            ? (active ? '#ff3b6b' : '#6ed8da')
            : (active ? '#ebd69c' : '#a7beae');
          ctx.beginPath();
          ctx.arc(sx, sy, active ? 4.8 : 3.2, 0, Math.PI * 2);
          ctx.fill();

          const fontSize = Math.max(13, Math.min(24, w * 0.021));
          ctx.font = `${active ? '500' : '400'} ${fontSize}px "JetBrains Mono", monospace`;
          ctx.fillStyle = cyber
            ? (active ? '#e8ffff' : '#7fa4b0')
            : (active ? '#f8f2de' : '#a1b4a6');
          ctx.fillText(st.year, sx - fontSize * 1.15, sy - 16);
        });
      }

      if (wave) {
        const wx = wave.u * w;
        const wy = wave.v * h;
        const reach = Math.hypot(Math.max(wx, w - wx), Math.max(wy, h - wy));
        const progress = (now - wave.start) / 1720;
        if (progress >= 1 || isMotionBlocked()) {
          wave = null;
          return;
        }
        const r = (reach + 85) * progress;
        const fade = 1 - Math.pow(progress, 1.35);
        const rimW = Math.max(20, Math.min(34, Math.min(w, h) * 0.045));

        // 3D Survey Scan dual-layer radial wavefront: sharp leading rim + luminous contour trail
        ctx.save();
        if (r > rimW) {
          const trailGrad = ctx.createRadialGradient(wx, wy, Math.max(0, r - rimW * 2.8), wx, wy, r + rimW * 0.6);
          if (cyber) {
            trailGrad.addColorStop(0, 'rgba(60, 242, 230, 0)');
            trailGrad.addColorStop(0.58, `rgba(60, 242, 230, ${(0.14 * fade).toFixed(3)})`);
            trailGrad.addColorStop(0.86, `rgba(232, 255, 255, ${(0.24 * fade).toFixed(3)})`);
            trailGrad.addColorStop(1, 'rgba(60, 242, 230, 0)');
          } else {
            trailGrad.addColorStop(0, 'rgba(138, 206, 188, 0)');
            trailGrad.addColorStop(0.58, `rgba(142, 204, 186, ${(0.14 * fade).toFixed(3)})`);
            trailGrad.addColorStop(0.86, `rgba(235, 214, 156, ${(0.24 * fade).toFixed(3)})`);
            trailGrad.addColorStop(1, 'rgba(235, 214, 156, 0)');
          }
          ctx.fillStyle = trailGrad;
          ctx.beginPath();
          ctx.arc(wx, wy, r + rimW * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Retrace real contour linework segments inside the expanding survey band (zero allocations)
        const bandMin = Math.max(0, r - rimW * 1.9);
        const bandMax = r + rimW * 0.55;
        const bandMinSq = bandMin * bandMin;
        const bandMaxSq = bandMax * bandMax;
        ctx.beginPath();
        for (let i = 0; i < flatSegs.length; i += 4) {
          const px = flatSegs[i];
          const py = flatSegs[i + 1];
          const dx = px - wx;
          const dy = py - wy;
          const dSq = dx * dx + dy * dy;
          if (dSq < bandMinSq || dSq > bandMaxSq) continue;
          ctx.moveTo(px, py);
          ctx.lineTo(flatSegs[i + 2], flatSegs[i + 3]);
        }
        ctx.strokeStyle = cyber
          ? `rgba(232, 255, 255, ${(0.82 * fade).toFixed(3)})`
          : `rgba(244, 228, 176, ${(0.78 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.stroke();

        // Crisp leading rim circle
        ctx.strokeStyle = cyber
          ? `rgba(60, 242, 230, ${(0.72 * fade).toFixed(3)})`
          : `rgba(238, 220, 166, ${(0.62 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(wx, wy, Math.max(r, 0), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        for (const [u, v, s] of dust) {
          const dx = u * w - wx;
          const dy = v * h - wy;
          const d = Math.hypot(dx, dy);
          const lag = r - d;
          if (lag < -25 || lag > 85) continue;
          const normD = (d - r) / rimW;
          const rim = Math.exp(-normD * normD * 2.8);
          const wake = Math.exp(-(((lag - 34) / 28) ** 2));
          const shift = (rim * (11 + s * 20) - wake * 5) / Math.max(d, 1);
          ctx.globalAlpha = (rim + 0.34 * wake) * (0.42 + 0.58 * s) * fade;
          ctx.fillStyle = cyber
            ? (s > 0.62 ? '#ffaa2c' : '#3cf2e6')
            : (s > 0.58 ? '#ebd69c' : '#9ed8c4');
          ctx.fillRect(wx + dx * (1 + shift), wy + dy * (1 + shift), 1.2 + s, 1.2 + s);
        }
        ctx.globalAlpha = 1;
        schedule();
      }
    }

    function send(u, v) {
      if (isMotionBlocked()) return;
      wave = { u, v, start: performance.now() };
      schedule();
    }

    function select(idx, echo) {
      const changed = idx !== selected;
      lastSelected = selected;
      selected = idx;
      yearButtons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === idx)));
      syncPillGlider(yearsWrap, yearButtons[idx]);
      updateReadout(changed);
      const [cx, cy] = stationCoord(stations[idx]);
      if (echo) send(cx, cy);
      schedule();
    }

    let morphTimer;
    modeTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = Number(btn.dataset.topoMode) || 0;
        const changed = nextMode !== mode;
        if (!changed) return;
        clearTimeout(morphTimer);
        mode = nextMode;
        wave = null;
        aim = null;
        modeTabs.forEach((t) => t.setAttribute('aria-pressed', String(Number(t.dataset.topoMode) === mode)));
        syncPillGlider(modeWrap, btn);
        if (pulseBtn) pulseBtn.hidden = mode === 0;
        yearsWrap.hidden = mode === 1;
        if (mode === 0) {
          requestAnimationFrame(() => syncPillGlider(yearsWrap, yearButtons[selected]));
        }
        if (hintEl) {
          hintEl.textContent = mode === 1
            ? '点击高程浮雕任意位置，释放一道穿透 1650 颗地形微粒的地震波。'
            : '移动指针照亮等高线，或选择年份查看花园阶段坐标。';
        }
        canvas.setAttribute(
          'aria-label',
          mode === 1 ? '带有点击地震粒子波的高程浮雕地形图' : '标注个人花园年份节点的平面等高线脉络图'
        );
        if (!isMotionBlocked()) {
          canvas.classList.add('is-morphing');
          morphTimer = setTimeout(() => {
            buildBase();
            schedule();
            canvas.classList.remove('is-morphing');
            if (mode === 1) send(w >= 900 ? 0.66 : 0.5, 0.5);
          }, 230);
        } else {
          canvas.classList.remove('is-morphing');
          buildBase();
          schedule();
        }
      });
    });

    function getPointer(e) {
      const b = canvas.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    }

    function stationAt(p) {
      return stations.findIndex((st) => {
        const [cx, cy] = stationCoord(st);
        return (
          p.x >= cx * w - 28 &&
          p.x <= cx * w + 64 &&
          p.y >= cy * h - 48 &&
          p.y <= cy * h + 16
        );
      });
    }

    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        aim = getPointer(e);
        const idx = mode === 0 ? stationAt(aim) : -1;
        if (idx >= 0 && idx !== selected) select(idx, true);
        schedule();
      },
      { passive: true }
    );

    canvas.addEventListener('pointerleave', () => {
      aim = null;
      schedule();
    });
    canvas.addEventListener('pointercancel', () => {
      aim = null;
      schedule();
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      const p = getPointer(e);
      if (mode === 1) {
        send(p.x / Math.max(1, w), p.y / Math.max(1, h));
      } else {
        const idx = stationAt(p);
        if (idx >= 0) select(idx, true);
        else send(p.x / Math.max(1, w), p.y / Math.max(1, h));
      }
    });

    if (pulseBtn) {
      pulseBtn.addEventListener('click', () => send(w >= 900 ? 0.68 : 0.5, w < 720 ? 0.32 : 0.5));
    }

    function syncMotion() {
      if (pulseBtn) pulseBtn.disabled = isMotionBlocked();
      if (isMotionBlocked()) {
        wave = null;
        if (ascent !== ascentTarget) {
          ascent = ascentTarget;
          if (ascentOnProgress) ascentOnProgress(ascent);
          const doneCb = ascentOnDone;
          ascentOnDone = null;
          if (doneCb) doneCb(ascentTarget === 1);
        }
      }
      schedule();
    }

    function ascendToSky(toSky, onProgress, onDone) {
      wave = null;
      aim = null;
      ascentTarget = toSky ? 1 : 0;
      ascentOnProgress = onProgress || null;
      ascentOnDone = onDone || null;
      if (isMotionBlocked()) {
        ascent = ascentTarget;
        if (ascentOnProgress) ascentOnProgress(ascent);
        if (ascent === 0) {
          buildBase();
          draw(performance.now());
          requestAnimationFrame(() => {
            syncPillGlider(modeWrap, modeTabs[mode]);
            if (!yearsWrap.hidden) syncPillGlider(yearsWrap, yearButtons[selected]);
          });
        } else {
          drawAscendingFrame(1);
        }
        const cb = ascentOnDone;
        ascentOnDone = null;
        if (cb) cb(toSky);
        return;
      }
      ascentFrom = ascent;
      ascentStart = performance.now();
      visible = true;
      schedule();
    }

    const atlasSection = document.getElementById('atlas') || canvas;

    function onSurveyScroll() {
      if (!visible || isMotionBlocked() || ascent > 0.02) return;
      const rect = atlasSection.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const nextFront = Math.max(0, Math.min(1, (vh - rect.top) / Math.max(1, vh + rect.height)));
      if (Math.abs(nextFront - surveyFront) > 0.0015) {
        surveyFront = nextFront;
        surveyEnergy = Math.min(1, Math.max(surveyEnergy, 0.88));
        schedule();
      }
    }
    window.addEventListener('scroll', onSurveyScroll, { passive: true });

    reducedMotion.addEventListener('change', syncMotion);
    window.GardenTopographySync = syncMotion;
    window.GardenTopographyAscend = ascendToSky;
    window.GardenTopographyPulse = (u, v) => send(typeof u === 'number' ? u : (w >= 900 ? 0.62 : 0.5), typeof v === 'number' ? v : (w < 720 ? 0.32 : 0.5));
    window.GardenTopographyYear = () => stations[selected]?.year || '2022';
    window.GardenTopographyState = () => ({ mode, selected, ascent });

    new ResizeObserver(() => {
      w = Math.max(1, canvas.clientWidth);
      h = Math.max(1, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildBase();
      if (visible) schedule();
    }).observe(canvas);

    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) {
          wave = null;
          aim = null;
        }
        schedule();
      },
      { threshold: 0.04 }
    ).observe(canvas);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) wave = null;
      else schedule();
    });

    window.addEventListener('garden:theme', () => {
      if (w <= 1 || h <= 1) return;
      buildBase();
      if (ascent > 0.0005) drawAscendingFrame(ascent);
      else draw(performance.now());
    });

    updateReadout(false);
    syncMotion();
    requestAnimationFrame(() => {
      syncPillGlider(modeWrap, modeTabs[0]);
      syncPillGlider(yearsWrap, yearButtons[0]);
    });
    window.addEventListener('resize', () => {
      syncPillGlider(modeWrap, modeTabs[mode]);
      if (!yearsWrap.hidden) syncPillGlider(yearsWrap, yearButtons[selected]);
    });
  }

  window.GardenTopography = { init };
})();
