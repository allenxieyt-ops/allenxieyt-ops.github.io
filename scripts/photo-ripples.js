/**
 * Create Photo Grid Ripples (Native WebGL2 + 2D Inverted-Lattice Sparks)
 * Adapted from MengTo/Skills: agent-skills/web-design/create-photo-grid-ripples
 * Runs MengTo's exact depth-warped triangular lattice, 1.46-IOR refractive wave,
 * and inverted-warp particle scatter without requiring external CDN bundles.
 */
(function () {
  const TAU = Math.PI * 2;
  const clamp = (n) => Math.min(1, Math.max(0, n));
  const ease = (n) => {
    const t = clamp(n);
    return t * t * (3 - 2 * t);
  };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }
  function amplitude() { return 0.2 + Number(document.getElementById("power").value) * 0.016; }

  function isDialogOpen() {
    return !!document.querySelector('dialog[open]');
  }

  const VERT_SRC = `#version 300 es
    out vec2 vUv;
    void main() {
      vec2 pos[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
      gl_Position = vec4(pos[gl_VertexID], 0.0, 1.0);
      vUv = pos[gl_VertexID] * 0.5 + 0.5;
    }
  `;

  // Exact MengTo surface-grid.js + ripple.js shader logic upgraded to GLSL ES 3.00
  const FRAG_SRC = `#version 300 es
    precision highp float;
    uniform sampler2D uPaint;
    uniform sampler2D uElevation;
    uniform vec2 uProbeUvCenter;
    uniform vec2 uPortraitPixels;
    uniform float uProbeStrength;
    uniform float uHoverVisibility;
    uniform float uTime;
    uniform vec3 uImpactWave;
    uniform float uAmplitude;
    in vec2 vUv;
    out vec4 fragColor;

    vec3 overlayInk(vec3 base, vec3 pigment) {
      return mix(2.0 * base * pigment, 1.0 - 2.0 * (1.0 - base) * (1.0 - pigment), step(vec3(0.5), base));
    }

    void gridDistances(vec2 cell, out float edge, out float node, out float grain) {
      vec3 lanes = vec3(cell, cell.x - cell.y);
      vec3 pixel = max(fwidth(lanes), vec3(0.001));
      vec3 dist = abs(fract(lanes + 0.5) - 0.5) / pixel;
      edge = min(min(dist.x, dist.y), dist.z);
      node = length((fract(cell + 0.5) - 0.5) / pixel.xy);
      grain = length((fract(cell * 3.0 + 0.5) - 0.5) / (3.0 * pixel.xy));
    }

    vec2 surveyWarp(vec2 uv, float depth) {
      float dome = smoothstep(0.19, 0.43, uv.y) * (0.76 - depth);
      return vec2(0.041 * depth + 0.014 * sin(uv.y * 10.0), -0.053 * depth)
           + (uv - vec2(0.51, 0.54)) * vec2(0.32, 0.28) * dome;
    }

    vec2 transmit(vec2 slope, float thickness) {
      vec3 ray = refract(vec3(0.0, 0.0, -1.0), normalize(vec3(slope, 1.0)), 1.0 / 1.46);
      return thickness * ray.xy / max(0.2, -ray.z);
    }

    vec2 liquidDisplacement(vec2 uv) {
      if (uImpactWave.z >= 0.0) {
        float t = uImpactWave.z;
        vec2 delta = uv - uImpactWave.xy;
        float dist = length(delta);
        float radius = 0.54 * (1.0 - pow(1.0 - t, 1.72));
        float width = 0.058 + 0.027 * t;
        float d = dist - radius;
        float envelope = exp(-d * d / (width * width * 0.45))
                       * smoothstep(0.0, 0.07, t)
                       * (1.0 - smoothstep(0.58, 1.0, t));
        return transmit(delta / max(dist, 0.001) * (1.12 * sin(d * 106.0) * envelope), 0.049 * uAmplitude);
      }
      return vec2(0.0);
    }

    vec3 surfaceMesh(vec3 color, vec2 coord, vec2 uv, vec4 base, float depth) {
      vec2 sheet = uv + surveyWarp(uv, depth);
      vec2 cell = vec2(sheet.x * 42.0 + sheet.y * 21.0, sheet.y * 36.4);
      float edge, node, grain;
      gridDistances(cell, edge, node, grain);

      float fringe = smoothstep(0.42, 1.0, length((uv - vec2(0.51, 0.525)) * vec2(3.6, 3.1)));
      float relief = smoothstep(0.20, 0.74, 1.0 - depth);
      float glint = 0.5 + 0.5 * sin(uv.x * 16.0 + uv.y * 11.0 + depth * 7.0 - uTime * 0.92);
      float sheen = fract(uTime * .19) * 1.7 - .36;
      float sweep = exp(-pow(abs(uv.x + uv.y * .22 - sheen) * 12., 2.));
      color += vec3(.14, .135, .11) * sweep * (.32 + depth) * base.a;
      float density = (0.095 + 0.28 * fringe + 0.19 * relief) * (0.67 + 0.33 * glint) * smoothstep(0.15, 0.88, base.a);

      float pitch = clamp(uPortraitPixels.y / 685.0, 0.77, 1.36);
      float line = 1.0 - smoothstep(0.13, 1.08, edge);
      float dotMark = 1.0 - smoothstep(0.74, 2.67, node / pitch);
      float bead = 1.0 - smoothstep(0.44, 1.79, grain / pitch);
      vec3 tint = mix(vec3(0.48, 0.84, 0.92), vec3(0.96, 0.78, 0.54), smoothstep(0.48, 0.83, uv.x + 0.11 * glint));
      color = mix(color, tint, density * (line * 0.32 + bead * 0.68 + dotMark * 0.50));

      if (uProbeStrength < 0.002) return color;
      vec2 offset = (coord - uProbeUvCenter) * uPortraitPixels;
      float radius = clamp(uPortraitPixels.y * 0.16, 58.0, 140.0);
      float reach = (1.0 - smoothstep(radius * 0.25, radius, length(offset))) * uProbeStrength * uHoverVisibility;
      if (reach < 0.003) return color;

      float hit = smoothstep(0.15, 0.72, texture(uPaint, uProbeUvCenter).a);
      float strength = reach * hit * smoothstep(0.08, 0.85, base.a);
      color += strength * vec3(.22, .19, .13) * (.45 + depth);
      vec2 shift = vec2(2.1, 0.55) * strength / uPortraitPixels;
      vec4 red = texture(uPaint, uv + shift);
      vec4 blue = texture(uPaint, uv - shift);
      color.rb += vec2((red.r - base.r) * red.a, (blue.b - base.b) * blue.a) * 0.88;

      float wire = 1.0 - smoothstep(0.30, 1.45, edge);
      color = mix(color, overlayInk(color, vec3(0.58, 0.82, 0.88)), wire * strength * 0.80);
      return mix(color, overlayInk(color, vec3(0.98, 0.80, 0.56)), (1.0 - smoothstep(1.0, 2.65, node)) * strength * 0.94);
    }

    void main() {
      vec2 uv = vUv + liquidDisplacement(vUv);
      vec4 base = texture(uPaint, clamp(uv, 0.0, 1.0));
      float height = textureLod(uElevation, clamp(uv, 0.0, 1.0), 2.2).r;
      vec3 finalRgb = surfaceMesh(base.rgb, vUv, uv, base, height);
      fragColor = vec4(finalRgb, base.a);
    }
  `;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function sampleMap(image, size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, size, size);
    return ctx.getImageData(0, 0, size, size).data;
  }

  function buildStudy(photo, elevation) {
    const size = 160;
    const pixels = sampleMap(photo, size);
    const height = elevation ? sampleMap(elevation, size) : null;
    const index = (x, y) =>
      4 * (Math.min(size - 1, Math.floor(clamp(y) * size)) * size + Math.min(size - 1, Math.floor(clamp(x) * size)));
    const solid = (x, y) => x >= 0 && x < 1 && y >= 0 && y < 1 && pixels[index(x, y) + 3] > 140;

    const points = [];
    const links = [];
    const cells = new Map();

    // Invert the hover shader's triangular lattice so released dots start on its exact wires
    for (let row = 1; row < 37; row++) {
      const sheetY = row / 36.4;
      for (let col = 0; col < 65; col++) {
        const sheetX = (col - sheetY * 21) / 42;
        let x = sheetX;
        let y = sheetY;
        for (let step = 0; step < 4; step++) {
          const depth = height ? height[index(x, 1 - y)] / 255 : 0;
          const dome = ease((y - 0.19) / 0.24) * (0.76 - depth);
          x += 0.8 * (sheetX - x - 0.041 * depth - 0.014 * Math.sin(y * 10) - 0.32 * (x - 0.51) * dome);
          y += 0.8 * (sheetY - y + 0.053 * depth - 0.28 * (y - 0.54) * dome);
        }
        y = 1 - y;
        if (!solid(x, y)) continue;
        const key = row * 72 + col;
        const node = { x, y, seed: ((col * 73 + row * 137) % 251) / 251 };
        for (const previous of [key - 1, key - 72, key - 73]) {
          const neighbor = cells.get(previous);
          if (neighbor && solid((x + neighbor.x) / 2, (y + neighbor.y) / 2)) {
            links.push([node, neighbor]);
          }
        }
        cells.set(key, node);
        points.push(node);
      }
    }
    return { solid, points, links };
  }

  function drawImpact(ctx, study, hit, t, w, h) {
    const radius = 0.54 * (1 - Math.pow(1 - t, 1.72));
    const band = 0.058 + 0.027 * t;
    const fade = 1 - ease((t - 0.58) / 0.42);

    for (const n of study.points) {
      const dx = n.x - hit.x;
      const dy = n.y - hit.y;
      const dist = Math.hypot(dx, dy);
      const delta = dist - radius;
      const front = 1 - ease(Math.abs(delta) / band);
      n.shock = front * fade;
      n.light = fade * Math.max(front, (1 - ease(dist / 0.16)) * (1 - ease(t / 0.29)));
      const travel = (n.shock * (0.026 + 0.025 * n.seed)) / Math.max(0.008, dist);
      const side = (n.seed - 0.5) * 0.58;
      n.px = (n.x + (dx - dy * side) * travel) * w;
      n.py = (n.y + (dy + dx * side) * travel) * h;
    }

    const levels = 12;
    const wires = Array.from({ length: levels }, () => new Path2D());
    const dots = Array.from({ length: levels }, () => new Path2D());
    const fringes = Array.from({ length: levels }, () => new Path2D());

    for (const [a, b] of study.links) {
      const level = Math.round(((a.light + b.light) * 0.5) * (levels - 1));
      if (!level) continue;
      const gap = Math.max(a.shock, b.shock) * 0.34;
      const dx = b.px - a.px;
      const dy = b.py - a.py;
      wires[level].moveTo(a.px + dx * gap, a.py + dy * gap);
      wires[level].lineTo(b.px - dx * gap, b.py - dy * gap);
    }

    for (const n of study.points) {
      const level = Math.round(n.light * (levels - 1));
      if (!level) continue;
      const r = Math.max(1.15, w * 0.0022) * (0.72 + 0.5 * n.seed + 0.3 * n.shock);
      const fringeX = n.px + r * n.shock * 1.45;
      fringes[level].moveTo(fringeX + r, n.py);
      fringes[level].arc(fringeX, n.py, r, 0, TAU);
      dots[level].moveTo(n.px + r, n.py);
      dots[level].arc(n.px, n.py, r, 0, TAU);
    }

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = Math.max(0.8, w * 0.0011);
    ctx.strokeStyle = '#9dd8e8';
    for (let level = 1; level < levels; level++) {
      const light = level / (levels - 1);
      ctx.globalAlpha = light * 0.55;
      ctx.stroke(wires[level]);
      ctx.globalAlpha = light * 0.52;
      ctx.fillStyle = '#6ad1dc';
      ctx.fill(fringes[level]);
      ctx.globalAlpha = light * 0.9;
      ctx.fillStyle = '#f2cfa0';
      ctx.fill(dots[level]);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function compileShader(gl, type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'Shader compile failed');
    }
    return s;
  }

  function uploadTexture(gl, unit, img) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  // Fallback 2D concentric optical ring when WebGL2 or file:// pixel readback is blocked
  function mountCanvasFallback(viewport, sparks) {
    viewport.classList.add('no-gl');
    const ctx = sparks.getContext('2d');
    let wave = null;
    let raf = 0;

    function resize() {
      const size = viewport.clientWidth || 320;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sparks.width = Math.round(size * dpr);
      sparks.height = Math.round(size * dpr);
    }

    function draw(now) {
      raf = 0;
      ctx.clearRect(0, 0, sparks.width, sparks.height);
      if (!wave || viewport.hidden || isDialogOpen() || isMotionBlocked()) {
        wave = null;
        return;
      }
      const t = (now - wave.start) / 860;
      if (t >= 1) {
        wave = null;
        return;
      }
      const r = sparks.width * (0.3 + amplitude() * 0.24) * (1 - Math.pow(1 - t, 1.72));
      const cx = wave.x * sparks.width;
      const cy = wave.y * sparks.height;
      const alpha = (1 - t) * 0.55;
      ctx.strokeStyle = `rgba(157, 216, 232, ${alpha})`;
      ctx.lineWidth = Math.max(1.5, sparks.width * 0.003);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = `rgba(230, 204, 162, ${alpha * 0.65})`;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, r * 0.88), 0, TAU);
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    }

    function pulse(x, y) {
      if (isMotionBlocked()) return;
      wave = { x, y, start: performance.now() };
      if (!raf) raf = requestAnimationFrame(draw);
    }

    viewport.addEventListener('click', (e) => {
      const box = viewport.getBoundingClientRect();
      pulse((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
    });
    window.GardenPhotoRipplesPulse = (x = 0.5, y = 0.54) => pulse(x, y);
    window.GardenPhotoRipplesSnapshot = (outCtx, w, h) => {
      const img = viewport.querySelector('.specimen-fallback');
      if (img && img.complete && img.naturalWidth) {
        try {
          outCtx.drawImage(img, 0, 0, w, h);
        } catch {}
      }
      try {
        outCtx.drawImage(sparks, 0, 0, w, h);
      } catch {}
    };
    new ResizeObserver(resize).observe(viewport);
    resize();
  }

  async function init(config) {
    const viewport = document.getElementById('specimen-viewport');
    if (!viewport) return;

    const glCanvas = viewport.querySelector('.ripple-gl');
    const sparks = viewport.querySelector('.ripple-sparks');
    const gl = glCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false });

    if (!gl) {
      mountCanvasFallback(viewport, sparks);
      return;
    }

    try {
      const [paintImg, depthImg] = await Promise.all([
        window.GardenCanvasSource(config.src).then(loadImage),
        window.GardenCanvasSource(config.depthSrc).then(loadImage),
      ]);

      // Probe pixel access early (throws SecurityError on local file://)
      const study = buildStudy(paintImg, depthImg);

      const program = gl.createProgram();
      gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, VERT_SRC));
      gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || 'Program link failed');
      }
      gl.useProgram(program);

      uploadTexture(gl, 0, paintImg);
      uploadTexture(gl, 1, depthImg);

      const loc = {
        paint: gl.getUniformLocation(program, 'uPaint'),
        elevation: gl.getUniformLocation(program, 'uElevation'),
        probeUvCenter: gl.getUniformLocation(program, 'uProbeUvCenter'),
        portraitPixels: gl.getUniformLocation(program, 'uPortraitPixels'),
        probeStrength: gl.getUniformLocation(program, 'uProbeStrength'),
        hoverVisibility: gl.getUniformLocation(program, 'uHoverVisibility'),
        time: gl.getUniformLocation(program, 'uTime'),
        amplitude: gl.getUniformLocation(program, 'uAmplitude'),
        impactWave: gl.getUniformLocation(program, 'uImpactWave'),
      };

      gl.uniform1i(loc.paint, 0);
      gl.uniform1i(loc.elevation, 1);

      const sparkCtx = sparks.getContext('2d');
      let targetX = 0.5, targetY = 0.5;
      let over = false;
      let visible = false;
      let pending = false;
      let sparksDirty = false;
      let last = 0;
      let clock = 1.35;
      let ambientTimer;
      let probeStrength = 0;
      let hit = null;
      let down = null;

      function point(event) {
        const box = viewport.getBoundingClientRect();
        return [
          (event.clientX - box.left) / Math.max(1, box.width),
          (event.clientY - box.top) / Math.max(1, box.height),
        ];
      }

      function triggerImpact(x, y) {
        if (isMotionBlocked()) return;
        // If user clicked slightly outside silhouette (e.g. near prism edge), snap to solid subject center
        const tx = study.solid(x, y) ? x : 0.48;
        const ty = study.solid(x, y) ? y : 0.55;
        hit = { x: tx, y: ty, start: performance.now() };
        wake();
      }

      viewport.addEventListener('pointerdown', (e) => {
        down = e.isPrimary && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
      });
      viewport.addEventListener('pointercancel', () => {
        down = null;
      });
      viewport.addEventListener('pointerup', (e) => {
        if (down && down.id === e.pointerId && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9) {
          const [x, y] = point(e);
          if (study.solid(x, y)) triggerImpact(x, y);
        }
        down = null;
      });

      viewport.addEventListener(
        'pointermove',
        (e) => {
          if (e.pointerType === 'touch') return;
          const [x, y] = point(e);
          over = study.solid(x, y);
          targetX = x;
          targetY = 1 - y;
          wake();
        },
        { passive: true }
      );
      viewport.addEventListener('pointerleave', () => {
        over = false;
        wake();
      });

      function wake() {
        clearTimeout(ambientTimer);
        if (!pending && visible && !document.hidden && !isDialogOpen()) {
          pending = true;
          requestAnimationFrame(draw);
        }
      }

      function draw(now) {
        pending = false;
        if (viewport.hidden || !visible || document.hidden || isDialogOpen()) return;

        const moving = !isMotionBlocked();

        const dt = last ? Math.min(0.08, (now - last) / 1000) : 0.016;
        last = now;
        const k = 1 - Math.exp(-dt * 10);

        if (moving) clock += dt;
        probeStrength = moving ? probeStrength + ((over ? 1 : 0) - probeStrength) * k : 0;

        let waveX = 0, waveY = 0, waveZ = -1;
        let hoverVis = 1;

        if (sparksDirty) {
          sparkCtx.clearRect(0, 0, sparks.width, sparks.height);
          sparksDirty = false;
        }
        if (hit) {
          const t = Math.max(0, (now - hit.start) / 860);
          if (!moving || t >= 1) {
            hit = null;
          } else {
            waveX = hit.x;
            waveY = 1 - hit.y;
            waveZ = t;
            hoverVis = ease((t - 0.55) / 0.45);
            drawImpact(sparkCtx, study, hit, t, sparks.width, sparks.height);
            sparksDirty = true;
          }
        }

        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniform2f(loc.probeUvCenter, targetX, targetY);
        gl.uniform2f(loc.portraitPixels, glCanvas.width, glCanvas.height);
        gl.uniform1f(loc.probeStrength, probeStrength);
        gl.uniform1f(loc.hoverVisibility, hoverVis);
        gl.uniform1f(loc.time, clock);
        gl.uniform1f(loc.amplitude, amplitude());
        gl.uniform3f(loc.impactWave, waveX, waveY, waveZ);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        viewport.classList.add('gl-ready');
        if (moving && (hit || Math.abs(probeStrength - (over ? 1 : 0)) > .005)) {
          wake();
        } else if (moving) {
          // Keep the specular sweep alive at ~12fps without saturating GPU while idle.
          ambientTimer = setTimeout(wake, 85);
        }
      }

      new ResizeObserver(() => {
        const size = Math.max(120, viewport.clientWidth);
        const scale = Math.min(1.5, window.devicePixelRatio || 1, 1024 / size);
        glCanvas.width = sparks.width = Math.round(size * scale);
        glCanvas.height = sparks.height = Math.round(size * scale);
        if (visible) wake();
      }).observe(viewport);

      new IntersectionObserver(
        ([entry]) => {
          visible = entry.isIntersecting;
          if (visible) wake();
          else clearTimeout(ambientTimer);
        },
        { threshold: 0.04 }
      ).observe(viewport);

      function syncControls() {
        last = 0;
        if (!isDialogOpen()) wake();
      }

      reducedMotion.addEventListener('change', syncControls);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          last = 0;
          wake();
        }
      });
      glCanvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        viewport.classList.remove('gl-ready');
        visible = false;
      });
      glCanvas.addEventListener('webglcontextrestored', () => {
        visible = true;
        wake();
      });

      window.GardenPhotoRipplesSync = syncControls;
      window.GardenPhotoRipplesPulse = (x = 0.5, y = 0.54) => triggerImpact(x, y);
      window.GardenPhotoRipplesSnapshot = (outCtx, w, h) => {
        try {
          // Render a fresh frame right before reading so preserveDrawingBuffer is not needed.
          const wasHidden = viewport.hidden;
          viewport.hidden = false;
          draw(performance.now());
          outCtx.drawImage(glCanvas, 0, 0, w, h);
          outCtx.drawImage(sparks, 0, 0, w, h);
          viewport.hidden = wasHidden;
        } catch {
          const img = viewport.querySelector('.specimen-fallback');
          if (img && img.complete && img.naturalWidth) {
            try {
              outCtx.drawImage(img, 0, 0, w, h);
            } catch {}
          }
        }
      };
      syncControls();
    } catch (err) {
      // Graceful fallback (e.g. file:// CORS restriction) keeps crisp static WebP + 2D ripple ring
      viewport.classList.remove('gl-ready');
      mountCanvasFallback(viewport, sparks);
    }
  }

  window.GardenPhotoRipples = { init };
})();


