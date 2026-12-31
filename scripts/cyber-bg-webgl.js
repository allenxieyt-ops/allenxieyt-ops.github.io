/**
 * Neo-Kyoto Cyber Shell — WebGL Laser + Corner Beams + Perspective Horizon Grid,
 * Chrome Wordmark Reflection Band, and World-Space Wireframe Scan Reveal Core.
 * Implements MengTo/Skills:
 *   - webgl-laser + corner-lasers + background-grid-webgl (unified single WebGL pass)
 *   - animate-chrome-wordmarks (dual bright bands sandwiching darkest horizon)
 *   - build-wireframe-scan-reveal + technical-wireframe-info-layout (Three.js r188)
 * Zero-build classic IIFE (100% file:// compatible).
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }

  /* ========================================================================
     1. Unified Fixed WebGL Background (Laser Blade + Corner Beams + Horizon Grid)
     ======================================================================== */
  const BG_VS = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const BG_FS = `
    precision highp float;
    uniform vec2 u_res;
    uniform float u_time;
    uniform vec2 u_mouse;
    uniform float u_beamX;
    varying vec2 v_uv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.03;
        a *= 0.5;
      }
      return v;
    }

    float segDist(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / max(0.0001, dot(ba, ba)), 0.0, 1.0);
      return length(pa - ba * h);
    }

    void main() {
      vec2 aspect = vec2(u_res.x / max(1.0, u_res.y), 1.0);
      vec2 p = (v_uv - 0.5) * aspect;
      vec2 m = u_mouse * 0.06;

      // Deep obsidian base
      vec3 col = vec3(0.020, 0.028, 0.044);
      vec3 cyan = vec3(0.235, 0.949, 0.902);
      vec3 amber = vec3(1.0, 0.667, 0.173);
      vec3 hotCore = vec3(0.92, 0.99, 1.0);

      // A) Perspective receding floor grid (background-grid-webgl)
      float hy = -0.06 + m.y * 0.25;
      if (p.y < hy) {
        float depth = 0.26 / max(0.012, hy - p.y);
        float gx = (p.x - m.x * 0.8) * depth * 1.45;
        float gz = depth * 1.25 - u_time * 0.34;
        vec2 gridCell = abs(fract(vec2(gx, gz) - 0.5) - 0.5);
        float lw = clamp(0.018 * depth * 0.25, 0.012, 0.07);
        float lineX = 1.0 - smoothstep(0.0, lw, gridCell.x);
        float lineZ = 1.0 - smoothstep(0.0, lw, gridCell.y);
        float grid = max(lineX, lineZ);
        float distFade = exp(-depth * 0.18) * smoothstep(0.0, 0.14, hy - p.y);
        col += cyan * grid * distFade * 0.17;
      }

      // Horizon hairline glow
      float horizonGlow = exp(-abs(p.y - hy) * 28.0) * 0.09;
      col += cyan * horizonGlow;

      // B) Primary vertical light blade + localized FBM smoke (webgl-laser)
      float bx = p.x - (u_beamX + m.x * 0.45);
      float dBeam = abs(bx);
      float core = exp(-pow(dBeam / 0.0036, 2.0));
      float halo = exp(-pow(dBeam / 0.028, 1.45));
      float scatter = exp(-pow(dBeam / 0.19, 1.25));
      float pulse = 0.91 + 0.09 * sin(u_time * 1.15);

      vec2 fogUv = p * 3.0 + vec2(0.0, -u_time * 0.032);
      fogUv.x += sin(p.y * 3.4 + u_time * 0.12) * 0.12;
      float fog = smoothstep(0.32, 0.84, fbm(fogUv) * 0.72 + fbm(p * 6.8 + u_time * 0.04) * 0.28);
      float smoke = fog * scatter * 0.42;

      col += mix(cyan, vec3(0.42, 0.56, 0.64), 0.35) * smoke * 0.26;
      col += mix(cyan, vec3(1.0), 0.15) * halo * 0.13 * pulse;
      col += hotCore * core * 0.24;

      // C) Corner grazing lasers (corner-lasers) — localized bloom at corner emitters
      vec2 cTR = vec2(aspect.x * 0.49, 0.49);
      vec2 cTRTarget = vec2(aspect.x * 0.16, 0.12);
      float dTR = segDist(p, cTR, cTRTarget);
      float emTR = exp(-length(p - cTR) * 5.2);
      float travelTR = 0.78 + 0.22 * sin(length(p - cTR) * 14.0 - u_time * 2.2);
      col += cyan * (exp(-pow(dTR / 0.0022, 2.0)) * 0.42 * travelTR + exp(-dTR * 48.0) * 0.09 * emTR);

      vec2 cBL = vec2(-aspect.x * 0.49, -0.49);
      vec2 cBLTarget = vec2(-aspect.x * 0.20, -0.18);
      float dBL = segDist(p, cBL, cBLTarget);
      float emBL = exp(-length(p - cBL) * 5.0);
      col += amber * (exp(-pow(dBL / 0.0020, 2.0)) * 0.24 + exp(-dBL * 44.0) * 0.05 * emBL);

      // Gentle vignette so foreground frames read crisply
      float vig = smoothstep(1.42, 0.22, length(p));
      col *= mix(0.62, 1.0, vig);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  function initBackground(canvas) {
    if (!canvas) return null;
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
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
    const vs = compile(gl.VERTEX_SHADER, BG_VS);
    const fs = compile(gl.FRAGMENT_SHADER, BG_FS);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uBeamX = gl.getUniformLocation(prog, 'u_beamX');

    let raf = 0;
    let active = false;
    let targetMx = 0, targetMy = 0, mx = 0, my = 0;
    let beamX = 0.24, targetBeamX = 0.24;
    let startMs = performance.now();

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function onPointer(e) {
      if (!active) return;
      targetMx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      targetMy = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    }

    function drawFrame(now) {
      raf = 0;
      const t = (now - startMs) * 0.001;
      mx += (targetMx - mx) * 0.06;
      my += (targetMy - my) * 0.06;
      beamX += (targetBeamX - beamX) * 0.08;

      gl.useProgram(prog);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, isMotionBlocked() ? 1.4 : t);
      gl.uniform2f(uMouse, mx, my);
      gl.uniform1f(uBeamX, beamX);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (active && !document.hidden && !isMotionBlocked()) {
        raf = requestAnimationFrame(drawFrame);
      }
    }

    function pause() {
      active = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    function resume() {
      active = true;
      resize();
      if (!raf) raf = requestAnimationFrame(drawFrame);
    }

    function setBeamOffset(x) {
      targetBeamX = x;
      if (active && !raf) raf = requestAnimationFrame(drawFrame);
    }

    const onVis = () => {
      if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
      else if (active && !raf) raf = requestAnimationFrame(drawFrame);
    };
    const onResize = () => { resize(); if (active && !raf) raf = requestAnimationFrame(drawFrame); };

    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    resize();

    return {
      pause,
      resume,
      setBeamOffset,
      dispose() {
        pause();
        window.removeEventListener('resize', onResize);
        window.removeEventListener('pointermove', onPointer);
        document.removeEventListener('visibilitychange', onVis);
        gl.deleteBuffer(buf);
        gl.deleteProgram(prog);
      },
    };
  }

  /* ========================================================================
     2. Liquid Chrome Wordmark Canvas (animate-chrome-wordmarks reflection band)
     ======================================================================== */
  function initChromeWordmark(canvas, label) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const text = label || 'XINGSU // NEO-KYOTO';

    let raf = 0;
    let active = false;
    let phase = 0;
    let w = 640, h = 92;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(260, Math.round(rect.width || 640));
      h = Math.max(68, Math.round(rect.height || 92));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function paint(now) {
      raf = 0;
      const blocked = isMotionBlocked();
      phase = blocked ? 0.35 : ((now * 0.00032) % 1);

      ctx.clearRect(0, 0, w, h);
      const fontSize = Math.max(24, Math.min(54, Math.floor(w / 11.4)));
      ctx.font = `600 ${fontSize}px "Inter", "JetBrains Mono", system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';

      const y = h * 0.54;
      // Subtle engraved dark extrusion shadow
      ctx.fillStyle = 'rgba(2, 6, 12, 0.92)';
      ctx.fillText(text, 2, y + 3);

      // MengTo chrome env ramp: upper bright band -> darkest horizon -> lower specular cyan/amber rim
      const grad = ctx.createLinearGradient(0, y - fontSize * 0.58, 0, y + fontSize * 0.58);
      grad.addColorStop(0.00, '#e8ffff');
      grad.addColorStop(0.24, '#b8dce4');
      grad.addColorStop(0.46, '#233242');
      grad.addColorStop(0.51, '#09101a'); // Darkest horizon sandwiched between bright bands
      grad.addColorStop(0.56, '#7af7f0');
      grad.addColorStop(0.76, '#eef7f6');
      grad.addColorStop(0.92, '#7d98a8');
      grad.addColorStop(1.00, '#ffcb7d');

      ctx.fillStyle = grad;
      ctx.fillText(text, 0, y);

      // Traveling liquid specular glint across chrome letters
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const sweepX = -w * 0.25 + phase * (w * 1.5);
      const glint = ctx.createLinearGradient(sweepX - 72, 0, sweepX + 72, 0);
      glint.addColorStop(0, 'rgba(232, 255, 255, 0)');
      glint.addColorStop(0.5, 'rgba(232, 255, 255, 0.52)');
      glint.addColorStop(1, 'rgba(60, 242, 230, 0)');
      ctx.fillStyle = glint;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // Crisp 0.75px specular rim
      ctx.lineWidth = 0.75;
      ctx.strokeStyle = 'rgba(232, 255, 255, 0.42)';
      ctx.strokeText(text, 0, y);

      if (active && !blocked && !document.hidden) {
        raf = requestAnimationFrame(paint);
      }
    }

    const ro = new ResizeObserver(() => { resize(); paint(performance.now()); });
    ro.observe(canvas);
    resize();

    return {
      resume() {
        active = true;
        resize();
        if (!raf) raf = requestAnimationFrame(paint);
      },
      pause() {
        active = false;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      },
      dispose() {
        this.pause();
        ro.disconnect();
      },
    };
  }

  /* ========================================================================
     3. World-Space 3D Wireframe Scan Reveal Core (build-wireframe-scan-reveal)
     ======================================================================== */
  function initCoreWireframe(canvas, statusEl) {
    const T = window.THREE;
    if (!canvas || !T) return null;

    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return null;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(36, 1, 0.1, 40);
    camera.position.set(0, 0.45, 5.4);
    camera.lookAt(0, 0, 0);

    const key = new T.DirectionalLight(0x88f8f5, 2.2);
    key.position.set(3.5, 4.2, 4.0);
    scene.add(key);
    const rim = new T.DirectionalLight(0xffaa2c, 1.15);
    rim.position.set(-4.0, -2.0, -2.5);
    scene.add(rim);
    scene.add(new T.HemisphereLight(0x3cf2e6, 0x09101a, 0.45));

    // Shared world-space scan uniforms (solid + temporary wire cage share exact wavefront)
    const scanOrigin = new T.Vector3(-1.85, -1.65, -1.2);
    const scanUniforms = {
      uScanOrigin: { value: scanOrigin },
      uScanRadius: { value: 0.0 },
      uScanEnabled: { value: 1.0 },
      uWireOpacity: { value: 1.0 },
    };

    const root = new T.Group();
    scene.add(root);

    function patchSolidScan(mat) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uScanOrigin = scanUniforms.uScanOrigin;
        shader.uniforms.uScanRadius = scanUniforms.uScanRadius;
        shader.uniforms.uScanEnabled = scanUniforms.uScanEnabled;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vScanWorldPos;')
          .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvScanWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vScanWorldPos;
            uniform vec3 uScanOrigin;
            uniform float uScanRadius;
            uniform float uScanEnabled;`
          )
          .replace(
            '#include <dithering_fragment>',
            `if (uScanEnabled > 0.5) {
              float w = sin(vScanWorldPos.y * 2.4 + vScanWorldPos.x * 1.6) * 0.14
                      + sin(vScanWorldPos.z * 4.2 + vScanWorldPos.y * 2.8) * 0.07;
              float d = distance(vScanWorldPos, uScanOrigin);
              float front = uScanRadius - 0.58 + w;
              if (d > front) discard;
              float edgeGlow = exp(-pow((front - d) / 0.11, 2.0));
              gl_FragColor.rgb += vec3(0.24, 0.95, 0.90) * edgeGlow * 0.85;
            }
            #include <dithering_fragment>`
          );
      };
      return mat;
    }

    const darkMetalMat = patchSolidScan(new T.MeshStandardMaterial({
      color: 0x101926, metalness: 0.82, roughness: 0.28, flatShading: true,
    }));
    const cyanRingMat = patchSolidScan(new T.MeshStandardMaterial({
      color: 0x183444, emissive: 0x1b7a7d, emissiveIntensity: 0.42, metalness: 0.72, roughness: 0.24,
    }));
    const amberAccMat = patchSolidScan(new T.MeshStandardMaterial({
      color: 0x3b2a14, emissive: 0xffaa2c, emissiveIntensity: 0.45, metalness: 0.65, roughness: 0.32,
    }));

    // Exploded architectural diagnostic assembly (technical-wireframe-info-layout)
    const solidMeshes = [];
    const coreOct = new T.Mesh(new T.OctahedronGeometry(0.92, 1), darkMetalMat);
    root.add(coreOct); solidMeshes.push(coreOct);

    const ringA = new T.Mesh(new T.TorusGeometry(1.42, 0.028, 12, 72), cyanRingMat);
    ringA.rotation.x = Math.PI * 0.38;
    root.add(ringA); solidMeshes.push(ringA);

    const ringB = new T.Mesh(new T.TorusGeometry(1.66, 0.018, 10, 84), amberAccMat);
    ringB.rotation.set(Math.PI * 0.64, Math.PI * 0.22, 0);
    root.add(ringB); solidMeshes.push(ringB);

    const capTop = new T.Mesh(new T.CylinderGeometry(0.32, 0.56, 0.14, 6), darkMetalMat);
    capTop.position.y = 1.24;
    root.add(capTop); solidMeshes.push(capTop);

    const capBot = new T.Mesh(new T.CylinderGeometry(0.56, 0.32, 0.14, 6), darkMetalMat);
    capBot.position.y = -1.24;
    root.add(capBot); solidMeshes.push(capBot);

    // Permanent sparse outer blueprint frame (subtle structural diagram)
    const outerFrame = new T.LineSegments(
      new T.EdgesGeometry(new T.IcosahedronGeometry(1.88, 0)),
      new T.LineBasicMaterial({ color: 0x3cf2e6, transparent: true, opacity: 0.16 })
    );
    root.add(outerFrame);

    // Temporary paired LineSegments scan cage (created on scan start, disposed on completion!)
    let cageGroup = null;
    let cageMat = null;

    function disposeCage() {
      if (!cageGroup) return;
      cageGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      if (cageMat) { cageMat.dispose(); cageMat = null; }
      root.remove(cageGroup);
      cageGroup = null;
    }

    function buildCage() {
      disposeCage();
      cageMat = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: T.AdditiveBlending,
        uniforms: {
          uScanOrigin: scanUniforms.uScanOrigin,
          uScanRadius: scanUniforms.uScanRadius,
          uWireOpacity: scanUniforms.uWireOpacity,
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          precision highp float;
          varying vec3 vWorldPos;
          uniform vec3 uScanOrigin;
          uniform float uScanRadius;
          uniform float uWireOpacity;
          void main() {
            float d = distance(vWorldPos, uScanOrigin);
            float rim = exp(-pow((d - uScanRadius) / 0.24, 2.0));
            float trail = smoothstep(uScanRadius, uScanRadius - 1.35, d);
            float alpha = (rim * 1.45 + trail * 0.34) * uWireOpacity;
            if (alpha < 0.01) discard;
            vec3 col = mix(vec3(0.24, 0.95, 0.90), vec3(0.91, 1.0, 1.0), clamp(rim, 0.0, 1.0));
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
          }
        `,
      });

      cageGroup = new T.Group();
      for (let i = 0; i < solidMeshes.length; i++) {
        const m = solidMeshes[i];
        const seg = new T.LineSegments(new T.EdgesGeometry(m.geometry, 14), cageMat);
        seg.position.copy(m.position);
        seg.rotation.copy(m.rotation);
        seg.scale.copy(m.scale);
        cageGroup.add(seg);
      }
      root.add(cageGroup);
    }

    const SCAN_DUR = 3.4;
    const MAX_RADIUS = 6.8;
    let scanElapsed = 0;
    let scanning = true;
    let active = false;
    let raf = 0;
    let lastTs = 0;

    function startScan() {
      scanElapsed = 0;
      scanning = true;
      scanUniforms.uScanEnabled.value = 1.0;
      scanUniforms.uWireOpacity.value = 1.0;
      buildCage();
      if (isMotionBlocked()) {
        // MengTo reduced-motion diagnostic still at 62% radius
        scanUniforms.uScanRadius.value = MAX_RADIUS * 0.62;
        scanUniforms.uWireOpacity.value = 0.92;
        scanning = false;
        if (statusEl) statusEl.textContent = 'SCAN STILL · 62% WIREFRAME';
        renderer.render(scene, camera);
      } else {
        if (statusEl) statusEl.textContent = 'SCANNING TOPOLOGY · 00%';
        lastTs = performance.now();
        if (active && !raf) raf = requestAnimationFrame(tick);
      }
    }

    function smoothstep(a, b, x) {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    }

    function resize() {
      const w = Math.max(1, canvas.clientWidth || 420);
      const h = Math.max(1, canvas.clientHeight || 340);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    function tick(now) {
      raf = 0;
      const dt = Math.min(1 / 30, Math.max(0.001, (now - (lastTs || now)) * 0.001));
      lastTs = now;

      if (!isMotionBlocked()) {
        root.rotation.y += dt * 0.24;
        ringA.rotation.z += dt * 0.32;
        ringB.rotation.x -= dt * 0.21;
        outerFrame.rotation.y -= dt * 0.08;
      }

      if (scanning && !isMotionBlocked()) {
        scanElapsed += dt;
        const t = Math.min(1, scanElapsed / SCAN_DUR);
        const eased = 1 - Math.pow(1 - t, 1.35);
        scanUniforms.uScanRadius.value = eased * MAX_RADIUS;
        scanUniforms.uWireOpacity.value = Math.min(1, t / 0.06) * (1 - smoothstep(0.72, 1, t));
        if (statusEl) statusEl.textContent = t < 1
          ? `SCANNING TOPOLOGY · ${String(Math.round(t * 100)).padStart(2, '0')}%`
          : 'TOPOLOGY LOCKED · CAGE DISPOSED';
        if (t >= 1) {
          scanning = false;
          scanUniforms.uScanEnabled.value = 0.0;
          disposeCage();
        }
      }

      renderer.render(scene, camera);
      if (active && !document.hidden && !isMotionBlocked()) {
        raf = requestAnimationFrame(tick);
      }
    }

    const ro = new ResizeObserver(() => { resize(); renderer.render(scene, camera); });
    ro.observe(canvas);
    resize();
    startScan();

    return {
      replay: startScan,
      pause() {
        active = false;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      },
      resume() {
        active = true;
        lastTs = performance.now();
        resize();
        renderer.render(scene, camera);
        if (!isMotionBlocked() && !raf) raf = requestAnimationFrame(tick);
      },
      dispose() {
        this.pause();
        disposeCage();
        ro.disconnect();
        solidMeshes.forEach((m) => m.geometry.dispose());
        outerFrame.geometry.dispose();
        outerFrame.material.dispose();
        darkMetalMat.dispose();
        cyanRingMat.dispose();
        amberAccMat.dispose();
        renderer.dispose();
      },
    };
  }

  window.CyberBgWebGL = {
    initBackground,
    initChromeWordmark,
    initCoreWireframe,
  };
})();
