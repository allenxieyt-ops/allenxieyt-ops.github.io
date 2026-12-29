/**
 * 3D Sculpted Vermilion Wax Seal ("墨境")
 * Adapted from MengTo/Skills: agent-skills/3d/sculpt-wax-seals/assets/wax-geometry.mjs
 * Lazy-loaded via window.GardenLoadThree() only when Chapter 1 approaches the viewport.
 */
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }
  function isDialogOpen() {
    return !!document.querySelector('dialog[open]');
  }

  // Exact MengTo sculpted wax seal mesh with incised face, 7 rolled rim rings & morph normals
  function makeWaxGeometry(T, press) {
    const nx = 36, ny = 40;
    const pos = [], uv = [], indices = [], flow = [], pool = [];
    const smooth = T.MathUtils.smoothstep;

    function point(u, v, scale, depth, face) {
      const sx = 2 * u - 1, sy = 2 * v - 1;
      const cx = T.MathUtils.clamp(sx, -0.81, 0.81), cy = T.MathUtils.clamp(sy, -0.81, 0.81);
      const dx = sx - cx, dy = sy - cy, len = Math.hypot(dx, dy);
      const arc = len ? Math.max(Math.abs(dx), Math.abs(dy)) / len : 0;
      const angle = Math.atan2(sy, sx), radius = Math.max(Math.abs(sx), Math.abs(sy));
      const rim = smooth(radius, 0.65, 1);
      const ripple =
        0.009 * Math.sin(3 * angle + 0.5) +
        0.01 * Math.sin(7 * angle + 1.7) +
        0.0035 * Math.sin(13 * angle);
      const x = (cx + dx * arc) * 0.5 * scale * (1 + rim * ripple);
      const y = (cy + dy * arc) * 0.56 * scale * (1 + rim * ripple);
      const soft = 0.006 * Math.sin(3.2 * sx + 1.2) * Math.cos(3.7 * sy);
      const lip = 0.015 * Math.exp(-(((radius - 0.91) / 0.065) ** 2));
      const z =
        depth + soft + rim * 0.006 * Math.sin(5 * angle) +
        (face ? lip - 0.016 * press(u, v) : 0);
      pos.push(x, y, z);
      uv.push(u, v);

      const drift = 0.014 * rim * Math.sin(angle * 3 + 0.6);
      flow.push(
        x + drift * Math.cos(angle),
        y + drift * Math.sin(angle),
        z + 0.014 * rim * Math.sin(2 * angle + 0.5)
      );
      const sag = 0.015 * rim * smooth(-sy, -0.45, 0.96);
      pool.push(
        x + 0.01 * rim * Math.sin(2 * angle - 0.6),
        y - sag,
        z + 0.01 * Math.cos(2.8 * sx - 2.3 * sy)
      );
      return pos.length / 3 - 1;
    }

    const grid = (x, y) => y * (nx + 1) + x;
    for (let y = 0; y <= ny; y++)
      for (let x = 0; x <= nx; x++) point(x / nx, y / ny, 0.932, 0.055, true);
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const a = grid(x, y), b = a + 1, d = grid(x, y + 1), c = d + 1;
        indices.push(a, b, c, a, c, d);
      }
    const faceCount = indices.length;
    let ring = [];
    for (let x = 0; x < nx; x++) ring.push(grid(x, 0));
    for (let y = 0; y < ny; y++) ring.push(grid(nx, y));
    for (let x = nx; x > 0; x--) ring.push(grid(x, ny));
    for (let y = ny; y > 0; y--) ring.push(grid(0, y));
    const boundary = ring.slice();

    for (const [scale, depth] of [
      [0.963, 0.066], [0.992, 0.054], [1.005, 0.029],
      [1, 0], [0.985, -0.035], [0.95, -0.052], [0.9, -0.058],
    ]) {
      const next = boundary.map((id) => point(uv[2 * id], uv[2 * id + 1], scale, depth, false));
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        indices.push(ring[i], next[i], next[j], ring[i], next[j], ring[j]);
      }
      ring = next;
    }
    const back = point(0.5, 0.5, 1, -0.058, false);
    ring.forEach((id, i) => indices.push(id, back, ring[(i + 1) % ring.length]));

    const geometry = new T.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.addGroup(0, faceCount, 0);
    geometry.addGroup(faceCount, indices.length - faceCount, 1);
    geometry.computeVertexNormals();

    const poses = [flow, pool].map((data) => new T.Float32BufferAttribute(data, 3));
    const base = geometry.getAttribute('position');
    const baseNormal = geometry.getAttribute('normal');
    geometry.morphAttributes.normal = poses.map((pose) => {
      geometry.setAttribute('position', pose);
      geometry.deleteAttribute('normal');
      geometry.computeVertexNormals();
      return geometry.getAttribute('normal');
    });
    geometry.setAttribute('position', base);
    geometry.setAttribute('normal', baseNormal);
    geometry.morphAttributes.position = poses;
    return geometry;
  }

  // Bake high-contrast registered color map + scalar groove impression map for "墨境"
  function bakeSealMaps(T) {
    const size = 256;
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = maskCanvas.height = size;
    const mctx = maskCanvas.getContext('2d');
    mctx.fillStyle = '#000';
    mctx.fillRect(0, 0, size, size);

    // Inner double-line carved seal border
    mctx.strokeStyle = '#fff';
    mctx.lineWidth = 10;
    mctx.strokeRect(34, 34, size - 68, size - 68);
    mctx.lineWidth = 3;
    mctx.strokeRect(48, 48, size - 96, size - 96);

    // Traditional vertical carved seal characters "墨 / 境"
    mctx.fillStyle = '#fff';
    mctx.textAlign = 'center';
    mctx.textBaseline = 'middle';
    mctx.font = '600 72px "LXGW WenKai Local", "LXGW WenKai", "Kaiti SC", "Songti SC", Georgia, serif';
    mctx.fillText('墨', size * 0.5, size * 0.355);
    mctx.fillText('境', size * 0.5, size * 0.685);

    const maskData = mctx.getImageData(0, 0, size, size).data;
    const press = (u, v) => {
      const px = Math.min(size - 1, Math.max(0, Math.round(u * (size - 1))));
      const py = Math.min(size - 1, Math.max(0, Math.round((1 - v) * (size - 1))));
      return maskData[(py * size + px) * 4] / 255;
    };

    // sRGB vermilion wax color map with pale ivory pressed groove impression
    const colCanvas = document.createElement('canvas');
    colCanvas.width = colCanvas.height = size;
    const cctx = colCanvas.getContext('2d');
    const bg = cctx.createRadialGradient(size * 0.42, size * 0.36, 12, size * 0.5, size * 0.5, size * 0.65);
    bg.addColorStop(0, '#c63522');
    bg.addColorStop(0.62, '#a72417');
    bg.addColorStop(1, '#7e180f');
    cctx.fillStyle = bg;
    cctx.fillRect(0, 0, size, size);

    // Subtle ivory wax tint inside incised grooves
    const img = cctx.getImageData(0, 0, size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const p = maskData[i] / 255;
      if (p > 0.04) {
        const k = p * 0.72;
        d[i] = Math.round(d[i] + (246 - d[i]) * k);
        d[i + 1] = Math.round(d[i + 1] + (232 - d[i + 1]) * k);
        d[i + 2] = Math.round(d[i + 2] + (206 - d[i + 2]) * k);
      }
    }
    cctx.putImageData(img, 0, 0);

    const colorMap = new T.CanvasTexture(colCanvas);
    colorMap.colorSpace = T.SRGBColorSpace;
    colorMap.anisotropy = 4;
    return { press, colorMap };
  }

  let syncFn = null;

  async function init() {
    const sealEl = document.querySelector('.ink-seal');
    if (!sealEl || sealEl.dataset.wax3d === '1') return;
    sealEl.dataset.wax3d = '1';

    let T;
    try {
      T = await window.GardenLoadThree();
    } catch {
      return;
    }
    if (!T) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'wax-seal-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(92, 92, false);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(28, 1, 0.1, 10);
    camera.position.set(0, -0.06, 2.38);
    camera.lookAt(0, 0, 0);

    // Warm daylight key + amber rim backlight for subsurface vermilion edge glow
    const key = new T.DirectionalLight(0xfff1dc, 2.4);
    key.position.set(1.6, 2.1, 2.5);
    scene.add(key);

    const rimLight = new T.DirectionalLight(0xff7d44, 1.9);
    rimLight.position.set(-1.8, -1.2, -1.6);
    scene.add(rimLight);

    const fill = new T.HemisphereLight(0xfef5e4, 0x3b120e, 0.95);
    scene.add(fill);

    if (document.fonts && document.fonts.load) {
      await Promise.race([
        document.fonts.load('600 72px "LXGW WenKai Local"', '墨境'),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    }

    const { press, colorMap } = bakeSealMaps(T);
    const geometry = makeWaxGeometry(T, press);

    const rimMat = new T.MeshPhysicalMaterial({
      color: 0xb22819,
      emissive: 0x3a0704,
      emissiveIntensity: 0.32,
      metalness: 0.0,
      roughness: 0.26,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
      ior: 1.47,
    });
    const faceMat = rimMat.clone();
    faceMat.color.set(0xffffff);
    faceMat.map = colorMap;
    faceMat.roughness = 0.36;
    faceMat.clearcoat = 0.48;

    const seal = new T.Mesh(geometry, [faceMat, rimMat]);
    seal.rotation.set(0.18, -0.22, -0.04);
    scene.add(seal);

    sealEl.classList.add('has-3d-seal');
    sealEl.setAttribute('title', '3D 朱砂火漆印 · 悬停观光影，轻点落印');
    sealEl.tabIndex = 0;
    sealEl.setAttribute('role', 'button');
    sealEl.appendChild(canvas);

    let visible = false;
    let hovering = false;
    let targetRx = 0.18, targetRy = -0.22;
    let curRx = 0.18, curRy = -0.22;
    let stampPulse = 0;
    let raf = 0;
    let prev = 0;
    let t = 0;

    function renderOnce(dt) {
      const blocked = isMotionBlocked();
      if (!blocked) {
        t += dt;
        // Subtle organic morph flow along rolled wax rim
        seal.morphTargetInfluences[0] = 0.42 + 0.38 * Math.sin(0.85 * t + 0.3);
        seal.morphTargetInfluences[1] = 0.36 + 0.32 * Math.sin(0.63 * t - 1.4);
      } else {
        seal.morphTargetInfluences[0] = 0.4;
        seal.morphTargetInfluences[1] = 0.35;
      }

      const k = blocked ? 1 : 1 - Math.exp(-dt * 9);
      curRx += (targetRx - curRx) * k;
      curRy += (targetRy - curRy) * k;

      if (stampPulse > 0) {
        stampPulse = Math.max(0, stampPulse - dt * 2.4);
      }
      const s = 1 - Math.sin(stampPulse * Math.PI) * 0.14;
      seal.scale.setScalar(s);
      seal.rotation.set(
        curRx + (blocked ? 0 : Math.sin(t * 0.7) * 0.04),
        curRy + (blocked ? 0 : Math.cos(t * 0.55) * 0.05),
        -0.04
      );
      // Warm backlight pulse intensifies as rim turns grazing to light
      rimMat.emissiveIntensity = 0.28 + 0.24 * Math.min(1, Math.hypot(curRx, curRy) * 1.4);
      renderer.render(scene, camera);
    }

    let contextLost = false;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLost = true;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      sealEl.classList.remove('has-3d-wax');
    }, false);
    canvas.addEventListener('webglcontextrestored', () => {
      contextLost = false;
      sealEl.classList.add('has-3d-wax');
      sync();
    }, false);

    function tick(now) {
      raf = 0;
      if (contextLost || !visible || document.hidden || isDialogOpen()) return;
      const blocked = isMotionBlocked();
      const active = hovering || stampPulse > 0 || Math.hypot(targetRx - curRx, targetRy - curRy) > 0.003;
      const minStep = active ? 0 : 66;
      if (!prev || now - prev >= minStep) {
        const dt = prev ? Math.min(0.08, (now - prev) / 1000) : 0.016;
        prev = now;
        renderOnce(dt);
      }
      if (!blocked && (active || visible)) {
        raf = requestAnimationFrame(tick);
      } else {
        prev = 0;
      }
    }

    function sync() {
      if (!contextLost && visible && !document.hidden && !isDialogOpen()) {
        renderOnce(0);
        if (!isMotionBlocked() && !raf) {
          prev = 0;
          raf = requestAnimationFrame(tick);
        }
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    sealEl.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || isMotionBlocked()) return;
      const r = sealEl.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      const ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
      hovering = true;
      targetRy = nx * 0.55;
      targetRx = ny * 0.42 + 0.12;
      sync();
    }, { passive: true });

    sealEl.addEventListener('pointerleave', () => {
      hovering = false;
      targetRx = 0.18;
      targetRy = -0.22;
      sync();
    });

    function triggerStamp() {
      window.GardenAudio?.play('seal');
      if (isMotionBlocked()) return;
      stampPulse = 1;
      sync();
    }
    sealEl.addEventListener('click', triggerStamp);
    sealEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerStamp();
      }
    });

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }, { threshold: 0.05 }).observe(sealEl);

    document.addEventListener('visibilitychange', sync);
    reducedMotion.addEventListener('change', sync);

    syncFn = sync;
    renderOnce(0);
  }

  window.GardenWaxSeal3D = { init };
  window.GardenWaxSealSync = () => syncFn?.();
})();
