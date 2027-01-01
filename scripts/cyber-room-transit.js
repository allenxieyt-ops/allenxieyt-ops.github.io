/* Room 07 · curved elevated rail, five-car commuter train, street traffic and pedestrians. */
(function () {
  'use strict';

  function buildTransit(ctx) {
    var T = ctx.T, scene = ctx.scene, state = ctx.state || {};
    var L = window.CyberRoomLayout;
    if (!L || !T) return { name: 'transit' };
    var PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
    var root = new T.Group();
    root.name = 'neo-tokyo-transit';
    root.position.set(0, L.yBase, L.zBase);
    root.scale.setScalar(L.k);
    scene.add(root);

    // ------------------------------------------------------------ RNG
    function mulberry(seed) {
      var a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        var t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function rr(r, a, b) { return a + (b - a) * r(); }

    // ------------------------------------------------------- Batch helper
    function Batch(useUV, useColor) {
      this.p = []; this.u = []; this.c = [];
      this.useUV = useUV !== false; this.useColor = useColor !== false;
    }
    Batch.prototype.tri = function (a, b, c, ua, ub, uc, col) {
      this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      if (this.useUV) {
        var u0 = ua || [0, 0], u1 = ub || u0, u2 = uc || u0;
        this.u.push(u0[0], u0[1], u1[0], u1[1], u2[0], u2[1]);
      }
      if (this.useColor) {
        if (Array.isArray(col[0])) this.c.push(col[0][0], col[0][1], col[0][2], col[1][0], col[1][1], col[1][2], col[2][0], col[2][1], col[2][2]);
        else for (var i = 0; i < 3; i++) this.c.push(col[0], col[1], col[2]);
      }
    };
    Batch.prototype.quad = function (a, b, c, d, ua, ub, uc, ud, col) {
      if (Array.isArray(col[0])) {
        this.tri(a, b, c, ua, ub, uc, [col[0], col[1], col[2]]);
        this.tri(a, c, d, ua, uc, ud, [col[0], col[2], col[3]]);
      } else {
        this.tri(a, b, c, ua, ub, uc, col);
        this.tri(a, c, d, ua, uc, ud, col);
      }
    };
    Batch.prototype.geometry = function () {
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      if (this.useUV) g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
      if (this.useColor) g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      g.computeBoundingSphere();
      return g;
    };
    function mulC(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

    function boxN(B, x0, x1, y0, y1, z0, z1, col, topCol) {
      var top = topCol || mulC(col, 1.08);
      B.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], null, null, null, null, mulC(col, 0.94));
      B.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], null, null, null, null, mulC(col, 0.86));
      B.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], null, null, null, null, col);
      B.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], null, null, null, null, mulC(col, 0.68));
      B.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], null, null, null, null, top);
      B.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], null, null, null, null, mulC(col, 0.5));
    }
    function boxT(B, x0, x1, y0, y1, z0, z1, col, tile, topCol) {
      var top = topCol || mulC(col, 1.08);
      var U = tile || 4;
      function uv(u, v) { return [u / U, v / U]; }
      B.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], uv(0, 0), uv(x1 - x0, 0), uv(x1 - x0, y1 - y0), uv(0, y1 - y0), mulC(col, 0.94));
      B.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], uv(0, 0), uv(x1 - x0, 0), uv(x1 - x0, y1 - y0), uv(0, y1 - y0), mulC(col, 0.86));
      B.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], uv(0, 0), uv(z1 - z0, 0), uv(z1 - z0, y1 - y0), uv(0, y1 - y0), col);
      B.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], uv(0, 0), uv(z1 - z0, 0), uv(z1 - z0, y1 - y0), uv(0, y1 - y0), mulC(col, 0.68));
      B.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], uv(0, 0), uv(x1 - x0, 0), uv(x1 - x0, z1 - z0), uv(0, z1 - z0), top);
    }
    function boxRot(B, cx, cy, cz, ry, w, h, d, col, topCol) {
      var c = cos(ry), s = sin(ry);
      function pt(lx, ly, lz) { return [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c]; }
      var hx = w / 2, hy = h / 2, hz = d / 2;
      var p000 = pt(-hx, -hy, -hz), p100 = pt(hx, -hy, -hz), p010 = pt(-hx, hy, -hz), p110 = pt(hx, hy, -hz);
      var p001 = pt(-hx, -hy, hz), p101 = pt(hx, -hy, hz), p011 = pt(-hx, hy, hz), p111 = pt(hx, hy, hz);
      B.quad(p001, p101, p111, p011, null, null, null, null, mulC(col, 0.94));
      B.quad(p100, p000, p010, p110, null, null, null, null, mulC(col, 0.86));
      B.quad(p101, p100, p110, p111, null, null, null, null, col);
      B.quad(p000, p001, p011, p010, null, null, null, null, mulC(col, 0.68));
      B.quad(p011, p111, p110, p010, null, null, null, null, topCol || mulC(col, 1.08));
    }
    function beam(B, p0, p1, r, col) {
      var dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
      var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 1e-5) return;
      dx /= len; dy /= len; dz /= len;
      var ux, uy, uz;
      if (Math.abs(dy) < 0.92) { ux = -dz; uy = 0; uz = dx; }
      else { ux = 0; uy = dz; uz = -dy; }
      var ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
      ux = ux / ul * r; uy = uy / ul * r; uz = uz / ul * r;
      var vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
      var A = [], C = [];
      [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(function (s) {
        A.push([p0[0] + s[0] * ux + s[1] * vx, p0[1] + s[0] * uy + s[1] * vy, p0[2] + s[0] * uz + s[1] * vz]);
        C.push([p1[0] + s[0] * ux + s[1] * vx, p1[1] + s[0] * uy + s[1] * vy, p1[2] + s[0] * uz + s[1] * vz]);
      });
      for (var i = 0; i < 4; i++) {
        var j = (i + 1) % 4;
        B.quad(A[i], A[j], C[j], C[i], null, null, null, null, col);
      }
    }
    function cylY(B, cx, y, cz, r0, r1, h, segs, col) {
      var y1 = y + h;
      for (var i = 0; i < segs; i++) {
        var a0 = i / segs * PI * 2, a1 = (i + 1) / segs * PI * 2;
        B.quad(
          [cx + r0 * cos(a0), y, cz + r0 * sin(a0)],
          [cx + r0 * cos(a1), y, cz + r0 * sin(a1)],
          [cx + r1 * cos(a1), y1, cz + r1 * sin(a1)],
          [cx + r1 * cos(a0), y1, cz + r1 * sin(a0)],
          null, null, null, null, col);
      }
    }
    function discY(B, cx, y, cz, r, segs, col) {
      for (var i = 0; i < segs; i++) {
        var a0 = i / segs * PI * 2, a1 = (i + 1) / segs * PI * 2;
        B.tri([cx, y, cz], [cx + r * cos(a1), y, cz + r * sin(a1)], [cx + r * cos(a0), y, cz + r * sin(a0)], null, null, null, col);
      }
    }

    // ------------------------------------------------------- Textures
    function canvasTex(w, h, draw, clamp) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); draw(g, w, h);
      var t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
      t.anisotropy = 4;
      return t;
    }
    var concreteTex = canvasTex(256, 256, function (g) {
      var rnd = mulberry(6102);
      g.fillStyle = '#586270'; g.fillRect(0, 0, 256, 256);
      for (var i = 0; i < 900; i++) {
        var v = 55 + Math.round(rnd() * 70);
        g.fillStyle = 'rgba(' + v + ',' + (v + 8) + ',' + (v + 16) + ',' + (0.07 + rnd() * 0.2).toFixed(3) + ')';
        g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 5, 1 + rnd() * 3);
      }
      g.strokeStyle = 'rgba(20,26,34,0.42)'; g.lineWidth = 2;
      g.strokeRect(1, 1, 254, 254);
      g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 128); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
      for (var s = 0; s < 12; s++) {
        var x = rnd() * 256, y = rnd() * 120, h = 30 + rnd() * 120;
        var gr = g.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, 'rgba(10,16,22,0.28)'); gr.addColorStop(1, 'rgba(10,16,22,0)');
        g.fillStyle = gr; g.fillRect(x, y, 1 + rnd() * 4, h);
      }
    });
    var glowTex = canvasTex(64, 64, function (g) {
      var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.18, 'rgba(255,255,255,0.7)');
      gr.addColorStop(0.48, 'rgba(255,255,255,0.18)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }, true);

    // ------------------------------------------------------ Static viaduct
    var conc = new Batch(true, true);
    var metal = new Batch(false, true);
    (function buildViaduct() {
      var D0 = 8, D1 = 156, step = 0.75;
      function railAt(d) {
        var dx = L.railDX(d), inv = 1 / Math.sqrt(dx * dx + 1);
        // tangent along increasing D: (dx, -1)/n ; lateral right (+X) normal = (1, dx)/n
        return { x: L.railX(d), z: -d, nx: inv, nz: dx * inv, tx: dx * inv, tz: -inv };
      }
      function pt(f, lat, y) { return [f.x + f.nx * lat, y, f.z + f.nz * lat]; }
      var C = { top: [0.2, 0.23, 0.27], side: [0.32, 0.36, 0.41], low: [0.16, 0.19, 0.23], bot: [0.075, 0.09, 0.115], bal: [0.2, 0.23, 0.28] };
      var tile = 4;
      var prev = null;
      for (var d = D0; d <= D1 + 1e-6; d += step) {
        var dd = Math.min(d, D1);
        var f = railAt(dd);
        if (!prev) { prev = f; continue; }
        var a = prev, b = f;
        // deck slab: top y11.40, bottom y10.42, half width 3.15
        var hw = 3.15, topY = 11.40, botY = 10.42;
        // top
        conc.quad(pt(a, -hw, topY), pt(b, -hw, topY), pt(b, hw, topY), pt(a, hw, topY),
          [0, -dd / tile], [0, -dd / tile], [2 * hw / tile, -dd / tile], [2 * hw / tile, -dd / tile], C.top);
        // sides & bottom
        [-1, 1].forEach(function (side) {
          var lat = side * hw;
          var aT = pt(a, lat, topY), bT = pt(b, lat, topY), aB = pt(a, lat, botY), bB = pt(b, lat, botY);
          if (side > 0) conc.quad(aT, aB, bB, bT, [0, 0], [0, 1], [1, 1], [1, 0], C.side);
          else conc.quad(aB, aT, bT, bB, [0, 0], [0, 1], [1, 1], [1, 0], mulC(C.side, 0.82));
          // low parapet wall on deck + steel guard rail
          var pT = pt(a, lat, topY + 0.88), pB = pt(b, lat, topY + 0.88);
          var pT0 = pt(a, lat, topY), pB0 = pt(b, lat, topY);
          conc.quad(pT0, pB0, pB, pT, [0, 0], [0, 0], [0, 0], [0, 0], side > 0 ? C.bal : mulC(C.bal, 0.88));
          // inner face
          var inLat = side * (hw - 0.14);
          var q0 = pt(a, inLat, topY), q1 = pt(b, inLat, topY), q2 = pt(b, inLat, topY + 0.88), q3 = pt(a, inLat, topY + 0.88);
          conc.quad(q0, q1, q2, q3, [0, 0], [0, 0], [0, 0], [0, 0], mulC(C.bal, 0.7));
          // handrail
          beam(metal, pt(a, side * (hw - 0.07), topY + 1.32), pt(b, side * (hw - 0.07), topY + 1.32), 0.035, [0.16, 0.2, 0.24]);
        });
        // bottom
        conc.quad(pt(a, -hw, botY), pt(b, -hw, botY), pt(b, hw, botY), pt(a, hw, botY),
          [0, 0], [1, 0], [1, 1], [0, 1], C.bot);
        // rails (two) + bright railhead strip
        [-0.535, 0.535].forEach(function (lat) {
          var rw = 0.045;
          // web/side
          metal.quad(pt(a, lat - rw, 11.54), pt(b, lat - rw, 11.54), pt(b, lat - rw, 11.70), pt(a, lat - rw, 11.70), null, null, null, null, [0.08, 0.1, 0.12]);
          metal.quad(pt(a, lat + rw, 11.70), pt(b, lat + rw, 11.70), pt(b, lat + rw, 11.54), pt(a, lat + rw, 11.54), null, null, null, null, [0.11, 0.13, 0.16]);
          // polished top
          metal.quad(pt(a, lat - rw, 11.70), pt(b, lat - rw, 11.70), pt(b, lat + rw, 11.70), pt(a, lat + rw, 11.70), null, null, null, null, [0.62, 0.7, 0.78]);
        });
        // sleeper every ~0.68m approximated by sampling step: add every segment (step .75 close enough)
        var sBox = [0.085, 0.075, 0.065];
        var sw = 1.18;
        var a0 = pt(a, -sw, 11.40), a1 = pt(a, sw, 11.40), b0 = pt(b, -sw, 11.40), b1 = pt(b, sw, 11.40);
        // sleeper top at 11.54: box per segment edge
        var st = 11.54;
        var sA0 = pt(a, -sw, st), sA1 = pt(a, sw, st), sB0 = pt(b, -sw, st), sB1 = pt(b, sw, st);
        metal.quad(sA0, sA1, sB1, sB0, null, null, null, null, sBox);
        metal.quad(pt(a, -sw, 11.40), pt(a, -sw, st), pt(a, sw, st), pt(a, sw, 11.40), null, null, null, null, mulC(sBox, 0.6));
        prev = f;
      }
      // Catenary portals
      var mastDs = [17, 35, 44, 62, 80, 98, 116, 134, 150];
      mastDs.forEach(function (md) {
        var f = railAt(md);
        var baseY = 11.40, topY = 17.35;
        var lat = 2.95;
        [-1, 1].forEach(function (side) {
          var b0 = pt(f, side * lat, baseY), t0 = pt(f, side * lat, topY);
          beam(metal, b0, t0, 0.07, [0.055, 0.07, 0.085]);
          // insulator
          cylY(metal, b0[0], topY - 0.4, b0[2], 0.11, 0.11, 0.36, 6, [0.16, 0.2, 0.24]);
          // cantilever to track center
          var tip = pt(f, side * 0.35, 16.45);
          beam(metal, [b0[0], topY - 0.25, b0[2]], tip, 0.035, [0.085, 0.105, 0.13]);
          beam(metal, [b0[0], 16.3, b0[2]], [tip[0], 16.42, tip[2]], 0.025, [0.075, 0.09, 0.11]);
        });
        // portal cross beam
        beam(metal, pt(f, -lat, topY), pt(f, lat, topY), 0.055, [0.07, 0.085, 0.105]);
      });
      // contact wire + messenger wire + droppers along the curve
      var wireCol = [0.24, 0.28, 0.33], messCol = [0.15, 0.18, 0.21];
      var pPrev = null, mPrev = null;
      for (var wd = D0; wd <= D1; wd += 2.0) {
        var fw = railAt(wd);
        var cw = [fw.x, 16.05, fw.z];
        if (pPrev) { beam(metal, pPrev, cw, 0.012, wireCol); }
        pPrev = cw;
        // messenger wire sag between mastDs
        var nearest = 0;
        for (var mi = 0; mi < mastDs.length - 1; mi++) { if (wd >= mastDs[mi] && wd <= mastDs[mi + 1]) { nearest = mi; break; } if (wd > mastDs[mastDs.length - 1]) nearest = mastDs.length - 2; }
        var da = mastDs[nearest], db = mastDs[nearest + 1] || da + 18;
        var t = Math.max(0, Math.min(1, (wd - da) / Math.max(1, db - da)));
        var sag = 0.45 * Math.sin(t * PI);
        var mw = [fw.x, 16.95 - sag, fw.z];
        if (mPrev) beam(metal, mPrev, mw, 0.011, messCol);
        mPrev = mw;
        if (Math.round(wd) % 6 === 0) beam(metal, mw, cw, 0.008, [0.14, 0.17, 0.2]);
      }
      // Piers
      var pierCol = [0.32, 0.36, 0.42], pierLow = [0.18, 0.22, 0.27], capCol = [0.36, 0.4, 0.47];
      var pierDs = [18, 30, 40.2, 58.0, 68, 80, 92, 104, 116, 128, 142];
      pierDs.forEach(function (pd) {
        var f = railAt(pd);
        var ang = Math.atan2(1, L.railDX(pd));
        var px = f.x, pz = f.z;
        // column base at ground, cap under deck
        boxRot(conc, px, 2.25, pz, ang, 1.9, 4.5, 1.45, pierLow, [0.19, 0.22, 0.26]);
        boxRot(conc, px, 6.8, pz, ang, 1.75, 4.6, 1.35, pierCol, [0.29, 0.33, 0.38]);
        // chamfered cap beam
        boxRot(conc, px, 9.75, pz, ang, 5.4, 0.9, 1.65, capCol, [0.32, 0.36, 0.42]);
        boxRot(conc, px, 10.24, pz, ang, 4.6, 0.28, 1.35, mulC(capCol, 0.7));
        // bearing blocks
        [-1.3, 1.3].forEach(function (off) {
          boxRot(metal, px + f.nx * off, 10.48, pz + f.nz * off, ang, 0.7, 0.16, 1.0, [0.045, 0.055, 0.07]);
        });
        // footing
        boxRot(conc, px, 0.33, pz, ang, 2.7, 0.66, 2.2, [0.16, 0.19, 0.23]);
        // hazard stripe near street piers (D ~40,58)
        if (Math.abs(pd - 40.2) < 0.5 || Math.abs(pd - 58.0) < 0.5) {
          for (var hz = 0; hz < 5; hz++) {
            var yy = 1.05 + hz * 0.22;
            boxRot(metal, px, yy, pz, ang, 1.93, 0.22, 1.47, hz % 2 ? [0.46, 0.38, 0.06] : [0.025, 0.03, 0.035]);
          }
        }
      });
    })();

    var concMat = new T.MeshBasicMaterial({ map: concreteTex, vertexColors: true, side: T.DoubleSide, color: new T.Color(2.05, 2.25, 2.55) });
    var concMesh = new T.Mesh(conc.geometry(), concMat);
    concMesh.name = 'transit-viaduct';
    concMesh.castShadow = false; concMesh.receiveShadow = false; concMesh.layers.enable(1);
    root.add(concMesh);
    var metalMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    var metalMesh = new T.Mesh(metal.geometry(), metalMat);
    metalMesh.name = 'transit-rail-metal';
    metalMesh.castShadow = false; metalMesh.receiveShadow = false; metalMesh.layers.enable(1);
    root.add(metalMesh);

    // Warm maintenance lights along the viaduct edge + pier hazard lamps
    (function () {
      var pos = [], col = [];
      for (var dd = 12; dd <= 150; dd += 11.5) {
        var rx = L.railX(dd);
        var dx = L.railDX(dd), inv = 1 / Math.sqrt(dx * dx + 1);
        var side = (Math.round(dd / 11.5) % 2) ? 1 : -1;
        var lat = 3.08 * side;
        pos.push(rx + inv * lat, 10.28, -(dd + dx * inv * lat));
        col.push(1.15, 0.78, 0.36);
      }
      // soft warm light at piers next to the cross street
      [[40.2, 2.0], [58.0, 2.0]].forEach(function (p) {
        pos.push(L.railX(p[0]) - 0.95, p[1], -p[0]);
        col.push(1.3, 0.86, 0.42);
      });
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      var pm = new T.PointsMaterial({
        map: glowTex, size: 0.85, sizeAttenuation: true, vertexColors: true,
        transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false
      });
      var pts = new T.Points(g, pm);
      pts.name = 'transit-viaduct-lights';
      pts.frustumCulled = false;
      pts.layers.enable(1);
      root.add(pts);
    })();

    // ---------------------------------------------------------- Train
    function buildCarGeometry(kind) {
      // kind: 'front' | 'mid' | 'rear'
      var rnd = mulberry(kind === 'front' ? 9101 : kind === 'rear' ? 9102 : 9103);
      var B = new Batch(false, true);
      var steel = [0.24, 0.27, 0.31], roof = [0.36, 0.4, 0.46], dark = [0.02, 0.026, 0.034];
      var stripe = [0.95, 0.06, 0.035], glass = [0.014, 0.024, 0.04];
      var warm = [1.3, 0.72, 0.25], warmDim = [0.42, 0.24, 0.085], amber = [1.6, 0.8, 0.15];
      var head = [3.6, 2.9, 2.0], tail = [3.5, 0.08, 0.045];
      var bodyBottom = 0.72, bodyTop = 3.22;
      // lower body shell
      boxN(B, -8.5, 8.5, bodyBottom, bodyTop, -1.44, 1.44, steel, mulC(steel, 1.05));
      // roof arc
      var rSeg = 4;
      for (var r = 0; r < rSeg; r++) {
        var z0 = -1.44 + (r / rSeg) * 2.88, z1 = -1.44 + ((r + 1) / rSeg) * 2.88;
        // curved top approximated with 2 slopes per side; use straight slightly raised center
        var y0 = 3.22, y1 = 3.22;
        var zc0 = z0, zc1 = z1;
        if (z0 < -0.9) { y0 = 3.22 + (-0.9 - z0) * 0.55; }
        if (z1 < -0.9) { y1 = 3.22 + (-0.9 - z1) * 0.55; }
        if (z0 > 0.9) { y0 = 3.22 + (z0 - 0.9) * 0.55; }
        if (z1 > 0.9) { y1 = 3.22 + (z1 - 0.9) * 0.55; }
        B.quad([-8.5, y1, z1], [8.5, y1, z1], [8.5, y0, z0], [-8.5, y0, z0], null, null, null, null, roof);
      }
      // underframe
      boxN(B, -8.1, 8.1, 0.3, 0.72, -1.25, 1.25, [0.045, 0.055, 0.07]);
      // skirts
      boxN(B, -8.4, 8.4, 0.45, 0.72, -1.47, 1.47, [0.085, 0.1, 0.12]);
      // bogies + wheels
      [-6.1, 6.1].forEach(function (bx) {
        boxN(B, bx - 1.35, bx + 1.35, 0.12, 0.62, -1.08, 1.08, [0.035, 0.045, 0.055]);
        [-0.86, 0.86].forEach(function (wx) {
          [-0.535, 0.535].forEach(function (wz) {
            // wheel disk-ish block
            boxN(B, bx + wx - 0.18, bx + wx + 0.18, 0.0, 0.84, wz - 0.11, wz + 0.11, [0.022, 0.026, 0.03]);
          });
        });
        // suspension springs hints
        boxN(B, bx - 1.0, bx + 1.0, 0.22, 0.4, 1.09, 1.16, [0.08, 0.095, 0.11]);
        boxN(B, bx - 1.0, bx + 1.0, 0.22, 0.4, -1.16, -1.09, [0.08, 0.095, 0.11]);
      });
      // end gangway dark connector
      if (kind !== 'front') boxN(B, -8.82, -8.46, 1.1, 3.05, -1.1, 1.1, [0.012, 0.016, 0.022]);
      if (kind !== 'rear') boxN(B, 8.46, 8.82, 1.1, 3.05, -1.1, 1.1, [0.012, 0.016, 0.022]);
      // side windows / doors / stripes
      [1, -1].forEach(function (side) {
        var zo = side * 1.455;
        var zz0 = side > 0 ? zo - 0.01 : zo - 0.02;
        var zz1 = side > 0 ? zo + 0.02 : zo + 0.01;
        // vermilion waist stripe
        boxN(B, -8.5, 8.5, 1.43, 1.66, Math.min(zo - 0.025, zo + 0.025), Math.max(zo - 0.025, zo + 0.025), stripe);
        // windows: 6 bays
        for (var i = 0; i < 6; i++) {
          var wx = -7.55 + i * 2.62;
          var ww = 1.62;
          // door seam
          var dx = wx + ww / 2 + 0.5;
          boxN(B, dx - 0.025, dx + 0.025, 0.86, 3.14, Math.min(side * 1.46, side * 1.48), Math.max(side * 1.46, side * 1.48), dark);
          boxN(B, wx - ww / 2, wx + ww / 2, 1.86, 2.84, Math.min(zo, zo + side * 0.03), Math.max(zo, zo + side * 0.03), warm);
          // window dividers
          boxN(B, wx - 0.045, wx + 0.045, 1.86, 2.84, Math.min(zo + side * 0.028, zo + side * 0.038), Math.max(zo + side * 0.028, zo + side * 0.038), [0.03, 0.025, 0.02]);
          // door window
          boxN(B, dx - 0.34, dx + 0.34, 1.9, 2.78, Math.min(zo, zo + side * 0.03), Math.max(zo, zo + side * 0.03), warmDim);
        }
        // saloon lit bottom edge strip
        boxN(B, -8.3, 8.3, 2.86, 2.96, Math.min(zo, zo + side * 0.03), Math.max(zo, zo + side * 0.03), [0.62, 0.42, 0.19]);
        // handrail / roof gutter line
        boxN(B, -8.5, 8.5, 3.14, 3.2, Math.min(zo, zo + side * 0.02), Math.max(zo, zo + side * 0.02), [0.3, 0.35, 0.41]);
      });
      // roof equipment
      var acPositions = kind === 'mid' ? [-5.4, 2.2] : [-5.0, 3.0];
      acPositions.forEach(function (ax) {
        boxN(B, ax - 1.55, ax + 1.55, 3.42, 3.88, -0.95, 0.95, [0.11, 0.13, 0.16], [0.15, 0.18, 0.21]);
        // fans
        [ax - 0.72, ax + 0.72].forEach(function (fx) {
          cylY(B, fx, 3.88, 0, 0.36, 0.36, 0.035, 10, [0.035, 0.045, 0.055]);
          discY(B, fx, 3.92, 0, 0.3, 10, [0.016, 0.022, 0.03]);
        });
        // brackets
        boxN(B, ax - 1.6, ax + 1.6, 3.36, 3.42, -0.99, -0.92, [0.06, 0.075, 0.09]);
        boxN(B, ax - 1.6, ax + 1.6, 3.36, 3.42, 0.92, 0.99, [0.06, 0.075, 0.09]);
      });
      // roof seams / maintenance grooves
      for (var gx = -7.5; gx <= 7.5; gx += 2.5) {
        boxN(B, gx - 0.03, gx + 0.03, 3.38, 3.405, -1.0, 1.0, [0.08, 0.1, 0.12]);
      }
      // pantograph on mid car (index 2)
      if (kind === 'mid') {
        var px = 0.2;
        [-0.5, 0.5].forEach(function (pz) {
          cylY(B, px - 0.55, 3.38, pz, 0.11, 0.1, 0.26, 6, [0.38, 0.42, 0.46]);
          cylY(B, px + 0.55, 3.38, pz, 0.11, 0.1, 0.26, 6, [0.38, 0.42, 0.46]);
        });
        beam(B, [px - 0.55, 3.66, -0.5], [px + 0.3, 4.12, -0.18], 0.035, [0.18, 0.21, 0.25]);
        beam(B, [px - 0.55, 3.66, 0.5], [px + 0.3, 4.12, 0.18], 0.035, [0.18, 0.21, 0.25]);
        beam(B, [px + 0.3, 4.12, -0.18], [px + 0.62, 4.32, -0.62], 0.03, [0.22, 0.26, 0.3]);
        beam(B, [px + 0.3, 4.12, 0.18], [px + 0.62, 4.32, 0.62], 0.03, [0.22, 0.26, 0.3]);
        beam(B, [px + 0.62, 4.32, -0.7], [px + 0.62, 4.32, 0.7], 0.04, [0.3, 0.34, 0.38]);
        // roof cable boxes
        boxN(B, -2.9, -2.4, 3.38, 3.66, -0.35, 0.35, [0.18, 0.22, 0.26]);
      }
      // ends
      if (kind === 'front') {
        // dark wrap windshield, destination screen, headlights
        boxN(B, 8.5, 8.55, 2.0, 3.08, -1.12, 1.12, glass);
        boxN(B, 8.52, 8.58, 2.52, 2.95, -0.5, 0.5, [0.006, 0.01, 0.016]);
        boxN(B, 8.54, 8.6, 2.84, 3.04, -0.62, 0.62, amber);
        // headlights pairs
        [-0.92, 0.92].forEach(function (hz) {
          boxN(B, 8.5, 8.6, 1.1, 1.42, hz - 0.25, hz + 0.25, head);
          boxN(B, 8.51, 8.59, 0.94, 1.02, hz - 0.28, hz + 0.28, [0.9, 0.65, 0.32]);
        });
        // cowcatcher / lower skirt
        boxN(B, 8.5, 8.68, 0.42, 0.82, -1.05, 1.05, [0.045, 0.055, 0.07]);
        // wipers
        boxN(B, 8.56, 8.6, 2.1, 2.65, -0.3, -0.26, [0.008, 0.01, 0.014]);
        boxN(B, 8.56, 8.6, 2.1, 2.65, 0.26, 0.3, [0.008, 0.01, 0.014]);
      } else if (kind === 'rear') {
        boxN(B, -8.55, -8.5, 2.0, 3.08, -1.12, 1.12, glass);
        [-0.9, 0.9].forEach(function (hz) {
          boxN(B, -8.58, -8.5, 1.12, 1.34, hz - 0.18, hz + 0.18, tail);
        });
        boxN(B, -8.68, -8.5, 0.42, 0.82, -1.05, 1.05, [0.045, 0.055, 0.07]);
      } else {
        // middle cars have dark end windows/gangway only
        [-8.52, 8.52].forEach(function (ex) {
          boxN(B, Math.min(ex, ex + 0.04), Math.max(ex, ex + 0.04), 1.5, 2.95, -1.05, 1.05, [0.015, 0.02, 0.028]);
        });
      }
      return B.geometry();
    }

    var trainMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    var carGeos = { front: buildCarGeometry('front'), mid: buildCarGeometry('mid'), rear: buildCarGeometry('rear') };
    var CAR_LEN = 17.0, CAR_PITCH = 17.5, CAR_BOGIE = 6.1, CAR_COUNT = 5;
    var cars = [];
    for (var ci = 0; ci < CAR_COUNT; ci++) {
      var kind = ci === 0 ? 'front' : ci === CAR_COUNT - 1 ? 'rear' : 'mid';
      var mesh = new T.Mesh(carGeos[kind], trainMat);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.name = 'train-car-' + ci;
      mesh.castShadow = false; mesh.receiveShadow = false;
      root.add(mesh);
      cars.push(mesh);
    }
    // train light glow points
    var trainGlowGeo = new T.BufferGeometry();
    var trainGlowPos = new Float32Array(4 * 3), trainGlowCol = new Float32Array(4 * 3);
    var tgPos = new T.BufferAttribute(trainGlowPos, 3), tgCol = new T.BufferAttribute(trainGlowCol, 3);
    tgPos.setUsage(T.DynamicDrawUsage); tgCol.setUsage(T.DynamicDrawUsage);
    trainGlowGeo.setAttribute('position', tgPos);
    trainGlowGeo.setAttribute('color', tgCol);
    var trainGlowMat = new T.PointsMaterial({
      map: glowTex, size: 1.15, sizeAttenuation: true, vertexColors: true,
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false
    });
    var trainGlow = new T.Points(trainGlowGeo, trainGlowMat);
    trainGlow.frustumCulled = false; trainGlow.renderOrder = 5; trainGlow.name = 'train-lights';
    root.add(trainGlow);

    var tmpPos = new T.Vector3(), tmpF = [0, 0, 0], tmpR = [0, 0, 0], tmpMid = [0, 0, 0], tmpFwd = [0, 0, 0];
    var tmpMat = new T.Matrix4();
    function placeCar(mesh, sCenter) {
      var pf = L.sampleRail(sCenter + CAR_BOGIE);
      var pr = L.sampleRail(sCenter - CAR_BOGIE);
      tmpF[0] = pf.X; tmpF[1] = L.railTop; tmpF[2] = pf.z;
      tmpR[0] = pr.X; tmpR[1] = L.railTop; tmpR[2] = pr.z;
      tmpMid[0] = (tmpF[0] + tmpR[0]) / 2;
      tmpMid[1] = L.railTop;
      tmpMid[2] = (tmpF[2] + tmpR[2]) / 2;
      var fx = tmpF[0] - tmpR[0], fz = tmpF[2] - tmpR[2];
      var fl = Math.sqrt(fx * fx + fz * fz) || 1;
      fx /= fl; fz /= fl;
      // basis columns: X=forward, Y=up, Z=forward x up = (-fz, 0, fx)? Check: (fx,0,fz)x(0,1,0) = (-fz,0,fx)
      var zx = -fz, zz = fx;
      tmpMat.set(
        fx, 0, zx, tmpMid[0],
        0, 1, 0, tmpMid[1],
        fz, 0, zz, tmpMid[2],
        0, 0, 0, 1
      );
      mesh.matrix.copy(tmpMat);
      mesh.matrixWorldNeedsUpdate = true;
      return { x: tmpMid[0], z: tmpMid[2], fx: fx, fz: fz };
    }

    // -------------------------------------------------- Road traffic
    var vehicles = [];
    (function () {
      var rnd = mulberry(4410);
      function addMainLane(offset, dir, count, speed, phase) {
        for (var i = 0; i < count; i++) {
          var s0 = (i + phase) / count;
          vehicles.push({ type: 'main', offset: offset, dir: dir, count: count, idx: i, speed: speed, s0: s0, dMin: 10, dMax: 142, len: 4.4 });
        }
      }
      function addCrossLane(offset, dir, count, speed, phase) {
        for (var i = 0; i < count; i++) {
          var s0 = (i + phase) / count;
          vehicles.push({ type: 'cross', offset: offset, dir: dir, count: count, idx: i, speed: speed, s0: s0, dMin: -55, dMax: 55, len: 4.4 });
        }
      }
      // offsets in metres from centreline; left-hand traffic
      addMainLane(-1.25, 1, 4, 5.4, 0.15);   // away from camera, inner left
      addMainLane(-3.45, 1, 3, 4.6, 0.55);   // away, outer left
      addMainLane(1.25, -1, 4, 5.0, 0.35);   // toward camera, inner right
      addMainLane(3.45, -1, 3, 4.3, 0.75);   // toward, outer right
      addCrossLane(-2.4, 1, 3, 4.8, 0.2);    // moving +X on D<50 side
      addCrossLane(2.4, -1, 3, 4.5, 0.6);    // moving -X on D>50 side
    })();

    // Car geometry: local +X = front
    var carGeo = (function () {
      var B = new Batch(false, true);
      var body = [0.018, 0.024, 0.034], bodyTop = [0.036, 0.045, 0.06], glass = [0.006, 0.009, 0.014];
      var head = [3.2, 2.5, 1.6], tail = [3.1, 0.075, 0.045], amber = [1.3, 0.62, 0.13];
      // lower body (length 4.4, width 1.8)
      boxN(B, -2.2, 2.2, 0.34, 0.94, -0.9, 0.9, body, bodyTop);
      // upper cabin
      boxN(B, -1.25, 1.15, 0.94, 1.48, -0.78, 0.78, body, [0.028, 0.036, 0.048]);
      // windows bands
      boxN(B, -1.08, 0.98, 1.06, 1.38, -0.79, -0.77, glass);
      boxN(B, -1.08, 0.98, 1.06, 1.38, 0.77, 0.79, glass);
      boxN(B, 1.15, 1.17, 1.04, 1.38, -0.68, 0.68, glass);
      boxN(B, -1.27, -1.25, 1.04, 1.38, -0.68, 0.68, glass);
      // roof lamp (taxi)
      boxN(B, -0.25, 0.25, 1.48, 1.64, -0.16, 0.16, amber);
      // headlights
      [-0.6, 0.6].forEach(function (z) { boxN(B, 2.2, 2.24, 0.62, 0.78, z - 0.18, z + 0.18, head); });
      // tail lights
      [-0.62, 0.62].forEach(function (z) { boxN(B, -2.24, -2.2, 0.62, 0.78, z - 0.18, z + 0.18, tail); });
      // wheels
      [[-1.38, -0.86], [-1.38, 0.86], [1.38, -0.86], [1.38, 0.86]].forEach(function (p) {
        boxN(B, p[0] - 0.34, p[0] + 0.34, 0.0, 0.66, p[1] - 0.1, p[1] + 0.1, [0.004, 0.005, 0.006]);
      });
      // bumpers
      boxN(B, 2.2, 2.28, 0.3, 0.46, -0.86, 0.86, [0.01, 0.014, 0.018]);
      boxN(B, -2.28, -2.2, 0.3, 0.46, -0.86, 0.86, [0.01, 0.014, 0.018]);
      return B.geometry();
    })();
    var carMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    var trafficMesh = new T.InstancedMesh(carGeo, carMat, vehicles.length);
    trafficMesh.name = 'transit-traffic';
    trafficMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    trafficMesh.frustumCulled = false;
    root.add(trafficMesh);

    // Traffic glow points (head + tail per vehicle)
    var TRAFFIC_PTS = vehicles.length * 4;
    var trafPos = new Float32Array(TRAFFIC_PTS * 3), trafCol = new Float32Array(TRAFFIC_PTS * 3);
    var trafPosAttr = new T.BufferAttribute(trafPos, 3), trafColAttr = new T.BufferAttribute(trafCol, 3);
    trafPosAttr.setUsage(T.DynamicDrawUsage); trafColAttr.setUsage(T.DynamicDrawUsage);
    var trafGeo = new T.BufferGeometry();
    trafGeo.setAttribute('position', trafPosAttr); trafGeo.setAttribute('color', trafColAttr);
    var trafMat = new T.PointsMaterial({
      map: glowTex, size: 0.78, sizeAttenuation: true, vertexColors: true,
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false
    });
    var trafficGlow = new T.Points(trafGeo, trafMat);
    trafficGlow.name = 'transit-traffic-lights';
    trafficGlow.frustumCulled = false; trafficGlow.renderOrder = 5;
    root.add(trafficGlow);

    var carDummy = new T.Object3D();
    function updateTraffic(time) {
      for (var i = 0; i < vehicles.length; i++) {
        var v = vehicles[i];
        var span = v.dMax - v.dMin;
        var travel = ((v.s0 + time * v.speed / span) % 1 + 1) % 1;
        var t = travel;
        var x, z, ry;
        var fade = Math.min(1, t * 14) * Math.min(1, (1 - t) * 14);
        if (v.type === 'main') {
          var D = v.dir > 0 ? v.dMin + t * span : v.dMax - t * span;
          x = L.mainX(D) + v.offset;
          z = -D;
          var dirx = L.mainDX() * v.dir * 6, dirz = -v.dir * 6;
          ry = Math.atan2(-dirz, dirx);
        } else {
          var X = v.dir > 0 ? v.dMin + t * span : v.dMax - t * span;
          x = X;
          z = -(50 + v.offset);
          ry = v.dir > 0 ? 0 : PI;
        }
        carDummy.position.set(x, 0.0, z);
        carDummy.rotation.set(0, ry, 0);
        var sc = Math.max(0.0001, fade);
        carDummy.scale.set(sc, sc, sc);
        carDummy.updateMatrix();
        trafficMesh.setMatrixAt(i, carDummy.matrix);
        // glow points: front and rear
        var c = Math.cos(ry), s = Math.sin(ry);
        // rotate local (lx,lz) to world local_x = lx*c + lz*s? Object3D rotation Y: x'=x*c+z*s, z'=-x*s+z*c
        var base = i * 12;
        var lights = [
          [2.35, 0.72, -0.22, 1.1, 0.86, 0.58, 1], [2.35, 0.72, 0.22, 1.1, 0.86, 0.58, 1],
          [-2.35, 0.7, -0.24, 1.05, 0.1, 0.07, 1], [-2.35, 0.7, 0.24, 1.05, 0.1, 0.07, 1]
        ];
        for (var l = 0; l < 4; l++) {
          var li = lights[l];
          var wxp = x + (li[0] * c + li[2] * s) * sc, wzp = z + (-li[0] * s + li[2] * c) * sc;
          var o = base + l * 3;
          trafPos[o] = wxp; trafPos[o + 1] = 0.7; trafPos[o + 2] = wzp;
          trafCol[o] = li[3] * fade; trafCol[o + 1] = li[4] * fade; trafCol[o + 2] = li[5] * fade;
        }
      }
      trafficMesh.instanceMatrix.needsUpdate = true;
      trafPosAttr.needsUpdate = true;
      trafColAttr.needsUpdate = true;
    }

    // ---------------------------------------------------- Pedestrians
    function buildPersonGeo() {
      var B = new Batch(false, true);
      var coat = [0.14, 0.17, 0.22], skin = [0.4, 0.33, 0.28], leg = [0.07, 0.08, 0.1];
      // legs
      boxN(B, -0.11, -0.02, 0.0, 0.82, -0.07, 0.07, leg);
      boxN(B, 0.02, 0.11, 0.0, 0.82, -0.07, 0.07, leg);
      // torso
      boxN(B, -0.19, 0.19, 0.78, 1.42, -0.13, 0.13, coat, [0.19, 0.23, 0.29]);
      // head
      cylY(B, 0, 1.42, 0, 0.13, 0.11, 0.25, 8, skin);
      // arm hints
      boxN(B, -0.26, -0.19, 0.86, 1.36, -0.08, 0.08, mulC(coat, 0.8));
      boxN(B, 0.19, 0.26, 0.86, 1.36, -0.08, 0.08, mulC(coat, 0.8));
      return B.geometry();
    }
    function buildUmbrellaGeo() {
      var B = new Batch(false, true);
      // 10-sided canopy approximated by cone from center y 2.16 radius .52 to bottom edge y 1.96
      var segs = 10, r = 0.52, yc = 2.17, ye = 1.95;
      for (var i = 0; i < segs; i++) {
        var a0 = i / segs * PI * 2, a1 = (i + 1) / segs * PI * 2;
        B.tri([0, yc, 0], [r * cos(a1), ye, r * sin(a1)], [r * cos(a0), ye, r * sin(a0)], null, null, null, [0.8, 0.85, 0.95]);
        // underside darker
        B.tri([0, yc - 0.02, 0], [r * cos(a0) * 0.96, ye - 0.015, r * sin(a0) * 0.96], [r * cos(a1) * 0.96, ye - 0.015, r * sin(a1) * 0.96], null, null, null, [0.3, 0.34, 0.4]);
      }
      // shaft
      boxN(B, -0.02, 0.02, 1.18, 2.2, -0.02, 0.02, [0.3, 0.33, 0.36]);
      return B.geometry();
    }
    var pedRnd = mulberry(6621);
    var peds = [];
    // static waiting crowds around corners and shop fronts
    function addPed(x, d, ry, tint, umbTint, moving) {
      peds.push({ x: x, d: d, ry: ry || rr(pedRnd, 0, PI * 2), tint: tint, umb: umbTint, move: moving || null });
    }
    var umbCols = [
      [0.035, 0.045, 0.065], [0.018, 0.022, 0.032], [0.05, 0.06, 0.08], [0.012, 0.014, 0.02],
      [0.075, 0.085, 0.1], [0.095, 0.09, 0.085], [0.025, 0.035, 0.05]
    ];
    var coatCols = [[0.06, 0.07, 0.085], [0.035, 0.045, 0.055], [0.08, 0.07, 0.055], [0.025, 0.03, 0.04], [0.05, 0.04, 0.05], [0.06, 0.065, 0.05]];
    function staticCrowd(cx, cd, rx, rd, n) {
      for (var i = 0; i < n; i++) {
        var x = cx + rr(pedRnd, -rx, rx), d = cd + rr(pedRnd, -rd, rd);
        addPed(x, d, rr(pedRnd, 0, PI * 2), coatCols[(pedRnd() * coatCols.length) | 0], umbCols[(pedRnd() * umbCols.length) | 0]);
      }
    }
    staticCrowd(-5.2, 42.2, 2.7, 1.1, 6);
    staticCrowd(-5.0, 57.6, 3.0, 1.0, 5);
    staticCrowd(9.2, 42.0, 1.6, 1.0, 4);
    staticCrowd(10.2, 58.0, 1.3, 1.0, 4);
    staticCrowd(-4.0, 62.5, 1.4, 4.0, 4);
    staticCrowd(-2.5, 30.0, 1.6, 6.0, 4);
    staticCrowd(8.8, 30.5, 1.3, 7.0, 4);
    staticCrowd(-2.0, 75.5, 1.8, 5.0, 4);
    staticCrowd(11.4, 74.0, 1.2, 4.0, 3);
    staticCrowd(-10.0, 59.0, 4.0, 0.7, 3);
    staticCrowd(14.0, 44.0, 2.0, 1.0, 2);
    // moving pedestrians crossing zebra crossings / walking sidewalks
    function addMovingPed(pathFn, speed, period, offset, umbIdx) {
      peds.push({
        tint: coatCols[umbIdx % coatCols.length], umb: umbCols[umbIdx % umbCols.length],
        move: { fn: pathFn, speed: speed, period: period, offset: offset }
      });
    }
    addMovingPed(function (t) { return { x: L.mainX(42.2) - 4.2 + t * 8.4, d: 42.22 + Math.sin(t * 12) * 0.15, ry: PI / 2 }; }, 1 / 7, 1, 0.0, 0);
    addMovingPed(function (t) { return { x: L.mainX(42.2) + 4.2 - t * 8.4, d: 42.45, ry: -PI / 2 }; }, 1 / 7.5, 1, 0.45, 1);
    addMovingPed(function (t) { return { x: L.mainX(57.8) - 4.0 + t * 8.0, d: 57.82, ry: PI / 2 }; }, 1 / 7.2, 1, 0.2, 2);
    addMovingPed(function (t) { return { x: L.mainX(57.8) + 4.0 - t * 8.0, d: 57.6, ry: -PI / 2 }; }, 1 / 8, 1, 0.7, 3);
    addMovingPed(function (t) { return { x: -7.3 + Math.sin(t * 8) * 0.1, d: 45.8 + t * 8.2, ry: PI }; }, 1 / 7.5, 1, 0.3, 4);
    addMovingPed(function (t) { return { x: 11.3, d: 54.2 - t * 8.2, ry: 0 }; }, 1 / 7, 1, 0.55, 5);
    addMovingPed(function (t) {
      var d = 62 + t * 14;
      return { x: L.mainX(d) - 6.2 + Math.sin(t * PI) * 0.3, d: d, ry: PI };
    }, 1 / 16, 1, 0.1, 1);
    addMovingPed(function (t) {
      var d = 78 - t * 14;
      return { x: L.mainX(d) + 6.4, d: d, ry: 0 };
    }, 1 / 15, 1, 0.4, 2);

    var pedGeo = buildPersonGeo();
    var umbGeo = buildUmbrellaGeo();
    var pedMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    var umbMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    var pedMesh = new T.InstancedMesh(pedGeo, pedMat, peds.length);
    var umbMesh = new T.InstancedMesh(umbGeo, umbMat, peds.length);
    pedMesh.name = 'transit-pedestrians'; umbMesh.name = 'transit-umbrellas';
    [pedMesh, umbMesh].forEach(function (m) {
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.frustumCulled = false;
      root.add(m);
    });
    // per-instance colors
    var tmpColor = new T.Color();
    for (var pi = 0; pi < peds.length; pi++) {
      var p = peds[pi];
      tmpColor.setRGB(p.tint[0] * 1.1, p.tint[1] * 1.1, p.tint[2] * 1.1);
      pedMesh.setColorAt(pi, tmpColor);
      tmpColor.setRGB(p.umb[0] * 1.05, p.umb[1] * 1.05, p.umb[2] * 1.12);
      umbMesh.setColorAt(pi, tmpColor);
    }
    if (pedMesh.instanceColor) pedMesh.instanceColor.needsUpdate = true;
    if (umbMesh.instanceColor) umbMesh.instanceColor.needsUpdate = true;

    function updatePeds(time) {
      for (var i = 0; i < peds.length; i++) {
        var p = peds[i];
        var x = p.x, d = p.d, ry = p.ry, bob = 0;
        if (p.move) {
          var raw = (time * p.move.speed + p.move.offset) % 1;
          var tt = raw < 0 ? raw + 1 : raw;
          // fade at ends? just wrap; teleport happens behind corners/far enough
          var res = p.move.fn(tt);
          x = res.x; d = res.d; ry = res.ry;
          bob = Math.sin(time * 7 + i) * 0.025;
        }
        carDummy.position.set(x, 0.13 + bob, -d);
        carDummy.rotation.set(0, ry, 0);
        carDummy.scale.set(1, 1, 1);
        carDummy.updateMatrix();
        pedMesh.setMatrixAt(i, carDummy.matrix);
        umbMesh.setMatrixAt(i, carDummy.matrix);
      }
      pedMesh.instanceMatrix.needsUpdate = true;
      umbMesh.instanceMatrix.needsUpdate = true;
    }

    // --------------------------------------------------- Animation loop
    var speed = 20.0; // design m/s
    var passPhase = (-1.2 + 9) / 18;
    var trainVisualHidden = false;
    updateTraffic(0);
    updatePeds(0);

    ctx.animateCallbacks.push(function (time, dt, st) {
      var trainX = st && typeof st.trainX === 'number' ? st.trainX : (-9 + ((time / 14) % 1) * 18);
      var phase = (trainX + 9) / 18;
      var sHead = (phase - passPhase) * 14 * speed;
      for (var i = 0; i < CAR_COUNT; i++) {
        var sCenter = sHead - (CAR_LEN / 2) - i * CAR_PITCH;
        placeCar(cars[i], sCenter);
      }
      // headlights / tail lights points
      var pf = L.sampleRail(sHead + 0.2);
      var pr = L.sampleRail(sHead - CAR_COUNT * CAR_PITCH + CAR_PITCH - CAR_LEN / 2 + 0.2);
      // front direction from sampleRail tangent
      var tF = L.sampleRail(sHead);
      var fx = tF.tx, fz = tF.tz;
      var frontX = pf.X + fx * 8.8, frontZ = pf.z + fz * 8.8;
      var rearX = pr.X - fx * 8.8, rearZ = pr.z - fz * 8.8;
      // side vector
      var sx = -fz, sz = fx;
      var yL = L.railTop + 1.28;
      var pts = [
        [frontX + sx * 0.92, yL, frontZ + sz * 0.92, 3.8, 3.0, 2.0],
        [frontX - sx * 0.92, yL, frontZ - sz * 0.92, 3.8, 3.0, 2.0],
        [rearX + sx * 0.9, yL, rearZ + sz * 0.9, 3.6, 0.12, 0.07],
        [rearX - sx * 0.9, yL, rearZ - sz * 0.9, 3.6, 0.12, 0.07]
      ];
      for (var q = 0; q < 4; q++) {
        trainGlowPos[q * 3] = pts[q][0]; trainGlowPos[q * 3 + 1] = pts[q][1]; trainGlowPos[q * 3 + 2] = pts[q][2];
        trainGlowCol[q * 3] = pts[q][3]; trainGlowCol[q * 3 + 1] = pts[q][4]; trainGlowCol[q * 3 + 2] = pts[q][5];
      }
      tgPos.needsUpdate = true; tgCol.needsUpdate = true;
      if (dt > 0) { updateTraffic(time); updatePeds(time); }
    });

    return { name: 'transit' };
  }

  window.CyberRoomParts = window.CyberRoomParts || {};
  window.CyberRoomParts.transit = buildTransit;
})();
