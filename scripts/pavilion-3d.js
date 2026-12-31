/**
 * Kyoto Machiya Tea-Loft 3D Pavilion — Museum-Grade Architectural & Courtyard Edition
 * Adapted from MengTo/Skills:
 *   - agent-skills/3d/3d-floorplan-intro (4-Act 1:1 floorplan -> origami clay fold -> kintsugi wavefront -> pine growth)
 *   - agent-skills/3d/scroll-3d-scene-tour (5-Chapter Catmull-Rom native scroll tour + Time-of-Day morphing + Free Orbit)
 */
(() => {
  'use strict';
  const T = window.THREE;
  const canvas = document.getElementById('pavilion-canvas');

  function showWebGLFallback(reason) {
    window.GardenFireLoader?.current?.()?.done?.();
    if (document.getElementById('pav-webgl-fallback')) return;
    const panel = document.createElement('div');
    panel.id = 'pav-webgl-fallback';
    panel.className = 'pav-webgl-fallback';
    panel.setAttribute('role', 'status');
    panel.innerHTML =
      '<div class="pav-fallback-card">' +
        '<p class="pav-kicker">KYOTO PAVILION · STATIC FALLBACK</p>' +
        '<h2>京都茶阁 3D 展馆暂未启用硬件渲染</h2>' +
        '<p>' + (reason || '当前浏览器或显卡环境暂不可用 WebGL，已为您切换为静态展陈提示。') + '</p>' +
        '<div class="pav-card-actions">' +
          '<button type="button" class="pav-btn accent" id="pav-fallback-reload">重新尝试加载</button>' +
          '<a href="./index.html" class="pav-btn">返回静谧花园 ↗</a>' +
        '</div>' +
      '</div>';
    document.body.appendChild(panel);
    panel.querySelector('#pav-fallback-reload')?.addEventListener('click', () => location.reload());
  }

  if (!T || !canvas || !window.PavilionTextures) {
    showWebGLFallback('三维渲染引擎脚本未能就绪，请检查网络连接或本地脚本完整性。');
    return;
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let userPaused = false;
  const isBlocked = () => reducedMotion.matches || userPaused;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / Math.max(1e-4, e1 - e0));
    return t * t * (3 - 2 * t);
  };

  // Rigid origami hinge fold helpers (exact 3d-floorplan-intro contract)
  function makeOrigamiPivot(parent, px, py, pz) {
    const pivot = new T.Group();
    pivot.position.set(px, py, pz);
    const content = new T.Group();
    content.position.set(-px, -py, -pz);
    pivot.add(content);
    parent.add(pivot);
    return { pivot, content };
  }

  function easeFold(u) {
    const c = clamp(u, 0, 1);
    if (c <= 0) return 0;
    if (c >= 1) return 1;
    const base = 1 - Math.pow(1 - c, 3.2);
    const snap = Math.sin(c * Math.PI * 1.15) * Math.pow(1 - c, 2.2) * 0.042;
    return clamp(base + snap, 0, 1.015);
  }

  function setFoldHinge(grp, u, axis, startAng) {
    const p = grp.pivot;
    if (u <= 0.001) {
      p.visible = false;
      p.rotation.set(0, 0, 0);
      return;
    }
    p.visible = true;
    p.rotation.set(0, 0, 0);
    const f = easeFold(u);
    if (axis === 'x') p.rotation.x = lerp(startAng, 0, f);
    else if (axis === 'z') p.rotation.z = lerp(startAng, 0, f);
  }

  // Build tapered organic branch/trunk tube along a CatmullRomCurve3 (true botanical root flare -> tip taper)
  function makeTaperedTube(curve, segs, radSegs, rStart, rEnd) {
    const frames = curve.computeFrenetFrames(segs, false);
    const pos = [];
    const nor = [];
    const uvs = [];
    const idx = [];
    const pt = new T.Vector3();
    const nVec = new T.Vector3();

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      curve.getPointAt(u, pt);
      // Slight buttress root flare at bottom 15%
      const flare = u < 0.16 ? 1 + Math.pow(1 - u / 0.16, 2) * 0.42 : 1;
      const r = lerp(rStart, rEnd, Math.pow(u, 0.78)) * flare;
      const N = frames.normals[i];
      const B = frames.binormals[i];
      for (let j = 0; j <= radSegs; j++) {
        const v = j / radSegs;
        const a = v * Math.PI * 2;
        const cs = Math.cos(a), sn = Math.sin(a);
        // Subtle organic bark fluting
        const flute = 1 + Math.sin(a * 5 + u * 9) * 0.045;
        nVec.set(
          cs * N.x + sn * B.x,
          cs * N.y + sn * B.y,
          cs * N.z + sn * B.z
        ).normalize();
        pos.push(pt.x + nVec.x * r * flute, pt.y + nVec.y * r * flute, pt.z + nVec.z * r * flute);
        nor.push(nVec.x, nVec.y, nVec.z);
        uvs.push(v, u);
      }
    }
    const stride = radSegs + 1;
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        idx.push(a, b, d, b, c, d);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // Organic beveled granite stone geometry (stepping stones & moss boulders)
  function makeNaturalStoneGeo(rx, ry, rz, seed) {
    const geo = new T.IcosahedronGeometry(1, 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + Math.sin(x * 3.7 + seed) * 0.12 + Math.cos(z * 4.1 - seed * 1.3) * 0.1;
      // Flatten top & bottom slightly for stepping stones
      const yFlat = y > 0.42 ? 0.42 + (y - 0.42) * 0.3 : y < -0.5 ? -0.5 : y;
      p.setXYZ(i, x * rx * n, yFlat * ry, z * rz * n);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // ── Renderer & Fixed 200% Retina HiDPI Pipeline (3d-retina-resolution + 3d-wood-lighting-scorecard) ──
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    showWebGLFallback('当前设备或浏览器禁用了 WebGL 硬件加速，暂时无法呈现实时 3D 茶阁。');
    return;
  }
  const glCtx = renderer.getContext();
  const maxGpuDim = Math.min(
    glCtx.getParameter(glCtx.MAX_RENDERBUFFER_SIZE) || 4096,
    glCtx.getParameter(glCtx.MAX_TEXTURE_SIZE) || 4096
  );
  const isCompactDevice = window.innerWidth <= 820
    || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  let resMode = 'auto'; // Default smart Auto DPR (1.5x desktop / 1.25x mobile); toggle button still allows fixed 200%
  let effectiveRatio = Math.min(window.devicePixelRatio || 1, isCompactDevice ? 1.25 : 1.5);
  let cssWidth = 0;
  let cssHeight = 0;

  renderer.setPixelRatio(effectiveRatio);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const fireLoader = window.GardenFireLoader?.current?.() || null;
  fireLoader?.step(0.32);

  const craft = window.PavilionCraft || null;
  const hdrPost = craft && craft.createHdrPostPipeline
    ? craft.createHdrPostPipeline(T, renderer, { samples: isCompactDevice ? 0 : 4, exposure: 0.94 })
    : null;
  const woodNoise = craft ? craft.bakeWoodNoiseField(T, renderer) : null;
  const studioEnv = craft ? craft.buildStudioEnv(T, renderer) : null;
  fireLoader?.step(0.55);

  const scene = new T.Scene();
  scene.background = new T.Color(0xf3eee1);
  scene.fog = new T.FogExp2(0x1b2922, 0.036);

  const camera = new T.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 80);

  // ── Shared Intro + Seasonal Snow Uniforms (InstancedMesh-safe, zero shader recompile!) ──
  const introUniforms = {
    uIntroPaper: { value: 1.0 },
    uIntroWave: { value: -8.0 },
    uIntroWaveGlow: { value: 1.0 },
  };
  const seasonUniforms = {
    uWinter: { value: 0.0 },
  };

  function patchIntroMat(mat, snowExpose = 0.0, surfacePatch = null) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uIntroPaper = introUniforms.uIntroPaper;
      shader.uniforms.uIntroWave = introUniforms.uIntroWave;
      shader.uniforms.uIntroWaveGlow = introUniforms.uIntroWaveGlow;
      shader.uniforms.uWinter = seasonUniforms.uWinter;
      shader.uniforms.uSnowExpose = { value: snowExpose };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vIntroPos;\nvarying vec3 vWorldNormal;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 introWorld = vec4(transformed, 1.0);
           vec3 wNorm = objectNormal;
           #ifdef USE_INSTANCING
             introWorld = instanceMatrix * introWorld;
             wNorm = mat3(instanceMatrix) * wNorm;
           #endif
           vIntroPos = (modelMatrix * introWorld).xyz;
           vWorldNormal = normalize(mat3(modelMatrix) * wNorm);`
        );
      /* Apply Intro + Snow overrides FIRST so surfacePatch (run second) injects BEFORE them in each chunk */
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           #define KYOTO_INTRO_CLAY 1
           uniform float uIntroPaper;
           uniform float uIntroWave;
           uniform float uIntroWaveGlow;
           uniform float uWinter;
           uniform float uSnowExpose;
           varying vec3 vIntroPos;
           varying vec3 vWorldNormal;
           float introWaveField(vec3 p) {
             return dot(p, normalize(vec3(0.76, 0.16, 0.63)))
               + sin(p.x * 1.9 + p.z * 1.6) * 0.28
               + cos(p.y * 2.4 - p.x * 1.4) * 0.14;
           }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float wD = introWaveField(vIntroPos);
           float matReveal = 1.0 - smoothstep(uIntroWave - 0.35, uIntroWave + 0.12, wD);
           float clayW = clamp(uIntroPaper * (1.0 - matReveal), 0.0, 1.0);
           float snowM = uWinter * uSnowExpose * smoothstep(0.32, 0.84, normalize(vWorldNormal).y) * (1.0 - clayW);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.91, 0.94, 0.97), snowM * 0.88);
           vec3 clayTone = vec3(0.92, 0.89, 0.83) * (0.88 + 0.12 * clamp(vIntroPos.y * 0.32, 0.0, 1.0));
           diffuseColor.rgb = mix(diffuseColor.rgb, clayTone, clayW);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           roughnessFactor = mix(roughnessFactor, 0.94, snowM * 0.85);
           roughnessFactor = mix(roughnessFactor, 0.9, clayW);`
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
           metalnessFactor *= (1.0 - snowM * 0.85) * (1.0 - clayW);`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           totalEmissiveRadiance *= (1.0 - clayW);`
        )
        .replace(
          '#include <dithering_fragment>',
          `if (clayW > 0.02) {
             float luma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
             float p1 = (gl_FragCoord.x + gl_FragCoord.y) * 0.15;
             float p2 = (gl_FragCoord.x - gl_FragCoord.y) * 0.15;
             float h1 = 1.0 - smoothstep(0.14, 0.36, abs(fract(p1) - 0.5) / max(fwidth(p1), 0.02));
             float h2 = 1.0 - smoothstep(0.14, 0.36, abs(fract(p2) - 0.5) / max(fwidth(p2), 0.02));
             float hatch = h1 * smoothstep(0.62, 0.30, luma) * 0.24 + h2 * smoothstep(0.38, 0.14, luma) * 0.22;
             gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.16, 0.20, 0.17), hatch * clayW);
           }
           if (uIntroWaveGlow > 0.01) {
             float band = abs(wD - uIntroWave);
             float sumiEdge = exp(-pow((wD - (uIntroWave + 0.18)) / 0.14, 2.0)) * 0.52 * uIntroWaveGlow;
             float goldLine = exp(-pow(band / 0.09, 2.0)) * 0.95 * uIntroWaveGlow;
             gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.08, 0.11, 0.09), sumiEdge);
             gl_FragColor.rgb += vec3(0.95, 0.78, 0.42) * goldLine;
           }
           #include <dithering_fragment>`
        );
      if (surfacePatch && surfacePatch.apply) surfacePatch.apply(shader);
    };
    const cacheTag = surfacePatch && surfacePatch.key ? `kyotoIntroV4-${surfacePatch.key}` : 'kyotoClayIntroV4';
    mat.customProgramCacheKey = () => cacheTag;
    return mat;
  }

  // Selective architectural crease lines (primary masses only for crisp blueprint clarity)
  const bpEdgeMat = new T.LineBasicMaterial({ color: 0x243127, transparent: true, opacity: 0.76 });
  const edgeLines = [];
  function addMesh(parent, geo, mat, x, y, z, opts = {}) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (opts.rx) m.rotation.x = opts.rx;
    if (opts.ry) m.rotation.y = opts.ry;
    if (opts.rz) m.rotation.z = opts.rz;
    if (opts.sx || opts.sy || opts.sz) m.scale.set(opts.sx || 1, opts.sy || 1, opts.sz || 1);
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.receive !== false;
    parent.add(m);
    if (opts.edge) {
      const eGeo = new T.EdgesGeometry(geo, 42);
      const lines = new T.LineSegments(eGeo, bpEdgeMat);
      lines.position.copy(m.position);
      lines.rotation.copy(m.rotation);
      lines.scale.copy(m.scale);
      parent.add(lines);
      edgeLines.push(lines);
    }
    return m;
  }

  function addInstanced(parent, geo, mat, transforms, cast = true, receive = true) {
    const inst = new T.InstancedMesh(geo, mat, transforms.length);
    const d = new T.Object3D();
    for (let i = 0; i < transforms.length; i++) {
      const tr = transforms[i];
      d.position.set(tr.x || 0, tr.y || 0, tr.z || 0);
      d.rotation.set(tr.rx || 0, tr.ry || 0, tr.rz || 0);
      d.scale.set(tr.sx || 1, tr.sy || 1, tr.sz || 1);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = cast;
    inst.receiveShadow = receive;
    parent.add(inst);
    return inst;
  }

  // ── Act 1: 1:1 Drafted Archival Architectural Floorplan Canvas ──
  const bpW = 18, bpH = 12;
  const bpCanvas = document.createElement('canvas');
  bpCanvas.width = 1800;
  bpCanvas.height = 1200;
  const bpg = bpCanvas.getContext('2d');
  bpg.fillStyle = '#f3eee1';
  bpg.fillRect(0, 0, 1800, 1200);

  // Survey hairlines
  bpg.strokeStyle = 'rgba(42, 58, 48, 0.08)';
  bpg.lineWidth = 1;
  for (let gx = 0; gx <= 1800; gx += 60) {
    bpg.beginPath(); bpg.moveTo(gx, 0); bpg.lineTo(gx, 1200); bpg.stroke();
  }
  for (let gy = 0; gy <= 1200; gy += 60) {
    bpg.beginPath(); bpg.moveTo(0, gy); bpg.lineTo(1800, gy); bpg.stroke();
  }

  const toBpX = (wx) => 900 + (wx / bpW) * 1800;
  const toBpY = (wz) => 600 + (wz / bpH) * 1200;
  function bpRect(x1, z1, x2, z2, fill, stroke, lw = 2.6) {
    const px = toBpX(x1), py = toBpY(z1), pw = toBpX(x2) - px, ph = toBpY(z2) - py;
    if (fill) { bpg.fillStyle = fill; bpg.fillRect(px, py, pw, ph); }
    if (stroke) { bpg.strokeStyle = stroke; bpg.lineWidth = lw; bpg.strokeRect(px, py, pw, ph); }
  }

  // Exact 1:1 footprints: 6-Mat Tatami Room, Engawa Veranda, Tokonoma, Chigaidana, Chabudai, Zabuton, Andon
  bpRect(-2.7, -2.2, 2.7, 1.55, 'rgba(218, 208, 182, 0.34)', '#243128', 4);
  bpRect(-2.7, 1.55, 2.7, 2.55, 'rgba(186, 174, 150, 0.28)', '#243128', 2.8);
  // Engawa plank lines
  bpg.strokeStyle = 'rgba(36, 49, 40, 0.22)';
  bpg.lineWidth = 1;
  for (let ez = 1.72; ez < 2.5; ez += 0.18) {
    bpg.beginPath(); bpg.moveTo(toBpX(-2.7), toBpY(ez)); bpg.lineTo(toBpX(2.7), toBpY(ez)); bpg.stroke();
  }
  // Authentic 6-mat non-grid tatami layout lines
  bpg.strokeStyle = 'rgba(36, 49, 40, 0.45)';
  bpg.lineWidth = 2;
  bpRect(-2.62, -2.12, -0.88, -0.28, null, 'rgba(36,49,40,0.42)', 1.8);
  bpRect(-0.88, -2.12, 0.88, -0.28, null, 'rgba(36,49,40,0.42)', 1.8);
  bpRect(0.88, -2.12, 2.62, -0.28, null, 'rgba(36,49,40,0.42)', 1.8);
  bpRect(-2.62, -0.28, 0.0, 1.48, null, 'rgba(36,49,40,0.42)', 1.8);
  bpRect(0.0, -0.28, 2.62, 1.48, null, 'rgba(36,49,40,0.42)', 1.8);

  // Tokonoma alcove, Chigaidana alcove, Chabudai, Andon lantern
  bpRect(-2.64, -2.74, -0.52, -2.2, 'rgba(42, 58, 48, 0.16)', '#243128', 3);
  bpRect(-0.52, -2.58, 0.94, -2.2, 'rgba(92, 68, 44, 0.12)', '#243128', 2.2);
  bpRect(-0.78, -0.54, 0.78, 0.42, 'rgba(92, 68, 44, 0.18)', '#243128', 3);
  bpRect(1.8, -1.66, 2.16, -1.3, 'rgba(180, 146, 86, 0.25)', '#243128', 2);

  // Bamboo fence perimeter lines
  bpg.strokeStyle = '#243128';
  bpg.lineWidth = 4;
  bpg.beginPath();
  bpg.moveTo(toBpX(-4.5), toBpY(-2.35)); bpg.lineTo(toBpX(-4.5), toBpY(1.85));
  bpg.moveTo(toBpX(-4.5), toBpY(-2.35)); bpg.lineTo(toBpX(-2.7), toBpY(-2.35));
  bpg.moveTo(toBpX(2.7), toBpY(-2.22)); bpg.lineTo(toBpX(5.3), toBpY(-2.22));
  bpg.stroke();

  // Courtyard Pine canopy dashed survey, Stone Lantern, Tsukubai Basin, Stepping stones
  bpg.strokeStyle = 'rgba(36, 49, 40, 0.52)';
  bpg.lineWidth = 2;
  bpg.setLineDash([7, 5]);
  bpg.beginPath(); bpg.arc(toBpX(3.55), toBpY(1.15), 128, 0, Math.PI * 2); bpg.stroke();
  bpg.setLineDash([]);
  bpg.beginPath(); bpg.arc(toBpX(-3.1), toBpY(2.2), 30, 0, Math.PI * 2); bpg.stroke();
  bpg.beginPath(); bpg.arc(toBpX(-1.95), toBpY(2.85), 32, 0, Math.PI * 2); bpg.stroke();
  for (const [sx, sz] of [[0.2, 2.8], [-0.65, 3.25], [0.95, 3.42], [1.95, 3.22], [2.72, 2.68]]) {
    bpg.beginPath(); bpg.ellipse(toBpX(sx), toBpY(sz), 36, 22, 0.18, 0, Math.PI * 2); bpg.stroke();
  }

  // Architectural typography annotations
  bpg.fillStyle = '#2c3a30';
  bpg.font = '500 22px "JetBrains Mono", monospace';
  bpg.fillText('KYOTO MACHIYA TEA-LOFT · PLAN 1:50', 108, 114);
  bpg.fillText('ENGAWA VERANDA · 5400 mm', toBpX(-1.35), toBpY(2.96));
  bpg.fillText('TOKO-NO-MA', toBpX(-2.5), toBpY(-2.95));
  bpg.fillText('CHIGAIDANA', toBpX(-0.42), toBpY(-2.85));
  bpg.fillText('TSUKUBAI', toBpX(-2.42), toBpY(3.48));
  bpg.fillText('KUROMATSU COURTYARD', toBpX(2.65), toBpY(2.75));

  const bpTex = new T.CanvasTexture(bpCanvas);
  bpTex.colorSpace = T.SRGBColorSpace;
  const bpUniforms = {
    uMap: { value: bpTex },
    uDraw: { value: 0 },
    uFade: { value: 1 },
    uTime: { value: 0 },
  };
  const bpFloorMat = new T.ShaderMaterial({
    uniforms: bpUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uDraw;
      uniform float uFade;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec3 paper = vec3(0.953, 0.933, 0.882);
        vec3 plan = texture2D(uMap, vUv).rgb;
        float sweep = (vUv.x * 0.65 + (1.0 - vUv.y) * 0.55)
          + sin(vUv.y * 18.0 + vUv.x * 11.0) * 0.035
          + cos(vUv.x * 27.0 - vUv.y * 14.0) * 0.018;
        float reveal = 1.0 - smoothstep(uDraw - 0.08, uDraw + 0.02, sweep);
        float wetEdge = exp(-pow((sweep - uDraw) / 0.03, 2.0)) * smoothstep(0.02, 0.2, uDraw) * (1.0 - smoothstep(1.12, 1.32, uDraw));
        float sun = smoothstep(0.3, 0.85, sin((vUv.x * 5.2 + vUv.y * 3.1) + uTime * 0.35) * 0.5 + 0.5);
        vec3 col = mix(paper, plan, reveal);
        col = mix(col, vec3(0.24, 0.30, 0.26), wetEdge * 0.35);
        col += vec3(0.05, 0.04, 0.02) * sun;
        gl_FragColor = vec4(col, uFade);
      }
    `,
  });
  const bpFloorPlane = new T.Mesh(new T.PlaneGeometry(bpW, bpH), bpFloorMat);
  bpFloorPlane.rotation.x = -Math.PI * 0.5;
  bpFloorPlane.position.y = -0.004;
  scene.add(bpFloorPlane);

  // ── Lights (Calibrated Shadow Map + Interior & Courtyard Warm Lamps) ──
  const shadowRes = isCompactDevice ? 1024 : 2048;
  const sunLight = new T.DirectionalLight(0xfff0d4, 2.65);
  sunLight.position.set(6.5, 9.5, 5.8);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(shadowRes, shadowRes);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 26;
  const shSpan = isCompactDevice ? 8.2 : 6.8;
  sunLight.shadow.camera.left = -shSpan;
  sunLight.shadow.camera.right = shSpan;
  sunLight.shadow.camera.top = shSpan;
  sunLight.shadow.camera.bottom = -shSpan;
  sunLight.shadow.bias = -0.00025;
  sunLight.shadow.normalBias = isCompactDevice ? 0.012 : 0.0055;
  scene.add(sunLight);

  const hemiLight = new T.HemisphereLight(0x9ec0d8, 0x0c110d, 0.34);
  scene.add(hemiLight);

  // Ceiling warm ambient + Tokonoma alcove accent + Andon floor lamp + Stone Lantern flame
  const roomLamp = new T.PointLight(0xffbe74, 0.85, 9.5, 1.6);
  roomLamp.position.set(0.1, 2.25, -0.3);
  scene.add(roomLamp);

  const tokonomaLight = new T.PointLight(0xffe1ad, 0.55, 4.5, 1.8);
  tokonomaLight.position.set(-1.55, 2.15, -2.18);
  scene.add(tokonomaLight);

  const andonLight = new T.PointLight(0xffa94e, 0.9, 5.2, 1.7);
  andonLight.position.set(1.98, 0.96, -1.48);
  scene.add(andonLight);

  const gardenLanternLight = new T.PointLight(0xffa44a, 0.55, 7.5, 1.7);
  gardenLanternLight.position.set(-3.1, 1.12, 2.2);
  scene.add(gardenLanternLight);

  // ── Textures & Patched Architectural PBR Materials (Procedural Wood + True-Conductor Metal + HDR PMREM) ──
  const tex = window.PavilionTextures.create(T);
  const envTex = studioEnv ? studioEnv.texture : null;

  function makeTimberMat(baseOpts, species, envInt) {
    const mat = new T.MeshPhysicalMaterial(Object.assign({
      ior: 1.43,
      specularIntensity: 0.72,
    }, baseOpts));
    if (envTex) {
      /* Explicit mat.envMap required on r163+ so envMapIntensity is respected */
      mat.envMap = envTex;
      mat.envMapIntensity = envInt;
    }
    const patch = craft && woodNoise ? craft.makeWoodSurfacePatch(T, woodNoise.texture, species) : null;
    return patchIntroMat(mat, 0.0, patch);
  }

  function makeConductorMat(baseOpts, preset) {
    const mat = new T.MeshPhysicalMaterial(baseOpts || {});
    const patch = craft ? craft.makeMetalSurfacePatch(T, preset) : null;
    if (patch) patch.configureMaterial(mat, envTex);
    return patchIntroMat(mat, 0.0, patch);
  }

  const cedarDarkMat = makeTimberMat({
    map: tex.yakisugi.map, bumpMap: tex.yakisugi.bumpMap, bumpScale: 0.014,
    roughness: 0.78, metalness: 0.0,
  }, 'cedar', 0.28);
  const hinokiMat = makeTimberMat({
    map: tex.hinoki.map, bumpMap: tex.hinoki.bumpMap, bumpScale: 0.010,
    roughness: 0.52, metalness: 0.0,
  }, 'hinoki', 0.42);
  const keyakiMat = makeTimberMat({
    map: tex.keyaki.map, bumpMap: tex.keyaki.bumpMap, bumpScale: 0.011,
    roughness: 0.46, metalness: 0.0, clearcoat: 0.12, clearcoatRoughness: 0.48,
  }, 'keyaki', 0.34);
  const engawaMat = makeTimberMat({
    map: tex.engawa.map, bumpMap: tex.engawa.bumpMap, bumpScale: 0.012,
    roughness: 0.54, metalness: 0.0, clearcoat: 0.12, clearcoatRoughness: 0.52,
  }, 'engawa', 0.36);
  const tatamiMatA = patchIntroMat(new T.MeshStandardMaterial({
    map: tex.tatami.map, bumpMap: tex.tatami.bumpMap, bumpScale: 0.014,
    roughness: 0.88,
  }));
  const tatamiMapB = tex.tatami.map.clone();
  tatamiMapB.rotation = Math.PI * 0.5;
  tatamiMapB.center.set(0.5, 0.5);
  tatamiMapB.needsUpdate = true;
  const tatamiMatB = patchIntroMat(new T.MeshStandardMaterial({
    map: tatamiMapB, bumpMap: tex.tatami.bumpMap, bumpScale: 0.014,
    color: 0xf4f2e2, roughness: 0.86,
  }));
  const tatamiHemMat = patchIntroMat(new T.MeshStandardMaterial({ color: 0x1d2928, roughness: 0.82 }));
  const plasterMat = patchIntroMat(new T.MeshStandardMaterial({
    map: tex.plaster.map, bumpMap: tex.plaster.bumpMap, bumpScale: 0.018,
    roughness: 0.94,
  }));
  const shojiMat = patchIntroMat(new T.MeshPhysicalMaterial({
    map: tex.washi, color: 0xf8f2e2,
    emissive: 0xffc97a, emissiveIntensity: 0.16,
    roughness: 0.9, transmission: 0.14,
  }));
  const kawaraTileMat = patchIntroMat(new T.MeshPhysicalMaterial({
    color: 0x363c3e, roughness: 0.42, metalness: 0.24, clearcoat: 0.35, clearcoatRoughness: 0.42,
  }), 0.96);
  const kawaraEndMat = patchIntroMat(new T.MeshStandardMaterial({
    color: 0x4b5152, roughness: 0.48, metalness: 0.26,
  }), 0.88);
  const copperMat = makeConductorMat({}, 'copper');
  const brassMat = makeConductorMat({ anisotropy: 0.35 }, 'brass');
  const bambooMat = patchIntroMat(new T.MeshStandardMaterial({
    color: 0x7a8552, roughness: 0.48, metalness: 0.04,
  }), 0.68);
  const agedBambooMat = patchIntroMat(new T.MeshStandardMaterial({
    color: 0x9b8a5c, roughness: 0.62,
  }), 0.72);
  const ropeMat = patchIntroMat(new T.MeshStandardMaterial({ color: 0x191815, roughness: 0.95 }));
  const stoneMat = patchIntroMat(new T.MeshStandardMaterial({
    map: tex.granite.map, bumpMap: tex.granite.bumpMap, bumpScale: 0.028,
    roughness: 0.86,
  }), 0.88);
  const smoothStoneMat = patchIntroMat(new T.MeshStandardMaterial({
    map: tex.gravelStone.map, bumpMap: tex.gravelStone.bumpMap, bumpScale: 0.02,
    roughness: 0.78,
  }), 0.84);
  const ironArareMat = makeConductorMat({
    bumpMap: tex.arareBump, bumpScale: 0.034,
  }, 'iron');
  const rakuCeramicMat = patchIntroMat(new T.MeshPhysicalMaterial({
    color: 0x22322b, roughness: 0.24, metalness: 0.06, clearcoat: 0.78, clearcoatRoughness: 0.22,
  }));
  const celadonMat = patchIntroMat(new T.MeshPhysicalMaterial({
    color: 0x7ea296, roughness: 0.18, clearcoat: 0.88, clearcoatRoughness: 0.14,
  }));
  const porcelainMat = patchIntroMat(new T.MeshPhysicalMaterial({
    color: 0xeee9dc, roughness: 0.18, clearcoat: 0.85,
  }));
  const lacquerBlackMat = patchIntroMat(new T.MeshPhysicalMaterial({
    color: 0x171413, roughness: 0.16, clearcoat: 0.92, clearcoatRoughness: 0.12,
  }));
  const matchaMat = patchIntroMat(new T.MeshStandardMaterial({ color: 0x4c7c32, roughness: 0.65 }));
  // Procedural Woven Cloth Maps (3d-cloth-material): plain-weave linen Zabuton + 5-harness satin silk Kakejiku mounting
  const linenMaps = craft ? craft.bakeClothMaps(T, 'linen') : null;
  const silkMaps = craft ? craft.bakeClothMaps(T, 'silk') : null;
  if (linenMaps) {
    linenMaps.map.repeat.set(3.5, 3.5);
    linenMaps.normalMap.repeat.set(3.5, 3.5);
  }
  if (silkMaps) {
    silkMaps.map.repeat.set(4.5, 9.0);
    silkMaps.normalMap.repeat.set(4.5, 9.0);
  }
  const zabutonMat = patchIntroMat(new T.MeshPhysicalMaterial({
    color: linenMaps ? 0xdde5dd : 0x3b493f,
    map: linenMaps ? linenMaps.map : null,
    normalMap: linenMaps ? linenMaps.normalMap : null,
    normalScale: new T.Vector2(1.05, 1.05),
    roughness: 0.90,
    sheen: 0.62,
    sheenRoughness: 0.56,
    sheenColor: new T.Color(0x88a092),
    anisotropy: 0.0001,
    envMap: envTex || null,
    envMapIntensity: 0.34,
  }));
  const kakejikuSilkMat = patchIntroMat(new T.MeshPhysicalMaterial({
    color: silkMaps ? 0xe5dcc8 : 0x8f8262,
    map: silkMaps ? silkMaps.map : null,
    normalMap: silkMaps ? silkMaps.normalMap : null,
    normalScale: new T.Vector2(0.65, 0.65),
    roughness: 0.38,
    sheen: 0.54,
    sheenRoughness: 0.28,
    sheenColor: new T.Color(0xedd9a6),
    anisotropy: 0.85,
    envMap: envTex || null,
    envMapIntensity: 0.45,
  }));
  const zabutonTasselMat = patchIntroMat(new T.MeshStandardMaterial({ color: 0xc29e5a, roughness: 0.7 }));
  const vermilionMat = patchIntroMat(new T.MeshStandardMaterial({ color: 0xa63122, roughness: 0.42 }));
  const kakejikuMat = patchIntroMat(new T.MeshStandardMaterial({ map: tex.kakejiku, roughness: 0.82 }));
  const plaqueMat = patchIntroMat(new T.MeshStandardMaterial({ map: tex.plaque, roughness: 0.42 }));
  const folioMat = patchIntroMat(new T.MeshStandardMaterial({ map: tex.folio, roughness: 0.84, side: T.DoubleSide }));
  const glassMat = new T.MeshPhysicalMaterial({
    color: 0xdbe9e2, transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0.1,
  });
  const flameMat = new T.MeshBasicMaterial({ color: 0xffcf7a });

  // Courtyard ground (moss + Zen raked Karesansui gravel apron, receives winter outdoor snow)
  const groundMat = patchIntroMat(new T.MeshStandardMaterial({
    map: tex.ground.map, bumpMap: tex.ground.bumpMap, bumpScale: 0.032,
    roughness: 0.94,
  }), 0.80);
  const groundMesh = new T.Mesh(new T.PlaneGeometry(34, 34), groundMat);
  groundMesh.rotation.x = -Math.PI * 0.5;
  groundMesh.position.y = -0.012;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // Outer misty forest skirt merging the moss floor smoothly into the distant cedar panorama
  const outerSkirtMat = new T.MeshStandardMaterial({ color: 0x1d2b20, roughness: 0.98 });
  const outerSkirt = new T.Mesh(new T.RingGeometry(15.0, 29.0, 48), outerSkirtMat);
  outerSkirt.rotation.x = -Math.PI * 0.5;
  outerSkirt.position.y = -0.022;
  scene.add(outerSkirt);

  // ── 360° Curved Distant Kyoto Cedar Forest Cyclorama (Crossfades hero-woodland & footer-dusk-grove) ──
  const panoUniforms = {
    uDayTex: { value: tex.dayPano },
    uDuskTex: { value: tex.duskPano },
    uDusk: { value: 0 },
    uOpacity: { value: 0 },
    uFogCol: { value: new T.Color(0x22332b) },
  };
  tex.onPanoReady = () => {
    panoUniforms.uDayTex.value = tex.dayPano;
    panoUniforms.uDuskTex.value = tex.duskPano;
  };
  const panoMat = new T.ShaderMaterial({
    uniforms: panoUniforms,
    transparent: true,
    depthWrite: false,
    side: T.BackSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uDayTex;
      uniform sampler2D uDuskTex;
      uniform float uDusk;
      uniform float uOpacity;
      uniform vec3 uFogCol;
      varying vec2 vUv;
      void main() {
        vec2 uv = vec2(vUv.x * 2.0, clamp(vUv.y, 0.02, 0.98));
        vec3 dayC = texture2D(uDayTex, uv).rgb * 0.72;
        vec3 duskC = texture2D(uDuskTex, uv).rgb * 0.62;
        vec3 col = mix(dayC, duskC, uDusk);
        float topFade = smoothstep(0.95, 0.55, vUv.y);
        float botFade = smoothstep(0.18, 0.46, vUv.y);
        col = mix(uFogCol, col, topFade * botFade * 0.82);
        gl_FragColor = vec4(col, uOpacity * topFade);
      }
    `,
  });
  const panoCylinder = new T.Mesh(new T.CylinderGeometry(20.5, 20.5, 13.5, 48, 1, true), panoMat);
  panoCylinder.position.y = 5.4;
  scene.add(panoCylinder);

  // Camera-correct Procedural Atmospheric Sky Dome (3d-sky-background) behind cedar silhouette
  const skyDome = craft ? craft.createAtmosphericSky(T) : null;
  if (skyDome) scene.add(skyDome.dome);

  // Exterior-only Kyoto Courtyard Rain Streaks (zero draw calls when dry)
  const courtyardRain = craft ? craft.createCourtyardRain(T, { mobile: isCompactDevice }) : null;
  if (courtyardRain) scene.add(courtyardRain.mesh);

  // ── Architectural Origami Hinge Groups ──
  const house = new T.Group();
  scene.add(house);

  // ═══════════════════════════════════════════════════════════════════════
  // 1. ELEVATED SUBSTRUCTURE, FOUNDATION STONES, 6-MAT TATAMI & ENGAWA
  // ═══════════════════════════════════════════════════════════════════════
  const deckGrp = makeOrigamiPivot(house, 0, 0, -2.2);

  // Foundation stones (Soseki) & cedar support stilts raising the floor off the moss
  const sosekiGeo = new T.CylinderGeometry(0.17, 0.22, 0.14, 10);
  const stiltGeo = new T.BoxGeometry(0.12, 0.24, 0.12);
  const stoneMats = [], stiltMats = [];
  for (const fx of [-2.58, -0.88, 0.88, 2.58]) {
    for (const fz of [-2.08, 0.0, 1.5, 2.46]) {
      stoneMats.push({ x: fx, y: 0.06, z: fz });
      stiltMats.push({ x: fx, y: 0.22, z: fz });
    }
  }
  addInstanced(deckGrp.content, sosekiGeo, stoneMat, stoneMats);
  addInstanced(deckGrp.content, stiltGeo, cedarDarkMat, stiltMats);

  // Structural dark timber floor frame & recessed under-joists
  addMesh(deckGrp.content, new T.BoxGeometry(5.44, 0.11, 3.78), cedarDarkMat, 0, 0.36, -0.32, { edge: true });
  // Kasumidera-grade planked Engawa veranda deck: 7 cambered boards, staggered joints, bearers & pegs
  const bearerGeo = new T.BoxGeometry(0.08, 0.065, 1.02);
  const bearerInst = [];
  for (const bx of [-2.48, -1.65, -0.82, 0.0, 0.82, 1.65, 2.48]) {
    bearerInst.push({ x: bx, y: 0.305, z: 2.05 });
  }
  addInstanced(deckGrp.content, bearerGeo, cedarDarkMat, bearerInst);

  // Subtle cambered plank cross-section (1.5mm crown along Z so grazing light reads each board)
  function makeCamberedPlankGeo(lenX, thickness, widthZ) {
    const geo = new T.BoxGeometry(lenX, thickness, widthZ, 1, 1, 4);
    const gp = geo.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      if (gp.getY(i) > 0) {
        const zn = gp.getZ(i) / (widthZ * 0.5);
        gp.setY(i, gp.getY(i) + (1 - zn * zn) * 0.0028);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }
  const plankCount = 7;
  const plankDepth = 0.136;
  const plankPitch = 0.144;
  const pegMats = [];
  const plankMats = [];
  const totalEngawaLen = 5.48;
  const unitCamberedPlankGeo = makeCamberedPlankGeo(1, 0.044, plankDepth);
  for (let p = 0; p < plankCount; p++) {
    const pz = 1.615 + p * plankPitch;
    // Staggered butt joint alternating between structural bearers (-0.82, 0.82, 0.0)
    const seamX = p % 3 === 0 ? -0.82 : (p % 3 === 1 ? 0.82 : 0.0);
    const leftLen = (seamX - (-totalEngawaLen * 0.5)) - 0.005;
    const rightLen = (totalEngawaLen * 0.5 - seamX) - 0.005;
    const leftCx = -totalEngawaLen * 0.5 + leftLen * 0.5;
    const rightCx = seamX + 0.005 + rightLen * 0.5;
    const yOff = 0.354 + (p % 2 === 0 ? 0.001 : -0.001);
    plankMats.push(
      { x: leftCx, y: yOff, z: pz, sx: leftLen, sy: 1, sz: 1 },
      { x: rightCx, y: yOff, z: pz, sx: rightLen, sy: 1, sz: 1 }
    );
    // Recessed wooden fastener pegs flanking each staggered butt joint
    pegMats.push({ x: seamX - 0.05, y: yOff + 0.023, z: pz - 0.032 });
    pegMats.push({ x: seamX - 0.05, y: yOff + 0.023, z: pz + 0.032 });
    pegMats.push({ x: seamX + 0.05, y: yOff + 0.023, z: pz - 0.032 });
    pegMats.push({ x: seamX + 0.05, y: yOff + 0.023, z: pz + 0.032 });
  }
  addInstanced(deckGrp.content, unitCamberedPlankGeo, engawaMat, plankMats, true, true);
  addInstanced(deckGrp.content, new T.CylinderGeometry(0.007, 0.007, 0.006, 6), cedarDarkMat, pegMats, false);
  // Front Engawa beveled nose beam (Kamachi) & perimeter sill rail
  addMesh(deckGrp.content, new T.BoxGeometry(5.52, 0.105, 0.09), hinokiMat, 0, 0.355, 2.56, { edge: true });
  addMesh(deckGrp.content, new T.BoxGeometry(5.46, 0.04, 0.09), hinokiMat, 0, 0.44, 1.54);

  // Shared unit primitives reused across instanced architectural members (optimize-threejs-games)
  const unitBoxGeo = new T.BoxGeometry(1, 1, 1);
  const unitCyl8Geo = new T.CylinderGeometry(1, 1, 1, 8);
  const unitSphereGeo = new T.SphereGeometry(1, 8, 6);
  const unitPlaneGeo = new T.PlaneGeometry(2, 2);

  // 6 Authentic Non-Grid Tatami Mats with Instanced Dark Indigo Brocade Hems (Tatami-beri)
  const tatamiSpecs = [
    // Back row (3 vertical-ish mats, z: -2.12..-0.30)
    { x: -1.75, z: -1.21, w: 1.72, d: 1.80, mat: tatamiMatA, hemAxis: 'z' },
    { x: 0.0,   z: -1.21, w: 1.72, d: 1.80, mat: tatamiMatB, hemAxis: 'x' },
    { x: 1.75,  z: -1.21, w: 1.72, d: 1.80, mat: tatamiMatA, hemAxis: 'z' },
    // Front row (2 wide mats + border, z: -0.28..1.48)
    { x: -1.31, z: 0.60,  w: 2.59, d: 1.74, mat: tatamiMatB, hemAxis: 'x' },
    { x: 1.31,  z: 0.60,  w: 2.59, d: 1.74, mat: tatamiMatA, hemAxis: 'x' },
  ];
  const tatamiHems = [];
  for (const tm of tatamiSpecs) {
    addMesh(deckGrp.content, new T.BoxGeometry(tm.w - 0.015, 0.052, tm.d - 0.015), tm.mat, tm.x, 0.442, tm.z, { cast: false });
    if (tm.hemAxis === 'z') {
      tatamiHems.push(
        { x: tm.x - tm.w * 0.5 + 0.016, y: 0.443, z: tm.z, sx: 0.036, sy: 0.055, sz: tm.d },
        { x: tm.x + tm.w * 0.5 - 0.016, y: 0.443, z: tm.z, sx: 0.036, sy: 0.055, sz: tm.d }
      );
    } else {
      tatamiHems.push(
        { x: tm.x, y: 0.443, z: tm.z - tm.d * 0.5 + 0.016, sx: tm.w, sy: 0.055, sz: 0.036 },
        { x: tm.x, y: 0.443, z: tm.z + tm.d * 0.5 - 0.016, sx: tm.w, sy: 0.055, sz: 0.036 }
      );
    }
  }
  addInstanced(deckGrp.content, unitBoxGeo, tatamiHemMat, tatamiHems, false, true);

  // Hewn Kutsunugi-ishi veranda stepping boulder right in front of Engawa
  addMesh(deckGrp.content, makeNaturalStoneGeo(0.56, 0.22, 0.34, 2.3), smoothStoneMat, 0.22, 0.11, 2.82, { edge: true });

  // ═══════════════════════════════════════════════════════════════════════
  // 2. BACK WALL, TOKONOMA ALCOVE, CHIGAIDANA SHELVES, RANMA & MARUMADO
  // ═══════════════════════════════════════════════════════════════════════
  const backWallGrp = makeOrigamiPivot(house, 0, 0.46, -2.2);

  // Main plaster wall sections flanking Tokonoma & Chigaidana
  // Right wall behind Marumado window (x: 0.94..2.66) + exterior Marumado frame
  addMesh(backWallGrp.content, new T.BoxGeometry(1.76, 2.58, 0.14), plasterMat, 1.80, 1.75, -2.18, { edge: true });
  addMesh(backWallGrp.content, new T.CircleGeometry(0.54, 36), shojiMat, 1.80, 1.62, -2.30, { ry: Math.PI, cast: false });
  addMesh(backWallGrp.content, new T.TorusGeometry(0.55, 0.036, 14, 42), cedarDarkMat, 1.80, 1.62, -2.30);
  // Upper frieze header above Tokonoma & Chigaidana (y: 2.48..3.04)
  addMesh(backWallGrp.content, new T.BoxGeometry(3.64, 0.56, 0.14), plasterMat, -0.84, 2.76, -2.18, { edge: true });
  // Completely sealed exterior Yakisugi alcove box + base molding (batched into 1 InstancedMesh)
  addInstanced(backWallGrp.content, unitBoxGeo, cedarDarkMat, [
    { x: 1.80, y: 1.76, z: -2.27, sx: 1.76, sy: 2.60, sz: 0.05 },
    { x: -0.85, y: 1.76, z: -2.77, sx: 3.68, sy: 2.62, sz: 0.06 },
    { x: -2.66, y: 1.76, z: -2.47, sx: 0.08, sy: 2.62, sz: 0.64 },
    { x: 0.96, y: 1.76, z: -2.47, sx: 0.08, sy: 2.62, sz: 0.64 },
    { x: -0.85, y: 3.03, z: -2.47, sx: 3.68, sy: 0.08, sz: 0.64 },
    { x: -0.85, y: 0.44, z: -2.47, sx: 3.68, sy: 0.12, sz: 0.64 },
    { x: 0, y: 0.50, z: -2.15, sx: 5.36, sy: 0.07, sz: 0.14 },
  ]);

  // Structural cedar posts & Nageshi horizontal tie-beams
  for (const px of [-2.62, -0.52, 0.95, 2.62]) {
    addMesh(backWallGrp.content, new T.BoxGeometry(0.13, 2.62, 0.13), cedarDarkMat, px, 1.76, -2.16, { edge: true });
  }
  addMesh(backWallGrp.content, new T.BoxGeometry(5.38, 0.085, 0.15), hinokiMat, 0, 2.48, -2.14, { edge: true });
  addMesh(backWallGrp.content, new T.BoxGeometry(5.38, 0.095, 0.15), cedarDarkMat, 0, 3.00, -2.16, { edge: true });

  // Carved Ranma Kumiko Transom Lattice above right Nageshi (x: 1.02..2.54, y: 2.54..2.94)
  addMesh(backWallGrp.content, new T.BoxGeometry(1.52, 0.36, 0.02), shojiMat, 1.78, 2.74, -2.15, { cast: false });
  const ranmaSlats = [];
  for (let rx = 1.12; rx <= 2.46; rx += 0.14) ranmaSlats.push({ x: rx, y: 2.74, z: -2.12, sx: 0.018, sy: 0.36, sz: 0.03 });
  for (const ry of [2.64, 2.84]) ranmaSlats.push({ x: 1.78, y: ry, z: -2.12, sx: 1.52, sy: 0.02, sz: 0.03 });
  addInstanced(backWallGrp.content, new T.BoxGeometry(1, 1, 1), hinokiMat, ranmaSlats, false);

  // ── Recessed Tokonoma Alcove (x: -2.58..-0.54, recessed to z = -2.72) ──
  addMesh(backWallGrp.content, new T.BoxGeometry(2.14, 2.56, 0.08), plasterMat, -1.56, 1.74, -2.72);
  addMesh(backWallGrp.content, new T.BoxGeometry(0.10, 2.56, 0.62), plasterMat, -2.62, 1.74, -2.44);
  addMesh(backWallGrp.content, new T.BoxGeometry(0.08, 2.56, 0.62), plasterMat, -0.52, 1.74, -2.44);
  // Raised glossy Keyaki Toko-ita alcove floorboard + lacquered front Toko-gamachi beam
  addMesh(backWallGrp.content, new T.BoxGeometry(2.08, 0.12, 0.62), keyakiMat, -1.57, 0.53, -2.42, { edge: true });
  addMesh(backWallGrp.content, new T.BoxGeometry(2.08, 0.13, 0.07), lacquerBlackMat, -1.57, 0.535, -2.12);
  // Dropped Otoshi-gake lintel beam
  addMesh(backWallGrp.content, new T.BoxGeometry(2.08, 0.075, 0.09), hinokiMat, -1.57, 2.34, -2.14, { edge: true });
  // Natural gnarled Toko-bashira alcove pillar (organic cedar trunk!)
  const tokoPostCurve = new T.CatmullRomCurve3([
    new T.Vector3(-0.54, 0.46, -2.11),
    new T.Vector3(-0.56, 1.15, -2.09),
    new T.Vector3(-0.52, 1.92, -2.13),
    new T.Vector3(-0.54, 2.98, -2.12),
  ]);
  addMesh(backWallGrp.content, makeTaperedTube(tokoPostCurve, 20, 10, 0.068, 0.056), keyakiMat, 0, 0, 0);

  // Silk-mounted Kakejiku Hanging Scroll featuring 5-harness satin brocade mat + kyoto-ink-scroll.webp
  addMesh(backWallGrp.content, new T.BoxGeometry(0.74, 1.48, 0.012), kakejikuSilkMat, -1.62, 1.54, -2.67, { cast: false });
  addMesh(backWallGrp.content, new T.PlaneGeometry(0.62, 1.32), kakejikuMat, -1.62, 1.54, -2.658, { cast: false });
  // Top hanging bar (Hasso), bottom turned cedar roller (Jiku) & brass end-caps
  addMesh(backWallGrp.content, new T.CylinderGeometry(0.012, 0.012, 0.70, 10), cedarDarkMat, -1.62, 2.23, -2.65, { rz: Math.PI * 0.5 });
  addMesh(backWallGrp.content, new T.CylinderGeometry(0.018, 0.018, 0.72, 12), keyakiMat, -1.62, 0.85, -2.65, { rz: Math.PI * 0.5 });
  addMesh(backWallGrp.content, new T.CylinderGeometry(0.019, 0.019, 0.045, 12), brassMat, -1.99, 0.85, -2.65, { rz: Math.PI * 0.5 });
  addMesh(backWallGrp.content, new T.CylinderGeometry(0.019, 0.019, 0.045, 12), brassMat, -1.25, 0.85, -2.65, { rz: Math.PI * 0.5 });
  // Hanging silk cord V-lines
  addMesh(backWallGrp.content, new T.CylinderGeometry(0.004, 0.004, 0.34, 6), brassMat, -1.78, 2.31, -2.66, { rz: -0.95 });
  addMesh(backWallGrp.content, new T.CylinderGeometry(0.004, 0.004, 0.34, 6), brassMat, -1.46, 2.31, -2.66, { rz: 0.95 });

  // Ikebana Celadon Ceramic Vase & Arched Plum Branch on lacquer display stand inside Tokonoma
  addMesh(backWallGrp.content, new T.BoxGeometry(0.32, 0.026, 0.22), lacquerBlackMat, -0.94, 0.60, -2.38);
  const vasePts = [
    new T.Vector2(0.0, 0.0), new T.Vector2(0.055, 0.0), new T.Vector2(0.072, 0.05),
    new T.Vector2(0.095, 0.14), new T.Vector2(0.088, 0.21), new T.Vector2(0.042, 0.26),
    new T.Vector2(0.048, 0.30), new T.Vector2(0.036, 0.30),
  ];
  addMesh(backWallGrp.content, new T.LatheGeometry(vasePts, 24), celadonMat, -0.94, 0.612, -2.38);
  const stemCurve = new T.CatmullRomCurve3([
    new T.Vector3(-0.94, 0.88, -2.38),
    new T.Vector3(-0.98, 1.06, -2.34),
    new T.Vector3(-1.12, 1.24, -2.28),
    new T.Vector3(-1.24, 1.32, -2.25),
  ]);
  addMesh(backWallGrp.content, makeTaperedTube(stemCurve, 14, 6, 0.011, 0.004), cedarDarkMat, 0, 0, 0);
  for (const [bx, by, bz] of [[-1.02, 1.12, -2.32], [-1.14, 1.25, -2.27], [-1.23, 1.32, -2.24], [-0.88, 1.05, -2.35]]) {
    addMesh(backWallGrp.content, new T.SphereGeometry(0.024, 10, 8), vermilionMat, bx, by, bz, { cast: false });
  }

  // ── Chigaidana Staggered Display Alcove (x: -0.48..0.92, recessed to z = -2.58) ──
  addMesh(backWallGrp.content, new T.BoxGeometry(1.48, 2.54, 0.08), plasterMat, 0.22, 1.74, -2.58);
  addMesh(backWallGrp.content, new T.BoxGeometry(1.44, 0.08, 0.44), hinokiMat, 0.22, 0.50, -2.36);
  // Staggered glossy Keyaki floating shelves + vertical Ebi-zuka post
  addMesh(backWallGrp.content, new T.BoxGeometry(0.86, 0.038, 0.38), keyakiMat, -0.05, 1.38, -2.38, { edge: true });
  addMesh(backWallGrp.content, new T.BoxGeometry(0.74, 0.038, 0.38), keyakiMat, 0.54, 1.68, -2.38, { edge: true });
  addMesh(backWallGrp.content, new T.BoxGeometry(0.032, 0.30, 0.032), keyakiMat, 0.24, 1.53, -2.38);
  // Upper sliding Tenbukuro cabinet doors + tiny brass recessed Hikite pulls
  addMesh(backWallGrp.content, new T.BoxGeometry(1.44, 0.42, 0.05), hinokiMat, 0.22, 2.26, -2.19, { edge: true });
  addMesh(backWallGrp.content, new T.BoxGeometry(0.025, 0.42, 0.06), cedarDarkMat, 0.22, 2.26, -2.185);
  addMesh(backWallGrp.content, new T.CylinderGeometry(0.022, 0.022, 0.012, 14), brassMat, 0.14, 2.24, -2.16, { rx: Math.PI * 0.5 });
  addMesh(backWallGrp.content, new T.CylinderGeometry(0.022, 0.022, 0.012, 14), brassMat, 0.30, 2.24, -2.16, { rx: Math.PI * 0.5 });
  // Framed project artwork plaque (garden-specimen.webp!) on ebony easel on lower shelf
  addMesh(backWallGrp.content, new T.BoxGeometry(0.46, 0.34, 0.026), lacquerBlackMat, -0.08, 1.58, -2.38, { rx: -0.14 });
  addMesh(backWallGrp.content, new T.PlaneGeometry(0.41, 0.29), plaqueMat, -0.08, 1.58, -2.364, { rx: -0.14, cast: false });
  // Bronze tripod Koro incense burner on upper Chigaidana shelf
  const koroPts = [
    new T.Vector2(0.0, 0.0), new T.Vector2(0.04, 0.01), new T.Vector2(0.068, 0.055),
    new T.Vector2(0.058, 0.095), new T.Vector2(0.064, 0.11), new T.Vector2(0.03, 0.14), new T.Vector2(0.0, 0.155),
  ];
  addMesh(backWallGrp.content, new T.LatheGeometry(koroPts, 20), copperMat, 0.56, 1.70, -2.38);

  // ── Circular Kyoto Marumado Lattice Window on right back wall (x: 1.80, y: 1.62) ──
  addMesh(backWallGrp.content, new T.CircleGeometry(0.54, 36), shojiMat, 1.80, 1.62, -2.10, { cast: false });
  addMesh(backWallGrp.content, new T.TorusGeometry(0.55, 0.036, 14, 42), cedarDarkMat, 1.80, 1.62, -2.10);
  // Slender instanced bamboo lattice mullions crossing the circular Marumado window
  const maruMullions = [];
  for (const bx of [1.54, 1.71, 1.89, 2.06]) {
    const dx = bx - 1.80;
    const h = Math.sqrt(Math.max(0.02, 0.53 * 0.53 - dx * dx)) * 2;
    maruMullions.push({ x: bx, y: 1.62, z: -2.095, sx: 0.008, sy: h, sz: 0.008 });
  }
  for (const by of [1.44, 1.62, 1.80]) {
    const dy = by - 1.62;
    const w = Math.sqrt(Math.max(0.02, 0.53 * 0.53 - dy * dy)) * 2;
    maruMullions.push({ x: 1.80, y: by, z: -2.092, rz: Math.PI * 0.5, sx: 0.008, sy: w, sz: 0.008 });
  }
  addInstanced(backWallGrp.content, unitCyl8Geo, agedBambooMat, maruMullions, false, true);

  // ═══════════════════════════════════════════════════════════════════════
  // 3. LEFT WALL — YUKIMI-SHOJI FINE KUMIKO LATTICE & LEFT ENGAWA PILLAR
  // ═══════════════════════════════════════════════════════════════════════
  const leftWallGrp = makeOrigamiPivot(house, -2.65, 0.46, 0);

  // Structural corner & veranda eaves pillar + corbel bracket
  addMesh(leftWallGrp.content, new T.BoxGeometry(0.13, 2.62, 0.13), cedarDarkMat, -2.62, 1.76, 1.52, { edge: true });
  addMesh(leftWallGrp.content, new T.BoxGeometry(0.13, 2.60, 0.13), cedarDarkMat, -2.62, 1.68, 2.48, { edge: true });
  addMesh(leftWallGrp.content, new T.BoxGeometry(0.14, 0.11, 4.74), cedarDarkMat, -2.62, 2.98, 0.16, { edge: true });
  // Lower wainscot wall + top Kamoi track
  addMesh(leftWallGrp.content, new T.BoxGeometry(0.10, 0.52, 3.68), cedarDarkMat, -2.62, 0.72, -0.32, { edge: true });
  addMesh(leftWallGrp.content, new T.BoxGeometry(0.12, 0.09, 3.68), hinokiMat, -2.62, 2.48, -0.32);
  // Upper Ranma translucent band above Shoji
  addMesh(leftWallGrp.content, new T.BoxGeometry(0.03, 0.44, 3.60), shojiMat, -2.62, 2.74, -0.32, { cast: false });

  // 3 Sliding Yukimi-Shoji Panels — perimeter stiles, Kumiko mullions & Engawa railing batched into 1 InstancedMesh!
  const leftKumiko = [
    { x: -2.62, y: 0.92, z: 2.0, sx: 0.06, sy: 0.045, sz: 0.90 },
  ];
  for (let rz = 1.72; rz <= 2.34; rz += 0.15) {
    leftKumiko.push({ x: -2.62, y: 0.66, z: rz, sx: 0.024, sy: 0.50, sz: 0.024 });
  }
  for (let pIdx = 0; pIdx < 3; pIdx++) {
    const pz = -1.52 + pIdx * 1.18;
    const px = pIdx === 1 ? -2.59 : -2.64; // Authentic double-track depth offset
    leftKumiko.push(
      { x: px, y: 1.72, z: pz - 0.58, sx: 0.036, sy: 1.50, sz: 0.045 },
      { x: px, y: 1.72, z: pz + 0.58, sx: 0.036, sy: 1.50, sz: 0.045 },
      { x: px, y: 2.45, z: pz, sx: 0.036, sy: 0.045, sz: 1.18 },
      { x: px, y: 1.00, z: pz, sx: 0.036, sy: 0.045, sz: 1.18 }
    );
    // Upper glowing Mulberry Washi paper (y: 1.34..2.43) + lower Yukimi viewing glass (y: 1.02..1.34)
    addMesh(leftWallGrp.content, new T.BoxGeometry(0.012, 1.08, 1.14), shojiMat, px, 1.89, pz, { cast: false });
    addMesh(leftWallGrp.content, new T.BoxGeometry(0.008, 0.30, 1.14), glassMat, px, 1.17, pz, { cast: false, receive: false });
    for (let k = 1; k <= 4; k++) {
      leftKumiko.push({ x: px, y: 1.89, z: pz - 0.58 + (k / 5) * 1.16, sx: 0.024, sy: 1.08, sz: 0.015 });
    }
    for (let r = 0; r <= 5; r++) {
      leftKumiko.push({ x: px, y: 1.34 + (r / 5) * 1.08, z: pz, sx: 0.024, sy: 0.015, sz: 1.14 });
    }
  }
  addInstanced(leftWallGrp.content, unitBoxGeo, hinokiMat, leftKumiko, true, false);

  // ═══════════════════════════════════════════════════════════════════════
  // 4. RIGHT WALL — OPEN COURTYARD SHOJI, PILLAR & COPPER RAIN CHAIN (锁樋)
  // ═══════════════════════════════════════════════════════════════════════
  const rightWallGrp = makeOrigamiPivot(house, 2.65, 0.46, 0);

  // Pillars & upper eave lintel beam
  addMesh(rightWallGrp.content, new T.BoxGeometry(0.13, 2.62, 0.13), cedarDarkMat, 2.62, 1.76, 1.52, { edge: true });
  addMesh(rightWallGrp.content, new T.BoxGeometry(0.13, 2.60, 0.13), cedarDarkMat, 2.62, 1.68, 2.48, { edge: true });
  addMesh(rightWallGrp.content, new T.BoxGeometry(0.14, 0.11, 4.74), cedarDarkMat, 2.62, 2.98, 0.16, { edge: true });
  addMesh(rightWallGrp.content, new T.BoxGeometry(0.11, 0.08, 3.68), hinokiMat, 2.62, 2.48, -0.32);

  // Rear half dual-panel Shoji sliding screen (z: -2.12..-0.14) — stiles & Kumiko batched in 1 InstancedMesh!
  const rightKumiko = [];
  for (let pIdx = 0; pIdx < 2; pIdx++) {
    const pz = -1.62 + pIdx * 0.98;
    const px = pIdx === 0 ? 2.64 : 2.59;
    rightKumiko.push(
      { x: px, y: 1.48, z: pz - 0.49, sx: 0.036, sy: 1.98, sz: 0.045 },
      { x: px, y: 1.48, z: pz + 0.49, sx: 0.036, sy: 1.98, sz: 0.045 },
      { x: px, y: 2.46, z: pz, sx: 0.036, sy: 0.045, sz: 1.00 },
      { x: px, y: 0.50, z: pz, sx: 0.036, sy: 0.045, sz: 1.00 }
    );
    addMesh(rightWallGrp.content, new T.BoxGeometry(0.012, 1.92, 0.96), shojiMat, px, 1.48, pz, { cast: false });
    for (let k = 1; k <= 3; k++) {
      rightKumiko.push({ x: px, y: 1.48, z: pz - 0.48 + (k / 4) * 0.96, sx: 0.024, sy: 1.92, sz: 0.015 });
    }
    for (let r = 1; r <= 7; r++) {
      rightKumiko.push({ x: px, y: 0.52 + (r / 8) * 1.92, z: pz, sx: 0.024, sy: 0.015, sz: 0.96 });
    }
  }
  addInstanced(rightWallGrp.content, unitBoxGeo, hinokiMat, rightKumiko, true, false);

  // Copper Kusari-doi Rain Chain (stone catch basin grounded now; chain descends cleanly once roof settles in Act 4)
  addMesh(rightWallGrp.content, new T.CylinderGeometry(0.24, 0.28, 0.14, 14), stoneMat, 2.86, 0.07, 2.74);
  const rainChainGrp = new T.Group();
  rainChainGrp.position.set(2.86, 2.84, 2.74);
  const cupGeo = new T.CylinderGeometry(0.048, 0.018, 0.075, 12, 1, true);
  const cupTransforms = [];
  for (let i = 0; i < 11; i++) {
    cupTransforms.push({ x: 0, y: -0.10 - i * 0.23, z: 0 });
  }
  addInstanced(rainChainGrp, cupGeo, copperMat, cupTransforms, false);
  addMesh(rainChainGrp, new T.CylinderGeometry(0.005, 0.005, 2.60, 6), copperMat, 0, -1.30, 0, { cast: false });
  rainChainGrp.visible = false;
  house.add(rainChainGrp);

  // Woven Indigo Linen Veranda Noren (3d-cloth-material: angle-integrated fold wave, zero UV stretch)
  const noren = craft && linenMaps ? craft.createWovenNoren(T, linenMaps, agedBambooMat, envTex) : null;
  if (noren) {
    noren.group.position.set(1.94, 2.46, 1.54);
    noren.group.visible = false;
    house.add(noren.group);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // 5. CHABUDAI TEA TABLE, ZABUTON, TETSUBIN WITH STEAM, CHAWAN & ANDON
  // ═══════════════════════════════════════════════════════════════════════
  const tableGrp = makeOrigamiPivot(house, 0, 0.46, 0);

  // Lacquered Keyaki Chabudai (tabletop surface at y = 0.856) + instanced legs & stretchers
  addMesh(tableGrp.content, new T.BoxGeometry(1.58, 0.056, 0.98), keyakiMat, 0, 0.828, -0.05, { edge: true });
  addInstanced(tableGrp.content, new T.CylinderGeometry(0.036, 0.028, 0.34, 12), cedarDarkMat, [
    { x: -0.64, y: 0.635, z: -0.38, rz: 0.06, rx: -0.06 },
    { x: 0.64, y: 0.635, z: -0.38, rz: -0.06, rx: -0.06 },
    { x: -0.64, y: 0.635, z: 0.28, rz: 0.06, rx: 0.06 },
    { x: 0.64, y: 0.635, z: 0.28, rz: -0.06, rx: 0.06 },
  ]);
  const tableCedarBoxes = [
    { x: 0, y: 0.785, z: -0.05, sx: 1.42, sy: 0.048, sz: 0.84 },
    { x: -0.64, y: 0.56, z: -0.05, sx: 0.03, sy: 0.032, sz: 0.64 },
    { x: 0.64, y: 0.56, z: -0.05, sx: 0.03, sy: 0.032, sz: 0.64 },
  ];

  // 4 Sculpted Pillow-Beveled Linen Zabuton Cushions + 20 corner tassels (batched into 2 InstancedMeshes!)
  function makeZabutonGeo() {
    const geo = new T.BoxGeometry(0.60, 0.088, 0.56, 12, 4, 12);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const nx = x / 0.30, nz = z / 0.28;
      const edgeFade = Math.max(0.28, 1 - 0.52 * Math.pow(nx * nx, 2) - 0.52 * Math.pow(nz * nz, 2));
      const tuft = 1 - 0.28 * Math.exp(-(nx * nx + nz * nz) * 7.5);
      const puff = 1 + 0.24 * Math.cos(nx * Math.PI * 0.5) * Math.cos(nz * Math.PI * 0.5);
      p.setXYZ(i, x * (0.96 + 0.04 * puff), y * edgeFade * puff * tuft, z * (0.96 + 0.04 * puff));
    }
    geo.computeVertexNormals();
    return geo;
  }
  const zabutonGeo = makeZabutonGeo();
  const zabutonMats = [];
  const tasselMats = [];
  for (const [zx, zz, ry] of [[-0.42, 0.84, 0.08], [0.46, 0.86, -0.11], [-0.46, -0.92, -0.06], [0.44, -0.94, 0.09]]) {
    zabutonMats.push({ x: zx, y: 0.506, z: zz, ry });
    tasselMats.push({ x: zx, y: 0.542, z: zz, sx: 0.015, sy: 0.015, sz: 0.015 });
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const [tx, tz] of [[-0.29, -0.27], [0.29, -0.27], [-0.29, 0.27], [0.29, 0.27]]) {
      tasselMats.push({ x: zx + tx * c + tz * s, y: 0.492, z: zz - tx * s + tz * c, sx: 0.018, sy: 0.018, sz: 0.018 });
    }
  }
  addInstanced(tableGrp.content, zabutonGeo, zabutonMat, zabutonMats, true, true);
  addInstanced(tableGrp.content, unitSphereGeo, zabutonTasselMat, tasselMats, false, true);

  // Nambu Tekki Arare Hobnail Cast-Iron Tetsubin Kettle on trivet (x: 0.28, y: 0.856, z: -0.10)
  addMesh(tableGrp.content, new T.TorusGeometry(0.095, 0.012, 10, 24), ironArareMat, 0.28, 0.865, -0.10, { rx: Math.PI * 0.5 });
  const kettlePts = [
    new T.Vector2(0.0, 0.0), new T.Vector2(0.088, 0.0), new T.Vector2(0.132, 0.038),
    new T.Vector2(0.144, 0.085), new T.Vector2(0.128, 0.132), new T.Vector2(0.082, 0.158),
    new T.Vector2(0.064, 0.168), new T.Vector2(0.056, 0.164),
  ];
  addMesh(tableGrp.content, new T.LatheGeometry(kettlePts, 28), ironArareMat, 0.28, 0.868, -0.10);
  // Bronze lid & finial knob
  addMesh(tableGrp.content, new T.CylinderGeometry(0.058, 0.068, 0.018, 22), copperMat, 0.28, 1.036, -0.10);
  addMesh(tableGrp.content, new T.SphereGeometry(0.016, 12, 10), brassMat, 0.28, 1.055, -0.10);
  // Curved spout + arched forged handle
  const spoutCurve = new T.CatmullRomCurve3([
    new T.Vector3(0.16, 0.94, -0.08),
    new T.Vector3(0.09, 0.99, -0.06),
    new T.Vector3(0.06, 1.05, -0.05),
  ]);
  addMesh(tableGrp.content, makeTaperedTube(spoutCurve, 12, 8, 0.022, 0.011), ironArareMat, 0, 0, 0);
  addMesh(tableGrp.content, new T.TorusGeometry(0.118, 0.0085, 10, 28, Math.PI), ironArareMat, 0.28, 1.025, -0.10, { ry: 0.35 });

  // Sculpted Raku-yaki Chawan Matcha Bowl + Jade Matcha Foam + Bamboo Chasen Whisk + Natsume Caddy
  const chawanPts = [
    new T.Vector2(0.0, 0.0), new T.Vector2(0.042, 0.0), new T.Vector2(0.046, 0.016),
    new T.Vector2(0.082, 0.036), new T.Vector2(0.094, 0.072), new T.Vector2(0.092, 0.104),
    new T.Vector2(0.084, 0.104), new T.Vector2(0.080, 0.046), new T.Vector2(0.0, 0.025),
  ];
  addMesh(tableGrp.content, new T.LatheGeometry(chawanPts, 28), rakuCeramicMat, -0.16, 0.858, 0.14);
  addMesh(tableGrp.content, new T.CircleGeometry(0.082, 24), matchaMat, -0.16, 0.935, 0.14, { rx: -Math.PI * 0.5, cast: false });
  // Bamboo Chasen whisk standing upright
  const chasenPts = [
    new T.Vector2(0.0, 0.0), new T.Vector2(0.015, 0.0), new T.Vector2(0.014, 0.042),
    new T.Vector2(0.036, 0.078), new T.Vector2(0.032, 0.112), new T.Vector2(0.018, 0.116),
  ];
  addMesh(tableGrp.content, new T.LatheGeometry(chasenPts, 18), agedBambooMat, 0.02, 0.858, 0.22);
  // Black-lacquer Natsume tea caddy with gold ring
  addMesh(tableGrp.content, new T.CylinderGeometry(0.044, 0.034, 0.076, 20), lacquerBlackMat, 0.16, 0.896, 0.24);
  addMesh(tableGrp.content, new T.TorusGeometry(0.0445, 0.0025, 8, 22), brassMat, 0.16, 0.922, 0.24, { rx: Math.PI * 0.5 });
  // Small porcelain Yunomi teacup on cedar saucer
  addMesh(tableGrp.content, new T.CylinderGeometry(0.056, 0.048, 0.01, 18), lacquerBlackMat, 0.48, 0.861, 0.16);
  addMesh(tableGrp.content, new T.CylinderGeometry(0.04, 0.03, 0.068, 20), porcelainMat, 0.48, 0.90, 0.16);

  // Arched Open Archival Calligraphy Manuscript Folio + Inkstone + Vermilion Seal
  const folioGeo = new T.PlaneGeometry(0.46, 0.30, 18, 1);
  const fp = folioGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i);
    const arch = Math.sin(Math.min(1, Math.abs(x) / 0.23) * Math.PI) * 0.016;
    fp.setZ(i, arch);
  }
  folioGeo.computeVertexNormals();
  addMesh(tableGrp.content, folioGeo, folioMat, -0.44, 0.865, -0.14, { rx: -Math.PI * 0.5, rz: 0.14, cast: false });
  addMesh(tableGrp.content, new T.BoxGeometry(0.11, 0.022, 0.075), ironArareMat, -0.58, 0.867, 0.12, { ry: -0.22 });
  addMesh(tableGrp.content, new T.BoxGeometry(0.032, 0.046, 0.032), vermilionMat, -0.44, 0.879, 0.18, { ry: 0.3 });

  // Corner Andon Wooden Floor Lantern (x: 1.98, z: -1.48) — corner posts batched with table frame
  addMesh(tableGrp.content, new T.BoxGeometry(0.38, 0.04, 0.38), cedarDarkMat, 1.98, 0.485, -1.48, { edge: true });
  tableCedarBoxes.push({ x: 1.98, y: 1.24, z: -1.48, sx: 0.38, sy: 0.036, sz: 0.38 });
  for (const [ax, az] of [[-0.165, -0.165], [0.165, -0.165], [-0.165, 0.165], [0.165, 0.165]]) {
    tableCedarBoxes.push({ x: 1.98 + ax, y: 0.86, z: -1.48 + az, sx: 0.028, sy: 0.78, sz: 0.028 });
  }
  addInstanced(tableGrp.content, unitBoxGeo, cedarDarkMat, tableCedarBoxes, true, true);
  addMesh(tableGrp.content, new T.BoxGeometry(0.31, 0.68, 0.31), shojiMat, 1.98, 0.86, -1.48, { cast: false });
  const andonFlame = new T.Mesh(new T.SphereGeometry(0.038, 10, 8), flameMat);
  andonFlame.scale.set(0.8, 1.45, 0.8);
  andonFlame.position.set(1.98, 0.78, -1.48);
  tableGrp.content.add(andonFlame);

  // Pure-black, fog-free contact AO shadow pools (3d-wood-lighting-scorecard: alphaMap + color 0x000000 + fog:false -> zero teal haze!)
  const sharedContactAlpha = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 18, 64, 64, 62);
    grad.addColorStop(0, 'rgb(255, 255, 255)');
    grad.addColorStop(0.46, 'rgb(205, 205, 205)');
    grad.addColorStop(0.78, 'rgb(64, 64, 64)');
    grad.addColorStop(1, 'rgb(0, 0, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const texC = new T.CanvasTexture(c);
    texC.needsUpdate = true;
    return texC;
  })();
  const contactMatStrong = new T.MeshBasicMaterial({
    color: 0x000000,
    alphaMap: sharedContactAlpha,
    transparent: true,
    opacity: 0.90,
    fog: false,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const contactMatSoft = new T.MeshBasicMaterial({
    color: 0x000000,
    alphaMap: sharedContactAlpha,
    transparent: true,
    opacity: 0.68,
    fog: false,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  function makeContactShadowPool(rx, rz, opacity) {
    const mesh = new T.Mesh(unitPlaneGeo, opacity >= 0.8 ? contactMatStrong : contactMatSoft);
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.scale.set(rx, rz, 1);
    return mesh;
  }
  function addContact(parent, x, y, z, rx, rz, opacity) {
    const s = makeContactShadowPool(rx, rz, opacity);
    s.position.set(x, y, z);
    parent.add(s);
    return s;
  }
  // Batch Chabudai & prop contact pools into 2 InstancedMeshes (strong tabletop creases + soft floor AO)
  addInstanced(tableGrp.content, unitPlaneGeo, contactMatSoft, [
    { x: 0.05, y: 0.469, z: -0.05, rx: -Math.PI * 0.5, sx: 0.92, sy: 0.66, sz: 1 },
    { x: -0.42, y: 0.469, z: 0.84, rx: -Math.PI * 0.5, sx: 0.35, sy: 0.32, sz: 1 },
    { x: 0.46, y: 0.469, z: 0.86, rx: -Math.PI * 0.5, sx: 0.35, sy: 0.32, sz: 1 },
    { x: -0.46, y: 0.469, z: -0.92, rx: -Math.PI * 0.5, sx: 0.35, sy: 0.32, sz: 1 },
    { x: 0.44, y: 0.469, z: -0.94, rx: -Math.PI * 0.5, sx: 0.35, sy: 0.32, sz: 1 },
    { x: 1.98, y: 0.469, z: -1.48, rx: -Math.PI * 0.5, sx: 0.28, sy: 0.28, sz: 1 },
  ], false, false);
  addInstanced(tableGrp.content, unitPlaneGeo, contactMatStrong, [
    { x: 0.28, y: 0.858, z: -0.075, rx: -Math.PI * 0.5, sx: 0.24, sy: 0.24, sz: 1 },
    { x: 0.28, y: 0.8585, z: -0.10, rx: -Math.PI * 0.5, sx: 0.155, sy: 0.155, sz: 1 },
    { x: -0.16, y: 0.858, z: 0.14, rx: -Math.PI * 0.5, sx: 0.14, sy: 0.14, sz: 1 },
    { x: 0.02, y: 0.858, z: 0.22, rx: -Math.PI * 0.5, sx: 0.068, sy: 0.068, sz: 1 },
    { x: 0.16, y: 0.858, z: 0.24, rx: -Math.PI * 0.5, sx: 0.088, sy: 0.088, sz: 1 },
    { x: 0.48, y: 0.858, z: 0.16, rx: -Math.PI * 0.5, sx: 0.102, sy: 0.102, sz: 1 },
    { x: -0.58, y: 0.858, z: 0.12, rx: -Math.PI * 0.5, sx: 0.09, sy: 0.068, sz: 1 },
    { x: -0.44, y: 0.858, z: 0.18, rx: -Math.PI * 0.5, sx: 0.048, sy: 0.048, sz: 1 },
  ], false, false);

  // Visible wisps of warm tea steam rising gently from the Tetsubin kettle spout & lid
  const steamGroup = new T.Group();
  steamGroup.position.set(0.20, 1.06, -0.09);
  scene.add(steamGroup);
  const steamWisps = [];
  for (let i = 0; i < 7; i++) {
    const sm = new T.MeshBasicMaterial({
      map: tex.steam, transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide,
    });
    const sp = new T.Mesh(new T.PlaneGeometry(0.26, 0.26), sm);
    steamGroup.add(sp);
    steamWisps.push({ mesh: sp, mat: sm, phase: i / 7, fromSpout: i % 2 === 0 });
  }

  // ═══════════════════════════════════════════════════════════════════════
  // 6. SLOPED KYOTO KIRIZUMA KAWARA TILED ROOF, COFFERED CEILING & RAFTERS
  // ═══════════════════════════════════════════════════════════════════════
  const roofGrp = makeOrigamiPivot(house, 0, 2.98, -2.2);

  // Interior coffered Hinoki ceiling (Saobuchi-tenjo) with instanced dark transverse battens & beams
  addMesh(roofGrp.content, new T.BoxGeometry(5.36, 0.05, 4.74), hinokiMat, 0, 2.96, 0.14, { cast: false });
  const ceilingBattens = [];
  for (let cz = -1.9; cz <= 2.3; cz += 0.56) {
    ceilingBattens.push({ x: 0, y: 2.92, z: cz, sx: 5.34, sy: 0.045, sz: 0.045 });
  }
  for (const bx of [-2.55, 0, 2.55]) {
    ceilingBattens.push({ x: bx, y: 2.94, z: 0.14, sx: 0.11, sy: 0.10, sz: 4.78 });
  }
  addInstanced(roofGrp.content, unitBoxGeo, cedarDarkMat, ceilingBattens, false, true);

  // Sweeping Pitched Front & Back Roof Deck Planes (ridge at y = 4.18, z = -0.12)
  const ridgeY = 4.16, ridgeZ = -0.12;
  const frontSlopeAng = 0.355; // ~20.3 deg graceful Kyoto pitch
  const backSlopeAng = 0.405;
  const frontSlopeLen = 3.48;
  const backSlopeLen = 2.96;
  const roofW = 6.84;

  // Front pitched roof sheathing + dark fascia board
  const frontCenterZ = ridgeZ + Math.cos(frontSlopeAng) * (frontSlopeLen * 0.5);
  const frontCenterY = ridgeY - Math.sin(frontSlopeAng) * (frontSlopeLen * 0.5);
  addMesh(roofGrp.content, new T.BoxGeometry(roofW, 0.12, frontSlopeLen), cedarDarkMat, 0, frontCenterY, frontCenterZ, { rx: frontSlopeAng, edge: true });

  // Back pitched roof sheathing
  const backCenterZ = ridgeZ - Math.cos(backSlopeAng) * (backSlopeLen * 0.5);
  const backCenterY = ridgeY - Math.sin(backSlopeAng) * (backSlopeLen * 0.5);
  addMesh(roofGrp.content, new T.BoxGeometry(roofW, 0.12, backSlopeLen), cedarDarkMat, 0, backCenterY, backCenterZ, { rx: -backSlopeAng, edge: true });

  // Triangular plaster gable infill walls (Tsumakabe) on left & right gable ends
  const gableShape = new T.Shape();
  gableShape.moveTo(-2.45, 0);
  gableShape.lineTo(2.92, 0);
  gableShape.lineTo(-0.12, 1.18);
  gableShape.closePath();
  const gableGeo = new T.ExtrudeGeometry(gableShape, { depth: 0.14, bevelEnabled: false });
  gableGeo.rotateY(-Math.PI * 0.5);
  addMesh(roofGrp.content, gableGeo, plasterMat, -2.56, 2.98, 0, { edge: true });
  addMesh(roofGrp.content, gableGeo, plasterMat, 2.70, 2.98, 0, { edge: true });

  // Instanced Exposed Weathered Cedar/Engawa Eave Rafters (Taruki) cleanly proportioned under both slopes
  const rafterMats = [];
  const rafterCount = 19;
  for (let i = 0; i < rafterCount; i++) {
    const rx = lerp(-3.24, 3.24, i / (rafterCount - 1));
    rafterMats.push({ x: rx, y: frontCenterY - 0.088, z: frontCenterZ + 0.01, rx: frontSlopeAng, sx: 0.052, sy: 0.064, sz: frontSlopeLen + 0.12 });
    rafterMats.push({ x: rx, y: backCenterY - 0.088, z: backCenterZ - 0.01, rx: -backSlopeAng, sx: 0.052, sy: 0.064, sz: backSlopeLen + 0.12 });
  }
  addInstanced(roofGrp.content, unitBoxGeo, engawaMat, rafterMats);

  // Instanced Ceramic Kawara Barrel Tile Ribs (本瓦葺) + Circular Nokimarugawara Eave-End Medallions!
  const tileRibMats = [];
  const tileCapMats = [];
  const tileCols = 25;
  const frontEaveZ = ridgeZ + Math.cos(frontSlopeAng) * frontSlopeLen;
  const frontEaveY = ridgeY - Math.sin(frontSlopeAng) * frontSlopeLen;
  const backEaveZ = ridgeZ - Math.cos(backSlopeAng) * backSlopeLen;
  const backEaveY = ridgeY - Math.sin(backSlopeAng) * backSlopeLen;

  // Kasumidera 200% Under-Eave Joinery: Front/back purlin fascia (Kayaoi) & instanced carved corbel bearing blocks (Hijiki)
  addInstanced(roofGrp.content, unitBoxGeo, cedarDarkMat, [
    { x: 0, y: frontEaveY - 0.06, z: frontEaveZ - 0.05, rx: frontSlopeAng, sx: roofW + 0.06, sy: 0.075, sz: 0.08 },
    { x: 0, y: backEaveY - 0.06, z: backEaveZ + 0.05, rx: -backSlopeAng, sx: roofW + 0.06, sy: 0.075, sz: 0.08 },
  ], true, true);
  const corbelMats = [];
  for (const hx of [-2.62, -0.88, 0.88, 2.62]) {
    corbelMats.push(
      { x: hx, y: 3.04, z: 2.48, sx: 0.16, sy: 0.09, sz: 0.34 },
      { x: hx, y: 3.04, z: 1.52, sx: 0.16, sy: 0.09, sz: 0.30 }
    );
  }
  addInstanced(roofGrp.content, unitBoxGeo, keyakiMat, corbelMats, true, true);

  for (let i = 0; i < tileCols; i++) {
    const tx = lerp(-3.32, 3.32, i / (tileCols - 1));
    // Front barrel rib
    tileRibMats.push({
      x: tx, y: frontCenterY + 0.08, z: frontCenterZ,
      rx: frontSlopeAng + Math.PI * 0.5, sx: 1, sy: frontSlopeLen, sz: 1,
    });
    // Back barrel rib
    tileRibMats.push({
      x: tx, y: backCenterY + 0.08, z: backCenterZ,
      rx: -backSlopeAng + Math.PI * 0.5, sx: 1, sy: backSlopeLen, sz: 1,
    });
    // Front & Back round eave-end tile medallions (Nokimarugawara)
    tileCapMats.push({ x: tx, y: frontEaveY + 0.075, z: frontEaveZ + 0.02, rx: frontSlopeAng + Math.PI * 0.5 });
    tileCapMats.push({ x: tx, y: backEaveY + 0.075, z: backEaveZ - 0.02, rx: -backSlopeAng + Math.PI * 0.5 });
  }
  addInstanced(roofGrp.content, new T.CylinderGeometry(0.062, 0.062, 1, 8, 1, false, 0, Math.PI), kawaraTileMat, tileRibMats);
  addInstanced(roofGrp.content, new T.CylinderGeometry(0.072, 0.072, 0.06, 12), kawaraEndMat, tileCapMats, false);

  // Multi-Tier Main Roof Ridge Beam (O-mune 大栋) + Carved Gable End Onigawara Finials
  addMesh(roofGrp.content, new T.BoxGeometry(roofW + 0.14, 0.18, 0.28), kawaraTileMat, 0, ridgeY + 0.14, ridgeZ, { edge: true });
  addMesh(roofGrp.content, new T.BoxGeometry(roofW + 0.20, 0.09, 0.34), kawaraEndMat, 0, ridgeY + 0.26, ridgeZ);
  addMesh(roofGrp.content, new T.BoxGeometry(roofW + 0.10, 0.035, 0.10), copperMat, 0, ridgeY + 0.315, ridgeZ);
  for (const gx of [-roofW * 0.5 - 0.08, roofW * 0.5 + 0.08]) {
    addMesh(roofGrp.content, new T.CylinderGeometry(0.08, 0.16, 0.38, 6), kawaraEndMat, gx, ridgeY + 0.30, ridgeZ);
    addMesh(roofGrp.content, new T.SphereGeometry(0.065, 10, 8), copperMat, gx, ridgeY + 0.52, ridgeZ);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // 7. COURTYARD STONE LANTERN, TSUKUBAI & SHISHI-ODOSHI, BAMBOO FENCE
  // ═══════════════════════════════════════════════════════════════════════

  // Sculpted Multi-Tier Kasuga / Yukimi Granite Stone Lantern (x: -3.1, z: 2.2)
  const lanternGrp = makeOrigamiPivot(house, -3.1, 0, 2.2);
  const lanternShadow = makeContactShadowPool(0.56, 0.56, 0.62);
  lanternShadow.position.set(-3.1, 0.004, 2.2);
  lanternGrp.content.add(lanternShadow);
  addMesh(lanternGrp.content, new T.CylinderGeometry(0.28, 0.36, 0.18, 6), stoneMat, -3.1, 0.09, 2.2, { edge: true });
  // Contoured Lathe pedestal & column shaft with center ring
  const shaftPts = [
    new T.Vector2(0.0, 0.0), new T.Vector2(0.21, 0.0), new T.Vector2(0.14, 0.08),
    new T.Vector2(0.11, 0.34), new T.Vector2(0.145, 0.40), new T.Vector2(0.11, 0.46),
    new T.Vector2(0.12, 0.72), new T.Vector2(0.24, 0.80), new T.Vector2(0.28, 0.88), new T.Vector2(0.0, 0.88),
  ];
  addMesh(lanternGrp.content, new T.LatheGeometry(shaftPts, 6), stoneMat, -3.1, 0.17, 2.2, { edge: true });
  // Hollow pierced 6-pillar firebox (Hibukuro) instanced into 1 draw call
  const fireboxPillars = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    fireboxPillars.push({ x: -3.1 + Math.cos(a) * 0.19, y: 1.21, z: 2.2 + Math.sin(a) * 0.19, sx: 0.055, sy: 0.34, sz: 0.055 });
  }
  addInstanced(lanternGrp.content, unitBoxGeo, stoneMat, fireboxPillars, true, true);
  addMesh(lanternGrp.content, new T.CylinderGeometry(0.14, 0.14, 0.30, 6), shojiMat, -3.1, 1.21, 2.2, { cast: false });
  const lanternFlame = new T.Mesh(new T.SphereGeometry(0.055, 10, 8), flameMat);
  lanternFlame.scale.set(0.85, 1.4, 0.85);
  lanternFlame.position.set(-3.1, 1.18, 2.2);
  lanternGrp.content.add(lanternFlame);
  // Sweeping upturned hexagonal stone umbrella roof (Kasa) + lotus bud jewel finial (Hoju)
  const kasaPts = [
    new T.Vector2(0.0, 0.0), new T.Vector2(0.56, 0.04), new T.Vector2(0.46, 0.09),
    new T.Vector2(0.24, 0.24), new T.Vector2(0.12, 0.32), new T.Vector2(0.06, 0.36),
    new T.Vector2(0.095, 0.44), new T.Vector2(0.0, 0.56),
  ];
  addMesh(lanternGrp.content, new T.LatheGeometry(kasaPts, 6), stoneMat, -3.1, 1.37, 2.2, { edge: true });

  // Tsukubai Carved Water Basin & Animated Shishi-odoshi Bamboo Rocker (x: -1.95, z: 2.85)
  const tsukubaiGrp = makeOrigamiPivot(house, -1.95, 0, 2.85);
  addContact(tsukubaiGrp.content, -1.95, 0.004, 2.85, 0.46, 0.46, 0.66);
  const basinPts = [
    new T.Vector2(0.0, 0.0), new T.Vector2(0.28, 0.0), new T.Vector2(0.36, 0.16),
    new T.Vector2(0.34, 0.34), new T.Vector2(0.26, 0.36), new T.Vector2(0.22, 0.22), new T.Vector2(0.0, 0.20),
  ];
  addMesh(tsukubaiGrp.content, new T.LatheGeometry(basinPts, 18), stoneMat, -1.95, 0.0, 2.85, { edge: true });
  // Submerged dark Kyoto river pebbles visible through shallow water absorption
  for (const [px, pz, pr] of [[-1.99, 2.82, 0.042], [-1.91, 2.89, 0.036], [-1.95, 2.86, 0.030], [-1.89, 2.81, 0.028]]) {
    addMesh(tsukubaiGrp.content, makeNaturalStoneGeo(pr, pr * 0.45, pr * 0.88, px * 11), smoothStoneMat, px, 0.225, pz, { cast: false });
  }
  const shallowWater = craft ? craft.createShallowWaterBasin(T, 0.232) : null;
  let waterRipple = null;
  let rippleRingMat = null;
  if (shallowWater) {
    shallowWater.mesh.position.set(-1.95, 0.316, 2.85);
    tsukubaiGrp.content.add(shallowWater.mesh);
  } else {
    const waterMat = new T.MeshPhysicalMaterial({
      color: 0x1d3a34, roughness: 0.08, metalness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.05,
    });
    addMesh(tsukubaiGrp.content, new T.CircleGeometry(0.23, 22), waterMat, -1.95, 0.315, 2.85, { rx: -Math.PI * 0.5, cast: false });
    rippleRingMat = new T.MeshBasicMaterial({ color: 0xc8e4dc, transparent: true, opacity: 0.5, side: T.DoubleSide });
    waterRipple = new T.Mesh(new T.RingGeometry(0.03, 0.044, 24), rippleRingMat);
    waterRipple.rotation.x = -Math.PI * 0.5;
    waterRipple.position.set(-1.95, 0.319, 2.85);
    tsukubaiGrp.content.add(waterRipple);
  }
  // Bamboo Kakehi water spout + arched pouring water stream + bamboo ladle (Hishaku)
  addMesh(tsukubaiGrp.content, new T.CylinderGeometry(0.034, 0.038, 0.72, 10), bambooMat, -2.36, 0.36, 2.72);
  addMesh(tsukubaiGrp.content, new T.CylinderGeometry(0.024, 0.026, 0.44, 10), bambooMat, -2.20, 0.58, 2.78, { rz: -1.32, ry: -0.32 });
  const pourCurve = new T.CatmullRomCurve3([
    new T.Vector3(-2.02, 0.53, 2.83),
    new T.Vector3(-1.97, 0.44, 2.85),
    new T.Vector3(-1.95, 0.31, 2.85),
  ]);
  const waterStreamMat = new T.MeshPhysicalMaterial({
    color: 0xbfe2da, transparent: true, opacity: 0.62, roughness: 0.06,
  });
  const waterStream = addMesh(tsukubaiGrp.content, makeTaperedTube(pourCurve, 10, 6, 0.011, 0.007), waterStreamMat, 0, 0, 0, { cast: false });
  // Bamboo ladle resting across basin rim
  addMesh(tsukubaiGrp.content, new T.CylinderGeometry(0.007, 0.007, 0.46, 8), agedBambooMat, -1.86, 0.368, 2.94, { rz: Math.PI * 0.5, ry: 0.48 });
  addMesh(tsukubaiGrp.content, new T.CylinderGeometry(0.036, 0.032, 0.055, 12), agedBambooMat, -2.06, 0.378, 3.04);
  // Animated Shishi-odoshi bamboo rocker beside Tsukubai
  addMesh(tsukubaiGrp.content, new T.CylinderGeometry(0.018, 0.02, 0.34, 8), bambooMat, -2.38, 0.17, 3.04);
  addMesh(tsukubaiGrp.content, new T.CylinderGeometry(0.018, 0.02, 0.34, 8), bambooMat, -2.38, 0.17, 3.22);
  const shishiPivot = new T.Group();
  shishiPivot.position.set(-2.38, 0.28, 3.13);
  addMesh(shishiPivot, new T.CylinderGeometry(0.026, 0.028, 0.56, 10), bambooMat, 0.04, 0, 0, { rz: Math.PI * 0.5 });
  tsukubaiGrp.content.add(shishiPivot);

  // Kenninji-gaki Split-Bamboo Courtyard Perimeter Fence (InstancedMesh!)
  const fenceGrp = makeOrigamiPivot(house, 0, 0, -2.35);
  const fenceSlats = [];
  const fenceGeo = new T.CylinderGeometry(0.036, 0.036, 1.72, 6);
  // Rear-right wing (x: 2.75..5.45, z = -2.22)
  for (let fx = 2.82; fx <= 5.42; fx += 0.075) {
    fenceSlats.push({ x: fx, y: 0.86, z: -2.22 });
  }
  // Rear-left wing (x: -4.55..-2.75, z = -2.35)
  for (let fx = -4.50; fx <= -2.78; fx += 0.075) {
    fenceSlats.push({ x: fx, y: 0.86, z: -2.35 });
  }
  // Left garden side wing (x = -4.55, z: -2.35..1.85)
  for (let fz = -2.28; fz <= 1.82; fz += 0.075) {
    fenceSlats.push({ x: -4.55, y: 0.86, z: fz, ry: Math.PI * 0.5 });
  }
  addInstanced(fenceGrp.content, fenceGeo, agedBambooMat, fenceSlats);
  // Instanced horizontal bamboo cross-rails (Oshibuchi), cap rails, posts & hemp rope knots (-17 draw calls)
  const fenceCrossRails = [];
  for (const ry of [0.36, 1.02, 1.62]) {
    fenceCrossRails.push(
      { x: 4.12, y: ry, z: -2.18, rz: Math.PI * 0.5, sx: 0.032, sy: 2.75, sz: 0.032 },
      { x: -3.65, y: ry, z: -2.31, rz: Math.PI * 0.5, sx: 0.032, sy: 1.82, sz: 0.032 },
      { x: -4.51, y: ry, z: -0.22, rx: Math.PI * 0.5, sx: 0.032, sy: 4.24, sz: 0.032 }
    );
  }
  addInstanced(fenceGrp.content, unitCyl8Geo, bambooMat, fenceCrossRails, true, true);
  addInstanced(fenceGrp.content, unitCyl8Geo, agedBambooMat, [
    { x: 4.12, y: 1.74, z: -2.22, rz: Math.PI * 0.5, sx: 0.05, sy: 2.80, sz: 0.05 },
    { x: -3.65, y: 1.74, z: -2.35, rz: Math.PI * 0.5, sx: 0.05, sy: 1.86, sz: 0.05 },
    { x: -4.55, y: 1.74, z: -0.22, rx: Math.PI * 0.5, sx: 0.05, sy: 4.28, sz: 0.05 },
  ], true, true);
  addInstanced(fenceGrp.content, unitCyl8Geo, cedarDarkMat, [
    { x: 5.48, y: 0.91, z: -2.22, sx: 0.058, sy: 1.82, sz: 0.058 },
    { x: -4.55, y: 0.91, z: -2.35, sx: 0.058, sy: 1.82, sz: 0.058 },
    { x: -4.55, y: 0.91, z: 1.88, sx: 0.058, sy: 1.82, sz: 0.058 },
  ], true, true);
  const ropeKnots = [];
  for (const rx of [3.45, 4.75]) {
    for (const ry of [0.36, 1.02, 1.62]) {
      ropeKnots.push({ x: rx, y: ry, z: -2.18, ry: Math.PI * 0.5 });
    }
  }
  addInstanced(fenceGrp.content, new T.TorusGeometry(0.038, 0.011, 6, 10), ropeMat, ropeKnots, false, true);

  // Organic Tobi-ishi Stepping Stones & Mossy Garden Boulders (Act 4 reveal)
  const stones = [];
  for (const [sx, sz, rx, ry, rz, seed] of [
    [-0.65, 3.25, 0.36, 0.14, 0.28, 1.1],
    [0.95,  3.42, 0.40, 0.14, 0.30, 2.4],
    [1.95,  3.22, 0.38, 0.14, 0.27, 3.7],
    [2.72,  2.68, 0.35, 0.14, 0.26, 4.9],
    [-1.42, 3.22, 0.30, 0.13, 0.24, 5.5],
    // Sculptural mossy garden rocks framing the pine & stone lantern
    [4.12,  1.65, 0.52, 0.38, 0.44, 6.2],
    [3.15,  1.78, 0.34, 0.24, 0.30, 7.8],
    [-3.65, 1.72, 0.46, 0.34, 0.38, 9.1],
  ]) {
    const st = new T.Mesh(makeNaturalStoneGeo(rx, ry, rz, seed), stoneMat);
    st.position.set(sx, ry * 0.36, sz);
    st.rotation.y = seed * 0.9;
    st.castShadow = true;
    st.receiveShadow = true;
    scene.add(st);
    stones.push(st);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // 8. ACT 4: ARTISANAL TAPERED BLACK PINE (黑松) & COURTYARD FERNS
  // ═══════════════════════════════════════════════════════════════════════
  const pineGroup = new T.Group();
  pineGroup.position.set(3.55, 0, 1.15);
  scene.add(pineGroup);

  const barkMat = new T.MeshStandardMaterial({
    map: tex.bark.map, bumpMap: tex.bark.bumpMap, bumpScale: 0.032, roughness: 0.92,
  });
  const needleDarkMat = new T.MeshStandardMaterial({ color: 0x1e3824, roughness: 0.84 });
  const needleMidMat = new T.MeshStandardMaterial({ color: 0x2c4e30, roughness: 0.78 });
  const needleSunMat = patchIntroMat(new T.MeshStandardMaterial({ color: 0x436b3d, roughness: 0.74 }), 0.72);

  // Tapered gnarled black pine trunk (flares at mossy root base!)
  const trunkCurve = new T.CatmullRomCurve3([
    new T.Vector3(0.08, 0, 0.04),
    new T.Vector3(-0.14, 0.85, 0.14),
    new T.Vector3(-0.48, 1.75, -0.06),
    new T.Vector3(-0.28, 2.68, 0.18),
    new T.Vector3(-0.56, 3.45, 0.08),
    new T.Vector3(-0.78, 3.88, 0.12),
  ]);
  const trunkGeo = makeTaperedTube(trunkCurve, 40, 10, 0.21, 0.065);
  const trunkTotalIdx = trunkGeo.index.count;
  const trunkMesh = new T.Mesh(trunkGeo, barkMat);
  trunkMesh.castShadow = true;
  pineGroup.add(trunkMesh);

  // 5 Sculpted Tapered Primary Limbs framing the right Engawa without obstructing the Tokonoma bay
  const branchSpecs = [
    { pts: [[ -0.34, 1.68, 0.02 ], [ -0.78, 2.02, 0.16 ], [ -1.24, 2.26, 0.26 ]], r0: 0.092, r1: 0.028 },
    { pts: [[ -0.44, 2.08, -0.04 ], [ 0.26, 2.38, -0.26 ], [ 0.92, 2.52, -0.36 ]], r0: 0.085, r1: 0.024 },
    { pts: [[ -0.36, 2.66, 0.10 ], [ -0.92, 2.96, -0.24 ], [ -1.36, 3.12, -0.38 ]], r0: 0.075, r1: 0.022 },
    { pts: [[ -0.48, 3.08, 0.10 ], [ 0.22, 3.38, 0.34 ], [ 0.68, 3.52, 0.42 ]], r0: 0.065, r1: 0.02 },
    { pts: [[ -0.62, 3.58, 0.08 ], [ -1.16, 3.88, 0.14 ]], r0: 0.056, r1: 0.018 },
  ];
  const branchMeshes = branchSpecs.map((sp) => {
    const c = new T.CatmullRomCurve3(sp.pts.map((v) => new T.Vector3(v[0], v[1], v[2])));
    const geo = makeTaperedTube(c, 22, 8, sp.r0, sp.r1);
    const m = new T.Mesh(geo, barkMat);
    m.castShadow = true;
    pineGroup.add(m);
    return { mesh: m, totalIdx: geo.index.count };
  });

  // Layered Cloud-Pruned Pine Foliage Clusters (玉散らし — higher subdivision organic needle pads)
  const canopyPads = [];
  const tuftGeo = new T.IcosahedronGeometry(1, 2);
  const tp = tuftGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i);
    const ruff = 1 + Math.sin(x * 7.5 + z * 5.5) * 0.11 + Math.cos(y * 9.0 - x * 6.0) * 0.07;
    const flatY = y < 0 ? y * 0.26 : y * 0.52;
    tp.setXYZ(i, x * ruff, flatY, z * ruff);
  }
  tuftGeo.computeVertexNormals();

  const cloudCenters = [
    [-0.92, 2.40, 0.52, 0.66, 0.28, 0.56],
    [-0.62, 2.24, 0.40, 0.52, 0.24, 0.44],
    [0.86,  2.60, -0.34, 0.84, 0.34, 0.68],
    [-1.12, 3.24, -0.26, 0.76, 0.31, 0.62],
    [0.62,  3.58, 0.38, 0.78, 0.32, 0.64],
    [-0.96, 3.98, 0.22, 0.86, 0.35, 0.70],
    [-0.50, 4.16, 0.14, 0.92, 0.37, 0.76],
  ];
  // Layered Cloud-Pruned Pine Foliage Clusters (玉散らし — 35 sub-tufts batched into 3 InstancedMeshes, -32 draw calls!)
  const canopyPadSpecs = { dark: [], mid: [], sun: [] };
  for (const [cx, cy, cz, rx, ry, rz] of cloudCenters) {
    canopyPadSpecs.dark.push({ cx, cy, cz, ox: 0, oy: -0.03, oz: 0, sx: rx * 0.94, sy: ry * 0.64, sz: rz * 0.92 });
    canopyPadSpecs.mid.push(
      { cx, cy, cz, ox: -rx * 0.36, oy: 0.02, oz: rz * 0.22, sx: rx * 0.58, sy: ry * 0.78, sz: rz * 0.56 },
      { cx, cy, cz, ox: rx * 0.34, oy: 0.02, oz: -rz * 0.20, sx: rx * 0.56, sy: ry * 0.76, sz: rz * 0.54 },
      { cx, cy, cz, ox: -rx * 0.12, oy: 0.06, oz: -rz * 0.28, sx: rx * 0.52, sy: ry * 0.70, sz: rz * 0.50 }
    );
    canopyPadSpecs.sun.push({ cx, cy, cz, ox: 0.05, oy: 0.10, oz: 0.06, sx: rx * 0.62, sy: ry * 0.64, sz: rz * 0.56 });
  }
  const canopyInstBatches = [
    { inst: new T.InstancedMesh(tuftGeo, needleDarkMat, canopyPadSpecs.dark.length), specs: canopyPadSpecs.dark },
    { inst: new T.InstancedMesh(tuftGeo, needleMidMat, canopyPadSpecs.mid.length), specs: canopyPadSpecs.mid },
    { inst: new T.InstancedMesh(tuftGeo, needleSunMat, canopyPadSpecs.sun.length), specs: canopyPadSpecs.sun },
  ];
  const canopyDummy = new T.Object3D();
  canopyInstBatches.forEach((b) => {
    b.inst.castShadow = true;
    b.inst.receiveShadow = true;
    b.inst.visible = false;
    pineGroup.add(b.inst);
  });
  function updateCanopyScale(s) {
    const show = s > 0.01;
    for (let bi = 0; bi < canopyInstBatches.length; bi++) {
      const b = canopyInstBatches[bi];
      b.inst.visible = show;
      if (!show) continue;
      for (let i = 0; i < b.specs.length; i++) {
        const sp = b.specs[i];
        canopyDummy.position.set(sp.cx + sp.ox * s, sp.cy + sp.oy * s, sp.cz + sp.oz * s);
        canopyDummy.rotation.set(0, 0, 0);
        canopyDummy.scale.set(sp.sx * s, sp.sy * s, sp.sz * s);
        canopyDummy.updateMatrix();
        b.inst.setMatrixAt(i, canopyDummy.matrix);
      }
      b.inst.instanceMatrix.needsUpdate = true;
    }
  }

  // Lush 3D Courtyard Ferns batched into 1 InstancedMesh (28 fronds -> 1 draw call!)
  const frondGeo = new T.PlaneGeometry(0.14, 0.54, 2, 6);
  const fpos = frondGeo.attributes.position;
  for (let i = 0; i < fpos.count; i++) {
    const y = Math.max(0, fpos.getY(i) + 0.27);
    const t = clamp(y / 0.54, 0, 1);
    const taper = Math.sin(Math.pow(t, 0.75) * Math.PI);
    fpos.setX(i, fpos.getX(i) * taper);
    fpos.setY(i, y);
    fpos.setZ(i, -t * t * 0.22); // Graceful botanical droop
  }
  frondGeo.computeVertexNormals();
  const fernMat = new T.MeshStandardMaterial({ color: 0x355c34, roughness: 0.72, side: T.DoubleSide });
  const fernSpecs = [];
  for (const [fx, fz, sc] of [[3.22, 1.38, 1.05], [3.95, 0.92, 0.92], [-2.55, 2.48, 0.88], [-3.48, 2.52, 0.95]]) {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + fx;
      fernSpecs.push({ x: fx, y: 0.02, z: fz, rx: 0.62 + (k % 3) * 0.14, ry: a, sc });
    }
  }
  const fernInst = new T.InstancedMesh(frondGeo, fernMat, fernSpecs.length);
  fernInst.visible = false;
  scene.add(fernInst);
  function updateFernsScale(s) {
    const show = s > 0.02;
    fernInst.visible = show;
    if (!show) return;
    for (let i = 0; i < fernSpecs.length; i++) {
      const f = fernSpecs[i];
      canopyDummy.position.set(f.x, f.y, f.z);
      canopyDummy.rotation.set(f.rx, f.ry, 0);
      canopyDummy.scale.setScalar(f.sc * s);
      canopyDummy.updateMatrix();
      fernInst.setMatrixAt(i, canopyDummy.matrix);
    }
    fernInst.instanceMatrix.needsUpdate = true;
  }

  // Sculptural Deciduous Kyoto Sakura / Momiji Courtyard Tree beside the left stone lantern & bamboo fence
  // Transforms continuously across Spring (Sakura pink) -> Summer (Emerald) -> Fall (Momiji crimson) -> Winter (Bare branches)
  const seasonalTreeGrp = new T.Group();
  seasonalTreeGrp.position.set(-3.72, 0, 0.62);
  scene.add(seasonalTreeGrp);
  const decTrunkCurve = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0),
    new T.Vector3(0.16, 0.85, 0.14),
    new T.Vector3(0.42, 1.72, 0.36),
    new T.Vector3(0.68, 2.48, 0.58),
  ]);
  const decTrunkMesh = new T.Mesh(makeTaperedTube(decTrunkCurve, 26, 8, 0.13, 0.042), barkMat);
  decTrunkMesh.castShadow = true;
  seasonalTreeGrp.add(decTrunkMesh);
  const decLimbs = [
    [[0.26, 1.25, 0.22], [0.82, 1.68, 0.76], [1.24, 1.92, 1.08]],
    [[0.48, 1.88, 0.42], [-0.14, 2.32, 0.68], [-0.52, 2.55, 0.82]],
    [[0.56, 2.15, 0.48], [1.06, 2.58, 0.12], [1.42, 2.74, -0.10]],
  ];
  for (const pts of decLimbs) {
    const m = new T.Mesh(makeTaperedTube(new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(v[0], v[1], v[2]))), 16, 6, 0.052, 0.016), barkMat);
    m.castShadow = true;
    seasonalTreeGrp.add(m);
  }
  const seasonalFoliageMat = new T.MeshStandardMaterial({
    color: 0xc84324, emissive: 0x000000, emissiveIntensity: 0.18, roughness: 0.76,
  });
  const seasonalFoliagePads = [];
  for (const [cx, cy, cz, rx, ry, rz] of [
    [1.14, 1.96, 1.08, 0.72, 0.32, 0.62],
    [-0.54, 2.60, 0.84, 0.66, 0.30, 0.56],
    [1.24, 2.74, -0.14, 0.70, 0.33, 0.62],
    [0.58, 2.64, 0.58, 0.80, 0.36, 0.68],
  ]) {
    const pad = new T.Mesh(tuftGeo, seasonalFoliageMat);
    pad.position.set(cx, cy, cz);
    pad.userData.baseScale = new T.Vector3(rx, ry, rz);
    pad.scale.setScalar(0.001);
    pad.castShadow = true;
    seasonalTreeGrp.add(pad);
    seasonalFoliagePads.push(pad);
  }

  // Kasumidera midrib-folded individual near foliage leaves attached to fine twigs
  const nearLeafGeo = new T.PlaneGeometry(0.135, 0.135, 2, 2);
  const nlp = nearLeafGeo.attributes.position;
  for (let i = 0; i < nlp.count; i++) {
    const lx = nlp.getX(i), ly = nlp.getY(i);
    // Crisp botanical V-fold along midrib (|lx|) + gentle tip droop
    nlp.setZ(i, Math.abs(lx) * 0.34 - (ly + 0.067) * (ly + 0.067) * 0.85);
  }
  nearLeafGeo.computeVertexNormals();
  const nearLeafMat = new T.MeshStandardMaterial({
    map: tex.mapleLeaf,
    color: 0xd44926,
    alphaTest: 0.38,
    roughness: 0.58,
    side: T.DoubleSide,
  });
  const nearTwigLeaves = [];
  const twigAnchors = [
    [0.92, 1.76, 0.84], [1.18, 1.88, 1.06], [1.26, 1.94, 1.14],
    [-0.18, 2.34, 0.70], [-0.46, 2.52, 0.82], [0.98, 2.52, 0.18],
    [1.22, 2.62, -0.02], [0.68, 2.48, 0.58], [0.52, 2.36, 0.48],
  ];
  for (let tIdx = 0; tIdx < twigAnchors.length; tIdx++) {
    const [ax, ay, az] = twigAnchors[tIdx];
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + tIdx * 0.73;
      const rad = 0.14 + (k % 3) * 0.075;
      nearTwigLeaves.push({
        x: ax + Math.cos(ang) * rad,
        y: ay + ((k % 3) - 1) * 0.075,
        z: az + Math.sin(ang) * rad,
        rx: 0.38 + (k % 3) * 0.24,
        ry: ang + 0.4,
        rz: ((k % 2) ? 1 : -1) * 0.28,
        s: 0.78 + (k % 3) * 0.22,
      });
    }
  }
  const nearLeafInst = new T.InstancedMesh(nearLeafGeo, nearLeafMat, nearTwigLeaves.length);
  nearLeafInst.castShadow = false;
  seasonalTreeGrp.add(nearLeafInst);

  // Seasonal Courtyard 3D Falling Leaves (3d-falling-leaves: cambered dual-face mesh + 90-deg slip/tumble coupling)
  const leafCount = isCompactDevice ? 40 : 60;
  const leafGeo = new T.PlaneGeometry(0.145, 0.145, 2, 2);
  const lp = leafGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const lx = lp.getX(i), ly = lp.getY(i);
    lp.setZ(i, (lx * lx + ly * ly) * 1.15 - 0.006);
  }
  leafGeo.computeVertexNormals();
  const leafMat = new T.MeshStandardMaterial({
    map: tex.mapleLeaf, alphaTest: 0.36, roughness: 0.62, side: T.DoubleSide,
  });
  leafMat.onBeforeCompile = (shader) => {
    /* Subtle paler underside on gl_FrontFacing == false so edge-on tumbles read as real botanical leaves */
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\nif (!gl_FrontFacing) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.72, 0.64), 0.28); }'
    );
  };
  leafMat.customProgramCacheKey = () => 'kyotoDualFaceLeafV1';
  const leafInst = new T.InstancedMesh(leafGeo, leafMat, leafCount);
  const SEASON_LEAF_PALETTES = [
    [new T.Color(0xf7cad8), new T.Color(0xf2a6be), new T.Color(0xfce3eb), new T.Color(0xe991ae)], // Spring Sakura
    [new T.Color(0x4b7d42), new T.Color(0x6c9652), new T.Color(0x3a6436), new T.Color(0x88ab62)], // Summer
    [new T.Color(0xc94224), new T.Color(0xd96b2b), new T.Color(0x9e2a1e), new T.Color(0xe09638)], // Fall Momiji
    [new T.Color(0xeef5fc), new T.Color(0xdbe9f6), new T.Color(0xffffff), new T.Color(0xcfe0f0)], // Winter fallback
  ];
  const leafTmpCol = new T.Color();
  const leafData = Array.from({ length: leafCount }, (_, i) => {
    let bx = (Math.sin(i * 19.3) * 0.5) * 10.4;
    const bz = -1.4 + ((i * 0.73) % 7.2);
    // Keep initial leaves strictly outside the Machiya roof footprint
    if (Math.abs(bx) < 3.25 && bz < 2.95 && bz > -2.65) {
      bx = bx >= 0 ? 3.45 + (i % 5) * 0.34 : -3.45 - (i % 5) * 0.34;
    }
    return {
      baseX: bx,
      y: 0.4 + ((i * 0.37) % 4.9),
      z: bz,
      phase: i * 1.31,
      omega: 1.55 + (i % 7) * 0.24,
      rollRate: 0.55 + (i % 5) * 0.14,
      slip: 0.42 + (i % 6) * 0.09,
      dir: (i % 2 === 0 ? 1 : -1) * (0.75 + (i % 4) * 0.12),
      fall: 0.24 + (i % 5) * 0.065,
    };
  });
  const dummy = new T.Object3D();
  scene.add(leafInst);

  // Volumetric Shoji Sun Shafts + Dust, Perspective Depth Snow, and Procedural Japanese Wagtail
  const sunShafts = craft ? craft.createVolumetricShafts(T, { mobile: isCompactDevice }) : null;
  if (sunShafts) scene.add(sunShafts.group);

  const depthSnow = craft ? craft.createDepthSnow(T, { mobile: isCompactDevice }) : null;
  if (depthSnow) scene.add(depthSnow.mesh);

  const wagtail = craft ? craft.createWagtail(T, {
    onTakeoff: () => window.GardenAudio?.play('bird'),
  }) : null;
  if (wagtail) scene.add(wagtail.bird);
  fireLoader?.step(0.84);

  // ── Independent 4-Season Blend State (3d-four-seasons: [spring, summer, fall, winter]) ──
  const SEASON_PRESETS = {
    spring: [1, 0, 0, 0],
    summer: [0, 1, 0, 0],
    fall:   [0, 0, 1, 0],
    winter: [0, 0, 0, 1],
  };
  let activeSeasonKey = 'fall';
  const seasonWeights = [0, 0, 1, 0];
  let seasonTarget = SEASON_PRESETS.fall;

  const seasonBtns = [...document.querySelectorAll('#pav-seasons button')];
  function setSeason(name) {
    const key = name === 'autumn' ? 'fall' : name;
    if (!Object.prototype.hasOwnProperty.call(SEASON_PRESETS, key)) return false;
    activeSeasonKey = key;
    seasonTarget = SEASON_PRESETS[key];
    seasonBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.season === key)));
    if (isBlocked()) {
      for (let i = 0; i < 4; i++) seasonWeights[i] = seasonTarget[i];
      applySeasonalVisuals();
      applyMoodBlend(curMood, clock);
    }
    requestRenderOnce();
    return true;
  }
  seasonBtns.forEach((btn) => btn.addEventListener('click', () => setSeason(btn.dataset.season)));

  const sColSpring = new T.Color(0xf4bfd0);
  const sColSummer = new T.Color(0x326a36);
  const sColFall   = new T.Color(0xc93e22);
  const sColWinter = new T.Color(0x6e7880);
  const fernSpr = new T.Color(0x4b7b42), fernSum = new T.Color(0x2f5a32), fernFal = new T.Color(0x526332), fernWin = new T.Color(0x7c8e8a);
  const skirtSpr = new T.Color(0x223626), skirtSum = new T.Color(0x1a2d1e), skirtFal = new T.Color(0x202b1f), skirtWin = new T.Color(0x62707a);
  const sunSeasonSpr = new T.Color(0xffeef0), sunSeasonSum = new T.Color(0xffffff), sunSeasonFal = new T.Color(0xffe0b8), sunSeasonWin = new T.Color(0xd2e4f8);
  const tmpSeasonCol = new T.Color();

  function applySeasonalVisuals() {
    const [wSpr, wSum, wFal, wWin] = seasonWeights;
    seasonUniforms.uWinter.value = wWin;

    // Resolve deciduous Sakura/Momiji canopy color & winter thinning from authored bases (zero drift!)
    seasonalFoliageMat.color.setRGB(
      sColSpring.r * wSpr + sColSummer.r * wSum + sColFall.r * wFal + sColWinter.r * wWin,
      sColSpring.g * wSpr + sColSummer.g * wSum + sColFall.g * wFal + sColWinter.g * wWin,
      sColSpring.b * wSpr + sColSummer.b * wSum + sColFall.b * wFal + sColWinter.b * wWin
    );
    seasonalFoliageMat.emissive.setRGB(0.28 * wSpr + 0.08 * wFal, 0.12 * wSpr + 0.02 * wFal, 0.16 * wSpr);
    const decScale = Math.max(0.001, 1.04 * wSpr + 1.0 * wSum + 0.96 * wFal + 0.01 * wWin);
    const introGrow = introDone ? 1 : smoothstep(5.2, 6.45, introTime);
    for (const pad of seasonalFoliagePads) {
      const s = decScale * introGrow;
      pad.visible = s > 0.04;
      pad.scale.copy(pad.userData.baseScale).multiplyScalar(Math.max(0.001, s));
    }
    nearLeafMat.color.copy(seasonalFoliageMat.color).multiplyScalar(1.08);
    nearLeafMat.emissive.copy(seasonalFoliageMat.emissive);
    const nearLeafVis = decScale * introGrow;
    nearLeafInst.visible = nearLeafVis > 0.04;
    if (nearLeafInst.visible) {
      for (let i = 0; i < nearTwigLeaves.length; i++) {
        const nl = nearTwigLeaves[i];
        dummy.position.set(nl.x, nl.y, nl.z);
        dummy.rotation.set(nl.rx, nl.ry, nl.rz);
        dummy.scale.setScalar(nl.s * nearLeafVis);
        dummy.updateMatrix();
        nearLeafInst.setMatrixAt(i, dummy.matrix);
      }
      nearLeafInst.instanceMatrix.needsUpdate = true;
    }
    seasonalTreeGrp.visible = introDone || introTime > 4.4;

    // Fern & outer horizon skirt seasonal shifts
    fernMat.color.setRGB(
      fernSpr.r * wSpr + fernSum.r * wSum + fernFal.r * wFal + fernWin.r * wWin,
      fernSpr.g * wSpr + fernSum.g * wSum + fernFal.g * wFal + fernWin.g * wWin,
      fernSpr.b * wSpr + fernSum.b * wSum + fernFal.b * wFal + fernWin.b * wWin
    );
    outerSkirtMat.color.setRGB(
      skirtSpr.r * wSpr + skirtSum.r * wSum + skirtFal.r * wFal + skirtWin.r * wWin,
      skirtSpr.g * wSpr + skirtSum.g * wSum + skirtFal.g * wFal + skirtWin.g * wWin,
      skirtSpr.b * wSpr + skirtSum.b * wSum + skirtFal.b * wFal + skirtWin.b * wWin
    );

    // Preallocated particle pool color blend across all 4 seasons
    for (let i = 0; i < leafCount; i++) {
      const pi = i % 4;
      leafTmpCol.setRGB(
        SEASON_LEAF_PALETTES[0][pi].r * wSpr + SEASON_LEAF_PALETTES[1][pi].r * wSum + SEASON_LEAF_PALETTES[2][pi].r * wFal + SEASON_LEAF_PALETTES[3][pi].r * wWin,
        SEASON_LEAF_PALETTES[0][pi].g * wSpr + SEASON_LEAF_PALETTES[1][pi].g * wSum + SEASON_LEAF_PALETTES[2][pi].g * wFal + SEASON_LEAF_PALETTES[3][pi].g * wWin,
        SEASON_LEAF_PALETTES[0][pi].b * wSpr + SEASON_LEAF_PALETTES[1][pi].b * wSum + SEASON_LEAF_PALETTES[2][pi].b * wFal + SEASON_LEAF_PALETTES[3][pi].b * wWin
      );
      leafInst.setColorAt(i, leafTmpCol);
    }
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    leafMat.emissive.setRGB(0.24 * wSpr + 0.32 * wWin, 0.14 * wSpr + 0.34 * wWin, 0.18 * wSpr + 0.38 * wWin);
  }

  // ── Time-of-Day Moods (Morning -> Afternoon -> Dusk -> Moonlit Night) ──
  // Calibrated per 3d-wood-lighting-scorecard: warm key over cool restrained sky fill so wood grain & shadows read crisply
  let isCyberTheme = !!(window.GardenTheme && window.GardenTheme.isCyber());
  const MOODS = [
    { bg: new T.Color(0x18261f), fog: new T.Color(0x1b2b23), sunCol: new T.Color(0xfff1d2), sunInt: 2.75, sunPos: [6.2, 8.8, 5.6],  hemiSky: new T.Color(0x9ec0d8), hemiInt: 0.34, lamp: 0.36, shoji: 0.18, dusk: 0.0 },
    { bg: new T.Color(0x1f2d25), fog: new T.Color(0x212f27), sunCol: new T.Color(0xffe2ae), sunInt: 3.15, sunPos: [-4.5, 9.2, 6.2], hemiSky: new T.Color(0x94b8d6), hemiInt: 0.30, lamp: 0.24, shoji: 0.22, dusk: 0.18 },
    { bg: new T.Color(0x1e1818), fog: new T.Color(0x1d1717), sunCol: new T.Color(0xff944e), sunInt: 2.35, sunPos: [-7.5, 3.6, 4.8], hemiSky: new T.Color(0x7e8ca8), hemiInt: 0.28, lamp: 1.95, shoji: 0.60, dusk: 0.78 },
    { bg: new T.Color(0x091117), fog: new T.Color(0x0b141a), sunCol: new T.Color(0x88b4d8), sunInt: 1.05, sunPos: [5.0, 8.2, -5.0], hemiSky: new T.Color(0x3b5874), hemiInt: 0.26, lamp: 3.25, shoji: 0.88, dusk: 1.0 },
  ];
  const CYBER_MOODS = [
    { bg: new T.Color(0x050910), fog: new T.Color(0x060b14), sunCol: new T.Color(0x46eef0), sunInt: 2.25, sunPos: [6.2, 8.8, 5.6],  hemiSky: new T.Color(0x1c3a56), hemiInt: 0.30, lamp: 2.15, shoji: 0.58, dusk: 0.92 },
    { bg: new T.Color(0x070d18), fog: new T.Color(0x091120), sunCol: new T.Color(0x72f6ff), sunInt: 2.55, sunPos: [-4.5, 9.2, 6.2], hemiSky: new T.Color(0x224668), hemiInt: 0.32, lamp: 1.85, shoji: 0.52, dusk: 0.86 },
    { bg: new T.Color(0x080712), fog: new T.Color(0x0a0917), sunCol: new T.Color(0xff6082), sunInt: 2.10, sunPos: [-7.5, 3.6, 4.8], hemiSky: new T.Color(0x1e3c5a), hemiInt: 0.28, lamp: 2.65, shoji: 0.78, dusk: 0.96 },
    { bg: new T.Color(0x03050a), fog: new T.Color(0x04070e), sunCol: new T.Color(0x3cf2e6), sunInt: 1.35, sunPos: [5.0, 8.2, -5.0], hemiSky: new T.Color(0x142b44), hemiInt: 0.24, lamp: 3.20, shoji: 0.94, dusk: 1.0 },
  ];

  const tmpCol = new T.Color();
  const moodBgSpr = new T.Color(0x2a3330);
  const moodBgWin = new T.Color(0x1b2631);
  const moodFogSpr = new T.Color(0x3a3c3c);
  const moodFogWin = new T.Color(0x283542);
  const moodHemiWin = new T.Color(0xd2e4f6);
  const lampPaletteGarden = {
    room: new T.Color(0xffbe74),
    tokonoma: new T.Color(0xffe1ad),
    andon: new T.Color(0xffa94e),
    lantern: new T.Color(0xffa44a),
    shoji: new T.Color(0xffc97a),
  };
  const lampPaletteCyber = {
    room: new T.Color(0x42e8f0),
    tokonoma: new T.Color(0xffaa38),
    andon: new T.Color(0xff4b6e),
    lantern: new T.Color(0x3cf2e6),
    shoji: new T.Color(0x2ee6e0),
  };
  function applyMoodBlend(moodFloat, clockSec = 0) {
    const table = isCyberTheme ? CYBER_MOODS : MOODS;
    const m = clamp(moodFloat, 0, table.length - 1);
    const i0 = Math.floor(m);
    const i1 = Math.min(table.length - 1, i0 + 1);
    const u = m - i0;
    const A = table[i0], B = table[i1];
    const [wSpr, wSum, wFal, wWin] = seasonWeights;

    tmpCol.copy(A.bg).lerp(B.bg, u);
    // Subtle seasonal atmosphere offset computed fresh from Time-of-Day base (zero drift)
    if (!isCyberTheme) {
      if (wSpr > 0.01) tmpCol.lerp(moodBgSpr, wSpr * 0.26);
      if (wWin > 0.01) tmpCol.lerp(moodBgWin, wWin * 0.42);
    }
    scene.background.copy(tmpCol);

    scene.fog.color.copy(A.fog).lerp(B.fog, u);
    if (!isCyberTheme) {
      if (wSpr > 0.01) scene.fog.color.lerp(moodFogSpr, wSpr * 0.25);
      if (wWin > 0.01) scene.fog.color.lerp(moodFogWin, wWin * 0.44);
    }
    panoUniforms.uFogCol.value.copy(scene.fog.color);
    panoUniforms.uDusk.value = lerp(A.dusk, B.dusk, u);

    tmpSeasonCol.setRGB(
      sunSeasonSpr.r * wSpr + sunSeasonSum.r * wSum + sunSeasonFal.r * wFal + sunSeasonWin.r * wWin,
      sunSeasonSpr.g * wSpr + sunSeasonSum.g * wSum + sunSeasonFal.g * wFal + sunSeasonWin.g * wWin,
      sunSeasonSpr.b * wSpr + sunSeasonSum.b * wSum + sunSeasonFal.b * wFal + sunSeasonWin.b * wWin
    );
    sunLight.color.copy(A.sunCol).lerp(B.sunCol, u);
    if (!isCyberTheme) sunLight.color.multiply(tmpSeasonCol);
    sunLight.intensity = lerp(A.sunInt, B.sunInt, u) * (1.02 * wSpr + 1.12 * wSum + 1.0 * wFal + 0.88 * wWin);
    sunLight.position.set(
      lerp(A.sunPos[0], B.sunPos[0], u),
      lerp(A.sunPos[1], B.sunPos[1], u),
      lerp(A.sunPos[2], B.sunPos[2], u)
    );
    hemiLight.color.copy(A.hemiSky).lerp(B.hemiSky, u);
    if (!isCyberTheme) hemiLight.color.lerp(moodHemiWin, wWin * 0.45);
    hemiLight.intensity = lerp(A.hemiInt, B.hemiInt, u) * (1.04 * wSpr + 1.0 * wSum + 0.98 * wFal + 1.12 * wWin);

    const pal = isCyberTheme ? lampPaletteCyber : lampPaletteGarden;
    roomLamp.color.copy(pal.room);
    tokonomaLight.color.copy(pal.tokonoma);
    andonLight.color.copy(pal.andon);
    gardenLanternLight.color.copy(pal.lantern);
    shojiMat.emissive.copy(pal.shoji);

    const flicker = 1 + Math.sin(clockSec * 5.7) * 0.04 + Math.cos(clockSec * 9.3) * 0.025;
    const winterWarmth = 1 + wWin * 0.35;
    const lampBase = lerp(A.lamp, B.lamp, u) * winterWarmth;
    roomLamp.intensity = lampBase;
    tokonomaLight.intensity = 0.22 + lampBase * 0.34;
    andonLight.intensity = (0.28 + lampBase * 0.66) * flicker;
    gardenLanternLight.intensity = (0.32 + lampBase * 0.76) * flicker;
    shojiMat.emissiveIntensity = lerp(A.shoji, B.shoji, u) + wWin * 0.14;
  }

  // ── 5-Chapter Scroll Tour Camera Keyframes with Physical 36mm Full-Frame Focal Lengths (control-camera-lenses) ──
  const SENSOR_H_MM = 20.25;
  const focalToFov = (mm) => (2 * Math.atan(SENSOR_H_MM / (2 * mm)) * 180) / Math.PI;
  const KEYFRAMES = [
    // 01 Engawa establishing (29mm): tiled gable eaves, linen noren, rain chain, black pine
    { pos: new T.Vector3(3.65, 2.38, 6.55), target: new T.Vector3(0.05, 1.32, -0.15), focalMm: 29, fov: focalToFov(29), mood: 0.0 },
    // 02 Tokonoma, Chigaidana, Marumado & Yukimi-Shoji interior (28mm)
    { pos: new T.Vector3(1.56, 1.50, 2.98), target: new T.Vector3(-0.48, 1.48, -1.92), focalMm: 28, fov: focalToFov(28), mood: 1.0 },
    // 03 Chabudai Tea Craft close-up (38mm): hobnail Tetsubin, Raku Chawan, whisk & folio
    { pos: new T.Vector3(1.18, 1.52, 1.62), target: new T.Vector3(-0.02, 0.90, -0.02), focalMm: 38, fov: focalToFov(38), mood: 1.6 },
    // 04 Roji Moss Courtyard (30mm): optical shallow-water Tsukubai, Shishi-odoshi, stone lantern & pine
    { pos: new T.Vector3(-1.15, 1.78, 6.45), target: new T.Vector3(-1.55, 0.88, 2.25), focalMm: 30, fov: focalToFov(30), mood: 2.35 },
    // 05 Moonlit Finale (27mm): warm shoji & andon lantern silhouette beneath atmospheric night sky
    { pos: new T.Vector3(-4.35, 2.85, 6.85), target: new T.Vector3(0.1, 1.38, 0.0), focalMm: 27, fov: focalToFov(27), mood: 3.0 },
  ];
  const camCurvePos = new T.CatmullRomCurve3(KEYFRAMES.map((k) => k.pos), false, 'centripetal');
  const camCurveTarget = new T.CatmullRomCurve3(KEYFRAMES.map((k) => k.target), false, 'centripetal');

  // ── Four-Act Intro Timeline (0 -> 6.8s) ──
  const INTRO_DUR = 6.8;
  const skipParam = new URLSearchParams(location.search).get('skipIntro') === '1';
  let introTime = skipParam || isBlocked() ? INTRO_DUR : 0;
  let introDone = introTime >= INTRO_DUR;
  let userMood = 'auto';
  let orbitMode = false;

  const introPill = document.getElementById('intro-pill');
  const introPhaseEl = document.getElementById('intro-phase');
  const introFillEl = document.getElementById('intro-fill');
  const chapters = [...document.querySelectorAll('.pav-chapter')];
  const railBtns = [...document.querySelectorAll('#pav-rail button')];

  function applyIntro(t) {
    const p = clamp(t / INTRO_DUR, 0, 1);
    if (introFillEl) introFillEl.style.transform = `scaleX(${p.toFixed(4)})`;

    // Act 1: 1:1 Archival Floorplan wet ink sweep (0 -> 1.3s)
    bpUniforms.uDraw.value = lerp(0.0, 1.42, smoothstep(0.0, 1.32, t));
    bpUniforms.uFade.value = 1 - smoothstep(3.4, 4.4, t);
    bpFloorPlane.visible = bpUniforms.uFade.value > 0.01;

    // Background paper -> living atmosphere & misty cedar panorama
    const realW = smoothstep(3.15, 4.55, t);
    groundMesh.visible = realW > 0.05;
    outerSkirt.visible = realW > 0.05;
    panoUniforms.uOpacity.value = smoothstep(3.6, 5.1, t);
    panoCylinder.visible = panoUniforms.uOpacity.value > 0.01;

    // Act 2: Origami hinges folding cleanly along real architectural floor seams (1.22 -> 3.15s)
    setFoldHinge(deckGrp, smoothstep(1.22, 2.05, t), 'x', -Math.PI * 0.5);
    setFoldHinge(backWallGrp, smoothstep(1.42, 2.42, t), 'x', Math.PI * 0.5);
    setFoldHinge(leftWallGrp, smoothstep(1.58, 2.58, t), 'z', -Math.PI * 0.5);
    setFoldHinge(rightWallGrp, smoothstep(1.72, 2.68, t), 'z', Math.PI * 0.5);
    setFoldHinge(fenceGrp, smoothstep(1.82, 2.75, t), 'x', Math.PI * 0.5);
    setFoldHinge(tableGrp, smoothstep(2.02, 2.88, t), 'x', -Math.PI * 0.5);
    setFoldHinge(lanternGrp, smoothstep(2.15, 2.95, t), 'z', Math.PI * 0.5);
    setFoldHinge(tsukubaiGrp, smoothstep(2.28, 3.05, t), 'x', -Math.PI * 0.5);
    // Roof folds smoothly AFTER kintsugi wavefront & forward camera arc clear the roofline
    setFoldHinge(roofGrp, smoothstep(4.35, 5.35, t), 'x', -Math.PI * 0.42);

    // Act 3: Clay -> Kintsugi Gold/Sumi Wavefront -> PBR (3.1 -> 4.65s)
    introUniforms.uIntroPaper.value = 1 - smoothstep(4.3, 4.85, t);
    introUniforms.uIntroWave.value = lerp(-6.8, 7.6, smoothstep(3.1, 4.65, t));
    introUniforms.uIntroWaveGlow.value =
      smoothstep(3.05, 3.35, t) * (1 - smoothstep(4.45, 4.85, t));
    bpEdgeMat.opacity = (1 - smoothstep(3.2, 4.35, t)) * 0.72;
    for (const l of edgeLines) l.visible = bpEdgeMat.opacity > 0.02;

    // Act 4: Living Black Pine Growth, Ferns, Stones & Steam (4.35 -> 6.55s)
    const growT = smoothstep(4.35, 5.95, t);
    const trunkDraw = Math.floor(trunkTotalIdx * (1 - Math.pow(1 - growT, 2.5)));
    trunkGeo.setDrawRange(0, trunkDraw);
    trunkMesh.visible = trunkDraw > 0;

    const brT = smoothstep(4.92, 6.18, t);
    for (const b of branchMeshes) {
      const cnt = Math.floor(b.totalIdx * (1 - Math.pow(1 - brT, 2.2)));
      b.mesh.geometry.setDrawRange(0, cnt);
      b.mesh.visible = cnt > 0;
    }
    const padT = smoothstep(5.32, 6.55, t);
    const backEase = padT <= 0 ? 0 : padT >= 1 ? 1 : 1 + 1.8 * Math.pow(padT - 1, 3) + 0.8 * Math.pow(padT - 1, 2);
    updateCanopyScale(padT > 0.01 ? Math.max(0.001, backEase) : 0);
    updateFernsScale(padT > 0.02 ? Math.max(0.001, clamp(backEase, 0.001, 1.06)) : 0);
    renderer.shadowMap.needsUpdate = true;
    for (const st of stones) st.visible = growT > 0.05;
    // Rain chain descends smoothly only once the roof eave settles into place
    const chainT = smoothstep(5.0, 5.65, t);
    rainChainGrp.visible = chainT > 0.02;
    rainChainGrp.scale.set(1, Math.max(0.01, chainT), 1);
    if (noren) {
      noren.group.visible = chainT > 0.05;
      noren.group.scale.set(1, Math.max(0.01, chainT), 1);
    }
    leafInst.visible = t > 5.35;
    steamGroup.visible = t > 4.6;
    waterStream.visible = t > 4.2;

    // Forward-arcing crane descent keeping Acts 1–3 interior & wavefront 100% unobstructed
    const camT = smoothstep(1.1, 6.65, t);
    const heroK = KEYFRAMES[0];
    camera.position.set(
      lerp(0, heroK.pos.x, Math.pow(camT, 0.65)),
      lerp(13.6, heroK.pos.y, Math.pow(camT, 0.88)),
      lerp(0.02, heroK.pos.z, Math.pow(camT, 0.46))
    );
    camera.lookAt(lerp(0, heroK.target.x, camT), lerp(0, heroK.target.y, camT), lerp(0, heroK.target.z, camT));
    camera.fov = lerp(34, heroK.fov, camT);
    camera.updateProjectionMatrix();

    if (realW < 0.99) {
      applyMoodBlend(0, 0);
      scene.background.lerp(new T.Color(0xf3eee1), 1 - realW);
      scene.fog.density = lerp(0.002, 0.036, realW);
    }

    if (introPhaseEl) {
      introPhaseEl.textContent =
        t < 1.3 ? '01 · 归档平面图' :
        t < 3.15 ? '02 · 黏土折纸立起' :
        t < 4.55 ? '03 · 金墨材质波前' : '04 · 庭院生机生长';
    }

    if (t >= INTRO_DUR) {
      introDone = true;
      document.body.classList.add('intro-ready');
      introPill?.classList.add('is-done');
    } else {
      introDone = false;
      document.body.classList.remove('intro-ready');
      introPill?.classList.remove('is-done');
    }
  }

  // ── Clamped Free Orbit Controls ──
  let orbYaw = 0.5, orbPitch = 0.32, orbDist = 7.4;
  let orbTargetYaw = 0.5, orbTargetPitch = 0.32, orbTargetDist = 7.4;
  let orbDragging = false, orbPrev = null;

  function setOrbitMode(on) {
    orbitMode = !!on;
    document.body.classList.toggle('orbit-mode', orbitMode);
    document.getElementById('pav-orbit')?.setAttribute('aria-pressed', String(orbitMode));
    const banner = document.getElementById('orbit-banner');
    if (banner) banner.hidden = !orbitMode;
    if (orbitMode) {
      if (!introDone) { introTime = INTRO_DUR; applyIntro(INTRO_DUR); }
      const offset = camera.position.clone().sub(new T.Vector3(0, 1.35, 0));
      orbDist = orbTargetDist = clamp(offset.length(), 2.8, 12.2);
      orbYaw = orbTargetYaw = Math.atan2(offset.x, offset.z);
      orbPitch = orbTargetPitch = clamp(Math.asin(clamp(offset.y / orbDist, -0.9, 0.9)), 0.12, 1.05);
    }
    requestRenderOnce();
  }

  const activePointers = new Map();
  let prevPinchDist = 0;

  // ── Spatial Oriental Curatorial Callouts & 3-Mark Exploration Trail (design-spatial-ar-readouts + environmental-mystery) ──
  const MARKS_STORAGE_KEY = 'qg_pavilion_marks_v1';
  const VALID_MARKS = new Set(['松', '茶', '竹']);
  const foundMarks = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(MARKS_STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) saved.forEach((m) => { if (VALID_MARKS.has(m)) foundMarks.add(m); });
  } catch {}
  function persistMarks() {
    try { localStorage.setItem(MARKS_STORAGE_KEY, JSON.stringify([...foundMarks])); } catch {}
  }

  let steamBoostUntil = 0;
  let lanternBoostUntil = 0;
  let shishiForceUntil = 0;

  const ARTIFACTS = [
    {
      id: 'scroll',
      mark: '松',
      kicker: 'TOKONOMA · 印记「松」',
      label: '水墨挂轴',
      title: '床之间 · 水墨松桥丝绸挂轴',
      sub: '五枚缎丝绸裱边 · 榉木轴头 · 静谧花园卷一原稿',
      body: '这幅悬于床之间的挂轴与主站卷一的湿墨松桥同源。裱边以五枚缎织纹法线与各向异性丝光勾勒，光线斜掠时可辨经纬走向。已拾取首枚印记「松」。',
      anchor: new T.Vector3(-1.62, 1.62, -2.58),
      hitRadius: 0.52,
    },
    {
      id: 'kettle',
      mark: '茶',
      kicker: 'CHABUDAI · 印记「茶」',
      label: '霰纹铁瓶',
      title: '茶案 · 南部霰纹铸铁瓶',
      sub: '铸铁凹凸霰纹 · 青铜盖钮 · 实时升腾茶烟',
      body: '壶身以真导体金属反射模型承接左侧雪见障子的冷暖天光，轻触壶身便能见微烟缓缓舒卷。与案头乐烧抹茶碗、黑漆枣共构一席静默茶事。已拾取次枚印记「茶」。',
      anchor: new T.Vector3(0.28, 1.06, -0.10),
      hitRadius: 0.34,
      onInteract() { steamBoostUntil = clock + 4.5; },
    },
    {
      id: 'folio',
      mark: null,
      kicker: 'MANUSCRIPT · 案头手稿',
      label: '案头卷册',
      title: '静谧花园 · 案头手稿卷册',
      sub: '楮皮和纸摊页 · 朱砂方印 · 零构建原生档案',
      body: '摊开在榉木低案一角的是主站卷二的纸面缩影：每一篇想法按「萌芽 → 修枝 → 常青」慢慢生长，随时可返回主站翻开 3D 曲面实体书细读。',
      anchor: new T.Vector3(-0.44, 0.92, -0.14),
      hitRadius: 0.34,
    },
    {
      id: 'tsukubai',
      mark: '竹',
      kicker: 'ROJI COURTYARD · 印记「竹」',
      label: '蹲踞鹿威',
      title: '苔庭 · 蹲踞水钵与竹制鹿威',
      sub: '浅水三通道光学吸收 · 菲涅尔倒影 · 竹击拟音',
      body: '清水自竹笕落入花岗岩水钵，水底暗石随深浅呈现线性光吸收与连续涟漪；一旁鹿威蓄水倾覆，叩石作响（开启右上角「声」可闻清越竹音）。已拾取末枚印记「竹」。',
      anchor: new T.Vector3(-2.05, 0.48, 2.90),
      hitRadius: 0.56,
      onInteract() {
        shishiForceUntil = clock + 1.1;
        shallowWater?.triggerPulse(clock);
        window.GardenAudio?.play('shishi');
      },
    },
    {
      id: 'lantern',
      mark: null,
      kicker: 'KASUGA LANTERN · 庭院石灯',
      label: '春日石灯',
      title: '苔庭 · 春日六角花岗岩石灯笼',
      sub: '镂空火袋 · 暖焰明灭 · 白鹡鸰栖息处',
      body: '六角镂空火袋在暮色与月夜里自动提亮，与茶阁暖色障子遥相呼应；庭中白鹡鸰常于石灯檐角与蹲踞钵沿之间往返轻跃。',
      anchor: new T.Vector3(-3.10, 1.32, 2.20),
      hitRadius: 0.52,
      onInteract() {
        lanternBoostUntil = clock + 4.5;
        wagtail?.triggerHop();
      },
    },
  ];

  const HIDDEN_COLOPHON = {
    kicker: 'SECRET COLOPHON · 三印齐聚已解锁',
    title: '茶阁营造手记 · 静谧花园别卷',
    sub: '松 · 茶 · 竹 三印归档完成',
    body: '感谢你细细走过这座茶阁的每一处角落。它从一张 1:1 归档建筑平面图起步，不依赖任何构建工具与外部模型库，用纯手工代码折起六叠榻榻米、细组子雪见障子、蓝染麻布暖帘、霰纹铁瓶与一池浅水。愿这座静谧居所，在你疲惫时总能留出一盏安静的茶光。',
  };

  const calloutsWrap = document.getElementById('pav-callouts');
  const inspectCard = document.getElementById('pav-inspect');
  const inspectKicker = document.getElementById('pav-inspect-kicker');
  const inspectTitle = document.getElementById('pav-inspect-title');
  const inspectSub = document.getElementById('pav-inspect-sub');
  const inspectBody = document.getElementById('pav-inspect-body');
  const inspectClose = document.getElementById('pav-inspect-close');
  const colophonBtn = document.getElementById('pav-colophon-btn');
  const notesBtn = document.getElementById('pav-notes');
  const rainBtn = document.getElementById('pav-rain');
  const lensReadout = document.getElementById('pav-lens-readout');
  const mapBtn = document.getElementById('pav-map-btn');
  const minimapEl = document.getElementById('pav-minimap');
  const minimapClose = document.getElementById('pav-minimap-close');
  const minimapCam = document.getElementById('pav-map-cam');
  const minimapBtns = [...document.querySelectorAll('#pav-minimap-stations button')];
  const macroBtn = document.getElementById('pav-macro-btn');

  let showCallouts = !isCompactDevice;
  let showMinimap = false;
  let activeArtifactId = null;
  let macroInspect = false;
  let curZoom = 1.0;
  let curFocusBlur = 0.0;
  const focusCenterUv = { x: 0.5, y: 0.5 };
  let rainActive = false;
  let rainWeight = 0;

  function setMinimap(open) {
    showMinimap = !!open;
    if (minimapEl) minimapEl.hidden = !showMinimap;
    mapBtn?.setAttribute('aria-pressed', String(showMinimap));
    if (showMinimap) updateMinimapCamera();
  }
  mapBtn?.addEventListener('click', () => setMinimap(!showMinimap));
  minimapClose?.addEventListener('click', () => setMinimap(false));
  minimapBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      if (!introDone) { introTime = INTRO_DUR; applyIntro(INTRO_DUR); }
      if (orbitMode) setOrbitMode(false);
      setMacroInspect(false);
      chapters[idx]?.scrollIntoView({ behavior: isBlocked() ? 'instant' : 'smooth' });
      requestRenderOnce();
    });
  });

  function setMacroInspect(on) {
    macroInspect = !!(on && activeArtifactId && activeArtifactId !== 'colophon');
    macroBtn?.setAttribute('aria-pressed', String(macroInspect));
    if (macroBtn) macroBtn.textContent = macroInspect ? '复位 1×' : '微距 2×';
    requestRenderOnce();
  }
  macroBtn?.addEventListener('click', () => setMacroInspect(!macroInspect));

  const mapLookDir = new T.Vector3();
  let lastMapTransform = '';
  function updateMinimapCamera() {
    if (!showMinimap || !minimapCam) return;
    const mx = clamp(camera.position.x * 10, -48, 48);
    const mz = clamp(camera.position.z * 10, -32, 74);
    camera.getWorldDirection(mapLookDir);
    // SVG local cone points along -Y (world -Z); clockwise degrees around +Y is atan2(dx, -dz)
    const deg = (Math.atan2(mapLookDir.x, -mapLookDir.z) * 180) / Math.PI;
    const tf = `translate(${mx.toFixed(1)} ${mz.toFixed(1)}) rotate(${deg.toFixed(1)})`;
    if (tf !== lastMapTransform) {
      lastMapTransform = tf;
      minimapCam.setAttribute('transform', tf);
    }
  }

  // Lightweight invisible raycast hit spheres for clicking 3D artifacts directly
  const hitMeshes = [];
  const hitGeo = new T.SphereGeometry(1, 8, 6);
  const hitMat = new T.MeshBasicMaterial({ visible: false });
  ARTIFACTS.forEach((art) => {
    const m = new T.Mesh(hitGeo, hitMat);
    m.position.copy(art.anchor);
    m.scale.setScalar(art.hitRadius);
    m.userData.artifactId = art.id;
    scene.add(m);
    hitMeshes.push(m);
  });
  const raycaster = new T.Raycaster();
  const ndcClick = new T.Vector2();

  const calloutEls = new Map();
  if (calloutsWrap) {
    ARTIFACTS.forEach((art) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pav-callout';
      btn.dataset.artifact = art.id;
      btn.innerHTML = `<span class="pav-callout-dot" aria-hidden="true"></span><span>${art.label}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        inspectArtifact(art.id);
      });
      calloutsWrap.appendChild(btn);
      calloutEls.set(art.id, btn);
    });
  }

  function syncMarkBadges() {
    const chips = document.querySelectorAll('.pav-seal-chip');
    chips.forEach((chip) => {
      chip.classList.toggle('is-found', foundMarks.has(chip.dataset.mark));
    });
    ARTIFACTS.forEach((art) => {
      const btn = calloutEls.get(art.id);
      if (!btn) return;
      btn.classList.toggle('is-found', !!(art.mark && foundMarks.has(art.mark)));
      btn.classList.toggle('is-active', art.id === activeArtifactId);
    });
    if (colophonBtn) colophonBtn.hidden = foundMarks.size < 3;
  }

  function inspectArtifact(id) {
    const art = ARTIFACTS.find((a) => a.id === id);
    if (!art || !inspectCard) return;
    activeArtifactId = id;
    const isNewMark = !!(art.mark && !foundMarks.has(art.mark));
    if (art.mark) {
      foundMarks.add(art.mark);
      persistMarks();
    }
    if (art.onInteract) art.onInteract();
    if (isNewMark) {
      window.GardenAudio?.play('bell', { step: foundMarks.size - 1 });
    } else {
      window.GardenAudio?.play('ripple', { step: 1 });
    }
    if (inspectKicker) inspectKicker.textContent = art.kicker;
    if (inspectTitle) inspectTitle.textContent = art.title;
    if (inspectSub) inspectSub.textContent = art.sub;
    if (inspectBody) inspectBody.textContent = art.body;
    if (macroBtn) macroBtn.hidden = false;
    inspectCard.hidden = false;
    document.body.classList.add('inspect-open');
    syncMarkBadges();
    requestRenderOnce();
  }

  function openHiddenColophon() {
    if (!inspectCard) return;
    activeArtifactId = 'colophon';
    setMacroInspect(false);
    if (macroBtn) macroBtn.hidden = true;
    if (inspectKicker) inspectKicker.textContent = HIDDEN_COLOPHON.kicker;
    if (inspectTitle) inspectTitle.textContent = HIDDEN_COLOPHON.title;
    if (inspectSub) inspectSub.textContent = HIDDEN_COLOPHON.sub;
    if (inspectBody) inspectBody.textContent = HIDDEN_COLOPHON.body;
    inspectCard.hidden = false;
    document.body.classList.add('inspect-open');
    window.GardenAudio?.play('bell', { step: 2 });
    syncMarkBadges();
  }

  inspectClose?.addEventListener('click', () => {
    if (inspectCard) inspectCard.hidden = true;
    document.body.classList.remove('inspect-open');
    activeArtifactId = null;
    setMacroInspect(false);
    syncMarkBadges();
  });
  colophonBtn?.addEventListener('click', openHiddenColophon);

  function syncCalloutsToggle() {
    calloutsWrap?.classList.toggle('is-hidden', !showCallouts);
    notesBtn?.setAttribute('aria-pressed', String(showCallouts));
  }
  notesBtn?.addEventListener('click', () => {
    showCallouts = !showCallouts;
    syncCalloutsToggle();
    requestRenderOnce();
  });
  syncCalloutsToggle();
  syncMarkBadges();

  function setRain(on) {
    rainActive = !!on;
    rainBtn?.setAttribute('aria-pressed', String(rainActive));
    rainBtn?.classList.toggle('is-rain-on', rainActive);
    window.GardenAudio?.setRain?.(rainActive);
    requestRenderOnce();
  }
  rainBtn?.addEventListener('click', () => setRain(!rainActive));

  const projEye = new T.Vector3();
  const projNdc = new T.Vector3();
  const calloutCache = new Map();
  function updateCalloutProjections() {
    if (!showCallouts || !introDone || !calloutsWrap) return;
    const w = cssWidth || window.innerWidth;
    const h = cssHeight || window.innerHeight;
    for (let i = 0; i < ARTIFACTS.length; i++) {
      const art = ARTIFACTS[i];
      const el = calloutEls.get(art.id);
      if (!el) continue;
      projEye.copy(art.anchor).applyMatrix4(camera.matrixWorldInverse);
      projNdc.copy(art.anchor).project(camera);
      const inView = projEye.z < -0.55 && Math.abs(projNdc.x) <= 0.94 && Math.abs(projNdc.y) <= 0.88 && projNdc.z <= 1;
      let prev = calloutCache.get(art.id);
      if (!prev) {
        prev = { vis: null, tf: '' };
        calloutCache.set(art.id, prev);
      }
      if (!inView) {
        if (prev.vis !== false) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          prev.vis = false;
        }
        continue;
      }
      const x = (projNdc.x * 0.5 + 0.5) * w;
      const y = (0.5 - projNdc.y * 0.5) * h;
      const tf = `translate3d(${(x - 14).toFixed(1)}px, ${(y - 16).toFixed(1)}px, 0)`;
      if (tf !== prev.tf) {
        el.style.transform = tf;
        prev.tf = tf;
      }
      if (prev.vis !== true) {
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        prev.vis = true;
      }
    }
  }

  let downClient = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) {
      downClient = { x: e.clientX, y: e.clientY };
    }
    if (!orbitMode) return;
    canvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 1) {
      orbDragging = true;
      orbPrev = { x: e.clientX, y: e.clientY };
      prevPinchDist = 0;
    } else if (activePointers.size === 2) {
      orbDragging = false;
      const pts = [...activePointers.values()];
      prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!orbitMode || !activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (prevPinchDist > 4 && dist > 4) {
        orbTargetDist = clamp(orbTargetDist * (prevPinchDist / dist), 2.6, 12.2);
        requestRenderOnce();
      }
      prevPinchDist = dist;
      return;
    }
    if (!orbDragging || !orbPrev) return;
    orbTargetYaw -= (e.clientX - orbPrev.x) * 0.0065;
    orbTargetPitch = clamp(orbTargetPitch + (e.clientY - orbPrev.y) * 0.005, 0.12, 1.05);
    orbPrev = { x: e.clientX, y: e.clientY };
    requestRenderOnce();
  });
  function releasePointer(e) {
    if (introDone && downClient && e.isPrimary && e.type === 'pointerup') {
      const moved = Math.hypot(e.clientX - downClient.x, e.clientY - downClient.y);
      if (moved < 6) {
        const rect = canvas.getBoundingClientRect();
        ndcClick.set(
          ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
          -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
        );
        raycaster.setFromCamera(ndcClick, camera);
        const hits = raycaster.intersectObjects(hitMeshes, false);
        if (hits.length > 0 && hits[0].object.userData.artifactId) {
          inspectArtifact(hits[0].object.userData.artifactId);
        } else if (!orbitMode && wagtail) {
          wagtail.triggerHop();
        }
      }
    }
    downClient = null;
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) prevPinchDist = 0;
    if (activePointers.size === 0) {
      orbDragging = false;
      orbPrev = null;
    } else if (activePointers.size === 1) {
      const [only] = activePointers.values();
      orbDragging = true;
      orbPrev = { x: only.x, y: only.y };
    }
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('wheel', (e) => {
    if (!introDone && introTime > 0.55) {
      introTime = INTRO_DUR;
      applyIntro(INTRO_DUR);
      return;
    }
    if (!orbitMode) return;
    e.preventDefault();
    orbTargetDist = clamp(orbTargetDist * Math.exp(e.deltaY * 0.001), 2.6, 12.2);
    requestRenderOnce();
  }, { passive: false });

  // ── UI Wiring ──
  document.getElementById('intro-skip')?.addEventListener('click', () => {
    introTime = INTRO_DUR;
    applyIntro(INTRO_DUR);
    requestRenderOnce();
  });
  document.getElementById('pav-replay')?.addEventListener('click', () => {
    if (orbitMode) setOrbitMode(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
    introTime = isBlocked() ? INTRO_DUR : 0;
    introDone = introTime >= INTRO_DUR;
    applyIntro(introTime);
    requestRenderOnce();
  });
  document.getElementById('pav-orbit')?.addEventListener('click', () => setOrbitMode(!orbitMode));
  document.getElementById('pav-enter-orbit')?.addEventListener('click', () => setOrbitMode(true));
  document.getElementById('orbit-exit')?.addEventListener('click', () => setOrbitMode(false));

  const audioBtn = document.getElementById('pav-audio');
  if (audioBtn && window.GardenAudio) {
    window.GardenAudio.bindButton(audioBtn, { ambience: true });
  }

  const themeBtn = document.getElementById('pav-theme');
  if (themeBtn && window.GardenTheme) {
    window.GardenTheme.bindButton(themeBtn, {
      gardenLabel: '赛博',
      cyberLabel: '静谧',
      gardenAria: '切换至新京都赛博朋克主题',
      cyberAria: '切换回东方静谧主题',
    });
  }

  function applyPavilionTheme(themeName) {
    isCyberTheme = themeName === 'cyberpunk';
    applyMoodBlend(curMood, clock);
    renderer.shadowMap.needsUpdate = true;
    syncGlassCapsules();
    requestRenderOnce();
  }
  window.addEventListener('garden:theme', (e) => {
    applyPavilionTheme((e.detail && e.detail.theme) || (window.GardenTheme ? window.GardenTheme.get() : 'garden'));
  });

  const motionBtn = document.getElementById('pav-motion');
  motionBtn?.addEventListener('click', () => {
    userPaused = !userPaused;
    document.documentElement.classList.toggle('motion-paused', userPaused);
    motionBtn.textContent = userPaused ? '动' : '静';
    window.dispatchEvent(new Event('garden:motionchange'));
    if (userPaused) {
      if (!introDone) {
        introTime = INTRO_DUR;
        applyIntro(INTRO_DUR);
      }
      stopLoop();
      requestRenderOnce();
    } else {
      scheduleLoop();
    }
  });

  const moodBtns = [...document.querySelectorAll('#pav-moods button')];
  moodBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      userMood = btn.dataset.mood;
      moodBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      requestRenderOnce();
    });
  });

  railBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      if (!introDone) { introTime = INTRO_DUR; applyIntro(INTRO_DUR); }
      chapters[idx]?.scrollIntoView({ behavior: isBlocked() ? 'instant' : 'smooth' });
      requestRenderOnce();
    });
  });

  // ── Main Loop (Intro + Scroll Tour + Living Courtyard Micro-Animations + On-Demand Sleep) ──
  let curPos = KEYFRAMES[0].pos.clone();
  let curTarget = KEYFRAMES[0].target.clone();
  let curFov = KEYFRAMES[0].fov;
  let curMood = 0;
  let clock = 0;
  let last = 0;
  let rafId = 0;
  let contextLost = false;
  let cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  let lastRailIdx = -1;
  let lastLensText = '';

  let autoAdaptiveCap = isCompactDevice ? 1.25 : 1.5;
  let slowFrames = 0;
  let lastShadowSunX = NaN;
  let lastShadowSunY = NaN;
  let lastShadowSunZ = NaN;
  let lastShadowIntroDone = false;
  let debugFrozen = false;
  let debugCameraOverride = null;

  function shouldRunContinuous() {
    return !contextLost && !document.hidden && !isBlocked() && !debugFrozen;
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    last = 0;
  }

  function scheduleLoop() {
    if (!rafId && shouldRunContinuous()) {
      last = 0;
      rafId = requestAnimationFrame(frame);
    }
  }

  function requestRenderOnce() {
    if (contextLost || document.hidden) return;
    if (shouldRunContinuous()) {
      scheduleLoop();
      return;
    }
    if (!rafId) {
      last = 0;
      rafId = requestAnimationFrame(frame);
    }
  }

  // ── GPU refract-rain-glass HUD Capsule Sync (measured only on resize/fonts/pointer — zero per-frame layout reads) ──
  const glassCapsuleEls = [
    document.getElementById('pav-back'),
    document.getElementById('pav-moods'),
    document.getElementById('pav-seasons'),
    document.getElementById('pav-tools-group'),
  ];
  const glassRects = [null, null, null, null];
  const glassContact = [0.5, 0.5, 0, 0];
  let glassPressTarget = 0;
  let gpuGlassActive = false;

  function syncGlassCapsules() {
    const canUse = !!(hdrPost && hdrPost.enabled && !isCompactDevice && window.innerWidth > 820 && !reducedMotion.matches);
    gpuGlassActive = canUse;
    document.body.classList.toggle('has-gpu-glass', canUse);
    if (!canUse) {
      for (let i = 0; i < 4; i++) glassRects[i] = null;
      return;
    }
    const vh = cssHeight || window.innerHeight || 900;
    for (let i = 0; i < 4; i++) {
      const el = glassCapsuleEls[i];
      if (!el) { glassRects[i] = null; continue; }
      const r = el.getBoundingClientRect();
      if (r.width < 12 || r.height < 12) { glassRects[i] = null; continue; }
      glassRects[i] = [
        r.left + r.width * 0.5,
        vh - (r.top + r.height * 0.5),
        r.width * 0.5,
        r.height * 0.5,
      ];
    }
  }
  glassCapsuleEls.forEach((el, idx) => {
    if (!el) return;
    const oneBased = idx + 1;
    const updateLocal = (e) => {
      if (!gpuGlassActive) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      glassContact[0] = clamp((e.clientX - r.left) / r.width, 0, 1);
      glassContact[1] = clamp(1 - (e.clientY - r.top) / r.height, 0, 1);
      glassContact[2] = oneBased;
    };
    el.addEventListener('pointerenter', updateLocal);
    el.addEventListener('pointermove', updateLocal);
    el.addEventListener('pointerdown', (e) => { updateLocal(e); glassPressTarget = 1; requestRenderOnce(); });
    el.addEventListener('pointerup', () => { glassPressTarget = 0; requestRenderOnce(); });
    el.addEventListener('pointercancel', () => { glassPressTarget = 0; glassContact[2] = 0; });
    el.addEventListener('pointerleave', () => { glassPressTarget = 0; glassContact[2] = 0; });
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { syncGlassCapsules(); requestRenderOnce(); });
  }

  // Synchronized Fixed 200% / Auto Retina Resize Pipeline (3d-retina-resolution + optimize-threejs-games)
  const resBtn = document.getElementById('pav-res');
  function resize3D(force = false) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.round(rect.width || window.innerWidth);
    const h = Math.round(rect.height || window.innerHeight);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
    cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const desired = resMode === 'fixed200' ? 2 : Math.min(window.devicePixelRatio || 1, autoAdaptiveCap);
    const maxSafe = Math.min(maxGpuDim / w, maxGpuDim / h);
    const ratio = Math.max(0.5, Math.min(desired, maxSafe));
    if (!force && w === cssWidth && h === cssHeight && Math.abs(ratio - effectiveRatio) < 0.001) return;
    cssWidth = w;
    cssHeight = h;
    effectiveRatio = ratio;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    if (hdrPost && hdrPost.enabled) {
      hdrPost.resize(renderer.domElement.width, renderer.domElement.height, w, h);
    }
    syncGlassCapsules();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (resBtn) {
      const pct = Math.round(ratio * 100);
      resBtn.textContent = resMode === 'fixed200' ? `${pct}%` : `Auto`;
      resBtn.setAttribute('aria-pressed', String(resMode === 'fixed200'));
      resBtn.title = resMode === 'fixed200'
        ? `当前固定 ${pct}% Retina 高分渲染（点击切为自动）`
        : `当前自动分辨率 ${pct}%（点击切为固定 200%）`;
    }
    requestRenderOnce();
  }
  resBtn?.addEventListener('click', () => {
    resMode = resMode === 'fixed200' ? 'auto' : 'fixed200';
    resize3D(true);
  });
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => resize3D()).observe(canvas);
  }
  window.addEventListener('resize', () => resize3D());
  window.addEventListener('scroll', () => {
    if (isBlocked() && !orbitMode) requestRenderOnce();
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else if (shouldRunContinuous()) {
      scheduleLoop();
    } else {
      requestRenderOnce();
    }
  });
  reducedMotion.addEventListener('change', () => {
    if (isBlocked()) {
      if (!introDone) { introTime = INTRO_DUR; applyIntro(INTRO_DUR); }
      stopLoop();
      requestRenderOnce();
    } else {
      scheduleLoop();
    }
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost = true;
    stopLoop();
  }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    resize3D(true);
    if (shouldRunContinuous()) scheduleLoop();
    else requestRenderOnce();
  }, false);
  let dprMql = null;
  function watchDpr() {
    if (dprMql) dprMql.onchange = null;
    dprMql = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    dprMql.onchange = () => { resize3D(true); watchDpr(); };
  }
  watchDpr();

  resize3D(true);
  applySeasonalVisuals();
  applyIntro(introTime);

  let prevSCycle = 0;
  let prevRCycle = 0;
  let firstFrameDone = false;
  let fpsAvg = 60;
  let shadowTick = 0;

  function frame(now) {
    rafId = 0;
    if (contextLost || document.hidden) { last = 0; return; }
    const rawDt = last ? Math.max(0.001, (now - last) / 1000) : 0.016;
    const dt = last ? Math.min(1 / 30, rawDt) : 0.016;
    if (last && rawDt < 0.35 && shouldRunContinuous()) {
      fpsAvg = fpsAvg * 0.92 + (1 / rawDt) * 0.08;
      // Adaptive DPR step-down in Auto mode if sustained frame budget exceeds 34ms
      if (resMode === 'auto' && rawDt > 0.034) {
        slowFrames++;
        if (slowFrames > 18 && autoAdaptiveCap > 0.85) {
          autoAdaptiveCap = Math.max(0.8, autoAdaptiveCap - 0.15);
          slowFrames = 0;
          resize3D(true);
        }
      } else if (slowFrames > 0) {
        slowFrames--;
      }
    }
    last = now;
    const blocked = isBlocked() || debugFrozen;
    if (!blocked) clock += dt;
    bpUniforms.uTime.value = clock;

    // Smooth rain weight transition & outdoor wet-stone sheen
    const targetRain = rainActive ? 1 : 0;
    rainWeight += (targetRain - rainWeight) * (blocked ? 1 : 1 - Math.exp(-2.2 * dt));
    if (Math.abs(rainWeight - targetRain) < 0.002) rainWeight = targetRain;
    const wetMix = isCyberTheme ? Math.max(rainWeight, 0.58) : rainWeight;
    smoothStoneMat.roughness = lerp(0.78, 0.34, wetMix);
    stoneMat.roughness = lerp(0.86, 0.50, wetMix);

    // Smooth exponential seasonal weight blending (3d-four-seasons: independent of Time-of-Day)
    const sa = blocked ? 1 : 1 - Math.exp(-1.4 * Math.min(dt, 0.05));
    let seasonDirty = false;
    for (let i = 0; i < 4; i++) {
      const diff = seasonTarget[i] - seasonWeights[i];
      if (Math.abs(diff) > 0.0008) {
        seasonWeights[i] += diff * sa;
        seasonDirty = true;
      } else if (seasonWeights[i] !== seasonTarget[i]) {
        seasonWeights[i] = seasonTarget[i];
        seasonDirty = true;
      }
    }
    if (seasonDirty || !introDone) applySeasonalVisuals();

    if (debugCameraOverride) {
      camera.position.copy(debugCameraOverride.pos);
      camera.lookAt(debugCameraOverride.target);
      const ovFov = focalToFov(debugCameraOverride.focalMm || 36);
      if (Math.abs(camera.fov - ovFov) > 0.02) {
        camera.fov = ovFov;
        camera.updateProjectionMatrix();
      }
      const targetM = userMood === 'auto' ? curMood : Number(userMood);
      curMood = targetM;
      applyMoodBlend(curMood, clock);
    } else if (!introDone) {
      introTime = blocked ? INTRO_DUR : Math.min(INTRO_DUR, introTime + dt);
      applyIntro(introTime);
    } else if (orbitMode) {
      const k = blocked ? 1 : 1 - Math.exp(-dt * 8);
      orbYaw += (orbTargetYaw - orbYaw) * k;
      orbPitch += (orbTargetPitch - orbPitch) * k;
      orbDist += (orbTargetDist - orbDist) * k;
      camera.position.set(
        Math.sin(orbYaw) * Math.cos(orbPitch) * orbDist,
        1.35 + Math.sin(orbPitch) * orbDist,
        Math.cos(orbYaw) * Math.cos(orbPitch) * orbDist
      );
      camera.lookAt(0, 1.35, 0);
      const targetM = userMood === 'auto' ? curMood : Number(userMood);
      curMood += (targetM - curMood) * (blocked ? 1 : 1 - Math.exp(-dt * 5));
      applyMoodBlend(curMood, clock);
    } else {
      const sp = clamp(window.scrollY / cachedMaxScroll, 0, 1);
      const chFloat = sp * (KEYFRAMES.length - 1);
      const chIdx = Math.min(KEYFRAMES.length - 1, Math.round(chFloat));
      if (chIdx !== lastRailIdx) {
        lastRailIdx = chIdx;
        railBtns.forEach((b, i) => {
          if (i === chIdx) b.setAttribute('aria-current', 'step');
          else b.removeAttribute('aria-current');
        });
        minimapBtns.forEach((b, i) => {
          if (i === chIdx) b.setAttribute('aria-current', 'step');
          else b.removeAttribute('aria-current');
        });
      }

      const targetPos = camCurvePos.getPoint(sp);
      const targetLook = camCurveTarget.getPoint(sp);
      const i0 = Math.floor(chFloat), i1 = Math.min(KEYFRAMES.length - 1, i0 + 1);
      const frac = chFloat - i0;
      const targetFov = lerp(KEYFRAMES[i0].fov, KEYFRAMES[i1].fov, frac);
      const targetFocal = lerp(KEYFRAMES[i0].focalMm, KEYFRAMES[i1].focalMm, frac);
      const inspectedArt = (activeArtifactId && activeArtifactId !== 'colophon')
        ? ARTIFACTS.find((a) => a.id === activeArtifactId)
        : null;
      const effectiveFocal = macroInspect ? targetFocal * 1.85 : targetFocal;
      const nextLensText = `${Math.round(effectiveFocal)}mm`;
      if (lensReadout && nextLensText !== lastLensText) {
        lastLensText = nextLensText;
        lensReadout.textContent = nextLensText;
      }
      const scrollMood = lerp(KEYFRAMES[i0].mood, KEYFRAMES[i1].mood, frac);
      const targetMood = userMood === 'auto' ? scrollMood : Number(userMood);

      const k = blocked ? 1 : 1 - Math.exp(-dt * 6.8);
      curPos.lerp(targetPos, k);
      const desiredLook = inspectedArt && macroInspect ? inspectedArt.anchor : targetLook;
      curTarget.lerp(desiredLook, k);
      curFov += (targetFov - curFov) * k;
      curMood += (targetMood - curMood) * k;

      camera.position.copy(curPos);
      camera.lookAt(curTarget);
      if (Math.abs(camera.fov - curFov) > 0.02) {
        camera.fov = curFov;
        camera.updateProjectionMatrix();
      }
      applyMoodBlend(curMood, clock);
    }

    // Photographic Macro 2x zoom & shallow-focus center pull (control-camera-lenses + Kasumidera 200% inspect)
    const targetZoom = macroInspect ? 1.85 : 1.0;
    const zoomK = blocked ? 1 : 1 - Math.exp(-dt * 7.5);
    curZoom += (targetZoom - curZoom) * zoomK;
    if (Math.abs(curZoom - targetZoom) < 0.002) curZoom = targetZoom;
    if (Math.abs(camera.zoom - curZoom) > 0.001) {
      camera.zoom = curZoom;
      camera.updateProjectionMatrix();
    }
    const activeArtObj = (activeArtifactId && activeArtifactId !== 'colophon')
      ? ARTIFACTS.find((a) => a.id === activeArtifactId)
      : null;
    const targetFocusBlur = activeArtObj ? (macroInspect ? 0.56 : 0.24) : 0.0;
    curFocusBlur += (targetFocusBlur - curFocusBlur) * zoomK;
    if (Math.abs(curFocusBlur - targetFocusBlur) < 0.002) curFocusBlur = targetFocusBlur;
    if (activeArtObj && curFocusBlur > 0.005) {
      projNdc.copy(activeArtObj.anchor).project(camera);
      focusCenterUv.x = clamp(projNdc.x * 0.5 + 0.5, 0.12, 0.88);
      focusCenterUv.y = clamp(projNdc.y * 0.5 + 0.5, 0.12, 0.88);
    } else {
      focusCenterUv.x = 0.5;
      focusCenterUv.y = 0.5;
    }
    updateMinimapCamera();

    // Living micro-animations: tea steam wisps, Tsukubai shallow-water optics, Shishi-odoshi bamboo dip, candle pulse & leaves
    const steamBoost = clock < steamBoostUntil ? 1.55 : 1.0;
    if (steamGroup.visible) {
      for (const w of steamWisps) {
        const u = (clock * 0.26 * (clock < steamBoostUntil ? 1.25 : 1) + w.phase) % 1;
        const ox = w.fromSpout ? -0.14 : 0.08;
        w.mesh.position.set(
          ox + Math.sin(u * Math.PI * 2 + w.phase * 6) * 0.065 * u,
          u * 0.62 * (clock < steamBoostUntil ? 1.18 : 1),
          Math.cos(u * Math.PI * 1.5 + w.phase * 5) * 0.05 * u
        );
        w.mesh.scale.setScalar((0.62 + u * 1.55) * (clock < steamBoostUntil ? 1.15 : 1));
        w.mesh.quaternion.copy(camera.quaternion);
        w.mat.opacity = Math.min(0.75, Math.sin(u * Math.PI) * 0.48 * steamBoost);
      }
    }

    // Tsukubai shallow-water optical ripples & meditative Shishi-odoshi bamboo rocker
    const rCycle = (clock * 0.62) % 1;
    if (introDone && !blocked && rCycle < prevRCycle) {
      window.GardenAudio?.play('drop');
    }
    prevRCycle = rCycle;
    if (shallowWater) {
      shallowWater.update(clock, sunLight.position, sunLight.color, hemiLight.color, gardenLanternLight.intensity, rainWeight, blocked);
    } else if (waterRipple && rippleRingMat) {
      waterRipple.scale.setScalar(0.6 + rCycle * 3.8);
      rippleRingMat.opacity = (1 - rCycle) * 0.45;
    }
    const sCycle = (clock % 6.2) / 6.2;
    if (introDone && !blocked && prevSCycle < 0.84 && sCycle >= 0.84) {
      window.GardenAudio?.play('shishi');
      shallowWater?.triggerPulse(clock);
    }
    prevSCycle = sCycle;
    const forceDip = clock < shishiForceUntil ? Math.sin(((shishiForceUntil - clock) / 1.1) * Math.PI) * -0.46 : 0;
    const sAng = sCycle < 0.72
      ? lerp(0.18, 0.05, sCycle / 0.72)
      : sCycle < 0.84
        ? lerp(0.05, -0.44, smoothstep(0.72, 0.84, sCycle))
        : lerp(-0.44, 0.18, smoothstep(0.84, 1.0, sCycle));
    shishiPivot.rotation.z = blocked ? 0.14 : (forceDip !== 0 ? forceDip : sAng);

    const lanBoost = clock < lanternBoostUntil ? 1.65 : 1.0;
    if (lanBoost > 1.01) gardenLanternLight.intensity *= lanBoost;
    const flScale = blocked ? 1 : (0.94 + Math.sin(clock * 8.4) * 0.09) * (clock < lanternBoostUntil ? 1.24 : 1);
    andonFlame.scale.set(0.8 * flScale, 1.45 * flScale, 0.8 * flScale);
    lanternFlame.scale.set(0.85 * flScale, 1.4 * flScale, 0.85 * flScale);

    // Update angle-integrated woven linen veranda Noren, procedural sky dome, exterior rain & spatial callouts
    if (noren && noren.group.visible) {
      noren.update(clock, rainWeight, blocked);
    }
    if (skyDome) {
      const skyRealW = introDone ? 1 : smoothstep(3.15, 4.55, introTime);
      skyDome.update(clock, camera, sunLight.position, sunLight.color, curMood, seasonWeights[3], rainWeight, skyRealW, blocked);
    }
    if (courtyardRain) {
      courtyardRain.update(dt, rainWeight, introDone || introTime > 4.6, blocked);
    }
    updateCalloutProjections();

    const [wSpr, wSum, wFal, wWin] = seasonWeights;

    // 3D aerodynamic dual-face falling leaves (spring/summer/fall; hands off cleanly to DepthSnow in winter)
    const nonWinter = Math.max(0, 1 - wWin * 1.15);
    const showLeaves = (introDone || introTime > 5.35) && nonWinter > 0.04;
    leafInst.visible = showLeaves;
    if (showLeaves) {
      const activeCount = Math.round(leafCount * clamp((0.88 * wSpr + 0.36 * wSum + 1.0 * wFal) * nonWinter, 0.0, 1.0));
      const scaleMult = (0.86 * wSpr + 0.88 * wSum + 1.05 * wFal) * (0.45 + 0.55 * nonWinter);
      const fallMult = 0.72 * wSpr + 0.68 * wSum + 1.0 * wFal;
      for (let i = 0; i < leafCount; i++) {
        const l = leafData[i];
        if (!blocked) {
          l.y -= l.fall * fallMult * dt;
          if (l.y < 0.04) {
            l.y = 4.95;
            // Respawn strictly outside the Machiya roof footprint so leaves never fall inside the tea room
            let nx = (Math.sin(i * 19.3 + clock * 0.7) * 0.5) * 10.6;
            const nz = l.z;
            if (Math.abs(nx) < 3.25 && nz < 2.95 && nz > -2.65) {
              nx = nx >= 0 ? 3.45 + (i % 5) * 0.32 : -3.45 - (i % 5) * 0.32;
            }
            l.baseX = nx;
          }
        }
        const angle = l.phase + l.omega * clock;
        /* Exact 3d-falling-leaves aerodynamic coupling: lateral slip peaks when leaf turns edge-on */
        const sideOffset = -(l.slip / l.omega) * Math.cos(angle) * l.dir;
        const windDrift = Math.sin(clock * 0.45 + l.phase) * 0.28;
        dummy.position.set(l.baseX + sideOffset + windDrift, l.y, l.z + Math.cos(angle * 0.5) * 0.14);
        dummy.rotation.set(angle, l.phase + clock * l.rollRate, Math.sin(angle) * 0.42);
        dummy.scale.setScalar(i < activeCount ? scaleMult : 0.0001);
        dummy.updateMatrix();
        leafInst.setMatrixAt(i, dummy.matrix);
      }
      leafInst.instanceMatrix.needsUpdate = true;
    }

    // Volumetric shoji/canopy sun shafts + beam-gated dust
    if (sunShafts) {
      const visFactor = introDone ? 1 : smoothstep(4.2, 5.8, introTime);
      sunShafts.update(clock, sunLight.position, sunLight.color, curMood, wWin, effectiveRatio, visFactor, blocked);
    }

    // Perspective Depth Snow with bokeh & wind shutter trails (winter season)
    if (depthSnow) {
      const snowVis = (introDone ? 1 : smoothstep(4.8, 6.1, introTime)) * wWin;
      const focusDist = clamp(camera.position.distanceTo(curTarget), 3.6, 10.5);
      const nightAmt = clamp((curMood - 1.7) / 1.3, 0, 1);
      depthSnow.step(dt, canvas.width, canvas.height, {
        amount: snowVis,
        wind: 0.58,
        focus: focusDist,
        night: nightAmt,
        linearHdr: !!(hdrPost && hdrPost.enabled),
        blocked,
      });
    }

    // Courtyard Japanese Wagtail perched on Tsukubai <-> Stone Lantern
    if (wagtail) {
      wagtail.update(dt, clock, introDone || introTime > 5.0, blocked);
    }

    // Dirty-flag shadow map refresh: 0 shadow passes when static/paused; throttled refresh when dynamic casters move
    const sunMoved =
      !introDone ||
      !lastShadowIntroDone ||
      seasonDirty ||
      Math.abs(sunLight.position.x - lastShadowSunX) > 0.02 ||
      Math.abs(sunLight.position.y - lastShadowSunY) > 0.02 ||
      Math.abs(sunLight.position.z - lastShadowSunZ) > 0.02;
    if (sunMoved) {
      renderer.shadowMap.needsUpdate = true;
      lastShadowSunX = sunLight.position.x;
      lastShadowSunY = sunLight.position.y;
      lastShadowSunZ = sunLight.position.z;
      lastShadowIntroDone = introDone;
      shadowTick = 0;
    } else if (!blocked) {
      shadowTick = (shadowTick + 1) % 6;
      if (shadowTick === 0) renderer.shadowMap.needsUpdate = true;
    }

    if (hdrPost && hdrPost.enabled) {
      const realW = introDone ? 1 : smoothstep(3.15, 4.55, introTime);
      glassContact[3] += (glassPressTarget - glassContact[3]) * (blocked ? 1 : 1 - Math.exp(-16 * dt));
      const daylightRay = isCyberTheme ? 0.55 : Math.max(0, 1 - Math.max(0, (curMood - 1.95) / 0.85));
      const rayStrength = !isCompactDevice && introDone
        ? 0.24 * daylightRay * (1 - rainWeight * 0.82) * (1 - wWin * 0.25)
        : 0;
      hdrPost.render(scene, camera, {
        vignette: realW * 0.22,
        focusBlur: curFocusBlur,
        focusCenter: focusCenterUv,
        skyRays: rayStrength > 0.004 ? {
          strength: rayStrength,
          sunPos: sunLight.position,
          color: sunLight.color,
          hide: [skyDome?.dome, panoCylinder, sunShafts?.group, depthSnow?.mesh, courtyardRain?.mesh, bpFloorPlane, steamGroup, outerSkirt],
        } : null,
        glassHud: gpuGlassActive ? {
          enabled: true,
          rects: glassRects,
          contact: glassContact,
          clock: blocked ? 3.2 : clock,
          rainMix: rainWeight,
          cyber: isCyberTheme,
        } : null,
      });
    } else {
      renderer.render(scene, camera);
    }

    if (!firstFrameDone) {
      firstFrameDone = true;
      fireLoader?.done();
    }

    if (shouldRunContinuous()) {
      rafId = requestAnimationFrame(frame);
    }
  }

  function projectPoint(wx, wy, wz) {
    const v = new T.Vector3(wx, wy, wz).project(camera);
    return [(v.x + 1) * 0.5, (1 - v.y) * 0.5];
  }
  function projectBoxRect(pts, pad) {
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (const [x, y, z] of pts) {
      const [px, py] = projectPoint(x, y, z);
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (py < y0) y0 = py;
      if (py > y1) y1 = py;
    }
    const p = pad || 0;
    return [
      clamp(x0 - p, 0.01, 0.99),
      clamp(y0 - p, 0.01, 0.99),
      clamp(x1 + p, 0.01, 0.99),
      clamp(y1 + p, 0.01, 0.99),
    ];
  }

  window.__sceneDebug = {
    setIntroTime(sec) {
      introTime = clamp(sec, 0, INTRO_DUR);
      applyIntro(introTime);
      requestRenderOnce();
    },
    setSeason,
    setRain,
    setMinimap,
    setMacroInspect,
    inspectArtifact,
    openHiddenColophon,
    setResMode(mode) {
      resMode = mode === 'fixed200' ? 'fixed200' : 'auto';
      resize3D(true);
    },
    freeze(on, fixedClock) {
      debugFrozen = !!on;
      if (typeof fixedClock === 'number' && Number.isFinite(fixedClock)) {
        clock = fixedClock;
      }
      if (debugFrozen) {
        stopLoop();
      } else if (shouldRunContinuous()) {
        scheduleLoop();
      }
    },
    setCamera(posArr, targetArr, focalMm) {
      if (!posArr || !targetArr) {
        debugCameraOverride = null;
        requestRenderOnce();
        return;
      }
      debugCameraOverride = {
        pos: new T.Vector3(posArr[0], posArr[1], posArr[2]),
        target: new T.Vector3(targetArr[0], targetArr[1], targetArr[2]),
        focalMm: focalMm || 36,
      };
      frame(performance.now());
    },
    renderNow(nudgeX = 0, nudgeY = 0) {
      if (contextLost) return;
      const bw = canvas.width || 1;
      const bh = canvas.height || 1;
      if (nudgeX || nudgeY) {
        camera.setViewOffset(bw, bh, nudgeX, nudgeY, bw, bh);
      } else {
        camera.clearViewOffset();
      }
      const prevFrozen = debugFrozen;
      debugFrozen = true;
      frame(performance.now());
      if (nudgeX || nudgeY) camera.clearViewOffset();
      debugFrozen = prevFrozen;
    },
    regions() {
      camera.updateMatrixWorld();
      const gA = projectPoint(-0.18, 0.858, -0.34);
      const gB = projectPoint(0.46, 0.858, -0.34);
      const grainAngle = Math.atan2(gB[1] - gA[1], gB[0] - gA[0]);
      return {
        grain: {
          rect: projectBoxRect([
            [-0.12, 0.858, 0.22], [0.34, 0.858, 0.22],
            [-0.12, 0.858, 0.39], [0.34, 0.858, 0.39],
          ]),
          angle: grainAngle,
        },
        spec: projectBoxRect([
          [-0.20, 0.858, 0.18], [0.44, 0.858, 0.18],
          [-0.20, 0.858, 0.42], [0.44, 0.858, 0.42],
        ]),
        lit: projectBoxRect([
          [-0.86, 0.47, -0.78], [-0.46, 0.47, -0.78],
          [-0.86, 0.47, -0.45], [-0.46, 0.47, -0.45],
        ]),
        shade: projectBoxRect([
          [-0.45, 0.78, 0.42], [0.30, 0.78, 0.42],
          [-0.45, 0.72, 0.42], [0.30, 0.72, 0.42],
        ]),
        litRef: projectBoxRect([
          [-0.95, 0.47, -0.82], [-0.52, 0.47, -0.82],
          [-0.95, 0.47, -0.48], [-0.52, 0.47, -0.48],
        ]),
        shadow: projectBoxRect([
          [-0.58, 0.47, 0.46], [-0.24, 0.47, 0.46],
          [-0.58, 0.47, 0.72], [-0.24, 0.47, 0.72],
        ]),
        contact: {
          p0: projectPoint(0.28, 0.862, 0.045),
          p1: projectPoint(0.28, 0.862, 0.31),
        },
        wall: projectBoxRect([
          [-1.25, 1.32, -2.18], [-0.58, 1.32, -2.18],
          [-1.25, 1.85, -2.18], [-0.58, 1.85, -2.18],
        ]),
      };
    },
    setMood(m) {
      userMood = String(m);
      moodBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mood === userMood)));
      if (m !== 'auto') {
        curMood = Number(m);
        applyMoodBlend(curMood, clock);
      }
      requestRenderOnce();
    },
    setTheme(t) {
      if (window.GardenTheme) window.GardenTheme.set(t, { animate: false });
      applyPavilionTheme(window.GardenTheme ? window.GardenTheme.get() : t);
    },
    triggerWagtail: () => wagtail?.triggerHop(),
    resolution: () => ({
      mode: resMode,
      ratio: effectiveRatio,
      cssW: cssWidth,
      cssH: cssHeight,
      bufW: canvas.width,
      bufH: canvas.height,
    }),
    perf: () => {
      const hdrStats = hdrPost && hdrPost.enabled && hdrPost.getStats ? hdrPost.getStats() : null;
      return {
        fps: Math.round(fpsAvg),
        drawCalls: hdrStats ? hdrStats.calls : renderer.info.render.calls,
        triangles: hdrStats ? hdrStats.triangles : renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        programs: renderer.info.programs ? renderer.info.programs.length : 0,
        mobile: isCompactDevice,
        shadowRes,
        resMode,
        ratio: effectiveRatio,
        hdrPost: !!(hdrPost && hdrPost.enabled),
        hdrSamples: hdrPost ? hdrPost.samples : 0,
        loopActive: !!rafId,
      };
    },
    state: () => ({
      introTime,
      introDone,
      orbitMode,
      theme: isCyberTheme ? 'cyberpunk' : 'garden',
      curMood: +curMood.toFixed(2),
      season: activeSeasonKey,
      seasonWeights: seasonWeights.map((w) => +w.toFixed(2)),
      rainActive,
      foundMarks: [...foundMarks],
      audio: window.GardenAudio?.state?.() || null,
    }),
  };

  if (shouldRunContinuous()) {
    scheduleLoop();
  } else {
    requestRenderOnce();
  }
})();
