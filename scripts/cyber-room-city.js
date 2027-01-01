/* Room 07 · Neo-Tokyo rain block.
   Design coordinates: X right, D depth from balcony, H height above street.
   All exterior geometry is generated inside a single k-scaled design root. */
(function () {
  'use strict';
  var NS = (window.CyberRoomParts = window.CyberRoomParts || {});

  NS.city = function (ctx) {
    var T = ctx.T, scene = ctx.scene, craft = ctx.craft;
    var L = window.CyberRoomLayout;
    var PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, sqrt = Math.sqrt;
    var root = new T.Group();
    root.name = 'neo-tokyo-city';
    root.position.set(0, L.yBase, L.zBase);
    root.scale.setScalar(L.k);
    scene.add(root);
    ctx.cityRoot = root;

    // ------------------------------------------------------------------ RNG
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
    function pick(r, arr) { return arr[(r() * arr.length) | 0]; }
    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
    var RGB = function (r, g, b) { return [r, g, b]; };

    // ------------------------------------------------------------- Batching
    function Batch(useUV, useColor) {
      this.p = []; this.u = []; this.c = [];
      this.useUV = useUV !== false;
      this.useColor = useColor !== false;
    }
    Batch.prototype.tri = function (a, b, c, ua, ub, uc, col) {
      this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      if (this.useUV) {
        var u0 = ua || [0, 0], u1 = ub || u0, u2 = uc || u0;
        this.u.push(u0[0], u0[1], u1[0], u1[1], u2[0], u2[1]);
      }
      if (this.useColor) {
        if (Array.isArray(col[0])) {
          this.c.push(col[0][0], col[0][1], col[0][2], col[1][0], col[1][1], col[1][2], col[2][0], col[2][1], col[2][2]);
        } else {
          for (var i = 0; i < 3; i++) this.c.push(col[0], col[1], col[2]);
        }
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
      g.computeBoundingBox();
      return g;
    };

    var SIDE_F = { xp: 1.0, xn: 0.68, zp: 0.94, zn: 0.86, top: 1.07, bot: 0.5 };
    function mulC(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

    // Textured box (tile=0 => no real UVs).
    function addBoxT(B, x0, x1, y0, y1, z0, z1, col, tile, opt) {
      opt = opt || {};
      var uOff = opt.uOff || 0, vOff = opt.vOff || 0;
      var tileU = opt.tileU || tile || 1, tileV = opt.tileV || tile || 1;
      var topCol = opt.top || mulC(col, SIDE_F.top);
      var botCol = opt.bot || mulC(col, SIDE_F.bot);
      var w = x1 - x0, h = y1 - y0, d = z1 - z0;
      var z0f = z0 > z1 ? z1 : z0, z1f = z0 > z1 ? z0 : z1;
      if (x1 < x0) { var tx = x0; x0 = x1; x1 = tx; w = x1 - x0; }
      if (y1 < y0) { var ty = y0; y0 = y1; y1 = ty; h = y1 - y0; }
      z0 = z0f; z1 = z1f; d = z1 - z0;
      var U = tile ? tileU : 1, V = tile ? tileV : 1;
      function uv(u, v) { return tile ? [uOff + u / U, vOff + v / V] : [0, 0]; }
      // +Z
      B.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
        uv(0, 0), uv(w, 0), uv(w, h), uv(0, h), mulC(col, SIDE_F.zp));
      // -Z
      B.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0],
        uv(0, 0), uv(w, 0), uv(w, h), uv(0, h), mulC(col, SIDE_F.zn));
      // +X
      B.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1],
        uv(0, 0), uv(d, 0), uv(d, h), uv(0, h), mulC(col, SIDE_F.xp));
      // -X
      B.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0],
        uv(0, 0), uv(d, 0), uv(d, h), uv(0, h), mulC(col, SIDE_F.xn));
      // +Y
      if (opt.top !== false) {
        B.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0],
          uv(0, 0), uv(w, 0), uv(w, d), uv(0, d), topCol);
      }
      if (opt.bottom) {
        B.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
          uv(0, 0), uv(w, 0), uv(w, d), uv(0, d), botCol);
      }
    }

    function addBoxN(B, x0, x1, y0, y1, z0, z1, col, topCol) {
      addBoxT(B, x0, x1, y0, y1, z0, z1, col, 0, { top: topCol || mulC(col, 1.08) });
    }

    // Rotated box around Y (for oriented equipment).
    function addBoxRot(B, cx, cy, cz, ry, w, h, d, col, topCol) {
      var c = Math.cos(ry), s = Math.sin(ry);
      function pt(lx, ly, lz) { return [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c]; }
      var hx = w / 2, hy = h / 2, hz = d / 2;
      var p000 = pt(-hx, -hy, -hz), p100 = pt(hx, -hy, -hz), p010 = pt(-hx, hy, -hz), p110 = pt(hx, hy, -hz);
      var p001 = pt(-hx, -hy, hz), p101 = pt(hx, -hy, hz), p011 = pt(-hx, hy, hz), p111 = pt(hx, hy, hz);
      B.quad(p001, p101, p111, p011, null, null, null, null, mulC(col, SIDE_F.zp));
      B.quad(p100, p000, p010, p110, null, null, null, null, mulC(col, SIDE_F.zn));
      B.quad(p101, p100, p110, p111, null, null, null, null, mulC(col, SIDE_F.xp));
      B.quad(p000, p001, p011, p010, null, null, null, null, mulC(col, SIDE_F.xn));
      B.quad(p011, p111, p110, p010, null, null, null, null, topCol || mulC(col, 1.08));
      B.quad(p000, p100, p101, p001, null, null, null, null, mulC(col, 0.5));
    }

    // Vertical cylinder / cone (base at y, top at y+h). DoubleSide materials hide winding concerns.
    function addCyl(B, cx, y, cz, rBot, rTop, h, segs, col, capTop, capBottom) {
      var y1 = y + h;
      for (var i = 0; i < segs; i++) {
        var a0 = (i / segs) * PI * 2, a1 = ((i + 1) / segs) * PI * 2;
        var xa = Math.cos(a0), za = Math.sin(a0), xb = Math.cos(a1), zb = Math.sin(a1);
        var shade = 0.72 + 0.28 * Math.max(0, Math.cos((a0 + a1) / 2 - 0.65));
        var c = mulC(col, shade);
        var b0 = [cx + rBot * xa, y, cz + rBot * za];
        var b1 = [cx + rBot * xb, y, cz + rBot * zb];
        var t0 = [cx + rTop * xa, y1, cz + rTop * za];
        var t1 = [cx + rTop * xb, y1, cz + rTop * zb];
        B.quad(b0, t0, t1, b1, null, null, null, null, c);
        if (capTop && rTop > 1e-4) {
          B.tri([cx, y1, cz], t1, t0, null, null, null, mulC(col, 1.05));
        }
        if (capBottom && rBot > 1e-4) {
          B.tri([cx, y, cz], b0, b1, null, null, null, mulC(col, 0.6));
        }
      }
    }

    function addBeam(B, p0, p1, r, col) {
      // thin square-section bar between two points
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
      var A = [], Cc = [];
      [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(function (s) {
        A.push([p0[0] + s[0] * ux + s[1] * vx, p0[1] + s[0] * uy + s[1] * vy, p0[2] + s[0] * uz + s[1] * vz]);
        Cc.push([p1[0] + s[0] * ux + s[1] * vx, p1[1] + s[0] * uy + s[1] * vy, p1[2] + s[0] * uz + s[1] * vz]);
      });
      for (var i = 0; i < 4; i++) {
        var j = (i + 1) % 4;
        B.quad(A[i], A[j], Cc[j], Cc[i], null, null, null, null, mulC(col, i % 2 ? 0.86 : 1.0));
      }
    }

    // ------------------------------------------------------------- Textures
    function makeTex(w, h, draw, clampEdge) {
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      var g = c.getContext('2d');
      draw(g, w, h);
      var t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = clampEdge ? T.ClampToEdgeWrapping : T.RepeatWrapping;
      t.anisotropy = 4;
      return t;
    }

    function makeFacade(seed, pal) {
      var rnd = mulberry(seed);
      return makeTex(512, 512, function (g) {
        g.fillStyle = pal.wall;
        g.fillRect(0, 0, 512, 512);
        // subtle vertical panel seams and damp stains
        for (var s = 0; s < 12; s++) {
          var sx = Math.floor(rnd() * 512);
          g.fillStyle = 'rgba(0,0,0,' + (0.03 + rnd() * 0.07).toFixed(3) + ')';
          g.fillRect(sx, 0, 1 + rnd() * 3, 512);
        }
        for (var q = 0; q < 18; q++) {
          var qx = rnd() * 512, qy = rnd() * 512, qr = 14 + rnd() * 42;
          var gr = g.createRadialGradient(qx, qy, 0, qx, qy, qr);
          gr.addColorStop(0, 'rgba(8,14,22,' + (0.05 + rnd() * 0.11).toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(8,14,22,0)');
          g.fillStyle = gr; g.fillRect(qx - qr, qy - qr, qr * 2, qr * 2);
        }
        for (var row = 0; row < 4; row++) {
          // floor slab line
          var fy = row * 128;
          g.fillStyle = 'rgba(0,0,0,0.24)';
          g.fillRect(0, fy, 512, 3);
          if (pal.balcony) {
            g.fillStyle = 'rgba(20,26,34,0.55)';
            g.fillRect(0, fy + 104, 512, 10);
            g.fillStyle = 'rgba(110,130,150,0.22)';
            g.fillRect(0, fy + 104, 512, 2);
          }
          for (var col = 0; col < 4; col++) {
            var fx = col * 128;
            g.fillStyle = 'rgba(0,0,0,0.28)';
            g.fillRect(fx, 0, 2, 512);
            var style = pal.style;
            var wx0 = fx + 20, wx1 = fx + 108, wy0 = fy + 28, wy1 = fy + 98;
            if (style === 'ribbon') { wx0 = fx + 3; wx1 = fx + 125; wy0 = fy + 42; wy1 = fy + 88; }
            else if (style === 'narrow') { wx0 = fx + 36; wx1 = fx + 92; wy0 = fy + 20; wy1 = fy + 104; }
            else if (style === 'tall') { wx0 = fx + 26; wx1 = fx + 102; wy0 = fy + 18; wy1 = fy + 100; }
            // frame / recess
            g.fillStyle = pal.frame || '#121820';
            g.fillRect(wx0 - 3, wy0 - 3, wx1 - wx0 + 6, wy1 - wy0 + 6);
            var litRoll = rnd();
            var lit = litRoll < pal.lit;
            if (lit) {
              var warm = rnd() < (pal.warm || 0.78);
              var grd = g.createLinearGradient(wx0, wy0, wx0, wy1);
              if (warm) {
                grd.addColorStop(0, '#ffdf9f'); grd.addColorStop(0.55, '#f5b567'); grd.addColorStop(1, '#b9753c');
              } else {
                grd.addColorStop(0, '#d7efff'); grd.addColorStop(0.6, '#8fb9da'); grd.addColorStop(1, '#5a7f9e');
              }
              g.fillStyle = grd; g.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
              // blinds / interior silhouettes
              var blinds = 3 + Math.floor(rnd() * 5);
              g.fillStyle = 'rgba(40,30,20,0.30)';
              for (var b = 0; b < blinds; b++) g.fillRect(wx0, wy0 + 4 + b * 6, wx1 - wx0, 2);
              if (rnd() < 0.4) {
                g.fillStyle = 'rgba(30,22,16,0.5)';
                g.fillRect(wx0 + (wx1 - wx0) * (0.2 + rnd() * 0.4), wy1 - 26, 12 + rnd() * 16, 26);
              }
              if (rnd() < 0.25) {
                g.fillStyle = 'rgba(255,245,215,0.8)';
                g.beginPath(); g.arc(wx0 + (wx1 - wx0) * (0.3 + rnd() * 0.4), wy0 + 18, 5, 0, 6.28); g.fill();
              }
            } else {
              var grd2 = g.createLinearGradient(wx0, wy0, wx1, wy1);
              grd2.addColorStop(0, '#182433'); grd2.addColorStop(0.5, '#0d1621'); grd2.addColorStop(1, '#17283a');
              g.fillStyle = grd2; g.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
              if (rnd() < 0.5) {
                g.fillStyle = 'rgba(80,120,160,0.10)';
                g.beginPath(); g.moveTo(wx0, wy1); g.lineTo(wx1, wy0); g.lineTo(wx1, wy0 + 20); g.lineTo(wx0 + 20, wy1); g.fill();
              }
              if (rnd() < 0.3) {
                g.fillStyle = 'rgba(50,74,96,0.35)';
                g.fillRect(wx0, wy0, (wx1 - wx0) * (0.2 + rnd() * 0.4), wy1 - wy0);
              }
            }
            // mullions
            g.fillStyle = pal.mullion || '#0c121a';
            var mx = (wx0 + wx1) / 2;
            if ((wx1 - wx0) > 55) g.fillRect(mx - 1.5, wy0, 3, wy1 - wy0);
            if (style === 'ribbon') g.fillRect(wx0 + (wx1 - wx0) * 0.25, wy0, 2, wy1 - wy0), g.fillRect(wx0 + (wx1 - wx0) * 0.75, wy0, 2, wy1 - wy0);
            g.fillRect(wx0, wy0 + (wy1 - wy0) * 0.38, wx1 - wx0, 2);
            // sill
            g.fillStyle = 'rgba(180,205,225,0.20)';
            g.fillRect(wx0 - 5, wy1 + 3, wx1 - wx0 + 10, 2);
            // little wall AC on some dark windows
            if (!lit && rnd() < 0.13) {
              g.fillStyle = '#4a5662';
              g.fillRect(fx + 8, fy + 82, 22, 12);
              g.fillStyle = '#1d242c';
              g.beginPath(); g.arc(fx + 19, fy + 88, 4, 0, 6.28); g.fill();
            }
          }
        }
      });
    }

    function makeNearTiles() {
      return makeTex(512, 512, function (g) {
        g.fillStyle = '#16212b'; g.fillRect(0, 0, 512, 512);
        var n = 16, s = 512 / n;
        var rrnd = mulberry(9921);
        for (var y = 0; y < n; y++) {
          for (var x = 0; x < n; x++) {
            var v = 0.78 + rrnd() * 0.35;
            var r = Math.round(52 * v + rrnd() * 8), gg = Math.round(86 * v + rrnd() * 10), b = Math.round(106 * v + rrnd() * 12);
            if (rrnd() < 0.12) { r = Math.round(r * 0.72); gg = Math.round(gg * 0.76); b = Math.round(b * 0.8); }
            var grd = g.createLinearGradient(x * s, y * s, (x + 1) * s, (y + 1) * s);
            grd.addColorStop(0, 'rgb(' + Math.min(255, r + 26) + ',' + Math.min(255, gg + 30) + ',' + Math.min(255, b + 34) + ')');
            grd.addColorStop(0.5, 'rgb(' + r + ',' + gg + ',' + b + ')');
            grd.addColorStop(1, 'rgb(' + Math.max(0, r - 14) + ',' + Math.max(0, gg - 16) + ',' + Math.max(0, b - 16) + ')');
            g.fillStyle = grd;
            g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
            // wet highlight top-left
            if (rrnd() < 0.35) {
              g.fillStyle = 'rgba(190,225,245,0.20)';
              g.fillRect(x * s + 2, y * s + 2, s - 5, 1.5);
            }
          }
        }
        // run-off streaks and salt/grime
        for (var i = 0; i < 24; i++) {
          var sx = rrnd() * 512, len = 40 + rrnd() * 180;
          var grd2 = g.createLinearGradient(0, 0, 0, len);
          grd2.addColorStop(0, 'rgba(5,10,16,0.34)'); grd2.addColorStop(1, 'rgba(5,10,16,0)');
          g.fillStyle = grd2; g.fillRect(sx, rrnd() * 300, 1 + rrnd() * 3, len);
        }
        g.fillStyle = 'rgba(9,15,22,0.18)';
        for (var k = 0; k < 14; k++) {
          var ky = rrnd() * 512, kh = 4 + rrnd() * 16;
          g.fillRect(0, ky, 512, kh);
        }
      });
    }

    function makeRoofTex() {
      var rnd = mulberry(5511);
      return makeTex(256, 256, function (g) {
        g.fillStyle = '#2c3440'; g.fillRect(0, 0, 256, 256);
        for (var i = 0; i < 900; i++) {
          var v = rnd();
          g.fillStyle = 'rgba(' + Math.round(25 + v * 50) + ',' + Math.round(32 + v * 54) + ',' + Math.round(42 + v * 58) + ',' + (0.08 + rnd() * 0.22).toFixed(3) + ')';
          g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 5, 1 + rnd() * 3);
        }
        g.strokeStyle = 'rgba(8,12,18,0.48)'; g.lineWidth = 2;
        for (var k = 0; k <= 4; k++) {
          g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, 256); g.stroke();
          g.beginPath(); g.moveTo(0, k * 64); g.lineTo(256, k * 64); g.stroke();
        }
        for (var p = 0; p < 5; p++) {
          var x = rnd() * 256, y = rnd() * 256, rr2 = 16 + rnd() * 46;
          var gr = g.createRadialGradient(x, y, 0, x, y, rr2);
          gr.addColorStop(0, 'rgba(6,10,16,0.3)'); gr.addColorStop(1, 'rgba(6,10,16,0)');
          g.fillStyle = gr; g.fillRect(x - rr2, y - rr2, rr2 * 2, rr2 * 2);
        }
      });
    }

    function makeConcreteTex() {
      var rnd = mulberry(7734);
      return makeTex(256, 256, function (g) {
        g.fillStyle = '#4a5562'; g.fillRect(0, 0, 256, 256);
        for (var i = 0; i < 700; i++) {
          var v = Math.round(45 + rnd() * 75);
          g.fillStyle = 'rgba(' + v + ',' + (v + 8) + ',' + (v + 17) + ',' + (0.08 + rnd() * 0.2).toFixed(3) + ')';
          g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 4, 1 + rnd() * 4);
        }
        g.strokeStyle = 'rgba(14,20,28,0.38)'; g.lineWidth = 1.5;
        g.strokeRect(0.5, 0.5, 255, 255);
        g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
        for (var s = 0; s < 10; s++) {
          var x = rnd() * 256, y = rnd() * 140, h = 30 + rnd() * 110;
          var gr = g.createLinearGradient(0, y, 0, y + h);
          gr.addColorStop(0, 'rgba(8,14,20,0.28)'); gr.addColorStop(1, 'rgba(8,14,20,0)');
          g.fillStyle = gr; g.fillRect(x, y, 1 + rnd() * 4, h);
        }
      });
    }

    function makeAsphaltTex() {
      var rnd = mulberry(9902);
      return makeTex(512, 512, function (g) {
        g.fillStyle = '#131b26'; g.fillRect(0, 0, 512, 512);
        for (var i = 0; i < 4200; i++) {
          var v = rnd();
          g.fillStyle = 'rgba(' + Math.round(30 + v * 70) + ',' + Math.round(42 + v * 78) + ',' + Math.round(55 + v * 88) + ',' + (0.05 + rnd() * 0.22).toFixed(3) + ')';
          g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2);
        }
        for (var s = 0; s < 18; s++) {
          var x = rnd() * 512;
          var gr = g.createLinearGradient(x, 0, x + 20 + rnd() * 50, 0);
          gr.addColorStop(0, 'rgba(70,100,130,0)');
          gr.addColorStop(0.5, 'rgba(80,115,145,' + (0.04 + rnd() * 0.08).toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(70,100,130,0)');
          g.fillStyle = gr; g.fillRect(x, 0, 70, 512);
        }
        g.strokeStyle = 'rgba(6,10,15,0.5)'; g.lineWidth = 1.4;
        for (var c = 0; c < 5; c++) {
          var cx = rnd() * 512, cy = rnd() * 512;
          g.beginPath(); g.moveTo(cx, cy);
          for (var k = 0; k < 4; k++) { cx += (rnd() - 0.5) * 70; cy += rnd() * 50; g.lineTo(cx, cy); }
          g.stroke();
        }
      });
    }

    function makeReflectionTex() {
      var rnd = mulberry(3311);
      return makeTex(128, 512, function (g) {
        g.fillStyle = '#000'; g.fillRect(0, 0, 128, 512);
        g.globalCompositeOperation = 'lighter';
        for (var i = 0; i < 150; i++) {
          var x = 8 + rnd() * 112, y = rnd() * 512, len = 12 + rnd() * 86, w = 1 + rnd() * 4;
          var a = 0.12 + rnd() * 0.5;
          var gr = g.createLinearGradient(0, y, 0, y + len);
          gr.addColorStop(0, 'rgba(255,255,255,0)');
          gr.addColorStop(0.45, 'rgba(255,255,255,' + a.toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr; g.fillRect(x, y, w, len);
        }
        for (var k = 0; k < 18; k++) {
          var xx = 10 + rnd() * 108;
          var gr2 = g.createLinearGradient(xx - 14, 0, xx + 14, 0);
          gr2.addColorStop(0, 'rgba(255,255,255,0)');
          gr2.addColorStop(0.5, 'rgba(255,255,255,' + (0.04 + rnd() * 0.09).toFixed(3) + ')');
          gr2.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr2; g.fillRect(xx - 14, 0, 28, 512);
        }
      });
    }

    var SHOP_WORDS = ['喫茶', '酒場', '食堂', '本屋', '便利', '薬局', '写真', '音楽', '珈琲', '焼肉', '花屋', '古着'];
    function makeShopAtlas() {
      return makeTex(512, 512, function (g) {
        var cells = 4; // 2 x 2 storefront designs
        for (var c = 0; c < 4; c++) {
          var cx = (c % 2) * 256, cy = Math.floor(c / 2) * 256;
          g.save();
          g.beginPath(); g.rect(cx, cy, 256, 256); g.clip();
          if (c === 0) { // warm cafe / restaurant
            var gr = g.createLinearGradient(0, cy, 0, cy + 256);
            gr.addColorStop(0, '#ffcf86'); gr.addColorStop(0.38, '#e99a52'); gr.addColorStop(1, '#7a4325');
            g.fillStyle = gr; g.fillRect(cx, cy, 256, 256);
            g.fillStyle = '#2a1a14'; g.fillRect(cx, cy, 256, 36);
            g.fillStyle = '#ffd7a2'; g.font = '700 24px "Microsoft YaHei","Yu Gothic",sans-serif'; g.textAlign = 'center';
            g.fillText('喫茶', cx + 128, cy + 28);
            // awning stripes
            for (var s = 0; s < 12; s++) {
              g.fillStyle = s % 2 ? '#f1e5d4' : '#b2242b';
              g.fillRect(cx + s * 22, cy + 40, 22, 26);
            }
            g.fillStyle = 'rgba(18,12,10,0.72)';
            g.fillRect(cx + 22, cy + 68, 8, 188); g.fillRect(cx + 126, cy + 68, 6, 188); g.fillRect(cx + 228, cy + 68, 8, 188);
            g.fillRect(cx, cy + 150, 256, 4);
            // interior silhouettes
            g.fillStyle = 'rgba(38,20,12,0.6)';
            for (var t = 0; t < 4; t++) {
              var px = cx + 36 + t * 56;
              g.fillRect(px, cy + 196, 24, 40);
              g.beginPath(); g.arc(px + 12, cy + 186, 10, 0, 6.28); g.fill();
              g.fillRect(px - 6, cy + 218, 36, 5);
            }
            g.fillStyle = 'rgba(255,240,200,0.85)';
            for (var l = 0; l < 4; l++) { g.beginPath(); g.arc(cx + 52 + l * 56, cy + 92, 6, 0, 6.28); g.fill(); }
          } else if (c === 1) { // bright convenience store
            var gr2 = g.createLinearGradient(0, cy, 0, cy + 256);
            gr2.addColorStop(0, '#e9fbff'); gr2.addColorStop(0.5, '#a9dff2'); gr2.addColorStop(1, '#497a94');
            g.fillStyle = gr2; g.fillRect(cx, cy, 256, 256);
            g.fillStyle = '#f4fbff'; g.fillRect(cx, cy, 256, 30);
            g.fillStyle = '#0b8f6b'; g.fillRect(cx, cy + 26, 256, 8);
            g.fillStyle = '#1e3448'; g.font = '700 18px "Microsoft YaHei",sans-serif'; g.textAlign = 'center';
            g.fillText('便利 · 24H', cx + 128, cy + 22);
            g.fillStyle = 'rgba(18,32,46,0.65)';
            for (var m = 0; m < 5; m++) g.fillRect(cx + 8 + m * 52, cy + 40, 4, 210);
            for (var sh = 0; sh < 5; sh++) {
              g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(cx + 10, cy + 78 + sh * 32, 236, 2);
              for (var b2 = 0; b2 < 28; b2++) {
                g.fillStyle = ['#e9574f', '#f0b03c', '#4fa4d8', '#6cc078', '#d9d9d9'][b2 % 5];
                g.fillRect(cx + 16 + b2 * 8, cy + 62 + sh * 32, 5, 14);
              }
            }
          } else if (c === 2) { // shuttered shop with small sign
            g.fillStyle = '#202a35'; g.fillRect(cx, cy, 256, 256);
            g.fillStyle = '#3b4652'; g.fillRect(cx + 18, cy + 46, 220, 196);
            g.strokeStyle = 'rgba(8,12,18,0.55)'; g.lineWidth = 2;
            for (var yy = cy + 52; yy < cy + 242; yy += 9) { g.beginPath(); g.moveTo(cx + 18, yy); g.lineTo(cx + 238, yy); g.stroke(); }
            g.fillStyle = '#111820'; g.fillRect(cx, cy, 256, 38);
            g.fillStyle = '#ffb066'; g.font = '700 20px "Microsoft YaHei",sans-serif'; g.textAlign = 'center';
            g.fillText('本屋', cx + 128, cy + 28);
            var gr3 = g.createRadialGradient(cx + 200, cy + 40, 0, cx + 200, cy + 40, 70);
            gr3.addColorStop(0, 'rgba(255,190,110,0.4)'); gr3.addColorStop(1, 'rgba(255,190,110,0)');
            g.fillStyle = gr3; g.fillRect(cx + 120, cy, 140, 140);
            g.fillStyle = '#5a6470'; g.fillRect(cx + 214, cy + 98, 20, 34);
          } else { // izakaya / bar
            g.fillStyle = '#1b1415'; g.fillRect(cx, cy, 256, 256);
            var gr4 = g.createLinearGradient(0, cy + 50, 0, cy + 256);
            gr4.addColorStop(0, '#ffe2a8'); gr4.addColorStop(0.4, '#d37f3c'); gr4.addColorStop(1, '#4d2318');
            g.fillStyle = gr4; g.fillRect(cx + 46, cy + 58, 164, 160);
            g.fillStyle = 'rgba(24,12,10,0.75)';
            g.fillRect(cx + 118, cy + 58, 6, 160); g.fillRect(cx + 46, cy + 136, 164, 4);
            // noren curtain
            for (var n = 0; n < 4; n++) {
              g.fillStyle = n % 2 ? '#8a2b27' : '#a9372f';
              g.fillRect(cx + 54 + n * 39, cy + 48, 34, 50);
              g.fillStyle = '#f4e7d0'; g.font = '700 20px "Microsoft YaHei",sans-serif'; g.textAlign = 'center';
              g.fillText(['酒', '場', '食', '堂'][n], cx + 71 + n * 39, cy + 82);
            }
            // lanterns
            g.fillStyle = '#ff6a45';
            for (var l2 = 0; l2 < 2; l2++) { g.beginPath(); g.ellipse(cx + 36 + l2 * 184, cy + 94, 14, 20, 0, 0, 6.28); g.fill(); }
            g.fillStyle = 'rgba(255,220,170,0.9)';
            g.beginPath(); g.arc(cx + 128, cy + 92, 9, 0, 6.28); g.fill();
          }
          g.restore();
        }
      }, true);
    }

    function makeSignAtlas() {
      var words = ['夜市', '電気', '喫茶', '本屋', '食堂', '音楽', '薬局', '写真', '珈琲', '酒場', '書店', '旅館', '映画', '寿司', '焼肉', '花屋', '古着', '電器', '中華', 'カラオケ', 'ドラッグ', 'ホテル', '居酒屋', 'ラーメン'];
      var descs = [
        { w: '夜市', bg: '#b51c2b', fg: '#fff1e4', border: '#ffbf9a' },
        { w: '電気', bg: '#f1ece0', fg: '#14181f', border: '#ff9e4f' },
        { w: '喫茶', bg: '#ffe6bd', fg: '#5a2a12', border: '#ff8b48' },
        { w: '本屋', bg: '#173e52', fg: '#b8f4ff', border: '#3ce6ff' },
        { w: '食堂', bg: '#8f231d', fg: '#ffe3b3', border: '#ff9b52' },
        { w: '音楽', bg: '#3a1550', fg: '#ffd6ff', border: '#ff5ac8' },
        { w: '薬局', bg: '#0e5c54', fg: '#e9fff9', border: '#48ffe1' },
        { w: '写真', bg: '#2b3b52', fg: '#ffe8bb', border: '#ffc46b' },
        { w: '珈琲', bg: '#4b2617', fg: '#ffe4b9', border: '#ffb46b' },
        { w: '酒場', bg: '#7a1522', fg: '#ffe7cc', border: '#ff5b4d' },
        { w: '書店', bg: '#1d2f5a', fg: '#d7ebff', border: '#7cc8ff' },
        { w: '旅館', bg: '#3c2c1c', fg: '#ffe2b0', border: '#ffbc69' },
        { w: '映画', bg: '#5c1248', fg: '#ffd9f0', border: '#ff65b3' },
        { w: '寿司', bg: '#11333b', fg: '#e8fffb', border: '#42e0d0' },
        { w: '焼肉', bg: '#5d1a10', fg: '#ffe1b3', border: '#ff7c3c' },
        { w: '花屋', bg: '#134a27', fg: '#e8ffdd', border: '#7bf07a' },
        { w: '古着', bg: '#3e2c55', fg: '#ffe9d2', border: '#caa0ff' },
        { w: '電器', bg: '#e6f4ff', fg: '#0b2538', border: '#55c9f2' },
        { w: '中華', bg: '#a62a16', fg: '#fff0d0', border: '#ffb34e' },
        { w: 'カラオケ', bg: '#ff3d8f', fg: '#fff5fc', border: '#fff1fb' },
        { w: 'ドラッグ', bg: '#0e7a5a', fg: '#eefff8', border: '#7dffcf' },
        { w: 'ホテル', bg: '#242d6a', fg: '#f1f3ff', border: '#8fa6ff' },
        { w: '居酒屋', bg: '#591216', fg: '#ffe6c0', border: '#ff6e4b' },
        { w: 'ラーメン', bg: '#ad4c16', fg: '#fff2ce', border: '#ffc75d' }
      ];
      // 8 cols x 4 rows = 32 cells (128 x 256 per cell)
      return makeTex(1024, 1024, function (g) {
        g.fillStyle = '#05080e'; g.fillRect(0, 0, 1024, 1024);
        for (var idx = 0; idx < 32; idx++) {
          var d = descs[idx % descs.length];
          var cx = (idx % 8) * 128, cy = Math.floor(idx / 8) * 256;
          g.save();
          g.beginPath(); g.rect(cx, cy, 128, 256); g.clip();
          var grad = g.createLinearGradient(cx, cy, cx + 128, cy + 256);
          grad.addColorStop(0, d.bg); grad.addColorStop(1, d.bg);
          g.fillStyle = grad; g.fillRect(cx, cy, 128, 256);
          // panel dirt / inner vignette
          var vg = g.createRadialGradient(cx + 64, cy + 128, 20, cx + 64, cy + 128, 160);
          vg.addColorStop(0, 'rgba(255,255,255,0.10)'); vg.addColorStop(1, 'rgba(0,0,0,0.36)');
          g.fillStyle = vg; g.fillRect(cx, cy, 128, 256);
          g.strokeStyle = d.border; g.lineWidth = 5; g.strokeRect(cx + 5, cy + 5, 118, 246);
          g.strokeStyle = 'rgba(255,255,255,0.32)'; g.lineWidth = 1.2; g.strokeRect(cx + 11, cy + 11, 106, 234);
          var chars = d.w.split('');
          var fs = chars.length <= 2 ? 86 : chars.length === 3 ? 66 : 48;
          g.font = '800 ' + fs + 'px "Microsoft YaHei","Yu Gothic","Noto Sans JP",sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          var step = 236 / chars.length;
          for (var c = 0; c < chars.length; c++) {
            var ty = cy + 10 + step * (c + 0.5);
            g.fillStyle = 'rgba(0,0,0,0.35)';
            g.fillText(chars[c], cx + 66, ty + 2);
            g.fillStyle = d.fg;
            g.fillText(chars[c], cx + 64, ty);
          }
          g.restore();
        }
      }, true);
    }
    var SIGN_CELLS = [];
    (function () {
      var pad = 2 / 1024;
      for (var i = 0; i < 32; i++) {
        var cx = (i % 8) / 8, cy = 1 - (Math.floor(i / 8) + 1) / 4;
        SIGN_CELLS.push([cx + pad, cy + pad, cx + 1 / 8 - pad, cy + 1 / 4 - pad]);
      }
    })();

    function makeRoofUnitTex() {
      return makeTex(256, 128, function (g) {
        g.fillStyle = '#606d7c'; g.fillRect(0, 0, 256, 128);
        // casing edges and grime
        var vg = g.createLinearGradient(0, 0, 0, 128);
        vg.addColorStop(0, 'rgba(255,255,255,0.24)'); vg.addColorStop(0.2, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)');
        g.fillStyle = vg; g.fillRect(0, 0, 256, 128);
        g.strokeStyle = 'rgba(10,14,20,0.65)'; g.lineWidth = 3; g.strokeRect(3, 3, 250, 122);
        g.beginPath(); g.moveTo(128, 4); g.lineTo(128, 124); g.strokeStyle = 'rgba(15,20,28,0.35)'; g.lineWidth = 2; g.stroke();
        var fans = [[64, 64, 48], [192, 64, 48]];
        fans.forEach(function (f) {
          var cx = f[0], cy = f[1], r = f[2];
          g.fillStyle = '#1a212a'; g.beginPath(); g.arc(cx, cy, r, 0, 6.28); g.fill();
          g.fillStyle = '#3d4957'; g.beginPath(); g.arc(cx, cy, r - 4, 0, 6.28); g.fill();
          g.fillStyle = '#131922'; g.beginPath(); g.arc(cx, cy, r - 8, 0, 6.28); g.fill();
          // blades
          g.save(); g.translate(cx, cy);
          for (var b = 0; b < 4; b++) {
            g.rotate(Math.PI / 2 + 0.35);
            g.fillStyle = '#4c5a68';
            g.beginPath(); g.ellipse(0, -r * 0.44, r * 0.15, r * 0.34, 0, 0, 6.28); g.fill();
            g.fillStyle = 'rgba(180,200,220,0.18)';
            g.beginPath(); g.ellipse(-2, -r * 0.5, r * 0.05, r * 0.2, 0, 0, 6.28); g.fill();
          }
          g.restore();
          // guard rings
          g.strokeStyle = 'rgba(150,170,190,0.65)';
          for (var ring = 8; ring < r; ring += 7) { g.lineWidth = ring < 15 ? 1.5 : 1; g.beginPath(); g.arc(cx, cy, ring, 0, 6.28); g.stroke(); }
          g.strokeStyle = 'rgba(150,170,190,0.5)'; g.lineWidth = 1;
          for (var sp = 0; sp < 8; sp++) {
            var a = sp * Math.PI / 4;
            g.beginPath(); g.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke();
          }
          g.fillStyle = '#8c9aaa'; g.beginPath(); g.arc(cx, cy, 9, 0, 6.28); g.fill();
          g.fillStyle = '#232b35'; g.beginPath(); g.arc(cx, cy, 4, 0, 6.28); g.fill();
        });
        // corner bolts
        g.fillStyle = '#2c343f';
        [[10, 10], [246, 10], [10, 118], [246, 118]].forEach(function (b) { g.beginPath(); g.arc(b[0], b[1], 3, 0, 6.28); g.fill(); });
      }, true);
    }

    function makeTileTexture() { return makeNearTiles(); }

    function makeR1FacadeTex() {
      var rnd = mulberry(8123);
      return makeTex(512, 1024, function (g) {
        g.fillStyle = '#232e3d'; g.fillRect(0, 0, 512, 1024);
        // 8 floors x 8 bays: bottom floor at canvas bottom (v=0)
        var rowLit = [0.62, 0.3, 0.56, 0.22, 0.5, 0.16, 0.12, 0.05];
        for (var row = 0; row < 8; row++) {
          var yCanvas = 1024 - (row + 1) * 128;
          var litRow = rowLit[row];
          // slab band between floors
          g.fillStyle = '#2a3442'; g.fillRect(0, yCanvas, 512, 13);
          g.fillStyle = 'rgba(160,180,200,0.15)'; g.fillRect(0, yCanvas + 12, 512, 2);
          for (var col = 0; col < 8; col++) {
            var x = col * 64;
            g.fillStyle = '#0e161f'; g.fillRect(x + 2, yCanvas + 22, 60, 96);
            g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, yCanvas, 2, 128);
            // vertical concrete piers every 4 bays
            if (col % 4 === 0) { g.fillStyle = '#313c4a'; g.fillRect(x, yCanvas, 5, 128); }
            if (rnd() < litRow) {
              var warm = rnd() < 0.88;
              var gr = g.createLinearGradient(0, yCanvas + 22, 0, yCanvas + 118);
              if (warm) { gr.addColorStop(0, '#e8bf85'); gr.addColorStop(0.55, '#b47d43'); gr.addColorStop(1, '#5c351b'); }
              else { gr.addColorStop(0, '#b3d5ec'); gr.addColorStop(0.6, '#6f9bb8'); gr.addColorStop(1, '#2f4960'); }
              g.fillStyle = gr; g.fillRect(x + 7, yCanvas + 30, 50, 80);
              g.fillStyle = 'rgba(24,16,11,0.45)';
              for (var b = 0; b < 4; b++) g.fillRect(x + 7, yCanvas + 38 + b * 12, 50, 2);
              if (rnd() < 0.45) { g.fillStyle = 'rgba(22,15,11,0.55)'; g.fillRect(x + 16 + rnd() * 24, yCanvas + 70, 11, 38); }
              // vertical blind / display dividers
              g.fillStyle = 'rgba(20,16,14,0.35)'; g.fillRect(x + 30, yCanvas + 30, 2, 80);
            } else {
              g.fillStyle = '#121d29'; g.fillRect(x + 7, yCanvas + 30, 50, 80);
              g.fillStyle = 'rgba(75,110,140,0.10)'; g.fillRect(x + 7, yCanvas + 30, 50, 24);
            }
            g.fillStyle = '#070c12'; g.fillRect(x + 31, yCanvas + 22, 3, 96);
          }
        }
        // horizontal floor trims
        for (var k = 0; k < 8; k++) {
          g.fillStyle = 'rgba(150,170,190,0.15)'; g.fillRect(0, 1024 - k * 128 - 2, 512, 3);
        }
      });
    }

    function makeWarmWindowTex() {
      return makeTex(256, 256, function (g) {
        var gr = g.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, '#ffe4ad'); gr.addColorStop(0.55, '#e99d50'); gr.addColorStop(1, '#7c4726');
        g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
        // dome ceiling lamp
        g.fillStyle = 'rgba(255,248,225,0.9)'; g.beginPath(); g.arc(128, 52, 30, 0, 6.28); g.fill();
        g.fillStyle = 'rgba(255,230,180,0.28)'; g.beginPath(); g.arc(128, 52, 70, 0, 6.28); g.fill();
        // curtains / blinds
        g.fillStyle = 'rgba(72,44,26,0.35)';
        for (var i = 0; i < 6; i++) g.fillRect(0, 22 + i * 6, 256, 2);
        g.fillStyle = 'rgba(255,240,210,0.35)';
        g.fillRect(0, 0, 24, 256); g.fillRect(232, 0, 24, 256);
        // furniture silhouette
        g.fillStyle = 'rgba(42,24,14,0.55)';
        g.fillRect(52, 190, 152, 30);
        g.fillRect(72, 164, 16, 28); g.fillRect(176, 166, 18, 26);
        g.fillStyle = 'rgba(20,14,10,0.7)';
        g.fillRect(9, 0, 10, 256); g.fillRect(124, 0, 7, 256); g.fillRect(237, 0, 10, 256);
        g.fillRect(0, 122, 256, 6);
        // glass sheen
        g.fillStyle = 'rgba(150,200,235,0.12)';
        g.beginPath(); g.moveTo(20, 256); g.lineTo(150, 0); g.lineTo(190, 0); g.lineTo(60, 256); g.fill();
      }, true);
    }

    function makeAcFaceTex() {
      return makeTex(256, 256, function (g) {
        g.fillStyle = '#aeb7be'; g.fillRect(0, 0, 256, 256);
        var gr = g.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, 'rgba(255,255,255,0.28)'); gr.addColorStop(0.25, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(10,18,26,0.42)');
        g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = 'rgba(30,38,46,0.8)'; g.lineWidth = 5; g.strokeRect(3, 3, 250, 250);
        // fan on left 2/3
        var cx = 108, cy = 130, r = 92;
        g.fillStyle = '#3f4a54'; g.beginPath(); g.arc(cx, cy, r, 0, 6.28); g.fill();
        g.fillStyle = '#141b22'; g.beginPath(); g.arc(cx, cy, r - 7, 0, 6.28); g.fill();
        g.save(); g.translate(cx, cy);
        for (var b = 0; b < 5; b++) {
          g.rotate(Math.PI * 2 / 5 + 0.2);
          g.fillStyle = '#7d8c99';
          g.beginPath(); g.ellipse(0, -r * 0.45, r * 0.16, r * 0.36, 0.28, 0, 6.28); g.fill();
          g.fillStyle = 'rgba(220,235,248,0.24)';
          g.beginPath(); g.ellipse(-3, -r * 0.55, r * 0.05, r * 0.22, 0.28, 0, 6.28); g.fill();
        }
        g.restore();
        // guard grille: concentric rings + radial ribs
        g.strokeStyle = 'rgba(198,210,220,0.82)'; g.lineWidth = 2;
        for (var ring = 8; ring < r; ring += 9) { g.beginPath(); g.arc(cx, cy, ring, 0, 6.28); g.stroke(); }
        for (var sp = 0; sp < 16; sp++) {
          var a = sp * Math.PI / 8;
          g.beginPath(); g.moveTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke();
        }
        g.fillStyle = '#99a6b2'; g.beginPath(); g.arc(cx, cy, 15, 0, 6.28); g.fill();
        g.fillStyle = '#1a222b'; g.beginPath(); g.arc(cx, cy, 6, 0, 6.28); g.fill();
        // right-side vents & service panel
        g.fillStyle = '#7a8792'; g.fillRect(208, 36, 36, 170);
        g.fillStyle = '#1c252f';
        for (var v = 0; v < 9; v++) g.fillRect(212, 44 + v * 15, 28, 6);
        g.fillStyle = '#d9e0e5'; g.fillRect(203, 210, 44, 26);
        g.fillStyle = '#1d2a38'; g.font = '700 10px monospace'; g.fillText('DAIKIN', 206, 226);
        // grime streaks & rust
        g.fillStyle = 'rgba(80,48,28,0.28)';
        g.fillRect(22, 208, 18, 36); g.fillRect(180, 210, 10, 28);
        g.fillStyle = 'rgba(18,28,36,0.28)';
        for (var k = 0; k < 7; k++) g.fillRect(10 + k * 33, 8 + (k % 3) * 6, 2, 40 + k * 8);
      }, true);
    }

    function makeCafeInteriorTex() {
      return makeTex(1024, 256, function (g) {
        var gr = g.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, '#4a2c1b'); gr.addColorStop(0.16, '#f4c47e'); gr.addColorStop(0.55, '#ffd699'); gr.addColorStop(0.86, '#d58b4c'); gr.addColorStop(1, '#592e19');
        g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
        // ceiling beams
        g.fillStyle = 'rgba(40,22,12,0.55)';
        g.fillRect(0, 36, 1024, 8); g.fillRect(0, 94, 1024, 8);
        // warm pendant lamps
        for (var i = 0; i < 8; i++) {
          var x = 62 + i * 128;
          var halo = g.createRadialGradient(x, 68, 2, x, 68, 44);
          halo.addColorStop(0, 'rgba(255,246,214,0.95)'); halo.addColorStop(0.3, 'rgba(255,214,150,0.4)'); halo.addColorStop(1, 'rgba(255,190,110,0)');
          g.fillStyle = halo; g.fillRect(x - 46, 22, 92, 92);
          g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(x, 68, 10, 0, 6.28); g.fill();
          g.fillStyle = 'rgba(40,22,10,0.75)'; g.fillRect(x - 1, 20, 2, 40);
        }
        // tables and seated silhouettes
        for (var t = 0; t < 7; t++) {
          var tx = 80 + t * 142;
          g.fillStyle = 'rgba(44,22,12,0.66)';
          g.fillRect(tx, 190, 80, 14);
          g.fillRect(tx + 34, 204, 12, 52);
          g.beginPath(); g.arc(tx + 18, 170, 14, 0, 6.28); g.fill();
          g.fillRect(tx + 4, 182, 28, 34);
          g.beginPath(); g.arc(tx + 62, 174, 13, 0, 6.28); g.fill();
          g.fillRect(tx + 49, 186, 26, 32);
          g.fillStyle = 'rgba(255,235,200,0.5)'; g.fillRect(tx + 22, 194, 10, 6);
        }
        // mullions / window frames
        g.fillStyle = '#17110e';
        for (var m = 0; m < 9; m++) g.fillRect(m * 128 - 3, 0, 8, 256);
        g.fillRect(0, 0, 1024, 9); g.fillRect(0, 247, 1024, 9); g.fillRect(0, 130, 1024, 5);
        g.fillStyle = 'rgba(130,190,225,0.10)';
        g.beginPath(); g.moveTo(0, 256); g.lineTo(320, 0); g.lineTo(420, 0); g.lineTo(100, 256); g.fill();
      }, true);
    }

    function makeAwningTex() {
      return makeTex(256, 128, function (g) {
        g.fillStyle = '#9c1f24'; g.fillRect(0, 0, 256, 128);
        for (var i = 0; i < 8; i++) {
          g.fillStyle = i % 2 ? '#f2e3cf' : '#b22228';
          g.fillRect(i * 32, 0, 32, 128);
        }
        var gr = g.createLinearGradient(0, 0, 0, 128);
        gr.addColorStop(0, 'rgba(255,255,255,0.24)'); gr.addColorStop(0.4, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.32)');
        g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
        for (var s = 0; s < 9; s++) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, s * 14 + 6, 256, 2); }
      });
    }

    function makeCafeSignTex() {
      return makeTex(512, 192, function (g) {
        g.fillStyle = '#f7e8cc'; g.fillRect(0, 0, 512, 192);
        g.strokeStyle = '#6b2a18'; g.lineWidth = 14; g.strokeRect(7, 7, 498, 178);
        g.strokeStyle = '#d29355'; g.lineWidth = 3; g.strokeRect(20, 20, 472, 152);
        g.fillStyle = '#7a2314'; g.font = '900 132px "Microsoft YaHei","Yu Mincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('喫茶', 256, 103);
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.beginPath(); g.moveTo(0, 0); g.lineTo(180, 0); g.lineTo(70, 192); g.lineTo(0, 192); g.fill();
      }, true);
    }

    function makeNightSignTex(text, bg, fg, border, vertical) {
      var w = vertical ? 192 : 512, h = vertical ? 512 : 192;
      return makeTex(w, h, function (g) {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        var vg = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.75);
        vg.addColorStop(0, 'rgba(255,255,255,0.14)'); vg.addColorStop(1, 'rgba(0,0,0,0.34)');
        g.fillStyle = vg; g.fillRect(0, 0, w, h);
        g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
        g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 2; g.strokeRect(16, 16, w - 32, h - 32);
        var chars = text.split('');
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (vertical) {
          var fs = chars.length <= 2 ? 136 : chars.length === 3 ? 108 : 88;
          g.font = '900 ' + fs + 'px "Microsoft YaHei","Yu Mincho",serif';
          var step = (h - 70) / chars.length;
          chars.forEach(function (ch, i) {
            var y = 35 + step * (i + 0.5);
            g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillText(ch, w / 2 + 2, y + 2);
            g.fillStyle = fg; g.fillText(ch, w / 2, y);
          });
        } else {
          g.font = '900 112px "Microsoft YaHei","Yu Mincho",serif';
          g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 4);
        }
        // grime
        g.fillStyle = 'rgba(0,0,0,0.16)';
        for (var k = 0; k < 5; k++) g.fillRect(0, (k + 0.4) * h / 5, w, 2 + k);
      }, true);
    }

    // -------------------------------------------------------- Materials
    var facades = [
      makeFacade(101, { wall: '#5a6572', style: 'punched', lit: 0.31, frame: '#151c25', mullion: '#0c1118', warm: 0.84 }),
      makeFacade(202, { wall: '#46525f', style: 'ribbon', lit: 0.31, frame: '#131a23', mullion: '#0c1118', warm: 0.72 }),
      makeFacade(303, { wall: '#665c54', style: 'narrow', lit: 0.28, frame: '#1c1714', mullion: '#100d0b', warm: 0.9, balcony: true }),
      makeFacade(404, { wall: '#364454', style: 'tall', lit: 0.28, frame: '#0f161f', mullion: '#080d14', warm: 0.6 }),
      makeFacade(505, { wall: '#4d4a52', style: 'punched', lit: 0.26, frame: '#13161c', mullion: '#0b0d12', warm: 0.88 })
    ];
    var tilesTex = makeNearTiles();
    var roofTex = makeRoofTex();
    var concreteTex = makeConcreteTex();
    var asphaltTex = makeAsphaltTex();
    var reflectionTex = makeReflectionTex();
    var shopAtlas = makeShopAtlas();
    var signAtlas = makeSignAtlas();
    var roofUnitTex = makeRoofUnitTex();
    var r1FacadeTex = makeR1FacadeTex();
    var warmWindowTex = makeWarmWindowTex();
    var acFaceTex = makeAcFaceTex();
    var cafeInteriorTex = makeCafeInteriorTex();
    var awningTex = makeAwningTex();
    var cafeSignTex = makeCafeSignTex();

    var facadeMats = facades.map(function (t) { return new T.MeshBasicMaterial({ map: t, vertexColors: true, color: new T.Color(0.46, 0.5, 0.58) }); });
    var roofMat = new T.MeshBasicMaterial({ map: roofTex, vertexColors: true, color: new T.Color(0.46, 0.5, 0.58) });
    var concreteMat = new T.MeshBasicMaterial({ map: concreteTex, vertexColors: true, color: new T.Color(0.36, 0.39, 0.45) });
    var roadMat = new T.MeshBasicMaterial({ map: asphaltTex, vertexColors: true, color: new T.Color(0.48, 0.52, 0.58) });
    var groundMat = new T.MeshBasicMaterial({ map: asphaltTex, color: 0x17202d });
    var tileMat = new T.MeshBasicMaterial({ map: tilesTex, vertexColors: true, color: new T.Color(0.44, 0.51, 0.62) });
    var shopMat = new T.MeshBasicMaterial({ map: shopAtlas, vertexColors: true, color: new T.Color(0.9, 0.85, 0.78) });
    var signMat = new T.MeshBasicMaterial({ map: signAtlas, vertexColors: true, color: new T.Color(1.08, 1.04, 1.0) });
    var markMat = new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(0.42, 0.45, 0.5) });
    var metalMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, color: new T.Color(0.26, 0.29, 0.33) });
    var emissiveMat = new T.MeshBasicMaterial({ vertexColors: true });
    var treeMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    var reflMat = new T.MeshBasicMaterial({
      map: reflectionTex, vertexColors: true, transparent: true, blending: T.AdditiveBlending,
      depthWrite: false, fog: false, side: T.DoubleSide
    });

    var facadeBatches = facades.map(function () { return new Batch(true, true); });
    var roofBatch = new Batch(true, true);
    var concreteBatch = new Batch(true, true);
    var roadBatch = new Batch(true, true);
    var tileBatch = new Batch(true, true);
    var shopBatch = new Batch(true, true);
    var signBatch = new Batch(true, true);
    var markBatch = new Batch(false, true);
    var metalBatch = new Batch(false, true);
    var emissiveBatch = new Batch(false, true);
    var reflBatch = new Batch(true, true);
    var glassBatch = new Batch(false, true);
    var acFrontBatch = new Batch(true, false);
    var treeBatch = new Batch(false, true);
    var cityCustomBatches = [];

    // Soft radial sprite texture shared by halos, points and steam.
    var glowTexture = makeTex(128, 128, function (g) {
      var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.12, 'rgba(255,255,255,0.8)');
      gr.addColorStop(0.32, 'rgba(255,255,255,0.3)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }, true);

    var roofUnits = []; // instances
    var streetSigns = []; // metadata for additional accent glows
    var beaconPositions = [];

    // ----------------------------------------------------- Road functions
    // Add a strip following a road centerline in local coordinates.
    function addPathStrip(B, pts, o0, o1, y, tile, col, uTile) {
      // pts: array of {x,z, nx,nz} sorted near->far (normal points +X/right).
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1];
        var a0 = [a.x + a.nx * o0, y, a.z + a.nz * o0], a1 = [a.x + a.nx * o1, y, a.z + a.nz * o1];
        var b0 = [b.x + b.nx * o0, y, b.z + b.nz * o0], b1 = [b.x + b.nx * o1, y, b.z + b.nz * o1];
        var len0 = a.s || 0, len1 = b.s || 0;
        var w = Math.abs(o1 - o0);
        var U = tile ? tile : 1;
        B.quad(a0, a1, b1, b0,
          [0, len0 / U], [w / U, len0 / U], [w / U, len1 / U], [0, len1 / U], col);
      }
    }
    function mainPts(d0, d1, step) {
      var pts = [], s = 0, prev = null;
      for (var d = d0; d <= d1 + 1e-6; d += step) {
        var dd = Math.min(d, d1);
        var x = L.mainX(dd), z = -dd;
        var dx = L.mainDX(), dz = -1;
        var inv = 1 / Math.sqrt(dx * dx + dz * dz);
        var nx = -dz * inv, nz = dx * inv; // right (+X)
        if (prev) s += Math.hypot(x - prev.x, z - prev.z);
        var p = { x: x, z: z, nx: nx, nz: nz, s: s };
        pts.push(p); prev = p;
        if (d + step > d1) break;
      }
      return pts;
    }
    function sideStrip(B, pts, offsetCenter, halfWidth, yTop, yBottom, tile, colTop, colSide) {
      var o0 = offsetCenter - halfWidth, o1 = offsetCenter + halfWidth;
      // top
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1];
        var a0 = [a.x + a.nx * o0, yTop, a.z + a.nz * o0], a1 = [a.x + a.nx * o1, yTop, a.z + a.nz * o1];
        var b0 = [b.x + b.nx * o0, yTop, b.z + b.nz * o0], b1 = [b.x + b.nx * o1, yTop, b.z + b.nz * o1];
        var len0 = a.s || 0, len1 = b.s || 0, U = tile || 4;
        B.quad(a0, a1, b1, b0,
          [0, len0 / U], [2 * halfWidth / U, len0 / U], [2 * halfWidth / U, len1 / U], [0, len1 / U], colTop);
        // inner vertical curb face (towards centerline side)
        var inner = offsetCenter > 0 ? o0 : o1;
        var ia0 = [a.x + a.nx * inner, yBottom, a.z + a.nz * inner], ib0 = [b.x + b.nx * inner, yBottom, b.z + b.nz * inner];
        var ia1 = [a.x + a.nx * inner, yTop, a.z + a.nz * inner], ib1 = [b.x + b.nx * inner, yTop, b.z + b.nz * inner];
        if (offsetCenter > 0) B.quad(ia0, ia1, ib1, ib0, [0, 0], [0, 0], [0, 0], [0, 0], colSide);
        else B.quad(ia0, ib0, ib1, ia1, [0, 0], [0, 0], [0, 0], [0, 0], colSide);
      }
    }

    // ------------------------------------------------------------ Ground
    (function buildGroundAndRoads() {
      // big base plane
      var gp = new T.Mesh(new T.PlaneGeometry(420, 420), groundMat);
      gp.rotation.x = -PI / 2;
      gp.position.set(0, -0.055, -35);
      root.add(gp);
      gp.layers.enable(1);

      var asphaltCol = [0.78, 0.84, 0.92];
      // main avenue ribbons (split at intersection)
      var segA = mainPts(-12, 44.8, 2.0);
      var segB = mainPts(55.2, 162, 2.0);
      addPathStrip(roadBatch, segA, -4.7, 4.7, 0.0, 7.0, asphaltCol);
      addPathStrip(roadBatch, segB, -4.7, 4.7, 0.0, 7.0, asphaltCol);
      // intersection slab
      addBoxT(roadBatch, -3.6, 7.6, -0.16, 0.0, -55.2, -44.8, asphaltCol, 7.0, { top: asphaltCol, bottom: false });
      // cross street (z = -50, D 44.8..55.2)
      addBoxT(roadBatch, -92, -3.6, -0.16, 0.0, -55.2, -44.8, asphaltCol, 7.0, { top: asphaltCol });
      addBoxT(roadBatch, 7.6, 92, -0.16, 0.0, -55.2, -44.8, asphaltCol, 7.0, { top: asphaltCol });

      // side walks along main avenue (two sides, split at cross street)
      var concreteCol = [0.86, 0.92, 1.0];
      [segA, segB].forEach(function (pts) {
        sideStrip(concreteBatch, pts, 4.7 + 1.27, 1.27, 0.13, 0.0, 4, [0.72, 0.8, 0.9], [0.5, 0.56, 0.66]);
        sideStrip(concreteBatch, pts, -(4.7 + 1.27), 1.27, 0.13, 0.0, 4, [0.72, 0.8, 0.9], [0.5, 0.56, 0.66]);
      });
      // cross street sidewalks
      var cw = L.CROSS_HALF_ROAD, sw = L.CROSS_HALF_SIDEWALK;
      [-92, 7.6].forEach(function (xstart, idx) {
        var x0 = idx === 0 ? -92 : 7.6, x1 = idx === 0 ? -3.6 : 92;
        addBoxT(concreteBatch, x0, x1, 0.0, 0.13, -50 - cw - sw, -50 - cw, [0.72, 0.8, 0.9], 4, { top: [0.72, 0.8, 0.9] });
        addBoxT(concreteBatch, x0, x1, 0.0, 0.13, -50 + cw, -50 + cw + sw, [0.72, 0.8, 0.9], 4, { top: [0.72, 0.8, 0.9] });
      });
      // corner apron boxes where sidewalks meet intersection
      [[-3.6, -2.4, -55.2, -50], [-3.6, -2.4, -50, -44.8], [6.8, 7.6, -55.2, -50], [6.8, 7.6, -50, -44.8]].forEach(function (r) {
        addBoxT(concreteBatch, r[0], r[1], 0.0, 0.13, r[2], r[3], [0.68, 0.76, 0.86], 4);
      });

      // ---------- Lane markings / crosswalks
      var white = [0.86, 0.9, 0.94], dull = [0.62, 0.68, 0.74];
      function markQuad(x0, x1, d0, d1, col) {
        var z0 = -d1, z1 = -d0;
        markBatch.quad([x0, 0.026, z1], [x1, 0.026, z1], [x1, 0.026, z0], [x0, 0.026, z0], null, null, null, null, col);
      }
      function markQuadC(xa, xb, d0, d1, y0, col) {
        var z0 = -d1, z1 = -d0;
        markBatch.quad([xa, y0, z1], [xb, y0, z1], [xb, y0, z0], [xa, y0, z0], null, null, null, null, col);
      }
      // main avenue dashed lanes
      for (var d = 3; d < 150; d += 5.2) {
        if (d > 39 && d < 60) continue;
        var xc = L.mainX(d), xc2 = L.mainX(d + 2.4);
        var dxs = xc2 - xc;
        [-2.3, 0, 2.3].forEach(function (off, idx) {
          var a = xc + off, b = xc2 + off;
          var col = idx === 1 ? [0.7, 0.68, 0.56] : white;
          var z0 = -(d + 2.4), z1 = -d;
          markBatch.quad([a - 0.06, 0.03, z1], [a + 0.06, 0.03, z1], [b + 0.06, 0.03, z0], [b - 0.06, 0.03, z0], null, null, null, null, col);
        });
      }
      // main avenue edge lines
      [-4.35, 4.35].forEach(function (off) {
        for (var dd = 3; dd < 150; dd += 2) {
          if (dd > 39 && dd < 60) continue;
          var x0 = L.mainX(dd) + off, x1 = L.mainX(dd + 2) + off;
          var z0 = -(dd + 2), z1 = -dd;
          markBatch.quad([x0 - 0.05, 0.028, z1], [x0 + 0.05, 0.028, z1], [x1 + 0.05, 0.028, z0], [x1 - 0.05, 0.028, z0], null, null, null, null, dull);
        }
      });
      // cross street lanes
      for (var x = -88; x < 88; x += 5.6) {
        if (x > -12 && x < 12) continue;
        [-2.6, 0, 2.6].forEach(function (off, idx) {
          markQuad(x, x + 2.6, 50 + off - 0.06, 50 + off + 0.06, idx === 1 ? [0.7, 0.68, 0.56] : white);
        });
      }
      // Crosswalks: main road near/far (bars run along D, repeated across X)
      function crosswalkMain(dCenter) {
        var xc = L.mainX(dCenter);
        var n = 9, bar = 0.5, pitch = 1.0;
        for (var i = 0; i < n; i++) {
          var x0 = xc - 4.15 + i * pitch;
          markQuad(x0, x0 + bar, dCenter - 2.0, dCenter + 2.0, [0.88, 0.9, 0.94]);
        }
      }
      crosswalkMain(42.2);
      crosswalkMain(57.8);
      // Crosswalks: cross street left/right (bars run along X, repeated along D)
      function crosswalkCross(xCenter) {
        var n = 9, bar = 0.5, pitch = 1.0;
        for (var i = 0; i < n; i++) {
          var dc = 50 - 4.0 + i * pitch;
          markQuad(xCenter - 2.1, xCenter + 2.1, dc, dc + bar, [0.88, 0.9, 0.94]);
        }
      }
      crosswalkCross(-7.3);
      crosswalkCross(11.3);
      // Stop lines
      markQuad(L.mainX(39.1) - 4.35, L.mainX(39.1) + 4.35, 38.8, 39.2, white);
      markQuad(L.mainX(61.0) - 4.35, L.mainX(61.0) + 4.35, 60.8, 61.2, white);
      markQuad(-11.6, -11.2, 44.9, 55.1, white);
      markQuad(15.0, 15.4, 44.9, 55.1, white);

      // ---------- Wet road reflection ribbons (additive, deterministic)
      var reflCols = [
        [{ c: [0.9, 0.12, 0.08], off: -1.0 }, { c: [1.0, 0.55, 0.2], off: 1.6 }, { c: [0.2, 0.7, 0.9], off: 2.9 }],
        [{ c: [0.8, 0.1, 0.07], off: -2.3 }, { c: [0.85, 0.42, 0.16], off: 0.6 }, { c: [0.18, 0.55, 0.78], off: 3.4 }]
      ];
      var rsegA = mainPts(4, 44.8, 3.2), rsegB = mainPts(55.2, 150, 3.2);
      [rsegA, rsegB].forEach(function (pts, si) {
        reflCols[si].forEach(function (rc) {
          var off = rc.off;
          var half = 1.05;
          for (var i = 0; i < pts.length - 1; i++) {
            var a = pts[i], b = pts[i + 1];
            var a0 = [a.x + a.nx * (off - half), 0.04, a.z + a.nz * (off - half)];
            var a1 = [a.x + a.nx * (off + half), 0.04, a.z + a.nz * (off + half)];
            var b0 = [b.x + b.nx * (off - half), 0.04, b.z + b.nz * (off - half)];
            var b1 = [b.x + b.nx * (off + half), 0.04, b.z + b.nz * (off + half)];
            var fade = 1 - i / (pts.length * 1.15);
            var cc = [rc.c[0] * fade * 2.35, rc.c[1] * fade * 2.35, rc.c[2] * fade * 2.35];
            reflBatch.quad(a0, a1, b1, b0,
              [0, (a.s || 0) / 16], [1, (a.s || 0) / 16], [1, (b.s || 0) / 16], [0, (b.s || 0) / 16], cc);
          }
        });
      });
      // cross street reflection hints
      [[-2.4, [0.8, 0.2, 0.12]], [2.4, [0.2, 0.6, 0.8]]].forEach(function (r) {
        [[-70, -8], [12, 70]].forEach(function (range) {
          for (var x0 = range[0]; x0 < range[1]; x0 += 4) {
            reflBatch.quad(
              [x0, 0.04, -(50 + r[0] + 0.6)], [x0, 0.04, -(50 + r[0] - 0.6)],
              [x0 + 4, 0.04, -(50 + r[0] - 0.6)], [x0 + 4, 0.04, -(50 + r[0] + 0.6)],
              [0, x0 / 16], [1, x0 / 16], [1, (x0 + 4) / 16], [0, (x0 + 4) / 16], [r[1][0] * 0.6, r[1][1] * 0.6, r[1][2] * 0.6]);
          }
        });
      });
    })();

    // --------------------------------------------------- Generic buildings
    var rngGen = mulberry(20270102);
    var specials = [
      { x0: -21.5, x1: -7.2, d0: 3.8, d1: 15.4, tag: 'N' },
      { x0: -32.0, x1: -8.9, d0: 24.0, d1: 42.0, tag: 'L0' },
      { x0: -21.0, x1: -5.8, d0: 58.2, d1: 76.2, tag: 'L1' },
      { x0: 24.6, x1: 52.0, d0: 18.0, d1: 42.7, tag: 'R0' },
      { x0: 28.3, x1: 53.6, d0: 63.0, d1: 89.2, tag: 'R1' },
      { x0: 11.8, x1: 18.9, d0: 82.6, d1: 89.3, tag: 'R2' },
      { x0: -2.8, x1: 14.4, d0: 83.4, d1: 88.6, tag: 'P01' }
    ];
    function overlapsRect(x0, x1, d0, d1, r, pad) {
      pad = pad || 0;
      return x1 > r.x0 - pad && x0 < r.x1 + pad && d1 > r.d0 - pad && d0 < r.d1 + pad;
    }
    function specialBlock(x0, x1, d0, d1) {
      for (var i = 0; i < specials.length; i++) if (overlapsRect(x0, x1, d0, d1, specials[i], 0.05)) return specials[i];
      return null;
    }
    function railConflict(x0, x1, d0, d1, clr) {
      clr = clr || 4.15;
      for (var d = d0; d <= d1 + 1e-4; d += 0.6) {
        var rx = L.railX(d);
        if (x1 > rx - clr && x0 < rx + clr) return true;
      }
      return false;
    }
    function roadConflict(x0, x1, d0, d1) {
      var c0 = L.CROSS_D - L.CROSS_HALF_ROAD - L.CROSS_HALF_SIDEWALK - 0.65;
      var c1 = L.CROSS_D + L.CROSS_HALF_ROAD + L.CROSS_HALF_SIDEWALK + 0.65;
      if (d1 > c0 && d0 < c1) return true;
      for (var d = d0; d <= d1 + 1e-4; d += 1.0) {
        var c = L.mainX(d);
        if (x1 > c - 8.15 && x0 < c + 8.15) return true;
      }
      return false;
    }
    function canPlaceLot(x0, x1, d0, d1) {
      if (x0 > x1) { var t = x0; x0 = x1; x1 = t; }
      if (x1 - x0 < 3.6) return false;
      if (roadConflict(x0, x1, d0, d1)) return false;
      if (railConflict(x0, x1, d0, d1)) return false;
      if (specialBlock(x0, x1, d0, d1)) return false;
      return true;
    }

    function addRoofUnitsOn(x0, x1, z0, z1, top, count, seed, yBaseOverride, scale) {
      var rnd = mulberry(seed);
      var w = x1 - x0, d = z1 - z0;
      if (w < 2.6 || d < 2.6 || count <= 0) return;
      var sc = scale || 1;
      var cols = Math.max(1, Math.round(Math.sqrt(count * w / Math.max(1, d))));
      while (cols * Math.ceil(count / cols) < count) cols++;
      var rows = Math.ceil(count / cols);
      var cellW = w / cols, cellD = d / rows;
      var k = 0;
      for (var r = 0; r < rows && k < count; r++) {
        for (var c = 0; c < cols && k < count; c++) {
          var uw = Math.min(2.05 * sc, cellW * 0.72) * (0.86 + rnd() * 0.22);
          var ud = Math.min(1.15 * sc, cellD * 0.62) * (0.86 + rnd() * 0.22);
          var uh = (0.52 + rnd() * 0.32) * Math.min(1.25, sc);
          var ux = x0 + (c + 0.5) * cellW + (rnd() - 0.5) * Math.max(0, cellW - uw - 0.3);
          var uz = z0 + (r + 0.5) * cellD + (rnd() - 0.5) * Math.max(0, cellD - ud - 0.3);
          var ry = (rnd() < 0.72 ? 0 : PI / 2);
          if (ry !== 0) { var t = uw; uw = Math.min(ud, cellW * 0.65); ud = Math.min(t, cellD * 0.65); }
          roofUnits.push({ x: ux, y: (yBaseOverride != null ? yBaseOverride : top + 0.02), z: uz, ry: ry, sx: uw, sy: uh, sz: ud });
          k++;
        }
      }
    }

    function addWaterTank(x, y, z, r, h, col) {
      col = col || [0.58, 0.63, 0.68];
      addCyl(metalBatch, x, y, z, r, r, h, 14, col, true, false);
      // conical cap
      addCyl(metalBatch, x, y + h, z, r, r * 0.12, h * 0.2, 14, mulC(col, 1.06), true, false);
      // hoops
      for (var i = 0; i < 3; i++) {
        addCyl(metalBatch, x, y + h * (0.18 + i * 0.27), z, r + 0.035, r + 0.035, 0.055, 14, mulC(col, 0.7), false, false);
      }
      // legs
      var lx = r * 0.72;
      addBeam(metalBatch, [x - lx, y - 0.6, z - lx], [x - lx, y + h * 0.1, z - lx], 0.06, mulC(col, 0.6));
      addBeam(metalBatch, [x + lx, y - 0.6, z - lx], [x + lx, y + h * 0.1, z - lx], 0.06, mulC(col, 0.6));
      addBeam(metalBatch, [x - lx, y - 0.6, z + lx], [x - lx, y + h * 0.1, z + lx], 0.06, mulC(col, 0.6));
      addBeam(metalBatch, [x + lx, y - 0.6, z + lx], [x + lx, y + h * 0.1, z + lx], 0.06, mulC(col, 0.6));
      addCyl(metalBatch, x, y - 0.58, z, r * 0.96, r * 0.96, 0.08, 14, mulC(col, 0.42), false, false);
    }

    function addSignQuad(cellIdx, centerX, centerY, centerZ, w, h, ry, bright) {
      var c = SIGN_CELLS[cellIdx % SIGN_CELLS.length];
      var hw = w / 2, hh = h / 2;
      var cs = Math.cos(ry || 0), sn = Math.sin(ry || 0);
      function pt(lx, ly, lz) { return [centerX + lx * cs + lz * sn, centerY + ly, centerZ - lx * sn + lz * cs]; }
      var a = pt(-hw, -hh, 0), b = pt(hw, -hh, 0), c2 = pt(hw, hh, 0), d = pt(-hw, hh, 0);
      var k = bright || 1.0;
      signBatch.quad(a, b, c2, d,
        [c[0], c[1]], [c[2], c[1]], [c[2], c[3]], [c[0], c[3]], [k * 0.95, k * 0.95, k]);
      // dark backing box
      addBoxRot(metalBatch, centerX, centerY, centerZ - 0.09 * cs, ry || 0, w + 0.06, h + 0.06, 0.09, [0.07, 0.09, 0.12]);
    }

    function addBuilding(x0, x1, d0, d1, opt) {
      opt = opt || {};
      var rng = mulberry(opt.seed || ((x0 * 7919 + d0 * 5711 + x1 * 131) | 0));
      var z0 = -d1, z1 = -d0;
      var w = x1 - x0, d = d1 - d0;
      var floors = opt.floors != null ? opt.floors : clamp(Math.round(4 + rng() * 5), 4, 10);
      var top = 4.2 + floors * 3.2;
      var variant = opt.variant != null ? opt.variant : ((rng() * facades.length) | 0);
      var tintVal = 0.82 + rng() * 0.32;
      var warmTint = rng() < 0.2 ? [1.0, 0.95, 0.88] : [0.9, 0.95, 1.04];
      var tint = [tintVal * warmTint[0], tintVal * warmTint[1], tintVal * warmTint[2]];
      var FB = facadeBatches[variant];
      var offU = rng() * 4;
      // upper facade shell
      addBoxT(FB, x0, x1, 4.2, top, z0, z1, tint, 12.8, { uOff: offU, vOff: 0, tileU: 12.8, tileV: 12.8, top: false });
      // ground band concrete / dark base
      addBoxT(concreteBatch, x0, x1, 0, 4.2, z0, z1, [0.48, 0.55, 0.64], 4, { uOff: rng() * 3 });
      // roof surface
      roofBatch.quad([x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0],
        [x0 / 4, -z1 / 4], [x1 / 4, -z1 / 4], [x1 / 4, -z0 / 4], [x0 / 4, -z0 / 4], [0.78, 0.82, 0.88]);
      // parapet
      var pc = [0.6, 0.67, 0.76], ph = 0.82, pt = 0.17;
      addBoxT(concreteBatch, x0, x1, top, top + ph, z1 - pt, z1, pc, 4);
      addBoxT(concreteBatch, x0, x1, top, top + ph, z0, z0 + pt, pc, 4);
      addBoxT(concreteBatch, x0, x0 + pt, top, top + ph, z0 + pt, z1 - pt, pc, 4);
      addBoxT(concreteBatch, x1 - pt, x1, top, top + ph, z0 + pt, z1 - pt, pc, 4);

      // Storefront panels on street-facing sides
      var shopCount = 0;
      function shopFace(side) {
        // side: 'xp','xn','zp','zn'
        var cellBase = ((rng() * 4) | 0);
        if (side === 'xp') {
          var panels = Math.max(1, Math.floor(d / 3.3));
          var pw = d / panels;
          for (var i = 0; i < panels; i++) {
            var zA = z1 - i * pw - 0.12, zB = zA - pw + 0.24;
            if (zB < z0) zB = z0 + 0.05;
            var cell = (cellBase + i) % 4, cu = (cell % 2) * 0.5, cv = 1 - (Math.floor(cell / 2) + 1) * 0.5;
            var pad = 0.008;
            shopBatch.quad(
              [x1 + 0.035, 0.32, zA], [x1 + 0.035, 0.32, zB], [x1 + 0.035, 3.52, zB], [x1 + 0.035, 3.52, zA],
              [cu + pad, cv + pad], [cu + 0.5 - pad, cv + pad], [cu + 0.5 - pad, cv + 0.5 - pad], [cu + pad, cv + 0.5 - pad],
              [1.12, 1.1, 1.06]);
          }
          shopCount++;
        } else if (side === 'xn') {
          var panelsN = Math.max(1, Math.floor(d / 3.3));
          var pwN = d / panelsN;
          for (var j = 0; j < panelsN; j++) {
            var zA2 = z0 + j * pwN + 0.12, zB2 = zA2 + pwN - 0.24;
            if (zB2 > z1) zB2 = z1 - 0.05;
            var cell2 = (cellBase + j) % 4, cu2 = (cell2 % 2) * 0.5, cv2 = 1 - (Math.floor(cell2 / 2) + 1) * 0.5;
            var pad2 = 0.008;
            shopBatch.quad(
              [x0 - 0.035, 0.32, zA2], [x0 - 0.035, 0.32, zB2], [x0 - 0.035, 3.52, zB2], [x0 - 0.035, 3.52, zA2],
              [cu2 + pad2, cv2 + pad2], [cu2 + 0.5 - pad2, cv2 + pad2], [cu2 + 0.5 - pad2, cv2 + 0.5 - pad2], [cu2 + pad2, cv2 + 0.5 - pad2],
              [1.12, 1.1, 1.06]);
          }
          shopCount++;
        } else if (side === 'zp') {
          var panelsZ = Math.max(1, Math.floor(w / 3.4)), pwZ = w / panelsZ;
          for (var k = 0; k < panelsZ; k++) {
            var xA = x0 + k * pwZ + 0.12, xB = Math.min(x1 - 0.05, xA + pwZ - 0.24);
            var cell3 = (cellBase + k) % 4, cu3 = (cell3 % 2) * 0.5, cv3 = 1 - (Math.floor(cell3 / 2) + 1) * 0.5;
            var pad3 = 0.008;
            shopBatch.quad(
              [xA, 0.32, z1 + 0.035], [xB, 0.32, z1 + 0.035], [xB, 3.52, z1 + 0.035], [xA, 3.52, z1 + 0.035],
              [cu3 + pad3, cv3 + pad3], [cu3 + 0.5 - pad3, cv3 + pad3], [cu3 + 0.5 - pad3, cv3 + 0.5 - pad3], [cu3 + pad3, cv3 + 0.5 - pad3],
              [1.12, 1.1, 1.06]);
          }
          shopCount++;
        } else if (side === 'zn') {
          var panelsZn = Math.max(1, Math.floor(w / 3.4)), pwZn = w / panelsZn;
          for (var m = 0; m < panelsZn; m++) {
            var xA2 = x1 - m * pwZn - 0.12, xB2 = Math.max(x0 + 0.05, xA2 - pwZn + 0.24);
            var cell4 = (cellBase + m) % 4, cu4 = (cell4 % 2) * 0.5, cv4 = 1 - (Math.floor(cell4 / 2) + 1) * 0.5;
            var pad4 = 0.008;
            shopBatch.quad(
              [xA2, 0.32, z0 - 0.035], [xB2, 0.32, z0 - 0.035], [xB2, 3.52, z0 - 0.035], [xA2, 3.52, z0 - 0.035],
              [cu4 + pad4, cv4 + pad4], [cu4 + 0.5 - pad4, cv4 + pad4], [cu4 + 0.5 - pad4, cv4 + 0.5 - pad4], [cu4 + pad4, cv4 + 0.5 - pad4],
              [1.12, 1.1, 1.06]);
          }
          shopCount++;
        }
      }
      // street-facing side info opt.street: 'xp','xn','zp','zn' or array
      var streets = opt.street || [];
      (Array.isArray(streets) ? streets : [streets]).forEach(function (s) { if (s) shopFace(s); });
      // near cross-street faces
      if (!opt.street && d1 > 40.5 && d1 < 42.5) shopFace('zn');
      if (!opt.street && d0 > 57.5 && d0 < 59.5) shopFace('zp');

      // extra ground floor awning/shelf strips
      if (shopCount > 0 && rng() < 0.55) {
        var acol = rng() < 0.5 ? [0.45, 0.1, 0.08] : [0.12, 0.26, 0.32];
        if (streets === 'xp' || (Array.isArray(streets) && streets.indexOf('xp') >= 0))
          addBoxT(metalBatch, x1 + 0.04, x1 + 0.65, 3.55, 3.68, z0 + 0.4, z1 - 0.4, acol, 0, { top: mulC(acol, 1.3) });
        if (streets === 'xn' || (Array.isArray(streets) && streets.indexOf('xn') >= 0))
          addBoxT(metalBatch, x0 - 0.65, x0 - 0.04, 3.55, 3.68, z0 + 0.4, z1 - 0.4, acol, 0, { top: mulC(acol, 1.3) });
      }

      // rooftop details
      var interiorM = 0.8;
      var area = (w - 2) * (d - 2);
      var maxUnits = opt.roofUnits != null ? opt.roofUnits : (area > 18 ? (rng() < 0.8 ? 1 + ((rng() * 3) | 0) : 1) : 0);
      addRoofUnitsOn(x0 + 0.4, x1 - 0.4, z0 + 0.4, z1 - 0.4, top, maxUnits, (rng() * 1e9) | 0);
      // stair penthouse
      if (rng() < 0.45 && w > 5 && d > 5) {
        var pw = 2.2 + rng() * 0.9, pd = 2.8 + rng() * 1.4, phh = 2.4 + rng() * 0.9;
        var px = x0 + 1.0 + rng() * Math.max(0.1, w - pw - 2);
        var pz = z0 + 1.0 + rng() * Math.max(0.1, d - pd - 2);
        addBoxT(concreteBatch, px, px + pw, top, top + phh, pz, pz + pd, [0.52, 0.58, 0.66], 4);
        addBoxT(roofBatch, px - 0.1, px + pw + 0.1, top + phh, top + phh + 0.12, pz - 0.1, pz + pd + 0.1, [0.36, 0.42, 0.5], 4);
        // roof door
        addBoxT(metalBatch, px + pw * 0.45, px + pw * 0.55 + 0.5, top + 0.02, top + 2.0, pz + pd, pz + pd + 0.04, [0.16, 0.2, 0.26], 0);
      }
      // water tank occasional
      if (area > 28 && rng() < 0.24) {
        var tr = 1.0 + rng() * 0.5, th = 1.7 + rng() * 0.9;
        var tx = x0 + 1.2 + rng() * Math.max(0.1, w - 2.4);
        var tz = z0 + 1.2 + rng() * Math.max(0.1, d - 2.4);
        addWaterTank(tx, top + 0.55, tz, tr, th, [0.55 + rng() * 0.08, 0.6, 0.66]);
      }
      // antennas + red beacons on taller buildings
      if (floors >= 7 && rng() < 0.5) {
        var ax = x0 + 1 + rng() * (w - 2), az = z0 + 1 + rng() * (d - 2);
        var ah = 2.2 + rng() * 2.5;
        addBeam(metalBatch, [ax, top + 0.8, az], [ax, top + 0.8 + ah, az], 0.045, [0.3, 0.35, 0.42]);
        addBoxN(emissiveBatch, ax - 0.09, ax + 0.09, top + 0.8 + ah, top + 0.8 + ah + 0.16, az - 0.09, az + 0.09, [4.6, 0.06, 0.08]);
        beaconPositions.push([ax, top + 0.9 + ah, az]);
      }
      // occasional vertical neon sign on facade (blade signs read from down the street)
      if (opt.sign !== false && rng() < 0.86 && floors >= 3) {
        var signCount = rng() < 0.48 ? 2 : 1;
        for (var sgn = 0; sgn < signCount; sgn++) {
          var cell = 1 + ((rng() * 31) | 0);
          var sh = 2.1 + rng() * 1.9, sw = 0.7 + rng() * 0.2;
          var side = opt.signSide || (Array.isArray(streets) ? streets[0] : streets);
          if (side === 'xp' || side === 'xn') {
            var sxp = side === 'xp' ? x1 + 0.5 + rng() * 0.14 : x0 - 0.5 - rng() * 0.14;
            var sz2 = z1 - 1.1 - rng() * Math.max(0.2, d - 2.2);
            var sy = 5.0 + rng() * Math.max(1, top - 9.0);
            var ry = side === 'xp' ? 0.12 : -0.12;
            addSignQuad(cell, sxp, sy, sz2, sw, sh, ry, 0.95 + rng() * 0.2);
          } else if (side === 'zp' || side === 'zn') {
            var sx = x0 + 0.8 + rng() * Math.max(0.2, w - 1.6);
            var sy2 = 5.0 + rng() * Math.max(1, top - 9.0);
            var zFace = side === 'zp' ? z1 + 0.34 : z0 - 0.34;
            addSignQuad(cell, sx, sy2, zFace, sw, sh, (side === 'zp' ? 0 : PI), 0.95 + rng() * 0.2);
          }
        }
      }
      return { top: top, x0: x0, x1: x1, d0: d0, d1: d1 };
    }

    // ------------------------------------------------------ Generate lots
    (function generateLots() {
      var bands = [
        [15.6, 23.8], [24.2, 32.8], [33.2, 41.7],
        [58.35, 65.8], [66.2, 73.6], [74.0, 81.6], [82.0, 90.2],
        [90.6, 98.4], [98.8, 106.6], [107.0, 114.8], [115.2, 123.0],
        [123.4, 131.8], [132.2, 141.5], [142.0, 154.0]
      ];
      var seed = 987654321;
      function nextR() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
      function rand(a, b) { return a + (b - a) * nextR(); }

      function chooseBuilding(x0, x1, z0, z1, d0, d1, sideKey) {
        var w = x1 - x0;
        var betweenStreetAndRail = sideKey === 'R' && x1 < L.railX((d0 + d1) / 2) + 1;
        // keep the corner plot in front of the viaduct pier open (pier + cross street sightline)
        if (betweenStreetAndRail && d0 > 32.3) return;
        var maxFloors = 8, minFloors = 4;
        if (betweenStreetAndRail) { maxFloors = 3; minFloors = 2; }
        if (d0 > 100) { maxFloors = 9; minFloors = 4; }
        var centreX = (x0 + x1) / 2;
        if (Math.abs(centreX) > 45) { maxFloors = 7; minFloors = 3; }
        var floors = clamp(Math.round(rand(minFloors, maxFloors)), 2, 10);
        // occasional taller tower in the distance
        if (d0 > 88 && !betweenStreetAndRail && nextR() < 0.16) floors = 9 + Math.floor(nextR() * 2);
        var varIdx = Math.floor(nextR() * facades.length);
        var st = [];
        if (sideKey === 'L') st.push('xp'); else if (sideKey === 'R') st.push('xn');
        // cross street facing faces
        if (d1 > 40.8 && d1 < 42.4) st.push('zn');
        if (d0 > 57.6 && d0 < 59.2) st.push('zp');
        // near buildings facing camera on front row? add zp if close to camera and not blocked
        if (d0 < 25 && d0 > 15 && sideKey !== 'R' && nextR() < 0.5) st.push('zp');
        addBuilding(x0, x1, d0, d1, {
          floors: floors, variant: varIdx, street: st,
          seed: ((x0 * 1777 + d0 * 3931 + x1 * 101 + d1 * 53) | 0),
          roofUnits: floors >= 5 ? 2 + Math.floor(nextR() * 2) : 2 + Math.floor(nextR() * 2)
        });
      }

      bands.forEach(function (band, bi) {
        var d0 = band[0], d1 = band[1];
        var xL0 = Math.min(L.mainX(d0), L.mainX(d1)) - 7.9; // left building line
        var xR0 = Math.max(L.mainX(d0), L.mainX(d1)) + 7.9; // right building line
        // LEFT SIDE: fill from left building line outwards to -78
        var cursor = xL0;
        var guard = 0;
        while (cursor > -78 && guard++ < 200) {
          var hit = null, placed = false;
          for (var att = 0; att < 3 && !placed; att++) {
            var w = rand(5.2, 9.4) * Math.pow(0.72, att);
            if (w < 3.7) break;
            var x1 = cursor, x0 = x1 - w;
            if (x0 < -78) x0 = -78;
            if (x1 - x0 < 3.7) break;
            hit = specialBlock(x0, x1, d0, d1);
            if (hit) break;
            if (!canPlaceLot(x0, x1, d0, d1)) continue;
            chooseBuilding(x0, x1, -d1, -d0, d0, d1, 'L');
            cursor = x0 - rand(0.1, 0.42);
            placed = true;
          }
          if (!placed) { if (hit) cursor = hit.x0 - 0.35; else cursor -= 0.75; }
        }
        // RIGHT SIDE
        cursor = xR0; guard = 0;
        while (cursor < 78 && guard++ < 220) {
          var hitR = null, placedR = false;
          for (var attR = 0; attR < 3 && !placedR; attR++) {
            var w2 = rand(4.8, 9.2) * Math.pow(0.72, attR);
            if (w2 < 3.7) break;
            var x0r = cursor, x1r = x0r + w2;
            if (x1r > 78) x1r = 78;
            if (x1r - x0r < 3.7) break;
            hitR = specialBlock(x0r, x1r, d0, d1);
            if (hitR) break;
            if (!canPlaceLot(x0r, x1r, d0, d1)) continue;
            chooseBuilding(x0r, x1r, -d1, -d0, d0, d1, 'R');
            cursor = x1r + rand(0.1, 0.38);
            placedR = true;
          }
          if (!placedR) { if (hitR) cursor = hitR.x1 + 0.35; else cursor += 0.7; }
        }
      });

      // Behind / beside the balcony (for full 360° rotation on 06) fill a few blocks.
      [ [-34, -10, 1, 4], [-48, -34, 2, 8], [-74, -48, 1, 12] ].forEach(function (r) {
        addBuilding(r[0], r[1], -r[3], -r[2], { floors: 7, variant: (Math.abs(r[0]) | 0) % facades.length, street: 'xp', seed: 4411 + r[0] });
      });
      // Side blocks further back left/right
      [ [-78, -50, 14, 24], [50, 78, 14, 22], [14, 24, -9, 1], [26, 44, -12, 2] ].forEach(function (r, i) {
        addBuilding(r[0], r[1], r[2], r[3], { floors: 6 + (i % 3), variant: i + 1, street: [], seed: 9911 + i });
      });
    })();

    // ------------------------------------------------- Special: N building
    (function buildNearBuilding() {
      // Main mass behind the near wall: X -20..-7.6, D 4.6..15.0, H 0..48
      var x0 = -20, x1 = -7.6, d0 = 4.6, d1 = 15.0, top = 48.0;
      var z0 = -d1, z1 = -d0;
      // body dark concrete sides (except right tiled face)
      addBoxT(concreteBatch, x0, x1, 0, top, z0, z1, [0.42, 0.5, 0.58], 4, { top: false });
      // top roof
      roofBatch.quad([x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0],
        [0, 0], [4, 0], [4, 5], [0, 5], [0.6, 0.68, 0.76]);
      // right tiled face (x = -7.6) with tile texture, subdivided for slight vertex lighting
      var tileW = 2.08; // texture covers 16 tiles of 0.13m
      var nv = 8;
      for (var i = 0; i < nv; i++) {
        var ya = (top / nv) * i, yb = (top / nv) * (i + 1);
        var vA = ya / tileW, vB = yb / tileW;
        var shade = 0.94 + 0.06 * (i / nv);
        var col = [shade * 0.98, shade, shade * 1.04];
        tileBatch.quad(
          [x1 + 0.012, ya, z0], [x1 + 0.012, ya, z1], [x1 + 0.012, yb, z1], [x1 + 0.012, yb, z0],
          [(-z0) / tileW, vA], [(-z1) / tileW, vA], [(-z1) / tileW, vB], [(-z0) / tileW, vB], col);
      }
      // near face (z = z1 = -4.6) dark tile-ish concrete
      addBoxT(concreteBatch, x0, x1 + 0.012, 0, top, z1, z1 + 0.02, [0.46, 0.55, 0.64], 4);

      // ---------- Recessed amber windows on the tiled wall (facing +X)
      function addNearWindow(centerD, centerH, w, h, brightness, lit) {
        var zc = -centerD, x = x1 + 0.035;
        // dark frame
        addBoxN(metalBatch, x - 0.025, x + 0.04, centerH - h / 2 - 0.08, centerH + h / 2 + 0.08, zc - w / 2 - 0.08, zc + w / 2 + 0.08, [0.07, 0.09, 0.12]);
        // pane
        var pmat = new T.MeshBasicMaterial({ map: warmWindowTex, color: lit ? new T.Color(brightness, brightness * 0.94, brightness * 0.84) : new T.Color(0.15, 0.2, 0.28), side: T.DoubleSide });
        var pm = new T.Mesh(new T.PlaneGeometry(w, h), pmat);
        pm.position.set(x + 0.045, centerH, zc);
        pm.rotation.y = PI / 2;
        root.add(pm);
        windowMeshes.push(pm);
        // mullions (vertical + horizontal)
        addBoxN(metalBatch, x - 0.01, x + 0.05, centerH - h / 2, centerH + h / 2, zc - 0.03, zc + 0.03, [0.07, 0.09, 0.12]);
        addBoxN(metalBatch, x - 0.01, x + 0.05, centerH - 0.03, centerH + 0.03, zc - w / 2, zc + w / 2, [0.07, 0.09, 0.12]);
        // sill & lintel
        addBoxN(metalBatch, x, x + 0.13, centerH - h / 2 - 0.11, centerH - h / 2 - 0.03, zc - w / 2 - 0.13, zc + w / 2 + 0.13, [0.34, 0.39, 0.44]);
        addBoxN(metalBatch, x, x + 0.09, centerH + h / 2 + 0.03, centerH + h / 2 + 0.12, zc - w / 2 - 0.12, zc + w / 2 + 0.12, [0.22, 0.26, 0.31]);
      }
      var windowMeshes = [];
      addNearWindow(11.45, 38.5, 1.18, 1.28, 0.5, true);
      addNearWindow(11.35, 31.3, 1.05, 1.16, 0.34, true);
      addNearWindow(13.25, 42.1, 1.05, 1.2, 0.06, false);

      // subtle cold rim wash and warm window spill on the near tiles
      (function () {
        function wash(centerD, centerH, w, h, col, opacity) {
          var m = new T.MeshBasicMaterial({
            map: glowTexture, color: new T.Color(col[0], col[1], col[2]), transparent: true,
            blending: T.AdditiveBlending, depthWrite: false, opacity: opacity, fog: false, side: T.DoubleSide
          });
          var mesh = new T.Mesh(new T.PlaneGeometry(w, h), m);
          mesh.position.set(x1 + 0.055, centerH, -centerD);
          mesh.rotation.y = PI / 2;
          mesh.renderOrder = 1;
          root.add(mesh);
          mesh.layers.enable(1);
          washMeshes.push(mesh);
        }
        var washMeshes = [];
        wash(10.3, 41.5, 8.5, 9.5, [0.16, 0.58, 0.78], 0.22);
        wash(11.4, 38.6, 5.2, 5.0, [0.62, 0.4, 0.17], 0.22);
        wash(11.3, 31.4, 4.2, 4.2, [0.52, 0.33, 0.14], 0.13);
      })();

      // ---------- Pipes and conduits on the near wall
      var pipeCol = [0.28, 0.33, 0.38], pipeDark = [0.13, 0.17, 0.21];
      // main vertical drain pipe
      addCyl(metalBatch, x1 + 0.16, 24.5, -9.35, 0.075, 0.075, top - 24.5, 8, pipeCol, true, false);
      for (var cy = 26; cy < top; cy += 2.1) {
        addBoxN(metalBatch, x1 + 0.04, x1 + 0.25, cy, cy + 0.09, -9.55, -9.15, [0.12, 0.15, 0.18]);
      }
      // horizontal bundle near lower wall + junction boxes
      addCyl(metalBatch, x1 + 0.15, 30.2, -12.85, 0.055, 0.055, 5.8, 7, pipeCol, true, false);
      // vertical thin conduits
      [ [9.0, 0.035], [10.3, 0.026], [13.2, 0.032] ].forEach(function (p) {
        addCyl(metalBatch, x1 + 0.09, 25.5, -p[0], p[1], p[1], top - 25.5, 6, pipeDark, false, false);
      });
      // electrical box N16
      addBoxRot(metalBatch, x1 + 0.12, 33.8, -11.55, 0, 0.2, 0.72, 0.52, [0.42, 0.46, 0.5]);
      addBoxRot(metalBatch, x1 + 0.21, 33.8, -11.55, 0, 0.035, 0.62, 0.42, [0.52, 0.56, 0.6]);
      // cable bundle sagging from box toward sign bracket
      var cablePts = [[x1 + 0.13, 34.0, -11.55], [x1 + 0.2, 33.4, -11.2], [x1 + 0.28, 33.25, -10.6], [x1 + 0.1, 34.4, -9.9], [x1 + 0.1, 36.0, -9.55]];
      for (var cpi = 0; cpi < cablePts.length - 1; cpi++) {
        addBeam(metalBatch, cablePts[cpi], cablePts[cpi + 1], 0.028, [0.05, 0.06, 0.07]);
      }

      // ---------- Fire escape N12 (real treads, stringers, rails, landings)
      var fe = [0.42, 0.48, 0.54], feDark = [0.16, 0.2, 0.24], feWet = [0.35, 0.58, 0.66];
      var xIn = x1 + 0.02, xOut = x1 + 0.92, feXm = (xIn + xOut) / 2;
      var landD0 = 12.1, landD1 = 15.0, plateW = 0.92;
      var levelH = [27.3, 30.7, 34.1, 37.5, 40.9, 44.3];
      function landing(h, dCenter) {
        var zc = -dCenter;
        // grating platform
        addBoxN(metalBatch, xIn + 0.05, xOut, h, h + 0.05, zc - plateW / 2, zc + plateW / 2, fe);
        // support beams + brackets to wall
        addBoxN(metalBatch, xIn + 0.04, xOut + 0.03, h - 0.08, h, zc - plateW / 2, zc - plateW / 2 + 0.06, feDark);
        addBoxN(metalBatch, xIn + 0.04, xOut + 0.03, h - 0.08, h, zc + plateW / 2 - 0.06, zc + plateW / 2, feDark);
        addBeam(metalBatch, [xIn, h - 0.55, zc - plateW / 2 + 0.12], [xOut - 0.08, h - 0.02, zc - plateW / 2 + 0.12], 0.035, feDark);
        addBeam(metalBatch, [xIn, h - 0.55, zc + plateW / 2 - 0.12], [xOut - 0.08, h - 0.02, zc + plateW / 2 - 0.12], 0.035, feDark);
        // side rails (outer x side and both ends)
        var railH = 1.02;
        // outer rail
        var postD = [zc - plateW / 2 + 0.04, zc, zc + plateW / 2 - 0.04];
        postD.forEach(function (pz) {
          addBeam(metalBatch, [xOut, h + 0.03, pz], [xOut, h + railH, pz], 0.024, mulC(feWet, 0.75));
        });
        addBeam(metalBatch, [xOut, h + railH, zc - plateW / 2 + 0.04], [xOut, h + railH, zc + plateW / 2 - 0.04], 0.028, feWet);
        addBeam(metalBatch, [xOut, h + railH * 0.55, zc - plateW / 2 + 0.04], [xOut, h + railH * 0.55, zc + plateW / 2 - 0.04], 0.018, feWet);
        // end rails toward wall
        [zc - plateW / 2 + 0.04, zc + plateW / 2 - 0.04].forEach(function (pz) {
          addBeam(metalBatch, [xIn + 0.06, h + railH, pz], [xOut, h + railH, pz], 0.024, mulC(feWet, 0.75));
        });
      }
      levelH.forEach(function (h, idx) {
        // near landing at D 9.62 and far landing at D 12.35 alternating? both always exist for zigzag
        landing(h, 12.55);
        landing(h, 14.45);
        if (idx < levelH.length - 1) {
          var hLow = h, hHigh = levelH[idx + 1];
          var dirNearToFar = idx % 2 === 0;
          var dStart = dirNearToFar ? 13.02 : 13.98;
          var dEnd = dirNearToFar ? 13.98 : 13.02;
          var zStart = -dStart, zEnd = -dEnd;
          var yStart = hLow, yEnd = hHigh;
          // two stringers
          [xIn + 0.18, xOut - 0.12].forEach(function (sx) {
            addBeam(metalBatch, [sx, yStart + 0.02, zStart], [sx, yEnd + 0.02, zEnd], 0.05, feDark);
            addBeam(metalBatch, [sx, yStart + 1.0, zStart], [sx, yEnd + 1.0, zEnd], 0.028, feWet);
          });
          // treads
          var steps = 7;
          for (var s = 1; s < steps; s++) {
            var t = s / steps;
            var ty = yStart + (yEnd - yStart) * t;
            var tz = zStart + (zEnd - zStart) * t;
            addBoxN(metalBatch, xIn + 0.12, xOut - 0.06, ty, ty + 0.045, tz - 0.14, tz + 0.14, [0.4, 0.46, 0.52]);
          }
          // handrail posts mid flight
          for (var q = 1; q < 4; q++) {
            var tq = q / 4, qy = yStart + (yEnd - yStart) * tq, qz = zStart + (zEnd - zStart) * tq;
            addBeam(metalBatch, [xOut - 0.12, qy, qz], [xOut - 0.12, qy + 1.0, qz], 0.022, mulC(feWet, 0.75));
          }
        }
      });
      // small cyan-tinted lights under landings
      [[37.25, -12.55], [30.45, -14.45]].forEach(function (p) {
        addBoxN(emissiveBatch, xIn + 0.25, xOut - 0.25, p[0], p[0] + 0.06, p[1] - 0.12, p[1] + 0.12, [0.42, 1.25, 1.45]);
      });

      // ---------- Red vertical sign "夜市" N17
      var sx = -5.55, sy = 36.55, sd = 11.0, sz = -sd;
      var signW = 0.78, signH = 2.36, signT = 0.2, ry = 0.32;
      // backing box (frame), oriented toward camera slightly turned
      addBoxRot(metalBatch, sx, sy, sz - 0.09, ry, signW + 0.09, signH + 0.09, signT, [0.11, 0.15, 0.19], [0.2, 0.24, 0.28]);
      // front face custom red sign
      var signFaceMat = new T.MeshBasicMaterial({
        map: makeNightSignTex('夜市', '#c51e2c', '#fff5e9', '#ffd0b0', true),
        color: new T.Color(1.55, 1.42, 1.38)
      });
      var face = new T.Mesh(new T.PlaneGeometry(signW, signH), signFaceMat);
      face.position.set(sx + Math.sin(ry) * (signT / 2 + 0.005), sy, sz + Math.cos(ry) * (signT / 2 + 0.005));
      face.rotation.y = ry;
      root.add(face);
      face.layers.enable(1);
      face.userData.liveAd = true; // keep the glow from being frozen by the city cache
      var haloMat = new T.MeshBasicMaterial({
        map: glowTexture, color: new T.Color(0.7, 0.045, 0.045), transparent: true,
        blending: T.AdditiveBlending, depthWrite: false, opacity: 0.16, fog: false, side: T.DoubleSide
      });
      var halo = new T.Mesh(new T.PlaneGeometry(3.2, 4.0), haloMat);
      halo.position.set(sx + 0.15, sy, sz - 0.4);
      halo.rotation.y = ry;
      root.add(halo);
      halo.layers.enable(1);
      // bracket arms from wall to sign
      addBeam(metalBatch, [x1 + 0.04, sy + 0.86, sz - 0.18], [sx - 0.32, sy + 0.86, sz - 0.18], 0.065, [0.2, 0.25, 0.3]);
      addBeam(metalBatch, [x1 + 0.04, sy - 0.86, sz - 0.18], [sx - 0.32, sy - 0.86, sz - 0.18], 0.065, [0.2, 0.25, 0.3]);
      addBeam(metalBatch, [x1 + 0.04, sy + 1.65, sz - 0.18], [sx + 0.05, sy + 0.95, sz - 0.18], 0.04, [0.24, 0.29, 0.34]);
      addBeam(metalBatch, [x1 + 0.04, sy - 1.65, sz - 0.18], [sx + 0.05, sy - 0.95, sz - 0.18], 0.04, [0.24, 0.29, 0.34]);
      // anchor plates on wall
      addBoxN(metalBatch, x1 + 0.02, x1 + 0.07, sy + 0.72, sy + 1.0, sz - 0.32, sz - 0.04, [0.22, 0.26, 0.3]);
      addBoxN(metalBatch, x1 + 0.02, x1 + 0.07, sy - 1.0, sy - 0.72, sz - 0.32, sz - 0.04, [0.22, 0.26, 0.3]);

      // ---------- Air conditioner outdoor units N14
      function addAC(cx, cy, dd, ryAC) {
        var cz = -dd;
        // box body
        addBoxRot(metalBatch, cx, cy, cz, ryAC, 0.38, 0.68, 0.94, [0.62, 0.67, 0.72], [0.72, 0.77, 0.82]);
        // top drip tray lip
        addBoxRot(metalBatch, cx, cy + 0.36, cz, ryAC, 0.42, 0.04, 0.98, [0.5, 0.55, 0.6]);
        // front panel using ac texture: local front is +X face, width .94 height .68
        var hl = 0.19, hw = 0.47, hh = 0.34;
        var cs = Math.cos(ryAC), sn = Math.sin(ryAC);
        function pt(lx, ly, lz) { return [cx + lx * cs + lz * sn, cy + ly, cz - lx * sn + lz * cs]; }
        var px = hl + 0.006;
        acFrontBatch.quad(pt(px, -hh, hw), pt(px, -hh, -hw), pt(px, hh, -hw), pt(px, hh, hw),
          [0, 0], [1, 0], [1, 1], [0, 1], [1, 1, 1]);
        // back brackets to wall: L brackets on left/right sides (behind unit toward wall -X)
        var bz = [-0.36, 0.36];
        bz.forEach(function (off) {
          var pBack = pt(-0.3, -0.36, off);
          var pFront = pt(0.12, -0.36, off);
          addBeam(metalBatch, [x1 + 0.04, pBack[1] - 0.15, pBack[2]], [pBack[0], pBack[1], pBack[2] + (off < 0 ? 0 : 0)], 0.045, [0.23, 0.27, 0.31]);
          addBeam(metalBatch, [x1 + 0.04, pBack[1] - 0.42, pBack[2]], [pBack[0], pBack[1] - 0.02, pBack[2]], 0.035, [0.19, 0.23, 0.27]);
          addBeam(metalBatch, [x1 + 0.04, pBack[1] - 0.16, pBack[2]], [pFront[0], pFront[1] + 0.34, pFront[2]], 0.04, [0.2, 0.24, 0.28]);
        });
        // insulated refrigerant pipes and drain hose to wall hole
        var pStart = pt(-0.19, 0.05, 0.44);
        var pEnd = [x1 + 0.07, cy + 0.22, cz - 0.15];
        var mid = [(pStart[0] + pEnd[0]) / 2 - 0.08, (pStart[1] + pEnd[1]) / 2 + 0.18, (pStart[2] + pEnd[2]) / 2];
        addBeam(metalBatch, pStart, mid, 0.055, [0.52, 0.55, 0.56]);
        addBeam(metalBatch, mid, pEnd, 0.055, [0.52, 0.55, 0.56]);
        var drainStart = pt(-0.17, -0.25, 0.4);
        addBeam(metalBatch, drainStart, [drainStart[0] - 0.05, drainStart[1] - 0.26, drainStart[2]], 0.022, [0.1, 0.12, 0.14]);
        addBoxRot(metalBatch, pEnd[0] - 0.04, pEnd[1], pEnd[2], ryAC, 0.12, 0.12, 0.12, [0.35, 0.4, 0.44]);
      }
      // Face both units roughly toward the balcony camera.
      addAC(-7.08, 37.05, 11.25, -0.92);
      addAC(-7.08, 34.02, 11.22, -0.92);
    })();

    // ----------------------------------------------------- Special: L0 roof
    (function buildL0() {
      var x0 = -31, x1 = -9.0, d0 = 24.2, d1 = 41.7, top = 15.6;
      addBuilding(x0, x1, d0, d1, { floors: 3, variant: 1, street: ['xp'], seed: 31001, roofUnits: 0, sign: true, signSide: 'xp' });
      // override roof top to exact 15.6: addBuilding computed 4.2+3*3.2=13.8. Add an extra tier mass on top to 15.6.
      // Simpler: add a flat plant storey slab covering main roof and new roof at 15.6.
      var z0 = -d1, z1 = -d0;
      // Building was computed with top=13.8. Build a solid upper band to 15.6.
      addBoxT(concreteBatch, x0 + 0.4, x1 - 0.4, 13.8, top, z0 + 0.4, z1 - 0.4, [0.38, 0.45, 0.53], 4, { top: false });
      roofBatch.quad([x0 + 0.4, top, z1 - 0.4], [x1 - 0.4, top, z1 - 0.4], [x1 - 0.4, top, z0 + 0.4], [x0 + 0.4, top, z0 + 0.4],
        [0, 0], [5, 0], [5, 4], [0, 4], [0.78, 0.84, 0.92]);
      // parapet 15.6..16.3
      var pc = [0.62, 0.69, 0.78], ph = 0.8, pt = 0.16;
      addBoxT(concreteBatch, x0, x1, top, top + ph, z1 - pt, z1, pc, 4);
      addBoxT(concreteBatch, x0, x1, top, top + ph, z0, z0 + pt, pc, 4);
      addBoxT(concreteBatch, x0, x0 + pt, top, top + ph, z0 + pt, z1 - pt, pc, 4);
      addBoxT(concreteBatch, x1 - pt, x1, top, top + ph, z0 + pt, z1 - pt, pc, 4);
      // rooftop equipment clusters (visible bottom-left)
      // water tank near X=-14, D=32 -> top ~19? In A smaller tank on roof.
      addWaterTank(-15.0, top + 0.65, -33.0, 1.55, 2.3, [0.38, 0.4, 0.42]);
      // plant / stair penthouse
      addBoxT(concreteBatch, -26.0, -21.8, top, top + 3.1, -37.5, -33.0, [0.46, 0.52, 0.6], 4);
      addBoxT(roofBatch, -26.15, -21.65, top + 3.1, top + 3.24, -37.65, -32.85, [0.3, 0.36, 0.44], 4);
      // roof units via instance collector
      addRoofUnitsOn(-23.2, -9.8, -41.3, -25.1, top, 18, 77881, top + 0.02, 1.22);
      // ducts / pipes
      var ductCol = [0.42, 0.48, 0.55];
      addBoxT(metalBatch, -20.5, -11.5, top + 0.36, top + 0.64, -30.2, -29.4, ductCol, 0);
      addBoxT(metalBatch, -12.3, -11.5, top + 0.36, top + 0.64, -33.0, -29.4, ductCol, 0);
      // exhaust stacks
      for (var sx = 0; sx < 4; sx++) {
        var ex = -24 + sx * 2.6, ez = -37 + (sx % 2) * 1.5;
        addCyl(metalBatch, ex, top, ez, 0.14, 0.11, 1.0 + (sx % 2) * 0.4, 8, [0.34, 0.4, 0.46], false, false);
      }
    })();

    // ------------------------------------------------------ Special: L1 cafe
    (function buildCafe() {
      var x0 = -20, x1 = -6.0, d0 = 58.8, d1 = 75.5, top = 24.2;
      var zBack = -d1, zFront = -d0;
      var cx = -9.0, cz = -61.8, r = 3.0;
      // Building upper volume with rounded corner: straight walls + curved corner.
      var FB = facadeBatches[4];
      var tint = [0.72, 0.68, 0.64];
      // right face (+X, x=-6) from z=-75.5..-61.8
      FB.quad([x1, 4.2, -61.8], [x1, 4.2, zBack], [x1, top, zBack], [x1, top, -61.8],
        [0, 0], [13.7 / 12.8, 0], [13.7 / 12.8, 20 / 12.8], [0, 20 / 12.8], tint);
      // front face (+Z? z=-58.8 is near side toward camera/cross street) from x=-20..-9
      FB.quad([x0, 4.2, zFront], [-9.0, 4.2, zFront], [-9.0, top, zFront], [x0, top, zFront],
        [0, 0], [11 / 12.8, 0], [11 / 12.8, 20 / 12.8], [0, 20 / 12.8], mulC(tint, 0.94));
      // left side (-X) and back (-Z)
      FB.quad([x0, 4.2, zBack], [x0, 4.2, zFront], [x0, top, zFront], [x0, top, zBack],
        [0, 0], [16.7 / 12.8, 0], [16.7 / 12.8, 20 / 12.8], [0, 20 / 12.8], mulC(tint, 0.7));
      FB.quad([x1, 4.2, zBack], [x0, 4.2, zBack], [x0, top, zBack], [x1, top, zBack],
        [0, 0], [14 / 12.8, 0], [14 / 12.8, 20 / 12.8], [0, 20 / 12.8], mulC(tint, 0.86));
      // curved corner from angle 0..PI/2 segments (8 segments)
      var segs = 10;
      for (var i = 0; i < segs; i++) {
        var a0 = (i / segs) * PI / 2, a1 = ((i + 1) / segs) * PI / 2;
        var p0 = [cx + r * cos(a0), 4.2, cz + r * sin(a0)];
        var p1 = [cx + r * cos(a1), 4.2, cz + r * sin(a1)];
        var q0 = [p0[0], top, p0[2]], q1 = [p1[0], top, p1[2]];
        var u0 = i / segs * (r * PI / 2) / 12.8, u1 = (i + 1) / segs * (r * PI / 2) / 12.8;
        // outward winding: corner arcs from +X face (a=0 -> x=-6,z=-61.8) toward +Z face (a=90 -> x=-9,z=-58.8)
        // normal outward: cos(a), sin(a)
        FB.quad(p1, p0, q0, q1,
          [u1, 0], [u0, 0], [u0, 20 / 12.8], [u1, 20 / 12.8], mulC(tint, 0.97));
      }
      // ground floor walls (recessed 0.45m) dark base
      // Use a set of dark curved/straight panels with luminous shop windows drawn into an interior texture.
      var gc = [0.18, 0.2, 0.23];
      addBoxT(concreteBatch, x0, x1 - 0.45, 0, 4.2, -70.0, -61.8, gc, 4, { top: false });
      addBoxT(concreteBatch, x0, -9.45, 0, 4.2, -58.8 + 0.45, -58.8 + 0.8, gc, 4, { top: false });
      // actually construct ground floor walls inside rounded outline with glow panels
      var interiorMat = new T.MeshBasicMaterial({ map: cafeInteriorTex, color: new T.Color(1.52, 1.34, 1.04), side: T.DoubleSide });
      function cafePanel(p0, p1, y0, y1) {
        var g = new T.PlaneGeometry(1, 1);
        var m = new T.Mesh(g, interiorMat);
        // build custom quad geometry instead
      }
      // Build glow quads through a dedicated textured batch (cafeGlowBatch)
      var cafeGlowBatch = new Batch(true, true);
      function glowQuad(a, b, c, d, u0, u1) {
        // a,b bottom, c,d top; uv u along arc
        cafeGlowBatch.quad(a, b, c, d, [u0, 0], [u1, 0], [u1, 1], [u0, 1], [1, 1, 1]);
      }
      // Straight right face ground floor: x=-6.45, z=-61.8..-70.5, H .5..3.8
      var rIn = r - 0.45;
      var rx = -6.425;
      // right side warm panels in 2 bays
      glowQuad([rx, 0.55, -61.8], [rx, 0.55, -66.0], [rx, 3.75, -66.0], [rx, 3.75, -61.8], 0.0, 0.36);
      glowQuad([rx, 0.55, -66.0], [rx, 0.55, -70.3], [rx, 3.75, -70.3], [rx, 3.75, -66.0], 0.36, 0.66);
      // curved corner ground floor arc inward r=2.62, angles 0.03..1.5
      var cseg = 8;
      for (var s = 0; s < cseg; s++) {
        var aa0 = 0.04 + (s / cseg) * (PI / 2 - 0.08), aa1 = 0.04 + ((s + 1) / cseg) * (PI / 2 - 0.08);
        var b0 = [cx + rIn * cos(aa0), 0.55, cz + rIn * sin(aa0)];
        var b1 = [cx + rIn * cos(aa1), 0.55, cz + rIn * sin(aa1)];
        var t0 = [b0[0], 3.75, b0[2]], t1 = [b1[0], 3.75, b1[2]];
        glowQuad(b1, b0, t0, t1, 0.55 + s / cseg * 0.25, 0.55 + (s + 1) / cseg * 0.25);
      }
      // front face ground floor (z=-58.8+0.45=-58.35) from x=-9.0..-13.8 (cafe frontage) and darker rest
      glowQuad([-9.0, 0.55, -58.31], [-13.4, 0.55, -58.31], [-13.4, 3.75, -58.31], [-9.0, 3.75, -58.31], 0.68, 1.0);
      // dark filler wall panels around glow
      addBoxT(concreteBatch, -20, -13.4, 0, 4.2, -58.45, -58.25, [0.16, 0.19, 0.23], 4, { top: false });
      addBoxT(concreteBatch, -13.4, -8.55, 0, 0.55, -58.4, -58.2, [0.16, 0.19, 0.23], 4, { top: false });
      addBoxT(concreteBatch, rx - 0.15, rx + 0.1, 0, 0.55, -70.3, -61.8, [0.1, 0.13, 0.18], 4, { top: false });
      addBoxT(concreteBatch, rx - 0.15, rx + 0.1, 3.75, 4.2, -70.3, -61.8, [0.22, 0.25, 0.3], 4, { top: false });
      // push ground-floor glazing slightly clear of the backing wall to avoid z-fighting
      // (the glow quads stay on the same planes; add a thin dark reveal behind them)
      // Second-floor dining room glazing wrapping the rounded corner and right face
      var upR = r + 0.035;
      for (var us = 0; us < 6; us++) {
        var ua0 = 0.12 + (us / 6) * (PI / 2 - 0.22), ua1 = 0.12 + ((us + 1) / 6) * (PI / 2 - 0.22);
        var ub0 = [cx + upR * cos(ua0), 5.25, cz + upR * sin(ua0)];
        var ub1 = [cx + upR * cos(ua1), 5.25, cz + upR * sin(ua1)];
        var ut0 = [ub0[0], 8.15, ub0[2]], ut1 = [ub1[0], 8.15, ub1[2]];
        cafeGlowBatch.quad(ub0, ub1, ut1, ut0,
          [0.02 + us * 0.06, 0.02], [0.02 + (us + 1) * 0.06, 0.02], [0.02 + (us + 1) * 0.06, 0.48], [0.02 + us * 0.06, 0.48],
          [1, 1, 1]);
      }
      for (var ur = 0; ur < 3; ur++) {
        var uz0 = -62.2 - ur * 2.1, uz1 = uz0 - 2.0;
        cafeGlowBatch.quad(
          [x1 + 0.045, 5.25, uz1], [x1 + 0.045, 5.25, uz0], [x1 + 0.045, 8.15, uz0], [x1 + 0.045, 8.15, uz1],
          [0.55 + ur * 0.08, 0.02], [0.55 + (ur + 1) * 0.08, 0.02], [0.55 + (ur + 1) * 0.08, 0.48], [0.55 + ur * 0.08, 0.48],
          [1, 1, 1]);
      }
      for (var um = 0; um < 5; um++) {
        var uma = 0.12 + (um / 5) * (PI / 2 - 0.22);
        var umx = cx + upR * cos(uma), umz = cz + upR * sin(uma);
        addBeam(metalBatch, [umx, 5.2, umz], [umx, 8.2, umz], 0.07, [0.05, 0.06, 0.075]);
      }
      addBeam(metalBatch, [x1 + 0.05, 5.22, -62.1], [x1 + 0.05, 5.22, -68.35], 0.08, [0.05, 0.06, 0.075]);
      addBeam(metalBatch, [x1 + 0.05, 8.16, -62.1], [x1 + 0.05, 8.16, -68.35], 0.09, [0.05, 0.06, 0.075]);
      // Dark vertical mullions around the café windows
      for (var mi = 0; mi < 8; mi++) {
        var am = 0.04 + (mi / 8) * (PI / 2 - 0.08);
        var mx = cx + rIn * cos(am), mz = cz + rIn * sin(am);
        addBeam(metalBatch, [mx, 0.5, mz], [mx, 3.85, mz], 0.055, [0.09, 0.11, 0.14]);
      }
      // mullions on right face
      for (var mz2 = -61.8; mz2 >= -70.3; mz2 -= 1.7) {
        addBeam(metalBatch, [rx + 0.02, 0.5, mz2], [rx + 0.02, 3.85, mz2], 0.055, [0.09, 0.11, 0.14]);
      }
      // café floor / ceiling strips
      addBoxT(metalBatch, -19.85, -9.4, 4.1, 4.25, -75.4, -61.9, [0.16, 0.18, 0.22], 0);
      // horizontal sign above corner: "喫茶" warm sign
      var signMat2 = new T.MeshBasicMaterial({ map: cafeSignTex, color: new T.Color(1.15, 1.08, 0.94) });
      var signMesh = new T.Mesh(new T.PlaneGeometry(3.6, 1.2), signMat2);
      signMesh.position.set(-7.45, 4.75, -58.05);
      signMesh.rotation.y = 0.22;
      root.add(signMesh); signMesh.layers.enable(1);
      // small sign brackets
      addBoxRot(metalBatch, -7.45, 4.75, -58.18, 0.22, 3.78, 1.34, 0.12, [0.1, 0.12, 0.15]);
      // Red-white striped awning on the corner / right face
      var awnBatch = new Batch(true, true); // will use own texture material
      function awningStrip(xa, za, xb, zb, nx, nz, y0, out, drop) {
        // from wall point a->b, extend outward along normal (nx,nz) by out; top to bottom drops
        var pA = [xa, y0, za], pB = [xb, y0, zb];
        var oA = [xa + nx * out, y0 - drop, za + nz * out], oB = [xb + nx * out, y0 - drop, zb + nz * out];
        // top slanted face (lighter) and front valance (visible from above)
        awnBatch.quad(pA, pB, oB, oA,
          [0, 0.05], [1, 0.05], [1, 0.55], [0, 0.55], [1.05, 1.0, 0.96]);
        // valance vertical to y0-drop-0.28
        var vA = [oA[0], oA[1] - 0.24, oA[2]], vB = [oB[0], oB[1] - 0.24, oB[2]];
        awnBatch.quad(oB, oA, vA, vB,
          [1, 0.55], [0, 0.55], [0, 0.78], [1, 0.78], [0.86, 0.82, 0.78]);
      }
      // curved awning around corner (r=3.3, outward offset from center)
      var outR = r + 0.35, awSeg = 8;
      for (var s2 = 0; s2 < awSeg; s2++) {
        var a0 = (s2 / awSeg) * PI / 2, a1 = ((s2 + 1) / awSeg) * PI / 2;
        var w0 = [cx + (r - 0.05) * cos(a0), cz + (r - 0.05) * sin(a0)];
        var w1 = [cx + (r - 0.05) * cos(a1), cz + (r - 0.05) * sin(a1)];
        var o0 = [cx + outR * cos(a0), cz + outR * sin(a0)];
        var o1 = [cx + outR * cos(a1), cz + outR * sin(a1)];
        var yieldY = 4.05, dropY = 0.35;
        var pa = [w0[0], yieldY, w0[1]], pb = [w1[0], yieldY, w1[1]];
        var oa = [o0[0], yieldY - dropY, o0[1]], ob = [o1[0], yieldY - dropY, o1[1]];
        // top sloped face (normal up-ish outward). Winding: use DoubleSide material so orientation robust.
        awnBatch.quad(pb, pa, oa, ob, [0.2, 0.04], [0.32, 0.04], [0.32, 0.55], [0.2, 0.55], [1.06, 1.02, 0.97]);
        // valance
        var va = [oa[0], oa[1] - 0.25, oa[2]], vb = [ob[0], ob[1] - 0.25, ob[2]];
        awnBatch.quad(ob, oa, va, vb, [0.24, 0.55], [0.2, 0.55], [0.24, 0.78], [0.28, 0.78], [0.86, 0.82, 0.78]);
      }
      // right face awning along D=-61.8..-67.2 (outward +X)
      awningStrip(rx + 0.05, -61.8, rx + 0.05, -67.4, 1, 0, 4.05, 1.15, 0.36);
      // front face awning toward -? front wall z=-58.35 outward +Z? Actually cross street is D=50 -> z=-50, building at z=-58.8; outward toward camera/cross street is +Z. Use nz=+1.
      awningStrip(-9.0, -58.35, -13.6, -58.35, 0, 1, 4.05, 1.15, 0.36);
      // awning underside dark shade strip
      // Roof top
      var roofY = top;
      // roof polygon approximated: big rect + quarter circle fan
      roofBatch.quad([x0, roofY, -61.8], [x1, roofY, -61.8], [x1, roofY, zBack], [x0, roofY, zBack],
        [0, 0], [4, 0], [4, 4], [0, 4], [0.7, 0.75, 0.82]);
      for (var rf = 0; rf < 10; rf++) {
        var ra0 = (rf / 10) * PI / 2, ra1 = ((rf + 1) / 10) * PI / 2;
        var rc0x = cx + r * cos(ra0), rc0z = cz + r * sin(ra0);
        var rc1x = cx + r * cos(ra1), rc1z = cz + r * sin(ra1);
        // fill fan wedge between corner and arc
        roofBatch.tri([cx, roofY, cz], [rc1x, roofY, rc1z], [rc0x, roofY, rc0z], null, null, null, [0.72, 0.77, 0.84]);
      }
      // Parapet along front/right/back/left
      var pc = [0.56, 0.62, 0.7];
      addBoxT(concreteBatch, x0, x1, roofY, roofY + 0.9, -61.8, -61.66, pc, 4);
      addBoxT(concreteBatch, -6.14, -6.0, roofY, roofY + 0.9, zBack, -61.8, pc, 4);
      addBoxT(concreteBatch, x0, x1, roofY, roofY + 0.9, zBack, zBack + 0.14, pc, 4);
      addBoxT(concreteBatch, x0, x0 + 0.14, roofY, roofY + 0.9, zBack, -61.8, pc, 4);
      // curved parapet
      for (var rp = 0; rp < 10; rp++) {
        var za0 = (rp / 10) * PI / 2, za1 = ((rp + 1) / 10) * PI / 2;
        var w0r = [cx + r * cos(za0), roofY, cz + r * sin(za0)];
        var w1r = [cx + r * cos(za1), roofY, cz + r * sin(za1)];
        var w0t = [w0r[0], roofY + 0.9, w0r[2]], w1t = [w1r[0], roofY + 0.9, w1r[2]];
        concreteBatch.quad(w1r, w0r, w0t, w1t, [0, 0], [0.4, 0], [0.4, 0.5], [0, 0.5], mulC(pc, 0.92));
      }
      // water tank M01: top at H=27.0
      addWaterTank(-13.0, 24.35, -68.0, 1.55, 2.35, [0.42, 0.4, 0.36]);
      // extra cylinder top cap to reach 27.0 (tank top at 24.35+2.35=26.70 + cap .47 = 27.17 close)
      // roof garden planters / shrubs near corner
      var plantCol = [0.12, 0.2, 0.15], plantCol2 = [0.18, 0.3, 0.2];
      [[-8.2, -63.0], [-9.6, -65.2], [-11.2, -64.1], [-7.6, -61.9]].forEach(function (p, idx) {
        addCyl(metalBatch, p[0], roofY, p[1], 0.4, 0.32, 0.45, 10, [0.22, 0.24, 0.27], false, false);
        addCyl(metalBatch, p[0], roofY + 0.4, p[1], 0.65, 0.12, 0.85 + (idx % 2) * 0.35, 8, idx % 2 ? plantCol2 : plantCol, true, false);
      });
      // roof AC units
      addRoofUnitsOn(-19.2, -10, -74.8, -69, roofY, 4, 55120, roofY + 0.02);
      // glowing red lanterns near door (ground floor)
      for (var la = 0; la < 4; la++) {
        var laa = 0.25 + la * 0.22;
        var lx = cx + (r + 0.18) * cos(laa), lz = cz + (r + 0.18) * sin(laa);
        addCyl(emissiveBatch, lx, 3.2, lz, 0.12, 0.12, 0.28, 8, [1.6, 0.38, 0.12], true, true);
      }
      // save custom batches/materials for finalization
      cafeGlowBatch._mat = interiorMat;
      awnBatch._mat = new T.MeshBasicMaterial({ map: awningTex, vertexColors: true, side: T.DoubleSide });
      cityCustomBatches.push([cafeGlowBatch, interiorMat, true], [awnBatch, awnBatch._mat, false]);
    })();

    // ------------------------------------------------- Special: R0 roof
    (function buildR0() {
      var x0 = 25.0, x1 = 48, d0 = 18.8, d1 = 42.3, top = 17.2;
      // use a base building body (5 floors => 4.2+5*3.2=20.2 too tall). Use 4 floors =>17.0; then override roof to 17.2.
      addBuilding(x0, x1, d0, d1, { floors: 4, variant: 4, street: ['xn', 'zn'], seed: 66001, roofUnits: 0, sign: false });
      var z0 = -d1, z1 = -d0;
      // roof cap at 17.2 (building's roof at 17.0)
      roofBatch.quad([x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0],
        [0, 0], [5.5, 0], [5.5, 5.5], [0, 5.5], [0.74, 0.8, 0.88]);
      var pc = [0.6, 0.67, 0.76], ph = 0.9, pt = 0.18;
      addBoxT(concreteBatch, x0, x1, top, top + ph, z1 - pt, z1, pc, 4);
      addBoxT(concreteBatch, x0, x1, top, top + ph, z0, z0 + pt, pc, 4);
      addBoxT(concreteBatch, x0, x0 + pt, top, top + ph, z0 + pt, z1 - pt, pc, 4);
      addBoxT(concreteBatch, x1 - pt, x1, top, top + ph, z0 + pt, z1 - pt, pc, 4);
      // row of HVAC condensers on the roof (prominent lower right)
      addRoofUnitsOn(25.8, 45.4, -40.9, -20.8, top, 24, 88112, top + 0.02, 1.28);
      // large stair penthouse / plant room
      addBoxT(concreteBatch, 37.5, 42.8, top, top + 3.0, -38.5, -33.0, [0.46, 0.52, 0.6], 4);
      addBoxT(roofBatch, 37.35, 42.95, top + 3.0, top + 3.15, -38.65, -32.85, [0.32, 0.38, 0.46], 4);
      // ductwork
      var ductCol = [0.42, 0.48, 0.55];
      addBoxT(metalBatch, 27.5, 36.4, top + 0.4, top + 0.72, -31.0, -30.2, ductCol, 0);
      addBoxT(metalBatch, 35.6, 36.4, top + 0.4, top + 0.72, -34.6, -30.2, ductCol, 0);
      addBoxT(metalBatch, 30.4, 31.1, top + 0.4, top + 0.72, -39.0, -31.0, ductCol, 0);
      // exhaust stacks
      for (var i = 0; i < 3; i++) {
        addCyl(metalBatch, 43.6, top, -27.0 - i * 2.2, 0.17, 0.14, 1.25 + i * 0.15, 8, [0.36, 0.42, 0.48], false, false);
      }
      // metal railing along roof edge
      for (var rxi = 0; rxi <= 9; rxi++) {
        var rx = 27.0 + rxi * 2.1;
        addBeam(metalBatch, [rx, top + 0.9, z1 - 0.25], [rx, top + 1.95, z1 - 0.25], 0.025, [0.32, 0.38, 0.45]);
      }
      addBeam(metalBatch, [27.0, top + 1.95, z1 - 0.25], [45.8, top + 1.95, z1 - 0.25], 0.035, [0.42, 0.48, 0.56]);
      addBeam(metalBatch, [27.0, top + 1.45, z1 - 0.25], [45.8, top + 1.45, z1 - 0.25], 0.025, [0.35, 0.41, 0.48]);
    })();

    // -------------------------------------------------- Special: R1百货
    (function buildR1() {
      var cx = 41.0, cd = 76.39, radius = 12.0;
      var r1Mat = new T.MeshBasicMaterial({ map: r1FacadeTex, vertexColors: true });
      var r1Batch = new Batch(true, true);
      var H_TOP = 31.0;
      var thetaStart = -78 * PI / 180, thetaEnd = 18 * PI / 180;
      var segs = 26;
      for (var i = 0; i < segs; i++) {
        var t0 = thetaStart + (i / segs) * (thetaEnd - thetaStart);
        var t1 = thetaStart + ((i + 1) / segs) * (thetaEnd - thetaStart);
        // cylinder curve: X = cx + r sin(theta), D = cd - r cos(theta) => local z = -D = -cd + r cos(theta)
        var p0x = cx + radius * Math.sin(t0), p0z = -cd + radius * Math.cos(t0);
        var p1x = cx + radius * Math.sin(t1), p1z = -cd + radius * Math.cos(t1);
        // outward normal points (sin t, cos t in z)?? At theta=-30, sin=-.5 => x side left, z component cos=.866 => local z = -76 + 10.4 = -66 toward camera (positive z direction). Yes outward normal (sin t, 0, cos t).
        // Winding: viewed from front (outside), left-to-right orientation; since using FrontSide, choose order that yields outward normal.
        // p0 (smaller theta) is to the right? at theta -78 vs 18: sin increases, X increases; z decreases toward +18. Order p1 (higher theta) as bottom-left? Let's derive with cross: quad (p1 bottom, p0 bottom, p0 top, p1 top): e1=p0-p1 tangent(-dt), e2=up; tangent at theta: d/dtheta(sin,cos)=(cos,-sin); at -30=(.866,.5)?? For theta increasing, x increases, z(cos) decreases? cos derivative -sin, at -30 sin negative => dz/dtheta positive? Wait z local = -cd + r cosθ; derivative -r sinθ = +0.5r at -30, so as theta increases, x increases and z increases? At theta=-78: x=cx-11.7, z=-76+2.5=-73.9; at theta=18: x=cx+3.7, z=-76+11.4=-65.0. So theta increase moves right and toward camera (+z). The outward radial direction = (sinθ, 0, cosθ) = (-.5,0,.866) at -30 => left and toward camera. The arc faces left/camera. Tangent t=(-dt direction?) Let's just set material side DoubleSide for r1? Better use DoubleSide to avoid orientation bug; cost minimal for one curved facade. We'll define r1Mat side DoubleSide. Use order (p0b,p1b,p1t,p0t).
        var a = [p0x, 0, p0z], b = [p1x, 0, p1z], c = [p1x, H_TOP, p1z], d = [p0x, H_TOP, p0z];
        var u0 = (i / segs), u1 = ((i + 1) / segs);
        // flip u so that screen reads left-to-right naturally? use u0->u1
        r1Batch.quad(a, b, c, d, [u0, 0], [u1, 0], [u1, 1], [u0, 1], [1, 1, 1]);
      }
      r1Batch._mat = new T.MeshBasicMaterial({ map: r1FacadeTex, vertexColors: true, side: T.DoubleSide, color: new T.Color(0.8, 0.84, 0.92) });
      cityCustomBatches.push([r1Batch, r1Batch._mat, true]);
      // closed body behind the curved front
      var bx0 = 29.3, bx1 = 51.6, bd0 = 65.2, bd1 = 88.2, bz0 = -bd1, bz1 = -bd0;
      facadeBatches[3].quad([bx1, 0, bz1], [bx0, 0, bz1], [bx0, H_TOP, bz1], [bx1, H_TOP, bz1],
        [0, 0], [22.3 / 12.8, 0], [22.3 / 12.8, 2.28], [0, 2.28], [0.86, 0.92, 1.0]);
      facadeBatches[3].quad([bx1, 0, bz0], [bx1, 0, bz1], [bx1, H_TOP, bz1], [bx1, H_TOP, bz0],
        [0, 0], [23 / 12.8, 0], [23 / 12.8, 2.28], [0, 2.28], [0.78, 0.84, 0.94]);
      facadeBatches[3].quad([bx0, 0, bz0], [bx0, 0, bz1], [bx0, H_TOP, bz1], [bx0, H_TOP, bz0],
        [0, 0], [23 / 12.8, 0], [23 / 12.8, 2.28], [0, 2.28], [0.6, 0.66, 0.76]);
      // roof
      var roofX0 = 29.0, roofX1 = 52.0, roofD0 = 64.2, roofD1 = 88.4;
      roofBatch.quad([roofX0, H_TOP, -roofD0], [roofX1, H_TOP, -roofD0], [roofX1, H_TOP, -roofD1], [roofX0, H_TOP, -roofD1],
        [0, 0], [6, 0], [6, 6], [0, 6], [0.70, 0.76, 0.86]);
      // parapet simple boxes around rect
      var pc = [0.58, 0.65, 0.75], ph = 1.1, pt = 0.22;
      addBoxT(concreteBatch, roofX0, roofX1, H_TOP, H_TOP + ph, -roofD0 - pt, -roofD0, pc, 4);
      addBoxT(concreteBatch, roofX0, roofX1, H_TOP, H_TOP + ph, -roofD1, -roofD1 + pt, pc, 4);
      addBoxT(concreteBatch, roofX0, roofX0 + pt, H_TOP, H_TOP + ph, -roofD1 + pt, -roofD0 - pt, pc, 4);
      addBoxT(concreteBatch, roofX1 - pt, roofX1, H_TOP, H_TOP + ph, -roofD1 + pt, -roofD0 - pt, pc, 4);
      // rooftop machinery
      addRoofUnitsOn(31, 50, -87, -68, H_TOP, 8, 91731, H_TOP + 0.02);
      addBoxT(concreteBatch, 39, 45.5, H_TOP, H_TOP + 3.6, -80.5, -74.5, [0.45, 0.52, 0.6], 4);
      addBoxT(concreteBatch, 46, 49, H_TOP, H_TOP + 2.8, -70.5, -68.5, [0.42, 0.48, 0.56], 4);

      // Curved LED screen surface
      var scrSpan0 = -76 * PI / 180, scrSpan1 = 12 * PI / 180;
      var scrR = radius + 0.22, scrCenterH = 24.2, scrH = 8.8;
      var scrBatch = new Batch(true, false);
      var scrSegs = 34;
      for (var s = 0; s < scrSegs; s++) {
        var t0s = scrSpan0 + (s / scrSegs) * (scrSpan1 - scrSpan0);
        var t1s = scrSpan0 + ((s + 1) / scrSegs) * (scrSpan1 - scrSpan0);
        var x0s = cx + scrR * Math.sin(t0s), z0s = -cd + scrR * Math.cos(t0s);
        var x1s = cx + scrR * Math.sin(t1s), z1s = -cd + scrR * Math.cos(t1s);
        var yb = scrCenterH - scrH / 2, yt = scrCenterH + scrH / 2;
        scrBatch.quad([x0s, yb, z0s], [x1s, yb, z1s], [x1s, yt, z1s], [x0s, yt, z0s],
          [s / scrSegs, 0], [(s + 1) / scrSegs, 0], [(s + 1) / scrSegs, 1], [s / scrSegs, 1], [1, 1, 1]);
      }
      var scrUniforms = { uTime: { value: 0 }, uAspect: { value: 1 } };
      var screenMat = new T.ShaderMaterial({
        uniforms: scrUniforms,
        side: T.DoubleSide,
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: [
          'precision highp float;',
          'varying vec2 vUv;',
          'uniform float uTime;',
          'void main(){',
          '  vec2 uv=vUv;',
          '  float t=uTime*0.11;',
          '  vec2 gp=uv*vec2(150.0,44.0);',
          '  vec2 gf=fract(gp)-0.5;',
          '  float dotMask=smoothstep(0.5,0.3,length(gf));',
          '  float seamU=smoothstep(0.486,0.498,abs(fract(uv.x*7.0)-0.5));',
          '  float seamV=smoothstep(0.476,0.497,abs(fract(uv.y*2.0)-0.5));',
          '  float seam=max(seamU,seamV);',
          '  vec3 col=vec3(0.0035,0.008,0.022);',
          '  col+=vec3(0.006,0.022,0.05)*(0.5+0.5*sin(uv.x*3.0+t*0.4));',
          '  // flowing silk filaments: cyan -> violet -> pink, dark space between',
          '  for(int i=0;i<4;i++){',
          '    float fi=float(i);',
          '    float ph=fi*1.27;',
          '    float yc=0.49+0.185*sin(uv.x*(2.75+fi*0.86)+t*(0.55+fi*0.12)+ph);',
          '    float d=abs(uv.y-yc);',
          '    float w=0.010+0.005*sin(uv.x*(6.0+fi)+ph);',
          '    float core=exp(-d*d/(w*w));',
          '    float glow=exp(-d*34.0)*0.13;',
          '    float hump=0.5+0.5*sin(uv.x*(4.6+fi*0.9)+t*0.7+ph*1.9);',
          '    hump=smoothstep(0.22,1.0,hump);',
          '    vec3 cA=vec3(0.07,0.62,1.45), cB=vec3(1.4,0.16,0.92), cC=vec3(0.62,0.28,1.35);',
          '    vec3 c=mix(cA,cC,smoothstep(0.0,0.5,uv.x));',
          '    c=mix(c,cB,smoothstep(0.42,1.0,uv.x));',
          '    col+=c*(core*(0.42+hump*1.15)+glow*(0.16+hump*0.34));',
          '    // fine companion thread',
          '    float yc2=yc+0.035*sin(uv.x*14.0+t*1.3+ph*2.2);',
          '    float d2=abs(uv.y-yc2);',
          '    col+=c*exp(-d2*d2/(w*w*0.34))*0.44*hump;',
          '  }',
          '  vec2 p1=vec2(0.36+0.03*sin(t*1.1),0.50+0.055*sin(t*0.9+1.2));',
          '  float d1=length((uv-p1)*vec2(1.0,1.7));',
          '  col+=vec3(0.65,1.05,1.7)*exp(-d1*d1*120.0)*1.35;',
          '  vec2 p2=vec2(0.72+0.03*cos(t*0.8),0.53+0.05*sin(t*1.05));',
          '  float d2n=length((uv-p2)*vec2(1.0,1.7));',
          '  col+=vec3(1.55,0.45,1.12)*exp(-d2n*d2n*110.0)*1.05;',
          '  col*=0.88+0.14*sin(uv.y*3.14159);',
          '  col*=mix(0.4,1.0,dotMask);',
          '  col*=1.0-0.88*seam;',
          '  col*=smoothstep(0.0,0.022,uv.x)*smoothstep(1.0,0.978,uv.x);',
          '  col*=smoothstep(0.0,0.035,uv.y)*smoothstep(1.0,0.965,uv.y);',
          '  gl_FragColor=vec4(col,1.0);',
          '}'
        ].join('\n')
      });
      var scrMesh = new T.Mesh(scrBatch.geometry(), screenMat);
      scrMesh.name = 'r1-led-screen';
      scrMesh.layers.enable(1);
      scrMesh.userData.liveAd = true;
      root.add(scrMesh);
      // frame / bezel around curved screen
      for (var f = 0; f < 18; f++) {
        var tf = scrSpan0 + (f / 17) * (scrSpan1 - scrSpan0);
        var fx = cx + (scrR + 0.04) * Math.sin(tf), fz = -cd + (scrR + 0.04) * Math.cos(tf);
        // vertical ribs (equipment/mullions)
        addBeam(metalBatch, [fx, scrCenterH - scrH / 2 - 0.2, fz], [fx, scrCenterH + scrH / 2 + 0.2, fz], 0.055, [0.07, 0.09, 0.12]);
      }
      // top/bottom curved frames
      var frameSegs = 22;
      for (var k = 0; k < frameSegs; k++) {
        var fa0 = scrSpan0 + (k / frameSegs) * (scrSpan1 - scrSpan0), fa1 = scrSpan0 + ((k + 1) / frameSegs) * (scrSpan1 - scrSpan0);
        var ax = cx + (scrR + 0.12) * Math.sin(fa0), az = -cd + (scrR + 0.12) * Math.cos(fa0);
        var bx2 = cx + (scrR + 0.12) * Math.sin(fa1), bz2 = -cd + (scrR + 0.12) * Math.cos(fa1);
        addBeam(metalBatch, [ax, scrCenterH + scrH / 2 + 0.14, az], [bx2, scrCenterH + scrH / 2 + 0.14, bz2], 0.12, [0.08, 0.1, 0.13]);
        addBeam(metalBatch, [ax, scrCenterH - scrH / 2 - 0.14, az], [bx2, scrCenterH - scrH / 2 - 0.14, bz2], 0.11, [0.08, 0.1, 0.13]);
        // maintenance walkway below
        addBeam(metalBatch, [ax, scrCenterH - scrH / 2 - 0.42, az], [bx2, scrCenterH - scrH / 2 - 0.42, bz2], 0.07, [0.14, 0.17, 0.21]);
      }
      // right-edge vertical signs next to screen: 電気 (white) and 喫茶 (warm)
      var signDianqi = new T.MeshBasicMaterial({ map: makeNightSignTex('電気', '#e8edf2', '#10202e', '#ffb35c', true), color: new T.Color(1.12, 1.06, 0.94) });
      var s1 = new T.Mesh(new T.PlaneGeometry(1.25, 3.75), signDianqi);
      s1.position.set(45.0, 26.0, -63.6); s1.rotation.y = -0.616;
      root.add(s1); s1.layers.enable(1);
      addBoxRot(metalBatch, 45.0, 26.0, -63.72, -0.616, 1.34, 3.85, 0.16, [0.1, 0.12, 0.15]);
      var signKissa = new T.MeshBasicMaterial({ map: makeNightSignTex('喫茶', '#ffe7c2', '#4b2411', '#ffb256', true), color: new T.Color(1.1, 1.0, 0.84) });
      var s2 = new T.Mesh(new T.PlaneGeometry(1.15, 3.3), signKissa);
      s2.position.set(45.2, 20.7, -62.6); s2.rotation.y = -0.626;
      root.add(s2); s2.layers.enable(1);
      addBoxRot(metalBatch, 45.2, 20.7, -62.72, -0.626, 1.24, 3.4, 0.16, [0.1, 0.12, 0.15]);

      ctx._screenUniforms = scrUniforms;
    })();

    // ---------------------------------------- Special: R2 bridge head tower
    (function buildBridge() {
      // narrow tower where the glass bridge lands
      addBuilding(12.6, 17.8, 83.4, 88.8, { floors: 3, variant: 2, street: ['xn'], seed: 77121, roofUnits: 2, sign: false });
      // glass skybridge P01: X -1.4..13.3, D 84.4..87.6, floor H 6.85..7.2, top 10.3..10.55
      var bx0 = -1.4, bx1 = 13.3, bd0 = 84.4, bd1 = 87.6;
      var bz0 = -bd1, bz1 = -bd0;
      var floorY = 6.85, topY = 10.55;
      // floor slab and roof slab
      addBoxT(concreteBatch, bx0, bx1, floorY - 0.35, floorY, bz0, bz1, [0.4, 0.46, 0.54], 4);
      addBoxT(metalBatch, bx0 - 0.15, bx1 + 0.15, topY - 0.22, topY, bz0 - 0.15, bz1 + 0.15, [0.24, 0.29, 0.35], [0.4, 0.46, 0.54]);
      // side frames + mullions
      var mullN = 14;
      for (var i = 0; i <= mullN; i++) {
        var mx = bx0 + (i / mullN) * (bx1 - bx0);
        [bz0, bz1].forEach(function (z) {
          addBeam(metalBatch, [mx, floorY, z], [mx, topY - 0.2, z], 0.05, [0.1, 0.13, 0.17]);
        });
      }
      // horizontal beams + handrails
      [bz0, bz1].forEach(function (z) {
        addBeam(metalBatch, [bx0, floorY + 0.95, z], [bx1, floorY + 0.95, z], 0.035, [0.14, 0.18, 0.22]);
        addBeam(metalBatch, [bx0, topY - 0.2, z], [bx1, topY - 0.2, z], 0.04, [0.12, 0.15, 0.2]);
      });
      // glass walls (transparent blue)
      var glassMat = new T.MeshBasicMaterial({ color: 0xa6d8d2, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false });
      var glassGeoBatch = new Batch(false, false);
      glassGeoBatch.quad([bx0, floorY, bz1], [bx1, floorY, bz1], [bx1, topY - 0.2, bz1], [bx0, topY - 0.2, bz1], null, null, null, null, [1, 1, 1]);
      glassGeoBatch.quad([bx1, floorY, bz0], [bx0, floorY, bz0], [bx0, topY - 0.2, bz0], [bx1, topY - 0.2, bz0], null, null, null, null, [1, 1, 1]);
      var gmesh = new T.Mesh(glassGeoBatch.geometry(), glassMat);
      gmesh.name = 'skybridge-glass'; gmesh.renderOrder = 1;
      root.add(gmesh); gmesh.layers.enable(1);
      // warm interior ceiling light strips, floor glow and silhouettes
      addBoxT(emissiveBatch, bx0 + 0.4, bx1 - 0.4, topY - 0.42, topY - 0.34, -86.55, -86.1, [1.75, 1.44, 0.88], 0);
      addBoxT(emissiveBatch, bx0 + 0.4, bx1 - 0.4, topY - 0.42, topY - 0.34, -85.9, -85.45, [1.6, 1.32, 0.82], 0);
      addBoxT(emissiveBatch, bx0 + 0.4, bx1 - 0.4, floorY + 0.03, floorY + 0.09, -86.45, -85.55, [0.72, 0.52, 0.26], 0);
      // warm interior panels on the back glass to suggest a lit corridor
      addBoxT(emissiveBatch, bx0 + 0.8, bx1 - 0.8, floorY + 0.55, floorY + 0.62, -85.72, -85.68, [1.05, 0.8, 0.46], 0);
      // support columns at both ends & cross bracing
      [[bx0 + 0.4, bz1 - 0.2], [bx0 + 0.4, bz0 + 0.2], [bx1 - 0.4, bz1 - 0.2], [bx1 - 0.4, bz0 + 0.2]].forEach(function (p) {
        addBoxN(metalBatch, p[0] - 0.18, p[0] + 0.18, floorY - 0.35, topY, p[1] - 0.18, p[1] + 0.18, [0.16, 0.19, 0.23]);
      });
      // a few interior figures
      for (var p = 0; p < 4; p++) {
        var px = bx0 + 2.5 + p * 3.1;
        addBoxN(metalBatch, px - 0.22, px + 0.22, floorY + 0.02, floorY + 0.95, -86.2 + (p % 2) * 0.8, -85.8 + (p % 2) * 0.8, [0.09, 0.1, 0.13]);
        addCyl(metalBatch, px, floorY + 0.95, -86.0 + (p % 2) * 0.8, 0.16, 0.16, 0.32, 8, [0.12, 0.13, 0.16], true, false);
      }
    })();

    // Full-height building left of the bridge (L2 start) and render lots around are generated.

    // ---------------------------------------------------- Street furniture / signs
    (function buildStreetAndSigns() {
      // Prominent vertical signs placed along the avenue
      function addProminentSign(cell, X, H, D, w, h, ry) {
        addSignQuad(cell, X, H, -D, w, h, ry, 1.08);
      }
      // White 電気 sign on left side of avenue around D=82
      addProminentSign(1, -1.0, 17.8, 82.5, 0.78, 2.75, 0.18);
      // Cafe adjacent signs
      addProminentSign(2, -5.2, 11.2, 65.5, 0.6, 2.05, 0.15);
      addProminentSign(8, -6.4, 14.8, 71.0, 0.62, 2.2, 0.12);
      // Right side between street and rail / plus R2 signs
      addProminentSign(0, 10.4, 10.6, 70.5, 0.64, 2.3, -0.22);
      addProminentSign(4, 11.3, 14.4, 78.5, 0.62, 2.1, -0.25);
      addProminentSign(14, 12.8, 12.2, 92.3, 0.6, 2.0, -0.28);
      // extra prominent avenue signs for canyon depth
      var avenueSigns = [
        [2, -4.1, 9.6, 60.5, 0.91, 2.9, 0.16], [6, -3.4, 13.8, 66.5, 0.94, 3.4, 0.12],
        [4, -2.7, 8.2, 72.5, 0.91, 2.8, 0.18], [8, -2.2, 16.2, 79.5, 0.98, 3.5, 0.14],
        [13, -1.6, 10.8, 87.0, 0.88, 2.9, 0.2], [12, -1.2, 18.6, 94.0, 0.88, 3.3, 0.16],
        [9, 11.2, 8.8, 67.5, 0.91, 2.9, -0.2], [5, 12.2, 12.6, 74.5, 0.94, 3.3, -0.18],
        [13, 13.2, 9.2, 78.0, 0.88, 2.8, -0.22], [7, 14.0, 14.2, 93.0, 0.91, 3.0, -0.24],
        [3, 15.0, 19.0, 101.0, 0.91, 3.4, -0.26], [1, -2.6, 13.5, 104.0, 0.86, 3.0, 0.18],
        [10, 9.8, 6.6, 63.5, 0.83, 2.5, -0.16], [11, -3.2, 6.8, 56.2, 0.83, 2.6, 0.2]
      ];
      avenueSigns.forEach(function (a) { addProminentSign(a[0], a[1], a[2], a[3], a[4], a[5], a[6]); });

      // deep avenue signs (smaller, mostly facing camera)
      var deep = [
        [3, -2.4, 20.5, 96, 0.6, 2.3, 0.16], [5, -2.0, 15.0, 103, 0.58, 2.2, 0.18],
        [6, 2.0, 22.0, 112, 0.62, 2.5, 0.05], [7, -3.6, 13.2, 89, 0.58, 2.1, 0.22],
        [9, 15.5, 17.5, 99, 0.6, 2.3, -0.3], [10, -2.8, 17.6, 109, 0.58, 2.4, 0.22],
        [11, 16.5, 20.0, 108, 0.6, 2.2, -0.32], [12, -3.0, 14.2, 100, 0.55, 2.0, 0.2],
        [13, 14.8, 13.6, 92, 0.55, 2.0, -0.3]
      ];
      deep.forEach(function (a) { addProminentSign(a[0], a[1], a[2], a[3], a[4], a[5], a[6]); });

      // Street lamps + traffic signals (metal geometry + emissive heads)
      function streetLamp(X, D, side, warm) {
        var z = -D;
        addCyl(metalBatch, X, 0.0, z, 0.11, 0.08, 6.4, 8, [0.18, 0.22, 0.26], true, false);
        // arm toward street
        var armX = X - side * 1.1;
        addBeam(metalBatch, [X, 6.3, z], [armX, 6.55, z], 0.055, [0.2, 0.24, 0.28]);
        addBoxN(metalBatch, armX - 0.28, armX + 0.28, 6.42, 6.58, z - 0.12, z + 0.12, [0.22, 0.25, 0.28]);
        var c = warm ? [1.75, 1.25, 0.62] : [0.72, 1.15, 1.42];
        addBoxN(emissiveBatch, armX - 0.2, armX + 0.2, 6.38, 6.43, z - 0.09, z + 0.09, c);
        return [armX, 6.35, z, c];
      }
      var lampPositions = [];
      for (var d = 22; d <= 128; d += 13.5) {
        if (d > 40 && d < 62) continue;
        var side = (Math.round(d / 13.5) % 2) ? 1 : -1;
        var lx = L.mainX(d) + side * 6.5;
        lampPositions.push(streetLamp(lx, d, side, (Math.round(d / 13.5) % 3) !== 0));
      }
      // cross street lamps
      [-10, 16, -30, 34, -52, 56].forEach(function (x, i) {
        addCyl(metalBatch, x, 0, -56.9, 0.1, 0.075, 6.2, 8, [0.18, 0.22, 0.26], true, false);
        addBeam(metalBatch, [x, 6.1, -56.9], [x, 6.35, -56.0], 0.05, [0.2, 0.24, 0.28]);
        addBoxN(emissiveBatch, x - 0.19, x + 0.19, 6.28, 6.33, -56.2, -55.85, [1.55, 1.12, 0.56]);
        lampPositions.push([x, 6.25, -56.0, [1.55, 1.12, 0.56]]);
      });
      // four corner signal poles with 3-lamp heads (green/red)
      var corners = [[-3.4, 43.8, 1, 1], [7.8, 43.8, -1, 1], [-3.4, 56.4, 1, -1], [7.8, 56.4, -1, -1]];
      corners.forEach(function (c, idx) {
        var sx = c[0], sd = c[1], z = -sd;
        addCyl(metalBatch, sx, 0.13, z, 0.075, 0.065, 4.3, 8, [0.18, 0.2, 0.23], true, false);
        var armX = sx + c[2] * 2.4;
        addBeam(metalBatch, [sx, 4.15, z], [armX, 4.2, z], 0.045, [0.17, 0.2, 0.23]);
        // horizontal signal head
        addBoxN(metalBatch, armX - 0.28, armX + 0.28, 3.95, 4.15, z - 0.11, z + 0.11, [0.09, 0.11, 0.14]);
        var signalCol = idx < 2 ? [0.15, 1.6, 0.95] : [1.75, 0.14, 0.1];
        addBoxN(emissiveBatch, armX - 0.2, armX + 0.2, 3.99, 4.11, z + 0.115, z + 0.135, signalCol);
        // pedestrian signal lower
        addBoxN(metalBatch, sx - 0.14, sx + 0.14, 2.55, 2.98, z - 0.12, z + 0.12, [0.09, 0.11, 0.14]);
        addBoxN(emissiveBatch, sx - 0.1, sx + 0.1, 2.75, 2.92, z + 0.125, z + 0.14, c[3] > 0 ? [1.9, 0.22, 0.12] : [0.15, 1.55, 0.9]);
      });
      // overhead street sign gantry? (skip clutter)

      // Steam vents on roofs / street (static visible plumes as additive points done later)

      // Street trees along both sidewalks (silhouette clusters)
      function blob(B, cx, cy, cz, rx, ry, rz, col, segs, rings) {
        segs = segs || 7; rings = rings || 4;
        for (var j = 0; j < rings; j++) {
          var p0 = -PI / 2 + (j / rings) * PI, p1 = -PI / 2 + ((j + 1) / rings) * PI;
          var y0 = Math.sin(p0) * ry, r0 = Math.cos(p0);
          var y1 = Math.sin(p1) * ry, r1 = Math.cos(p1);
          for (var i = 0; i < segs; i++) {
            var a0 = (i / segs) * PI * 2, a1 = ((i + 1) / segs) * PI * 2;
            // random-ish vertex jitter for leafy silhouette
            var jit = 0.86 + 0.26 * Math.sin(i * 3.7 + j * 5.1 + cx * 0.7);
            var xa0 = cx + rx * r0 * jit * Math.cos(a0), za0 = cz + rz * r0 * jit * Math.sin(a0);
            var xa1 = cx + rx * r0 * jit * Math.cos(a1), za1 = cz + rz * r0 * jit * Math.sin(a1);
            var xb0 = cx + rx * r1 * jit * Math.cos(a0), zb0 = cz + rz * r1 * jit * Math.sin(a0);
            var xb1 = cx + rx * r1 * jit * Math.cos(a1), zb1 = cz + rz * r1 * jit * Math.sin(a1);
            var shade = 0.55 + 0.45 * Math.max(0, Math.sin((a0 + a1) / 2 - 0.5)) * (0.6 + 0.4 * (j / rings));
            var c = [col[0] * shade, col[1] * shade, col[2] * shade];
            if (r0 > 1e-4 && r1 > 1e-4) {
              B.quad([xa0, cy + y0, za0], [xb0, cy + y1, zb0], [xb1, cy + y1, zb1], [xa1, cy + y0, za1], null, null, null, null, c);
            } else if (r1 > 1e-4) {
              B.tri([cx, cy + y0, cz], [xb0, cy + y1, zb0], [xb1, cy + y1, zb1], null, null, null, c);
            } else {
              B.tri([cx, cy + y1, cz], [xa1, cy + y0, za1], [xa0, cy + y0, za0], null, null, null, c);
            }
          }
        }
      }
      function tree(X, D, scale) {
        var z = -D;
        scale = scale || 1;
        addCyl(treeBatch, X, 0.13, z, 0.085 * scale, 0.06 * scale, 2.7 * scale, 6, [0.022, 0.018, 0.013], false, false);
        // dark leafy cloud made of overlapping low-poly blobs
        blob(treeBatch, X, 3.35 * scale, z, 1.35 * scale, 1.05 * scale, 1.25 * scale, [0.02, 0.055, 0.027], 8, 4);
        blob(treeBatch, X - 0.65 * scale, 3.0 * scale, z + 0.25 * scale, 0.95 * scale, 0.8 * scale, 0.9 * scale, [0.017, 0.045, 0.023], 7, 4);
        blob(treeBatch, X + 0.6 * scale, 3.55 * scale, z - 0.25 * scale, 0.9 * scale, 0.75 * scale, 0.85 * scale, [0.026, 0.066, 0.032], 7, 4);
        blob(treeBatch, X + 0.1 * scale, 4.2 * scale, z + 0.1 * scale, 0.8 * scale, 0.7 * scale, 0.78 * scale, [0.029, 0.072, 0.035], 7, 3);
      }
      for (var td = 20; td <= 128; td += 8.4) {
        if (td > 38 && td < 62) continue;
        if (td > 80 && td < 90) continue;
        var tsideL = L.mainX(td) - 6.4, tsideR = L.mainX(td) + 6.4;
        if (td > 62 && td < 74) { /* keep cafe frontage readable */ } else tree(tsideL, td, 1.05 + ((td * 7) % 5) * 0.07);
        if (!(td > 58 && td < 66)) tree(tsideR, td + 3.3, 1.0 + ((td * 3) % 4) * 0.08);
      }
      [-18, -34, 22, 36, -48, 50].forEach(function (tx, i) {
        if (tx > 8 && tx < 16 && i === 2) return;
        tree(tx, i < 2 ? 41.4 : 58.6, 0.8 + (i % 3) * 0.08);
      });

      // Save lamp glow list for glow points
      ctx._cityLampPositions = lampPositions;
    })();

    // --------------------------------------------------- S01 orange tower
    (function buildOrangeTower() {
      var tx = 48, td = 135, z = -td;
      var baseH = 25.5, topH = 44.8;
      var orange = [1.3, 0.42, 0.11];
      var legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      function halfAt(h) {
        var t = clamp((h - baseH) / (topH - baseH), 0, 1);
        return 2.35 * Math.pow(1 - t, 0.86) + 0.42;
      }
      for (var l = 0; l < 4; l++) {
        var sx = legs[l][0], sz = legs[l][1];
        var prev = null;
        for (var h = baseH; h <= topH + 0.01; h += 2.0) {
          var hw = halfAt(h);
          var p = [tx + sx * hw, h, z + sz * hw];
          if (prev) addBeam(emissiveBatch, prev, p, 0.05, orange);
          prev = p;
        }
      }
      for (var h2 = baseH; h2 < topH - 0.5; h2 += 2.0) {
        var hw2 = halfAt(h2);
        var c1 = [tx - hw2, h2, z - hw2], c2 = [tx + hw2, h2, z - hw2], c3 = [tx + hw2, h2, z + hw2], c4 = [tx - hw2, h2, z + hw2];
        addBeam(emissiveBatch, c1, c2, 0.032, mulC(orange, 0.85));
        addBeam(emissiveBatch, c2, c3, 0.032, mulC(orange, 0.85));
        addBeam(emissiveBatch, c3, c4, 0.032, mulC(orange, 0.85));
        addBeam(emissiveBatch, c4, c1, 0.032, mulC(orange, 0.85));
        var hwNext = halfAt(min(topH, h2 + 2.0));
        var n1 = [tx - hwNext, h2 + 2.0, z - hwNext], n2 = [tx + hwNext, h2 + 2.0, z - hwNext], n3 = [tx + hwNext, h2 + 2.0, z + hwNext], n4 = [tx - hwNext, h2 + 2.0, z + hwNext];
        addBeam(emissiveBatch, c1, n2, 0.02, mulC(orange, 0.7));
        addBeam(emissiveBatch, c2, n1, 0.02, mulC(orange, 0.7));
        addBeam(emissiveBatch, c2, n3, 0.02, mulC(orange, 0.7));
        addBeam(emissiveBatch, c3, n2, 0.02, mulC(orange, 0.7));
        addBeam(emissiveBatch, c3, n4, 0.02, mulC(orange, 0.7));
        addBeam(emissiveBatch, c4, n3, 0.02, mulC(orange, 0.7));
        addBeam(emissiveBatch, c1, n4, 0.02, mulC(orange, 0.7));
        addBeam(emissiveBatch, c4, n1, 0.02, mulC(orange, 0.7));
      }
      function deck(y, half, color) {
        addCyl(emissiveBatch, tx, y, z, half, half, 0.85, 8, color, true, false);
        addCyl(emissiveBatch, tx, y + 0.85, z, half * 0.92, half * 0.48, 0.5, 8, mulC(color, 0.9), true, false);
      }
      deck(38.2, 1.95, [1.55, 0.6, 0.18]);
      deck(41.4, 1.3, [1.7, 0.68, 0.22]);
      addCyl(emissiveBatch, tx, topH, z, 0.13, 0.05, 0.9, 6, mulC(orange, 1.2), true, false);
      addBoxN(emissiveBatch, tx - 0.1, tx + 0.1, topH + 0.8, topH + 1.05, z - 0.1, z + 0.1, [3.0, 0.14, 0.09]);
      beaconPositions.push([tx, topH + 0.92, z]);
      ctx._towerTip = [tx, topH + 0.5, z];
    })();

    // ----------------------------------------------- Distant skyline F
    (function buildFarSkyline() {
      // Far towers use the existing procedural facade material from CyberRoomDistant / skyGlass if present.
      var farBatchA = new Batch(true, true);
      var farBatchB = new Batch(true, true);
      var farTexA = makeFacade(7001, { wall: '#28364b', style: 'tall', lit: 0.44, frame: '#0c131d', mullion: '#070c13', warm: 0.52 });
      var farTexB = makeFacade(7002, { wall: '#223044', style: 'ribbon', lit: 0.41, frame: '#0a111a', mullion: '#060a10', warm: 0.6 });
      var rng = mulberry(24680);
      var towers = [];
      // background skyline rows behind the inner city
      for (var row = 0; row < 4; row++) {
        var baseD = 140 + row * 15;
        for (var x = -105; x <= 125; x += 5.5 + rng() * 4.0) {
          var w = 3.8 + rng() * 4.5, dep = 4.5 + rng() * 4.0;
          var hgt = 27 + rng() * 15 + row * 4;
          if (row <= 1 && x > 38 && x < 58) { hgt = 20 + rng() * 6; } // keep the orange tower silhouette readable
          var d0 = baseD + (rng() - 0.5) * 5;
          towers.push({ x: x, d: d0, w: w, dep: dep, h: hgt, style: (rng() < 0.5 ? 0 : 1), seed: (rng() * 1e6) | 0 });
        }
      }
      // side towers around the flanks and behind for 360° orbit
      var flanks = [
        [-70, 30, 11, 11, 38], [-82, 52, 12, 12, 44], [-66, 78, 10, 10, 34], [-86, 100, 13, 12, 48],
        [-76, 124, 11, 11, 40], [80, 34, 12, 12, 38], [92, 62, 12, 13, 46], [86, 88, 11, 11, 36],
        [96, 112, 12, 12, 42], [72, 128, 11, 11, 38],
        [-58, -24, 12, 12, 40], [-38, -30, 10, 10, 30], [34, -28, 11, 11, 36], [56, -18, 12, 12, 42],
        [74, -2, 11, 11, 34], [-72, 2, 11, 11, 34], [38, 150, 12, 12, 32], [70, 146, 12, 12, 36]
      ];
      flanks.forEach(function (f) {
        towers.push({ x: f[0], d: f[1], w: f[2], dep: f[3], h: f[4], style: (rng() < 0.5 ? 0 : 1), seed: (rng() * 1e6) | 0 });
      });
      towers.forEach(function (tw, idx) {
        var B = tw.style === 0 ? farBatchA : farBatchB;
        var x0 = tw.x - tw.w / 2, x1 = tw.x + tw.w / 2, d0 = tw.d - tw.dep / 2, d1 = tw.d + tw.dep / 2;
        var z0 = -d1, z1 = -d0;
        var tintV = 0.7 + rng() * 0.25;
        var tint = [tintV * 0.9, tintV * 0.98, tintV * 1.12];
        var floors = Math.max(4, Math.round(tw.h / 3.2));
        var uTop = floors / 8; // denser window grid for the far skyline
        var B2 = B;
        var off = rng() * 3;
        // +Z face
        B2.quad([x0, 0, z1], [x1, 0, z1], [x1, tw.h, z1], [x0, tw.h, z1],
          [off, 0], [off + tw.w / 6.4, 0], [off + tw.w / 6.4, uTop], [off, uTop], tint);
        B2.quad([x1, 0, z0], [x0, 0, z0], [x0, tw.h, z0], [x1, tw.h, z0],
          [off, 0], [off + tw.w / 6.4, 0], [off + tw.w / 6.4, uTop], [off, uTop], mulC(tint, 0.86));
        B2.quad([x1, 0, z1], [x1, 0, z0], [x1, tw.h, z0], [x1, tw.h, z1],
          [off, 0], [off + tw.dep / 6.4, 0], [off + tw.dep / 6.4, uTop], [off, uTop], mulC(tint, 0.96));
        B2.quad([x0, 0, z0], [x0, 0, z1], [x0, tw.h, z1], [x0, tw.h, z0],
          [off, 0], [off + tw.dep / 6.4, 0], [off + tw.dep / 6.4, uTop], [off, uTop], mulC(tint, 0.72));
      });
      // crowns & red aviation beacons
      towers.forEach(function (tw, idx) {
        if (tw.h > 33) {
          addBoxN(metalBatch, tw.x - 0.7, tw.x + 0.7, tw.h, tw.h + 1.3, -(tw.d + 0.7), -(tw.d - 0.7), [0.035, 0.045, 0.06]);
          var hh = tw.h + 2.1;
          addBeam(metalBatch, [tw.x, tw.h + 1.3, -tw.d], [tw.x, hh, -tw.d], 0.07, [0.045, 0.055, 0.07]);
          addBoxN(emissiveBatch, tw.x - 0.13, tw.x + 0.13, hh, hh + 0.22, -tw.d - 0.13, -tw.d + 0.13, [4.6, 0.05, 0.075]);
          beaconPositions.push([tw.x, hh + 0.1, -tw.d]);
        }
      });
      cityCustomBatches.push([farBatchA, new T.MeshBasicMaterial({ map: farTexA, vertexColors: true, side: T.DoubleSide, color: new T.Color(0.78, 0.84, 0.96) }), true]);
      cityCustomBatches.push([farBatchB, new T.MeshBasicMaterial({ map: farTexB, vertexColors: true, side: T.DoubleSide, color: new T.Color(0.78, 0.84, 0.96) }), true]);
    })();

    // ----------------------------------------- Finalize custom batches
    // -------------------------------------------------- Add meshes to root
    function addBatchMesh(batch, mat, name, opts) {
      if (!batch || !batch.p.length) return null;
      opts = opts || {};
      var mesh = new T.Mesh(batch.geometry(), mat);
      mesh.name = name || '';
      mesh.castShadow = false; mesh.receiveShadow = false;
      if (opts.layers !== false) mesh.layers.enable(1);
      if (opts.liveAd) mesh.userData.liveAd = true;
      if (opts.renderOrder != null) mesh.renderOrder = opts.renderOrder;
      root.add(mesh);
      return mesh;
    }

    facadeBatches.forEach(function (b, i) { addBatchMesh(b, facadeMats[i], 'city-facade-' + i); });
    addBatchMesh(roofBatch, roofMat, 'city-roofs');
    addBatchMesh(concreteBatch, concreteMat, 'city-concrete');
    addBatchMesh(roadBatch, roadMat, 'city-roads');
    addBatchMesh(tileBatch, tileMat, 'city-near-tiles');
    addBatchMesh(shopBatch, shopMat, 'city-shopfronts');
    addBatchMesh(signBatch, signMat, 'city-signs');
    addBatchMesh(markBatch, markMat, 'city-markings');
    addBatchMesh(metalBatch, metalMat, 'city-metal');
    addBatchMesh(emissiveBatch, emissiveMat, 'city-emissive');
    addBatchMesh(reflBatch, reflMat, 'city-wet-reflections', { renderOrder: 2 });
    addBatchMesh(acFrontBatch, new T.MeshBasicMaterial({ map: acFaceTex, color: new T.Color(0.82, 0.86, 0.9) }), 'city-ac-fronts');
    addBatchMesh(treeBatch, treeMat, 'city-trees');
    cityCustomBatches.forEach(function (entry, i) {
      addBatchMesh(entry[0], entry[1], 'city-custom-' + i, { layers: entry[2] !== false });
    });

    // Roof unit instanced mesh
    if (roofUnits.length) {
      // Build a unit box geometry with top face UV covering whole roof unit texture.
      var unitTex = roofUnitTex;
      var ub = new Batch(true, true);
      // top face: from y=1, z+ half to z- half
      ub.quad([-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5],
        [0, 1], [1, 1], [1, 0], [0, 0], [1, 1, 1]);
      // sides mapped to a plain gray corner of texture
      var sCol = [0.6, 0.67, 0.75], sDark = [0.36, 0.42, 0.5];
      var gv = 0.02; // sample near bottom-left gray edge? roof unit texture edges have casing border; use (0.5,0.02)? center bottom has fan; use (0.02,0.02) dark border; we'll use texture top-left corner? We'll map uv to a gray region: (0.02,0.48)..(0.06,0.52) near left border
      ub.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5], [0.02, 0.48], [0.06, 0.48], [0.06, 0.52], [0.02, 0.52], sCol);
      ub.quad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5], [0.02, 0.48], [0.06, 0.48], [0.06, 0.52], [0.02, 0.52], mulC(sCol, 0.72));
      ub.quad([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5], [0.02, 0.48], [0.06, 0.48], [0.06, 0.52], [0.02, 0.52], sCol);
      ub.quad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5], [0.02, 0.48], [0.06, 0.48], [0.06, 0.52], [0.02, 0.52], mulC(sCol, 0.78));
      var unitGeo = ub.geometry();
      var unitMesh = new T.InstancedMesh(unitGeo, new T.MeshBasicMaterial({ map: unitTex, vertexColors: true, color: new T.Color(0.62, 0.66, 0.74) }), roofUnits.length);
      var dummy = new T.Object3D();
      roofUnits.forEach(function (u, i) {
        dummy.position.set(u.x, u.y + u.sy / 2, u.z);
        dummy.rotation.set(0, u.ry, 0);
        dummy.scale.set(u.sx, u.sy, u.sz);
        dummy.updateMatrix();
        unitMesh.setMatrixAt(i, dummy.matrix);
      });
      unitMesh.name = 'city-roof-units';
      unitMesh.instanceMatrix.needsUpdate = true;
      unitMesh.layers.enable(1);
      unitMesh.frustumCulled = false;
      root.add(unitMesh);
    }

    // Vertex-colored points for aviation beacons, street lamps, tower tip and warm window glints
    (function buildGlowPoints() {
      var pts = [], cols = [];
      function pushPt(x, y, z, r, g, b) { pts.push(x, y, z); cols.push(r, g, b); }
      beaconPositions.forEach(function (p) { pushPt(p[0], p[1], p[2], 2.6, 0.12, 0.16); });
      (ctx._cityLampPositions || []).forEach(function (l) { pushPt(l[0], l[1], l[2], l[3][0] * 0.55, l[3][1] * 0.55, l[3][2] * 0.55); });
      if (ctx._towerTip) pushPt(ctx._towerTip[0], ctx._towerTip[1], ctx._towerTip[2], 2.2, 0.95, 0.32);
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      var mat = new T.PointsMaterial({
        map: glowTexture, size: 1.9, sizeAttenuation: true, vertexColors: true,
        transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.8, fog: false
      });
      var points = new T.Points(g, mat);
      points.name = 'city-glow-points';
      points.frustumCulled = false;
      points.layers.enable(1);
      root.add(points);
    })();

    // Steam plumes from a handful of real vents (one dynamic Points draw call)
    (function buildSteam() {
      var N = ctx.isCompact ? 20 : 34;
      var basePos = new Float32Array(N * 3), seeds = [];
      var emitters = [
        [-13.5, 18.9, -35.0], [-18.0, 19.0, -38.0], [30.5, 18.7, -33.0], [37.0, 19.2, -35.2],
        [-8.8, 24.9, -63.2], [12.7, 21.0, -76.8], [5.6, 18.3, -95.0]
      ];
      for (var i = 0; i < N; i++) {
        var em = emitters[i % emitters.length];
        var rnd = mulberry(300 + i);
        seeds.push({ e: em, off: rnd() * 10, speed: 0.4 + rnd() * 0.3, drift: (rnd() - 0.5) * 0.7 });
      }
      var geo = new T.BufferGeometry();
      var posAttr = new T.BufferAttribute(basePos, 3);
      posAttr.setUsage(T.DynamicDrawUsage);
      geo.setAttribute('position', posAttr);
      var mat = new T.ShaderMaterial({
        uniforms: { uTex: { value: glowTexture }, uTime: { value: 0 }, uScale: { value: 1 } },
        transparent: true, depthWrite: false, blending: T.NormalBlending,
        vertexShader: 'attribute float aAlpha; varying float vA; uniform float uScale; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=uScale*160.0/max(2.0,-mv.z); vA=aAlpha; }',
        fragmentShader: 'uniform sampler2D uTex; varying float vA; void main(){ vec4 c=texture2D(uTex,gl_PointCoord); gl_FragColor=vec4(vec3(0.48,0.58,0.7),c.a*vA*0.16); }'
      });
      // add alpha attribute
      var alphas = new Float32Array(N);
      var alphaAttr = new T.BufferAttribute(alphas, 1); alphaAttr.setUsage(T.DynamicDrawUsage);
      geo.setAttribute('aAlpha', alphaAttr);
      var points = new T.Points(geo, mat);
      points.name = 'city-steam'; points.frustumCulled = false; points.layers.enable(1);
      root.add(points);
      ctx.animateCallbacks.push(function (time, dt, st) {
        const pos = geo.attributes.position.array, al = geo.attributes.aAlpha.array;
        for (var i = 0; i < N; i++) {
          var s = seeds[i], t = (time * s.speed + s.off) % 1;
          pos[i * 3] = s.e[0] + s.drift * t * 3.2 + Math.sin(t * 6 + i) * 0.15;
          pos[i * 3 + 1] = s.e[1] + t * 3.8;
          pos[i * 3 + 2] = s.e[2] + Math.cos(t * 4.1 + i) * 0.2;
          al[i] = Math.sin(t * Math.PI) * (1 - t) * 0.85;
        }
        geo.attributes.position.needsUpdate = true;
        geo.attributes.aAlpha.needsUpdate = true;
        mat.uniforms.uTime.value = time;
      });
    })();

    // Animate R1 LED screen
    ctx.animateCallbacks.push(function (time) {
      if (ctx._screenUniforms) ctx._screenUniforms.uTime.value = time;
    });

    // Near AC front batch material and mesh must be accessible: created inside buildNearBuilding
    // -> patched through a root-level hook (see below).

    root.traverse(function (obj) {
      if (obj.isMesh) { obj.castShadow = false; obj.receiveShadow = false; }
    });
    // Make sure static city batches added before/after remain on layer 0 + 1, except live screen.
    // The mirror / cache only collect layer 1; live screen is layer 0+1 with liveAd flag.

    return { name: 'city' };
  };
})();
