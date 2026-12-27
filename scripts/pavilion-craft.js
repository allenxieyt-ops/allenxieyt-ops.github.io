/**
 * Kyoto Machiya 3D Craft Engine — Procedural Wood, True-Conductor Metal + HDR Studio PMREM,
 * Volumetric Shoji Sun Shafts & Dust, Perspective Depth Snow, and Procedural Japanese Wagtail.
 *
 * Adapted from MengTo/Skills (Three.js r163+ Vanilla JS, zero build, file:// safe):
 *   - agent-skills/3d/3d-wood-material
 *   - agent-skills/3d/3d-metal-material
 *   - agent-skills/3d/3d-wood-lighting-scorecard
 *   - agent-skills/3d/3d-sky-rays
 *   - agent-skills/web-design/render-depth-snow
 *   - agent-skills/3d/animate-procedural-birds
 */
(function () {
  'use strict';

  /* ── 1. Shared 1024^2 Periodic Wood Noise Field (Baked Once on GPU) ── */
  function bakeWoodNoiseField(T, renderer) {
    const rt = new T.WebGLRenderTarget(1024, 1024, {
      wrapS: T.RepeatWrapping,
      wrapT: T.RepeatWrapping,
      minFilter: T.LinearMipmapLinearFilter,
      magFilter: T.LinearFilter,
      generateMipmaps: true,
      depthBuffer: false,
      stencilBuffer: false,
    });
    rt.texture.colorSpace = T.NoColorSpace;

    const bakeScene = new T.Scene();
    const bakeCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const bakeMat = new T.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: [
        'precision highp float;',
        'varying vec2 vUv;',
        'vec2 hash2(vec2 p, float per){',
        '  p = mod(p, per);',
        '  float a = fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);',
        '  float b = fract(sin(dot(p, vec2(269.5, 183.3))) * 43758.5453);',
        '  return normalize(vec2(a, b) * 2.0 - 1.0 + 1e-4);',
        '}',
        'float pnoise(vec2 uv, float per){',
        '  vec2 p = uv * per;',
        '  vec2 i = floor(p);',
        '  vec2 f = fract(p);',
        '  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);',
        '  float a = dot(hash2(i, per), f);',
        '  float b = dot(hash2(i + vec2(1.0, 0.0), per), f - vec2(1.0, 0.0));',
        '  float c = dot(hash2(i + vec2(0.0, 1.0), per), f - vec2(0.0, 1.0));',
        '  float d = dot(hash2(i + vec2(1.0, 1.0), per), f - vec2(1.0, 1.0));',
        '  return 0.5 + 0.5 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
        '}',
        'void main(){',
        '  float n0 = pnoise(vUv, 64.0);',
        '  float n1 = pnoise(vUv, 128.0);',
        '  float n2 = pnoise(vUv, 256.0);',
        '  float fbm = n0 * 0.60 + n1 * 0.27 + n2 * 0.13;',
        '  float shifted = pnoise(vUv + vec2(0.37, 0.61), 64.0);',
        '  gl_FragColor = vec4(n0, fbm, shifted, 1.0);',
        '}'
      ].join('\n'),
    });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), bakeMat);
    bakeScene.add(quad);

    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(rt);
    renderer.render(bakeScene, bakeCam);
    renderer.setRenderTarget(prevTarget);
    renderer.autoClear = prevAutoClear;

    quad.geometry.dispose();
    bakeMat.dispose();

    return {
      texture: rt.texture,
      dispose: () => rt.dispose(),
    };
  }

  /* ── 2. Dark HDR Studio PMREM Environment (Real Bright Shoji Window Cards) ── */
  function buildStudioEnv(T, renderer) {
    const pmrem = new T.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new T.Scene();
    envScene.background = new T.Color().setRGB(0.045, 0.050, 0.056, T.LinearSRGBColorSpace);

    const disposables = [];
    function addCard(w, h, pos, lookAt, rgb) {
      const geo = new T.PlaneGeometry(w, h);
      const col = new T.Color().setRGB(rgb[0], rgb[1], rgb[2], T.LinearSRGBColorSpace);
      const mat = new T.MeshBasicMaterial({ color: col, toneMapped: false, side: T.DoubleSide });
      const mesh = new T.Mesh(geo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      envScene.add(mesh);
      disposables.push(geo, mat);
    }

    /* 4x3 glowing shoji window panes with 0.24-unit mullion gaps so sigma 0.006 keeps bars crisp */
    const winGrp = new T.Group();
    winGrp.position.set(-4.8, 3.8, 4.6);
    winGrp.lookAt(0, 1.2, 0);
    const paneGeo = new T.PlaneGeometry(0.96, 1.08);
    const paneCol = new T.Color().setRGB(3.6, 3.32, 2.78, T.LinearSRGBColorSpace);
    const paneMat = new T.MeshBasicMaterial({ color: paneCol, toneMapped: false, side: T.DoubleSide });
    disposables.push(paneGeo, paneMat);
    for (let ix = 0; ix < 4; ix++) {
      for (let iy = 0; iy < 3; iy++) {
        const p = new T.Mesh(paneGeo, paneMat);
        p.position.set((ix - 1.5) * 1.20, (iy - 1.0) * 1.32, 0);
        winGrp.add(p);
      }
    }
    envScene.add(winGrp);

    /* Cool skylight fill, warm lantern rim, muted canopy top, warm wood bounce floor */
    addCard(3.2, 5.2, [6.0, 1.9, 2.4], [0, 1.1, 0], [0.52, 0.68, 0.90]);
    addCard(2.2, 4.4, [2.4, 2.1, -5.2], [0, 1.0, 0], [1.48, 1.18, 0.82]);
    addCard(7.5, 2.4, [0, 6.2, 0], [0, 0, 0], [0.44, 0.49, 0.54]);
    addCard(9.0, 9.0, [0, -3.8, 0], [0, 0, 0], [0.18, 0.12, 0.07]);

    const envRT = pmrem.fromScene(envScene, 0.006);
    disposables.forEach((d) => d.dispose());
    pmrem.dispose();

    return {
      texture: envRT.texture,
      dispose: () => envRT.dispose(),
    };
  }

  /* ── 3. Composable Procedural Wood Surface Patch (3d-wood-material) ── */
  const WOOD_SPECIES = {
    hinoki: {
      key: 'wood-hinoki',
      pale: [0.68, 0.54, 0.34],
      dark: [0.30, 0.20, 0.09],
      ringFreq: 16.0,
      grainScale: 1.9,
      offAxis: 1.45,
      rays: 0.18,
      checks: 0.04,
      bump: 0.016,
      axis: 1,
      urushi: 0.0,
      blend: 0.68,
    },
    keyaki: {
      key: 'wood-keyaki',
      pale: [0.34, 0.18, 0.07],
      dark: [0.10, 0.045, 0.016],
      ringFreq: 20.0,
      grainScale: 1.6,
      offAxis: 0.72,
      rays: 0.32,
      checks: 0.06,
      bump: 0.018,
      axis: 0,
      urushi: 0.55,
      blend: 0.78,
    },
    cedar: {
      key: 'wood-cedar',
      pale: [0.095, 0.075, 0.058],
      dark: [0.025, 0.020, 0.016],
      ringFreq: 11.0,
      grainScale: 1.1,
      offAxis: 0.62,
      rays: 0.0,
      checks: 0.28,
      bump: 0.024,
      axis: 1,
      urushi: 0.0,
      blend: 0.72,
    },
    engawa: {
      key: 'wood-engawa',
      pale: [0.48, 0.33, 0.18],
      dark: [0.22, 0.13, 0.06],
      ringFreq: 14.0,
      grainScale: 1.75,
      offAxis: 2.2,
      rays: 0.14,
      checks: 0.12,
      bump: 0.018,
      axis: 0,
      urushi: 0.15,
      blend: 0.66,
    },
  };

  function makeWoodSurfacePatch(T, noiseTex, speciesName, overrides) {
    const cfg = Object.assign({}, WOOD_SPECIES[speciesName] || WOOD_SPECIES.hinoki, overrides || {});
    return {
      key: cfg.key,
      apply(shader) {
        shader.uniforms.uWdNoise = { value: noiseTex };
        shader.uniforms.uWdPale = { value: new T.Vector3(cfg.pale[0], cfg.pale[1], cfg.pale[2]) };
        shader.uniforms.uWdDark = { value: new T.Vector3(cfg.dark[0], cfg.dark[1], cfg.dark[2]) };
        shader.uniforms.uWdCfgA = { value: new T.Vector4(cfg.ringFreq, cfg.grainScale, cfg.offAxis, cfg.axis) };
        shader.uniforms.uWdCfgB = { value: new T.Vector4(cfg.rays, cfg.checks, cfg.bump, cfg.urushi) };
        shader.uniforms.uWdBlend = { value: cfg.blend };

        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWdPos;\nvarying vec3 vWdNorm;')
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvWdPos = transformed;\nvWdNorm = normalize(objectNormal);'
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            [
              '#include <common>',
              'uniform sampler2D uWdNoise;',
              'uniform vec3 uWdPale, uWdDark;',
              'uniform vec4 uWdCfgA, uWdCfgB;',
              'uniform float uWdBlend;',
              'varying vec3 vWdPos, vWdNorm;',
              'vec4 wd_sample(vec2 p){ return texture2D(uWdNoise, p / 64.0); }',
              'vec3 wd_bumpNormal(vec3 surfPos, vec3 surfNorm, float h, float str){',
              '  vec3 dpx = dFdx(surfPos); vec3 dpy = dFdy(surfPos);',
              '  vec3 r1 = cross(dpy, surfNorm); vec3 r2 = cross(surfNorm, dpx);',
              '  float det = dot(dpx, r1);',
              '  float sgn = det < 0.0 ? -1.0 : 1.0;',
              '  float absDet = max(abs(det), 1e-6);',
              '  vec3 grad = sgn * (dFdx(h) * r1 + dFdy(h) * r2);',
              '  float gLen = length(grad);',
              '  float maxG = 0.38 * absDet;',
              '  if (gLen > maxG) grad *= maxG / max(gLen, 1e-6);',
              '  return normalize(absDet * surfNorm - grad * str);',
              '}',
              'void wd_eval(vec3 pos, vec3 nrm, out vec3 outCol, out float outRough, out float outH){',
              '  float ringFreq = uWdCfgA.x; float gScale = uWdCfgA.y; float offAx = uWdCfgA.z; float ax = uWdCfgA.w;',
              '  float rayStr = uWdCfgB.x; float chkStr = uWdCfgB.y; float urushi = uWdCfgB.w;',
              '  vec3 p = pos * gScale;',
              '  float along = ax < 0.5 ? p.x : (ax < 1.5 ? p.y : p.z);',
              '  vec2 cross2 = ax < 0.5 ? p.yz : (ax < 1.5 ? p.xz : p.xy);',
              '  float axDot = ax < 0.5 ? abs(nrm.x) : (ax < 1.5 ? abs(nrm.y) : abs(nrm.z));',
              '  float endgrain = pow(clamp(axDot, 0.0, 1.0), 6.0);',
              '  vec4 broad = wd_sample(vec2(along * 0.45 + 3.1, cross2.x * 0.65 - 1.7));',
              '  vec4 curl = wd_sample(vec2(along * 0.85, cross2.y * 1.15 + 5.3));',
              '  vec2 drift = vec2(broad.r - 0.5, curl.b - 0.5) * 0.34;',
              '  float rad = length((cross2 + vec2(-drift.x, offAx + 0.48 - drift.y)) * vec2(1.0, 0.58));',
              '  float growth = rad * ringFreq + (broad.g - 0.5) * 2.2;',
              '  float gFw = max(fwidth(growth), 1e-4);',
              '  float ringFade = 1.0 - smoothstep(0.16, 0.72, gFw);',
              '  float ringIdx = floor(growth);',
              '  float phase = fract(growth);',
              '  float annual = wd_sample(vec2(ringIdx * 1.73, along * 0.12)).r;',
              '  float lateW = 0.065 + annual * 0.21;',
              '  float late = smoothstep(0.94 - lateW, 0.97 - lateW, phase) * (1.0 - smoothstep(0.965, 1.0, phase));',
              '  late = mix(0.18, late, ringFade);',
              '  float fiberX = rad * ringFreq * 0.24 + cross2.x * 1.3;',
              '  vec2 poreUv = mix(vec2(fiberX * 26.0, along * 4.5), cross2 * 34.0, endgrain);',
              '  float poreFw = length(fwidth(poreUv));',
              '  float poreFade = 1.0 - smoothstep(0.08, 0.42, poreFw);',
              '  float pores = smoothstep(0.60, 0.76, wd_sample(poreUv).r) * poreFade;',
              '  vec2 fibUv = vec2(fiberX * 48.0, along * 1.8);',
              '  float fibFade = 1.0 - smoothstep(0.10, 0.48, length(fwidth(fibUv)));',
              '  float fibres = (wd_sample(fibUv).g - 0.5) * fibFade * mix(1.0, 0.25, endgrain);',
              '  vec2 rayUv = vec2(cross2.x * 9.0, along * 38.0);',
              '  float rayFade = 1.0 - smoothstep(0.10, 0.46, length(fwidth(rayUv)));',
              '  float rays = smoothstep(0.66, 0.80, wd_sample(rayUv).b) * rayFade * rayStr * (1.0 - endgrain);',
              '  float checks = smoothstep(0.72, 0.84, curl.b) * chkStr * ringFade;',
              '  float tone = 0.09 + late * 0.42 + pores * 0.22 - fibres * 0.14 + (broad.g - 0.5) * 0.22 + checks * 0.32;',
              '  vec3 col = mix(uWdPale, uWdDark, clamp(tone, 0.04, 0.88));',
              '  col = mix(col, uWdPale * 1.12, rays * 0.26);',
              '  col *= 0.93 + annual * 0.095;',
              '  col *= 1.0 - endgrain * (0.06 + pores * 0.14 + urushi * 0.35);',
              '  if (urushi > 0.01) {',
              '    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));',
              '    col = mix(col, pow(max(col, vec3(0.002)), vec3(0.84)) * vec3(1.08, 0.92, 0.78), urushi * 0.55);',
              '    col *= mix(1.0, 0.85 + 0.25 * sqrt(max(luma, 0.0)), urushi);',
              '  }',
              '  outCol = col;',
              '  // Kasumidera shared wear mask (3d-kasumidera-ultra-realism): split lacquer/oil finish from worn exposed cedar & edge scuffs',
              '  float splashBand = 1.0 - smoothstep(0.18, 0.92, abs(pos.y));',
              '  float edgeWear = smoothstep(0.42, 0.88, 1.0 - abs(nrm.y)) * smoothstep(0.54, 0.82, broad.r * 0.65 + curl.g * 0.35);',
              '  float wearZone = clamp(smoothstep(0.35, 0.85, abs(nrm.y)) * (0.45 + 0.55 * broad.r) + edgeWear * (0.45 + 0.40 * splashBand), 0.0, 1.0);',
              '  float chipMask = smoothstep(0.76, 0.92, curl.r * 0.6 + broad.b * 0.4) * wearZone;',
              '  vec3 exposedTimber = mix(uWdPale * vec3(1.10, 1.02, 0.90), uWdDark * vec3(1.18, 1.06, 0.92), clamp(tone * 0.85, 0.0, 1.0));',
              '  outCol = mix(outCol, exposedTimber, wearZone * (0.16 + urushi * 0.34));',
              '  outCol *= 1.0 - chipMask * 0.14;',
              '  // Worn areas lose glossy lacquer and become rougher bare wood; unbroken urushi stays satin',
              '  float wornRoughLift = wearZone * (0.14 + urushi * 0.24) + chipMask * 0.16;',
              '  outRough = clamp(0.86 + late * 0.13 + pores * 0.19 + (broad.b - 0.5) * 0.18 - rays * 0.08 + endgrain * 0.16 - urushi * 0.16 + wornRoughLift, 0.34, 1.0);',
              '  outH = (-pores * 0.42 + fibres * 0.12 - late * 0.16 - checks * 0.24 - chipMask * 0.28) * (1.0 - smoothstep(0.06, 0.22, poreFw));',
              '}'
            ].join('\n')
          )
          .replace(
            '#include <map_fragment>',
            [
              '#include <map_fragment>',
              'vec3 wdCol; float wdRough; float wdH;',
              'wd_eval(vWdPos, normalize(vWdNorm), wdCol, wdRough, wdH);',
              'diffuseColor.rgb = mix(diffuseColor.rgb, wdCol, uWdBlend);'
            ].join('\n')
          )
          .replace(
            '#include <roughnessmap_fragment>',
            [
              '#include <roughnessmap_fragment>',
              'roughnessFactor = clamp(roughnessFactor * wdRough, 0.35, 1.0);'
            ].join('\n')
          )
          .replace(
            '#include <normal_fragment_maps>',
            [
              '#include <normal_fragment_maps>',
              '#ifdef KYOTO_INTRO_CLAY',
              'if (clayW < 0.96) {',
              '  normal = wd_bumpNormal(-vViewPosition, normal, wdH, uWdCfgB.z * (1.0 - clayW));',
              '}',
              '#else',
              'normal = wd_bumpNormal(-vViewPosition, normal, wdH, uWdCfgB.z);',
              '#endif'
            ].join('\n')
          );
      },
    };
  }

  /* ── 4. Composable True-Conductor Metal Surface Patch (3d-metal-material) ── */
  const METAL_PRESETS = {
    copper: {
      key: 'metal-copper',
      f0: [0.95, 0.64, 0.54],
      patinaCol: [0.10, 0.34, 0.27],
      baseRough: 0.34,
      patinaAmt: 0.42,
      scratchAmt: 0.18,
      envInt: 0.92,
    },
    brass: {
      key: 'metal-brass',
      f0: [0.89, 0.72, 0.36],
      patinaCol: [0.11, 0.075, 0.03],
      baseRough: 0.24,
      patinaAmt: 0.22,
      scratchAmt: 0.20,
      envInt: 0.96,
    },
    iron: {
      key: 'metal-iron',
      f0: [0.56, 0.57, 0.58],
      patinaCol: [0.14, 0.06, 0.03],
      baseRough: 0.42,
      patinaAmt: 0.34,
      scratchAmt: 0.16,
      envInt: 0.86,
    },
  };

  function makeMetalSurfacePatch(T, presetName, overrides) {
    const cfg = Object.assign({}, METAL_PRESETS[presetName] || METAL_PRESETS.iron, overrides || {});
    return {
      key: cfg.key,
      configureMaterial(mat, envTex) {
        mat.metalness = 1.0;
        mat.roughness = cfg.baseRough;
        mat.color.setRGB(cfg.f0[0], cfg.f0[1], cfg.f0[2], T.LinearSRGBColorSpace);
        if (envTex) {
          /* Explicit mat.envMap required on Three.js r163+ so envMapIntensity is honored */
          mat.envMap = envTex;
          mat.envMapIntensity = cfg.envInt;
        }
        return mat;
      },
      apply(shader) {
        shader.uniforms.uMtPatCol = { value: new T.Vector3(cfg.patinaCol[0], cfg.patinaCol[1], cfg.patinaCol[2]) };
        shader.uniforms.uMtParams = { value: new T.Vector3(cfg.patinaAmt, cfg.scratchAmt, cfg.baseRough) };

        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vMtPos;\nvarying vec3 vMtNorm;')
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvMtPos = transformed;\nvMtNorm = normalize(objectNormal);'
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            [
              '#include <common>',
              'uniform vec3 uMtPatCol, uMtParams;',
              'varying vec3 vMtPos, vMtNorm;',
              'float mt_hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
              'float mt_noise(vec2 p){',
              '  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
              '  return mix(mix(mt_hash(i), mt_hash(i + vec2(1.0, 0.0)), f.x),',
              '             mix(mt_hash(i + vec2(0.0, 1.0)), mt_hash(i + vec2(1.0, 1.0)), f.x), f.y);',
              '}',
              'float mt_fbm(vec2 p){',
              '  float s = 0.0; float a = 0.55;',
              '  for(int i = 0; i < 3; i++){ s += a * mt_noise(p); p = p * 2.13 + vec2(7.1, 13.7); a *= 0.45; }',
              '  return s;',
              '}'
            ].join('\n')
          )
          .replace(
            '#include <map_fragment>',
            [
              '#include <map_fragment>',
              'vec3 mtN = abs(normalize(vMtNorm));',
              'vec2 mtP = mtN.y > 0.6 ? vMtPos.xz : (mtN.x > 0.6 ? vMtPos.yz : vMtPos.xy);',
              'float mtFw = max(length(fwidth(mtP)), 1e-4);',
              'float mtFineFade = 1.0 - smoothstep(0.008, 0.045, mtFw);',
              'float mtEdgeWear = clamp(1.0 - max(mtN.x, max(mtN.y, mtN.z)), 0.0, 1.0);',
              'float mtMacro = mt_fbm(mtP * 7.5);',
              'float mtMicro = mt_fbm(mtP * 54.0);',
              'float mtPat = clamp(smoothstep(0.46, 0.78, mtMacro * 0.65 + mtMicro * 0.35) * uMtParams.x * (1.0 - mtEdgeWear * 1.45), 0.0, 0.82);',
              'float mtScrA = smoothstep(0.76, 0.92, mt_noise(vec2(mtP.x * 95.0, mtP.y * 8.0)));',
              'float mtScrB = smoothstep(0.78, 0.93, mt_noise(vec2(mtP.x * 11.0 + mtP.y * 42.0, mtP.y * 74.0)));',
              'float mtScratch = max(mtScrA, mtScrB) * uMtParams.y * mtFineFade;',
              'float mtSmear = (mtMacro - 0.5) * 0.14;',
              'diffuseColor.rgb = mix(diffuseColor.rgb, uMtPatCol, mtPat);'
            ].join('\n')
          )
          .replace(
            '#include <roughnessmap_fragment>',
            [
              '#include <roughnessmap_fragment>',
              'roughnessFactor = clamp(roughnessFactor + mtSmear + mtScratch + mtPat * 0.42 - mtEdgeWear * 0.10, 0.06, 0.95);'
            ].join('\n')
          )
          .replace(
            '#include <metalnessmap_fragment>',
            [
              '#include <metalnessmap_fragment>',
              'metalnessFactor = clamp(mix(metalnessFactor, 0.28, mtPat), 0.0, 1.0);'
            ].join('\n')
          );
      },
    };
  }

  /* ── 5. Height-Faded Volumetric Shoji/Canopy Sun Shafts + Beam-Gated Dust Motes ── */
  function createVolumetricShafts(T, opts) {
    const mobile = !!(opts && opts.mobile);
    const group = new T.Group();
    group.name = 'VolumetricSunShafts';

    const shaftUniforms = {
      uTime: { value: 0 },
      uColor: { value: new T.Color(0xffe6b8) },
      uGain: { value: 0.0 },
    };

    const shaftMat = new T.ShaderMaterial({
      uniforms: shaftUniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      vertexShader: [
        'varying vec2 vUv;',
        'varying float vWorldY;',
        'varying vec3 vNormalV, vViewDir;',
        'void main(){',
        '  vUv = uv;',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldY = wp.y;',
        '  vec4 mv = viewMatrix * wp;',
        '  vNormalV = normalize(normalMatrix * normal);',
        '  vViewDir = normalize(-mv.xyz);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform float uTime, uGain;',
        'uniform vec3 uColor;',
        'varying vec2 vUv;',
        'varying float vWorldY;',
        'varying vec3 vNormalV, vViewDir;',
        'float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float n2(vec2 p){',
        '  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
        '  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);',
        '}',
        'void main(){',
        '  if (uGain < 0.002) discard;',
        '  float across = abs(vUv.x * 2.0 - 1.0);',
        '  float edge = pow(clamp(1.0 - across, 0.0, 1.0), 2.2);',
        '  float along = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.58, 1.0, vUv.y));',
        '  float footFade = smoothstep(0.14, 0.62, vWorldY);',
        '  float graze = pow(clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0), 0.75);',
        '  float f1 = n2(vec2(vUv.x * 5.2 + uTime * 0.05, vUv.y * 2.1 - uTime * 0.07));',
        '  float f2 = n2(vec2(vUv.x * 11.4 - uTime * 0.08, vUv.y * 4.5 + uTime * 0.04));',
        '  float streak = 0.62 + 0.38 * (f1 * 0.65 + f2 * 0.35);',
        '  float intensity = edge * along * footFade * graze * streak * uGain;',
        '  gl_FragColor = vec4(uColor * intensity, 0.0);',
        '}'
      ].join('\n'),
    });

    /* Five restrained volumetric planes: 3 filtering across engawa/shoji, 2 through pine eaves */
    const specs = [
      { pos: [-1.15, 1.55, 0.85], w: 0.72, h: 3.1, ry: 0.18 },
      { pos: [0.35, 1.60, 0.92],  w: 0.84, h: 3.2, ry: 0.05 },
      { pos: [1.55, 1.52, 0.78],  w: 0.68, h: 2.9, ry: -0.14 },
      { pos: [-2.45, 1.85, 2.35], w: 0.92, h: 3.4, ry: 0.35 },
      { pos: [2.35, 1.78, 2.45],  w: 0.88, h: 3.3, ry: -0.32 },
    ];
    const shaftMeshes = specs.map((sp) => {
      const m = new T.Mesh(new T.PlaneGeometry(sp.w, sp.h), shaftMat);
      m.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      m.rotation.set(0.32, sp.ry, -0.36);
      m.renderOrder = 6;
      group.add(m);
      return { mesh: m, baseRy: sp.ry };
    });

    /* Beam-gated sunlit dust motes */
    const dustCount = mobile ? 240 : 520;
    const dPos = new Float32Array(dustCount * 3);
    const dSeed = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const sp = specs[i % specs.length];
      const u = ((i * 0.6180339) % 1) - 0.5;
      const v = ((i * 0.381966) % 1) - 0.5;
      const w = ((i * 0.754877) % 1) - 0.5;
      dPos[i * 3]     = sp.pos[0] + u * 1.1;
      dPos[i * 3 + 1] = Math.max(0.32, sp.pos[1] + v * 1.6);
      dPos[i * 3 + 2] = sp.pos[2] + w * 1.1;
      dSeed[i * 3]     = (i * 1.37) % 6.283;
      dSeed[i * 3 + 1] = 0.6 + ((i * 0.29) % 0.9);
      dSeed[i * 3 + 2] = 0.5 + ((i * 0.43) % 0.8);
    }
    const dustGeo = new T.BufferGeometry();
    dustGeo.setAttribute('position', new T.BufferAttribute(dPos, 3));
    dustGeo.setAttribute('aSeed', new T.BufferAttribute(dSeed, 3));

    const dustUniforms = {
      uTime: { value: 0 },
      uColor: { value: new T.Color(0xfff0cc) },
      uOpacity: { value: 0.0 },
      uDpr: { value: 1.0 },
    };
    const dustMat = new T.ShaderMaterial({
      uniforms: dustUniforms,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      vertexShader: [
        'uniform float uTime, uDpr;',
        'attribute vec3 aSeed;',
        'varying float vTwinkle;',
        'void main(){',
        '  vec3 p = position;',
        '  p.x += sin(uTime * 0.28 * aSeed.y + aSeed.x) * 0.16;',
        '  p.y += sin(uTime * 0.21 * aSeed.z + aSeed.x * 1.7) * 0.12;',
        '  p.z += cos(uTime * 0.25 * aSeed.y + aSeed.x * 0.9) * 0.14;',
        '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
        '  float dist = max(1.2, -mv.z);',
        '  gl_PointSize = clamp((15.0 * aSeed.z * uDpr) / dist, 2.0, 18.0);',
        '  vTwinkle = 0.55 + 0.45 * sin(uTime * 1.35 * aSeed.y + aSeed.x * 2.0);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision mediump float;',
        'uniform vec3 uColor;',
        'uniform float uOpacity;',
        'varying float vTwinkle;',
        'void main(){',
        '  vec2 d = gl_PointCoord - 0.5;',
        '  float r2 = dot(d, d);',
        '  if (r2 > 0.25) discard;',
        '  float soft = (1.0 - smoothstep(0.02, 0.25, r2)) * vTwinkle * uOpacity;',
        '  gl_FragColor = vec4(uColor * soft, soft);',
        '}'
      ].join('\n'),
    });
    const dustPts = new T.Points(dustGeo, dustMat);
    dustPts.renderOrder = 7;
    group.add(dustPts);

    return {
      group,
      update(clock, sunPos, sunCol, moodFloat, winterWeight, dpr, visibleFactor, blocked) {
        /* Peak shafts in Morning (0) & Afternoon (1), warm low dusk (2), vanish by Night (3) */
        const daylight = Math.max(0, 1 - Math.max(0, (moodFloat - 1.55) / 1.15));
        const seasonScale = 1.0 - winterWeight * 0.32;
        const gain = 0.095 * daylight * seasonScale * visibleFactor;
        group.visible = gain > 0.003;
        if (!group.visible) return;

        shaftUniforms.uTime.value = blocked ? 1.2 : clock;
        shaftUniforms.uColor.value.copy(sunCol);
        shaftUniforms.uGain.value = gain;

        dustUniforms.uTime.value = blocked ? 1.2 : clock;
        dustUniforms.uColor.value.copy(sunCol).lerp(new T.Color(0xfff6dc), 0.35);
        dustUniforms.uOpacity.value = Math.min(0.42, gain * 3.8);
        dustUniforms.uDpr.value = dpr || 1;

        /* Align shaft tilt subtly with live sun X/Y so beams follow Morning -> Dusk arc */
        const tiltZ = Math.max(-0.62, Math.min(0.62, -sunPos.x / Math.max(3.5, sunPos.y) * 0.52));
        for (const s of shaftMeshes) {
          s.mesh.rotation.z = tiltZ;
        }
      },
      dispose() {
        shaftMeshes.forEach((s) => s.mesh.geometry.dispose());
        shaftMat.dispose();
        dustGeo.dispose();
        dustMat.dispose();
      },
    };
  }

  /* ── 6. Perspective-Camera Depth Snow (Adapted from render-depth-snow/assets/snow.mjs) ── */
  function createDepthSnow(T, opts) {
    const mobile = !!(opts && opts.mobile);
    const maxFlakes = mobile ? 620 : 1200;
    const taps = mobile ? 5 : 9;
    let seed = 57;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

    const flakes = new T.InstancedBufferGeometry();
    const seeds = new Float32Array(maxFlakes * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = random();
    flakes.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    flakes.setIndex([0, 1, 2, 0, 2, 3]);
    flakes.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4));

    const grains = new Float32Array(maxFlakes * 4);
    for (let i = 0; i < grains.length; i += 4) {
      grains[i]     = 0.00072 + 0.00125 * Math.pow(random(), 1.6);
      grains[i + 1] = 0.18 + 0.60 * Math.pow(random(), 1.2);
      grains[i + 2] = random() * Math.PI * 2;
      grains[i + 3] = 0.55 + random() * 0.9;
    }
    flakes.setAttribute('grain', new T.InstancedBufferAttribute(grains, 4));

    const uniforms = {
      focusMeters: { value: 6.2 },
      clock: { value: 0 },
      travel: { value: 0 },
      wind: { value: 0.55 },
      shutter: { value: 0.032 },
      resolution: { value: new T.Vector2(1, 1) },
      amount: { value: 0 },
      nightMix: { value: 0 },
      linearHdr: { value: 0 },
    };

    const mat = new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      vertexShader: [
        'uniform float clock, travel, wind, shutter, focusMeters;',
        'uniform vec2 resolution;',
        'attribute vec4 seed, grain;',
        'varying vec2 crystal, trail;',
        'varying float coc;',
        'varying vec4 surface;',
        'void main(){',
        '  float rate = 0.82 + seed.w * 1.87;',
        '  float phase = grain.z + clock * rate;',
        '  float lift = phase * 1.63 + seed.y * 18.0;',
        '  float eddy = 0.77 * clock + seed.x * 12.0 + seed.z * 8.0;',
        '  float depth = 13.0 - 9.6 * seed.z + 0.16 * sin(0.48 * lift);',
        '  float proximity = 1.0 - smoothstep(3.4, 13.0, depth);',
        '  float radius = max(0.85, resolution.y * grain.x * mix(0.84, 1.48, proximity));',
        '  float speed = (0.062 + 0.090 * seed.w) * (0.88 + 0.45 * proximity);',
        '  float drift = (0.064 + 0.080 * proximity + 0.032 * seed.w) * grain.w;',
        '  float flutter = 0.018 + 0.032 * seed.z;',
        '  vec2 center = fract(seed.xy + vec2(-travel * drift + flutter * sin(phase) + 0.035 * cos(eddy), -clock * speed + 0.009 * cos(lift) + 0.013 * sin(eddy)));',
        '  vec2 velocity = vec2(-wind * drift + flutter * rate * cos(phase) - 0.035 * 0.77 * sin(eddy), -speed - 0.009 * 1.63 * rate * sin(lift) + 0.013 * 0.77 * cos(eddy)) * resolution * 1.08;',
        '  vec2 direction = normalize(velocity + vec2(1e-5, -1e-5));',
        '  vec2 side = vec2(direction.y, -direction.x);',
        '  float exposure = min(length(velocity) * shutter, 5.8 * radius);',
        '  float spin = seed.y * 31.0 + clock * (0.5 + 1.24 * seed.x) * sign(seed.x - 0.5) + 0.33 * sin(lift);',
        '  mat2 tilt = mat2(cos(spin), -sin(spin), sin(spin), cos(spin));',
        '  float distanceToFocus = focusMeters - depth;',
        '  float blur = resolution.y * (0.0044 * smoothstep(0.45, 2.55, distanceToFocus) + 0.0011 * smoothstep(1.1, 5.6, -distanceToFocus));',
        '  coc = blur / radius;',
        '  float extent = radius * 1.52 + blur + 0.8;',
        '  vec2 offset = side * position.x * extent + direction * position.y * (extent + 0.5 * exposure);',
        '  crystal = tilt * offset / radius;',
        '  trail = tilt * direction * exposure / radius;',
        '  vec4 projected = projectionMatrix * vec4(0.0, 0.0, -depth, 1.0);',
        '  vec2 ndc = (center * 2.0 - 1.0) * 1.08 + 2.0 * offset / max(resolution, vec2(1.0));',
        '  /* Perspective projection preservation: scale clip XY by projected.w, retain projected.zw */',
        '  gl_Position = vec4(ndc * projected.w, projected.z, projected.w);',
        '  float opacity = grain.y * (0.67 + 0.33 * abs(sin(phase))) / sqrt(1.0 + 1.6 * coc * coc);',
        '  surface = vec4(0.16 + 0.52 / radius, 0.42 + 0.43 * abs(cos(lift)), seed.x, opacity);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform float amount, nightMix, linearHdr;',
        'varying vec2 crystal, trail;',
        'varying float coc;',
        'varying vec4 surface;',
        'float plate(vec2 p){ p = abs(p); return max(p.y, dot(p, vec2(0.866025, 0.5))); }',
        'float flake(vec2 p){',
        '  float aperture = mix(length(p), plate(p), 0.35) / (0.82 + coc);',
        '  float bokeh = (1.0 - smoothstep(0.18, 1.04, aperture)) * 0.69;',
        '  if (coc >= 1.55) return bokeh;',
        '  p.y /= surface.y;',
        '  float a = plate(p) - 0.77;',
        '  float b = plate(p.yx - vec2(0.29, 0.68)) - 0.27 - 0.27 * surface.z;',
        '  float c = plate(p - vec2(-0.54, -0.42)) - 0.42 + 0.21 * surface.z;',
        '  float d = min(a, min(b, c));',
        '  float edge = surface.x + 0.55 * coc;',
        '  return mix(1.0 - smoothstep(-edge, edge, d), bokeh, smoothstep(0.42, 1.55, coc));',
        '}',
        'vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }',
        'void main(){',
        '  float coverage = 0.0;',
        '  float normW = 0.0;',
        `  for (int i = 0; i < ${taps}; i++) {`,
        `    float t = (float(i) - ${(taps - 1) * 0.5}.0) / ${Math.max(1, taps - 1)}.0;`,
        '    float w = 1.0 + 0.61 * t - 2.8 * t * t;',
        '    coverage += flake(crystal - t * trail) * max(w, 0.15);',
        '    normW += max(w, 0.15);',
        '  }',
        '  float a = (coverage / max(normW, 1.0)) * surface.w * amount;',
        '  if (a < 0.004) discard;',
        '  vec3 hdrIce = mix(vec3(2.45, 2.70, 3.05), vec3(1.18, 1.72, 2.55), nightMix);',
        '  vec3 col = linearHdr > 0.5 ? hdrIce : pow(aces(hdrIce), vec3(1.0 / 2.2));',
        '  gl_FragColor = vec4(col, clamp(a, 0.0, 0.92));',
        '}'
      ].join('\n'),
    });

    const mesh = new T.Mesh(flakes, mat);
    mesh.name = 'KyotoDepthSnow';
    mesh.frustumCulled = false;
    mesh.renderOrder = 9;
    mesh.visible = false;

    let time = 0;
    let travel = 0;

    return {
      mesh,
      step(dt, width, height, optsStep) {
        const o = optsStep || {};
        const amt = o.amount || 0;
        mesh.visible = amt > 0.004;
        if (!mesh.visible) return;
        const stepDt = o.blocked ? 0 : Math.min(0.05, Math.max(0, dt || 0));
        const wind = o.wind != null ? o.wind : 0.52;
        time += stepDt;
        travel += wind * stepDt;
        uniforms.clock.value = time;
        uniforms.travel.value = travel;
        uniforms.wind.value = wind;
        uniforms.focusMeters.value = o.focus || 6.2;
        uniforms.resolution.value.set(Math.max(1, width), Math.max(1, height));
        uniforms.amount.value = amt;
        uniforms.nightMix.value = o.night || 0;
        uniforms.linearHdr.value = o.linearHdr ? 1.0 : 0.0;
        uniforms.shutter.value = stepDt > 0 ? 0.034 : 0.0;
        const areaScale = Math.max(0.45, Math.min(1.25, Math.sqrt((width * height) / (2560 * 1440))));
        flakes.instanceCount = Math.min(maxFlakes, Math.round((mobile ? 480 : 880) * areaScale));
      },
      dispose() {
        flakes.dispose();
        mat.dispose();
      },
    };
  }

  /* ── 7. Procedural Japanese Wagtail (Adapted from animate-procedural-birds/wagtail.js) ── */
  function createWagtail(T, opts) {
    const o = opts || {};
    const onTakeoff = o.onTakeoff || null;
    const bird = new T.Group();
    const body = new T.Group();
    const head = new T.Group();
    const tail = new T.Group();
    const mat = (color) => new T.MeshStandardMaterial({ color, roughness: 0.78 });
    const charcoal = mat(0x242831);
    const ivory = mat(0xe3dfd0);
    const slate = mat(0x626674);
    const horn = mat(0x302d29);

    bird.add(body);
    body.position.y = 0.059;
    body.add(head, tail);
    head.position.set(0, 0.036, 0.038);
    tail.position.set(0, 0, -0.043);

    function lobe(parent, material, x, y, z, sx, sy, sz) {
      const part = new T.Mesh(new T.SphereGeometry(1, 18, 12), material);
      part.scale.set(sx, sy, sz);
      part.position.set(x, y, z);
      part.castShadow = true;
      part.receiveShadow = true;
      parent.add(part);
      return part;
    }
    function shaft(parent, a, b, r, material) {
      const delta = new T.Vector3().subVectors(b, a);
      const mesh = new T.Mesh(new T.CylinderGeometry(r * 0.65, r, delta.length(), 7), material);
      mesh.position.copy(a).lerp(b, 0.5);
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    }
    const v = (x, y, z) => new T.Vector3(x, y, z);
    function feather(parent, root, tip, width, material, lift) {
      const lf = lift || 0;
      const axis = tip.clone().sub(root);
      const side = v(axis.z, 0, -axis.x).normalize();
      const positions = [];
      const indices = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const breath = Math.pow(Math.sin(Math.PI * u), 0.68) * width;
        const centre = root.clone().addScaledVector(axis, u);
        centre.y += Math.sin(Math.PI * u) * lf;
        for (const k of [-1, 0, 1]) {
          const p = centre.clone().addScaledVector(side, k * breath * (k < 0 ? 0.65 : 1));
          p.y -= Math.abs(k) * breath * 0.21;
          positions.push(p.x, p.y, p.z);
        }
        if (i) {
          for (let j = 0; j < 2; j++) {
            const a = (i - 1) * 3 + j;
            indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
          }
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      material.side = T.DoubleSide;
      const mesh = new T.Mesh(geo, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    }

    lobe(body, ivory, 0, 0, 0, 0.027, 0.030, 0.055);
    lobe(body, slate, 0, 0.012, -0.010, 0.025, 0.023, 0.049);
    lobe(head, ivory, 0, 0, 0, 0.021, 0.022, 0.024);
    lobe(head, charcoal, 0, 0.010, -0.002, 0.021, 0.014, 0.023);
    lobe(body, charcoal, 0, 0.014, 0.037, 0.021, 0.023, 0.017);
    for (const side of [-1, 1]) {
      lobe(head, charcoal, side * 0.017, 0.002, 0.003, 0.005, 0.005, 0.020);
      lobe(head, ivory, side * 0.018, 0.007, 0.008, 0.0036, 0.0029, 0.016);
      lobe(head, horn, side * 0.020, 0.004, 0.010, 0.0033, 0.0035, 0.0035);
    }
    const bill = new T.Mesh(new T.ConeGeometry(0.0055, 0.023, 9), horn);
    bill.rotation.x = Math.PI / 2;
    bill.position.set(0, 0.001, 0.032);
    bill.castShadow = true;
    head.add(bill);

    for (let i = -3; i <= 3; i++) {
      feather(tail, v(0.0015 * i, 0, 0), v(i * 0.004, -0.006, -0.080 + Math.abs(i) * 0.005), 0.0039, Math.abs(i) === 3 ? ivory : charcoal, 0.002);
    }
    const wings = [];
    const legs = new T.Group();
    bird.add(legs);
    for (const sign of [-1, 1]) {
      const wing = new T.Group();
      wing.position.set(sign * 0.014, 0.010, 0.012);
      body.add(wing);
      wings.push(wing);
      for (let i = 0; i < 9; i++) {
        const u = i / 8;
        feather(wing, v(sign * 0.006 * u, 0.006 * u, 0), v(sign * (0.109 - 0.052 * u), -0.005 + 0.004 * u, -0.031 - 0.028 * u), 0.0075, charcoal, 0.006);
      }
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 7; i++) {
          const u = i / 6;
          feather(wing, v(sign * 0.001, 0.003 + row * 0.0008, 0.004), v(sign * (0.077 - 0.051 * u) * (1 - row * 0.24), 0.008, -0.021 - 0.015 * u + 0.003 * row), 0.0068, row ? slate : ivory, 0.006);
        }
      }
      const ankle = v(sign * 0.014, 0.005, 0);
      shaft(legs, v(sign * 0.014, 0.042, 0.003), v(sign * 0.014, 0.021, -0.004), 0.0014, horn);
      shaft(legs, v(sign * 0.014, 0.021, -0.004), ankle, 0.0010, horn);
      for (const spread of [-1, 0, 1]) {
        shaft(legs, ankle, v(sign * 0.014 + spread * 0.005, 0, 0.014 - Math.abs(spread) * 0.004), 0.00065, horn);
      }
      shaft(legs, ankle, v(sign * 0.014, 0, -0.009), 0.0007, horn);
    }

    /* Realistic Kyoto white wagtail scale slightly lifted for architectural camera readability */
    bird.scale.setScalar(1.32);

    /* Two grounded courtyard perches: Tsukubai stone basin rim <-> Kasuga lantern umbrella rim */
    const perchA = new T.Vector3(-1.72, 0.355, 2.75);
    const perchB = new T.Vector3(-2.72, 1.485, 2.28);
    const yawA = 0.72;
    const yawB = 1.95;

    let atIndex = 0;
    let flying = false;
    let flightT = 0;
    const FLIGHT_DUR = 1.65;
    let idleTimer = 0;
    const IDLE_HOLD = 10.5;
    const tmpPos = new T.Vector3();

    function pose(t, flight) {
      const fl = flight || 0;
      const wingBeat = Math.sin(t * 2 * Math.PI * 7.4);
      const breathe = Math.sin(t * 3.8);
      body.position.y = 0.059 + 0.00085 * breathe;
      head.rotation.y = (0.20 * Math.sin(t * 1.4) + 0.12 * Math.sin(t * 0.74)) * (1 - fl * 0.65);
      head.rotation.x = 0.045 * Math.sin(t * 2.1) * (1 - fl);
      tail.rotation.x = 0.07 + 0.11 * Math.sin(2.65 * t) * (1 - fl * 0.4);
      for (let i = 0; i < wings.length; i++) {
        const sign = i ? 1 : -1;
        const wing = wings[i];
        wing.rotation.order = 'YXZ';
        wing.rotation.y = sign * (1.20 - 0.99 * fl);
        wing.rotation.z = sign * (-0.42 * (1 - fl) + fl * (0.14 + 0.77 * wingBeat));
      }
      legs.scale.y = 1 - 0.67 * fl;
      legs.position.y = 0.045 * fl;
    }

    function startHop() {
      if (flying) return;
      flying = true;
      flightT = 0;
      idleTimer = 0;
      if (onTakeoff) onTakeoff();
    }

    bird.position.copy(perchA);
    bird.rotation.y = yawA;
    pose(0, 0);

    return {
      bird,
      triggerHop: startHop,
      update(dt, clock, visible, blocked) {
        bird.visible = !!visible;
        if (!visible) return;
        if (blocked) {
          flying = false;
          bird.position.copy(perchA);
          bird.rotation.set(0, yawA, 0);
          pose(0.4, 0);
          return;
        }
        if (flying) {
          flightT += dt;
          const u = Math.min(1, flightT / FLIGHT_DUR);
          const s = u * u * (3 - 2 * u);
          const from = atIndex === 0 ? perchA : perchB;
          const to = atIndex === 0 ? perchB : perchA;
          tmpPos.lerpVectors(from, to, s);
          tmpPos.y += Math.sin(Math.PI * u) * 0.78;
          const dx = to.x - from.x;
          const dz = to.z - from.z;
          bird.position.copy(tmpPos);
          bird.rotation.y = Math.atan2(dx, dz);
          bird.rotation.x = -Math.cos(Math.PI * u) * 0.24;
          const flightW = Math.sin(Math.PI * u);
          pose(clock, Math.min(1, flightW * 1.25));
          if (u >= 1) {
            flying = false;
            atIndex = 1 - atIndex;
            bird.position.copy(to);
            bird.rotation.set(0, atIndex === 0 ? yawA : yawB, 0);
          }
        } else {
          idleTimer += dt;
          const targetP = atIndex === 0 ? perchA : perchB;
          const targetY = atIndex === 0 ? yawA : yawB;
          bird.position.copy(targetP);
          bird.rotation.x *= 0.85;
          bird.rotation.y += (targetY - bird.rotation.y) * Math.min(1, dt * 6);
          pose(clock, 0);
          if (idleTimer > IDLE_HOLD) startHop();
        }
      },
    };
  }

  /* ── 8. Procedural Woven Cloth Maps & Angle-Integrated Noren (3d-cloth-material) ── */
  function bakeClothMaps(T, preset) {
    const isSilk = preset === 'silk';
    const size = 256;
    const NT = isSilk ? 30 : 24;
    const warpRgb = isSilk ? [136, 118, 86] : [50, 68, 60];
    const weftRgb = isSilk ? [184, 162, 112] : [42, 57, 52];
    const twist = isSilk ? 0.0 : 0.14;
    const normStr = isSilk ? 1.55 : 2.35;

    const cCol = document.createElement('canvas');
    const cNrm = document.createElement('canvas');
    cCol.width = cCol.height = size;
    cNrm.width = cNrm.height = size;
    const gCol = cCol.getContext('2d');
    const gNrm = cNrm.getContext('2d');
    const imgCol = gCol.createImageData(size, size);
    const imgNrm = gNrm.createImageData(size, size);
    const heightField = new Float32Array(size * size);

    function hash1(n) {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    }

    for (let y = 0; y < size; y++) {
      const fy = (y / size) * NT;
      const B = Math.floor(fy);
      const vf = fy - B;
      const weftTone = 0.89 + 0.22 * hash1(B * 17.3 + 5.1);
      const weftW = 0.82 + 0.14 * hash1(B * 31.7);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * NT;
        const A = Math.floor(fx);
        const uf = fx - A;
        const warpTone = 0.89 + 0.22 * hash1(A * 13.7 + 9.2);
        const warpW = 0.82 + 0.14 * hash1(A * 29.3);

        // Interlacement: 5-harness satin for silk, plain weave for linen
        const warpOver = isSilk ? ((2 * A + B) % 5 !== 0) : (((A + B) & 1) === 0);
        const du = Math.abs(uf - 0.5) * 2 / warpW;
        const dv = Math.abs(vf - 0.5) * 2 / weftW;
        const profU = du < 1 ? Math.sqrt(Math.max(0, 1 - du * du)) : 0;
        const profV = dv < 1 ? Math.sqrt(Math.max(0, 1 - dv * dv)) : 0;

        // Thread crossing arch + spun-yarn twist for organic linen
        const archU = warpOver ? 0.65 + 0.35 * Math.sin(vf * Math.PI) : 0.25 + 0.35 * (1 - Math.sin(vf * Math.PI));
        const archV = !warpOver ? 0.65 + 0.35 * Math.sin(uf * Math.PI) : 0.25 + 0.35 * (1 - Math.sin(uf * Math.PI));
        const twU = twist * Math.sin(6.28318 * (4.0 * vf + 1.2 * uf));
        const twV = twist * Math.sin(6.28318 * (4.0 * uf + 1.2 * vf));

        const hU = profU * (archU + twU);
        const hV = profV * (archV + twV);
        const h = Math.max(hU, hV);
        heightField[y * size + x] = h;

        const isWeftTop = hV > hU ? 1 : 0;
        const cavity = 0.54 + 0.46 * Math.min(1, h / 0.88);
        const tone = isWeftTop ? weftTone : warpTone;
        const blot = 0.94 + 0.12 * Math.sin(x * 0.05 + Math.cos(y * 0.04) * 2.0);
        const base = isWeftTop ? weftRgb : warpRgb;
        const idx = (y * size + x) * 4;
        imgCol.data[idx] = Math.min(255, Math.max(0, Math.round(base[0] * tone * cavity * blot)));
        imgCol.data[idx + 1] = Math.min(255, Math.max(0, Math.round(base[1] * tone * cavity * blot)));
        imgCol.data[idx + 2] = Math.min(255, Math.max(0, Math.round(base[2] * tone * cavity * blot)));
        imgCol.data[idx + 3] = 255;
      }
    }

    for (let y = 0; y < size; y++) {
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;
        const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * normStr;
        const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * normStr;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const idx = (y * size + x) * 4;
        imgNrm.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        imgNrm.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
        imgNrm.data[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        imgNrm.data[idx + 3] = 255;
      }
    }
    gCol.putImageData(imgCol, 0, 0);
    gNrm.putImageData(imgNrm, 0, 0);

    const map = new T.CanvasTexture(cCol);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;

    const normalMap = new T.CanvasTexture(cNrm);
    normalMap.wrapS = normalMap.wrapT = T.RepeatWrapping;
    normalMap.colorSpace = T.NoColorSpace;
    normalMap.anisotropy = 8;

    return { map, normalMap };
  }

  function createWovenNoren(T, linenMaps, rodMat, envTex) {
    const group = new T.Group();
    const map = linenMaps.map.clone();
    const nrm = linenMaps.normalMap.clone();
    map.repeat.set(3.2, 4.6);
    nrm.repeat.set(3.2, 4.6);
    map.needsUpdate = nrm.needsUpdate = true;

    const clothMat = new T.MeshPhysicalMaterial({
      map,
      normalMap: nrm,
      normalScale: new T.Vector2(1.1, 1.1),
      color: 0x354842,
      roughness: 0.90,
      metalness: 0.0,
      sheen: 0.58,
      sheenRoughness: 0.56,
      sheenColor: new T.Color(0x7c968b),
      anisotropy: 0.0001,
      side: T.DoubleSide,
    });
    if (envTex) {
      clothMat.envMap = envTex;
      clothMat.envMapIntensity = 0.36;
    }

    // Bamboo hanging rod & subtle end collars
    const rod = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 1.06, 10), rodMat);
    rod.rotation.z = Math.PI * 0.5;
    rod.castShadow = true;
    group.add(rod);

    const panels = [];
    const cols = 14, rows = 20;
    const panelW = 0.44, panelH = 0.66;
    for (let p = 0; p < 2; p++) {
      const geo = new T.PlaneGeometry(panelW, panelH, cols, rows);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      const baseX = new Float32Array(pos.count);
      const restS = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        baseX[i] = pos.getX(i);
        restS[i] = 0.5 - pos.getY(i) / panelH; // 0 at rod, 1 at hem
        uv.setXY(i, (baseX[i] / panelW + 0.5), restS[i]);
      }
      const mesh = new T.Mesh(geo, clothMat);
      mesh.position.set(p === 0 ? -0.245 : 0.245, -0.02, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      panels.push({ geo, pos, baseX, restS, phase: p * 1.15 });
    }

    // Angle-integrated fold curve (exact 3d-cloth-material rule: arc length = rest coordinate s)
    function updatePanel(panel, t, windGain) {
      const { geo, pos, baseX, restS, phase } = panel;
      const stride = cols + 1;
      const ds = panelH / rows;
      for (let c = 0; c <= cols; c++) {
        let y = 0, z = 0;
        const xNorm = c / cols - 0.5;
        const pleat = Math.sin(xNorm * 8.2 + phase) * 0.016;
        for (let r = 0; r <= rows; r++) {
          const idx = r * stride + c;
          if (r > 0) {
            const s = r / rows;
            const env = s * s;
            const sway = Math.sin(t * 1.65 + phase - s * 3.1 + xNorm * 1.6) * 0.24
              + Math.sin(t * 2.85 + phase * 1.7 - s * 5.2) * 0.08;
            const alpha = Math.max(-0.85, Math.min(0.85, (0.08 + sway * windGain) * env));
            y -= ds * Math.cos(alpha);
            z += ds * Math.sin(alpha);
          }
          // Subtle turned-under bottom hem thickness curl on final row
          const hemCurl = r === rows ? 0.004 : 0;
          pos.setXYZ(idx, baseX[idx], y, z + pleat * (restS[idx] * 0.85) + hemCurl);
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }

    return {
      group,
      material: clothMat,
      update(clock, rainW, blocked) {
        const t = blocked ? 7.3 : clock;
        const gain = 0.82 + (rainW || 0) * 0.55;
        for (let i = 0; i < panels.length; i++) updatePanel(panels[i], t, gain);
      },
    };
  }

  /* ── 9. Camera-Correct Procedural Atmospheric Sky Dome (3d-sky-background) ── */
  function createAtmosphericSky(T) {
    const uniforms = {
      uZenith: { value: new T.Color(0x1f3630) },
      uMid: { value: new T.Color(0x3a5248) },
      uHorizon: { value: new T.Color(0x889d8b) },
      uSunDir: { value: new T.Vector3(0.45, 0.55, 0.45).normalize() },
      uSunCol: { value: new T.Color(0xfff1d6) },
      uNight: { value: 0.0 },
      uRain: { value: 0.0 },
      uTime: { value: 0.0 },
      uOpacity: { value: 0.0 },
    };

    const mat = new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
      transparent: true,
      vertexShader: [
        'varying vec3 vDir;',
        'void main() {',
        '  vDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform vec3 uZenith, uMid, uHorizon, uSunDir, uSunCol;',
        'uniform float uNight, uRain, uTime, uOpacity;',
        'varying vec3 vDir;',
        'float hash21(vec2 p){',
        '  p = fract(p * vec2(234.34, 435.345));',
        '  p += dot(p, p + 34.23);',
        '  return fract(p.x * p.y);',
        '}',
        'float vnoise(vec2 p){',
        '  vec2 i = floor(p); vec2 f = fract(p);',
        '  vec2 u = f * f * (3.0 - 2.0 * f);',
        '  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),',
        '             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);',
        '}',
        'void main() {',
        '  vec3 d = normalize(vDir);',
        '  float h = clamp(d.y, 0.0, 1.0);',
        '  vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));',
        '  sky = mix(sky, uZenith, smoothstep(0.22, 0.82, h));',
        '  // Keep lower hemisphere seamlessly blended with horizon mist',
        '  sky = mix(sky, uHorizon * 0.52, smoothstep(0.0, -0.22, d.y));',
        '  // Soft drifting wispy high clouds',
        '  if (d.y > 0.03) {',
        '    vec2 cuv = d.xz / (d.y + 0.22) * 1.15 + vec2(uTime * 0.008, uTime * 0.003);',
        '    float cl = vnoise(cuv) * 0.6 + vnoise(cuv * 2.3 + 4.1) * 0.4;',
        '    float mask = smoothstep(0.48 - uRain * 0.16, 0.84, cl) * smoothstep(0.03, 0.25, d.y) * (1.0 - smoothstep(0.75, 1.0, d.y));',
        '    vec3 clCol = mix(uSunCol * 0.92, uHorizon * 0.85, 0.45 + uRain * 0.4);',
        '    sky = mix(sky, clCol, mask * (0.28 + uRain * 0.26) * (1.0 - uNight * 0.55));',
        '  }',
        '  // Sun or moon disc + restrained Mie atmospheric halo aligned to scene sunDir',
        '  float sd = max(0.0, dot(d, normalize(uSunDir)));',
        '  float halo = pow(sd, 6.0) * (0.22 - uRain * 0.14) + pow(sd, 48.0) * (0.34 - uRain * 0.24);',
        '  float disc = smoothstep(0.9985, 0.9994, sd) * (1.0 - uRain * 0.85);',
        '  sky += uSunCol * (halo * (1.0 - uNight * 0.45) + disc * mix(1.35, 0.85, uNight));',
        '  // Faint stars appearing cleanly in clear night sky',
        '  if (uNight > 0.25 && d.y > 0.08 && uRain < 0.75) {',
        '    vec2 sp = floor(d.xz / (d.y + 0.35) * 110.0);',
        '    float st = hash21(sp);',
        '    float tw = 0.65 + 0.35 * sin(uTime * 2.4 + st * 40.0);',
        '    float star = step(0.9935, st) * smoothstep(0.08, 0.34, d.y) * smoothstep(0.25, 0.88, uNight) * (1.0 - uRain);',
        '    sky += vec3(0.84, 0.91, 1.0) * star * tw * 0.85;',
        '  }',
        '  gl_FragColor = vec4(sky, uOpacity);',
        '}'
      ].join('\n'),
    });

    const dome = new T.Mesh(new T.SphereGeometry(52, 32, 18), mat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;

    const zA = new T.Color(0x1f362e), zB = new T.Color(0x28433c), zC = new T.Color(0x2b232a), zD = new T.Color(0x09131c);
    const mA = new T.Color(0x415b4e), mB = new T.Color(0x526b5c), mC = new T.Color(0x6e4a3d), mD = new T.Color(0x142433);
    const hA = new T.Color(0x95a996), hB = new T.Color(0xb6c0a6), hC = new T.Color(0xd28a58), hD = new T.Color(0x22384a);
    const rainTint = new T.Color(0x2a373b);
    const winTint = new T.Color(0x3a4a58);
    const zenArr = [zA, zB, zC, zD], midArr = [mA, mB, mC, mD], horArr = [hA, hB, hC, hD];
    const tmpDir = new T.Vector3();

    return {
      dome,
      update(clock, camera, sunPos, sunCol, moodFloat, winterW, rainW, realW, blocked) {
        dome.position.copy(camera.position);
        dome.visible = realW > 0.02;
        uniforms.uOpacity.value = realW;
        if (!dome.visible) return;
        const m = Math.max(0, Math.min(3, moodFloat));
        const i0 = Math.floor(m), i1 = Math.min(3, i0 + 1), u = m - i0;
        uniforms.uZenith.value.copy(zenArr[i0]).lerp(zenArr[i1], u);
        uniforms.uMid.value.copy(midArr[i0]).lerp(midArr[i1], u);
        uniforms.uHorizon.value.copy(horArr[i0]).lerp(horArr[i1], u);
        if (winterW > 0.01) {
          uniforms.uHorizon.value.lerp(winTint, winterW * 0.35);
        }
        if (rainW > 0.01) {
          uniforms.uZenith.value.lerp(rainTint, rainW * 0.55);
          uniforms.uHorizon.value.lerp(rainTint, rainW * 0.45);
        }
        tmpDir.copy(sunPos).normalize();
        uniforms.uSunDir.value.copy(tmpDir);
        uniforms.uSunCol.value.copy(sunCol);
        uniforms.uNight.value = Math.max(0, Math.min(1, (m - 1.85) / 1.15));
        uniforms.uRain.value = rainW || 0;
        if (!blocked) uniforms.uTime.value = clock;
      },
    };
  }

  /* ── 10. Shallow Creek / Tsukubai Optical Water Basin (3d-ultra-realistic-water creek.md) ── */
  function createShallowWaterBasin(T, radius) {
    const uniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new T.Vector3(0.4, 0.7, 0.5).normalize() },
      uSunCol: { value: new T.Color(0xfff1d6) },
      uSkyCol: { value: new T.Color(0x6e887a) },
      uLanternCol: { value: new T.Color(0xffa44a) },
      uLanternInt: { value: 0.6 },
      uRain: { value: 0.0 },
      uPulseAt: { value: -10.0 },
    };

    const mat = new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vUv = uv;',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform float uTime, uLanternInt, uRain, uPulseAt;',
        'uniform vec3 uSunDir, uSunCol, uSkyCol, uLanternCol;',
        'varying vec2 vUv;',
        'varying vec3 vWorldPos;',
        'float ringWave(vec2 p, vec2 c, float t, float freq, float speed) {',
        '  float d = length(p - c);',
        '  float ph = d * freq - t * speed;',
        '  return sin(ph) * exp(-d * 3.2);',
        '}',
        'void main() {',
        '  vec2 p = vUv * 2.0 - 1.0;',
        '  float r = length(p);',
        '  if (r > 1.0) discard;',
        '  // Shallow basin depth profile (deeper center -> crystal shallow stone rim)',
        '  float depth = max(0.015, (1.0 - r * r) * 0.16);',
        '  // Concentric capillary ripples from bamboo spout impact + click pulse + rain rings',
        '  float h0 = ringWave(p, vec2(-0.08, 0.04), uTime, 22.0, 4.6) * 0.055;',
        '  float h1 = ringWave(p, vec2(0.04, -0.05), uTime * 0.85, 16.0, 3.2) * 0.025;',
        '  float age = max(0.0, uTime - uPulseAt);',
        '  float pulse = exp(-age * 1.4) * sin(r * 28.0 - age * 11.0) * smoothstep(0.0, 0.12, age) * 0.11;',
        '  float rainRing = 0.0;',
        '  if (uRain > 0.02) {',
        '    // 4 staggered rain-dappled concentric ring harmonics (3d-harbour-water inspired)',
        '    float cycA = fract(uTime * 0.92);',
        '    float cycB = fract(uTime * 0.78 + 0.37);',
        '    float cycC = fract(uTime * 1.08 + 0.68);',
        '    float cycD = fract(uTime * 0.84 + 0.19);',
        '    float dA = length(p - vec2(0.32, 0.24));',
        '    float dB = length(p - vec2(-0.28, -0.34));',
        '    float dC = length(p - vec2(-0.36, 0.29));',
        '    float dD = length(p - vec2(0.24, -0.38));',
        '    rainRing += exp(-pow((dA - cycA * 0.76) * 16.0, 2.0)) * sin((dA - cycA * 0.76) * 44.0 + 1.57) * (1.0 - cycA) * 0.088 * uRain;',
        '    rainRing += exp(-pow((dB - cycB * 0.72) * 16.0, 2.0)) * sin((dB - cycB * 0.72) * 42.0 + 1.57) * (1.0 - cycB) * 0.078 * uRain;',
        '    rainRing += exp(-pow((dC - cycC * 0.68) * 17.0, 2.0)) * sin((dC - cycC * 0.68) * 46.0 + 1.57) * (1.0 - cycC) * 0.070 * uRain;',
        '    rainRing += exp(-pow((dD - cycD * 0.74) * 15.0, 2.0)) * sin((dD - cycD * 0.74) * 40.0 + 1.57) * (1.0 - cycD) * 0.068 * uRain;',
        '  }',
        '  float h = h0 + h1 + pulse + rainRing;',
        '  vec3 n = normalize(vec3(dFdx(h) * 26.0, 1.0, dFdy(h) * 26.0));',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  // Linear 3-channel Beer-Lambert shallow absorption (creek.md)',
        '  vec3 absorb = exp(-depth * vec3(5.6, 2.8, 2.2));',
        '  vec3 bedCol = vec3(0.11, 0.17, 0.14) * (0.75 + 0.25 * sin(p.x * 14.0 + p.y * 11.0));',
        '  vec3 body = mix(vec3(0.03, 0.08, 0.07), bedCol * absorb, 0.65);',
        '  // Depth-attenuated stone-rim reflection darkening near granite lip (3d-harbour-water)',
        '  float rimShadow = smoothstep(0.62, 0.98, r);',
        '  vec3 rimRefl = mix(uSkyCol * 0.82, vec3(0.10, 0.12, 0.11), rimShadow * 0.62);',
        '  // Schlick Fresnel (freshwater F0 = 0.02)',
        '  float ndv = max(0.0, dot(n, V));',
        '  float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 4.2);',
        '  vec3 L = normalize(uSunDir);',
        '  vec3 H = normalize(L + V);',
        '  float spec = pow(max(0.0, dot(n, H)), 140.0) * 1.45;',
        '  // Warm stone lantern reflection glint broken into moving rain facets',
        '  vec3 lanDir = normalize(vec3(-3.1, 1.18, 2.2) - vWorldPos);',
        '  vec3 Hl = normalize(lanDir + V);',
        '  float lanSpec = pow(max(0.0, dot(n, Hl)), mix(42.0, 26.0, uRain)) * (0.55 + 0.45 * uRain) * uLanternInt;',
        '  vec3 col = mix(body, rimRefl, clamp(fresnel * 1.15, 0.08, 0.88));',
        '  col += uSunCol * spec + uLanternCol * lanSpec;',
        '  // Soft capillary rim meniscus highlight near basin edge',
        '  col += vec3(0.18, 0.24, 0.22) * smoothstep(0.86, 0.99, r) * (0.35 + 0.22 * uRain);',
        '  gl_FragColor = vec4(col, 0.92);',
        '}'
      ].join('\n'),
    });

    const mesh = new T.Mesh(new T.CircleGeometry(radius, 36), mat);
    mesh.rotation.x = -Math.PI * 0.5;
    return {
      mesh,
      triggerPulse(clock) {
        uniforms.uPulseAt.value = clock;
      },
      update(clock, sunPos, sunCol, skyCol, lanternInt, rainW, blocked) {
        if (!blocked) uniforms.uTime.value = clock;
        uniforms.uSunDir.value.copy(sunPos).normalize();
        uniforms.uSunCol.value.copy(sunCol);
        uniforms.uSkyCol.value.copy(skyCol);
        uniforms.uLanternInt.value = lanternInt;
        uniforms.uRain.value = rainW || 0;
      },
    };
  }

  /* ── 11. Exterior-Only Kyoto Courtyard Rain Streaks (Zero draw calls when dry) ── */
  function createCourtyardRain(T, opts) {
    const count = opts && opts.mobile ? 180 : 340;
    const pos = new Float32Array(count * 6);
    const drops = [];
    for (let i = 0; i < count; i++) {
      let x = 0, z = 0;
      // Place strictly outside the Machiya roof eaves so rain never enters the tatami room
      for (let tries = 0; tries < 10; tries++) {
        x = (Math.random() - 0.5) * 14.5;
        z = (Math.random() - 0.5) * 13.0 + 1.2;
        if (Math.abs(x) > 3.55 || z > 3.45 || z < -3.05) break;
      }
      drops.push({
        x,
        y: Math.random() * 6.5,
        z,
        speed: 6.2 + Math.random() * 3.4,
        len: 0.28 + Math.random() * 0.24,
      });
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const mat = new T.LineBasicMaterial({
      color: 0xc6dcd8,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const lines = new T.LineSegments(geo, mat);
    lines.visible = false;
    lines.frustumCulled = false;

    return {
      mesh: lines,
      update(dt, rainW, visible, blocked) {
        const show = visible && rainW > 0.02;
        lines.visible = show;
        if (!show) return;
        mat.opacity = 0.34 * rainW;
        const arr = geo.attributes.position.array;
        for (let i = 0; i < count; i++) {
          const d = drops[i];
          if (!blocked) {
            d.y -= d.speed * dt;
            d.x -= 0.42 * dt;
            if (d.y < 0.02) {
              d.y = 6.2 + Math.random() * 1.4;
              d.x += 0.42 * (6.4 / d.speed);
            }
          }
          const k = i * 6;
          arr[k] = d.x;
          arr[k + 1] = d.y;
          arr[k + 2] = d.z;
          arr[k + 3] = d.x + 0.04;
          arr[k + 4] = d.y + d.len;
          arr[k + 5] = d.z + 0.02;
        }
        geo.attributes.position.needsUpdate = true;
      },
    };
  }

  /* ── 12. Linear HDR HalfFloat MSAA + Final ACES + Anti-Banding Dither Pass (3d-wood-lighting-scorecard) ── */
  function createHdrPostPipeline(T, renderer, opts) {
    const cfg = opts || {};
    const gl = renderer.getContext();
    const isWebGL2 = !!(renderer.capabilities && renderer.capabilities.isWebGL2);
    const hasHalfFloatRender = isWebGL2 && !!(
      gl.getExtension('EXT_color_buffer_float') ||
      gl.getExtension('EXT_color_buffer_half_float')
    );

    if (!hasHalfFloatRender || !T.HalfFloatType) {
      return {
        enabled: false,
        samples: 0,
        resize() {},
        render(scene, camera) {
          renderer.render(scene, camera);
        },
        dispose() {},
      };
    }

    const maxSamples = (renderer.capabilities && renderer.capabilities.maxSamples) || 0;
    const desiredSamples = Math.min(cfg.samples != null ? cfg.samples : 4, maxSamples);

    let rt = null;
    try {
      rt = new T.WebGLRenderTarget(1, 1, {
        type: T.HalfFloatType,
        format: T.RGBAFormat,
        colorSpace: T.LinearSRGBColorSpace,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
        depthBuffer: true,
        stencilBuffer: false,
        samples: desiredSamples,
      });
    } catch {
      return {
        enabled: false,
        samples: 0,
        resize() {},
        render(scene, camera) {
          renderer.render(scene, camera);
        },
        dispose() {},
      };
    }

    const postScene = new T.Scene();
    const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const postUniforms = {
      tDiffuse: { value: rt.texture },
      uExposure: { value: cfg.exposure != null ? cfg.exposure : 0.92 },
      uVignette: { value: 0.0 },
      uDither: { value: 0.003 },
      uFocusBlur: { value: 0.0 },
      uFocusCenter: { value: new T.Vector2(0.5, 0.5) },
      uTexel: { value: new T.Vector2(1 / 1280, 1 / 720) },
    };
    const postMat = new T.ShaderMaterial({
      uniforms: postUniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: [
        'varying vec2 vUv;',
        'void main() {',
        '  vUv = uv;',
        '  gl_Position = vec4(position.xy, 0.0, 1.0);',
        '}',
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform sampler2D tDiffuse;',
        'uniform float uExposure;',
        'uniform float uVignette;',
        'uniform float uDither;',
        'uniform float uFocusBlur;',
        'uniform vec2 uFocusCenter;',
        'uniform vec2 uTexel;',
        'varying vec2 vUv;',
        'vec3 aces(vec3 x) {',
        '  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);',
        '}',
        'vec3 linearToSrgb(vec3 c) {',
        '  vec3 lo = c * 12.92;',
        '  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;',
        '  return mix(lo, hi, step(vec3(0.0031308), c));',
        '}',
        'float hash12(vec2 p) {',
        '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
        '  p3 += dot(p3, p3.yzx + 33.33);',
        '  return fract((p3.x + p3.y) * p3.z);',
        '}',
        'void main() {',
        '  vec3 col = max(vec3(0.0), texture2D(tDiffuse, vUv).rgb);',
        '  // Photographic shallow-focus bokeh around inspected artifact (0 extra taps when idle)',
        '  if (uFocusBlur > 0.005) {',
        '    vec2 df = vUv - uFocusCenter;',
        '    df.x *= uTexel.y / max(uTexel.x, 1e-6);',
        '    float coc = smoothstep(0.18, 0.62, length(df)) * uFocusBlur;',
        '    if (coc > 0.008) {',
        '      vec2 rad = uTexel * (coc * 6.5);',
        '      vec3 acc = col;',
        '      acc += max(vec3(0.0), texture2D(tDiffuse, clamp(vUv + vec2( 1.0,  0.0) * rad, 0.002, 0.998)).rgb);',
        '      acc += max(vec3(0.0), texture2D(tDiffuse, clamp(vUv + vec2(-1.0,  0.0) * rad, 0.002, 0.998)).rgb);',
        '      acc += max(vec3(0.0), texture2D(tDiffuse, clamp(vUv + vec2( 0.5,  0.866) * rad, 0.002, 0.998)).rgb);',
        '      acc += max(vec3(0.0), texture2D(tDiffuse, clamp(vUv + vec2(-0.5,  0.866) * rad, 0.002, 0.998)).rgb);',
        '      acc += max(vec3(0.0), texture2D(tDiffuse, clamp(vUv + vec2( 0.5, -0.866) * rad, 0.002, 0.998)).rgb);',
        '      acc += max(vec3(0.0), texture2D(tDiffuse, clamp(vUv + vec2(-0.5, -0.866) * rad, 0.002, 0.998)).rgb);',
        '      col = mix(col, acc / 7.0, clamp(coc * 1.15, 0.0, 0.92));',
        '    }',
        '  }',
        '  // Apply subtle vignette in linear HDR BEFORE ACES so highlights never clip flat',
        '  vec2 q = vUv - 0.5;',
        '  float vig = clamp(1.0 - dot(q, q) * 1.32, 0.0, 1.0);',
        '  col *= mix(1.0, 0.76 + 0.24 * vig, uVignette);',
        '  col = aces(col * uExposure);',
        '  col = linearToSrgb(col);',
        '  // +-0.0015 hash dither after sRGB encode removes 8-bit dark-wall banding',
        '  col += (hash12(gl_FragCoord.xy) - 0.5) * uDither;',
        '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
        '}',
      ].join('\n'),
    });
    const postQuad = new T.Mesh(new T.PlaneGeometry(2, 2), postMat);
    postQuad.frustumCulled = false;
    postScene.add(postQuad);

    renderer.toneMapping = T.NoToneMapping;
    if (T.LinearSRGBColorSpace) {
      renderer.outputColorSpace = T.LinearSRGBColorSpace;
    }

    let curW = 1;
    let curH = 1;

    return {
      enabled: true,
      samples: desiredSamples,
      resize(physW, physH) {
        const w = Math.max(1, Math.round(physW));
        const h = Math.max(1, Math.round(physH));
        if (w === curW && h === curH) return;
        curW = w;
        curH = h;
        rt.setSize(w, h);
        postUniforms.uTexel.value.set(1 / w, 1 / h);
      },
      render(scene, camera, frameOpts) {
        const f = frameOpts || {};
        postUniforms.uVignette.value = f.vignette != null ? f.vignette : 0.16;
        if (f.exposure != null) postUniforms.uExposure.value = f.exposure;
        postUniforms.uFocusBlur.value = f.focusBlur != null ? f.focusBlur : 0.0;
        if (f.focusCenter) {
          postUniforms.uFocusCenter.value.set(f.focusCenter.x, f.focusCenter.y);
        } else {
          postUniforms.uFocusCenter.value.set(0.5, 0.5);
        }
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCam);
      },
      dispose() {
        rt.dispose();
        postQuad.geometry.dispose();
        postMat.dispose();
      },
    };
  }

  window.PavilionCraft = {
    bakeWoodNoiseField,
    buildStudioEnv,
    makeWoodSurfacePatch,
    makeMetalSurfacePatch,
    createVolumetricShafts,
    createDepthSnow,
    createWagtail,
    bakeClothMaps,
    createWovenNoren,
    createAtmosphericSky,
    createShallowWaterBasin,
    createCourtyardRain,
    createHdrPostPipeline,
  };
})();
