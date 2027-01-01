/* Outer Tokyo skyline. One deterministic layout across cameras. */
(function () {
  'use strict';
  window.CyberRoomParts = window.CyberRoomParts || {};
  window.CyberRoomParts.ring = function ({ T, scene, skyGlass, isCompact }) {
    var C = Math.cos,
      S = Math.sin,
      PI = Math.PI,
      base = -34,
      seed = 20270101;
    var rnd = function () {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return ((seed >>> 8) & 16777215) / 16777216;
    };
    var rr = function (a, b) {
      return a + (b - a) * rnd();
    };
    var pick = function (a) {
      return a[(rnd() * a.length) | 0];
    };
    var hx = function (h) {
      var c = new T.Color(h);
      return [c.r, c.g, c.b];
    };
    var mul = function (c, m) {
      return [c[0] * m, c[1] * m, c[2] * m];
    };
    var pal = [
      0x86a8d2, 0x9cbad9, 0xafc4d8, 0x6f92be, 0x84b0b4, 0xbcc8d5, 0xd5c4a9, 0xc6a798, 0x87a6a3, 0x5678a3,
    ].map(hx);
    var trims = [0x9aa7b7, 0x7e8c9d, 0xbcb4a3, 0x5e6d7e, 0x8b9bad, 0xa4adb8].map(hx);
    var roofs = [0x232c37, 0x2e3640, 0x393938, 0x25313c, 0x322e2c].map(hx);
    var eqs = [0x4c5866, 0x5e6c79, 0x414d59, 0x697480, 0x857768, 0x39434e].map(hx);
    var neons = [0x22d8ff, 0xff3c9b, 0x39ffca, 0xffb03d, 0x8b6dff, 0xff594a].map(hx);
    var steel = hx(0x596572);
    var FP = [],
      FU = [],
      FC = [],
      FI = [],
      D = { p: [], c: [], i: [] },
      N = { p: [], c: [], i: [] },
      reds = [];
    // All stations and their mirrored views stay within four metres of the origin.
    function backFacing(ax,az,bx,bz) {
      const dx=bx-ax,dz=bz-az;
      return ax*dz-az*dx < -5*Math.hypot(dx,dz);
    }
    function fbox(cx, cz, yb, yt, w, d, yaw, u0, bay, v0, dir, rgb) {
      var cs = C(yaw),
        sn = S(yaw),
        hw = w / 2,
        hd = d / 2,
        vb = yb / 6 + v0,
        vt = yt / 6 + v0;
      var F = [
        [-hw, hd, hw, hd, w, 1],
        [hw, -hd, -hw, -hd, w, 0.72],
        [hw, hd, hw, -hd, d, 0.88],
        [-hw, -hd, -hw, hd, d, 0.8],
      ];
      for (var k = 0; k < 4; k++) {
        var f = F[k],
          ax = cx + f[0] * cs + f[1] * sn,
          az = cz - f[0] * sn + f[1] * cs,
          bx = cx + f[2] * cs + f[3] * sn,
          bz = cz - f[2] * sn + f[3] * cs,
          m = f[5],
          ub = u0 + (f[4] / bay) * dir,
          b = FP.length / 3;
        if(backFacing(ax,az,bx,bz)) continue;
        var r0 = rgb[0] * m * 0.9,
          g0 = rgb[1] * m * 0.9,
          b0 = rgb[2] * m * 0.9,
          r1 = rgb[0] * m * 1.04,
          g1 = rgb[1] * m * 1.04,
          b1 = rgb[2] * m * 1.04;
        FP.push(ax, yb, az, bx, yb, bz, bx, yt, bz, ax, yt, az);
        FU.push(u0, vb, ub, vb, ub, vt, u0, vt);
        FC.push(r0, g0, b0, r0, g0, b0, r1, g1, b1, r1, g1, b1);
        FI.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
    function boxTo(o, x, y, z, w, h, d, yaw, side, topCol) {
      var cs = C(yaw),
        sn = S(yaw),
        hw = w / 2,
        hd = d / 2,
        yb = y - h / 2,
        yt = y + h / 2,
        tc = topCol || side;
      var F = [
        [-hw, hd, hw, hd, 1],
        [hw, -hd, -hw, -hd, 0.72],
        [hw, hd, hw, -hd, 0.88],
        [-hw, -hd, -hw, hd, 0.8],
      ];
      for (var k = 0; k < 4; k++) {
        var f = F[k],
          m = f[4],
          ax = x + f[0] * cs + f[1] * sn,
          az = z - f[0] * sn + f[1] * cs,
          bx = x + f[2] * cs + f[3] * sn,
          bz = z - f[2] * sn + f[3] * cs,
          b = o.p.length / 3;
        if(backFacing(ax,az,bx,bz)) continue;
        o.p.push(ax, yb, az, bx, yb, bz, bx, yt, bz, ax, yt, az);
        o.c.push(
          side[0] * m,
          side[1] * m,
          side[2] * m,
          side[0] * m,
          side[1] * m,
          side[2] * m,
          side[0] * m,
          side[1] * m,
          side[2] * m,
          side[0] * m,
          side[1] * m,
          side[2] * m,
        );
        o.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      if(yt>2) return;
      var b = o.p.length / 3;
      o.p.push(
        x - hw * cs + hd * sn,
        yt,
        z + hw * sn + hd * cs,
        x + hw * cs + hd * sn,
        yt,
        z - hw * sn + hd * cs,
        x + hw * cs - hd * sn,
        yt,
        z - hw * sn - hd * cs,
        x - hw * cs - hd * sn,
        yt,
        z + hw * sn - hd * cs,
      );
      o.c.push(tc[0], tc[1], tc[2], tc[0], tc[1], tc[2], tc[0], tc[1], tc[2], tc[0], tc[1], tc[2]);
      o.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    var dbox = function (x, y, z, w, h, d, yaw, s, t) {
      boxTo(D, x, y, z, w, h, d, yaw, s, t);
    };
    var cap = function (x, z, y, w, d, yaw, s, r) {
      boxTo(D, x, y, z, w + 0.09, 0.082, d + 0.09, yaw, s, r);
    };
    function seg2(px, pz, ax, az, bx, bz) {
      var vx = bx - ax,
        vz = bz - az,
        t = ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var dx = px - ax - vx * t,
        dz = pz - az - vz * t;
      return dx * dx + dz * dz;
    }
    // Streets run along the river at an oblique angle. Lots on either side
    // share a bearing, keeping long sight lines down the avenues.
    var count=0;
    const heading=.32, ct=C(heading), st=S(heading);
    const lots=[];
    for(let row=-18;row<=18;row++) for(let col=-18;col<=18;col++) {
      const east=5.1*col+1.55*Math.floor(col/3)+2.7;
      const north=4.65*row+1.9*Math.floor(row/2)+.8;
      const x=east*ct+north*st,z=north*ct-east*st-3;
      const r=Math.hypot(x,z+3);
      if (r<32 || r>89 || Math.abs(east)<2.8 || Math.abs(north)<2.8)continue;
      if(Math.abs(z+17.5)<3 && Math.abs(x)<46)continue;
      lots.push({x,z,r,row,col});
    }
    lots.sort((a,b)=>a.r-b.r);
    for(const lot of lots){
        const {row,col,r}=lot;
        if(isCompact && r>63) break;
        const x=lot.x+rr(-.3,.3),z=lot.z+rr(-.26,.26);
        if(rnd()<.095) continue;
        var w=rr(1.65,3.84),d=rr(1.95,3.69),fr=Math.hypot(w,d)/2;
        var tdx = x - 14,
          tdz = z + 46;
        if (tdx * tdx + tdz * tdz < (6 + fr) * (6 + fr)) continue;
        var clr = (3.3 + fr) * (3.3 + fr);
        if (seg2(x, z, 0, 1.7, 14, -46) < clr || seg2(x, z, 0, -3.4, 14, -46) < clr) continue;
        var zc = z + 3,
          yaw = heading + Math.PI*.5*Math.round((Math.atan2(-x,-zc)-heading)/(Math.PI*.5)),
          cs = C(yaw),
          sn = S(yaw),
          a = Math.abs(Math.atan2(x, -zc));
        var top;
        if (a < 0.9) {
          top = -3 + 15 * Math.pow(rnd(), 1.55);
          if (rnd() < 0.075) top += rr(3, 9);
          if (a > 0.58 && rnd() < 0.38) {
            top = rr(1, 17) + Math.pow(rnd(), 1.6) * 8;
            if (rnd() < 0.12) top += rr(4, 10);
          }
        } else if (a < 2.05) {
          top = rr(-9, 5) + Math.pow(rnd(), 3) * (r<49?8:16);
          if (rnd() < 0.13) top += rr(4, 12);
        } else {
          top = rr(-8, 10) + Math.pow(rnd(), 2) * 10;
          if (rnd() < 0.18) top += rr(4, 13);
          if (top > 20) top = 20;
        }
        var H = top - base,
          bay = rr(4.8, 7.9),
          u0 = rr(0, 8),
          v0 = rr(0, 1),
          dir = rnd() < 0.5 ? 1 : -1;
        var tint = mul(pick(pal), rr(.78, 1.77)),
          trim = mul(pick(trims), rr(0.041, 0.16)),
          roof = mul(pick(roofs), rr(0.86, 1.16));
        var sh = top - Math.min(H * 0.3, rr(2.4, 7.4));
        fbox(x, z, base, sh, w, d, yaw, u0, bay, v0, dir, tint);
        cap(x, z, sh, w, d, yaw, trim, roof);
        var bs = rr(10.5, 15.5);
        for (var by = base + bs * rr(0.55, 0.95); by < sh - 1.4; by += bs * rr(0.86, 1.2)) {
          var bc = mul(trim, rr(0.72, 0.98));
          dbox(x, by, z, w + 0.09, 0.064, d + 0.09, yaw, bc, bc);
        }
        var w2 = w * rr(0.64, 0.86),
          d2 = d * rr(0.64, 0.86),
          ox = rr(-1, 1) * (w - w2) * 0.34,
          oz = rr(-1, 1) * (d - d2) * 0.34;
        var c2x = x + ox * cs + oz * sn,
          c2z = z - ox * sn + oz * cs,
          fx = c2x,
          fz = c2z,
          fw = w2,
          fd = d2;
        if (rnd() < 0.27 && H > 32) {
          var tm = top - Math.min(rr(1.3, 3.4), top - sh - 0.9);
          fbox(c2x, c2z, sh, tm, w2, d2, yaw, u0 + 0.23, bay, v0, dir, tint);
          cap(c2x, c2z, tm, w2, d2, yaw, trim, roof);
          var w3 = w2 * rr(0.62, 0.8),
            d3 = d2 * rr(0.62, 0.8),
            ox3 = ox + rr(-1, 1) * (w2 - w3) * 0.34,
            oz3 = oz + rr(-1, 1) * (d2 - d3) * 0.34;
          fx = x + ox3 * cs + oz3 * sn;
          fz = z - ox3 * sn + oz3 * cs;
          fw = w3;
          fd = d3;
          fbox(fx, fz, tm, top, w3, d3, yaw, u0 + 0.47, bay, v0, dir, tint);
          cap(fx, fz, top, w3, d3, yaw, trim, roof);
        } else {
          fbox(c2x, c2z, sh, top, w2, d2, yaw, u0 + 0.23, bay, v0, dir, tint);
          cap(c2x, c2z, top, w2, d2, yaw, trim, roof);
        }
        var eb = top + 0.041,
          ne = 1 + (rnd() < 0.52 ? 1 : 0) + (rnd() < 0.16 ? 1 : 0);
        for (var q = 0; q < ne; q++) {
          var ew = Math.max(0.26, Math.min(fw * 0.58, rr(0.42, 1.1))),
            ed = Math.max(0.26, Math.min(fd * 0.58, rr(0.42, 1.15))),
            eh = rr(0.34, 0.95) * (rnd() < 0.16 ? rr(1.3, 2.1) : 1);
          var lx = rr(-1, 1) * Math.max(0, (fw - ew) * 0.32),
            lz = rr(-1, 1) * Math.max(0, (fd - ed) * 0.32);
          var ex = fx + lx * cs + lz * sn,
            ez = fz - lx * sn + lz * cs,
            ec = mul(pick(eqs), rr(0.10, 0.24));
          dbox(ex, eb + eh / 2, ez, ew, eh, ed, yaw, ec, ec);
        }
        var pa = top > 22 ? 0.45 : top > 6 ? 0.17 : 0.04;
        if (rnd() < pa) {
          var ah = rr(0.61, top > 14 ? rr(1.8, 4) : rr(1.2, 2.7)),
            la = rr(-1, 1) * fw * 0.26,
            lb = rr(-1, 1) * fd * 0.26;
          var ax = fx + la * cs + lb * sn,
            az = fz - la * sn + lb * cs,
            aw = rr(0.035, 0.055),
            mc = mul(steel, rr(0.78, 1.14));
          dbox(ax, eb + ah / 2, az, aw, ah, aw, yaw, mc, mc);
          if (ah > 4.4 && rnd() < 0.55) dbox(ax, eb + ah * 0.6, az, aw * 5, 0.07, 0.07, yaw, mc, mc);
          reds.push([ax, eb + ah + 0.05, az, rr(0.062, 0.103)]);
        }
        if (rnd() < 0.13 && top > -2) {
          var nc = mul(pick(neons), rr(0.9, 1.12)),
            sw = rr(0.039, 0.088),
            sx = rr(-1, 1) * w * 0.28,
            sz = d / 2 + 0.1;
          var nx = x + sx * cs + sz * sn,
            nz = z - sx * sn + sz * cs,
            y1 = sh - 0.45,
            y0 = Math.max(base + 8, sh - rr(10, 19));
          if (y1 - y0 > 4) boxTo(N, nx, (y0 + y1) / 2, nz, sw, y1 - y0, 0.06, yaw, nc, nc);
        }
        // Silhouette detail on the first two blocks of towers. Share the existing
        // batches and keep the procedural random stream independent of device quality.
        if (r<61 && top>1.5) {
          const chrome = mul(trim,1.4);
          const accent = count%4===0 ? [.15,.72,1.24] : [1.14,.18,.36];
          const lamp = count%3===2 ? [.94,.48,.12] : [.49,.79,1.04];
          const fx0=fx+sn*(fd*.5+.018), fz0=fz+cs*(fd*.5+.018);
          for (let j=-1;j<=1;j++) {
            const u=j*fw*.42;
            dbox(fx0+cs*u,top-.69,fz0-sn*u,.034,1.4,.054,yaw,chrome);
          }
          for(let i=0;i<4;i++)
            dbox(fx0,top-.23-i*.112,fz0,fw*.97,.049,.044,yaw,roof);
          boxTo(N,fx0,top-.095,fz0,fw*.92,.032,.034,yaw,lamp);
          if(count%3===0){
            const side=fw*.45;
            boxTo(N,fx0-side*cs,top-1.1,fz0+side*sn,.038,2,.072,yaw,accent);
          }
          const tip=eb+.74+(count%5)*.17;
          const x0=fx-fw*.37*cs,z0=fz+fw*.37*sn;
          dbox(x0,(tip+eb)/2,z0,.032,tip-eb,.032,yaw,chrome);
          reds.push([x0,tip,z0,.058]);
        }
        // Broad podiums and skybridges occur along the block grid.
        const podium=Math.min(-5,top-2)-((row+col+72)%5);
        if(r<57){
          fbox(x,z,base,podium,4.3,4.02,heading,u0,5.4,v0,dir,tint);
          cap(x,z,podium,4.3,4.02,heading,trim,roof);
        }
        count++;
    }
    function build(p, c, idx, extra, mat, order) {
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
      if (extra) g.setAttribute('uv', new T.Float32BufferAttribute(extra, 2));
      // Sort by bearing once. Duplicate only the indices at the wraparound,
      // so a view crossing north is still one draw, without rebuilding buffers.
      const sectors=72, step=2*PI/sectors;
      const buckets=Array.from({length:sectors},()=>[]);
      for(let i=0;i<idx.length;i+=3){
        const v=idx[i]*3;
        const sector=Math.floor((Math.atan2(p[v],-p[v+2])+2*PI)/step)%sectors;
        buckets[sector].push(idx[i],idx[i+1],idx[i+2]);
      }
      const offsets=[0], ordered=[];
      for(let i=0;i<sectors*2;i++){
        for(const index of buckets[i%sectors])ordered.push(index);
        offsets.push(ordered.length);
      }
      const fullCount=idx.length;
      g.setIndex(ordered);
      var m = new T.Mesh(g, mat);
      m.frustumCulled = false;
      m.onBeforeRender = function(renderer, scene, camera) {
        const e=camera.matrixWorld.elements, proj=camera.projectionMatrix.elements;
        const nearEdge=Math.hypot(e[8],e[10])-Math.abs(e[9])/proj[5];
        if(nearEdge<=.01){g.setDrawRange(0,fullCount);return;}
        const half=Math.atan2(1/proj[0],nearEdge)+.34;
        const center=Math.atan2(-e[8],e[10]);
        const start=Math.floor((center-half+2*PI)/step)%sectors;
        const end=start+Math.ceil(2*half/step)+1;
        g.setDrawRange(offsets[start],offsets[end]-offsets[start]);
      };
      if (order) m.renderOrder = order;
      scene.add(m);
    }
    if (FP.length)
      build(FP, FC, FI, FU, window.CyberRoomParts.distant(T, skyGlass));
    if (D.p.length) build(D.p, D.c, D.i, null, new T.MeshBasicMaterial({ vertexColors: true, fog: true }));
    if (reds.length) {
      var im = new T.InstancedMesh(
          new T.SphereGeometry(1, 6, 4),
          new T.MeshBasicMaterial({ color: new T.Color(3, 0.032, 0.06), fog: false, toneMapped: false }),
          reds.length,
        ),
        o = new T.Object3D();
      for (var k = 0; k < reds.length; k++) {
        o.position.set(reds[k][0], reds[k][1], reds[k][2]);
        o.scale.setScalar(reds[k][3]);
        o.updateMatrix();
        im.setMatrixAt(k, o.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.renderOrder = 2;
      scene.add(im);
    }
    if (N.p.length)
      build(
        N.p,
        N.c,
        N.i,
        null,
        new T.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.92,
          blending: T.AdditiveBlending,
          depthWrite: false,
          fog: false,
          toneMapped: false,
        }),
        3,
      );
    return { name: 'ring', buildings: count };
  };
})();
