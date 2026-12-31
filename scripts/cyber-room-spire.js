(function () {
  var P = (window.CyberRoomParts = window.CyberRoomParts || {});
  P.spire = function ({ T, scene, skyGlass }) {
    const G = new T.Group();
    G.name = 'Shibuya spire';
    G.position.set(14, 0, -46);
    scene.add(G);
    const PI = Math.PI,
      R8 = PI / 8,
      R = -R8,
      Q = PI / 4,
      TU = 3.6,
      TV = 6;
    const F = {
      a: [0.48, 0.55, 0.76],
      b: [0.78, 0.86, 1],
      c: [0.96, 0.99, 1],
      d: [0.54, 0.62, 0.84],
      e: [0.68, 0.8, 1],
    };
    const K1 = [0.83, 0.9, 1],
      K2 = [0.88, 0.93, 1],
      K3 = [0.93, 0.97, 1],
      K4 = [0.96, 0.98, 1],
      DC = [0.28, 0.37, 0.58];
    const ST = [0.04, 0.065, 0.11],
      ST2 = [0.08, 0.12, 0.19],
      STF = [0.14, 0.2, 0.31],
      STL = [0.1, 0.15, 0.24],
      STD = [0.055, 0.08, 0.13];
    const W1 = [0.95, 0.97, 1],
      W2 = [0.72, 0.86, 1],
      W3 = [0.85, 0.92, 1],
      C4 = [
        [-1, 1],
        [1, 1],
        [-1, -1],
        [1, -1],
      ];
    function bt() {
      const p = [],
        u = [],
        k = [];
      return {
        p,
        u,
        k,
        q(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u0, v0, u1, v1, c) {
          p.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz);
          u.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
          for (let i = 0; i < 6; i++) k.push(c[0], c[1], c[2]);
        },
        go() {
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
          g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
          g.setAttribute('color', new T.Float32BufferAttribute(k, 3));
          return g;
        },
      };
    }
    function gb(B, x, y, z, w, h, d, t) {
      const x0 = x - w / 2,
        x1 = x + w / 2,
        z0 = z - d / 2,
        z1 = z + d / 2,
        y1 = y + h,
        U = w / TU,
        D = d / TU,
        V = h / TV,
        m = (a) => [a[0] * t[0], a[1] * t[1], a[2] * t[2]];
      B.q(x1, y, z1, x1, y, z0, x1, y1, z0, x1, y1, z1, 0, 0, D, V, m(F.a));
      B.q(x0, y, z0, x0, y, z1, x0, y1, z1, x0, y1, z0, 0, 0, D, V, m(F.b));
      B.q(x0, y, z1, x1, y, z1, x1, y1, z1, x0, y1, z1, 0, 0, U, V, m(F.c));
      B.q(x1, y, z0, x0, y, z0, x0, y1, z0, x1, y1, z0, 0, 0, U, V, m(F.d));
      B.q(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, 0, 0, U, D, m(F.e));
    }
    function sb(B, x, y, z, w, h, d, c) {
      const x0 = x - w / 2,
        x1 = x + w / 2,
        z0 = z - d / 2,
        z1 = z + d / 2,
        y1 = y + h;
      B.q(x1, y, z1, x1, y, z0, x1, y1, z0, x1, y1, z1, 0, 0, 1, 1, c);
      B.q(x0, y, z0, x0, y, z1, x0, y1, z1, x0, y1, z0, 0, 0, 1, 1, c);
      B.q(x0, y, z1, x1, y, z1, x1, y1, z1, x0, y1, z1, 0, 0, 1, 1, c);
      B.q(x1, y, z0, x0, y, z0, x0, y1, z0, x1, y1, z0, 0, 0, 1, 1, c);
      B.q(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, 0, 0, 1, 1, c);
    }
    function pr(B, cx, y0, cz, r0, r1, h, n, rot, c, g = 0, cap = 0, alt = 0) {
      const y1 = y0 + h,
        st = (PI * 2) / n;
      for (let i = 0; i < n; i++) {
        const a0 = rot + i * st,
          a1 = a0 + st,
          am = (a0 + a1) / 2,
          s0 = Math.sin(a0),
          c0 = Math.cos(a0),
          s1 = Math.sin(a1),
          c1 = Math.cos(a1);
        let cc = c,
          u1 = 1,
          v1 = 1;
        if (g) {
          let k = 0.5 + 0.5 * Math.max(0, -0.45 * Math.sin(am) + 0.89 * Math.cos(am));
          if (alt) k *= i % 2 ? 0.91 : 1.05;
          cc = [c[0] * k, c[1] * k, c[2] * k];
          u1 = (Math.sin(PI / n) * (r0 + r1)) / TU;
          v1 = h / TV;
        }
        B.q(
          cx + r0 * s0,
          y0,
          cz + r0 * c0,
          cx + r0 * s1,
          y0,
          cz + r0 * c1,
          cx + r1 * s1,
          y1,
          cz + r1 * c1,
          cx + r1 * s0,
          y1,
          cz + r1 * c0,
          0,
          0,
          u1,
          v1,
          cc,
        );
        if (cap)
          B.q(
            cx,
            y1,
            cz,
            cx + r1 * s0,
            y1,
            cz + r1 * c0,
            cx + r1 * s1,
            y1,
            cz + r1 * c1,
            cx,
            y1,
            cz,
            0,
            0,
            1,
            1,
            cap,
          );
      }
    }
    function rg(B, y, ri, ro, n, c) {
      for (let i = 0; i < n; i++) {
        const a0 = (i * PI * 2) / n,
          a1 = a0 + (PI * 2) / n,
          s0 = Math.sin(a0),
          c0 = Math.cos(a0),
          s1 = Math.sin(a1),
          c1 = Math.cos(a1);
        B.q(ri * s0, y, ri * c0, ro * s0, y, ro * c0, ro * s1, y, ro * c1, ri * s1, y, ri * c1, 0, 0, 1, 1, c);
      }
    }
    function br(B, ax, ay, az, bx, by, bz, w, c) {
      let tx = bx - ax,
        ty = by - ay,
        tz = bz - az,
        l = Math.hypot(tx, ty, tz);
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
      l = Math.hypot(ux, uy, uz);
      ux = ((ux / l) * w) / 2;
      uy = ((uy / l) * w) / 2;
      uz = ((uz / l) * w) / 2;
      const vx = ty * uz - tz * uy,
        vy = tz * ux - tx * uz,
        vz = tx * uy - ty * ux,
        A = [],
        C = [];
      for (const [p, q] of [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ]) {
        A.push([ax + p * ux + q * vx, ay + p * uy + q * vy, az + p * uz + q * vz]);
        C.push([bx + p * ux + q * vx, by + p * uy + q * vy, bz + p * uz + q * vz]);
      }
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4,
          a = A[i],
          b = A[j],
          d = C[j],
          e = C[i];
        B.q(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2], e[0], e[1], e[2], 0, 0, 1, 1, c);
      }
    }
    function bd(B, x, z, w, d, y, h, c) {
      const o = 0.03,
        t = 0.035;
      sb(B, x, y, z + d / 2 + o + t / 2, w + 2 * (o + t), h, t, c);
      sb(B, x, y, z - d / 2 - o - t / 2, w + 2 * (o + t), h, t, c);
      sb(B, x + w / 2 + o + t / 2, y, z, t, h, d + 2 * o, c);
      sb(B, x - w / 2 - o - t / 2, y, z, t, h, d + 2 * o, c);
    }
    const Bg = bt(),
      Bm = bt(),
      Be = bt();
    pr(Bg, 0, -30, 0, 4.02, 3.92, 6, 8, R, K1, 1, DC);
    pr(Bg, 0, -24, 0, 3.36, 3.25, 6, 8, R, K2, 1, DC);
    gb(Bg, 0, -18, 0, 4.2, 12, 4.2, K1);
    const bays = [
      [0, 2.31, 1.5, 0.62],
      [0, -2.31, 1.5, 0.62],
      [2.31, 0, 0.62, 1.5],
      [-2.31, 0, 0.62, 1.5],
    ];
    bays.forEach((b) => {
      gb(Bg, b[0], -18, b[1], b[2], 9.1, b[3], K2);
      pr(Bg, b[0], -8.9, b[1], 0.56, 0.035, 1.6, 4, Q, K4, 1, DC, 1);
    });
    gb(Bg, 0, -6, 0, 3.2, 6, 3.2, K2);
    gb(Bg, 0, 0, 0, 2.56, 6, 2.56, K3);
    gb(Bg, 0, 6, 0, 2.02, 6, 2.02, K3);
    pr(Bg, 0, 12, 0, 1.3, 0.94, 1.45, 8, R, K3, 1, DC, 1);
    pr(Bg, 0, 13.45, 0, 0.82, 0.5, 1.25, 8, R, K4, 1, DC, 1);
    pr(Bg, 0, 14.7, 0, 0.44, 0.11, 0.95, 8, R, K4, 1, DC, 1);
    C4.forEach(([sx, sz]) => pr(Bg, sx * 0.86, 12, sz * 0.86, 0.36, 0.03, 1.9, 4, Q, K4, 1, DC, 1));
    const wg = new T.BoxGeometry(1, 6, 1),
      wu = wg.attributes.uv;
    for (let i = 0; i < wu.count; i++) wu.setX(i, wu.getX(i) * 0.34);
    wu.needsUpdate = true;
    const FV = [
        [0.48, 0.55, 0.76],
        [0.78, 0.86, 1],
        [0.68, 0.8, 1],
        [0.4, 0.48, 0.7],
        [0.96, 0.99, 1],
        [0.54, 0.62, 0.84],
      ],
      wk = [];
    FV.forEach((t) => {
      for (let i = 0; i < 4; i++) wk.push(...t);
    });
    wg.setAttribute('color', new T.Float32BufferAttribute(wk, 3));
    const WC = [0xb4cffc, 0x98b6f8, 0x8ca8ef, 0x7d98e2].map((h) => new T.Color(h)),
      WH = new T.Color(0xffffff);
    const wt = [
        [-18, 1.86, 1.5],
        [-12, 1.86, 1.5],
        [-6, 1.42, 1.16],
        [0, 1.12, 0.92],
        [6, 0.86, 0.7],
      ],
      wd = [];
    wt.forEach(([y, p, w], t) =>
      C4.forEach(([sx, sz], k) => wd.push([sx * p, y + 3, sz * p, w, WC[k].clone().lerp(WH, t * 0.045)])),
    );
    const dum = new T.Object3D();
    const wings = new T.InstancedMesh(
      wg,
      new T.MeshBasicMaterial({ map: skyGlass, vertexColors: true }),
      wd.length,
    );
    wd.forEach((d, i) => {
      dum.position.set(d[0], d[1], d[2]);
      dum.scale.set(d[3], 1, d[3]);
      dum.updateMatrix();
      wings.setMatrixAt(i, dum.matrix);
      wings.setColorAt(i, d[4]);
    });
    wings.instanceMatrix.needsUpdate = true;
    wings.instanceColor.needsUpdate = true;
    wings.frustumCulled = false;
    const beacons = [];
    [
      [-6, 2.36, 0.11],
      [0, 1.8, 0.095],
      [6, 1.42, 0.085],
      [12, 1.08, 0.075],
    ].forEach(([y, p, s]) => {
      for (const x of [-1, 1]) for (const z of [-1, 1]) beacons.push([x * p, y + 0.7 * s, z * p, s]);
    });
    C4.forEach(([x, z]) => beacons.push([x * 0.86, 13.93, z * 0.86, 0.062]));
    beacons.push([0, 17.76, 0, 0.095]);
    const lights = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }),
      beacons.length,
    );
    const RC = [0xff1a1a, 0xff3416, 0xff1028].map((h) => new T.Color(h));
    beacons.forEach((d, i) => {
      dum.position.set(d[0], d[1], d[2]);
      dum.scale.set(d[3], d[3], d[3]);
      dum.updateMatrix();
      lights.setMatrixAt(i, dum.matrix);
      lights.setColorAt(i, RC[i % 3]);
    });
    lights.instanceMatrix.needsUpdate = true;
    lights.instanceColor.needsUpdate = true;
    lights.frustumCulled = false;
    pr(Bm, 0, -30, 0, 4.07, 4.02, 0.35, 8, R, ST, 0, ST2);
    pr(Bm, 0, -24.16, 0, 4, 3.96, 0.24, 8, R, ST, 0, ST2);
    pr(Bm, 0, -18.16, 0, 3.45, 3.44, 0.2, 8, R, ST, 0, ST2);
    sb(Bm, 0, -6.05, 0, 3.42, 0.2, 3.42, ST2);
    sb(Bm, 0, -0.05, 0, 2.76, 0.18, 2.76, ST2);
    sb(Bm, 0, 5.95, 0, 2.2, 0.17, 2.2, ST2);
    pr(Bm, 0, 11.9, 0, 1.4, 1.34, 0.3, 8, R, ST, 0, ST2);
    const mt = [
      [-18, 12, 2.1, 0.94, 0.085, 0.055],
      [-6, 6, 1.6, 0.46, 0.072, 0.048],
      [0, 6, 1.28, 0.33, 0.066, 0.045],
      [6, 6, 1.01, 0.23, 0.056, 0.04],
    ];
    mt.forEach(([y, h, a, o, w, d]) => {
      for (const s of [-1, 1]) {
        sb(Bm, s * o, y, a + d * 0.45, w, h, d, STF);
        sb(Bm, s * o, y, -a - d * 0.45, w, h, d, STD);
        sb(Bm, a + d * 0.45, y, s * o, d, h, w, STD);
        sb(Bm, -a - d * 0.45, y, s * o, d, h, w, STL);
      }
    });
    const cr = [
        [12, 1.3, 13.45, 0.94],
        [13.45, 0.94, 14.7, 0.5],
        [14.7, 0.5, 15.65, 0.11],
      ],
      cg = [
        [0.08, 0.7, 1],
        [0.16, 0.8, 1],
        [0.45, 0.92, 1],
      ];
    for (let i = 0; i < 8; i++) {
      const a = R + (i * PI) / 4,
        s = Math.sin(a),
        c = Math.cos(a);
      for (let j = 0; j < 3; j++) {
        const [y0, r0, y1, r1] = cr[j];
        br(Bm, r0 * s, y0, r0 * c, r1 * s, y1, r1 * c, 0.075, ST2);
        br(
          Be,
          (r0 + 0.045) * s,
          y0 + 0.02,
          (r0 + 0.045) * c,
          (r1 + 0.045) * s,
          y1,
          (r1 + 0.045) * c,
          0.036,
          cg[j],
        );
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = R + (i * PI) / 4,
        s = Math.sin(a),
        c = Math.cos(a);
      br(Be, 4.02 * s, -29.95, 4.02 * c, 3.93 * s, -24.04, 3.93 * c, 0.055, [0.07, 0.62, 0.95]);
      br(Be, 3.36 * s, -23.98, 3.36 * c, 3.25 * s, -18.22, 3.25 * c, 0.05, [0.1, 0.76, 1]);
    }
    for (const s of [-1, 1])
      for (const k of [-1, 1]) {
        br(Be, k * 0.75, -18, s * 2.62, k * 0.75, -9.02, s * 2.62, 0.044, [0.06, 0.62, 0.94]);
        br(Be, s * 2.62, -18, k * 0.75, s * 2.62, -9.02, k * 0.75, 0.044, [0.06, 0.62, 0.94]);
      }
    const ct = [
      [2.61, -18, -6, 0.055, [0.07, 0.7, 1]],
      [2, -6, 0, 0.052, [0.08, 0.74, 1]],
      [1.58, 0, 6, 0.048, [0.11, 0.8, 1]],
      [1.21, 6, 12, 0.045, [0.14, 0.86, 1]],
      [1.115, 12.04, 13.83, 0.034, [0.22, 0.84, 1], 0.86],
    ];
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        for (const [r0, y0, y1, w, c, r1 = r0] of ct) br(Be, sx * r0, y0, sz * r0, sx * r1, y1, sz * r1, w, c);
    [
      [0, 2.31],
      [0, -2.31],
      [2.31, 0],
      [-2.31, 0],
    ].forEach(([x, z]) => sb(Be, x, -7.34, z, 0.075, 0.075, 0.075, [0.55, 0.95, 1]));
    rg(Be, -17.8, 3.3, 3.6, 64, [0.55, 0.93, 1]);
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      sb(
        Be,
        3.44 * Math.sin(a),
        -17.77,
        3.44 * Math.cos(a),
        0.07,
        0.035,
        0.07,
        i % 2 ? [0.78, 0.95, 1] : [1, 0.97, 0.9],
      );
    }
    pr(Be, 0, -27.35, 0, 4.012, 4.012, 0.065, 8, R, W2);
    pr(Be, 0, -25.06, 0, 3.975, 3.975, 0.05, 8, R, W3);
    pr(Be, 0, -21.25, 0, 3.348, 3.348, 0.065, 8, R, W1);
    pr(Be, 0, -19.4, 0, 3.313, 3.313, 0.05, 8, R, W2);
    const wb = [
      [-1.86, 1.86, 1.5, 1.5, -15.35, 0.06, 0],
      [1.86, 1.86, 1.5, 1.5, -12.45, 0.06, 1],
      [-1.86, -1.86, 1.5, 1.5, -16.25, 0.055, 1],
      [1.86, -1.86, 1.5, 1.5, -13.55, 0.055, 2],
      [-1.86, 1.86, 1.5, 1.5, -8.72, 0.06, 2],
      [1.86, 1.86, 1.5, 1.5, -8.72, 0.06, 0],
      [-1.86, -1.86, 1.5, 1.5, -10.85, 0.055, 0],
      [1.86, -1.86, 1.5, 1.5, -10.85, 0.055, 1],
      [0, 2.31, 1.5, 0.62, -16.1, 0.055, 1],
      [0, 2.31, 1.5, 0.62, -11.3, 0.06, 0],
      [0, -2.31, 1.5, 0.62, -15, 0.06, 2],
      [2.31, 0, 0.62, 1.5, -13, 0.055, 0],
      [2.31, 0, 0.62, 1.5, -16.7, 0.055, 2],
      [-2.31, 0, 0.62, 1.5, -12.4, 0.06, 1],
      [0, 0, 4.2, 4.2, -6.38, 0.06, 1],
      [0, 0, 3.2, 3.2, -0.42, 0.05, 2],
      [0, 0, 2.56, 2.56, 5.58, 0.05, 1],
      [0, 0, 2.02, 2.02, 11.55, 0.06, 0],
      [-1.42, 1.42, 1.16, 1.16, -4.35, 0.06, 0],
      [1.42, 1.42, 1.16, 1.16, -1.75, 0.055, 1],
      [-1.42, -1.42, 1.16, 1.16, -2.6, 0.055, 1],
      [1.42, -1.42, 1.16, 1.16, -4.85, 0.06, 2],
      [-1.12, 1.12, 0.92, 0.92, 2.1, 0.06, 0],
      [1.12, 1.12, 0.92, 0.92, 4.35, 0.055, 1],
      [-1.12, -1.12, 0.92, 0.92, 4.85, 0.055, 2],
      [1.12, -1.12, 0.92, 0.92, 1.55, 0.06, 1],
      [-0.86, 0.86, 0.7, 0.7, 7.65, 0.06, 0],
      [0.86, 0.86, 0.7, 0.7, 10.1, 0.055, 1],
      [-0.86, -0.86, 0.7, 0.7, 8.95, 0.055, 1],
      [0.86, -0.86, 0.7, 0.7, 10.95, 0.06, 0],
    ];
    wb.forEach((a) => bd(Be, a[0], a[1], a[2], a[3], a[4], a[5], [W1, W2, W3][a[6]]));
    pr(Be, 0, 15.6, 0, 0.23, 0.14, 0.24, 8, R, [0.08, 0.2, 0.34], 0, [0.55, 0.75, 0.95]);
    pr(Be, 0, 16.54, 0, 0.13, 0.125, 0.1, 8, R, [0.32, 0.62, 0.86], 0, [0.65, 0.86, 1]);
    pr(Be, 0, 17.26, 0, 0.09, 0.082, 0.07, 8, R, [0.56, 0.82, 1], 0, [0.9, 0.97, 1]);
    pr(Be, 0, 17.62, 0, 0.062, 0.05, 0.055, 8, R, [0.75, 0.92, 1]);
    br(Be, 0, 15.8, 0, 0, 16.58, 0, 0.105, [0.06, 0.17, 0.3]);
    br(Be, 0, 16.58, 0, 0, 17.32, 0, 0.072, [0.3, 0.64, 0.9]);
    br(Be, 0, 17.32, 0, 0, 17.72, 0, 0.044, [0.75, 0.92, 1]);
    br(Be, 0, 17.66, 0, 0, 18, 0, 0.024, [0.88, 0.97, 1]);
    const mk = (g, m) => {
      G.add(new T.Mesh(g.go(), m));
    };
    mk(Bg, new T.MeshBasicMaterial({ map: skyGlass, vertexColors: true }));
    mk(Bm, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
    mk(
      Be,
      new T.MeshBasicMaterial({
        color: new T.Color(0.78, 1.34, 1.85),
        vertexColors: true,
        side: T.DoubleSide,
        toneMapped: false,
      }),
    );
    G.add(wings, lights);
    const halo = new T.Mesh(
      new T.TorusGeometry(3.45, 0.15, 8, 80),
      new T.MeshBasicMaterial({
        color: 0x49e6ff,
        transparent: true,
        opacity: 0.4,
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    );
    halo.rotation.x = PI / 2;
    halo.position.y = -17.95;
    G.add(halo);
  };
})();
