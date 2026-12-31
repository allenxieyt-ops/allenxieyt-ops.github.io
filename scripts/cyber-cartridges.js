/**
 * Neo-Kyoto Cyber Shell — 3D Retro Console & Beveled Game Cartridge Cabinet
 * Implements MengTo/Skills:
 *   - model-retro-consoles (mm-scale deck scaled 0.001, cooling ribs, status LEDs)
 *   - inspect-game-cartridges (120x133mm beveled shells, gold PCB edge contacts metalness 0.85/roughness 0.30, 31 deg FOV 0.4s inspect pickup)
 *   - hover-particle-dissolve (area-weighted triangle sampling, shared erosion brush + spatial noise, exact rest return)
 * Zero-build classic IIFE using local scripts/vendor/three.min.js (Three.js r188).
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }

  const GROUP_ACCENTS = [
    { tag: 'AUDIO-DECK', hex: '#3cf2e6', dark: '#0b1c24' },
    { tag: 'PITCH-TACTICS', hex: '#ffaa2c', dark: '#1e160a' },
    { tag: 'AI-CORE', hex: '#ff3b6b', dark: '#210c14' },
  ];

  // Offline procedural 512x512 cartridge label texture (zero CORS/taint under file://)
  function makeCartridgeLabelTexture(T, item, groupIdx, index) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    const accent = GROUP_ACCENTS[groupIdx % GROUP_ACCENTS.length];

    // Matte dark architectural cardstock base
    g.fillStyle = '#0c1119';
    g.fillRect(0, 0, 512, 512);

    // Subtle diagonal precision lines
    g.strokeStyle = 'rgba(232, 255, 255, 0.045)';
    g.lineWidth = 1;
    for (let x = -512; x < 1024; x += 18) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 512, 512); g.stroke();
    }

    // Header color band
    g.fillStyle = accent.dark;
    g.fillRect(24, 24, 464, 74);
    g.fillStyle = accent.hex;
    g.fillRect(24, 24, 10, 74);
    g.fillRect(24, 96, 464, 2);

    g.fillStyle = accent.hex;
    g.font = '600 22px "JetBrains Mono", monospace';
    g.fillText(`${item.code || ('FIG. 0' + (index + 1))}  //  ${accent.tag}`, 48, 69);

    // Central geometric emblem tailored per cartridge
    g.save();
    g.translate(256, 232);
    g.strokeStyle = accent.hex;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(0, 0, 86, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(232, 255, 255, 0.32)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(0, 0, 62, 0, Math.PI * 2);
    g.stroke();
    // Crosshair + unique polygon
    const sides = 3 + (index % 5);
    g.strokeStyle = '#e8ffff';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2 - Math.PI * 0.5;
      const px = Math.cos(a) * 44;
      const py = Math.sin(a) * 44;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
    g.fillStyle = accent.hex;
    g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fill();
    g.restore();

    // Title & material metadata
    g.fillStyle = '#eef7f6';
    g.font = '600 30px "Inter", "LXGW WenKai", sans-serif';
    const title = (item.name || '').slice(0, 14);
    g.fillText(title, 32, 378);

    g.fillStyle = '#9ab7bd';
    g.font = '400 18px "JetBrains Mono", "Inter", sans-serif';
    g.fillText((item.material || '').slice(0, 26), 32, 416);

    // Bottom barcode & serial footer
    g.fillStyle = 'rgba(60, 242, 230, 0.25)';
    g.fillRect(32, 442, 448, 1);
    for (let i = 0; i < 34; i++) {
      const bw = ((i * 7 + index * 3) % 4) + 1;
      g.fillStyle = i % 5 === 0 ? accent.hex : 'rgba(232, 255, 255, 0.55)';
      g.fillRect(32 + i * 7, 456, bw, 28);
    }
    g.fillStyle = '#7fa0a9';
    g.font = '500 15px "JetBrains Mono", monospace';
    g.fillText(`XINGSU-ROM · 0${index + 1}`, 308, 476);

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // Area-weighted surface particle sampler for hover-particle-dissolve
  function buildDissolveParticles(T, mesh, count) {
    const geom = mesh.geometry;
    const posAttr = geom.getAttribute('position');
    const normAttr = geom.getAttribute('normal');
    const indexAttr = geom.getIndex();
    const triCount = indexAttr ? (indexAttr.count / 3) : (posAttr.count / 3);
    const cdf = new Float32Array(triCount);
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    const ab = new T.Vector3(), ac = new T.Vector3(), cross = new T.Vector3();

    let totalArea = 0;
    for (let i = 0; i < triCount; i++) {
      const i0 = indexAttr ? indexAttr.getX(i * 3) : i * 3;
      const i1 = indexAttr ? indexAttr.getX(i * 3 + 1) : i * 3 + 1;
      const i2 = indexAttr ? indexAttr.getX(i * 3 + 2) : i * 3 + 2;
      a.fromBufferAttribute(posAttr, i0);
      b.fromBufferAttribute(posAttr, i1);
      c.fromBufferAttribute(posAttr, i2);
      ab.subVectors(b, a);
      ac.subVectors(c, a);
      totalArea += cross.crossVectors(ab, ac).length() * 0.5;
      cdf[i] = totalArea;
    }

    const restPos = new Float32Array(count * 3);
    const restNorm = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const n0 = new T.Vector3(), n1 = new T.Vector3(), n2 = new T.Vector3();
    let s = 13379;
    const rand = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };

    for (let p = 0; p < count; p++) {
      const target = rand() * totalArea;
      let lo = 0, hi = triCount - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cdf[mid] < target) lo = mid + 1; else hi = mid;
      }
      const i0 = indexAttr ? indexAttr.getX(lo * 3) : lo * 3;
      const i1 = indexAttr ? indexAttr.getX(lo * 3 + 1) : lo * 3 + 1;
      const i2 = indexAttr ? indexAttr.getX(lo * 3 + 2) : lo * 3 + 2;
      const u = Math.sqrt(rand());
      const v = rand();
      const w0 = 1 - u, w1 = u * (1 - v), w2 = u * v;
      a.fromBufferAttribute(posAttr, i0);
      b.fromBufferAttribute(posAttr, i1);
      c.fromBufferAttribute(posAttr, i2);
      const o = p * 3;
      restPos[o] = a.x * w0 + b.x * w1 + c.x * w2;
      restPos[o + 1] = a.y * w0 + b.y * w1 + c.y * w2;
      restPos[o + 2] = a.z * w0 + b.z * w1 + c.z * w2;
      if (normAttr) {
        n0.fromBufferAttribute(normAttr, i0);
        n1.fromBufferAttribute(normAttr, i1);
        n2.fromBufferAttribute(normAttr, i2);
        n0.multiplyScalar(w0).addScaledVector(n1, w1).addScaledVector(n2, w2).normalize();
        restNorm[o] = n0.x; restNorm[o + 1] = n0.y; restNorm[o + 2] = n0.z;
      } else {
        restNorm[o + 2] = 1;
      }
      seeds[p] = rand();
    }

    const pGeo = new T.BufferGeometry();
    pGeo.setAttribute('position', new T.BufferAttribute(restPos, 3));
    pGeo.setAttribute('aNormal', new T.BufferAttribute(restNorm, 3));
    pGeo.setAttribute('aSeed', new T.BufferAttribute(seeds, 1));
    return pGeo;
  }

  function create(canvas, opts) {
    const T = window.THREE;
    if (!canvas || !T) return null;
    const o = opts || {};
    const groups = o.groups || [];
    const flatItems = [];
    groups.forEach((grp, gIdx) => {
      (grp.items || []).forEach((item) => flatItems.push({ item, gIdx, category: grp.category }));
    });

    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return null;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const scene = new T.Scene();
    // 31 deg vertical FOV per MengTo inspect-game-cartridges
    const camera = new T.PerspectiveCamera(31, 1, 0.05, 30);
    camera.position.set(0, 0.34, 1.38);
    camera.lookAt(0, 0.04, 0);

    // Calibrated lighting: cool cyan window key + warm amber rim + bottom-front fill so beveled casings & gold contacts glint crisply
    const keyLight = new T.DirectionalLight(0xc2f9fa, 2.75);
    keyLight.position.set(-1.6, 2.2, 2.2);
    scene.add(keyLight);
    const rimLight = new T.DirectionalLight(0xffbe5c, 1.85);
    rimLight.position.set(1.8, 1.2, -1.2);
    scene.add(rimLight);
    const fillLight = new T.DirectionalLight(0x7be8f0, 1.25);
    fillLight.position.set(0.6, -0.7, 2.1);
    scene.add(fillLight);
    scene.add(new T.HemisphereLight(0x72b4d0, 0x182538, 1.05));

    // Subtle dark brushed workbench plinth
    const plinth = new T.Mesh(
      new T.BoxGeometry(1.18, 0.02, 0.62),
      new T.MeshStandardMaterial({ color: 0x141d2b, roughness: 0.42, metalness: 0.48 })
    );
    plinth.position.set(0, -0.095, -0.05);
    scene.add(plinth);

    // Retro Cyber Console Deck (mm-scale scaled by 0.001) positioned rear-center
    const consoleGrp = new T.Group();
    consoleGrp.scale.setScalar(0.001);
    consoleGrp.position.set(0, -0.085, -0.22);
    const shellDark = new T.MeshStandardMaterial({ color: 0x223042, roughness: 0.42, metalness: 0.45 });
    const shellTop = new T.MeshStandardMaterial({ color: 0x2d3f54, roughness: 0.34, metalness: 0.50 });
    const ledCyan = new T.MeshBasicMaterial({ color: 0x3cf2e6 });
    const ledAmber = new T.MeshBasicMaterial({ color: 0xffaa2c });

    const baseTray = new T.Mesh(new T.BoxGeometry(240, 26, 168), shellDark);
    baseTray.position.y = 13;
    consoleGrp.add(baseTray);
    const topDeck = new T.Mesh(new T.BoxGeometry(224, 24, 152), shellTop);
    topDeck.position.set(0, 36, -4);
    consoleGrp.add(topDeck);
    // Crisp technical edge wire along console top deck for silhouette clarity
    const deckWire = new T.LineSegments(
      new T.EdgesGeometry(new T.BoxGeometry(226, 25, 154)),
      new T.LineBasicMaterial({ color: 0x3cf2e6, transparent: true, opacity: 0.28 })
    );
    deckWire.position.set(0, 36, -4);
    consoleGrp.add(deckWire);
    // Raised cartridge bay collar
    const bayCollar = new T.Mesh(new T.BoxGeometry(132, 12, 34), shellDark);
    bayCollar.position.set(0, 52, -24);
    consoleGrp.add(bayCollar);
    // Cooling ribs
    for (let r = 0; r < 7; r++) {
      const rib = new T.Mesh(new T.BoxGeometry(4, 3, 56), shellDark);
      rib.position.set(-88 + r * 9, 49, 26);
      consoleGrp.add(rib);
    }
    // Status LEDs
    const led1 = new T.Mesh(new T.BoxGeometry(14, 3, 4), ledCyan);
    led1.position.set(84, 38, 72);
    consoleGrp.add(led1);
    const led2 = new T.Mesh(new T.BoxGeometry(8, 3, 4), ledAmber);
    led2.position.set(66, 38, 72);
    consoleGrp.add(led2);
    scene.add(consoleGrp);

    // Shared Cartridge Beveled Geometry (120 x 133 mm with 0.7 mm bevel, scaled 0.001)
    const cartShape = new T.Shape();
    const cw = 120, ch = 133;
    cartShape.moveTo(-cw / 2, -ch / 2);
    cartShape.lineTo(cw / 2, -ch / 2);
    cartShape.lineTo(cw / 2, ch / 2 - 8);
    cartShape.lineTo(cw / 2 - 8, ch / 2);
    cartShape.lineTo(-cw / 2 + 8, ch / 2);
    cartShape.lineTo(-cw / 2, ch / 2 - 8);
    cartShape.closePath();

    const bodyGeo = new T.ExtrudeGeometry(cartShape, {
      depth: 13.4,
      bevelEnabled: true,
      bevelThickness: 0.7,
      bevelSize: 0.7,
      bevelSegments: 2,
    });
    bodyGeo.center();

    const pcbGeo = new T.BoxGeometry(96, 18, 4.4);
    const pinGeo = new T.BoxGeometry(3.6, 12, 5.6);
    const labelGeo = new T.PlaneGeometry(98, 98);
    const pcbMat = new T.MeshStandardMaterial({ color: 0x123c34, roughness: 0.45, metalness: 0.22 });
    const goldMat = new T.MeshStandardMaterial({ color: 0xf5c84c, emissive: 0x3b2606, emissiveIntensity: 0.35, metalness: 0.85, roughness: 0.26 });

    // Shared dissolve uniforms for inspected cartridge (hover-particle-dissolve)
    const dissolveUniforms = {
      uBrush: { value: new T.Vector3(0, 0, 0) },
      uExposure: { value: 0.0 },
      uRadius: { value: 46.0 },
      uTime: { value: 0.0 },
    };

    const cartridges = [];
    const pickables = [];
    const disposableTextures = [];

    flatItems.forEach((entry, idx) => {
      const grp = new T.Group();
      grp.scale.setScalar(0.001);

      const casingMat = new T.MeshStandardMaterial({
        color: idx % 3 === 0 ? 0x26384c : idx % 3 === 1 ? 0x2b3648 : 0x213244,
        roughness: 0.36,
        metalness: 0.42,
      });

      const shellMesh = new T.Mesh(bodyGeo, casingMat);
      shellMesh.userData.cartIndex = idx;
      grp.add(shellMesh);
      pickables.push(shellMesh);

      // Visible lower connector tongue + 14 gold PCB edge pins glinting beneath the bezel
      const pcb = new T.Mesh(pcbGeo, pcbMat);
      pcb.position.set(0, -ch / 2 - 4, 2.6);
      grp.add(pcb);
      for (let p = 0; p < 14; p++) {
        const pin = new T.Mesh(pinGeo, goldMat);
        pin.position.set(-39 + p * 6, -ch / 2 - 5, 3.8);
        grp.add(pin);
      }

      // Matte printed label inset with hairline margin
      const tex = makeCartridgeLabelTexture(T, entry.item, entry.gIdx, idx);
      disposableTextures.push(tex);
      const labelMat = new T.MeshStandardMaterial({ map: tex, roughness: 0.68, metalness: 0.04 });
      const label = new T.Mesh(labelGeo, labelMat);
      label.position.set(0, 7, 7.6);
      label.userData.cartIndex = idx;
      grp.add(label);
      pickables.push(label);

      // Arrange 9 cartridges in a clean 2-row arc on the workbench
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      const countInRow = row === 0 ? 5 : Math.max(1, flatItems.length - 5);
      const xSpread = row === 0 ? 0.195 : 0.21;
      const restPos = new T.Vector3(
        (col - (countInRow - 1) * 0.5) * xSpread,
        row === 0 ? -0.015 : 0.015,
        row === 0 ? 0.12 : -0.04
      );
      const restRot = new T.Euler(-0.18, (col - (countInRow - 1) * 0.5) * -0.14, 0);
      grp.position.copy(restPos);
      grp.rotation.copy(restRot);
      scene.add(grp);

      cartridges.push({
        idx,
        entry,
        grp,
        shellMesh,
        casingMat,
        labelMat,
        restPos,
        restRot,
      });
    });

    // Dedicated particle dissolve overlay attached to whichever cartridge is inspected
    const dissolveGeo = buildDissolveParticles(T, new T.Mesh(bodyGeo), 5600);
    const dissolveMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        uBrush: dissolveUniforms.uBrush,
        uExposure: dissolveUniforms.uExposure,
        uRadius: dissolveUniforms.uRadius,
        uTime: dissolveUniforms.uTime,
      },
      vertexShader: `
        attribute vec3 aNormal;
        attribute float aSeed;
        uniform vec3 uBrush;
        uniform float uExposure;
        uniform float uRadius;
        uniform float uTime;
        varying float vAlpha;
        varying float vSeed;
        void main() {
          float n = sin(position.x * 0.09 + position.y * 0.07) * 8.0 + cos(position.z * 0.18) * 4.0;
          float d = distance(position, uBrush) + n;
          float band = 1.0 - smoothstep(uRadius * 0.35, uRadius * 1.15, d);
          float tier = aSeed < 0.65 ? 10.0 : (aSeed < 0.91 ? 26.0 : 54.0);
          vec3 drift = aNormal * (tier * band * uExposure);
          drift.y += (aSeed - 0.3) * 18.0 * band * uExposure;
          drift.x += sin(uTime * 2.4 + aSeed * 19.0) * 6.0 * band * uExposure;
          vec3 p = position + drift;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (2.4 + aSeed * 2.4) * (1.0 / max(0.35, -mv.z));
          gl_Position = projectionMatrix * mv;
          vAlpha = band * uExposure;
          vSeed = aSeed;
        }
      `,
      fragmentShader: `
        precision highp float;
        varying float vAlpha;
        varying float vSeed;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.05, length(uv)) * vAlpha;
          if (a < 0.015) discard;
          vec3 col = vSeed > 0.78 ? vec3(1.0, 0.67, 0.17) : mix(vec3(0.24, 0.95, 0.90), vec3(0.91, 1.0, 1.0), vSeed);
          gl_FragColor = vec4(col, clamp(a * 0.92, 0.0, 1.0));
        }
      `,
    });
    const dissolvePoints = new T.Points(dissolveGeo, dissolveMat);
    dissolvePoints.visible = false;

    const raycaster = new T.Raycaster();
    const pointerNdc = new T.Vector2();
    const inspectPos = new T.Vector3(0, 0.18, 0.78);
    let selectedIdx = -1;
    let inspectYaw = 0, inspectPitch = 0;
    let dragging = false, dragMoved = false;
    let downX = 0, downY = 0;
    let dissolveDemo = false;
    let hoverOnInspected = false;
    let brushTarget = new T.Vector3(0, 12, 7);
    let active = false;
    let raf = 0;
    let lastTs = 0;

    function attachDissolve(idx) {
      if (dissolvePoints.parent) dissolvePoints.parent.remove(dissolvePoints);
      if (idx >= 0 && cartridges[idx]) {
        cartridges[idx].grp.add(dissolvePoints);
        dissolvePoints.visible = true;
      } else {
        dissolvePoints.visible = false;
      }
    }

    function selectIndex(idx) {
      const next = (idx >= 0 && idx < cartridges.length) ? idx : -1;
      selectedIdx = next;
      // Subtle 3/4 hero angle on pickup so beveled thickness & gold PCB contacts glint immediately
      inspectYaw = next >= 0 ? -0.24 : 0;
      inspectPitch = next >= 0 ? -0.14 : 0;
      dissolveDemo = false;
      attachDissolve(selectedIdx);
      if (typeof o.onSelect === 'function') o.onSelect(selectedIdx, selectedIdx >= 0 ? cartridges[selectedIdx].entry : null);
      if (active && !raf) raf = requestAnimationFrame(tick);
    }

    function resize() {
      const w = Math.max(1, canvas.clientWidth || 640);
      const h = Math.max(1, canvas.clientHeight || 460);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    function tick(now) {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - (lastTs || now)) * 0.001));
      lastTs = now;
      const blocked = isMotionBlocked();
      const kPos = blocked ? 1 : 1 - Math.exp(-9.5 * dt); // ~0.4s crisp inspect pickup

      for (let i = 0; i < cartridges.length; i++) {
        const c = cartridges[i];
        const isSel = i === selectedIdx;
        const tPos = isSel ? inspectPos : c.restPos;
        c.grp.position.lerp(tPos, kPos);
        const tx = isSel ? inspectPitch : c.restRot.x;
        const ty = isSel ? inspectYaw : c.restRot.y;
        const tz = isSel ? 0 : c.restRot.z;
        c.grp.rotation.x += (tx - c.grp.rotation.x) * kPos;
        c.grp.rotation.y += (ty - c.grp.rotation.y) * kPos;
        c.grp.rotation.z += (tz - c.grp.rotation.z) * kPos;
        const sTarget = isSel ? 0.00152 : 0.001;
        const sCur = c.grp.scale.x + (sTarget - c.grp.scale.x) * kPos;
        c.grp.scale.setScalar(sCur);
      }

      // Smooth dissolve exposure (rise 7.5/s, fall 3.5/s per MengTo hover-particle-dissolve)
      const wantDissolve = !blocked && selectedIdx >= 0 && (hoverOnInspected || dissolveDemo);
      const targetExp = wantDissolve ? 1.0 : 0.0;
      const rate = targetExp > dissolveUniforms.uExposure.value ? 7.5 : 3.5;
      dissolveUniforms.uExposure.value += (targetExp - dissolveUniforms.uExposure.value) * (1 - Math.exp(-rate * dt));
      if (dissolveDemo) {
        const t = now * 0.0016;
        brushTarget.set(Math.sin(t) * 42, Math.cos(t * 1.3) * 44, 7);
      }
      dissolveUniforms.uBrush.value.lerp(brushTarget, 1 - Math.exp(-16 * dt));
      dissolveUniforms.uTime.value = now * 0.001;

      renderer.render(scene, camera);
      if (active && !document.hidden && !blocked) {
        raf = requestAnimationFrame(tick);
      }
    }

    function setNdc(e) {
      const r = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      pointerNdc.y = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
    }

    function onDown(e) {
      if (e.button !== 0) return;
      dragging = true;
      dragMoved = false;
      downX = e.clientX;
      downY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    }

    function onMove(e) {
      setNdc(e);
      if (dragging && selectedIdx >= 0) {
        const dx = e.clientX - downX;
        const dy = e.clientY - downY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMoved = true;
        downX = e.clientX; downY = e.clientY;
        inspectYaw += dx * 0.012;
        inspectPitch = Math.max(-0.9, Math.min(0.9, inspectPitch + dy * 0.01));
        if (active && !raf) raf = requestAnimationFrame(tick);
        return;
      }
      if (selectedIdx >= 0 && !isMotionBlocked()) {
        raycaster.setFromCamera(pointerNdc, camera);
        const sel = cartridges[selectedIdx];
        const hits = raycaster.intersectObject(sel.shellMesh, false);
        hoverOnInspected = hits.length > 0;
        if (hoverOnInspected) {
          brushTarget.copy(sel.grp.worldToLocal(hits[0].point.clone()));
        }
      } else {
        hoverOnInspected = false;
      }
    }

    function onUp(e) {
      const wasClick = dragging && !dragMoved;
      dragging = false;
      if (!wasClick) return;
      setNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length) {
        const hitIdx = hits[0].object.userData.cartIndex;
        if (hitIdx !== selectedIdx) selectIndex(hitIdx);
      } else if (selectedIdx >= 0) {
        selectIndex(-1);
      }
    }

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', () => { hoverOnInspected = false; });
    window.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver(() => { resize(); renderer.render(scene, camera); });
    ro.observe(canvas);
    resize();

    return {
      selectIndex,
      releaseInspect: () => selectIndex(-1),
      toggleDissolveDemo() {
        if (selectedIdx < 0) selectIndex(0);
        dissolveDemo = !dissolveDemo;
        if (active && !raf) raf = requestAnimationFrame(tick);
        return dissolveDemo;
      },
      resetView() {
        inspectYaw = 0; inspectPitch = 0; dissolveDemo = false;
        if (active && !raf) raf = requestAnimationFrame(tick);
      },
      resume() {
        active = true;
        lastTs = performance.now();
        resize();
        renderer.render(scene, camera);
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
        bodyGeo.dispose(); pcbGeo.dispose(); pinGeo.dispose(); labelGeo.dispose();
        pcbMat.dispose(); goldMat.dispose();
        dissolveGeo.dispose(); dissolveMat.dispose();
        disposableTextures.forEach((t) => t.dispose());
        cartridges.forEach((c) => { c.casingMat.dispose(); c.labelMat.dispose(); });
        renderer.dispose();
      },
    };
  }

  window.CyberCartridges = { create };
})();
