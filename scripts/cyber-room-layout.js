/* Room 07 · shared metric layout for the Neo-Tokyo rain block (design metres).
   X = right, D = depth from the 06 balcony, H = height above the street.
   Every exterior module derives its roads, rail, camera and anchors from here. */
(function () {
  'use strict';

  var K = 0.75;
  var BASE_Y = -28.5;
  var BASE_Z = -3.41;
  var CAM_H = (1.11 - BASE_Y) / K; // 39.48
  var RAIL_TOP = 11.70;

  function mainX(D) { return 2 + 0.115 * (D - 50); }
  function mainDX() { return 0.115; }
  function railX(D) {
    var t = D - 78;
    return 19.2 + 0.095 * (D - 55) + 0.00145 * t * t;
  }
  function railDX(D) { return 0.095 + 0.0029 * (D - 78); }

  // Rail arc length table. Local design space is (X, H, Z=-D).
  // s grows in the direction of travel (towards the camera, D decreasing); s = 0 at D = 34.
  var D_MAX = 170;
  var D_MIN = 4;
  var STEP = 0.25;
  var table = [];
  var d = D_MAX;
  var sAcc = 0;
  var prevX = railX(d), prevZ = -d;
  while (d >= D_MIN - 1e-6) {
    var x = railX(d), z = -d;
    if (d < D_MAX) sAcc += Math.hypot(x - prevX, z - prevZ);
    table.push({ d: d, x: x, z: z, s: sAcc });
    prevX = x; prevZ = z;
    d -= STEP;
  }
  function sAtD(dTarget) {
    var t = Math.max(D_MIN, Math.min(D_MAX, dTarget));
    var f = (D_MAX - t) / STEP;
    var i = Math.min(table.length - 2, Math.max(0, Math.floor(f)));
    var frac = f - i;
    return table[i].s + (table[i + 1].s - table[i].s) * frac;
  }
  var sZero = sAtD(34);
  for (var i = 0; i < table.length; i++) table[i].s -= sZero;
  var S_MIN = table[table.length - 1].s; // D = D_MIN (near side, s > 0)
  var S_MAX = table[0].s;                // D = D_MAX (far side, s < 0)
  // Keep names intuitive: sLow is most negative, sHigh most positive.
  var sAtMin = table[table.length - 1].s;
  var sAtMax = table[0].s;

  function sampleRail(s) {
    if (s <= table[0].s) {
      var a0 = table[0];
      var dDds0 = -1 / Math.sqrt(1 + railDX(a0.d) * railDX(a0.d));
      var over0 = s - a0.s;
      var d0 = a0.d + (-over0 * Math.abs(dDds0));
      return { X: railX(a0.d) + railDX(a0.d) * (d0 - a0.d), H: RAIL_TOP, D: d0, z: -d0, tx: -railDX(a0.d) * Math.abs(dDds0), tz: Math.abs(dDds0), dDds: dDds0 };
    }
    if (s >= table[table.length - 1].s) {
      var a1 = table[table.length - 1];
      var dDds1 = -1 / Math.sqrt(1 + railDX(a1.d) * railDX(a1.d));
      var over1 = s - a1.s;
      var d1 = a1.d - over1 * Math.abs(dDds1);
      return { X: railX(a1.d) + railDX(a1.d) * (d1 - a1.d), H: RAIL_TOP, D: d1, z: -d1, tx: -railDX(a1.d) * Math.abs(dDds1), tz: Math.abs(dDds1), dDds: dDds1 };
    }
    // table is sorted with s ascending (D descending)
    var lo = 0, hi = table.length - 1;
    while (lo + 1 < hi) {
      var mid = (lo + hi) >> 1;
      if (table[mid].s <= s) lo = mid; else hi = mid;
    }
    var A = table[lo], B = table[hi];
    var span = (B.s - A.s) || 1e-6;
    var t = (s - A.s) / span;
    var D = A.d + (B.d - A.d) * t;
    var norm = Math.sqrt(1 + railDX(D) * railDX(D));
    return {
      X: railX(D), H: RAIL_TOP, D: D, z: -D,
      tx: -railDX(D) / norm, tz: 1 / norm, dDds: -1 / norm
    };
  }

  window.CyberRoomLayout = {
    k: K,
    yBase: BASE_Y,
    zBase: BASE_Z,
    camH: CAM_H,
    railTop: RAIL_TOP,
    toWorld: function (X, D, H) { return [K * X, BASE_Y + K * H, BASE_Z - K * D]; },
    localToWorld: function (x, y, z) { return [K * x, BASE_Y + K * y, BASE_Z + K * z]; },
    mainX: mainX,
    mainDX: mainDX,
    railX: railX,
    railDX: railDX,
    // main avenue edges (design X): carriageway + sidewalks
    MAIN_HALF_ROAD: 4.7,
    MAIN_HALF_SIDEWALK: 2.55,
    CROSS_D: 50,
    CROSS_HALF_ROAD: 5.2,
    CROSS_HALF_SIDEWALK: 2.35,
    sampleRail: sampleRail,
    sRange: { min: sAtMax, max: sAtMin, nearD: D_MIN, farD: D_MAX },
    anchors: {
      N01: [-5.55, 11, 36.55],
      N02: [-7.08, 11.25, 37.05],
      J01: [2, 50, 0],
      J02: [-7, 59, 2.5],
      P01: [6.14, 86, 8.7],
      B01: [35, 66, 24.2],
      M01: [-13, 68, 27],
      T01: [20.01, 34, 13.4],
      S01: [48, 135, 44.8]
    }
  };
})();
