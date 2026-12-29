// Local, deterministic Three.js miniatures. Y is up, +Z faces the viewer.
window.GardenCraftModels = function (T) {
  'use strict';
  const PI = Math.PI,
    tau = 2 * PI,
    V = (...args) => new T.Vector3(...args);
  let seed = 12345;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function texture(w, h, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    paint(canvas.getContext('2d'), w, h);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  // Broad studio panels reflected in polished metal, leather and crystal.
  const studio = texture(512, 256, (c, w, h) => {
    c.fillStyle = '#372f2a';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#afc6d8';
    c.fillRect(0, 0, w, 78);
    for (const x of [5, 95, 245, 360, 465]) {
      c.fillStyle = '#fff6e0';
      c.fillRect(x, 38, x === 95 ? 84 : 29, 110);
      c.fillStyle = '#88705a';
      c.fillRect(x, 170, 63, 15);
    }
  });
  studio.mapping = T.EquirectangularReflectionMapping;
  function surface(color, roughness = 0.55, metalness = 0, params = {}) {
    return new T.MeshStandardMaterial({ color, roughness, metalness, ...params });
  }
  function grain(wood) {
    const map = texture(256, 256, (c, w, h) => {
      const pixels = c.createImageData(w, h);
      const data = pixels.data;
      const scale = 2;
      for (let y = 0; y < h; y++) {
        const sy = y * scale;
        const yTerm1 = (sy * tau) / 512;
        const yTerm2 = (sy * tau * 2) / 512;
        for (let x = 0; x < w; x++) {
          const sx = x * scale;
          const a = sx + 4 * Math.sin(yTerm1 + 0.021 * sx) + 1.5 * Math.cos(yTerm2 + 0.09 * sx);
          const v = wood
            ? 206 + 12 * Math.cos(0.65 * a) + 10 * Math.sin(2 * a) + 9 * Math.sin(0.18 * a) + 43 * (rand() - 0.5)
            : 218 + 68 * (rand() - 0.5);
          const i = (y * w + x) * 4;
          data[i] = v;
          data[i + 1] = v;
          data[i + 2] = v;
          data[i + 3] = 255;
        }
      }
      c.putImageData(pixels, 0, 0);
    });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    return map;
  }
  const timber = grain(true),
    fine = grain(false);
  const wood = (color) => surface(color, 0.39, 0.03, { map: timber, bumpMap: timber, bumpScale: 0.0015 });
  const hide = (color) => surface(color, 0.49, 0, { map: fine, bumpMap: fine, bumpScale: 0.004 });
  const walnut = wood(0xab6035),
    rose = wood(0x693524),
    spruce = wood(0xffbb67),
    gold = surface(0xffbd62, 0.26, 0.82),
    pale = surface(0xffe8ae, 0.28, 0.54),
    black = surface(0x17141a, 0.36, 0.25),
    ivory = surface(0xffeac4),
    leather = hide(0x282229),
    cream = hide(0xffedcf),
    red = surface(0xe43925),
    teal = surface(0x268a96, 0.29, 0.23),
    blue = surface(0x46baff, 0.33, 0.12);
  const sides = [-1, 1];
  let root;
  function group(x = 0, y = 0, z = 0, parent = root) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  function mesh(geo, mat, x = 0, y = 0, z = 0, parent = root) {
    const m = new T.Mesh(geo, mat);
    parent.add(m);
    m.position.set(x, y, z);
    return m;
  }
  function box(mat, x, y, z, w, h, d, p) {
    return mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, p);
  }
  function slab(shape, mat, x, y, z, d, r = 0, p) {
    const geo = new T.ExtrudeGeometry(shape, {
      depth: d - 2 * r,
      bevelEnabled: r > 0,
      bevelSegments: 3,
      bevelSize: r,
      bevelThickness: r,
      curveSegments: 16,
    });
    geo.translate(0, 0, r - d / 2);
    return mesh(geo, mat, x, y, z, p);
  }
  function rounded(mat, x, y, z, w, h, d, r, p) {
    // Project the edges of a subdivided box onto a rounded cuboid.
    const geo = new T.BoxGeometry(w, h, d, 7, 7, 7);
    const { position, normal } = geo.attributes;
    const v = V(),
      q = V(),
      delta = V();
    const half = V(w / 2, h / 2, d / 2),
      inner = half.clone().addScalar(-r);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      for (const axis of ['x', 'y', 'z']) {
        const t = v[axis] / half[axis];
        q[axis] = Math.sign(t) * inner[axis];
        v[axis] = q[axis] + (Math.sign(t) * r * (Math.abs(t) * 7 - 1)) / 6;
      }
      delta.subVectors(v, q).normalize();
      v.copy(q).addScaledVector(delta, r);
      position.setXYZ(i, v.x, v.y, v.z);
      normal.setXYZ(i, delta.x, delta.y, delta.z);
    }
    return mesh(geo, mat, x, y, z, p);
  }
  function cyl(mat, x, y, z, r, h, p, n = 64, bottom = r) {
    return mesh(new T.CylinderGeometry(r, bottom, h, n), mat, x, y, z, p);
  }
  function disk(mat, x, y, z, r, h, p) {
    const m = cyl(mat, x, y, z, r, h, p);
    m.rotation.x = PI / 2;
    return m;
  }
  function ring(mat, x, y, z, r, t, p) {
    return mesh(new T.TorusGeometry(r, t, 10, 80), mat, x, y, z, p);
  }
  function bead(mat, x, y, z, r, p) {
    return mesh(new T.SphereGeometry(r, 20, 12), mat, x, y, z, p);
  }
  function tube(mat, points, r, p, segments = 28) {
    const path = new T.CatmullRomCurve3(points.map((a) => V(...a)));
    return mesh(new T.TubeGeometry(path, segments, r, 8), mat, 0, 0, 0, p);
  }
  function line(mat, a, b, r, p) {
    const start = V(...a),
      end = V(...b),
      delta = end.clone().sub(start);
    const m = cyl(mat, ...start.lerp(end, 0.5).toArray(), r, delta.length(), p, 8);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize());
    return m;
  }
  // Bake static parts by material so even strings, stitching and tiles use just a few draws.
  function batch(id) {
    const batches = new Map(),
      model = new T.Group();
    root.updateMatrixWorld();
    root.traverse((m) => {
      if (!m.isMesh) return;
      const mat = m.material;
      if (!batches.has(mat)) batches.set(mat, { position: [], normal: [], uv: [], indices: [] });
      const b = batches.get(mat),
        offset = b.position.length / 3;
      const geo = m.geometry.applyMatrix4(m.matrixWorld),
        { position, normal, uv } = geo.attributes;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i);
        b.position.push(x, y, z);
        b.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
        if (mat.map === timber || mat.map === fine) {
          const side = Math.abs(normal.getX(i)) > 0.7,
            top = Math.abs(normal.getY(i)) > 0.7;
          const u = side ? z : x,
            v = top ? z : y;
          if (mat.map === timber && mat === walnut && !top && id !== 0 && id !== 2 && id !== 8) b.uv.push(v, u);
          else b.uv.push(u, v);
        } else b.uv.push(uv?.getX(i) || 0, uv?.getY(i) || 0);
      }
      for (let i = 0; i < (geo.index?.count ?? position.count); i++)
        b.indices.push(offset + (geo.index ? geo.index.getX(i) : i));
      geo.dispose();
    });
    batches.forEach((b, mat) => {
      const g = new T.BufferGeometry();
      for (const k of ['position', 'normal', 'uv'])
        g.setAttribute(k, new T.Float32BufferAttribute(b[k], k === 'uv' ? 2 : 3));
      g.setIndex(b.indices);
      mesh(g, mat, 0, 0, 0, model);
    });
    root = null;
    return model;
  }
  function guitar() {
    const s = new T.Shape();
    s.moveTo(0, -0.98);

    s.bezierCurveTo(-0.47, -0.98, -0.46, -0.62, -0.322, -0.43);
    s.bezierCurveTo(-0.21, -0.265, -0.38, -0.19, -0.28, -0.035);
    s.bezierCurveTo(-0.23, 0.036, -0.12, 0.05, 0, 0.05);
    const half = s.getPoints(32);
    for (let i = half.length - 2; i >= 0; i--) s.lineTo(-half[i].x, half[i].y);

    slab(s, ivory, 0, 0, -0.106, 0.009, 0.003);
    slab(s, walnut, 0, 0, -0.112, 0.006);
    box(pale, 0, -0.463, -0.116, 0.006, 1.02, 0.002);

    const hole = new T.Path();
    hole.absarc(0, -0.274, 0.101, 0, tau, true);
    s.holes.push(hole);
    slab(s, rose, 0, 0, 0, 0.213, 0.008);
    slab(s, ivory, 0, 0, 0.106, 0.009, 0.003);
    slab(s, spruce, 0, 0, 0.116, 0.012);
    disk(black, 0, -0.274, 0.04, 0.104, 0.003);
    for (const r of [0.105, 0.113, 0.122, 0.127]) ring(r === 0.113 ? pale : rose, 0, -0.274, 0.122, r, 0.0026);
    const guard = new T.Shape();
    guard.moveTo(0.081, -0.392);
    guard.bezierCurveTo(0.15, -0.335, 0.16, -0.248, 0.129, -0.196);
    guard.bezierCurveTo(0.25, -0.223, 0.29, -0.504, 0.17, -0.506);
    guard.bezierCurveTo(0.06, -0.51, 0.035, -0.475, 0.081, -0.392);
    slab(guard, wood(0x591f0e), 0, 0, 0.125, 0.004);
    rounded(rose, 0, 0.356, 0.067, 0.097, 0.741, 0.105, 0.032);
    rounded(black, 0, 0.265, 0.127, 0.106, 0.875, 0.022, 0.005);
    rounded(rose, 0, 0.843, 0.088, 0.131, 0.276, 0.058, 0.012);
    rounded(rose, 0, -0.57, 0.134, 0.317, 0.068, 0.022, 0.008);
    box(ivory, 0, -0.554, 0.151, 0.15, 0.008, 0.015);
    box(ivory, 0, 0.7, 0.143, 0.105, 0.013, 0.014);
    let prev = 0.7;
    for (let i = 1; i <= 20; i++) {
      const y = 1.254 * Math.pow(2, -i / 12) - 0.554;
      box(pale, 0, y, 0.141, 0.106, 0.004, 0.005);
      if ([3, 5, 7, 9, 12, 15, 17].includes(i)) disk(ivory, 0, (y + prev) / 2, 0.14, 0.008, 0.003);
      prev = y;
    }
    for (let i = 0; i < 6; i++) {
      const k = i < 3 ? -1 : 1,
        y = 0.753 + Math.min(i, 5 - i) * 0.085,
        x = (i - 2.5) * 0.022;
      disk(gold, k * 0.04, y, 0.125, 0.015, 0.038);
      box(gold, k * 0.081, y, 0.086, 0.047, 0.009, 0.01);
      bead(pale, k * 0.103, y, 0.086, 0.019).scale.set(0.8, 1, 0.65);
      bead(ivory, x, -0.585, 0.148, 0.007);
      line(pale, [x, -0.584, 0.156], [x * 0.72, 0.7, 0.153], 0.0018 - i * 0.00016);
      line(pale, [x * 0.72, 0.7, 0.153], [k * 0.04, y, 0.144], 0.0014);
    }
    root.rotation.z = -0.49;
  }
  function turntable() {
    rounded(walnut, 0, -0.075, 0, 1.59, 0.259, 1.54, 0.045);
    rounded(rose, 0, 0.046, 0, 1.55, 0.038, 1.5, 0.016);
    rounded(walnut, 0, 0.066, 0, 1.524, 0.019, 1.476, 0.008);
    for (const x of sides)
      for (const z of sides) {
        cyl(gold, x * 0.64, -0.237, z * 0.62, 0.087, 0.075);
        cyl(gold, x * 0.719, 0.08, z * 0.69, 0.018, 0.009);
      }
    cyl(gold, -0.087, 0.109, -0.014, 0.651, 0.069);
    cyl(black, -0.087, 0.149, -0.014, 0.65, 0.029);
    const vinyl = texture(768, 768, (c, w, h) => {
      c.translate(w / 2, h / 2);
      const gloss = c.createConicGradient(0.36, 0, 0);
      for (const t of [0, 0.5]) {
        gloss.addColorStop(t, '#100f15');
        gloss.addColorStop(t + 0.12, '#504e53');
        gloss.addColorStop(t + 0.22, '#19181b');
        gloss.addColorStop(t + 0.5, '#100f15');
      }
      c.fillStyle = gloss;
      c.fillRect(-384, -384, 768, 768);
      for (let i = 135; i < 380; i += 3) {
        c.beginPath();
        c.arc(0, 0, i, 0, tau);
        c.strokeStyle = i % 24 ? '#0c081555' : '#000';
        c.lineWidth = i % 24 ? 1.4 : 3;
        c.stroke();
      }
    });
    mesh(
      new T.CircleGeometry(0.647, 96),
      surface(0xffffff, 0.35, 0.05, { map: vinyl }),
      -0.087,
      0.164,
      -0.014,
    ).rotation.x = -PI / 2;
    cyl(teal, -0.087, 0.165, -0.014, 0.211, 0.006);
    mesh(new T.CircleGeometry(0.21, 64, 0, PI), red, -0.087, 0.169, -0.014).rotation.set(-PI / 2, 0, -PI / 2);
    bead(gold, -0.087, 0.177, -0.014, 0.03);
    cyl(black, 0.586, 0.1, -0.468, 0.139, 0.046);
    cyl(gold, 0.586, 0.193, -0.468, 0.078, 0.16);
    tube(
      gold,
      [
        [0.586, 0.262, -0.6],
        [0.586, 0.262, -0.39],
        [0.651, 0.244, 0.02],
        [0.6, 0.23, 0.257],
        [0.39, 0.217, 0.474],
      ],
      0.022,
    );
    disk(gold, 0.586, 0.262, -0.59, 0.068, 0.13);
    rounded(black, 0.392, 0.213, 0.47, 0.093, 0.069, 0.147, 0.013).rotation.y = -0.74;
    cyl(red, 0.39, 0.174, 0.47, 0.019, 0.022);
    cyl(black, 0.61, 0.094, 0.575, 0.085, 0.038);
    cyl(gold, 0.61, 0.133, 0.575, 0.067, 0.053);
    rounded(black, -0.62, 0.094, 0.565, 0.056, 0.036, 0.142, 0.015);
    cyl(gold, -0.62, 0.14, 0.59, 0.015, 0.089).rotation.x = -0.28;
  }
  function headphones() {
    const arch = mesh(new T.TorusGeometry(0.669, 0.085, 20, 80, PI), leather, 0, 0.043, 0);
    arch.scale.z = 2.1;
    for (const k of sides) {
      for (let i = 0; i < 64; i++) {
        const a = (i * PI) / 64;
        line(
          walnut,
          [0.721 * Math.cos(a), 0.043 + 0.721 * Math.sin(a), k * 0.141],
          [0.721 * Math.cos(a + 0.032), 0.043 + 0.721 * Math.sin(a + 0.032), k * 0.141],
          0.004,
        );
      }
      rounded(gold, k * 0.672, 0.035, 0, 0.168, 0.114, 0.358, 0.032);
      bead(pale, k * 0.672, 0.035, 0.177, 0.023);
      const cup = group(k * 0.459, -0.454, 0);
      cup.rotation.z = k * 0.32;
      const layers = group(0, 0, 0, cup);
      layers.rotation.y = (k * PI) / 2;
      layers.scale.y = 1.12;
      disk(black, 0, 0, 0, 0.399, 0.085, layers);
      disk(walnut, 0, 0, 0.091, 0.38, 0.145, layers);
      ring(rose, 0, 0, 0.125, 0.353, 0.039, layers);
      disk(gold, 0, 0, 0.164, 0.347, 0.038, layers);
      ring(pale, 0, 0, 0.181, 0.323, 0.012, layers);
      disk(walnut, 0, 0, 0.186, 0.313, 0.019, layers);
      ring(leather, 0, 0, -0.11, 0.282, 0.115, layers).scale.z = 1.18;
      ring(black, 0, 0, -0.072, 0.392, 0.009, layers);
      for (const j of sides) {
        tube(
          gold,
          [
            [k * 0.672, 0.02, 0],
            [k * 0.69, -0.09, j * 0.25],
            [k * 0.684, -0.207, j * 0.361],
            [k * 0.578, -0.411, j * 0.388],
          ],
          0.024,
        );
        bead(gold, k * 0.578, -0.411, j * 0.388, 0.04);
      }
    }
  }
  function football() {
    // Truncate a regular icosahedron. Project each panel to a sphere with a rolled seam.
    const ico = new T.IcosahedronGeometry(1, 0),
      pos = ico.attributes.position;
    const vertices = new Map(),
      faces = [];
    for (let i = 0; i < pos.count; i += 3) {
      const tri = [];
      for (let j = 0; j < 3; j++) {
        const v = V().fromBufferAttribute(pos, i + j),
          id = v.toArray().join(',');
        if (!vertices.has(id)) vertices.set(id, { v, adj: new Set() });
        tri.push(vertices.get(id));
      }
      const hex = [];
      tri.forEach((a, j) => {
        const b = tri[(j + 1) % 3];
        a.adj.add(b);
        hex.push(
          a.v
            .clone()
            .lerp(b.v, 1 / 3)
            .normalize(),
          b.v
            .clone()
            .lerp(a.v, 1 / 3)
            .normalize(),
        );
      });
      faces.push(hex);
    }
    ico.dispose();
    vertices.forEach(({ v, adj }) => {
      const u = V()
          .crossVectors(v, V(1, 1, 1))
          .normalize(),
        w = V().crossVectors(v, u);
      const angle = (a) => Math.atan2(a.dot(w), a.dot(u));
      faces.push(
        [...adj]
          .map((a) =>
            v
              .clone()
              .lerp(a.v, 1 / 3)
              .normalize(),
          )
          .sort((a, b) => angle(a) - angle(b)),
      );
    });
    const thread = surface(0xc4915d, 0.65);
    mesh(new T.SphereGeometry(0.775, 64, 40), rose);
    for (const face of faces) {
      const center = face.reduce((c, v) => c.add(v), V()).normalize();
      const pts = [...center.clone().multiplyScalar(0.803).toArray()],
        idx = [],
        n = face.length * 8;
      const radii = [
        [0.25, 0.803],
        [0.52, 0.803],
        [0.78, 0.802],
        [0.91, 0.801],
        [0.96, 0.798],
        [0.983, 0.791],
        [0.994, 0.772],
      ];
      radii.forEach(([fraction, r], j) => {
        face.forEach((v, i) => {
          const next = face[(i + 1) % face.length];
          function at(t, f, rad) {
            return center.clone().lerp(v.clone().lerp(next, t), f).normalize().multiplyScalar(rad).toArray();
          }
          for (let h = 0; h < 8; h++) {
            pts.push(...at(h / 8, fraction, r));
            const a = 1 + j * n + i * 8 + h,
              b = 1 + j * n + ((i * 8 + h + 1) % n);
            if (!j) idx.push(0, a, b);
            else idx.push(a - n, a, b, b, b - n, a - n);
            if (j === 0 && face.length === 5)
              line(thread, at((h + 0.18) / 8, 0.936, 0.801), at((h + 0.81) / 8, 0.936, 0.801), 0.0032);
          }
        });
      });
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      mesh(geo, face.length === 5 ? leather : cream);
    }
  }
  function tactics() {
    rounded(walnut, 0, -0.049, 0, 1.77, 0.158, 1.324, 0.036);
    const pitch = texture(768, 544, (c, w, h) => {
      c.fillStyle = '#125444';
      c.fillRect(0, 0, w, h);
      c.lineWidth = 5;
      c.strokeStyle = '#fff9df';
      c.strokeRect(21, 21, w - 42, h - 42);
      c.beginPath();
      c.moveTo(w / 2, 21);
      c.lineTo(w / 2, h - 21);
      c.stroke();
      const arc = (x, y, r, a = 0, b = tau) => {
        c.beginPath();
        c.arc(x, y, r, a, b);
        c.stroke();
      };
      arc(w / 2, h / 2, 78);
      for (let i = 0; i < 2; i++) {
        c.strokeRect(21, 136, 112, 272);
        c.strokeRect(21, 205, 46, 134);
        arc(91, 272, 75, -0.96, 0.96);
        arc(21, 21, 24, 0, PI / 2);
        arc(21, 523, 24, -PI / 2, 0);
        c.translate(w, 0);
        c.scale(-1, 1);
      }
    });
    mesh(new T.PlaneGeometry(1.6, 1.155), surface(0xffffff, 0.76, 0, { map: pitch }), 0, 0.031, 0).rotation.x =
      -PI / 2;
    for (const k of sides) {
      rounded(walnut, 0, 0.037, k * 0.604, 1.698, 0.038, 0.066, 0.012);
      rounded(walnut, k * 0.82, 0.037, 0, 0.059, 0.038, 1.159, 0.012);
    }
    for (const [x, z] of [
      [-0.62, 0],
      [-0.31, -0.38],
      [-0.232, 0.044],
      [-0.41, 0.37],
      [0.164, -0.32],
      [0.49, 0.14],
      [0.21, 0.36],
      [0.611, -0.02],
    ]) {
      cyl(black, x, 0.05, z, 0.062, 0.034);
      cyl(x < 0 ? blue : ivory, x, 0.077, z, 0.06, 0.038);
    }
    tube(
      gold,
      [
        [-0.164, 0.088, 0.03],
        [0.066, 0.111, -0.066],
        [0.266, 0.109, -0.02],
        [0.375, 0.104, 0.049],
      ],
      0.014,
    );
    mesh(new T.ConeGeometry(0.048, 0.112, 3), gold, 0.374, 0.102, 0.053).quaternion.setFromUnitVectors(
      V(0, 1, 0),
      V(1, 0, 0.74).normalize(),
    );
  }
  function clock() {
    rounded(walnut, 0, -0.767, 0, 1.19, 0.217, 0.622, 0.062);
    for (const k of sides) cyl(gold, k * 0.337, -0.597, 0, 0.054, 0.221, root, 32, 0.081).rotation.z = k * 0.31;
    disk(gold, 0, 0, 0, 0.656, 0.337);
    ring(gold, 0, 0, -0.164, 0.61, 0.023);
    for (const k of sides) for (const j of sides) disk(pale, k * 0.37, j * 0.37, -0.173, 0.027, 0.017);
    disk(surface(0x0e1734, 0.57), 0, 0, 0.17, 0.598, 0.011);
    ring(gold, 0, 0, 0.177, 0.616, 0.041);
    ring(pale, 0, 0, 0.202, 0.588, 0.008);
    for (let i = 0; i < 60; i++) {
      const tick = group();
      tick.rotation.z = (i * tau) / 60;
      box(pale, 0, 0.541, 0.187, 0.009, 0.03, 0.01, tick);
      if (i % 5 === 0) {
        box(gold, 0, 0.462, 0.187, 0.047, 0.1, 0.013, tick);
        box(ivory, 0, 0.462, 0.197, 0.032, 0.082, 0.01, tick);
      }
    }
    const moon = new T.Shape();
    moon.absarc(0, 0, 0.084, 1.22, tau - 1.22);
    moon.bezierCurveTo(-0.059, -0.058, -0.059, 0.058, 0.029, 0.079);
    slab(moon, gold, -0.098, 0.28, 0.19, 0.012);
    for (const [x, y] of [
      [0.17, 0.3],
      [0.066, 0.234],
      [0.195, 0.212],
    ]) {
      for (const k of sides) box(pale, x, y, 0.191, 0.013, 0.052, 0.009).rotation.z = (k * PI) / 4;
    }
    for (const [angle, len, w, z] of [
      [1, 0.32, 0.042, 0.211],
      [-1, 0.472, 0.031, 0.23],
      [2.64, 0.501, 0.011, 0.248],
    ]) {
      const hand = group();
      hand.rotation.z = angle;
      box(w < 0.02 ? red : gold, 0, len / 2 - 0.028, z, w, len + 0.056, 0.014, hand);
      if (w > 0.02) box(ivory, 0, len / 2, z + 0.008, w * 0.6, len - 0.03, 0.005, hand);
    }
    disk(gold, 0, 0, 0.254, 0.054, 0.038);
    cyl(gold, 0, 0.69, 0, 0.047, 0.102);
    cyl(gold, 0, 0.75, 0, 0.097, 0.073);
    for (let i = 0; i < 32; i++)
      cyl(pale, 0.093 * Math.sin((i * tau) / 32), 0.75, 0.093 * Math.cos((i * tau) / 32), 0.006, 0.065, root, 8);
  }
  function prism() {
    for (const [m, y, r, h] of [
      [gold, -0.728, 0.883, 0.058],
      [walnut, -0.558, 0.882, 0.293],
      [gold, -0.395, 0.88, 0.044],
      [gold, -0.36, 0.836, 0.034],
      [walnut, -0.338, 0.802, 0.017],
    ]) {
      cyl(m, 0, y, 0, r, h, root, 6).rotation.y = PI / 6;
    }
    const s = new T.Shape();
    s.moveTo(-0.632, -0.281);
    s.lineTo(0.632, -0.281);
    s.lineTo(0, 0.809);
    s.closePath();
    // Approximate polished glass with angle-dependent reflections and spectral edges.
    const glass = new T.ShaderMaterial({
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      vertexShader: `
 varying vec3 N,P;
 void main(){
 N=normalMatrix*normal;
 P=(modelViewMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*vec4(P,1.);
 }`,
      fragmentShader: `
 varying vec3 N,P;
 void main(){
 vec3 n=normalize(N);
 vec3 r=reflect(vec3(0.,0.,-1.),n);
 float edge=pow(1.-abs(n.z),1.8);
 float u=dot(P,vec3(.56,1.,.25))+dot(r,vec3(.6,.28,.4));
 float band=pow(.5+.5*cos(u*5.),7.);
 float glint=pow(.5+.5*sin(14.*u),15.);
 vec3 tint=mix(vec3(.05,.29,.31),vec3(.45,.8,.83),band);
 tint+=edge*(.45+.4*cos(vec3(0.,2.,4.)+u*12.));
 gl_FragColor=vec4(tint+glint*.2, .14+.48*edge+.22*band+.12*glint);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    });
    slab(s, glass, 0, 0, 0, 0.494, 0.047);
    const edge = surface(0xadf3fa, 0.18, 0.48);
    for (const k of sides) {
      const z = k * 0.243;
      tube(
        edge,
        [
          [-0.613, -0.29, z],
          [-0.64, -0.274, z],
          [-0.618, -0.231, z],
        ],
        0.009,
      );
      for (const j of sides) line(edge, [j * 0.643, -0.276, z], [0, 0.83, z], 0.008);
      line(edge, [-0.639, -0.29, z], [0.639, -0.29, z], 0.008);
      line(edge, [k * 0.665, -0.29, 0.218], [k * 0.665, -0.29, -0.218], 0.009);
    }
    line(edge, [0, 0.848, 0.211], [0, 0.848, -0.211], 0.01);
    const orbit = group(0, 0.206, 0);
    orbit.rotation.set(1.32, 0, 0.5, 'ZXY');
    ring(gold, 0, 0, 0, 0.859, 0.015, orbit).scale.y = 0.7;
    bead(gold, 0.859, 0, 0, 0.067, orbit);
  }
  function keycap() {
    rounded(walnut, 0, -0.589, 0, 1.364, 0.263, 1.364, 0.044);
    rounded(gold, 0, -0.436, 0, 1.153, 0.077, 1.153, 0.025);
    rounded(black, 0, -0.39, 0, 0.929, 0.048, 0.929, 0.019);
    const resin = surface(0x3ab6ac, 0.22, 0.33, { transparent: true, opacity: 0.83 });
    rounded(teal, 0, -0.205, 0, 0.63, 0.435, 0.63, 0.042);
    rounded(resin, 0, -0.192, 0, 0.85, 0.109, 0.85, 0.026);
    for (const x of sides)
      for (const z of sides) rounded(resin, x * 0.327, -0.177, z * 0.327, 0.123, 0.39, 0.123, 0.021);
    // Loft a tapered skirt with a shallow cylindrical dish.
    const cap = rounded(ivory, 0, 0, 0, 1.01, 0.528, 1.01, 0.067);
    const attr = cap.geometry.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      const y = attr.getY(i),
        f = 1 - 0.408 * y;
      attr.setXYZ(i, attr.getX(i) * f, y + 0.276 + 0.12 * attr.getX(i) ** 2, attr.getZ(i) * f);
    }
    cap.geometry.computeVertexNormals();
    const mark = surface(0x322933);
    for (const k of sides)
      for (const j of sides) line(mark, [k * 0.277, 0.568, 0], [k * 0.126, 0.555, j * 0.092], 0.022);
    line(mark, [-0.062, 0.555, 0.144], [0.062, 0.555, -0.144], 0.022);
  }
  function garden() {
    const tile = surface(0x393844, 0.46, 0.12),
      ridge = surface(0x56525a, 0.47, 0.08),
      paper = surface(0xffdb99, 0.8, 0, { emissive: 0x7c4218 }),
      moss = hide(0x757a26),
      stone = hide(0x928375),
      pine = hide(0x465827);
    rounded(walnut, 0, -0.7, 0, 1.76, 0.117, 1.56, 0.024);
    box(moss, 0, -0.638, 0, 1.709, 0.022, 1.512);
    const hut = group(-0.145, 0, -0.125);
    for (const k of sides) {
      box(rose, k * 0.536, -0.545, 0.596, 0.065, 0.176, 0.065, hut);
      box(stone, k * 0.536, -0.606, 0.596, 0.095, 0.062, 0.095, hut);
    }
    box(rose, 0, -0.489, 0.592, 1.179, 0.051, 0.048, hut);
    for (let i = 0; i < 13; i++) box(i % 3 ? walnut : rose, 0, -0.447, -0.506 + i * 0.09, 1.19, 0.049, 0.089, hut);
    for (const k of sides)
      for (const j of sides) {
        box(rose, k * 0.534, -0.517, j * 0.498, 0.071, 0.211, 0.076, hut);
        box(rose, k * 0.534, -0.073, j * 0.39, 0.052, 0.766, 0.052, hut);
      }
    for (let i = 0; i < 4; i++) {
      const wall = group(0, 0, 0, hut);
      wall.rotation.y = (i * PI) / 2;
      const front = i % 2 === 0,
        w = front ? 1.074 : 0.788,
        z = front ? 0.388 : 0.534;
      box(paper, 0, -0.052, z, w, 0.603, 0.021, wall);
      box(walnut, 0, -0.354, z, w, 0.13, 0.042, wall);
      for (let j = 0; j <= 12; j++)
        box(
          j % 4 ? walnut : rose,
          (j / 12 - 0.5) * w,
          -0.066,
          z + 0.018,
          j % 4 ? 0.008 : 0.033,
          0.69,
          0.023,
          wall,
        );
      for (let j = 0; j <= 6; j++) box(walnut, 0, -0.292 + j * 0.092, z + 0.017, w, 0.009, 0.017, wall);
      box(rose, 0, 0.256, z, w, 0.084, 0.061, wall);
    }
    // Overlapping roof courses, round ridge tiles and rain canopy.
    function roof(width, run, rows, columns, parent) {
      box(tile, 0, 0, 0, width, 0.048, run, parent);
      for (let j = 0; j < rows; j++)
        box(
          tile,
          0,
          0.028,
          ((j + 0.5) * run) / rows - run / 2,
          width,
          0.026,
          run / rows + 0.008,
          parent,
        ).rotation.x = -0.079;
      for (let j = 0; j <= columns; j++) {
        const x = (j / columns - 0.5) * width;
        const rib = cyl(ridge, x, 0.048, 0, 0.019, run + 0.024, parent, 10);
        rib.rotation.x = PI / 2;
        disk(gold, x, 0.048, run / 2 + 0.014, 0.007, 0.004, parent);
      }
      box(walnut, 0, -0.026, run / 2 - 0.032, width, 0.052, 0.059, parent);
    }
    for (const k of sides) {
      const plane = group(k * 0.367, 0.477, 0, hut);
      plane.rotation.set(0.505, (k * PI) / 2, 0, 'YXZ');
      // local +Z runs downhill
      roof(1.22, 0.85, 6, 14, plane);
      for (let j = 0; j < 13; j++) {
        const x = (j - 6) * 0.077;
        box(
          rose,
          x,
          0.275 + (0.7 - Math.abs(x)) * 0.253,
          k * 0.406,
          0.078,
          (0.7 - Math.abs(x)) * 0.514,
          0.04,
          hut,
        );
        box(
          walnut,
          x,
          0.275 + (0.7 - Math.abs(x)) * 0.253,
          k * 0.438,
          0.018,
          (0.7 - Math.abs(x)) * 0.514,
          0.032,
          hut,
        );
      }
      box(rose, 0, 0.223, k * 0.499, 1.357, 0.071, 0.057, hut);
      for (const j of sides)
        box(walnut, j * 0.352, 0.443, k * 0.568, 0.807, 0.054, 0.061, hut).rotation.z = -j * 0.505;
      box(walnut, k * 0.552, -0.102, 0.609, 0.042, 0.846, 0.042, hut);
    }
    disk(ridge, 0, 0.716, 0, 0.051, 1.31, hut);
    disk(tile, 0, 0.716, 0.661, 0.032, 0.019, hut);
    const awning = group(0, 0.238, 0.554, hut);
    awning.rotation.x = 0.26;
    roof(1.406, 0.419, 3, 17, awning);
    rounded(stone, -0.143, -0.586, 0.625, 0.424, 0.092, 0.181, 0.024);
    rounded(stone, -0.143, -0.522, 0.56, 0.376, 0.074, 0.167, 0.021);
    tube(
      rose,
      [
        [0.553, -0.622, 0.407],
        [0.664, -0.37, 0.411],
        [0.538, -0.158, 0.404],
        [0.628, 0.126, 0.379],
      ],
      0.039,
    );
    for (const [x, y, z, r] of [
      [0.63, 0.118, 0.412, 0.192],
      [0.481, -0.048, 0.457, 0.168],
      [0.73, -0.133, 0.443, 0.169],
      [0.61, -0.206, 0.323, 0.116],
    ]) {
      line(rose, [0.578, y - 0.124, 0.398], [x, y, z], 0.018);
      // Layer clusters of short needle sprays over shaded foliage.
      const tips = [];
      for (let j = 0; j < 66; j++) {
        const a = rand() * tau,
          t = Math.sqrt(rand()) * r;
        const u = x + t * Math.cos(a),
          v = y + 0.046 - t * 0.32 + rand() * 0.031,
          w = z + t * Math.sin(a);
        mesh(new T.DodecahedronGeometry(0.047), pine, u, v, w).scale.y = 0.62;
        for (let m = 0; m < 30; m++) {
          const angle = rand() * tau,
            dx = Math.sin(angle),
            dz = Math.cos(angle),
            len = 0.045 + 0.04 * rand();
          tips.push(
            u - dz * 0.009,
            v,
            w + dx * 0.009,
            u + dx * len,
            v + rand() * 0.063,
            w + dz * len,
            u + dz * 0.009,
            v,
            w - dx * 0.009,
          );
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(tips, 3));
      geo.computeVertexNormals();
      mesh(geo, surface(0x869637, 0.76, 0, { side: T.DoubleSide }));
    }
    for (let i = 0; i < 44; i++) {
      const x = i < 34 ? 0.464 + rand() * 0.315 : -0.828 + rand() * 0.377;
      const z = i < 34 ? rand() * 1.29 - 0.6 : 0.599 + rand() * 0.106;
      mesh(new T.DodecahedronGeometry(0.041 + rand() * 0.062), i % 5 ? moss : stone, x, -0.611, z).scale.y =
        i % 5 ? 0.64 : 1.58;
    }
  }
  const builders = [guitar, turntable, headphones, football, tactics, clock, prism, keycap, garden];
  const poses = [
    [0.12, -0.34],
    [0.79, -0.35],
    [0.19, -0.64],
    [0.08, -0.12],
    [0.94, 0.36],
    [0.115, -0.42],
    [0.21, -0.39],
    [0.62, -0.37],
    [0.245, -0.52],
  ];
  const cache = new Map();
  return function (code) {
    const id = Number(code.replace(/\D/g, '')) - 1;
    if (cache.has(id)) return cache.get(id);
    seed = 12345 + id;
    root = new T.Group();
    builders[id]();
    const model = batch(id),
      scene = new T.Scene(),
      pivot = new T.Group();
    scene.environment = studio;
    scene.environmentIntensity = 0.79;
    const key = new T.DirectionalLight(0xffefdc, 2.35);
    key.position.set(-3, 4, 3);
    const rim = new T.DirectionalLight(0xbcdfff, 2.02);
    rim.position.set(3, 2, -3);
    if ([1, 2, 4, 5, 7, 8].includes(id)) {
      key.castShadow = true;
      key.shadow.mapSize.set(512, 512);
      Object.assign(key.shadow.camera, { left: -1.35, right: 1.35, top: 1.35, bottom: -1.35, near: 3, far: 8 });
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.normalBias = 0.007;
      key.shadow.bias = -0.0003;
      key.shadow.radius = 2;
      for (const part of model.children) part.castShadow = part.receiveShadow = !part.material.transparent;
    }
    scene.add(key, rim, new T.HemisphereLight(0xfff4ef, 0xc5a092, 0.64), pivot);
    pivot.add(model);
    const [pitch, yaw] = poses[id];
    pivot.rotation.set(pitch, yaw, 0);
    pivot.updateMatrixWorld(true);
    // Frame the resting view tightly. Keep its center fixed as the viewer rotates.
    const bounds = new T.Box3().setFromObject(model, true),
      size = bounds.getSize(V());
    model.position.copy(bounds.getCenter(V())).applyQuaternion(pivot.quaternion.clone().invert()).negate();
    const span = Math.max(size.x, size.y) * 1.12;
    // Precompute the maximum diameter about the pivot for free rotation.
    let radiusSq = 0;
    const v = V();
    for (const child of model.children) {
      const a = child.geometry.attributes.position;
      for (let i = 0; i < a.count; i++)
        radiusSq = Math.max(radiusSq, v.fromBufferAttribute(a, i).add(model.position).lengthSq());
    }
    const result = { scene, pivot, pitch, yaw, span, diameter: Math.sqrt(radiusSq) * 2.07 };
    cache.set(id, result);
    return result;
  };
};
