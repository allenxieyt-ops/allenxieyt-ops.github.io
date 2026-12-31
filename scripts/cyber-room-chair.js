/* Quiet Garden — hero ergonomic swivel chair.
 * Registers window.CyberRoomParts.chair(T, chairGrp).
 * Local frame: faces -Z, backrest on +Z; seat top ~0.46 m; total height 1.15 m incl. headrest.
 * All parts are baked into 6 merged draw calls: metal, polymer, rubber, fabric, soft pads, mesh. */
(function () {
  'use strict';

  window.CyberRoomParts = window.CyberRoomParts || {};

  window.CyberRoomParts.chair = function (T, chairGrp) {
    const PI = Math.PI;

    // ---------- geometry helpers ----------
    const at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
    const put = (list, geo, mat) => {
      if (mat) geo.applyMatrix4(mat);
      list.push(geo);
      return geo;
    };

    // Rebuild area-weighted, position-welded normals on non-indexed extrusions (plush shading).
    function soften(g) {
      const p = g.attributes.position,
        n = g.attributes.normal,
        count = p.count;
      const shared = new Map(),
        ids = new Array(count);
      for (let i = 0; i < count; i++) {
        const k =
          Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4);
        ids[i] = k;
        if (!shared.has(k)) shared.set(k, [0, 0, 0]);
      }
      const a = new T.Vector3(),
        b = new T.Vector3(),
        c = new T.Vector3(),
        ab = new T.Vector3(),
        ac = new T.Vector3(),
        fn = new T.Vector3();
      for (let i = 0; i < count; i += 3) {
        a.fromBufferAttribute(p, i);
        b.fromBufferAttribute(p, i + 1);
        c.fromBufferAttribute(p, i + 2);
        fn.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
        for (let k = 0; k < 3; k++) {
          const s = shared.get(ids[i + k]);
          s[0] += fn.x;
          s[1] += fn.y;
          s[2] += fn.z;
        }
      }
      for (let i = 0; i < count; i++) {
        const s = shared.get(ids[i]),
          l = Math.hypot(s[0], s[1], s[2]) || 1;
        n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l);
      }
      n.needsUpdate = true;
      return g;
    }

    // Rounded box: beveled extrusion of a rounded rectangle (x = w, y = h, z = d), centered.
    function rbox(w, h, d, r, seg) {
      seg = seg || 3;
      r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
      const sw = w - 2 * r,
        sd = d - 2 * r;
      const cr = Math.min(r, sw / 2 - 0.0005, sd / 2 - 0.0005);
      const x0 = -sw / 2,
        y0 = -sd / 2,
        x1 = sw / 2,
        y1 = sd / 2;
      const sh = new T.Shape();
      sh.moveTo(x0 + cr, y0);
      sh.lineTo(x1 - cr, y0);
      sh.quadraticCurveTo(x1, y0, x1, y0 + cr);
      sh.lineTo(x1, y1 - cr);
      sh.quadraticCurveTo(x1, y1, x1 - cr, y1);
      sh.lineTo(x0 + cr, y1);
      sh.quadraticCurveTo(x0, y1, x0, y1 - cr);
      sh.lineTo(x0, y0 + cr);
      sh.quadraticCurveTo(x0, y0, x0 + cr, y0);
      const g = new T.ExtrudeGeometry(sh, {
        depth: Math.max(0.002, h - 2 * r),
        bevelEnabled: true,
        bevelThickness: r,
        bevelSize: r,
        bevelSegments: seg,
        curveSegments: seg,
        steps: 1,
      });
      g.rotateX(-PI / 2);
      g.center();
      return soften(g);
    }

    // Concatenate geometries into one non-indexed position/normal/uv buffer.
    function merge(list) {
      const pos = [],
        nor = [],
        uv = [];
      for (let g of list) {
        if (g.index) g = g.toNonIndexed();
        const p = g.attributes.position,
          n = g.attributes.normal,
          u = g.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          pos.push(p.getX(i), p.getY(i), p.getZ(i));
          nor.push(n.getX(i), n.getY(i), n.getZ(i));
          if (u) uv.push(u.getX(i), u.getY(i));
          else uv.push(0, 0);
        }
      }
      const out = new T.BufferGeometry();
      out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      return out;
    }

    // ---------- standard materials & buckets (one merged mesh per bucket) ----------
    // Knit microtexture on the curved, UV-mapped back, thin enough for the window light to penetrate.
    const cloth = document.createElement('canvas');
    cloth.width = cloth.height = 512;
    const weave = cloth.getContext('2d');
    weave.fillStyle = '#12151a';
    weave.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 6)
      for (let x = 0; x < 512; x += 5) {
        weave.fillStyle = '#454953';
        weave.fillRect(x + (y % 12 ? 2 : 0), y, 2, 4);
        weave.fillStyle = '#08090d';
        weave.fillRect(x + (y % 12 ? 2 : 0), y + 1, 1, 2);
      }
    const knit = new T.CanvasTexture(cloth);
    knit.colorSpace = T.SRGBColorSpace;
    knit.anisotropy = 4;
    const mat = {
      metal: new T.MeshStandardMaterial({ color: 0x525961, metalness: 0.75, roughness: 0.3 }),
      polymer: new T.MeshStandardMaterial({ color: 0x17191d, metalness: 0.28, roughness: 0.42 }),
      rubber: new T.MeshStandardMaterial({ color: 0x0b0c0f, metalness: 0.02, roughness: 0.9 }),
      fabric: new T.MeshStandardMaterial({ color: 0x14161a, metalness: 0.04, roughness: 0.94 }),
      soft: new T.MeshStandardMaterial({
        color: 0x1a1c20,
        metalness: 0.06,
        roughness: 0.7,
        side: T.DoubleSide,
      }),
      mesh: new T.MeshStandardMaterial({
        map: knit,
        metalness: 0.12,
        roughness: 0.74,
        transparent: true,
        opacity: 0.948,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    };
    const metal = [],
      polymer = [],
      rubber = [],
      fabric = [],
      soft = [],
      mesh = [];

    // ============================================================
    // 1. Five-star base, twin-wheel casters, gas lift, tilt mechanism
    // ============================================================
    put(metal, new T.CylinderGeometry(0.048, 0.064, 0.066, 24), at(0, 0.108, 0));

    const A0 = PI / 5;
    for (let i = 0; i < 5; i++) {
      const a = A0 + (i * 2 * PI) / 5,
        sa = Math.sin(a),
        ca = Math.cos(a);

      // tapered two-piece spoke
      let sp = rbox(0.056, 0.042, 0.185, 0.017, 3);
      sp.rotateX(0.105);
      sp.rotateY(a);
      sp.translate(sa * 0.115, 0.103, ca * 0.115);
      metal.push(sp);
      sp = rbox(0.04, 0.034, 0.125, 0.016, 3);
      sp.rotateX(0.14);
      sp.rotateY(a);
      sp.translate(sa * 0.228, 0.09, ca * 0.228);
      metal.push(sp);

      // caster: twin rubber wheels, metal axle + stem, polymer hood
      const cx = sa * 0.268,
        cz = ca * 0.268;
      for (const side of [-1, 1]) {
        const w = new T.CylinderGeometry(0.033, 0.033, 0.017, 18);
        w.rotateZ(PI / 2);
        w.translate(side * 0.0115, 0, 0);
        w.rotateY(a);
        w.translate(cx, 0.033, cz);
        rubber.push(w);
      }
      const axle = new T.CylinderGeometry(0.0065, 0.0065, 0.058, 10);
      axle.rotateZ(PI / 2);
      axle.rotateY(a);
      axle.translate(cx, 0.033, cz);
      metal.push(axle);
      const stem = new T.CylinderGeometry(0.012, 0.012, 0.034, 10);
      stem.translate(cx, 0.08, cz);
      metal.push(stem);
      const hood = rbox(0.052, 0.038, 0.066, 0.017, 3);
      hood.translate(0, 0.064, 0);
      hood.rotateY(a);
      hood.translate(cx, 0, cz);
      polymer.push(hood);
    }

    // gas lift shroud, collar and chrome piston
    put(polymer, new T.CylinderGeometry(0.039, 0.045, 0.105, 20), at(0, 0.186, 0));
    put(polymer, new T.CylinderGeometry(0.043, 0.043, 0.016, 20), at(0, 0.236, 0));
    put(metal, new T.CylinderGeometry(0.032, 0.036, 0.022, 20), at(0, 0.247, 0));
    put(metal, new T.CylinderGeometry(0.021, 0.021, 0.125, 16), at(0, 0.285, 0));

    // tilt mechanism: alloy plate, polymer housing, side cheeks, tension knob, height lever
    put(metal, rbox(0.21, 0.024, 0.27, 0.012, 3), at(0, 0.338, 0.02));
    put(polymer, rbox(0.165, 0.058, 0.215, 0.024, 3), at(0, 0.365, 0.012));
    for (const s of [-1, 1]) put(metal, rbox(0.026, 0.052, 0.2, 0.011, 3), at(s * 0.098, 0.35, 0.02));
    put(polymer, new T.CylinderGeometry(0.036, 0.032, 0.034, 18), at(0, 0.308, -0.105));
    put(polymer, new T.CylinderGeometry(0.0385, 0.0385, 0.012, 18), at(0, 0.306, -0.105));
    let lever = rbox(0.108, 0.016, 0.034, 0.0075, 2);
    lever.rotateZ(-0.1);
    lever.translate(0.165, 0.352, -0.03);
    polymer.push(lever);
    put(polymer, rbox(0.036, 0.03, 0.052, 0.012, 3), at(0.214, 0.34, -0.03));

    // ============================================================
    // 2. Seat pan & contoured upholstered cushion (top ~0.46)
    // ============================================================
    put(polymer, rbox(0.43, 0.032, 0.41, 0.035, 3), at(0, 0.377, 0));
    put(fabric, rbox(0.46, 0.088, 0.45, 0.036, 4), at(0, 0.414, 0));
    const roll = rbox(0.43, 0.064, 0.085, 0.03, 4);
    roll.rotateX(-0.12);
    roll.translate(0, 0.424, -0.212);
    fabric.push(roll);
    for (const s of [-1, 1]) {
      const bol = rbox(0.056, 0.058, 0.31, 0.027, 3);
      bol.rotateZ(s * 0.12);
      bol.translate(s * 0.203, 0.433, 0.012);
      fabric.push(bol);
    }

    // ============================================================
    // 3. Armrests (forged uprights, alloy plates, soft-touch pads)
    // ============================================================
    for (const s of [-1, 1]) {
      let g = rbox(0.042, 0.32, 0.072, 0.017, 3);
      g.rotateZ(-s * 0.095);
      g.translate(s * 0.27, 0.535, 0.008);
      metal.push(g);
      g = rbox(0.118, 0.032, 0.062, 0.014, 3);
      g.translate(s * 0.205, 0.362, 0.008);
      metal.push(g);
      g = rbox(0.064, 0.024, 0.235, 0.01, 3);
      g.translate(s * 0.285, 0.672, -0.026);
      metal.push(g);
      g = rbox(0.08, 0.034, 0.3, 0.016, 4);
      g.translate(s * 0.285, 0.7, -0.026);
      soft.push(g);
    }

    // forged rear spine linking the tilt mechanism to the back frame
    const mainSpine = rbox(0.1, 0.268, 0.042, 0.017, 3);
    mainSpine.rotateX(0.36);
    mainSpine.translate(0, 0.468, 0.218);
    metal.push(mainSpine);

    // ============================================================
    // 4. Reclined backrest + lumbar pad + headrest (local tilted frame)
    // ============================================================
    const TILT = 0.1,
      BACK_Y = 0.56,
      BACK_Z = 0.245;
    const R = 0.4,
      HALF = 0.62,
      BACK_H = 0.474;
    const backMat = new T.Matrix4().makeRotationX(TILT).setPosition(0, BACK_Y, BACK_Z);

    // S-shaped vertical contour: forward lumbar bulge + slight shoulder scoop
    const contour = (y) => {
      const l = (y - 0.135) / 0.1,
        s = (y - 0.4) / 0.11;
      return -0.036 * Math.exp(-l * l) - 0.011 * Math.exp(-s * s);
    };
    // Barrel-shaped plan silhouette (narrower toward bottom and top edges)
    const edgeMain = (y) => HALF * (0.85 + 0.15 * Math.sin(PI * Math.min(1, Math.max(0, y / BACK_H))));
    const edgeHead = (y) => 0.46 * (0.82 + 0.18 * Math.sin(PI * Math.min(1, Math.max(0, (y - 0.494) / 0.098))));
    const onBack = (a, y) => new T.Vector3(R * Math.sin(a), y, R * (Math.cos(a) - 1) + contour(y));

    // Curved semi-transparent mesh surfaces (back + headrest, one draw call)
    function arcPanel(y0, y1, edge, segU, segV) {
      const pos = [],
        uv = [],
        idx = [];
      for (let j = 0; j <= segV; j++) {
        const v = j / segV,
          y = y0 + (y1 - y0) * v,
          A = edge(y);
        for (let i = 0; i <= segU; i++) {
          const u = i / segU,
            p = onBack((u * 2 - 1) * A, y);
          pos.push(p.x, p.y, p.z);
          uv.push(u, v);
        }
      }
      for (let j = 0; j < segV; j++)
        for (let i = 0; i < segU; i++) {
          const p0 = j * (segU + 1) + i,
            p1 = p0 + 1,
            p2 = p0 + segU + 1,
            p3 = p2 + 1;
          idx.push(p0, p2, p1, p1, p2, p3);
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    }
    put(mesh, arcPanel(0.016, 0.45, edgeMain, 22, 18), backMat);
    put(mesh, arcPanel(0.506, 0.585, edgeHead, 14, 9), backMat);

    // Continuous bent frame rather than separate floating trim sections.
    function surround(y0, y1, edge, radius) {
      const points = [];
      for (const side of [-1, 1]) {
        const start = side < 0 ? y0 : y1,
          end = side < 0 ? y1 : y0;
        for (let i = 1; i <= 16; i++) {
          const y = start + ((end - start) * i) / 17;
          points.push(onBack(side * edge(y), y));
        }
        for (let i = 1; i <= 12; i++) points.push(onBack(side * edge(end) * (1 - (2 * i) / 13), end));
      }
      put(polymer, new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 112, radius, 10, true), backMat);
    }
    surround(0.016, 0.45, edgeMain, 0.019);
    surround(0.506, 0.585, edgeHead, 0.017);
    // alloy back spine, clamps, lumbar carriage and headrest bracket (seen through the mesh)
    let bg = rbox(0.062, 0.43, 0.03, 0.013, 3);
    bg.translate(0, 0.245, 0.028);
    put(metal, bg, backMat);
    bg = rbox(0.16, 0.028, 0.07, 0.012, 3);
    bg.translate(0, 0.1, 0.002);
    put(metal, bg, backMat);
    bg = rbox(0.14, 0.028, 0.056, 0.012, 3);
    bg.translate(0, 0.4, 0.008);
    put(metal, bg, backMat);
    bg = rbox(0.1, 0.036, 0.06, 0.012, 3);
    bg.translate(0, 0.135, 0.004);
    put(metal, bg, backMat);
    bg = rbox(0.22, 0.022, 0.024, 0.009, 3);
    bg.translate(0, 0.135, 0.03);
    put(metal, bg, backMat);
    bg = rbox(0.06, 0.15, 0.03, 0.012, 3);
    bg.translate(0, 0.505, 0.026);
    put(metal, bg, backMat);

    // Curved superellipse-section lumbar pad hugging the front of the mesh
    (function lumbarPad() {
      const A = 0.46,
        hy = 0.047,
        hd = 0.019,
        shift = -0.009,
        Y = 0.135,
        N = 3.4,
        su = 22,
        sv = 14;
      const zc = contour(Y),
        pos = [],
        uv = [],
        idx = [],
        row = sv + 1;
      for (let i = 0; i <= su; i++) {
        const t = i / su,
          u = t * 2 - 1,
          a = u * A;
        const tp = Math.sqrt(1 - 0.992 * Math.pow(Math.abs(u), 4));
        for (let j = 0; j <= sv; j++) {
          const th = (j / sv) * PI * 2,
            c = Math.cos(th),
            s = Math.sin(th);
          const yy = hy * Math.sign(c) * Math.pow(Math.abs(c), 2 / N) * tp;
          const rr = R + shift + hd * Math.sign(s) * Math.pow(Math.abs(s), 2 / N) * tp;
          pos.push(rr * Math.sin(a), Y + yy, -R + rr * Math.cos(a) + zc);
          uv.push(t, j / sv);
        }
      }
      for (let i = 0; i < su; i++)
        for (let j = 0; j < sv; j++) {
          const p0 = i * row + j,
            p1 = p0 + 1,
            p2 = p0 + row,
            p3 = p2 + 1;
          idx.push(p0, p2, p1, p1, p2, p3);
        }
      for (const end of [0, 1]) {
        const t = end,
          a = (t * 2 - 1) * A,
          rr = R + shift,
          ci = pos.length / 3;
        pos.push(rr * Math.sin(a), Y, -R + rr * Math.cos(a) + zc);
        uv.push(t, 0.5);
        const ri = end ? su : 0;
        for (let j = 0; j < sv; j++) {
          const q0 = ri * row + j,
            q1 = q0 + 1;
          if (end) idx.push(ci, q0, q1);
          else idx.push(ci, q1, q0);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      put(soft, g, backMat);
    })();

    // ============================================================
    // 5. Bake to 6 merged meshes
    // ============================================================
    const bake = (name, list, material, cast) => {
      const m = new T.Mesh(merge(list), material);
      m.name = 'chair_' + name;
      m.castShadow = cast !== false;
      m.receiveShadow = cast !== false;
      chairGrp.add(m);
    };
    bake('metal', metal, mat.metal);
    bake('polymer', polymer, mat.polymer);
    bake('rubber', rubber, mat.rubber);
    bake('fabric', fabric, mat.fabric);
    bake('soft', soft, mat.soft);
    bake('mesh', mesh, mat.mesh, false);
  };
})();
