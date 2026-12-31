/**
 * Paper Cinder Transition — WebGL2 Ember & Porous Charcoal Reveal for Dialogs
 * Adapted directly from MengTo/Skills:
 *   agent-skills/web-design/paper-cinder-transition/SKILL.md
 * Renders inside the target <dialog> top-layer stacking context so the ragged gold
 * ember line, scorched washi veil, and alpha-masked porous charcoal sweep smoothly
 * across the live crisp dialog content (zero text softening, zero idle GPU cost).
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }

  // Deterministic tileable value noise + fbm + ridged noise baked once into 256x256 RGBA texture
  function buildBakedNoise() {
    const N = 256;
    const grid = new Float32Array(N * N);
    let seed = 918273;
    for (let i = 0; i < N * N; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      grid[i] = seed / 4294967296;
    }

    function sampleTile(u, v, period) {
      const x = ((u % period) + period) % period;
      const y = ((v % period) + period) % period;
      const x0 = Math.floor(x), y0 = Math.floor(y);
      const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
      const fx = x - x0, fy = y - y0;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const step = Math.max(1, (N / period) | 0);
      const v00 = grid[((y0 * step) % N) * N + ((x0 * step) % N)];
      const v10 = grid[((y0 * step) % N) * N + ((x1 * step) % N)];
      const v01 = grid[((y1 * step) % N) * N + ((x0 * step) % N)];
      const v11 = grid[((y1 * step) % N) * N + ((x1 * step) % N)];
      const a = v00 + (v10 - v00) * sx;
      const b = v01 + (v11 - v01) * sx;
      return a + (b - a) * sy;
    }

    const out = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) {
      const ny = y / N;
      for (let x = 0; x < N; x++) {
        const nx = x / N;
        // R: 3-octave tileable fbm (16, 32, 64)
        const fbm =
          sampleTile(nx * 16, ny * 16, 16) * 0.55 +
          sampleTile(nx * 32, ny * 32, 32) * 0.30 +
          sampleTile(nx * 64, ny * 64, 64) * 0.15;
        // G: 3-octave ridged noise for organic flame tongues & ember heat
        const r1 = 1 - Math.abs(sampleTile(nx * 16, ny * 16, 16) * 2 - 1);
        const r2 = 1 - Math.abs(sampleTile(nx * 32, ny * 32, 32) * 2 - 1);
        const r3 = 1 - Math.abs(sampleTile(nx * 64, ny * 64, 64) * 2 - 1);
        const ridged = r1 * 0.52 + r2 * 0.31 + r3 * 0.17;
        // B: broad low-frequency bay & char edge undulation (8, 16)
        const broad =
          sampleTile(nx * 8, ny * 8, 8) * 0.68 +
          sampleTile(nx * 16, ny * 16, 16) * 0.32;
        // A: fine porous charcoal ash holes (32, 64)
        const pores =
          sampleTile(nx * 32 + 7.3, ny * 32 + 3.1, 32) * 0.45 +
          sampleTile(nx * 64 + 2.1, ny * 64 + 9.7, 64) * 0.55;

        const idx = (y * N + x) * 4;
        out[idx] = Math.round(Math.min(1, Math.max(0, fbm)) * 255);
        out[idx + 1] = Math.round(Math.min(1, Math.max(0, ridged)) * 255);
        out[idx + 2] = Math.round(Math.min(1, Math.max(0, broad)) * 255);
        out[idx + 3] = Math.round(Math.min(1, Math.max(0, pores)) * 255);
      }
    }
    return { size: N, data: out };
  }

  const VS = `#version 300 es
  in vec2 aPos;
  out vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }`;

  const FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;

  uniform sampler2D uNoise;
  uniform vec2 uRes;      // CSS px (w, h)
  uniform float uFront;   // sweep front (-0.26 -> 1.36)
  uniform float uTime;    // seconds
  uniform float uSeed;    // per-burn silhouette seed
  uniform float uDir;     // +1 left->right, -1 right->left
  uniform vec3 uPaper;    // unburnt paper veil base color
  uniform float uCyber;   // 0 = warm washi ember, 1 = Neo-Kyoto cyan laser plasma

  // Broad front field (smooth bays + moderate tongues, sampled at finite-diff offsets)
  float broadField(vec2 uv, float hx) {
    float q = uv.y;
    float s1 = uSeed * 0.037;
    float n1 = texture(uNoise, vec2(q * 0.34 + s1, s1 * 1.3)).b - 0.5;
    float n2 = texture(uNoise, vec2(q * 0.85 - s1 * 0.7, 0.42 + s1)).r - 0.5;
    float tongue = (texture(uNoise, vec2(q * 1.45 + uTime * 0.14, s1 + 0.2)).g - 0.5) * 0.020
                 + (texture(uNoise, vec2(q * 2.90 - uTime * 0.24, s1 + 0.6)).g - 0.5) * 0.010;
    float lean = (uv.y - 0.5) * 0.065 * sin(uSeed);
    return hx + n1 * 0.11 + n2 * 0.048 + tongue + lean;
  }

  void main() {
    float hx = uDir > 0.0 ? vUv.x : (1.0 - vUv.x);

    // Fast early-out outside the burning band (pays for full Retina sharpness!)
    if (hx > uFront + 0.26) {
      vec3 grain = vec3((texture(uNoise, vUv * 2.6 + uSeed * 0.1).r - 0.5) * 0.025);
      fragColor = vec4(uPaper + grain, 0.96);
      return;
    }
    if (hx < uFront - 0.28) {
      discard;
    }

    // Pixel-true signed distance xc (+ ahead on paper, - behind on revealed live dialog)
    // Slope via 4 CSS px finite differences (never dFdx on baked texture)
    float f0 = broadField(vUv, hx);
    vec2 hStep = vec2(4.0 / max(1.0, uRes.x), 4.0 / max(1.0, uRes.y));
    float hxX = uDir > 0.0 ? (vUv.x + hStep.x) : (1.0 - (vUv.x + hStep.x));
    float dfdx = (broadField(vUv + vec2(hStep.x, 0.0), hxX) - f0) / hStep.x;
    float dfdy = (broadField(vUv + vec2(0.0, hStep.y), hx) - f0) / hStep.y;
    float aspect = uRes.x / max(1.0, uRes.y);
    float grad = clamp(length(vec2(dfdx, dfdy * aspect)), 0.35 / aspect, 3.0 / aspect);

    // Fine detail perturbation on paper coordinates (stays locked to paper, never swims)
    vec2 paperUv = vUv * vec2(aspect, 1.0) + vec2(uSeed * 0.13, uSeed * 0.09);
    float fine = (texture(uNoise, paperUv * 1.8).r - 0.5) * 0.012
               + (texture(uNoise, paperUv * 4.2).g - 0.5) * 0.005;

    float xc = ((f0 + fine) - uFront) / max(0.25, grad) * uRes.x;

    // Early out inside pixel band
    if (xc > 62.0) {
      vec3 grain = vec3((texture(uNoise, paperUv * 2.2).r - 0.5) * 0.024);
      fragColor = vec4(uPaper + grain, 0.96);
      return;
    }
    if (xc < -64.0) {
      discard;
    }

    // Bidirectional heat pulses + live flicker along edge arc sA
    float sA = vUv.y * uRes.y;
    float pulseA = texture(uNoise, vec2(sA * 0.0022 - uTime * 0.22, uSeed * 0.1)).g;
    float pulseB = texture(uNoise, vec2(sA * 0.0036 + uTime * 0.29, uSeed * 0.2 + 0.4)).g;
    float flick = 0.86 + 0.14 * sin(uTime * 7.2 + sA * 0.045);
    float heat = clamp((pulseA * 0.58 + pulseB * 0.42) * flick, 0.12, 1.0);

    // 1. Unburnt paper veil ahead of front (xc > 0) with continuous scorch / plasma edge
    float scorchReach = 22.0 + 18.0 * texture(uNoise, vec2(sA * 0.004, 0.31)).r;
    float tk = clamp(1.0 - max(0.0, xc) / scorchReach, 0.0, 1.0);
    vec3 scorchCol = uCyber > 0.5
      ? mix(vec3(0.08, 0.24, 0.30), vec3(0.02, 0.05, 0.08), tk * tk)
      : mix(vec3(0.80, 0.62, 0.42), vec3(0.20, 0.10, 0.045), tk * tk);
    vec3 paperCol = mix(uPaper, scorchCol * (0.55 + 0.45 * uPaper), smoothstep(0.0, 1.0, tk * tk));
    float paperCover = smoothstep(-1.2, 1.2, xc);

    // 2. Alpha-masked torn porous sumi charcoal crust (26px band behind front, far edge from 1D edge noise)
    float edgeN = texture(uNoise, vec2(sA * 0.0032 + uSeed * 0.07, 0.72)).b;
    float charWidth = 10.0 + 20.0 * (0.42 + 0.95 * edgeN);
    float inChar = smoothstep(2.0, -1.5, xc) * smoothstep(-charWidth - 3.0, -charWidth + 4.0, xc);
    float age = clamp(-xc / max(8.0, charWidth), 0.0, 1.0);
    float poreSample = texture(uNoise, paperUv * 3.4).a;
    float pores = smoothstep(0.20 + age * 0.48, 0.42 + age * 0.46, poreSample);
    float charCover = inChar * pores * 0.94;
    vec3 charCol = uCyber > 0.5 ? vec3(0.020, 0.030, 0.048) : vec3(0.032, 0.025, 0.020);

    // 3. Smooth luminous ember / cyber laser plasma ramp + beading front thread
    float bead = 0.52 + 0.98 * texture(uNoise, vec2(sA * 0.008 - uTime * 0.14, 0.55)).g;
    float threadW = (0.9 + 2.5 * heat) * bead;
    float threadMask = exp(-abs(xc + 0.5 * threadW) / max(0.65, threadW));
    float tightGlow = exp(-abs(xc + 0.5 * threadW) / (2.2 + 2.8 * heat)) * 0.62;

    float zoneW = (12.0 + 18.0 * heat) * (0.65 + 0.35 * pulseA);
    float tau = clamp(1.0 - max(0.0, -xc) / max(4.0, zoneW), 0.0, 1.0) * smoothstep(2.5, -0.5, xc);
    vec3 emberCol = vec3(0.0);
    if (tau > 0.01) {
      vec3 cDeep = uCyber > 0.5 ? vec3(0.012, 0.14, 0.24) : vec3(0.34, 0.022, 0.003);
      vec3 cOrange = uCyber > 0.5 ? vec3(0.06, 0.56, 0.72) : vec3(0.86, 0.20, 0.024);
      vec3 cGold = uCyber > 0.5 ? vec3(0.24, 0.95, 0.90) : vec3(1.02, 0.38, 0.055);
      vec3 cHot = uCyber > 0.5
        ? vec3(0.91, 1.00, 1.00) * (0.35 + 0.65 * heat)
        : vec3(1.10, 0.64, 0.17) * (0.30 + 0.70 * heat);
      emberCol = mix(cDeep, cOrange, smoothstep(0.05, 0.42, tau));
      emberCol = mix(emberCol, cGold, smoothstep(0.42, 0.76, tau));
      emberCol = mix(emberCol, cHot, smoothstep(0.76, 0.95, tau));
      emberCol *= smoothstep(0.02, 0.24, tau) * (0.55 + 0.45 * heat);
    }

    vec3 threadCol = (uCyber > 0.5
      ? mix(vec3(0.28, 1.28, 1.26), vec3(1.15, 1.75, 1.75), heat)
      : mix(vec3(1.40, 0.56, 0.09), vec3(1.85, 1.02, 0.30), heat)) * threadMask;
    vec3 glowCol = (uCyber > 0.5 ? vec3(0.12, 0.78, 0.88) : vec3(0.95, 0.20, 0.022)) * tightGlow;
    vec3 fireAdd = emberCol * 0.85 + threadCol + glowCol;

    // Composite premultiplied-safe over transparent live dialog
    float baseAlpha = max(paperCover * 0.96, charCover);
    vec3 baseCol = mix(charCol, paperCol, paperCover);
    float fireLuma = clamp(max(fireAdd.r, max(fireAdd.g, fireAdd.b)), 0.0, 1.0);
    float outAlpha = clamp(max(baseAlpha, fireLuma * 0.92), 0.0, 1.0);

    // Subtle filmic shoulder so hot gold stays luminous gold (never washes to white/cream)
    vec3 col = baseCol * (baseAlpha / max(0.001, outAlpha)) + fireAdd;
    col = col / (1.0 + col * 0.38);

    fragColor = vec4(clamp(col, 0.0, 1.0), outAlpha);
  }`;

  let sharedNoise = null;
  let burnSeq = 0;

  function ensureCanvas(dialog) {
    let c = dialog.querySelector(':scope > canvas.cinder-overlay');
    if (!c) {
      c = document.createElement('canvas');
      c.className = 'cinder-overlay';
      c.setAttribute('aria-hidden', 'true');
      dialog.appendChild(c);
    }
    return c;
  }

  function createGLState(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    if (!sharedNoise) sharedNoise = buildBakedNoise();
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sharedNoise.size, sharedNoise.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, sharedNoise.data);

    return {
      gl,
      prog,
      uNoise: gl.getUniformLocation(prog, 'uNoise'),
      uRes: gl.getUniformLocation(prog, 'uRes'),
      uFront: gl.getUniformLocation(prog, 'uFront'),
      uTime: gl.getUniformLocation(prog, 'uTime'),
      uSeed: gl.getUniformLocation(prog, 'uSeed'),
      uDir: gl.getUniformLocation(prog, 'uDir'),
      uPaper: gl.getUniformLocation(prog, 'uPaper'),
      uCyber: gl.getUniformLocation(prog, 'uCyber'),
    };
  }

  const states = new WeakMap();
  const activeCancels = new WeakMap();

  function sweep(dialog, opts = {}) {
    if (!dialog || !dialog.open || isMotionBlocked()) return;

    const prevCancel = activeCancels.get(dialog);
    if (prevCancel) prevCancel();

    const canvas = ensureCanvas(dialog);
    let st = states.get(canvas);
    if (st === undefined) {
      st = createGLState(canvas);
      states.set(canvas, st);
      if (st && !canvas.dataset.cinderCtxBound) {
        canvas.dataset.cinderCtxBound = 'true';
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          states.delete(canvas);
          canvas.style.display = 'none';
        }, false);
      }
    }
    if (!st || (st.gl.isContextLost && st.gl.isContextLost())) {
      states.delete(canvas);
      canvas.style.display = 'none';
      return;
    }

    const duration = opts.duration || 1050;
    const dir = opts.dir === -1 ? -1 : 1;
    const cyber = !!(window.GardenTheme && window.GardenTheme.isCyber());
    const paper = cyber
      ? [0.043, 0.063, 0.094]
      : opts.theme === 'dark' ? [0.09, 0.12, 0.10] : [0.953, 0.929, 0.875];
    const seed = (++burnSeq) * 17.3;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = dialog.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || window.innerWidth);
    const cssH = Math.max(1, rect.height || window.innerHeight);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.display = 'block';

    const { gl } = st;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(st.prog);
    gl.uniform1i(st.uNoise, 0);
    gl.uniform2f(st.uRes, cssW, cssH);
    gl.uniform1f(st.uSeed, seed);
    gl.uniform1f(st.uDir, dir);
    gl.uniform3f(st.uPaper, paper[0], paper[1], paper[2]);
    gl.uniform1f(st.uCyber, cyber ? 1.0 : 0.0);

    let raf = 0;
    let stopped = false;
    const startMs = performance.now();

    function stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      canvas.style.display = 'none';
      dialog.removeEventListener('close', stop);
      activeCancels.delete(dialog);
    }

    dialog.addEventListener('close', stop, { once: true });
    activeCancels.set(dialog, stop);

    function tick(now) {
      if (stopped || !dialog.open || document.hidden || isMotionBlocked()) {
        stop();
        return;
      }
      const raw = Math.min(1, (now - startMs) / duration);
      // Gentle cinematic ease-out so ember entrance reads decisively and exits briskly
      const eased = 1 - Math.pow(1 - raw, 1.55);
      const front = -0.22 + 1.54 * eased;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(st.uFront, front);
      gl.uniform1f(st.uTime, (now - startMs) / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (raw >= 1) {
        stop();
        return;
      }
      raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
  }

  window.GardenPaperCinder = { sweep };
})();
