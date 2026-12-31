/**
 * Neo-Kyoto Cyber Shell — 3D Particle Knowledge Globe + Spatial AR Readouts
 * Implements MengTo/Skills:
 *   - globe-particles (2600 white-hot core + 1300 tilted electric-cyan orbital ring)
 *   - design-spatial-ar-readouts (world-space -> camera NDC -> CSS viewport markers)
 * Zero-build classic IIFE using local scripts/vendor/three.min.js (Three.js r188).
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }

  const GLOBE_VS = `
    attribute float a_size;
    attribute float a_layer;
    uniform float u_time;
    uniform float u_pointSize;
    varying float v_layer;
    varying float v_depth;
    varying float v_falloff;
    void main() {
      vec3 pos = position;
      float breathe = 1.0 + sin(u_time * 0.65 + a_layer * 4.0) * 0.012;
      pos *= breathe;
      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = u_pointSize * a_size * (1.0 / max(0.22, -mvPosition.z));
      gl_Position = projectionMatrix * mvPosition;
      v_layer = a_layer;
      v_depth = smoothstep(-1.9, 1.9, pos.z);
      v_falloff = smoothstep(2.45, 0.25, length(pos));
    }
  `;

  const GLOBE_FS = `
    precision highp float;
    uniform vec3 u_coreColor;
    uniform vec3 u_accentColor;
    varying float v_layer;
    varying float v_depth;
    varying float v_falloff;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float d = length(uv);
      float alpha = smoothstep(0.5, 0.0, d);
      alpha *= alpha;
      if (alpha < 0.01) discard;
      vec3 color = mix(u_coreColor, u_accentColor, smoothstep(0.35, 1.0, v_layer));
      color += vec3(1.0) * v_depth * 0.08;
      color = mix(color * 0.42, color, clamp(v_falloff + v_layer * 0.28, 0.0, 1.0));
      alpha *= mix(0.52, 1.0, clamp(v_falloff + v_layer * 0.24, 0.0, 1.0));
      gl_FragColor = vec4(color, alpha);
    }
  `;

  function buildGlobeGeometry(T, sphereCount, ringCount, radius, ringRadius) {
    const total = sphereCount + ringCount;
    const positions = new Float32Array(total * 3);
    const sizes = new Float32Array(total);
    const layers = new Float32Array(total);

    // Deterministic LCG for crisp repeatable aesthetic
    let seed = 42197;
    const rand = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < sphereCount; i++) {
      const z = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const r = radius * (0.58 + Math.pow(rand(), 0.42) * 0.42);
      const root = Math.sqrt(Math.max(0, 1 - z * z));
      const idx = i * 3;
      positions[idx] = Math.cos(theta) * root * r;
      positions[idx + 1] = Math.sin(theta) * root * r;
      positions[idx + 2] = z * r;
      sizes[i] = 0.72 + rand() * 0.72;
      layers[i] = rand() * 0.28;
    }

    const ringThickness = 0.14;
    for (let i = 0; i < ringCount; i++) {
      const ptIdx = sphereCount + i;
      const angle = rand() * Math.PI * 2;
      const r = ringRadius + (rand() - 0.5) * ringThickness;
      const y = (rand() - 0.5) * ringThickness * 0.55;
      const idx = ptIdx * 3;
      positions[idx] = Math.cos(angle) * r;
      positions[idx + 1] = y;
      positions[idx + 2] = Math.sin(angle) * r;
      sizes[ptIdx] = 0.62 + rand() * 0.58;
      layers[ptIdx] = 0.72 + rand() * 0.28;
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(positions, 3));
    geo.setAttribute('a_size', new T.BufferAttribute(sizes, 1));
    geo.setAttribute('a_layer', new T.BufferAttribute(layers, 1));
    return geo;
  }

  function create(canvas, arLayer, opts) {
    const T = window.THREE;
    if (!canvas || !T) return null;
    const o = opts || {};
    const notes = o.notes || [];
    const stations = o.stations || [];

    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return null;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(38, 1, 0.1, 60);
    camera.position.set(0, 0.15, 6.45);
    camera.lookAt(0, 0, 0);

    const globeGroup = new T.Group();
    globeGroup.rotation.x = -0.34;
    globeGroup.rotation.z = 0.18;
    scene.add(globeGroup);

    const radius = 1.38;
    const ringRadius = 2.08;
    const geo = buildGlobeGeometry(T, 2600, 1300, radius, ringRadius);
    const mat = new T.ShaderMaterial({
      vertexShader: GLOBE_VS,
      fragmentShader: GLOBE_FS,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        u_time: { value: 0 },
        u_pointSize: { value: 20 },
        u_coreColor: { value: new T.Color(0xe8ffff) },
        u_accentColor: { value: new T.Color(0x3cf2e6) },
      },
    });
    const points = new T.Points(geo, mat);
    globeGroup.add(points);

    // Subtle lat/lon technical wireframe inside sphere
    const meridGeo = new T.EdgesGeometry(new T.SphereGeometry(radius * 0.99, 12, 8));
    const meridMat = new T.LineBasicMaterial({ color: 0x3cf2e6, transparent: true, opacity: 0.08 });
    globeGroup.add(new T.LineSegments(meridGeo, meridMat));

    // Place 9 essay nodes on Fibonacci lattice + link arcs
    const nodeGeo = new T.SphereGeometry(0.044, 12, 12);
    const stationGeo = new T.OctahedronGeometry(0.068, 0);
    const anchors = [];
    const nodePosById = new Map();
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    notes.forEach((note, idx) => {
      const y = 1 - ((idx + 0.5) / Math.max(1, notes.length)) * 1.6 - 0.18;
      const rPlane = Math.sqrt(Math.max(0.05, 1 - y * y));
      const theta = goldenAngle * idx * 1.85;
      const pos = new T.Vector3(
        Math.cos(theta) * rPlane * (radius + 0.08),
        y * (radius + 0.08),
        Math.sin(theta) * rPlane * (radius + 0.08)
      );
      nodePosById.set(note.id, pos);
      const isEvergreen = note.stage === 'evergreen';
      const nMat = new T.MeshBasicMaterial({ color: isEvergreen ? 0x3cf2e6 : note.stage === 'bud' ? 0xffaa2c : 0xe8ffff });
      const mesh = new T.Mesh(nodeGeo, nMat);
      mesh.position.copy(pos);
      globeGroup.add(mesh);
      anchors.push({
        kind: 'note',
        id: note.id,
        label: note.shortTitle || note.title.slice(0, 8),
        code: `LOG-0${idx + 1}`,
        mesh,
        mat: nMat,
        localPos: pos.clone(),
        el: null,
      });
    });

    // Place 3 year orbital stations along the outer ring
    stations.forEach((st, idx) => {
      const angle = (idx / Math.max(1, stations.length)) * Math.PI * 2 + 0.45;
      const pos = new T.Vector3(Math.cos(angle) * ringRadius, 0.04, Math.sin(angle) * ringRadius);
      const sMat = new T.MeshBasicMaterial({ color: 0xff3b6b });
      const mesh = new T.Mesh(stationGeo, sMat);
      mesh.position.copy(pos);
      globeGroup.add(mesh);
      anchors.push({
        kind: 'station',
        id: String(idx),
        year: st.year,
        label: `${st.year} · ${String(st.title || '').split(/[、，,]/)[0].slice(0, 6)}`,
        code: `STA-0${idx + 1}`,
        angle,
        mesh,
        mat: sMat,
        localPos: pos.clone(),
        el: null,
      });
    });

    // Build curved link arcs between linked essays
    const arcPts = [];
    const seenPairs = new Set();
    notes.forEach((note) => {
      const pA = nodePosById.get(note.id);
      if (!pA || !Array.isArray(note.links)) return;
      note.links.forEach((targetId) => {
        const key = [note.id, targetId].sort().join('|');
        if (seenPairs.has(key)) return;
        seenPairs.add(key);
        const pB = nodePosById.get(targetId);
        if (!pB) return;
        const mid = pA.clone().add(pB).multiplyScalar(0.5).normalize().multiplyScalar(radius + 0.34);
        const curve = new T.QuadraticBezierCurve3(pA, mid, pB);
        const pts = curve.getPoints(16);
        for (let i = 0; i < pts.length - 1; i++) {
          arcPts.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
        }
      });
    });
    const arcGeo = new T.BufferGeometry();
    arcGeo.setAttribute('position', new T.Float32BufferAttribute(arcPts, 3));
    const arcMat = new T.LineBasicMaterial({ color: 0x3cf2e6, transparent: true, opacity: 0.32 });
    globeGroup.add(new T.LineSegments(arcGeo, arcMat));

    // Build DOM AR readout pills inside arLayer (MengTo design-spatial-ar-readouts)
    if (arLayer) {
      arLayer.innerHTML = '';
      anchors.forEach((a) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cyber-ar-node is-${a.kind}`;
        btn.dataset.arId = a.id;
        btn.innerHTML = `<span class="cyber-ar-dot" aria-hidden="true"></span><span class="cyber-ar-code">${a.code}</span><span class="cyber-ar-label">${a.label}</span>`;
        btn.addEventListener('click', () => {
          if (a.kind === 'note' && typeof o.onSelectNote === 'function') o.onSelectNote(a.id);
          else if (a.kind === 'station' && typeof o.onSelectStation === 'function') o.onSelectStation(Number(a.id));
        });
        arLayer.appendChild(btn);
        a.el = btn;
      });
    }

    let width = 640, height = 500;
    let active = false;
    let raf = 0;
    let rotY = 0.25;
    let targetRotY = null;
    let tiltX = -0.34;
    let dragging = false;
    let lastX = 0, lastY = 0;
    let velY = 0;
    let highlightedId = '';
    const tmpWorld = new T.Vector3();
    const tmpEye = new T.Vector3();
    const tmpNdc = new T.Vector3();

    function resize() {
      width = Math.max(1, canvas.clientWidth || 640);
      height = Math.max(1, canvas.clientHeight || 500);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function updateARReadouts() {
      if (!arLayer) return;
      camera.updateMatrixWorld();
      globeGroup.updateMatrixWorld(true);
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        if (!a.el) continue;
        tmpWorld.copy(a.localPos).applyMatrix4(globeGroup.matrixWorld);
        tmpEye.copy(tmpWorld).applyMatrix4(camera.matrixWorldInverse);
        tmpNdc.copy(tmpWorld).project(camera);

        const inFrustum = tmpEye.z < 0 && Math.abs(tmpNdc.x) <= 0.96 && Math.abs(tmpNdc.y) <= 0.94 && tmpNdc.z <= 1;
        if (!inFrustum) {
          a.el.style.opacity = '0';
          a.el.style.pointerEvents = 'none';
          continue;
        }
        const sx = (tmpNdc.x * 0.5 + 0.5) * width;
        const sy = (0.5 - tmpNdc.y * 0.5) * height;
        // Front hemisphere crisp & interactive; hide rear-hemisphere text to avoid clutter over dense particles
        const frontness = Math.max(0, Math.min(1, (-tmpEye.z - 4.2) / 3.4));
        const isFront = tmpWorld.z > 0.08;
        const isHighlighted = a.id === highlightedId;
        if (!isFront && !isHighlighted) {
          a.el.style.opacity = '0';
          a.el.style.pointerEvents = 'none';
          continue;
        }
        const op = isHighlighted ? 1 : 0.94;
        const clampedX = Math.max(82, Math.min(width - 108, sx));
        const clampedY = Math.max(26, Math.min(height - 30, sy));
        a.el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -50%)`;
        a.el.style.opacity = op.toFixed(2);
        a.el.style.pointerEvents = 'auto';
        a.el.style.zIndex = String(isHighlighted ? 20 : Math.round(10 * (1 - frontness)));
        a.el.classList.toggle('is-active', isHighlighted);
      }
    }

    let lastTs = 0;
    function tick(now) {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - (lastTs || now)) * 0.001));
      lastTs = now;
      mat.uniforms.u_time.value = isMotionBlocked() ? 1.2 : now * 0.001;

      if (targetRotY !== null) {
        const diff = targetRotY - rotY;
        rotY += diff * (isMotionBlocked() ? 1 : Math.min(1, dt * 5.2));
        if (Math.abs(diff) < 0.004) targetRotY = null;
      } else if (!dragging && !isMotionBlocked()) {
        rotY += (0.11 + velY) * dt;
        velY *= Math.exp(-3.8 * dt);
      }

      globeGroup.rotation.y = rotY;
      globeGroup.rotation.x = tiltX;
      renderer.render(scene, camera);
      updateARReadouts();

      if (active && !document.hidden && (!isMotionBlocked() || dragging || targetRotY !== null)) {
        raf = requestAnimationFrame(tick);
      }
    }

    function onDown(e) {
      if (e.button !== 0) return;
      dragging = true;
      targetRotY = null;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
      if (active && !raf) raf = requestAnimationFrame(tick);
    }
    function onMove(e) {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotY += dx * 0.0075;
      velY = dx * 0.14;
      tiltX = Math.max(-0.85, Math.min(0.45, tiltX + dy * 0.005));
      if (active && !raf) raf = requestAnimationFrame(tick);
    }
    function onUp() { dragging = false; }

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver(() => {
      resize();
      renderer.render(scene, camera);
      updateARReadouts();
    });
    ro.observe(canvas);
    resize();

    return {
      focusStation(idx) {
        const st = anchors.find((a) => a.kind === 'station' && Number(a.id) === idx);
        if (st) {
          highlightedId = String(idx);
          targetRotY = -st.angle + Math.PI * 0.5;
          if (active && !raf) raf = requestAnimationFrame(tick);
        }
      },
      highlightNote(id) {
        highlightedId = id || '';
        const a = anchors.find((x) => x.kind === 'note' && x.id === id);
        if (a) {
          targetRotY = -Math.atan2(a.localPos.x, a.localPos.z);
        }
        if (active && !raf) raf = requestAnimationFrame(tick);
      },
      resume() {
        active = true;
        lastTs = performance.now();
        resize();
        renderer.render(scene, camera);
        updateARReadouts();
        if (!isMotionBlocked() && !raf) raf = requestAnimationFrame(tick);
      },
      pause() {
        active = false;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      },
      dispose() {
        this.pause();
        ro.disconnect();
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        geo.dispose(); mat.dispose();
        meridGeo.dispose(); meridMat.dispose();
        nodeGeo.dispose(); stationGeo.dispose();
        arcGeo.dispose(); arcMat.dispose();
        anchors.forEach((a) => a.mat.dispose());
        renderer.dispose();
      },
    };
  }

  window.CyberGlobe = { create };
})();
