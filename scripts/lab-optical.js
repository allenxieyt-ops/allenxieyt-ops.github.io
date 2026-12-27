/**
 * Lightweight 2.5D Optical Lab Engines (Zero Three.js — pure WebGL2)
 *   1. Refract Liquid Glass (refract-liquid-glass):
 *      Real 1.46 IOR Snell-law rounded-dome refraction lens with chromatic lip,
 *      grazing rim reflection, and spring-damped draggable elastic shear.
 *   2. Relight Painted Surfaces (relight-painted-surfaces):
 *      Meng To / Folvra studio directional relighting over existing
 *      garden-specimen.webp + garden-specimen-depth.webp with GPU normals & 5-tap self-shadow.
 */
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }
  function isDialogOpen() {
    return !!document.querySelector('dialog[open]');
  }

  const VERT = `#version 300 es
    out vec2 vUv;
    void main() {
      vec2 p[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
      gl_Position = vec4(p[gl_VertexID], 0.0, 1.0);
      vUv = p[gl_VertexID] * 0.5 + 0.5;
    }
  `;

  // ── Shader 1: True 1.46 IOR Rounded-Box SDF Draggable Liquid-Glass Loupe ──
  const REFRACT_FRAG = `#version 300 es
    precision highp float;
    uniform sampler2D uScene;
    uniform vec2 uLensPos;     // normalized 0..1 (top-down flipped to GL uv)
    uniform vec2 uVelocity;    // spring drag shear
    uniform float uRadius;     // base loupe scale (~0.21)
    uniform float uThickness;  // optical thickness factor (from slider)
    uniform float uAspect;     // image aspect ratio (w/h)
    uniform float uTime;
    uniform float uRain;       // 0..1 Kyoto Night Rain wet-film coupling (refract-rain-glass)
    in vec2 vUv;
    out vec4 fragColor;

    vec2 coverUv(vec2 uv) {
      if (uAspect > 1.0) {
        return vec2((uv.x - 0.5) / uAspect + 0.5, uv.y);
      }
      return vec2(uv.x, (uv.y - 0.5) * uAspect + 0.5);
    }

    // Rounded-box signed distance & outward unit normal (refract-liquid-glass)
    float sdRoundedBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    vec2 gradRoundedBox(vec2 p, vec2 b, float r) {
      vec2 s = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
      vec2 q = abs(p) - b + r;
      vec2 g = (q.x > 0.0 || q.y > 0.0)
        ? normalize(max(q, vec2(0.0)))
        : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
      return g * s;
    }

    // Moving wet-film normal & sliding micro-droplets on glass face (refract-rain-glass)
    vec3 rainFilmSample(vec2 localP, float t) {
      vec2 nOff = vec2(
        sin(localP.y * 42.0 + t * 2.4 + sin(localP.x * 26.0)) * 0.045,
        cos(localP.x * 38.0 - t * 1.9) * 0.035
      );
      float glint = 0.0;
      for (int i = 0; i < 4; i++) {
        float fi = float(i);
        float px = -0.14 + fi * 0.095 + sin(t * 0.65 + fi * 2.1) * 0.018;
        float py = 0.16 - fract(t * (0.14 + fi * 0.035) + fi * 0.27) * 0.34;
        vec2 dp = localP - vec2(px, py);
        dp.y *= 0.72; // Teardrop gravity elongation
        float r = 0.022 + mod(fi, 2.0) * 0.009;
        float d = length(dp);
        if (d < r) {
          float dome = sqrt(max(0.0, 1.0 - (d / r) * (d / r)));
          nOff += (dp / max(r, 1e-4)) * (0.42 * dome);
          glint += pow(max(0.0, dot(normalize(vec3(dp / r, dome)), normalize(vec3(-0.45, 0.62, 0.64)))), 14.0) * 0.55;
        }
      }
      return vec3(nOff, glint);
    }

    void main() {
      // Soft circular stage vignette mask
      vec2 centered = vUv - 0.5;
      float stageR = length(centered);
      float stageMask = 1.0 - smoothstep(0.492, 0.50, stageR);
      if (stageMask <= 0.001) discard;

      vec2 baseUv = coverUv(vUv);
      vec3 bg = texture(uScene, clamp(baseUv, 0.002, 0.998)).rgb;
      bg *= 0.86 + 0.14 * (1.0 - smoothstep(0.28, 0.5, stageR));

      // Rounded-rectangle liquid-glass loupe tile (flat center face + curved glass lip)
      vec2 boxHalf = vec2(uRadius * 1.18, uRadius * 0.84);
      float boxRad = uRadius * 0.42;

      // Elastic drag shear anchored near grab point so far edge trails smoothly
      vec2 d = vUv - uLensPos;
      vec2 sheared = d - uVelocity * 0.022 * (0.35 + dot(d, d) * 6.5);
      float sdf = sdRoundedBox(sheared, boxHalf, boxRad);
      float edgeAA = max(fwidth(sdf), 0.0022);
      float inLens = 1.0 - smoothstep(-edgeAA, edgeAA, sdf);

      // Grounded ambient drop shadow beneath the floating rounded glass tile
      float shadowSdf = sdRoundedBox(d - vec2(0.014, -0.024), boxHalf * 1.01, boxRad);
      float shadow = (1.0 - smoothstep(-0.01, 0.055, shadowSdf)) * 0.42 * (1.0 - inLens);
      vec3 col = bg * (1.0 - shadow);

      if (inLens > 0.002) {
        float lipWidth = 0.058 + 0.012 * clamp(uThickness - 0.55, 0.0, 1.2);
        // Flat clear optical center preserves detail; steep refraction concentrated in the rounded lip
        float shoulder = 1.0 - smoothstep(0.0, lipWidth, max(0.0, -sdf));
        vec2 dir = gradRoundedBox(sheared, boxHalf, boxRad);
        float slope = shoulder * shoulder * (1.28 + uThickness * 0.82);

        vec3 rainData = uRain > 0.01 ? rainFilmSample(sheared, uTime) * uRain : vec3(0.0);
        vec3 N = normalize(vec3(dir * slope + rainData.xy, 1.0));

        // Exact Snell refraction (IOR 1.46) + crisp mild loupe magnification
        vec3 ray = refract(vec3(0.0, 0.0, -1.0), N, 1.0 / 1.46);
        vec2 refractOff = (0.102 * uThickness) * ray.xy / max(-ray.z, 0.18);
        vec2 magOff = -d * (0.12 + uThickness * 0.14) * (1.0 - shoulder * 0.65);
        vec2 q = vUv + magOff + refractOff;

        // Chromatic dispersion focused along the curved glass lip + wet-film rain boost
        vec2 disp = dir * (0.0072 * uThickness * (1.0 + 0.35 * uRain)) * shoulder * shoulder + rainData.xy * 0.012;
        vec3 trans;
        trans.r = texture(uScene, clamp(coverUv(q + disp), 0.002, 0.998)).r;
        trans.g = texture(uScene, clamp(coverUv(q), 0.002, 0.998)).g;
        trans.b = texture(uScene, clamp(coverUv(q - disp), 0.002, 0.998)).b;

        // Grazing Fresnel rim reflection sampling surroundings further along the rim normal
        float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.2);
        vec2 reflUv = clamp(coverUv(vUv + dir * 0.18 + rainData.xy * 0.25), 0.002, 0.998);
        vec3 reflCol = texture(uScene, reflUv).rgb * 1.38 + vec3(0.14, 0.19, 0.17);
        vec3 glass = mix(trans * 1.04, reflCol, clamp(fresnel * 0.65, 0.0, 0.74));

        // Opposed crisp optical highlight arcs along upper-left & lower-right rounded shoulder
        float rimBand = smoothstep(0.42, 0.98, shoulder);
        float keyArc = pow(max(0.0, dot(dir, normalize(vec2(-0.68, 0.74)))), 3.6) * rimBand;
        float rimArc = pow(max(0.0, dot(dir, normalize(vec2(0.66, -0.75)))), 4.6) * rimBand;
        float bezel = smoothstep(0.84, 0.995, shoulder);
        glass += vec3(0.98, 0.96, 0.88) * keyArc * (0.62 + 0.16 * uRain);
        glass += vec3(0.64, 0.88, 0.82) * rimArc * (0.38 + 0.20 * uRain);
        glass += vec3(0.90, 0.94, 0.86) * bezel * 0.28;
        glass += vec3(0.84, 0.94, 0.90) * rainData.z;

        col = mix(col, glass, inLens);
      }

      fragColor = vec4(col, stageMask);
    }
  `;

  // ── Shader 2: Relight Painted Surfaces (Folvra Studio Lighting + GPU Normals + 5-Tap Self-Shadow) ──
  const RELIGHT_FRAG = `#version 300 es
    precision highp float;
    uniform sampler2D uPaint;
    uniform sampler2D uDepth;
    uniform vec2 uAim;        // light direction aim in [-1, 1]
    uniform float uIntensity; // slider intensity 0.5..1.8
    in vec2 vUv;
    out vec4 fragColor;

    vec3 studioDirection(vec2 aim) {
      return normalize(vec3(aim.x * 1.18, 0.44 + aim.y * 0.88, 0.88));
    }

    vec3 illuminate(vec3 paint, vec3 N, vec2 aim, float plane, float roughness,
                    float metal, float visibility) {
      vec3 L = studioDirection(aim), V = normalize(vec3(aim * 0.17, 1.0));
      float ndl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.0);
      vec3 R = reflect(-V, N), H = normalize(L + V);
      float rough = clamp(max(roughness, length(fwidth(N)) * 0.45), 0.09, 0.96);
      float nh = max(dot(N, H), 0.0), alignment = max(dot(R, L), 0.0);
      float fres = pow(1.0 - nv, 5.0);
      float tight = pow(alignment, mix(96.0, 5.0, rough * rough));
      float broad = pow(max(dot(R, normalize(vec3(0.76, 0.32, 0.47))), 0.0), 6.0);
      float bounce = pow(max(dot(R, normalize(vec3(-0.54, -0.62, 0.54))), 0.0), 5.0);
      vec3 env = vec3(0.008, 0.008, 0.007) + vec3(0.16, 0.17, 0.16) * broad + vec3(0.22, 0.14, 0.07) * bounce;
      float brass = smoothstep(0.04, 0.28, paint.r - paint.b);
      vec3 f0 = mix(vec3(0.045), mix(vec3(0.58, 0.62, 0.64), vec3(0.90, 0.75, 0.42), brass), metal);
      float spec = (tight * 2.1 + pow(nh, mix(164.0, 12.0, rough)) * 0.9) * (1.0 - rough * 0.86);
      vec3 light = vec3(1.0, 0.93, 0.80) * uIntensity;
      float band = (plane - aim.x * 0.62 + aim.y * 0.20) / (0.072 + 0.11 * rough);
      float sweep = exp(-band * band);
      float foil = metal * (1.0 - rough) * sweep;
      vec3 col = paint * mix(0.56 + 0.82 * ndl, 0.56 + 0.54 * ndl, metal) * mix(0.66, 1.0, visibility);
      float polish = smoothstep(0.01, 0.25, dot(paint, vec3(0.2126, 0.7152, 0.0722)));
      float exposure = mix(0.16, 1.0, polish) * mix(0.46, 1.0, visibility);
      col += f0 * (env + light * spec * visibility) * (0.74 + 0.36 * fres) * mix(1.0, exposure, metal);
      col += mix(vec3(0.72, 0.88, 0.92), vec3(1.0, 0.94, 0.78), nh) * foil * (0.045 + 0.18 * nh) * exposure;
      vec3 gain = max(col - paint, 0.0);
      return max(vec3(0.0), min(paint, col) + gain / (1.0 + 1.25 * gain));
    }

    void main() {
      float dCenter = textureLod(uDepth, vUv, 1.2).r;
      // Subtle interior depth parallax anchored at transparent silhouette edges
      vec4 rawBase = texture(uPaint, vUv);
      vec2 pxOff = (uAim * (dCenter - 0.35) * 0.0085) * smoothstep(0.12, 0.82, rawBase.a);
      vec2 uv = clamp(vUv - pxOff, 0.0, 1.0);

      vec4 paintSample = texture(uPaint, uv);
      if (paintSample.a <= 0.01) discard;
      vec3 paintLin = pow(paintSample.rgb, vec3(2.2));

      // Compute smooth tangent-space normal from depth map gradient
      float eps = 0.0045;
      float dL = textureLod(uDepth, clamp(uv - vec2(eps, 0.0), 0.0, 1.0), 1.4).r;
      float dR = textureLod(uDepth, clamp(uv + vec2(eps, 0.0), 0.0, 1.0), 1.4).r;
      float dD = textureLod(uDepth, clamp(uv - vec2(0.0, eps), 0.0, 1.0), 1.4).r;
      float dU = textureLod(uDepth, clamp(uv + vec2(0.0, eps), 0.0, 1.0), 1.4).r;
      vec3 N = normalize(vec3((dL - dR) * 3.4, (dD - dU) * 3.4, 0.36));

      // 5-tap shallow heightfield self-shadowing toward the moving light
      vec3 L = studioDirection(uAim);
      float occ = 0.0;
      for (int i = 1; i <= 5; i++) {
        float fi = float(i) / 5.0;
        vec2 su = clamp(uv + L.xy * (0.014 * fi), 0.0, 1.0);
        float sd = textureLod(uDepth, su, 1.2).r;
        occ += smoothstep(0.015, 0.14, sd - dCenter - fi * 0.045);
      }
      float visibility = clamp(1.0 - occ * 0.18, 0.34, 1.0);

      // Material heuristic: cool/high-value prism & titanium lens are smoother & metallic;
      // mossy foliage (green-dominant) stays velvet matte.
      float luma = dot(paintSample.rgb, vec3(0.2126, 0.7152, 0.0722));
      float greenness = clamp((paintSample.g - max(paintSample.r, paintSample.b)) * 3.6, 0.0, 1.0);
      float metal = clamp((1.0 - greenness) * smoothstep(0.12, 0.42, luma) * 0.82, 0.0, 0.85);
      float roughness = clamp(0.18 + greenness * 0.68 + (1.0 - luma) * 0.22, 0.14, 0.92);
      float plane = (uv.x - 0.5) * 0.8 + (uv.y - 0.5) * 0.55;

      vec3 litLin = illuminate(paintLin, N, uAim, plane, roughness, metal, visibility);
      // Composite signed color difference over original paint to keep brush detail sharp
      vec3 diff = (litLin - paintLin) * uIntensity;
      vec3 outLin = max(vec3(0.0), paintLin + diff);
      vec3 outSrgb = pow(outLin, vec3(1.0 / 2.2));
      fragColor = vec4(outSrgb, paintSample.a);
    }
  `;

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'Shader error');
    }
    return sh;
  }

  function makeProgram(gl, fragSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fragSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p) || 'Link error');
    }
    return p;
  }

  function loadImg(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function uploadTex(gl, unit, img) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  // Single shared lazy WebGL2 canvas serving both "液态玻璃" (refract) and "重打光" (relight)
  function createController(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false });
    if (!gl) return null;

    let refractProg = null;
    let relightProg = null;
    let texWood = null;
    let texPaint = null;
    let texDepth = null;
    let woodAspect = 1344 / 756;
    let activeKind = null; // 'refract' | 'relight' | null
    let ready = false;
    let loading = false;
    let raf = 0;
    let prevTime = 0;
    let clock = 0;

    // Refract spring state
    let lx = 0.5, ly = 0.5, tx = 0.5, ty = 0.5, vx = 0, vy = 0;
    let thickness = 1.0;
    let rainTarget = document.documentElement.classList.contains('kyoto-rain-on') ? 1 : 0;
    let rainMix = rainTarget;
    window.addEventListener('garden:rainchange', (e) => {
      rainTarget = e?.detail?.active ? 1 : 0;
      wake();
    });

    // Relight pointer state
    let ax = -0.35, ay = 0.28, tax = -0.35, tay = 0.28;
    let intensity = 1.05;

    async function ensureLoaded() {
      if (ready || loading) return ready;
      loading = true;
      try {
        refractProg = makeProgram(gl, REFRACT_FRAG);
        relightProg = makeProgram(gl, RELIGHT_FRAG);

        const getSrc = window.GardenCanvasSource || (async (s) => s);
        const [paintUrl, depthUrl] = await Promise.all([
          getSrc('./assets/garden-specimen.webp'),
          getSrc('./assets/garden-specimen-depth.webp'),
        ]);
        const [paintImg, depthImg] = await Promise.all([loadImg(paintUrl), loadImg(depthUrl)]);
        texPaint = uploadTex(gl, 1, paintImg);
        texDepth = uploadTex(gl, 2, depthImg);

        // Try hero-woodland for HTTP, fall back cleanly to garden-specimen on file://
        try {
          const woodUrl = await getSrc('./assets/hero-woodland.webp');
          const woodImg = await loadImg(woodUrl);
          woodAspect = woodImg.naturalWidth / Math.max(1, woodImg.naturalHeight);
          texWood = uploadTex(gl, 0, woodImg);
        } catch {
          woodAspect = 1;
          texWood = texPaint;
        }
        ready = true;
      } catch {
        ready = false;
      } finally {
        loading = false;
      }
      if (ready && activeKind) wake();
      return ready;
    }

    function resize() {
      const size = Math.max(120, Math.round(canvas.clientWidth || 360));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const px = Math.round(size * dpr);
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = canvas.height = px;
      }
    }

    function renderFrame(now) {
      raf = 0;
      if (!ready || !activeKind || canvas.hidden || document.hidden || isDialogOpen()) return;
      resize();
      const dt = prevTime ? Math.min(0.04, (now - prevTime) / 1000) : 0.016;
      prevTime = now;
      const blocked = isMotionBlocked();
      if (!blocked) clock += dt;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      let needsMore = false;

      if (activeKind === 'refract') {
        if (blocked) {
          lx = tx; ly = ty; vx = vy = 0;
          rainMix = rainTarget;
        } else {
          // Spring-damped draggable glass motion
          const stiff = 120, damp = 15;
          vx += ((tx - lx) * stiff - vx * damp) * dt;
          vy += ((ty - ly) * stiff - vy * damp) * dt;
          lx += vx * dt;
          ly += vy * dt;
          rainMix += (rainTarget - rainMix) * (1 - Math.exp(-3.2 * dt));
          if (Math.abs(rainTarget - rainMix) < 0.002) rainMix = rainTarget;
          if (
            Math.hypot(tx - lx, ty - ly) > 0.0012 ||
            Math.hypot(vx, vy) > 0.004 ||
            rainMix > 0.005 ||
            Math.abs(rainTarget - rainMix) > 0.002
          ) {
            needsMore = true;
          }
        }

        gl.useProgram(refractProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texWood);
        gl.uniform1i(gl.getUniformLocation(refractProg, 'uScene'), 0);
        gl.uniform2f(gl.getUniformLocation(refractProg, 'uLensPos'), lx, 1 - ly);
        gl.uniform2f(gl.getUniformLocation(refractProg, 'uVelocity'), vx, -vy);
        gl.uniform1f(gl.getUniformLocation(refractProg, 'uRadius'), 0.21);
        gl.uniform1f(gl.getUniformLocation(refractProg, 'uThickness'), thickness);
        gl.uniform1f(gl.getUniformLocation(refractProg, 'uAspect'), woodAspect);
        gl.uniform1f(gl.getUniformLocation(refractProg, 'uTime'), clock);
        gl.uniform1f(gl.getUniformLocation(refractProg, 'uRain'), rainMix);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else if (activeKind === 'relight') {
        if (blocked) {
          ax = tax; ay = tay;
        } else {
          const k = 1 - Math.exp(-dt * 10);
          ax += (tax - ax) * k;
          ay += (tay - ay) * k;
          if (Math.hypot(tax - ax, tay - ay) > 0.002) needsMore = true;
        }

        gl.useProgram(relightProg);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texPaint);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, texDepth);
        gl.uniform1i(gl.getUniformLocation(relightProg, 'uPaint'), 1);
        gl.uniform1i(gl.getUniformLocation(relightProg, 'uDepth'), 2);
        gl.uniform2f(gl.getUniformLocation(relightProg, 'uAim'), ax, ay);
        gl.uniform1f(gl.getUniformLocation(relightProg, 'uIntensity'), intensity);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      if (needsMore && !blocked) {
        raf = requestAnimationFrame(renderFrame);
      } else {
        prevTime = 0;
      }
    }

    let contextLost = false;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLost = true;
      ready = false;
      loading = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }, false);
    canvas.addEventListener('webglcontextrestored', () => {
      contextLost = false;
      ensureLoaded().then((ok) => { if (ok) wake(); });
    }, false);

    function wake() {
      if (contextLost || !activeKind || canvas.hidden || document.hidden || isDialogOpen()) return;
      if (!ready) {
        ensureLoaded();
        return;
      }
      if (!raf) raf = requestAnimationFrame(renderFrame);
    }

    // Keyboard loupe steering & R reset (refract-liquid-glass accessibility contract)
    canvas.addEventListener('keydown', (e) => {
      if (!activeKind || canvas.hidden) return;
      const step = e.shiftKey ? 0.12 : 0.055;
      if (e.key === 'ArrowLeft') { e.preventDefault(); tx = Math.max(0.22, tx - step); tax = Math.max(-1, tax - 0.18); wake(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); tx = Math.min(0.78, tx + step); tax = Math.min(1, tax + 0.18); wake(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); ty = Math.max(0.22, ty - step); tay = Math.min(1, tay + 0.18); wake(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); ty = Math.min(0.78, ty + step); tay = Math.max(-1, tay - 0.18); wake(); }
      else if (e.key === 'r' || e.key === 'R') {
        tx = lx = 0.5; ty = ly = 0.5; vx = vy = 0;
        tax = ax = -0.35; tay = ay = 0.28;
        wake();
      }
    });

    return {
      async setMode(kind) {
        activeKind = kind;
        canvas.hidden = !kind;
        canvas.tabIndex = kind ? 0 : -1;
        canvas.setAttribute(
          'aria-label',
          kind === 'refract'
            ? '可拖动圆角折射玻璃标本放大镜（方向键移动，R 键复位）'
            : kind === 'relight'
              ? '深度标本实时重打光画布（方向键调光位，R 键复位）'
              : '光学折射与深度重打光画布'
        );
        if (!kind) {
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          return false;
        }
        const ok = await ensureLoaded();
        if (ok) wake();
        return ok;
      },
      setPointer(nx, ny) {
        if (activeKind === 'refract') {
          tx = Math.max(0.19, Math.min(0.81, nx));
          ty = Math.max(0.19, Math.min(0.81, ny));
        } else if (activeKind === 'relight') {
          tax = Math.max(-1, Math.min(1, nx * 2 - 1));
          tay = Math.max(-1, Math.min(1, (1 - ny) * 2 - 1));
        }
        wake();
      },
      setParam(val) {
        if (activeKind === 'refract') thickness = 0.55 + (val / 100) * 1.15;
        else if (activeKind === 'relight') intensity = 0.65 + (val / 100) * 1.1;
        wake();
      },
      play() {
        if (activeKind === 'refract') {
          tx = tx < 0.52 ? 0.68 : 0.34;
          ty = ty < 0.5 ? 0.6 : 0.38;
        } else if (activeKind === 'relight') {
          tax = tax < 0 ? 0.72 : -0.68;
          tay = tay < 0 ? 0.54 : -0.32;
        }
        wake();
      },
      reset() {
        tx = lx = 0.5; ty = ly = 0.5; vx = vy = 0;
        tax = ax = -0.35; tay = ay = 0.28;
        thickness = 1.12; intensity = 1.15;
        wake();
      },
      snapshot(outCtx, w, h) {
        if (!ready || !activeKind) return false;
        try {
          const wasHidden = canvas.hidden;
          canvas.hidden = false;
          renderFrame(performance.now());
          outCtx.drawImage(canvas, 0, 0, w, h);
          canvas.hidden = wasHidden;
          return true;
        } catch {
          return false;
        }
      },
      sync() {
        if (activeKind && !canvas.hidden) wake();
      },
      isReady() {
        return ready;
      },
    };
  }

  let instance = null;
  window.GardenLabOptical = {
    mount(canvas) {
      if (!instance && canvas) instance = createController(canvas);
      return instance;
    },
    get() {
      return instance;
    },
  };
  window.GardenLabOpticalSync = () => instance?.sync();
})();
