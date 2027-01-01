/* Distant Tokyo tower facades: real window map + procedural floor, louver and light-band detail. */
(function () {
  'use strict';

  var P = (window.CyberRoomParts = window.CyberRoomParts || {});

  var VERT_HEAD = 'varying vec3 vDistGeom;\nvarying vec3 vDistStyle;\n';
  var VERT_BODY = `float distY = (modelMatrix * vec4(transformed, 1.0)).y;
float distV = fract(vMapUv.y - distY / 6.0);
vDistGeom = vec3(vMapUv.x, distY, floor(distV * 191.0 + 0.5));
vDistStyle = vec3(
  0.5 + 0.5 * sin(distV * 47.0 + 0.6),
  0.5 + 0.5 * sin(distV * 89.0 + 2.3),
  0.5 + 0.5 * sin(distV * 151.0 + 4.1)
);
`;

  var FRAG_HEAD = `varying vec3 vDistGeom;
varying vec3 vDistStyle;
float dHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec2 dHash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}
float dLine(float d, float w, float px) {
  return clamp((w + 0.5 * px - d) / max(px, 1e-4), 0.0, 1.0);
}
`;

  var FRAG_BODY = `{
  vec3 base = outgoingLight; // real window map * vertex colour, linear
  float u = vDistGeom.x;
  float y = vDistGeom.y;
  float bid = floor(vDistGeom.z + .5);
  float sA = vDistStyle.x;
  float sB = vDistStyle.y;
  float sC = vDistStyle.z;

  // Floor / bay coordinates and their screen footprints for pixel-adaptive detail.
  float fh = .30;
  float fy = vMapUv.y * 20.0;
  float fi = floor(fy);
  float ff = fy - fi;
  float pxF = fwidth(fy);
  float mu = u * 44.;
  float mi = floor(mu);
  float mf = mu - mi;
  float pxM = fwidth(mu);
  float pxY = fwidth(y);

  // Curtain wall: spandrel band, slab trim, optional transom, vertical mullions / fins.
  float span = clamp((0.235 - ff) / max(pxF, 1e-4) + 0.5, 0.0, 1.0);
  float trim = dLine(abs(ff - 0.255), 0.032, pxF);
  float tran = dLine(abs(ff - 0.64), 0.014, pxF) * step(0.5, sC);
  float mw = 0.042 + 0.028 * sA;
  float mull = dLine(min(mf, 1.0 - mf), mw, pxM);
  float frame = clamp(mull + trim + tran, 0.0, 1.0);
  float glass = (1.0 - span) * (1.0 - frame);

  // Premium glass: slow sheen, pane-to-pane tint and soffit shade under the slab above.
  float pv = 1.0 - smoothstep(0.20, 0.60, pxM);
  float pane = dHash(vec2(mi, fi + bid * 0.37));
  vec3 glassCol = base * (0.95 + 0.10 * (0.5 + 0.5 * sin(u * 2.3 + fy * 0.19 + sA * 6.2831)));
  glassCol *= 1.0 + (pane - 0.5) * 0.14 * pv;
  glassCol *= 1.0 - 0.20 * smoothstep(0.84, 0.98 + pxF, ff);
  vec3 frameCol = base * 0.42 + mix(vec3(0.030, 0.037, 0.048), vec3(0.052, 0.046, 0.036), sA) * (0.55 + 0.45 * sB);
  vec3 spanCol = base * 0.34 + vec3(0.006, 0.009, 0.014) * (0.6 + 0.8 * sB);
  vec3 col = mix(glassCol, mix(frameCol, spanCol, span), 1.0 - glass);

  // Floor / tenancy segments: warm <-> neutral <-> cool occupied bays.
  float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
  float segLen = 2.0 + floor(sA * 2.99);
  vec2 hf = dHash2(vec2(fi + 0.5, bid + 3.1));
  vec2 hs = dHash2(vec2(floor(mi / segLen) + 11.3, fi + bid * 2.0));
  float busy = step(hf.x, 0.40 + 0.30 * sC);
  float lit = step(hs.x, mix(0.10, 0.60 + 0.16 * sB, busy));
  float temp = clamp(hs.y * 0.72 + (hf.y - 0.5) * 0.38 + (sC - 0.5) * 0.26 + 0.05, 0.0, 1.0);
  float power = 0.58 + 0.42 * fract(hs.y * 7.31 + 0.17);
  vec3 lamp = mix(mix(vec3(1.0, 0.55, 0.24), vec3(1.0, 0.86, 0.68), clamp(temp * 2.0, 0.0, 1.0)), vec3(0.52, 0.78, 1.0), clamp(temp * 2.0 - 1.0, 0.0, 1.0));
  col += lamp * (lit * glass * power * (.125 + .64 * min(lum, 1.0)));

  // Mechanical louver floors: dark slatted plant levels; slats fade to their mean when sub-pixel.
  float mp = 11.0 + floor(sA * 5.99);
  float mo = floor(sB * mp);
  float mRow = floor((fi + mo) / mp);
  float mOn = step(fi + mo - mRow * mp, 0.25) * step(dHash(vec2(mRow + 17.0, bid + 5.0)), 0.30 + 0.32 * sC);
  float ez = max(pxF * 1.5, 1e-3);
  float mZone = clamp(mOn * smoothstep(0.0, ez, ff) * smoothstep(0.0, ez, 1.0 - ff), 0.0, 1.0);
  float sn = 6.0 + floor(sB * 2.99);
  float slat = mix(0.5, smoothstep(0.2, 0.8, abs(fract(ff * sn) - 0.5) * 2.0), 1.0 - smoothstep(0.22, 0.70, pxF * sn));
  vec3 louver = base * 0.08 + vec3(0.020, 0.027, 0.036) * (0.45 + 1.1 * slat) * (1.0 - mull * 0.5);
  louver += vec3(0.018, 0.024, 0.032) * dLine(abs(ff - 0.94), 0.022, pxF);
  col = mix(col, louver, mZone);

  // Sparse facade light bands (ice / warm / rare magenta), kept at least ~1px wide at distance.
  vec2 hb = dHash2(vec2(fi + 29.0, bid + 5.0));
  float bOn = step(hb.x, step(0.42, sB) * 0.015) * (1.0 - mZone);
  float bd = abs(ff - 0.10 - 0.06 * fract(hb.y * 5.3)) * fh;
  float bw = .013;
  float bCore = 1.0 - smoothstep(bw, bw + max(pxY, 1e-4), bd);
  float bHalo = 1.0 - smoothstep(0.0, 0.12, bd);
  bHalo *= bHalo;
  float pick = fract(hb.y * 11.3);
  vec3 bCol = pick < 0.42 ? vec3(0.44, 0.80, 1.0) : pick < 0.82 ? vec3(1.0, 0.70, 0.36) : vec3(1.0, 0.30, 0.62);
  col += bCol * (bOn * (0.85 + 0.65 * fract(hb.y * 27.1)) * (bCore * 1.7 + bHalo * 0.20));

  float detail = (1.-smoothstep(.19,.68,pxF))*(1.-smoothstep(.52,1.2,pxM));
  outgoingLight = mix(base*1.07, col, detail*.79);
}`;

  P.distant = function (T, skyGlass) {
    var material = new T.MeshBasicMaterial({ map: skyGlass, vertexColors: true, fog: true });
    material.onBeforeCompile = function (shader) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n' + VERT_HEAD)
        .replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
        .replace('#include <opaque_fragment>', FRAG_BODY + '\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey = function () {
      return 'cyber-room-distant-v1';
    };
    return material;
  };
})();
