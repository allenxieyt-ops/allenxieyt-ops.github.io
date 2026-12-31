/**
 * Non-Blocking Fire-Paper Ember Ring Loader (OffscreenCanvas Worker + Main-Thread Fallback)
 * Adapted from MengTo/Skills: agent-skills/web-design/fire-paper-loader
 *
 * Starts early from <head> (or inline in a container via attachMini) so the glowing ember
 * ring keeps burning smoothly even while Three.js parses and compiles shaders on the main thread.
 * Safe in both http:// and local file:// environments (automatic main-thread fallback if Worker is blocked).
 */
(function () {
  'use strict';

  function fireEngineCore(selfRef) {
    const IN_W = typeof document === 'undefined';
    let gl = null;
    let ringProg = null;
    let cinderProg = null;
    let ringVbo = null;
    let cinderVbo = null;
    let cinderCount = 0;
    let uRing = {};
    let uCind = {};
    let rafId = 0;
    let alive = false;
    let reduced = false;
    let cyber = false;
    let viewW = 640;
    let viewH = 480;
    let viewDpr = 1;
    let canvasRef = null;
    let startMs = 0;
    let lastMs = 0;
    let targetP = 0.08;
    let sVal = 0.0;
    let sVel = 0.0;
    let finishing = false;
    let finishT0 = 0;
    let finishDur = 0.42;
    let finishFrom = 0.35;
    let onFrameCb = null;
    let onReadyCb = null;
    let onDoneCb = null;
    let readySent = false;

    const VS_QUAD = [
      'attribute vec2 aPos;',
      'varying vec2 vUv;',
      'void main(){',
      '  vUv = aPos * 0.5 + 0.5;',
      '  gl_Position = vec4(aPos, 0.0, 1.0);',
      '}'
    ].join('\n');

    const FS_RING = [
      'precision highp float;',
      'varying vec2 vUv;',
      'uniform vec2 uRes;',
      'uniform float uTime;',
      'uniform float uProg;',
      'uniform float uReduced;',
      'uniform float uCyber;',
      'float hash(vec2 p){',
      '  p = fract(p * vec2(123.34, 456.21));',
      '  p += dot(p, p + 45.32);',
      '  return fract(p.x * p.y);',
      '}',
      'float noise(vec2 p){',
      '  vec2 i = floor(p), f = fract(p);',
      '  f = f * f * (3.0 - 2.0 * f);',
      '  float a = hash(i), b = hash(i + vec2(1.0, 0.0));',
      '  float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));',
      '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
      '}',
      'float fbm(vec2 p){',
      '  float s = 0.0, a = 0.52;',
      '  for(int i = 0; i < 4; i++){',
      '    s += a * noise(p);',
      '    p = p * 2.04 + vec2(17.3, 9.7);',
      '    a *= 0.5;',
      '  }',
      '  return s;',
      '}',
      'vec3 aces(vec3 x){',
      '  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);',
      '}',
      'void main(){',
      '  vec2 px = (vUv - 0.5) * uRes;',
      '  float minDim = min(uRes.x, uRes.y);',
      '  float r = length(px);',
      '  float ang = atan(px.y, px.x);',
      '  float t = uTime * (1.0 - uReduced);',
      '  /* Ring grows logarithmically from kindling fleck to full opening */',
      '  float baseR = mix(minDim * 0.055, minDim * 0.44, pow(clamp(uProg, 0.0, 1.0), 0.82));',
      '  float n1 = fbm(vec2(cos(ang) * 2.8 + t * 0.45, sin(ang) * 2.8 - t * 0.35));',
      '  float n2 = fbm(vec2(cos(ang) * 7.5 - t * 1.15, sin(ang) * 7.5 + t * 0.92));',
      '  float edgeWarp = (n1 - 0.5) * (8.0 + baseR * 0.11) + (n2 - 0.5) * 4.5;',
      '  float d = r - (baseR + edgeWarp);',
      '  /* Torn opening arc at very early progress, closing into full ring */',
      '  float arcClose = smoothstep(0.02, 0.24, uProg);',
      '  float arcMask = mix(smoothstep(-0.35, 0.25, sin(ang - 1.1 + t * 0.4) + 0.22), 1.0, arcClose);',
      '  /* Heat pulses running both ways + 7Hz micro-flicker */',
      '  float runA = 0.5 + 0.5 * sin(ang * 3.0 + t * 2.8 + n1 * 4.0);',
      '  float runB = 0.5 + 0.5 * sin(ang * 5.0 - t * 3.6 + n2 * 5.0);',
      '  float flk = 0.88 + 0.12 * sin(t * 43.98 + ang * 4.0);',
      '  float heat = clamp((0.46 + 0.38 * runA + 0.24 * runB) * flk * arcMask, 0.0, 1.25);',
      '  /* Paper base (warm charcoal-moss nocturnal ground) + inner burned-away center */',
      '  float grain = noise(px * 0.085);',
      '  vec3 paperBg = mix(vec3(0.036, 0.048, 0.041), vec3(0.018, 0.026, 0.042), uCyber) * (0.92 + 0.16 * grain);',
      '  vec3 charCol = mix(vec3(0.0085, 0.0062, 0.0048), vec3(0.005, 0.012, 0.018), uCyber);',
      '  /* Porous char band trailing behind the ember front (no neon pores) */',
      '  float charBand = smoothstep(22.0, 3.0, d) * smoothstep(-6.0, 1.5, d);',
      '  float pores = smoothstep(0.62, 0.80, noise(px * 0.14 + vec2(3.1, 7.4)));',
      '  vec3 col = mix(paperBg, charCol, charBand * (1.0 - pores * 0.55) * arcMask);',
      '  /* Smooth luminous ember ramp: warm ember in Garden, electric cyan laser plasma in Cyberpunk */',
      '  float emberZone = exp(-pow((d - 1.5) / mix(5.5, 10.5, heat * 0.7), 2.0)) * arcMask;',
      '  float threadW = mix(1.1, 3.2, clamp(n2 * heat, 0.0, 1.0));',
      '  float thread = exp(-pow(d / threadW, 2.0)) * (0.7 + 0.55 * heat) * arcMask;',
      '  float glow = exp(-abs(d) / (4.2 + 2.5 * heat)) * 0.28 * heat * arcMask;',
      '  vec3 deepRed = mix(vec3(0.62, 0.09, 0.03), vec3(0.04, 0.34, 0.48), uCyber);',
      '  vec3 emberOrg = mix(vec3(1.10, 0.64, 0.17), vec3(0.24, 0.96, 0.92), uCyber);',
      '  vec3 goldCore = mix(vec3(1.85, 1.02, 0.30), vec3(0.92, 1.00, 1.00), uCyber);',
      '  vec3 flame = mix(deepRed, emberOrg, smoothstep(0.18, 0.72, emberZone * heat));',
      '  flame = mix(flame, goldCore, smoothstep(0.45, 0.95, thread));',
      '  col += flame * (emberZone * 0.85 + thread * 1.15 + glow);',
      '  /* Subtle warm/cyber center void tint as ring opens */',
      '  float inner = 1.0 - smoothstep(-2.0, 4.0, d);',
      '  col = mix(col, mix(vec3(0.022, 0.029, 0.025), vec3(0.012, 0.018, 0.028), uCyber), inner * 0.75 * arcMask);',
      '  col = pow(aces(col), vec3(1.0 / 2.2));',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n');

    const VS_CINDER = [
      'attribute vec4 aSeed;',
      'attribute vec2 aCorner;',
      'uniform vec2 uRes;',
      'uniform float uTime;',
      'uniform float uProg;',
      'varying vec2 vCorner;',
      'varying float vHeat;',
      'varying float vAlpha;',
      'void main(){',
      '  float minDim = min(uRes.x, uRes.y);',
      '  float baseR = mix(minDim * 0.055, minDim * 0.44, pow(clamp(uProg, 0.0, 1.0), 0.82));',
      '  float life = fract(uTime * (0.36 + aSeed.z * 0.48) + aSeed.y);',
      '  /* Upper arc 20..160 deg */',
      '  float ang = 0.35 + aSeed.x * 2.44;',
      '  vec2 origin = vec2(cos(ang), sin(ang)) * baseR;',
      '  vec2 drift = vec2((aSeed.w - 0.5) * 44.0 + sin(life * 5.2 + aSeed.x * 19.0) * 10.0, life * (42.0 + aSeed.z * 58.0));',
      '  float sz = (1.1 + aSeed.w * 2.3) * (1.0 - life * 0.65);',
      '  vec2 posPx = origin + drift + aCorner * sz;',
      '  vec2 ndc = (posPx / (uRes * 0.5));',
      '  vCorner = aCorner;',
      '  vHeat = 1.0 - life;',
      '  vAlpha = sin(life * 3.14159) * smoothstep(0.06, 0.25, uProg) * (1.0 - smoothstep(0.88, 1.0, uProg));',
      '  gl_Position = vec4(ndc, 0.0, 1.0);',
      '}'
    ].join('\n');

    const FS_CINDER = [
      'precision mediump float;',
      'uniform float uCyber;',
      'varying vec2 vCorner;',
      'varying float vHeat;',
      'varying float vAlpha;',
      'void main(){',
      '  float d = dot(vCorner, vCorner);',
      '  if(d > 1.0) discard;',
      '  float soft = (1.0 - d) * vAlpha;',
      '  vec3 lo = mix(vec3(0.55, 0.10, 0.03), vec3(0.12, 0.52, 0.78), uCyber);',
      '  vec3 hi = mix(vec3(1.15, 0.62, 0.16), vec3(0.32, 1.00, 0.96), uCyber);',
      '  vec3 col = mix(lo, hi, vHeat);',
      '  gl_FragColor = vec4(col * soft, soft);',
      '}'
    ].join('\n');

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }

    function initGL(canvas) {
      canvasRef = canvas;
      gl = canvas.getContext('webgl', {
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
      if (!gl) return false;

      const parallelExt = gl.getExtension('KHR_parallel_shader_compile');
      const v1 = compile(gl.VERTEX_SHADER, VS_QUAD);
      const f1 = compile(gl.FRAGMENT_SHADER, FS_RING);
      ringProg = gl.createProgram();
      gl.attachShader(ringProg, v1);
      gl.attachShader(ringProg, f1);
      gl.linkProgram(ringProg);

      const v2 = compile(gl.VERTEX_SHADER, VS_CINDER);
      const f2 = compile(gl.FRAGMENT_SHADER, FS_CINDER);
      cinderProg = gl.createProgram();
      gl.attachShader(cinderProg, v2);
      gl.attachShader(cinderProg, f2);
      gl.linkProgram(cinderProg);

      if (!parallelExt) {
        if (!gl.getProgramParameter(ringProg, gl.LINK_STATUS)) return false;
        if (!gl.getProgramParameter(cinderProg, gl.LINK_STATUS)) return false;
      }

      ringVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, ringVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

      // Deterministic mulberry32 cinder quads (360 quads = 2160 vertices, zero instancing ext required)
      let seed = 0x2f6b9d1;
      const rnd = () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const N = 360;
      cinderCount = N * 6;
      const buf = new Float32Array(cinderCount * 6);
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
      let o = 0;
      for (let i = 0; i < N; i++) {
        const s0 = rnd(), s1 = rnd(), s2 = rnd(), s3 = rnd();
        for (let k = 0; k < 6; k++) {
          buf[o++] = s0; buf[o++] = s1; buf[o++] = s2; buf[o++] = s3;
          buf[o++] = corners[k][0]; buf[o++] = corners[k][1];
        }
      }
      cinderVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, cinderVbo);
      gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);

      uRing = {
        aPos: gl.getAttribLocation(ringProg, 'aPos'),
        uRes: gl.getUniformLocation(ringProg, 'uRes'),
        uTime: gl.getUniformLocation(ringProg, 'uTime'),
        uProg: gl.getUniformLocation(ringProg, 'uProg'),
        uReduced: gl.getUniformLocation(ringProg, 'uReduced'),
        uCyber: gl.getUniformLocation(ringProg, 'uCyber'),
      };
      uCind = {
        aSeed: gl.getAttribLocation(cinderProg, 'aSeed'),
        aCorner: gl.getAttribLocation(cinderProg, 'aCorner'),
        uRes: gl.getUniformLocation(cinderProg, 'uRes'),
        uTime: gl.getUniformLocation(cinderProg, 'uTime'),
        uProg: gl.getUniformLocation(cinderProg, 'uProg'),
        uCyber: gl.getUniformLocation(cinderProg, 'uCyber'),
      };

      // 1x1 warm-up draw + single pixel readback to compile GPU pipeline before showing
      gl.viewport(0, 0, 1, 1);
      drawPass(0.05, 0.0, 1, 1);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return true;
    }

    function drawPass(prog, tSec, w, h) {
      if (!gl || !ringProg) return;
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.useProgram(ringProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, ringVbo);
      gl.enableVertexAttribArray(uRing.aPos);
      gl.vertexAttribPointer(uRing.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(uRing.uRes, w, h);
      gl.uniform1f(uRing.uTime, tSec);
      gl.uniform1f(uRing.uProg, prog);
      gl.uniform1f(uRing.uReduced, reduced ? 1.0 : 0.0);
      gl.uniform1f(uRing.uCyber, cyber ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!reduced && cinderProg && uCind.aSeed >= 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(cinderProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, cinderVbo);
        gl.enableVertexAttribArray(uCind.aSeed);
        gl.vertexAttribPointer(uCind.aSeed, 4, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(uCind.aCorner);
        gl.vertexAttribPointer(uCind.aCorner, 2, gl.FLOAT, false, 24, 16);
        gl.uniform2f(uCind.uRes, w, h);
        gl.uniform1f(uCind.uTime, tSec);
        gl.uniform1f(uCind.uProg, prog);
        gl.uniform1f(uCind.uCyber, cyber ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, cinderCount);
      }
    }

    function syncSize() {
      if (!canvasRef) return;
      const bw = Math.max(2, Math.round(viewW * viewDpr));
      const bh = Math.max(2, Math.round(viewH * viewDpr));
      if (canvasRef.width !== bw || canvasRef.height !== bh) {
        canvasRef.width = bw;
        canvasRef.height = bh;
      }
    }

    function stepFrame(nowMs) {
      if (!alive) return;
      rafId = 0;
      if (!startMs) startMs = nowMs;
      const dt = lastMs ? Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000)) : 0.016;
      lastMs = nowMs;
      const elapsed = (nowMs - startMs) / 1000;

      if (finishing) {
        const u = Math.min(1, (nowMs - finishT0) / (finishDur * 1000));
        const ease = u * u * (3 - 2 * u);
        sVal = finishFrom + (1.0 - finishFrom) * ease;
        syncSize();
        drawPass(sVal, reduced ? 0 : elapsed, canvasRef.width, canvasRef.height);
        if (onFrameCb) onFrameCb(sVal);
        if (u >= 1) {
          alive = false;
          if (onDoneCb) onDoneCb();
          return;
        }
      } else {
        // Critically damped spring toward max(targetP, gentle creep)
        const creep = 0.34 * (1 - Math.exp(-elapsed / 0.85));
        const goal = Math.min(0.92, Math.max(targetP, Math.min(0.32, creep)));
        const omega = 5.0;
        const subDt = 1 / 120;
        const steps = Math.max(1, Math.min(8, Math.ceil(dt / subDt)));
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
          const acc = omega * omega * (goal - sVal) - 2 * omega * sVel;
          sVel = Math.max(-1.4, Math.min(1.4, sVel + acc * h));
          sVal = Math.max(0, Math.min(0.98, sVal + sVel * h));
        }
        syncSize();
        drawPass(sVal, reduced ? 0 : elapsed, canvasRef.width, canvasRef.height);
        if (onFrameCb) onFrameCb(sVal);
      }

      if (!readySent) {
        readySent = true;
        if (onReadyCb) onReadyCb();
      }
      if (alive) {
        rafId = (typeof requestAnimationFrame === 'function')
          ? requestAnimationFrame(stepFrame)
          : setTimeout(() => stepFrame(performance.now()), 16);
      }
    }

    function stopLoop() {
      alive = false;
      if (rafId) {
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
        else clearTimeout(rafId);
        rafId = 0;
      }
    }

    function freeGL() {
      stopLoop();
      if (gl) {
        try {
          if (ringVbo) gl.deleteBuffer(ringVbo);
          if (cinderVbo) gl.deleteBuffer(cinderVbo);
          if (ringProg) gl.deleteProgram(ringProg);
          if (cinderProg) gl.deleteProgram(cinderProg);
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {}
        gl = null;
      }
    }

    const api = {
      start(opts) {
        reduced = !!opts.reduced;
        cyber = !!opts.cyber;
        viewW = opts.w || 640;
        viewH = opts.h || 480;
        viewDpr = Math.min(1.5, opts.dpr || 1);
        onFrameCb = opts.onFrame || null;
        onReadyCb = opts.onReady || null;
        onDoneCb = opts.onDone || null;
        if (!initGL(opts.canvas)) return false;
        alive = true;
        startMs = 0;
        lastMs = 0;
        readySent = false;
        stepFrame(performance.now());
        return true;
      },
      resize(w, h, dpr) {
        viewW = w || viewW;
        viewH = h || viewH;
        viewDpr = Math.min(1.5, dpr || viewDpr);
      },
      progress(p) {
        targetP = Math.max(targetP, Math.min(0.96, p));
      },
      finish() {
        if (!alive) {
          if (onDoneCb) onDoneCb();
          return;
        }
        finishing = true;
        finishT0 = performance.now();
        finishFrom = sVal;
        finishDur = reduced ? 0.16 : 0.36;
      },
      stop: stopLoop,
      free: freeGL,
    };

    if (IN_W && selfRef) {
      selfRef.onmessage = function (ev) {
        const msg = ev.data || {};
        if (msg.cmd === 'init') {
          const ok = api.start({
            canvas: msg.canvas,
            w: msg.w,
            h: msg.h,
            dpr: msg.dpr,
            reduced: msg.reduced,
            cyber: !!msg.cyber,
            onReady: () => selfRef.postMessage({ type: 'ready' }),
            onFrame: (p) => selfRef.postMessage({ type: 'pct', p }),
            onDone: () => selfRef.postMessage({ type: 'done' }),
          });
          if (!ok) selfRef.postMessage({ type: 'fail' });
        } else if (msg.cmd === 'resize') {
          api.resize(msg.w, msg.h, msg.dpr);
        } else if (msg.cmd === 'progress') {
          api.progress(msg.p);
        } else if (msg.cmd === 'finish') {
          api.finish();
        } else if (msg.cmd === 'free') {
          api.free();
        }
      };
    }

    return api;
  }

  let workerBlobUrl = null;
  function getWorkerBlobUrl() {
    if (!workerBlobUrl) {
      const code = '(' + fireEngineCore.toString() + ')(self);';
      workerBlobUrl = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
    }
    return workerBlobUrl;
  }

  function injectStyles() {
    if (document.getElementById('fire-loader-style')) return;
    const style = document.createElement('style');
    style.id = 'fire-loader-style';
    style.textContent = [
      '.fire-loader{position:fixed;inset:0;z-index:90;background:#0a0f0c;display:grid;place-items:center;opacity:1;transition:opacity 200ms ease-out;pointer-events:auto;}',
      '.fire-loader.is-mini{position:absolute;inset:0;z-index:26;border-radius:inherit;background:rgba(10,15,12,0.88);}',
      '.fire-loader.is-fading{opacity:0;pointer-events:none;}',
      '.fire-loader canvas{position:absolute;inset:0;width:100%;height:100%;display:block;}',
      '.fire-loader-hud{position:relative;z-index:2;display:grid;gap:6px;text-align:center;color:#efe6d4;pointer-events:none;font-family:"JetBrains Mono","LXGW WenKai Local","LXGW WenKai",monospace;}',
      '.fire-loader-pct{font-size:clamp(1.1rem,2.4vw,1.65rem);letter-spacing:0.14em;font-weight:500;font-variant-numeric:tabular-nums;color:#f4d498;text-shadow:0 2px 18px rgba(0,0,0,0.65);}',
      '.fire-loader-lbl{font-size:11px;letter-spacing:0.18em;color:rgba(239,230,212,0.72);}',
      '.fire-loader.is-cyber{background:#06090f;}',
      '.fire-loader.is-cyber.is-mini{background:rgba(6,9,15,0.92);}',
      '.fire-loader.is-cyber .fire-loader-pct{color:#3cf2e6;text-shadow:0 2px 18px rgba(60,242,230,0.36);}',
      '.fire-loader.is-cyber .fire-loader-lbl{color:rgba(238,247,246,0.74);}',
      '.fire-loader.is-mini .fire-loader-pct{font-size:0.95rem;}',
      '.fire-loader.is-mini .fire-loader-lbl{font-size:10px;letter-spacing:0.12em;}',
      '@media (prefers-reduced-motion:reduce){.fire-loader{transition-duration:250ms;}}'
    ].join('');
    document.head.appendChild(style);
  }

  function createLoader(opts) {
    const o = opts || {};
    const mini = !!o.mini;
    const host = o.container || document.body;
    if (!host) return null;
    injectStyles();

    const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const isCyber = document.documentElement.dataset.theme === 'cyberpunk';
    const root = document.createElement('div');
    root.className = 'fire-loader' + (mini ? ' is-mini' : '') + (isCyber ? ' is-cyber' : '');
    root.setAttribute('role', 'progressbar');
    root.setAttribute('aria-label', isCyber ? '新京都终端链路载入' : (o.label || '和纸余烬加载'));
    root.setAttribute('aria-valuemin', '0');
    root.setAttribute('aria-valuemax', '100');
    root.setAttribute('aria-valuenow', '0');

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const hud = document.createElement('div');
    hud.className = 'fire-loader-hud';
    const pctEl = document.createElement('div');
    pctEl.className = 'fire-loader-pct';
    pctEl.textContent = '00%';
    const lblEl = document.createElement('div');
    lblEl.className = 'fire-loader-lbl';
    lblEl.textContent = isCyber ? 'NEO-KYOTO · 光束链路初始化' : (o.label || '和纸研墨 · 启幕中');
    hud.appendChild(pctEl);
    hud.appendChild(lblEl);
    root.appendChild(canvas);
    root.appendChild(hud);
    host.appendChild(root);

    let worker = null;
    let mainEngine = null;
    let closed = false;
    let pctShown = 0;
    let resolveDone = null;
    const donePromise = new Promise((r) => { resolveDone = r; });

    function updatePct(p) {
      const n = Math.max(pctShown, Math.min(100, Math.round(p * 100)));
      if (n !== pctShown) {
        pctShown = n;
        pctEl.textContent = String(n).padStart(2, '0') + '%';
        root.setAttribute('aria-valuenow', String(n));
      }
    }

    function closeDom() {
      if (closed) return;
      closed = true;
      updatePct(1);
      root.classList.add('is-fading');
      if (worker) {
        try { worker.postMessage({ cmd: 'free' }); } catch {}
        const wRef = worker;
        worker = null;
        // Defer worker.terminate() to hidden/pagehide so main thread never hitches mid-fade
        const reap = () => { try { wRef.terminate(); } catch {} };
        window.addEventListener('pagehide', reap, { once: true });
        document.addEventListener('visibilitychange', () => { if (document.hidden) reap(); }, { once: true });
      }
      if (mainEngine) {
        mainEngine.stop();
        const mRef = mainEngine;
        mainEngine = null;
        setTimeout(() => mRef.free(), 320);
      }
      setTimeout(() => {
        root.remove();
        if (resolveDone) resolveDone();
      }, reduced ? 270 : 220);
    }

    const rect = host === document.body
      ? { width: window.innerWidth, height: window.innerHeight }
      : host.getBoundingClientRect();
    const w = Math.max(120, Math.round(rect.width || window.innerWidth));
    const h = Math.max(120, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);

    function bootMainThread() {
      const freshCanvas = document.createElement('canvas');
      freshCanvas.setAttribute('aria-hidden', 'true');
      canvas.replaceWith(freshCanvas);
      mainEngine = fireEngineCore(null);
      const ok = mainEngine.start({
        canvas: freshCanvas,
        w, h, dpr, reduced, cyber: isCyber,
        onFrame: updatePct,
        onDone: closeDom,
      });
      if (!ok) {
        mainEngine = null;
      }
    }

    // Use OffscreenCanvas Worker for full-page non-blocking boot; direct main-thread for tiny inline mini loader
    let startedWorker = false;
    if (!mini && typeof Worker !== 'undefined' && typeof canvas.transferControlToOffscreen === 'function') {
      try {
        const off = canvas.transferControlToOffscreen();
        worker = new Worker(getWorkerBlobUrl());
        worker.onmessage = function (ev) {
          const m = ev.data || {};
          if (m.type === 'pct') updatePct(m.p);
          else if (m.type === 'done') closeDom();
          else if (m.type === 'fail') {
            try { worker.terminate(); } catch {}
            worker = null;
            bootMainThread();
          }
        };
        worker.onerror = function () {
          if (worker) { try { worker.terminate(); } catch {} worker = null; }
          if (!closed) bootMainThread();
        };
        worker.postMessage({ cmd: 'init', canvas: off, w, h, dpr, reduced, cyber: isCyber }, [off]);
        startedWorker = true;
      } catch {
        worker = null;
      }
    }
    if (!startedWorker) {
      mainEngine = fireEngineCore(null);
      const ok = mainEngine.start({
        canvas, w, h, dpr, reduced, cyber: isCyber,
        onFrame: updatePct,
        onDone: closeDom,
      });
      if (!ok) mainEngine = null;
    }

    const slowTimer = setTimeout(() => {
      if (!closed && pctShown < 40) {
        lblEl.textContent = o.slowLabel || '仍在引火载入三维场景…';
      }
    }, 12000);

    const onResize = () => {
      if (closed) return;
      const r = host === document.body
        ? { width: window.innerWidth, height: window.innerHeight }
        : host.getBoundingClientRect();
      const nw = Math.max(120, Math.round(r.width || window.innerWidth));
      const nh = Math.max(120, Math.round(r.height || window.innerHeight));
      const ndpr = Math.min(1.5, window.devicePixelRatio || 1);
      if (worker) worker.postMessage({ cmd: 'resize', w: nw, h: nh, dpr: ndpr });
      else if (mainEngine) mainEngine.resize(nw, nh, ndpr);
    };
    window.addEventListener('resize', onResize, { passive: true });

    // Hard safety timeout so loader can never strand the page
    const maxTimer = setTimeout(() => {
      if (!closed) closeDom();
    }, o.timeoutMs || 6500);

    return {
      step(p) {
        if (closed) return;
        const clamped = Math.max(0, Math.min(0.96, p));
        if (worker) worker.postMessage({ cmd: 'progress', p: clamped });
        else if (mainEngine) mainEngine.progress(clamped);
        else updatePct(clamped);
      },
      done() {
        clearTimeout(slowTimer);
        clearTimeout(maxTimer);
        window.removeEventListener('resize', onResize);
        if (closed) return donePromise;
        if (document.hidden) {
          closeDom();
          return donePromise;
        }
        if (worker) worker.postMessage({ cmd: 'finish' });
        else if (mainEngine) mainEngine.finish();
        else closeDom();
        // Safety fuse if rAF paused during finish
        setTimeout(() => { if (!closed) closeDom(); }, 750);
        return donePromise;
      },
      isClosed: () => closed,
    };
  }

  let activePageLoader = null;

  window.GardenFireLoader = {
    boot(opts) {
      if (activePageLoader && !activePageLoader.isClosed()) return activePageLoader;
      if (document.body) {
        activePageLoader = createLoader(opts);
      } else {
        // Queue until <body> exists (called from <head>)
        let pendingP = 0.08;
        let pendingDone = false;
        const stub = {
          step(p) {
            pendingP = Math.max(pendingP, p);
            if (activePageLoader && activePageLoader !== stub) activePageLoader.step(p);
          },
          done() {
            pendingDone = true;
            if (activePageLoader && activePageLoader !== stub) return activePageLoader.done();
            return Promise.resolve();
          },
          isClosed: () => activePageLoader && activePageLoader !== stub ? activePageLoader.isClosed() : pendingDone,
        };
        activePageLoader = stub;
        document.addEventListener('DOMContentLoaded', () => {
          if (pendingDone) return;
          activePageLoader = createLoader(opts);
          activePageLoader?.step(pendingP);
        }, { once: true });
      }
      return activePageLoader;
    },
    attachMini(container, opts) {
      return createLoader(Object.assign({}, opts, { container, mini: true, timeoutMs: 5000 }));
    },
    current: () => activePageLoader,
  };
})();
