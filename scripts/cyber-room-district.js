(function () {
  const NS = (window.CyberRoomParts = window.CyberRoomParts || {});
  NS.district = function ({ T, scene }) {
    const X = -18,
      Z = -1,
      R = -4,
      TAU = Math.PI * 2,
      cos = Math.cos,
      sin = Math.sin,
      hyp = Math.hypot;
    const C = (h) => {
        const c = new T.Color(h);
        return [c.r, c.g, c.b];
      },
      M = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    class Bag {
      constructor() {
        this.p = [];
        this.c = [];
      }
      tri(a, b, c, k) {
        this.p.push(...a, ...b, ...c);
        this.c.push(...k, ...k, ...k);
      }
      quad(a, b, c, d, k) {
        this.tri(a, b, c, k);
        this.tri(a, c, d, k);
      }
      geo() {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
        return g;
      }
    }
    const S = new Bag(),
      L = new Bag(),
      O = new Bag();
    const box = (B, x, y, z, w, h, d, c, t) => {
      const a = x - w / 2,
        b = x + w / 2,
        e = y - h / 2,
        f = y + h / 2,
        g = z - d / 2,
        i = z + d / 2;
      B.quad([b, e, g], [b, f, g], [b, f, i], [b, e, i], c);
      B.quad([a, e, g], [a, f, g], [a, f, i], [a, e, i], M(c, 0.68));
      B.quad([a, e, i], [b, e, i], [b, f, i], [a, f, i], M(c, 0.86));
      B.quad([a, e, g], [b, e, g], [b, f, g], [a, f, g], M(c, 0.94));
      B.quad([a, f, g], [b, f, g], [b, f, i], [a, f, i], t || M(c, 1.12));
    };
    const qx = (B, x, y, z, w, h, c) =>
      B.quad(
        [x, y - h / 2, z + w / 2],
        [x, y - h / 2, z - w / 2],
        [x, y + h / 2, z - w / 2],
        [x, y + h / 2, z + w / 2],
        c,
      );
    const qz = (B, x, y, z, w, h, c) =>
      B.quad(
        [x - w / 2, y - h / 2, z],
        [x + w / 2, y - h / 2, z],
        [x + w / 2, y + h / 2, z],
        [x - w / 2, y + h / 2, z],
        c,
      );
    const qy = (B, x, y, z, w, d, c) =>
      B.quad(
        [x - w / 2, y, z - d / 2],
        [x + w / 2, y, z - d / 2],
        [x + w / 2, y, z + d / 2],
        [x - w / 2, y, z + d / 2],
        c,
      );
    const cyl = (B, x, z, y0, y1, r0, r1, s, c, cap) => {
      for (let i = 0; i < s; i++) {
        const a = (i * TAU) / s,
          b = ((i + 1) * TAU) / s,
          ca = cos(a),
          sa = sin(a),
          cb = cos(b),
          sb = sin(b);
        B.quad(
          [x + r0 * ca, y0, z + r0 * sa],
          [x + r0 * cb, y0, z + r0 * sb],
          [x + r1 * cb, y1, z + r1 * sb],
          [x + r1 * ca, y1, z + r1 * sa],
          M(c, 0.75 + 0.32 * cos((a + b) / 2 - 0.9)),
        );
        if (cap && r1 > 1e-4)
          B.tri([x, y1, z], [x + r1 * ca, y1, z + r1 * sa], [x + r1 * cb, y1, z + r1 * sb], M(c, 1.14));
      }
    };
    const gem = (B, x, y, z, r, h, s, c) => {
      cyl(B, x, z, y - h / 2, y, 0, r, s, c, 0);
      cyl(B, x, z, y, y + h / 2, r, 0, s, c, 0);
    };
    const hl = (x, y, z, r, c) => {
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12,
          b = ((i + 1) * TAU) / 12;
        O.p.push(x, y, z, x, y + r * cos(a), z + r * sin(a), x, y + r * cos(b), z + r * sin(b));
        O.c.push(...c, 0, 0, 0, 0, 0, 0);
      }
    };
    const STONE = C(0x394458),
      STONE2 = C(0x4b596f),
      WOOD = C(0x2a1a12),
      RED = C(0x823022),
      PLASTER = C(0xa08b6c),
      GOLD = C(0xe2a845),
      GOLD2 = C(0xffd36e),
      GOLD3 = C(0x9b6426),
      FASCIA = C(0xa37a4e),
      TILE_A = C(0x182334),
      TILE_B = C(0x24344b),
      RIDGE = C(0x466182),
      AMBER = [C(0xffb44f), C(0xffd27a), C(0xff9f3d), C(0xe8ab5e)],
      H_WIN = [0.24, 0.11, 0.028],
      H_HOUSE = [0.15, 0.065, 0.016],
      H_BELL = [0.35, 0.18, 0.05],
      H_LAMP = [0.4, 0.21, 0.055];
    box(S, X, -18, Z, 8.8, 28, 9.8, C(0x0b1626), C(0x101d30));
    box(S, X, -4.06, Z, 9, 0.12, 10, C(0x152235), C(0x1b2638));
    for (let k = 0; k < 8; k++) box(S, X, -28.525 + 3.35 * k, Z, 8.9, 0.055, 9.9, C(0x1a2a40));
    for (const a of [-1, 1])
      for (const b of [-1, 1]) box(S, X + a * 4.42, -18, Z + b * 4.92, 0.15, 28, 0.15, C(0x1a2c44));
    const g1 = C(0x0c1f33),
      g2 = C(0x16324b),
      a1 = C(0xffb14e),
      a2 = C(0xffd58a),
      cy = C(0x3aa3bd);
    for (let f = 0; f < 4; f++)
      for (let k = 0; k < 8; k++)
        for (let j = 0; j < 6; j++) {
          const y = -30.2 + 3.35 * k,
            u = (j - 2.5) * 1.35,
            s = (k * 7 + j * 5 + f * 11) % 19,
            c = s == 0 ? a1 : s == 7 ? a2 : s == 3 ? cy : s == 12 ? g2 : g1,
            x = f == 0 ? X + 4.415 : f == 2 ? X - 4.415 : X + u,
            z = f == 1 ? Z + 4.915 : f == 3 ? Z - 4.915 : Z + u;
          if (f == 0 || f == 2) qx(L, x, y, z, 0.7, 1.35, c);
          else qz(L, x, y, z, 0.7, 1.35, c);
        }
    const D0 = C(0x1d293b),
      D1 = C(0x182335),
      PS0 = C(0x3a475a),
      PS1 = C(0x313d4f),
      PAR = C(0x2c394d);
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 10; j++) {
        const x = X - 4 + i,
          z = Z - 4.5 + j;
        qy(
          S,
          x,
          R + 0.004,
          z,
          0.98,
          0.98,
          M((i + j) & 1 ? D0 : D1, 0.82 + 0.28 * Math.max(0, 1 - hyp(x - X, z - Z) / 6)),
        );
      }
    box(S, X + 4.44, R + 0.05, Z, 0.12, 0.14, 10, PAR, STONE2);
    box(S, X - 4.44, R + 0.05, Z, 0.12, 0.14, 10, PAR, STONE2);
    box(S, X, R + 0.05, Z + 4.44, 8.76, 0.14, 0.12, PAR, STONE2);
    box(S, X, R + 0.05, Z - 4.44, 8.76, 0.14, 0.12, PAR, STONE2);
    for (let k = 0; k < 5; k++) qy(S, X + 2.06 + 0.45 * k, R + 0.009, Z, 0.39, 0.62, k & 1 ? PS0 : PS1);
    const P0 = R + 0.16;
    box(S, X, R + 0.08, Z, 2.6, 0.16, 2.6, STONE, STONE2);
    for (let k = 0; k < 3; k++)
      box(S, X + 1.58 - 0.12 * k, R + ((k + 1) * 0.16) / 6, Z, 0.3, ((k + 1) * 0.16) / 3, 0.68, STONE, STONE2);
    // Five diminishing timber storeys. Each upper floor rests on the ridge below.
    const tiers = [
        { b: 0.79, y0: P0, y1: -3.31, w: 1.78, u: 0.64, e: -3.35, rh: 0.4, lf: 0.142 },
        { b: 0.64, y0: -3.01, y1: -2.52, w: 1.56, u: 0.54, e: -2.56, rh: 0.38, lf: 0.134 },
        { b: 0.54, y0: -2.23, y1: -1.78, w: 1.37, u: 0.46, e: -1.82, rh: 0.37, lf: 0.125 },
        { b: 0.46, y0: -1.5, y1: -1.06, w: 1.18, u: 0.39, e: -1.1, rh: 0.34, lf: 0.118 },
        { b: 0.39, y0: -0.81, y1: -0.42, w: 0.99, u: 0.13, e: -0.46, rh: 0.49, lf: 0.11 },
      ],
      dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ],
      TS = [0, 0.12, 0.32, 0.58, 0.82, 1];
    for (let ti = 0; ti < tiers.length; ti++) {
      const q = tiers[ti],
        b = q.b,
        h = q.y1 - q.y0,
        my = (q.y0 + q.y1) / 2;
      box(S, X, my, Z, 2 * b, h, 2 * b, PLASTER);
      for (const a of [-1, 1])
        for (const d of [-1, 1])
          box(S, X + a * (b - 0.02), my, Z + d * (b - 0.02), 0.075, h + 0.02, 0.075, RED);
      box(S, X, q.y1 - 0.035, Z, 2 * b + 0.07, 0.06, 2 * b + 0.07, WOOD);
      box(S, X, q.y1 - 0.085, Z, 2 * b + 0.045, 0.028, 2 * b + 0.045, RED);
      const wy = q.y0 + h * 0.33,
        wh = h * 0.32,
        ww = b * 0.24,
        off = b * 0.6;
      for (let f = 0; f < 4; f++) {
        const dx = dirs[f][0],
          dz = dirs[f][1];
        for (const sd of [-1, 1]) {
          const lx = dx ? X + dx * (b + 0.012) : X + sd * off,
            lz = dz ? Z + dz * (b + 0.012) : Z + sd * off,
            c = AMBER[(ti + f + (sd > 0 ? 1 : 0)) % 4];
          if (dx) qx(L, lx, wy, lz, ww, wh, c);
          else qz(L, lx, wy, lz, ww, wh, c);
          hl(lx, wy, lz, 0.28, H_WIN);
        }
      }
      if (ti) {
        const rb = b + 0.12,
          py = q.y0 + 0.145;
        box(S, X, q.y0, Z, 2 * (b + 0.13), 0.04, 2 * (b + 0.13), WOOD);
        for (const s of [-1, 1]) {
          box(S, X, py, Z + s * rb, 2 * rb + 0.05, 0.03, 0.035, RED);
          box(S, X + s * rb, py, Z, 0.035, 0.03, 2 * rb + 0.05, RED);
        }
        for (const a of [-1, 1])
          for (const d of [-1, 1]) box(S, X + a * rb, q.y0 + 0.075, Z + d * rb, 0.04, 0.13, 0.04, RED);
      }
      const w = q.w,
        u = q.u,
        e = q.e,
        rh = q.rh,
        lf = q.lf,
        rp = (f, t, s, ex) => {
          const a = w + (u - w) * t;
          return [
            X + (f == 0 ? a : f == 2 ? -a : s * a),
            e + rh * Math.pow(t, 1.65) + lf * (1 - t) * (1 - t) * s * s * s * s + ex,
            Z + (f == 1 ? a : f == 3 ? -a : s * a),
          ];
        };
      for (let f = 0; f < 4; f++) {
        for (let i = 0; i < 16; i++) {
          const s0 = -1 + i / 8,
            s1 = s0 + 0.125,
            rd = i == 0 || i == 15,
            ex = rd ? 0.016 : 0;
          for (let r = 0; r < 5; r++) {
            const t0 = TS[r],
              t1 = TS[r + 1];
            S.quad(
              rp(f, t0, s0, ex * (1 - t0)),
              rp(f, t0, s1, ex * (1 - t0)),
              rp(f, t1, s1, ex * (1 - t1)),
              rp(f, t1, s0, ex * (1 - t1)),
              M(rd ? RIDGE : i & 1 ? TILE_B : TILE_A, (0.82 + 0.3 * t0) * (r == 0 ? 1.12 : 1)),
            );
          }
          const a0 = rp(f, 0, s0, 0),
            b0 = rp(f, 0, s1, 0);
          S.quad(
            a0,
            b0,
            [b0[0], b0[1] - 0.075, b0[2]],
            [a0[0], a0[1] - 0.075, a0[2]],
            M(FASCIA, i & 1 ? 0.9 : 1.02),
          );
        }
      }
      for (const a of [-1, 1])
        for (const d of [-1, 1]) {
          const bx = X + a * w,
            bz = Z + d * w,
            by = e + lf - 0.09;
          gem(L, bx, by, bz, 0.036, 0.09, 4, GOLD);
          hl(bx, by, bz, 0.24, H_BELL);
        }
    }
    const apex = tiers[4].e + tiers[4].rh,
      DG = Math.SQRT1_2;
    cyl(L, X, Z, apex, apex + 0.075, 0.2, 0.16, 8, GOLD3, 1);
    cyl(L, X, Z, apex + 0.065, apex + 0.16, 0.16, 0.07, 8, GOLD, 1);
    cyl(L, X, Z, apex + 0.1, 1.82, 0.024, 0.018, 6, GOLD3, 0);
    for (let i = 0; i < 9; i++) {
      const y = 0.29 + i * 0.094,
        r = 0.132 - i * 0.0058;
      cyl(L, X, Z, y - 0.01, y + 0.01, r, r, 8, i & 1 ? GOLD2 : GOLD, 1);
    }
    gem(L, X, 1.44, Z, 0.085, 0.5, 8, GOLD);
    for (const a of [-1, 1])
      for (const d of [-1, 1]) {
        const dx = a * DG,
          dz = d * DG;
        L.tri(
          [X + dx * 0.03, 1.19, Z + dz * 0.03],
          [X + dx * 0.17, 1.4, Z + dz * 0.17],
          [X + dx * 0.045, 1.43, Z + dz * 0.045],
          GOLD2,
        );
        L.tri(
          [X + dx * 0.045, 1.39, Z + dz * 0.045],
          [X + dx * 0.125, 1.53, Z + dz * 0.125],
          [X + dx * 0.03, 1.63, Z + dz * 0.03],
          GOLD,
        );
      }
    cyl(L, X, Z, 1.67, 1.74, 0.03, 0.075, 8, GOLD3, 1);
    gem(L, X, 1.87, Z, 0.062, 0.26, 8, GOLD2);
    hl(X, 1.48, Z, 0.9, [0.4, 0.23, 0.07]);
    hl(X, 1.87, Z, 0.4, [0.5, 0.3, 0.1]);
    for (const dz of [-0.86, 0.86]) {
      const x = X + 2.1,
        z = Z + dz;
      box(S, x, R + 0.28, z, 0.06, 0.56, 0.06, WOOD);
      box(S, x, R + 0.03, z, 0.22, 0.06, 0.22, STONE, STONE2);
      box(L, x, R + 0.63, z, 0.22, 0.22, 0.22, AMBER[1]);
      cyl(S, x, z, R + 0.74, R + 0.82, 0.19, 0.03, 4, WOOD, 1);
      hl(x, R + 0.63, z, 0.46, H_LAMP);
    }
    const roofA = C(0x1a2739),
      roofB = C(0x263850),
      ridgeC = C(0x405a7a),
      darkW = C(0x1d120c),
      postC = C(0x2b1a12),
      gab = C(0x22150f),
      baseC = C(0x2c3647),
      walls = [C(0x3a2619), C(0x442b1b), C(0x322016)],
      QS = [0, 0.5, 1];
    const H = (dx, dz, w, d, ht, rx, ci) => {
      const cx = X + dx,
        cz = Z + dz,
        base = R + 0.08,
        eave = base + ht,
        rh = Math.min(w, d) * 0.32,
        uw = (rx ? w : d) / 2,
        vw = (rx ? d : w) / 2,
        uh = uw + 0.13,
        vh = vw + 0.13,
        ridge = eave + rh,
        ry = (q) => eave + rh * (0.72 * q + 0.28 * q * q);
      box(S, cx, R + 0.04, cz, w + 0.08, 0.08, d + 0.08, baseC, STONE);
      box(S, cx, base + ht / 2, cz, w, ht, d, walls[ci % 3]);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          box(S, cx + a * (w / 2 - 0.004), base + ht / 2, cz + b * (d / 2 - 0.004), 0.062, ht, 0.062, postC);
      box(S, cx, eave - 0.03, cz, w + 0.035, 0.055, d + 0.035, darkW);
      const at = (u, v, y) => (rx ? [cx + u, y, cz + v] : [cx + v, y, cz + u]);
      for (const sg of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const u0 = -uh + (uh * i) / 2,
            u1 = -uh + (uh * (i + 1)) / 2,
            col = i & 1 ? roofA : roofB;
          for (let r = 0; r < 2; r++) {
            const q0 = QS[r],
              q1 = QS[r + 1],
              y0 = ry(q0),
              y1 = ry(q1),
              v0 = sg * vh * (1 - q0),
              v1 = sg * vh * (1 - q1);
            S.quad(at(u0, v0, y0), at(u1, v0, y0), at(u1, v1, y1), at(u0, v1, y1), M(col, 0.82 + 0.28 * q0));
          }
        }
      for (const su of [-1, 1]) {
        const yw = ry(1 - vw / vh);
        S.tri(at(su * uw, -vw, yw), at(su * uw, vw, yw), at(su * uw, 0, ridge), gab);
      }
      if (rx) box(S, cx, ridge + 0.025, cz, 2 * uh + 0.04, 0.055, 0.075, ridgeC);
      else box(S, cx, ridge + 0.025, cz, 0.075, 0.055, 2 * uh + 0.04, ridgeC);
      const wy = base + ht * 0.63,
        hh = ht * 0.34,
        wwx = Math.min(0.38, d * 0.34),
        wwz = Math.min(0.38, w * 0.34);
      const pl = [
        [cx + w / 2 + 0.012, wy, cz, wwx],
        [cx - w / 2 - 0.012, wy, cz, wwx],
        [cx, wy, cz + d / 2 + 0.012, wwz],
        [cx, wy, cz - d / 2 - 0.012, wwz],
      ];
      for (let f = 0; f < 4; f++) {
        const p = pl[f],
          col = AMBER[(ci + f) % 4];
        if (f < 2) qx(L, p[0], p[1], p[2], p[3], hh, col);
        else qz(L, p[0], p[1], p[2], p[3], hh, col);
        hl(p[0], p[1], p[2], 0.3, H_HOUSE);
      }
    };
    [
      [-1.7, 4.05, 1.55, 0.95, 0.58, 1],
      [0.1, 4.1, 1.35, 0.9, 0.55, 1],
      [3.4, 3.8, 1.5, 1.1, 0.57, 1],
      [3.65, 1.85, 1.2, 1.5, 0.72, 0],
      [3.65, -1.9, 1.2, 1.5, 0.68, 0],
      [1.65, -4.05, 1.45, 0.95, 0.62, 1],
      [-0.1, -4.1, 1.4, 0.9, 0.56, 1],
      [-3.6, 1.75, 1.15, 1.55, 0.63, 0],
      [-3.6, -1.75, 1.15, 1.55, 0.66, 0],
      [-3.5, -3.85, 1.6, 1.05, 0.6, 1],
    ].forEach((h, i) => H(...h, i));
    const g = new T.Group();
    g.name = 'cyber-room-district';
    const M0 = { vertexColors: true, side: T.DoubleSide },
      NM = (b, o) => new T.Mesh(b.geo(), new T.MeshBasicMaterial({ ...M0, ...o }));
    g.add(
      NM(S, {}),
      NM(L, { toneMapped: false }),
      NM(O, {
        toneMapped: false,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        blending: T.AdditiveBlending,
        fog: false,
      }),
    );
    if (!scene.fog) scene.fog = new T.FogExp2(0x091627, 0.009);
    scene.add(g);
    return g;
  };
})();
