/**
 * Shibuya crown — HDR-linear refinement of the main tower's light bands,
 * circular sky corridors, dense amber windows and floating observation saucer.
 * Registers window.CyberRoomParts.crown = function ({ T, scene }) {}
 * 4 draw calls: dark structure, cyan neon, instanced amber windows, additive glow.
 */
(function () {
  'use strict';
  var P = (window.CyberRoomParts = window.CyberRoomParts || {});

  P.crown = function ({ T, scene }) {
    if (!T || !scene) return;
    const PI = Math.PI,
      TAU = PI * 2,
      S8 = PI / 8,
      Q = PI / 4;

    // ---------- HDR linear-light palette (peaks stay in the 1..3 range) ----------
    const CY = {
      ice: [0.58, 1.95, 2.8],
      cyan: [0.28, 1.5, 2.5],
      teal: [0.18, 1.62, 2.25],
      sky: [0.36, 1.22, 2.1],
      blue: [0.14, 0.74, 1.95],
      dim: [0.08, 0.4, 1.0],
    };
    const ST = {
      deep: [0.012, 0.02, 0.038],
      slab: [0.024, 0.04, 0.07],
      mid: [0.038, 0.062, 0.106],
      edge: [0.058, 0.094, 0.154],
      top: [0.044, 0.074, 0.122],
      glass: [0.01, 0.022, 0.044],
      glass2: [0.018, 0.038, 0.072],
    };
    const AMB = [
      [2.75, 1.02, 0.24],
      [2.35, 0.78, 0.16],
      [2.55, 1.28, 0.38],
      [1.75, 0.56, 0.11],
      [2.95, 1.5, 0.46],
      [1.25, 0.42, 0.08],
      [2.45, 1.72, 0.72],
    ];
    function mul(c, k) {
      return [c[0] * k, c[1] * k, c[2] * k];
    }

    // ---------- merged vertex-coloured geometry buffer ----------
    function Geo() {
      this.p = [];
      this.c = [];
    }
    Geo.prototype.tri = function (a, b, c, ca, cb, cc) {
      this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      this.c.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
    };
    Geo.prototype.quad = function (a, b, c, d, ca, cb, cc, cd) {
      cb = cb || ca;
      cc = cc || ca;
      cd = cd || ca;
      this.tri(a, b, c, ca, cb, cc);
      this.tri(a, c, d, ca, cc, cd);
    };
    Geo.prototype.mesh = function (mat) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      const m = new T.Mesh(g, mat);
      m.frustumCulled = false;
      return m;
    };

    // ---------- geometry helpers (tower-local coordinates) ----------
    function pt(r, y, a) {
      return [r * Math.sin(a), y, r * Math.cos(a)];
    }

    function annulus(B, y, ri, ro, seg, ci, co) {
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * TAU,
          a1 = ((i + 1) / seg) * TAU;
        B.quad(pt(ri, y, a0), pt(ro, y, a0), pt(ro, y, a1), pt(ri, y, a1), ci, co, co, ci);
      }
    }

    function ringWall(B, yb, yt, rb, rt, seg, cb, ct) {
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * TAU,
          a1 = ((i + 1) / seg) * TAU;
        B.quad(pt(rb, yb, a0), pt(rb, yb, a1), pt(rt, yt, a1), pt(rt, yt, a0), cb, cb, ct, ct);
      }
    }

    function ringBox(B, y, r, t, h, seg, col) {
      const ri = r - t / 2,
        ro = r + t / 2,
        yb = y - h / 2,
        yt = y + h / 2;
      ringWall(B, yb, yt, ro, ro, seg, col, col);
      ringWall(B, yb, yt, ri, ri, seg, col, col);
      annulus(B, yt, ri, ro, seg, col, col);
      annulus(B, yb, ri, ro, seg, col, col);
    }

    function beam(B, a, b, w, ca, cb, w2) {
      let tx = b[0] - a[0],
        ty = b[1] - a[1],
        tz = b[2] - a[2];
      let l = Math.hypot(tx, ty, tz) || 1;
      tx /= l;
      ty /= l;
      tz /= l;
      let ux, uy, uz;
      if (Math.abs(ty) < 0.9) {
        ux = -tz;
        uy = 0;
        uz = tx;
      } else {
        ux = 0;
        uy = tz;
        uz = -ty;
      }
      l = Math.hypot(ux, uy, uz) || 1;
      ux /= l;
      uy /= l;
      uz /= l;
      const vx = ty * uz - tz * uy,
        vy = tz * ux - tx * uz,
        vz = tx * uy - ty * ux;
      const h1 = w / 2,
        h2 = (w2 == null ? w : w2) / 2;
      const corners = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ];
      const A = [],
        C = [];
      for (let i = 0; i < 4; i++) {
        const p = corners[i][0],
          q = corners[i][1];
        A.push([a[0] + (p * ux + q * vx) * h1, a[1] + (p * uy + q * vy) * h1, a[2] + (p * uz + q * vz) * h1]);
        C.push([b[0] + (p * ux + q * vx) * h2, b[1] + (p * uy + q * vy) * h2, b[2] + (p * uz + q * vz) * h2]);
      }
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4;
        B.quad(A[j], A[k], C[k], C[j], ca, ca, cb, cb);
      }
    }

    function ringDashes(B, y, r, count, duty, w, col, phase) {
      const step = TAU / count,
        half = step * duty * 0.5,
        ph = phase || 0;
      for (let i = 0; i < count; i++) {
        const am = ph + i * step;
        beam(B, pt(r, y, am - half), pt(r, y, am + half), w, col, col);
      }
    }

    function squareFrame(B, y, hw, w, col) {
      const e = hw + w / 2;
      beam(B, [e, y, hw], [-e, y, hw], w, col, col);
      beam(B, [e, y, -hw], [-e, y, -hw], w, col, col);
      beam(B, [hw, y, e], [hw, y, -e], w, col, col);
      beam(B, [-hw, y, e], [-hw, y, -e], w, col, col);
    }

    function octFrame(B, y, ap, w, col) {
      const R = ap / Math.cos(S8),
        v = [];
      for (let i = 0; i < 8; i++) v.push(pt(R, y, -S8 + i * Q));
      for (let i = 0; i < 8; i++) beam(B, v[i], v[(i + 1) % 8], w, col, col);
    }

    // radii of the existing spire octagonal tiers (y 12..15.65) and mast base
    function coneR(y) {
      if (y < 13.45) return 1.3 - (y - 12) * (0.36 / 1.45);
      if (y < 14.7) return 0.82 - (y - 13.45) * (0.32 / 1.25);
      return Math.max(0.08, 0.44 - (y - 14.7) * (0.33 / 0.95));
    }
    function towerRadius(y, a) {
      if (y < 6) return (y < 0 ? 1.6 : 1.28) / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
      if (y < 12) return 1.01 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
      const phi = a - Math.round(a / Q) * Q;
      return (coneR(y) * Math.cos(S8)) / Math.cos(phi);
    }

    // ---------- layers ----------
    const S = new Geo(); // dark structure (fogged)
    const N = new Geo(); // HDR cyan neon
    const G = new Geo(); // additive glow / mist
    const SEG = 72;

    // ===================== floating observation saucer (around y = 0) =====================
    ringWall(S, -0.34, -0.1, 3.46, 3.74, SEG, ST.mid, ST.edge);
    ringWall(S, -0.6, -0.34, 2.86, 3.46, SEG, ST.slab, ST.mid);
    ringWall(S, -0.72, -0.6, 2.42, 2.86, SEG, ST.deep, ST.slab);
    annulus(S, -0.71, 1.0, 2.44, 56, ST.deep, ST.deep);
    ringWall(S, -0.1, 0.1, 3.74, 3.74, SEG, ST.mid, ST.edge);
    // main window belt
    ringWall(S, 0.1, 0.52, 3.55, 3.55, SEG, ST.glass, ST.glass2);
    annulus(S, 0.52, 2.3, 3.82, SEG, ST.slab, ST.slab);
    annulus(S, 0.6, 2.3, 3.82, SEG, ST.top, ST.edge);
    ringWall(S, 0.52, 0.6, 3.82, 3.82, SEG, ST.edge, ST.edge);
    ringWall(S, 0.52, 0.6, 2.3, 2.3, 56, ST.slab, ST.mid);
    annulus(S, 0.6, 1.22, 2.34, 44, ST.slab, ST.top); // inner courtyard floor
    // upper panoramic tier
    ringWall(S, 0.6, 0.94, 2.8, 2.8, 60, ST.glass, ST.glass2);
    annulus(S, 0.94, 2.3, 3.1, 64, ST.slab, ST.slab);
    annulus(S, 1.0, 2.3, 3.1, 64, ST.top, ST.edge);
    ringWall(S, 0.94, 1.0, 3.1, 3.1, 64, ST.edge, ST.edge);
    ringWall(S, 0.6, 1.0, 2.3, 2.3, 56, ST.slab, ST.mid);

    for (let i = 0; i < 80; i++) {
      const a = (i / 80) * TAU;
      beam(S, pt(3.6, 0.1, a), pt(3.6, 0.52, a), 0.03, ST.mid, ST.edge);
    }
    ringBox(S, 0.112, 3.58, 0.045, 0.03, SEG, ST.mid);
    ringBox(S, 0.3, 3.59, 0.036, 0.03, SEG, ST.slab);
    ringBox(S, 0.508, 3.58, 0.045, 0.03, SEG, ST.mid);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      beam(S, pt(2.86, 0.6, a), pt(2.86, 0.94, a), 0.028, ST.mid, ST.edge);
    }
    ringBox(S, 0.612, 2.84, 0.04, 0.026, 60, ST.mid);
    ringBox(S, 0.928, 2.84, 0.04, 0.026, 60, ST.mid);
    // roof terrace railing
    for (let i = 0; i < 40; i++) {
      const a = ((i + 0.5) / 40) * TAU;
      beam(S, pt(3.77, 0.6, a), pt(3.77, 0.885, a), 0.022, ST.mid, ST.edge);
    }
    ringBox(S, 0.885, 3.77, 0.032, 0.026, SEG, ST.edge);
    // hull ribs + support struts to the lower block
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const p0 = pt(3.72, -0.118, a),
        p1 = pt(3.465, -0.336, a);
      const p2 = pt(2.87, -0.596, a),
        p3 = pt(2.43, -0.718, a);
      beam(S, p0, p1, 0.055, ST.edge, ST.mid);
      beam(S, p1, p2, 0.055, ST.mid, ST.slab);
      beam(S, p2, p3, 0.05, ST.mid, ST.deep);
    }
    for (let i = 0; i < 8; i++) {
      const a = S8 + i * Q;
      beam(S, pt(towerRadius(-1.4, a) - 0.04, -1.42, a), pt(3.02, -0.58, a), 0.048, ST.edge, ST.mid);
    }

    // saucer neon rims
    ringBox(N, 0.585, 3.82, 0.052, 0.042, 80, CY.ice);
    ringBox(N, 0.612, 3.72, 0.028, 0.018, 80, CY.cyan);
    ringDashes(N, 0.614, 3.36, 60, 0.44, 0.032, CY.sky, 0.03);
    ringBox(N, 0.613, 2.42, 0.03, 0.022, 56, CY.sky);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU + 0.1;
      beam(N, pt(2.56, 0.612, a), pt(3.58, 0.612, a), 0.02, CY.dim, CY.blue);
    }
    ringBox(N, -0.345, 3.455, 0.03, 0.03, SEG, mul(CY.cyan, 0.82));
    ringBox(N, -0.605, 2.855, 0.028, 0.026, 60, mul(CY.sky, 0.85));
    ringBox(N, -0.735, 2.4, 0.075, 0.055, 64, CY.ice);
    ringBox(N, -0.75, 2.12, 0.042, 0.036, 56, CY.cyan);
    ringDashes(N, -0.685, 2.58, 24, 0.36, 0.05, CY.sky, 0.05);
    // upper tier rims
    ringBox(N, 0.976, 3.1, 0.042, 0.034, 64, CY.ice);
    ringBox(N, 0.948, 3.06, 0.026, 0.02, 64, CY.blue);
    ringBox(N, 1.004, 2.95, 0.026, 0.016, 64, CY.sky);
    ringDashes(N, 1.004, 2.68, 48, 0.42, 0.028, CY.blue, 0);
    ringBox(N, 1.005, 2.34, 0.03, 0.02, 48, CY.sky);
    ringBox(N, 0.9, 3.77, 0.02, 0.02, SEG, mul(CY.sky, 0.8));
    // glowing collar where the tower emerges from the saucer
    squareFrame(N, 0.7, 1.37, 0.04, CY.ice);
    squareFrame(N, 0.84, 1.37, 0.028, CY.cyan);
    squareFrame(N, -0.86, 1.69, 0.036, mul(CY.sky, 0.85));

    // ===================== window collector =====================
    const wins = [];
    const dummy = new T.Object3D();
    function addWin(x, y, z, w, h, yaw, col, tilt) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, yaw, 0);
      if (tilt) dummy.rotateX(-tilt);
      dummy.scale.set(w, h, 1);
      dummy.updateMatrix();
      wins.push({ m: dummy.matrix.clone(), c: col });
    }
    let seed = 0x5eedc0de;
    function rnd() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function winColor(k) {
      if (rnd() < 0.04) return [0.82 * k, 1.12 * k, 1.62 * k];
      const c = AMB[(rnd() * AMB.length) | 0],
        j = k * (0.82 + rnd() * 0.32);
      return [Math.min(3, c[0] * j), Math.min(3, c[1] * j), Math.min(3, c[2] * j)];
    }
    function cols(n, pitch) {
      return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * pitch);
    }
    function rowYs(n, y0, pitch) {
      return Array.from({ length: n }, (_, i) => y0 + i * pitch);
    }
    function facadeWindows(hw, uList, yList, w, h, off, skip) {
      for (let f = 0; f < 4; f++) {
        const yaw = f * (PI / 2),
          s = Math.sin(yaw),
          c = Math.cos(yaw),
          d = hw + off;
        for (let r = 0; r < yList.length; r++) {
          const rowK = 0.84 + 0.26 * rnd();
          for (let i = 0; i < uList.length; i++) {
            if (rnd() < skip) continue;
            const u = uList[i];
            addWin(u * c + d * s, yList[r], -u * s + d * c, w, h, yaw, winColor(rowK));
          }
        }
      }
    }

    // saucer window belts
    for (let k = 0; k < 80; k++) {
      const a = ((k + 0.5) / 80) * TAU;
      for (let r = 0; r < 2; r++) {
        if (rnd() < 0.1) continue;
        addWin(
          3.6 * Math.sin(a),
          r ? 0.405 : 0.195,
          3.6 * Math.cos(a),
          0.186,
          0.134,
          a,
          winColor(r ? 0.92 + 0.24 * rnd() : 0.85 + 0.26 * rnd()),
        );
      }
    }
    for (let k = 0; k < 60; k++) {
      const a = ((k + 0.5) / 60) * TAU;
      if (rnd() < 0.1) continue;
      addWin(2.86 * Math.sin(a), 0.77, 2.86 * Math.cos(a), 0.197, 0.26, a, winColor(0.86 + 0.28 * rnd()));
    }

    // square tower facades (lower base, mid block, upper block)
    facadeWindows(1.6, cols(7, 0.352), rowYs(9, -5.45, 0.52), 0.235, 0.3, 0.068, 0.12);
    facadeWindows(1.28, cols(6, 0.352), rowYs(12, 0.8, 0.44), 0.235, 0.27, 0.05, 0.1);
    facadeWindows(1.01, cols(4, 0.316), rowYs(12, 6.45, 0.44), 0.205, 0.25, 0.06, 0.1);

    // ===================== circular sky corridors =====================
    const RINGS = [
      { y: 6.5, ri: 1.56, ro: 2.16, slab: 0.15, belt: 0.34, bays: 36, rows: 2, seg: 56 },
      { y: 11.48, ri: 1.46, ro: 1.9, slab: 0.12, belt: 0.28, bays: 30, rows: 2, seg: 48 },
    ];
    RINGS.forEach((g, idx) => {
      const y0 = g.y,
        y1 = y0 + g.slab,
        yr = y1 + g.belt,
        yTop = yr + 0.05;
      const rb = g.ro - 0.11,
        seg = g.seg;
      // slabs + dark glazing
      annulus(S, y0, g.ri, g.ro, seg, ST.slab, ST.mid);
      annulus(S, y1, g.ri, g.ro, seg, ST.top, ST.mid);
      ringWall(S, y0, y1, g.ro, g.ro, seg, ST.slab, ST.edge);
      ringWall(S, y0, y1, g.ri, g.ri, seg, ST.deep, ST.slab);
      ringWall(S, y1, yr, rb - 0.05, rb - 0.05, seg, ST.glass, ST.glass2);
      annulus(S, yr, g.ri - 0.03, g.ro + 0.05, seg, ST.slab, ST.mid);
      annulus(S, yTop, g.ri - 0.03, g.ro + 0.05, seg, ST.top, ST.edge);
      ringWall(S, yr, yTop, g.ro + 0.05, g.ro + 0.05, seg, ST.edge, ST.edge);
      ringWall(S, yr, yTop, g.ri - 0.03, g.ri - 0.03, seg, ST.slab, ST.mid);
      // mullions
      for (let k = 0; k < g.bays; k += 2) {
        const a = ((k + 0.5) / g.bays) * TAU;
        beam(S, pt(rb + 0.005, y1, a), pt(rb + 0.005, yr, a), 0.03, ST.mid, ST.edge);
      }
      ringBox(S, y1 + 0.012, rb - 0.005, 0.04, 0.026, seg, ST.mid);
      ringBox(S, yr - 0.012, rb - 0.005, 0.04, 0.026, seg, ST.mid);
      if (g.rows === 2) ringBox(S, y1 + g.belt * 0.5, rb - 0.005, 0.035, 0.024, seg, ST.mid);
      // cantilever brackets + diagonal struts
      for (let k = 0; k < 14; k++) {
        const a = ((k + 0.5) / 14) * TAU;
        beam(S, pt(0.94, y0 - 0.034, a), pt(g.ro - 0.03, y0 - 0.034, a), 0.05, ST.mid, ST.edge);
      }
      for (let k = 0; k < 8; k++) {
        const a = S8 + k * Q,
          yb = y0 - 0.74;
        beam(S, pt(towerRadius(yb, a) - 0.02, yb, a), pt(g.ro - 0.34, y0 - 0.01, a), 0.038, ST.edge, ST.mid);
      }
      // amber windows
      const rows = g.rows === 2 ? [y1 + g.belt * 0.285, y1 + g.belt * 0.715] : [y1 + g.belt * 0.5];
      const hh = g.belt * (g.rows === 2 ? 0.29 : 0.58);
      const pitch = TAU / g.bays;
      const ww = pitch * rb * (g.rows === 2 ? 0.68 : 0.62);
      for (let k = 0; k < g.bays; k++) {
        const a = k * pitch;
        for (let r = 0; r < rows.length; r++) {
          if (rnd() < 0.1) continue;
          addWin(
            rb * Math.sin(a),
            rows[r],
            rb * Math.cos(a),
            ww,
            hh,
            a,
            winColor((r === 1 ? 0.9 : 0.85) + 0.26 * rnd()),
          );
        }
      }
      // neon rims + roof needles
      ringBox(N, yTop - 0.022, g.ro + 0.058, 0.046, 0.04, seg, idx % 2 ? CY.cyan : CY.ice);
      ringBox(N, yr - 0.008, g.ro - 0.02, 0.028, 0.022, seg, idx % 2 ? CY.sky : CY.blue);
      ringBox(N, yTop + 0.006, g.ri + 0.01, 0.028, 0.018, seg, CY.blue);
      ringBox(N, y0 + g.slab * 0.5, g.ro + 0.008, 0.028, 0.036, seg, idx % 2 ? CY.sky : CY.teal);
      ringDashes(N, y0 - 0.018, g.ro - 0.25, 28, 0.42, 0.03, CY.dim, idx * 0.11);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.39 + idx * 0.21;
        const len = 0.34 + 0.42 * (((k * 5 + idx * 3) % 7) / 7);
        const r = g.ro - 0.02;
        beam(N, pt(r, yTop, a), pt(r, yTop + len, a), 0.022, CY.sky, CY.dim, 0.008);
      }
    });

    // ===================== vertical facet light strips =====================
    function sectionStrips(hw, y0, y1, dFac, mids, wF, wM, cF0, cF1, cM0, cM1, off) {
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          beam(
            N,
            [sx * (hw - dFac), y0, sz * (hw + off)],
            [sx * (hw - dFac), y1, sz * (hw + off)],
            wF,
            cF0,
            cF1,
          );
          beam(
            N,
            [sx * (hw + off), y0, sz * (hw - dFac)],
            [sx * (hw + off), y1, sz * (hw - dFac)],
            wF,
            cF0,
            cF1,
          );
        }
      for (const m of mids) {
        beam(N, [m, y0, hw + off], [m, y1, hw + off], wM, cM0, cM1);
        beam(N, [m, y0, -hw - off], [m, y1, -hw - off], wM, cM0, cM1);
        beam(N, [hw + off, y0, m], [hw + off, y1, m], wM, cM0, cM1);
        beam(N, [-hw - off, y0, m], [-hw - off, y1, m], wM, cM0, cM1);
      }
    }
    sectionStrips(
      1.6,
      -5.88,
      -0.78,
      0.13,
      [-0.528, 0.528],
      0.028,
      0.024,
      [0.2, 0.92, 1.62],
      [0.28, 1.22, 2.05],
      [0.13, 0.62, 1.18],
      [0.2, 0.85, 1.55],
      0.08,
    );
    sectionStrips(
      1.28,
      0.66,
      5.92,
      0.125,
      [-0.352, 0.352],
      0.028,
      0.023,
      [0.36, 1.45, 2.28],
      [0.48, 1.82, 2.68],
      [0.22, 0.98, 1.8],
      [0.3, 1.28, 2.18],
      0.058,
    );
    sectionStrips(
      1.01,
      6.2,
      11.86,
      0.095,
      [-0.316, 0.316],
      0.026,
      0.021,
      [0.4, 1.58, 2.42],
      [0.54, 1.92, 2.78],
      [0.24, 1.08, 1.95],
      [0.34, 1.42, 2.34],
      0.066,
    );

    squareFrame(N, 6.06, 1.085, 0.038, CY.cyan);
    squareFrame(N, 6.125, 1.075, 0.022, CY.blue);
    squareFrame(N, 11.95, 1.08, 0.038, CY.ice);
    squareFrame(N, 11.885, 1.065, 0.022, CY.blue);

    // ===================== tapering cone: fins, facet strips, amber windows =====================
    const TIERS = [
      [12.08, 13.42, 0.085, 0.068],
      [13.5, 14.66, 0.072, 0.056],
      [14.76, 15.6, 0.058, 0.04],
    ];
    for (let k = 0; k < 8; k++) {
      const a = k * Q,
        s = Math.sin(a),
        c = Math.cos(a);
      TIERS.forEach((sg, j) => {
        const yA = sg[0],
          yB = sg[1];
        const rA = coneR(yA) * Math.cos(S8),
          rB = coneR(yB) * Math.cos(S8);
        beam(
          S,
          [(rA + 0.012) * s, yA, (rA + 0.012) * c],
          [(rB + 0.012) * s, yB, (rB + 0.012) * c],
          sg[2],
          ST.mid,
          ST.deep,
          sg[3],
        );
        const wN = 0.034 - j * 0.005;
        beam(
          N,
          [(rA + 0.078) * s, yA, (rA + 0.078) * c],
          [(rB + 0.078) * s, yB, (rB + 0.078) * c],
          wN,
          mul(CY.cyan, 1 - j * 0.12),
          mul(CY.blue, 1.05),
          0.018,
        );
      });
    }
    [
      [12.14, 0.05, 0.03, CY.cyan],
      [13.76, 0.045, 0.026, CY.sky],
      [14.88, 0.04, 0.022, CY.blue],
    ].forEach(([y, off, w, col]) => octFrame(N, y, coneR(y) * Math.cos(S8) + off, w, col));

    function coneWindows(y0, y1, rows, colOffs, wFrac, hh, skip) {
      const r0 = coneR(y0),
        r1 = coneR(y1);
      const tilt = Math.atan2(r0 - r1, y1 - y0);
      for (let k = 0; k < 8; k++) {
        const am = k * Q;
        for (let r = 0; r < rows; r++) {
          const t = (r + 0.5) / rows,
            y = y0 + (y1 - y0) * t,
            R = r0 + (r1 - r0) * t;
          const rowK = 0.84 + 0.28 * rnd();
          for (let c = 0; c < colOffs.length; c++) {
            if (rnd() < skip) continue;
            const off = colOffs[c],
              a = am + off;
            const rad = (R * Math.cos(S8)) / Math.cos(off) + 0.03;
            addWin(
              rad * Math.sin(a),
              y,
              rad * Math.cos(a),
              Math.max(0.045, R * wFrac),
              hh,
              a,
              winColor(rowK),
              tilt,
            );
          }
        }
      }
    }
    coneWindows(12.09, 13.4, 5, [-0.21, 0.21], 0.21, 0.145, 0.12);
    coneWindows(13.52, 14.64, 4, [-0.19, 0.19], 0.22, 0.108, 0.12);
    coneWindows(14.78, 15.54, 3, [-0.26, 0.26], 0.19, 0.078, 0.14);

    // ===================== crown tip dissolving into mist =====================
    [
      [15.92, 0.34, 0.022, 0.018, CY.cyan],
      [16.68, 0.25, 0.02, 0.016, CY.sky],
      [17.45, 0.17, 0.018, 0.014, CY.blue],
      [18.3, 0.11, 0.016, 0.012, CY.blue],
    ].forEach(([y, r, t, h, col], i) => ringBox(N, y, r, t, h, 28, mul(col, 1 - i * 0.1)));
    for (let k = 0; k < 4; k++) {
      const a = Q + k * (PI / 2),
        s = Math.sin(a),
        c = Math.cos(a);
      const p0 = [0.25 * s, 15.2, 0.25 * c],
        p1 = [0.15 * s, 17.1, 0.15 * c],
        p2 = [0.025 * s, 19.45, 0.025 * c];
      beam(N, p0, p1, 0.032, CY.sky, CY.blue, 0.024);
      beam(N, p1, p2, 0.024, CY.blue, [0.06, 0.26, 0.46], 0.012);
    }

    // ===================== additive halos, levitation glow and mist =====================
    annulus(G, 0.604, 3.86, 4.5, SEG, [0.032, 0.115, 0.2], [0, 0, 0]);
    annulus(G, 1.003, 3.13, 3.62, 60, [0.024, 0.085, 0.15], [0, 0, 0]);
    annulus(G, -0.772, 1.45, 2.52, 64, [0.015, 0.05, 0.09], [0.15, 0.5, 0.82]);
    ringWall(G, -2.7, -0.76, 0.85, 2.3, 44, [0, 0, 0], [0.13, 0.42, 0.68]);
    ringWall(G, -1.75, -0.76, 0.55, 1.88, 36, [0, 0, 0], [0.055, 0.185, 0.31]);

    // ===================== assemble (4 draw calls) =====================
    const root = new T.Group();
    root.name = 'Shibuya crown';
    root.position.set(14, 0, -46);

    const sMesh = S.mesh(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
    const nMesh = N.mesh(
      new T.MeshBasicMaterial({
        color: 0x92cbea,
        vertexColors: true,
        side: T.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    );
    const gMesh = G.mesh(
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    );
    gMesh.renderOrder = 3;

    const wMesh = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ color: 0x676475, side: T.DoubleSide, toneMapped: false, fog: false }),
      wins.length,
    );
    const tmp = new T.Color();
    for (let i = 0; i < wins.length; i++) {
      wMesh.setMatrixAt(i, wins[i].m);
      tmp.setRGB(wins[i].c[0], wins[i].c[1], wins[i].c[2]);
      wMesh.setColorAt(i, tmp);
    }
    wMesh.instanceMatrix.needsUpdate = true;
    if (wMesh.instanceColor) wMesh.instanceColor.needsUpdate = true;
    wMesh.frustumCulled = false;

    [sMesh, nMesh, gMesh, wMesh].forEach((m) => {
      m.castShadow = false;
      m.receiveShadow = false;
      root.add(m);
    });
    // Mirror floor camera renders layer 1, matching the existing spire/wings.

    scene.add(root);
    return root;
  };
})();
