/**
 * Unified Lazy-Loaded Three.js Creative Lab (Single Shared WebGLRenderer)
 * Hosts three high-craft 3D exhibits inside .lab-stage without duplicating WebGL contexts:
 *   - 'inspect' : 3D Orbit & Inspect (Kibori lift-to-hand) + Hover Particle Dissolve (Saltmere 14k grains)
 *   - 'paper'   : 3D Kyoto Kozo Washi Paper (4-layer thickness, torn deckle fray, backlit bamboo shadow)
 *   - 'flora'   : 3D Forest-Floor Botanical Fern Specimen + Perching/Startled 3D Butterfly
 */
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }
  function isDialogOpen() {
    return !!document.querySelector('dialog[open]');
  }

  // Procedural Kyoto charred cedar wood texture (growth rings + fine pores, zero external assets)
  function makeWoodTexture(T) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#2d2218';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x += 2) {
        const ring = Math.sin(x * 0.08 + Math.sin(y * 0.015) * 4.5 + Math.cos(x * 0.02 + y * 0.01) * 2.2);
        const pore = Math.sin(y * 0.65 + x * 0.05) * 0.12;
        const v = 0.5 + 0.5 * ring + pore;
        const r = Math.round(34 + v * 36);
        const gr = Math.round(24 + v * 25);
        const b = Math.round(17 + v * 16);
        g.fillStyle = `rgb(${r},${gr},${b})`;
        g.fillRect(x, y, 2, 1);
      }
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    return tex;
  }

  // Sample triangle-area-weighted surface points for Saltmere hover particle dissolve
  function sampleMeshSurface(T, meshes, totalCount) {
    const tris = [];
    let totalArea = 0;
    const vA = new T.Vector3(), vB = new T.Vector3(), vC = new T.Vector3();
    const nA = new T.Vector3(), nB = new T.Vector3(), nC = new T.Vector3();
    const e1 = new T.Vector3(), e2 = new T.Vector3(), cross = new T.Vector3();

    for (const mesh of meshes) {
      mesh.updateMatrix();
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      const nor = geo.attributes.normal;
      const idx = geo.index;
      const color = new T.Color(mesh.material.color || 0xceb27d);
      const triCount = idx ? idx.count / 3 : pos.count / 3;
      const normalMat = new T.Matrix3().getNormalMatrix(mesh.matrix);

      for (let t = 0; t < triCount; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3;
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        vA.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrix);
        vB.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrix);
        vC.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrix);
        e1.subVectors(vB, vA);
        e2.subVectors(vC, vA);
        const area = cross.crossVectors(e1, e2).length() * 0.5;
        if (area <= 1e-6) continue;
        totalArea += area;
        nA.fromBufferAttribute(nor, i0).applyMatrix3(normalMat).normalize();
        nB.fromBufferAttribute(nor, i1).applyMatrix3(normalMat).normalize();
        nC.fromBufferAttribute(nor, i2).applyMatrix3(normalMat).normalize();
        tris.push({
          cdf: totalArea,
          ax: vA.x, ay: vA.y, az: vA.z,
          bx: vB.x, by: vB.y, bz: vB.z,
          cx: vC.x, cy: vC.y, cz: vC.z,
          nax: nA.x, nay: nA.y, naz: nA.z,
          nbx: nB.x, nby: nB.y, nbz: nB.z,
          ncx: nC.x, ncy: nC.y, ncz: nC.z,
          r: color.r, g: color.g, b: color.b,
        });
      }
    }

    let seed = 49157;
    const rand = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const positions = new Float32Array(totalCount * 3);
    const normals = new Float32Array(totalCount * 3);
    const seeds = new Float32Array(totalCount);
    const colors = new Float32Array(totalCount * 3);

    for (let i = 0; i < totalCount; i++) {
      const target = rand() * totalArea;
      let lo = 0, hi = tris.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (tris[mid].cdf < target) lo = mid + 1;
        else hi = mid;
      }
      const tr = tris[lo];
      const u = Math.sqrt(rand());
      const v = rand();
      const w0 = 1 - u, w1 = u * (1 - v), w2 = u * v;
      positions[i * 3] = tr.ax * w0 + tr.bx * w1 + tr.cx * w2;
      positions[i * 3 + 1] = tr.ay * w0 + tr.by * w1 + tr.cy * w2;
      positions[i * 3 + 2] = tr.az * w0 + tr.bz * w1 + tr.cz * w2;
      const nx = tr.nax * w0 + tr.nbx * w1 + tr.ncx * w2;
      const ny = tr.nay * w0 + tr.nby * w1 + tr.ncy * w2;
      const nz = tr.naz * w0 + tr.nbz * w1 + tr.ncz * w2;
      const nl = Math.hypot(nx, ny, nz) || 1;
      normals[i * 3] = nx / nl;
      normals[i * 3 + 1] = ny / nl;
      normals[i * 3 + 2] = nz / nl;
      seeds[i] = rand();
      // Subtle warm gold/celadon highlight variation on dissolved dust
      const tint = rand() > 0.72 ? 1.38 : 1.05;
      colors[i * 3] = Math.min(1, tr.r * tint + 0.14);
      colors[i * 3 + 1] = Math.min(1, tr.g * tint + 0.12);
      colors[i * 3 + 2] = Math.min(1, tr.b * tint + 0.08);
    }

    const pGeo = new T.BufferGeometry();
    pGeo.setAttribute('position', new T.BufferAttribute(positions, 3));
    pGeo.setAttribute('aNormal', new T.BufferAttribute(normals, 3));
    pGeo.setAttribute('aSeed', new T.BufferAttribute(seeds, 1));
    pGeo.setAttribute('aColor', new T.BufferAttribute(colors, 3));
    return pGeo;
  }

  // ── Exhibit 1: 3D Kyoto Joinery Orbit & Inspect + Hover Particle Dissolve ──
  function buildInspectExhibit(T) {
    const root = new T.Group();
    const bench = new T.Mesh(
      new T.CylinderGeometry(1.15, 1.24, 0.14, 48),
      new T.MeshStandardMaterial({ color: 0x16221b, roughness: 0.85, metalness: 0.1 })
    );
    bench.position.y = -0.88;
    root.add(bench);

    const piece = new T.Group();
    root.add(piece);

    const woodTex = makeWoodTexture(T);
    const cedarMat = new T.MeshPhysicalMaterial({
      color: 0x8a6a4c,
      map: woodTex,
      roughness: 0.44,
      metalness: 0.05,
      clearcoat: 0.36,
      clearcoatRoughness: 0.28,
    });
    const brassMat = new T.MeshPhysicalMaterial({
      color: 0xd9b870,
      roughness: 0.24,
      metalness: 0.92,
      clearcoat: 0.45,
    });
    const obsidianMat = new T.MeshPhysicalMaterial({
      color: 0x20352d,
      roughness: 0.16,
      metalness: 0.25,
      clearcoat: 0.9,
      ior: 1.48,
    });

    // Sculptural Kyoto joinery + optical brass ring + carved cedar torus knot
    const beamA = new T.Mesh(new T.BoxGeometry(1.26, 0.24, 0.24, 16, 4, 4), cedarMat);
    const beamB = new T.Mesh(new T.BoxGeometry(0.24, 1.26, 0.24, 4, 16, 4), cedarMat);
    const beamC = new T.Mesh(new T.BoxGeometry(0.24, 0.24, 1.26, 4, 4, 16), cedarMat);
    const brassRing = new T.Mesh(new T.TorusGeometry(0.68, 0.055, 22, 72), brassMat);
    brassRing.rotation.set(Math.PI * 0.24, Math.PI * 0.18, 0);
    const core = new T.Mesh(new T.OctahedronGeometry(0.36, 2), obsidianMat);
    const meshes = [beamA, beamB, beamC, brassRing, core];
    for (const m of meshes) piece.add(m);

    // Shared dissolve uniforms (exact Saltmere rest-position erosion contract)
    const dissolveUniforms = {
      uBrush: { value: new T.Vector3(99, 99, 99) },
      uExposure: { value: 0 },
      uRadius: { value: 0.46 },
      uTime: { value: 0 },
    };

    // Patch solid materials with the identical erosion threshold
    const solidMats = [cedarMat, brassMat, obsidianMat];
    for (const mat of solidMats) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uBrush = dissolveUniforms.uBrush;
        shader.uniforms.uExposure = dissolveUniforms.uExposure;
        shader.uniforms.uRadius = dissolveUniforms.uRadius;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vRestPos;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRestPos = (modelMatrix * vec4(position, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
             uniform vec3 uBrush;
             uniform float uExposure;
             uniform float uRadius;
             varying vec3 vRestPos;
             float erodeNoise(vec3 p) {
               return sin(p.x * 13.0 + p.y * 9.0) * 0.12 + cos(p.z * 11.0 - p.x * 7.0) * 0.09;
             }`
          )
          .replace(
            '#include <dithering_fragment>',
            `if (uExposure > 0.01) {
               float nd = length(vRestPos - uBrush) / max(0.08, uRadius) + erodeNoise(vRestPos);
               if (uExposure > nd) discard;
             }
             #include <dithering_fragment>`
          );
      };
      mat.customProgramCacheKey = () => 'gardenDissolveV1';
    }

    // 14,000 area-weighted surface grains that lift along normals & return home seamlessly
    const pGeo = sampleMeshSurface(T, meshes, 14000);
    const pMat = new T.ShaderMaterial({
      uniforms: dissolveUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute vec3 aNormal;
        attribute float aSeed;
        attribute vec3 aColor;
        uniform vec3 uBrush;
        uniform float uExposure;
        uniform float uRadius;
        uniform float uTime;
        varying vec3 vColor;
        varying float vAlpha;
        float erodeNoise(vec3 p) {
          return sin(p.x * 13.0 + p.y * 9.0) * 0.12 + cos(p.z * 11.0 - p.x * 7.0) * 0.09;
        }
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          float nd = length(worldPos.xyz - uBrush) / max(0.08, uRadius) + erodeNoise(worldPos.xyz);
          float grainEx = clamp((uExposure - nd + 0.14) / 0.28, 0.0, 1.0);
          // 65% stay close, 26% drift moderately, 9% float farther
          float tier = aSeed < 0.65 ? 0.14 : (aSeed < 0.91 ? 0.34 : 0.62);
          vec3 wn = normalize(mat3(modelMatrix) * aNormal);
          vec3 flow = vec3(
            sin(uTime * 1.4 + aSeed * 25.0 + worldPos.y * 4.0),
            0.65 + 0.35 * cos(uTime * 1.1 + aSeed * 19.0),
            cos(uTime * 1.3 + aSeed * 31.0 + worldPos.x * 4.0)
          );
          vec3 displaced = worldPos.xyz + (wn * 0.22 + flow * tier) * grainEx * grainEx;
          vec4 mv = viewMatrix * vec4(displaced, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((1.6 + aSeed * 2.2) * (4.2 / max(1.0, -mv.z)), 1.2, 5.2);
          vColor = mix(aColor, vec3(0.95, 0.85, 0.62), grainEx * 0.45);
          vAlpha = smoothstep(0.02, 0.22, grainEx) * (1.0 - grainEx * 0.35);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.01) discard;
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float soft = 1.0 - smoothstep(0.18, 0.5, d);
          gl_FragColor = vec4(vColor, vAlpha * soft * 0.92);
        }
      `,
    });
    const particles = new T.Points(pGeo, pMat);
    piece.add(particles);

    // State: Hover lean + Hover dissolve + Click-to-lift 360° hand inspection
    const raycaster = new T.Raycaster();
    const pointerNdc = new T.Vector2(9, 9);
    let lifted = false;
    let liftK = 0;
    let rotY = 0.48, rotX = 0.26;
    let velY = 0, velX = 0;
    let zoom = 1.0, targetZoom = 1.0;
    let hoverHit = false;
    let brushTarget = new T.Vector3(99, 99, 99);
    let brushCur = new T.Vector3(0, 0, 0);
    let exposure = 0;
    let dragging = false;
    let downPt = null;
    let lastPt = null;

    return {
      root,
      cameraPos: [0, 0.38, 3.35],
      update(dt, clock, camera, blocked) {
        dissolveUniforms.uTime.value = clock;
        const targetLift = lifted ? 1 : 0;
        liftK += (targetLift - liftK) * (blocked ? 1 : 1 - Math.exp(-dt * (lifted ? 5.2 : 7.5)));
        if (Math.abs(targetLift - liftK) < 0.002) liftK = targetLift;
        const liftEase = 1 - Math.pow(1 - liftK, 3.2);

        // Pick intact mesh surface in hover mode (when not lifted into hand)
        if (!lifted && !blocked && Math.abs(pointerNdc.x) <= 1 && Math.abs(pointerNdc.y) <= 1) {
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObjects(meshes, false);
          if (hits.length) {
            if (!hoverHit) brushCur.copy(hits[0].point);
            hoverHit = true;
            brushTarget.copy(hits[0].point);
          } else {
            hoverHit = false;
          }
        } else {
          hoverHit = false;
        }

        const targetExp = hoverHit && !lifted && !blocked ? 1 : 0;
        exposure += (targetExp - exposure) * (blocked ? 1 : 1 - Math.exp(-dt * (targetExp ? 7.5 : 3.8)));
        if (exposure < 0.004 && !targetExp) exposure = 0;
        brushCur.lerp(brushTarget, blocked ? 1 : 1 - Math.exp(-dt * 15));
        dissolveUniforms.uBrush.value.copy(brushCur);
        dissolveUniforms.uExposure.value = exposure;

        // Coasting inertia in hand-inspect mode, or calm studio turn on bench
        if (!blocked) {
          if (lifted && !dragging) {
            rotY += velY * dt + 0.18 * dt;
            rotX = Math.max(-1.1, Math.min(1.1, rotX + velX * dt));
            velY *= Math.exp(-2.6 * dt);
            velX *= Math.exp(-2.6 * dt);
          } else if (!lifted) {
            rotY += 0.24 * dt;
            rotX += (0.26 - rotX) * (1 - Math.exp(-3.5 * dt));
          }
        }
        zoom += (targetZoom - zoom) * (blocked ? 1 : 1 - Math.exp(-8 * dt));

        piece.position.set(0, liftEase * 0.24, liftEase * 0.72);
        piece.scale.setScalar((1 + liftEase * 0.14) * zoom);
        piece.rotation.set(rotX, rotY, 0);
        bench.position.y = -0.88 - liftEase * 0.35;
        bench.material.opacity = 1 - liftEase * 0.65;
        bench.material.transparent = liftEase > 0.01;
        return true;
      },
      onPointerMove(nx, ny, isDown) {
        pointerNdc.set(nx * 2 - 1, -(ny * 2 - 1));
        if (dragging && lastPt) {
          const dx = nx - lastPt.x;
          const dy = ny - lastPt.y;
          rotY += dx * 4.4;
          rotX = Math.max(-1.15, Math.min(1.15, rotX + dy * 3.4));
          velY = dx * 22;
          velX = dy * 16;
          lastPt = { x: nx, y: ny };
        }
      },
      onPointerDown(nx, ny) {
        downPt = { x: nx, y: ny, t: performance.now() };
        lastPt = { x: nx, y: ny };
        if (lifted) dragging = true;
      },
      onPointerUp(nx, ny) {
        if (downPt && Math.hypot(nx - downPt.x, ny - downPt.y) < 0.03 && performance.now() - downPt.t < 500) {
          lifted = !lifted;
          if (!lifted) targetZoom = 1.0;
        }
        dragging = false;
        downPt = null;
        lastPt = null;
      },
      onPointerLeave() {
        pointerNdc.set(9, 9);
        hoverHit = false;
        dragging = false;
      },
      onWheel(deltaY) {
        if (!lifted) return false;
        targetZoom = Math.max(0.74, Math.min(1.42, targetZoom * Math.exp(-deltaY * 0.0012)));
        return true;
      },
      setParam(val) {
        dissolveUniforms.uRadius.value = 0.24 + (val / 100) * 0.56;
      },
      play() {
        lifted = !lifted;
        if (!lifted) targetZoom = 1.0;
        return lifted ? '放回展台' : '拿起把玩';
      },
      reset() {
        lifted = false;
        targetZoom = zoom = 1.0;
        rotY = 0.48; rotX = 0.26;
        velX = velY = 0;
        exposure = 0;
        dissolveUniforms.uRadius.value = 0.46;
      },
    };
  }

  // ── Exhibit 2: 3D Kyoto Kozo Washi Paper (4-Layer Deckle + Backlit Bamboo Translucency) ──
  function buildPaperExhibit(T) {
    const root = new T.Group();

    // Bake high-detail Kozo fiber + laid-line albedo, bump & torn deckle alpha mask
    const W = 512, H = 680;
    const colC = document.createElement('canvas');
    colC.width = W; colC.height = H;
    const cg = colC.getContext('2d');

    const alphaC = document.createElement('canvas');
    alphaC.width = W; alphaC.height = H;
    const ag = alphaC.getContext('2d');

    const bumpC = document.createElement('canvas');
    bumpC.width = W; bumpC.height = H;
    const bg = bumpC.getContext('2d');

    // Warm Kozo washi base with subtle aged edge toast
    const rad = cg.createRadialGradient(W * 0.48, H * 0.46, 60, W * 0.5, H * 0.5, W * 0.72);
    rad.addColorStop(0, '#f5eedc');
    rad.addColorStop(0.78, '#ede3cb');
    rad.addColorStop(1, '#d8c7a6');
    cg.fillStyle = rad;
    cg.fillRect(0, 0, W, H);
    bg.fillStyle = '#808080';
    bg.fillRect(0, 0, W, H);

    // Laid screen lines & warped kozo fiber strands
    let s = 9103;
    const rnd = () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296);
    for (let y = 0; y < H; y += 5) {
      cg.fillStyle = 'rgba(130, 112, 82, 0.05)';
      cg.fillRect(0, y, W, 1);
      bg.fillStyle = 'rgba(220,220,220,0.22)';
      bg.fillRect(0, y, W, 1);
    }
    for (let i = 0; i < 650; i++) {
      const fx = rnd() * W, fy = rnd() * H;
      const len = 14 + rnd() * 44;
      const ang = rnd() * Math.PI * 2;
      cg.strokeStyle = rnd() > 0.2 ? 'rgba(255, 250, 236, 0.32)' : 'rgba(124, 98, 66, 0.22)';
      cg.lineWidth = 0.6 + rnd() * 1.1;
      cg.beginPath();
      cg.moveTo(fx, fy);
      cg.quadraticCurveTo(fx + Math.cos(ang + 0.4) * len * 0.5, fy + Math.sin(ang + 0.4) * len * 0.5, fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      cg.stroke();

      bg.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.34)' : 'rgba(40,40,40,0.26)';
      bg.lineWidth = 0.8 + rnd() * 1.0;
      bg.beginPath();
      bg.moveTo(fx, fy);
      bg.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      bg.stroke();
    }

    // Calligraphy ink stroke with organic fiber wicking on washi
    cg.save();
    cg.fillStyle = 'rgba(28, 36, 30, 0.86)';
    cg.font = '500 84px "Noto Serif SC", "Songti SC", Georgia, serif';
    cg.textAlign = 'center';
    cg.fillText('和', W * 0.5, H * 0.42);
    cg.fillText('紙', W * 0.5, H * 0.58);
    cg.fillStyle = 'rgba(164, 48, 34, 0.85)';
    cg.fillRect(W * 0.62, H * 0.62, 34, 34);
    cg.fillStyle = '#f5eedc';
    cg.font = '600 18px "Noto Serif SC", serif';
    cg.fillText('楮', W * 0.62 + 17, H * 0.62 + 23);
    cg.restore();

    // Four independent hand-torn deckle edges + pulled edge fray fibers
    ag.fillStyle = '#000';
    ag.fillRect(0, 0, W, H);
    const margin = 30;
    const pts = [];
    const steps = 64;
    let drift = 0;
    for (let i = 0; i <= steps; i++) {
      drift += (rnd() - 0.5) * 4.5;
      drift = Math.max(-10, Math.min(10, drift));
      pts.push([margin + (W - margin * 2) * (i / steps), margin + drift]);
    }
    for (let i = 1; i <= steps; i++) {
      drift += (rnd() - 0.5) * 4.5;
      drift = Math.max(-10, Math.min(10, drift));
      pts.push([W - margin + drift, margin + (H - margin * 2) * (i / steps)]);
    }
    for (let i = 1; i <= steps; i++) {
      drift += (rnd() - 0.5) * 4.5;
      drift = Math.max(-10, Math.min(10, drift));
      pts.push([W - margin - (W - margin * 2) * (i / steps), H - margin + drift]);
    }
    for (let i = 1; i < steps; i++) {
      drift += (rnd() - 0.5) * 4.5;
      drift = Math.max(-10, Math.min(10, drift));
      pts.push([margin + drift, H - margin - (H - margin * 2) * (i / steps)]);
    }
    ag.fillStyle = '#fff';
    ag.beginPath();
    pts.forEach(([px, py], i) => (i ? ag.lineTo(px, py) : ag.moveTo(px, py)));
    ag.closePath();
    ag.fill();

    // Pulled fray hairs extending beyond torn outline
    ag.strokeStyle = 'rgba(255,255,255,0.68)';
    for (const [px, py] of pts) {
      for (let k = 0; k < 3; k++) {
        const a = rnd() * Math.PI * 2;
        const l = 4 + rnd() * 14;
        ag.lineWidth = 0.6 + rnd() * 0.9;
        ag.beginPath();
        ag.moveTo(px, py);
        ag.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
        ag.stroke();
      }
    }

    const colorTex = new T.CanvasTexture(colC);
    colorTex.colorSpace = T.SRGBColorSpace;
    const alphaTex = new T.CanvasTexture(alphaC);
    const bumpTex = new T.CanvasTexture(bumpC);

    // Backlit bamboo garden emissive transmission map (swaying stems + warm sun patch)
    const backC = document.createElement('canvas');
    backC.width = 256; backC.height = 340;
    const bctx = backC.getContext('2d');
    const sunG = bctx.createRadialGradient(170, 120, 12, 150, 150, 210);
    sunG.addColorStop(0, '#ffd88d');
    sunG.addColorStop(0.55, '#c49656');
    sunG.addColorStop(1, '#26382c');
    bctx.fillStyle = sunG;
    bctx.fillRect(0, 0, 256, 340);
    // Soft silhouetted black bamboo stalks behind the translucent washi
    bctx.strokeStyle = 'rgba(14, 24, 18, 0.78)';
    bctx.filter = 'blur(3px)';
    for (const [bx, bw, tilt] of [[56, 11, 14], [122, 15, -8], [198, 9, 18]]) {
      bctx.lineWidth = bw;
      bctx.beginPath();
      bctx.moveTo(bx, 340);
      bctx.lineTo(bx + tilt, 0);
      bctx.stroke();
    }
    bctx.filter = 'none';
    const backTex = new T.CanvasTexture(backC);
    backTex.colorSpace = T.SRGBColorSpace;

    // Shaped sheet geometry with hung bow, mountain crease & rolled lower-right corner
    const geo = new T.PlaneGeometry(1.56, 2.06, 48, 64);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i);
      const u = (x + 0.78) / 1.56;
      const v = (y + 1.03) / 2.06;
      let z = 0.04 * Math.sin(v * Math.PI) - 0.015 * Math.abs(u - 0.5);
      // Rolled lower-right corner curl
      const corner = Math.max(0, (u - 0.58) * 1.4 + (0.42 - v) * 1.35);
      if (corner > 0) {
        z += corner * corner * 0.24;
        x -= corner * corner * 0.08;
        y += corner * corner * 0.06;
      }
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();

    // 4 stepped layers for genuine edge paper thickness
    const sheetGroup = new T.Group();
    root.add(sheetGroup);
    const frontMat = new T.MeshPhysicalMaterial({
      map: colorTex,
      alphaMap: alphaTex,
      bumpMap: bumpTex,
      bumpScale: 0.016,
      emissive: 0xffe4ad,
      emissiveMap: backTex,
      emissiveIntensity: 0.55,
      roughness: 0.92,
      sheen: 0.45,
      sheenColor: new T.Color(0xfff4dc),
      transparent: true,
      alphaTest: 0.14,
      side: T.DoubleSide,
    });
    const layers = [];
    for (let l = 0; l < 4; l++) {
      const m = l === 0 ? frontMat : new T.MeshStandardMaterial({
        color: l === 1 ? 0xe4dac2 : l === 2 ? 0xd8ccb1 : 0xcbc0a5,
        alphaMap: alphaTex,
        roughness: 0.94,
        transparent: true,
        alphaTest: 0.22,
        side: T.DoubleSide,
      });
      const mesh = new T.Mesh(geo, m);
      mesh.position.z = -l * 0.008;
      sheetGroup.add(mesh);
      layers.push(mesh);
    }

    let aimX = 0.12, aimY = 0.06, curX = 0.12, curY = 0.06;
    let backlight = 0.55;
    let macro = false;

    return {
      root,
      cameraPos: [0, 0, 3.15],
      update(dt, clock, camera, blocked) {
        const k = blocked ? 1 : 1 - Math.exp(-dt * 7);
        curX += (aimX - curX) * k;
        curY += (aimY - curY) * k;
        const sway = blocked ? 0 : Math.sin(clock * 0.65) * 0.06;
        sheetGroup.rotation.set(curY * 0.42, curX * 0.56 + sway, 0);
        const targetZ = macro ? 1.85 : 3.15;
        camera.position.z += (targetZ - camera.position.z) * (blocked ? 1 : 1 - Math.exp(-dt * 6));
        frontMat.emissiveIntensity = backlight * (blocked ? 1 : 0.92 + 0.08 * Math.sin(clock * 1.1));
        return true;
      },
      onPointerMove(nx, ny) {
        aimX = (nx - 0.5) * 1.2;
        aimY = (ny - 0.5) * 0.85;
      },
      onPointerDown() {
        macro = !macro;
      },
      onPointerUp() {},
      onPointerLeave() {
        aimX = 0.12; aimY = 0.06;
      },
      setParam(val) {
        backlight = 0.08 + (val / 100) * 1.15;
      },
      play() {
        macro = !macro;
        return macro ? '退回全景' : '微距细看';
      },
      reset() {
        macro = false;
        backlight = 0.55;
        aimX = 0.12; aimY = 0.06;
      },
    };
  }

  // ── Exhibit 3: 3D Botanical Fern Specimen + Perching/Startled 3D Butterfly ──
  function buildFloraExhibit(T) {
    const root = new T.Group();
    const specimen = new T.Group();
    specimen.position.y = -0.35;
    root.add(specimen);

    // Sculpted soil mound + moss cushions + grounded basalt stones
    const moundGeo = new T.SphereGeometry(0.95, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const mp = moundGeo.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i);
      const bump = 1 + 0.12 * Math.sin(x * 5 + z * 4) * Math.cos(z * 6 - x * 3);
      mp.setXYZ(i, x * bump, y * 0.46 * bump, z * bump);
    }
    moundGeo.computeVertexNormals();
    const soilMat = new T.MeshStandardMaterial({ color: 0x26211b, roughness: 0.95 });
    specimen.add(new T.Mesh(moundGeo, soilMat));

    const mossMat = new T.MeshStandardMaterial({ color: 0x456638, roughness: 0.92 });
    const stoneMat = new T.MeshStandardMaterial({ color: 0x3b423f, roughness: 0.78, metalness: 0.08 });
    for (const [mx, my, mz, r] of [[-0.25, 0.34, 0.18, 0.44], [0.28, 0.31, -0.14, 0.4], [0.02, 0.39, -0.02, 0.48]]) {
      const c = new T.Mesh(new T.SphereGeometry(r, 18, 12), mossMat);
      c.scale.set(1.15, 0.42, 1.05);
      c.position.set(mx, my, mz);
      specimen.add(c);
    }
    for (const [sx, sy, sz, rs] of [[-0.48, 0.24, 0.32, 0.24], [0.46, 0.22, 0.28, 0.19], [0.16, 0.28, 0.44, 0.14]]) {
      const st = new T.Mesh(new T.DodecahedronGeometry(rs, 1), stoneMat);
      st.scale.set(1.2, 0.72, 0.95);
      st.position.set(sx, sy, sz);
      st.rotation.set(sx * 2, sz * 3, 0.2);
      specimen.add(st);
    }

    // 7 arching fern fronds with paired folded pinnae
    const frondMat = new T.MeshStandardMaterial({
      color: 0x5c8444,
      roughness: 0.66,
      side: T.DoubleSide,
    });
    const stemMat = new T.MeshStandardMaterial({ color: 0x3c582d, roughness: 0.75 });
    const fronds = [];
    let perchTargetFrond = null;

    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2 + 0.35;
      const len = 0.85 + (f % 3) * 0.22;
      const frondGrp = new T.Group();
      frondGrp.position.set(Math.cos(ang) * 0.14, 0.4, Math.sin(ang) * 0.14);
      frondGrp.rotation.y = ang;

      const curvePts = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        curvePts.push(new T.Vector3(t * len * 0.88, Math.sin(t * Math.PI * 0.78) * len * 0.72, 0));
      }
      const curve = new T.CatmullRomCurve3(curvePts);
      const rachis = new T.Mesh(new T.TubeGeometry(curve, 14, 0.014, 5, false), stemMat);
      frondGrp.add(rachis);

      // Paired tapered pinnae along rachis
      for (let p = 2; p <= 9; p++) {
        const t = p / 10;
        const pt = curve.getPoint(t);
        const tang = curve.getTangent(t);
        const spread = Math.sin(t * Math.PI) * 0.22;
        for (const side of [-1, 1]) {
          const pinna = new T.Mesh(new T.ConeGeometry(spread * 0.32, spread * 1.15, 3), frondMat);
          pinna.scale.set(1, 1, 0.22);
          pinna.position.copy(pt);
          pinna.rotation.set(side * 1.25, side * 0.28, Math.atan2(tang.y, tang.x) - Math.PI * 0.5);
          pinna.position.z += side * spread * 0.42;
          frondGrp.add(pinna);
        }
      }

      specimen.add(frondGrp);
      const entry = { grp: frondGrp, baseRotZ: -0.06, phase: f * 0.9, perchLocal: curve.getPoint(0.58) };
      fronds.push(entry);
      if (f === 1) perchTargetFrond = entry;
    }

    // 3D Hinged Swallowtail Butterfly (forewings + delayed hindwings)
    const bfly = new T.Group();
    root.add(bfly);
    const body = new T.Mesh(
      new T.CapsuleGeometry(0.018, 0.11, 4, 8),
      new T.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.7 })
    );
    body.rotation.x = Math.PI * 0.5;
    bfly.add(body);

    function makeWingShape(isFore) {
      const sh = new T.Shape();
      if (isFore) {
        sh.moveTo(0, 0);
        sh.bezierCurveTo(0.08, 0.12, 0.24, 0.18, 0.26, 0.06);
        sh.bezierCurveTo(0.24, -0.04, 0.12, -0.05, 0, -0.02);
      } else {
        sh.moveTo(0, -0.01);
        sh.bezierCurveTo(0.11, -0.02, 0.19, -0.1, 0.14, -0.19);
        sh.bezierCurveTo(0.08, -0.22, 0.02, -0.14, 0, -0.06);
      }
      return new T.ShapeGeometry(sh, 10);
    }
    const wingMat = new T.MeshPhysicalMaterial({
      color: 0xe9cf8d,
      emissive: 0x3b2c12,
      emissiveIntensity: 0.25,
      roughness: 0.45,
      sheen: 0.6,
      side: T.DoubleSide,
    });
    const foreGeo = makeWingShape(true);
    const hindGeo = makeWingShape(false);

    const wings = [];
    for (const side of [1, -1]) {
      const fPivot = new T.Group();
      const fMesh = new T.Mesh(foreGeo, wingMat);
      fMesh.scale.x = side;
      fMesh.rotation.x = -Math.PI * 0.5;
      fPivot.add(fMesh);
      bfly.add(fPivot);

      const hPivot = new T.Group();
      const hMesh = new T.Mesh(hindGeo, wingMat);
      hMesh.scale.x = side;
      hMesh.rotation.x = -Math.PI * 0.5;
      hPivot.add(hMesh);
      bfly.add(hPivot);
      wings.push({ side, fPivot, hPivot });
    }

    let state = 'perched'; // 'perched' | 'takeoff' | 'cruise' | 'approach'
    let stateT = 0;
    let windStrength = 0.55;
    let aimX = 0, aimY = 0;
    let bPos = new T.Vector3(0.4, 0.45, 0.2);
    let bVel = new T.Vector3();
    let orbitAngle = 0;
    let cooldown = 0;
    const perchWorld = new T.Vector3();

    function startTakeoff() {
      if (state === 'cruise' || state === 'takeoff') return;
      state = 'takeoff';
      stateT = 0;
      cooldown = 1.6;
      bVel.set(0.35, 0.95, 0.25);
    }

    return {
      root,
      cameraPos: [0, 0.62, 3.25],
      update(dt, clock, camera, blocked) {
        // Wind-driven botanical frond sway
        for (const f of fronds) {
          const gust = blocked ? 0 : Math.sin(clock * 1.45 + f.phase) * 0.075 * windStrength;
          f.grp.rotation.z = f.baseRotZ + gust;
        }
        specimen.rotation.y = (blocked ? 0.2 : clock * 0.12) + aimX * 0.45;
        specimen.updateMatrixWorld(true);

        // Exact world-space perch point on real moving fern frond
        perchWorld.copy(perchTargetFrond.perchLocal).applyMatrix4(perchTargetFrond.grp.matrixWorld);
        perchWorld.y += 0.06;

        if (blocked) {
          bPos.copy(perchWorld);
          bfly.position.copy(bPos);
          bfly.rotation.set(0.2, 0.6, 0);
          for (const w of wings) {
            w.fPivot.rotation.z = w.side * 0.55;
            w.hPivot.rotation.z = w.side * 0.48;
          }
          return true;
        }

        cooldown = Math.max(0, cooldown - dt);
        stateT += dt;
        let flapFreq = 2.4, flapAmp = 0.35;

        if (state === 'perched') {
          bPos.copy(perchWorld);
          bfly.rotation.y += (specimen.rotation.y + 0.6 - bfly.rotation.y) * Math.min(1, dt * 6);
          bfly.rotation.z *= 0.9;
          bfly.rotation.x += (0.15 - bfly.rotation.x) * Math.min(1, dt * 6);
          if (stateT > 5.5) startTakeoff();
        } else if (state === 'takeoff') {
          flapFreq = 16; flapAmp = 1.05;
          bPos.addScaledVector(bVel, dt);
          bVel.y -= 0.45 * dt;
          bfly.rotation.x = -0.35;
          if (stateT > 0.65) {
            state = 'cruise';
            stateT = 0;
            orbitAngle = Math.atan2(bPos.z, bPos.x);
          }
        } else if (state === 'cruise') {
          flapFreq = 13.5; flapAmp = 0.95;
          orbitAngle += dt * 1.35;
          const tx = Math.cos(orbitAngle) * 0.85;
          const tz = Math.sin(orbitAngle) * 0.72;
          const ty = 0.68 + Math.sin(orbitAngle * 2.1) * 0.22;
          const dx = tx - bPos.x, dy = ty - bPos.y, dz = tz - bPos.z;
          bPos.x += dx * Math.min(1, dt * 3.8);
          bPos.y += dy * Math.min(1, dt * 3.8);
          bPos.z += dz * Math.min(1, dt * 3.8);
          bfly.rotation.y = Math.atan2(dx, dz);
          bfly.rotation.z = -0.34; // banked turn
          bfly.rotation.x = -dy * 0.4;
          if (stateT > 3.2) {
            state = 'approach';
            stateT = 0;
          }
        } else if (state === 'approach') {
          flapFreq = 10; flapAmp = 0.72;
          const d = perchWorld.clone().sub(bPos);
          const dist = d.length();
          bPos.addScaledVector(d, Math.min(1, dt * 3.4));
          if (dist > 0.04) bfly.rotation.y = Math.atan2(d.x, d.z);
          bfly.rotation.z *= 0.88;
          bfly.rotation.x = 0.1;
          if (dist < 0.035 || stateT > 2.2) {
            state = 'perched';
            stateT = 0;
          }
        }

        bfly.position.copy(bPos);
        const foreFlap = Math.sin(clock * flapFreq) * flapAmp + 0.42;
        const hindFlap = Math.sin(clock * flapFreq - 0.32) * (flapAmp * 0.88) + 0.36;
        for (const w of wings) {
          w.fPivot.rotation.z = w.side * foreFlap;
          w.hPivot.rotation.z = w.side * hindFlap;
        }
        return true;
      },
      onPointerMove(nx, ny) {
        aimX = (nx - 0.5) * 1.4;
        aimY = (ny - 0.5);
        // Disturb butterfly when pointer moves near center-top perch area
        if (state === 'perched' && cooldown <= 0 && Math.hypot(nx - 0.5, ny - 0.45) < 0.28) {
          startTakeoff();
        }
      },
      onPointerDown() {
        startTakeoff();
      },
      onPointerUp() {},
      onPointerLeave() {
        aimX = 0; aimY = 0;
      },
      setParam(val) {
        windStrength = 0.15 + (val / 100) * 1.4;
      },
      play() {
        startTakeoff();
        return '惊起凤蝶';
      },
      reset() {
        windStrength = 0.55;
        state = 'perched';
        stateT = 0;
      },
    };
  }

  let controller = null;

  async function mount(canvas) {
    if (controller) return controller;
    if (!canvas) return null;

    const T = await window.GardenLoadThree();
    if (!T) return null;

    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(36, 1, 0.1, 20);

    // Warm gallery studio lights shared across all 3 exhibits
    const key = new T.DirectionalLight(0xfff1d6, 2.35);
    key.position.set(2.8, 3.6, 3.4);
    scene.add(key);
    const fill = new T.DirectionalLight(0x98c2ba, 0.85);
    fill.position.set(-2.6, 1.4, 2.2);
    scene.add(fill);
    const rim = new T.DirectionalLight(0xf6c478, 1.1);
    rim.position.set(0.4, -1.2, -2.8);
    scene.add(rim);
    scene.add(new T.HemisphereLight(0xfef7e8, 0x101c15, 0.65));

    const exhibits = {
      inspect: buildInspectExhibit(T),
      paper: buildPaperExhibit(T),
      flora: buildFloraExhibit(T),
    };
    for (const ex of Object.values(exhibits)) {
      ex.root.visible = false;
      scene.add(ex.root);
    }

    let activeKey = null;
    let visible = true;
    let raf = 0;
    let prev = 0;
    let clock = 0;

    function resize() {
      const size = Math.max(120, Math.round(canvas.clientWidth || 360));
      renderer.setSize(size, size, false);
    }

    function drawFrame(now) {
      raf = 0;
      if (!activeKey || canvas.hidden || !visible || document.hidden || isDialogOpen()) return;
      resize();
      const dt = prev ? Math.min(1 / 30, (now - prev) / 1000) : 0.016;
      prev = now;
      const blocked = isMotionBlocked();
      if (!blocked) clock += dt;

      const ex = exhibits[activeKey];
      ex.update(dt, clock, camera, blocked);
      renderer.render(scene, camera);

      if (!blocked) {
        raf = requestAnimationFrame(drawFrame);
      } else {
        prev = 0;
      }
    }

    function wake() {
      if (!activeKey || canvas.hidden || !visible || document.hidden || isDialogOpen()) return;
      if (!raf) {
        prev = 0;
        raf = requestAnimationFrame(drawFrame);
      }
    }

    new ResizeObserver(() => { resize(); if (activeKey) drawFrame(performance.now()); }).observe(canvas);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }, { threshold: 0.04 }).observe(canvas);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
      else wake();
    });

    function localNorm(e) {
      const r = canvas.getBoundingClientRect();
      return [
        (e.clientX - r.left) / Math.max(1, r.width),
        (e.clientY - r.top) / Math.max(1, r.height),
      ];
    }

    canvas.addEventListener('pointermove', (e) => {
      if (!activeKey) return;
      const [nx, ny] = localNorm(e);
      exhibits[activeKey].onPointerMove?.(nx, ny, e.buttons > 0);
      if (isMotionBlocked()) drawFrame(performance.now());
    }, { passive: true });
    canvas.addEventListener('pointerdown', (e) => {
      if (!activeKey || !e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      const [nx, ny] = localNorm(e);
      exhibits[activeKey].onPointerDown?.(nx, ny);
      wake();
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!activeKey) return;
      const [nx, ny] = localNorm(e);
      exhibits[activeKey].onPointerUp?.(nx, ny);
      wake();
    });
    canvas.addEventListener('pointerleave', () => {
      if (!activeKey) return;
      exhibits[activeKey].onPointerLeave?.();
    });
    canvas.addEventListener('wheel', (e) => {
      if (!activeKey) return;
      if (exhibits[activeKey].onWheel?.(e.deltaY)) e.preventDefault();
    }, { passive: false });

    controller = {
      setMode(key) {
        activeKey = key && exhibits[key] ? key : null;
        canvas.hidden = !activeKey;
        for (const [k, ex] of Object.entries(exhibits)) {
          ex.root.visible = k === activeKey;
        }
        if (activeKey) {
          const [cx, cy, cz] = exhibits[activeKey].cameraPos;
          camera.position.set(cx, cy, cz);
          camera.lookAt(0, 0, 0);
          resize();
          drawFrame(performance.now());
          wake();
        } else if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      setParam(val) {
        if (activeKey) {
          exhibits[activeKey].setParam?.(val);
          if (isMotionBlocked()) drawFrame(performance.now());
        }
      },
      play() {
        if (!activeKey) return null;
        const label = exhibits[activeKey].play?.();
        wake();
        if (isMotionBlocked()) drawFrame(performance.now());
        return label;
      },
      reset() {
        if (activeKey) {
          exhibits[activeKey].reset?.();
          drawFrame(performance.now());
        }
      },
      snapshot(outCtx, w, h) {
        if (!activeKey) return false;
        try {
          const wasHidden = canvas.hidden;
          canvas.hidden = false;
          resize();
          exhibits[activeKey].update(0, clock, camera, isMotionBlocked());
          renderer.render(scene, camera);
          outCtx.drawImage(canvas, 0, 0, w, h);
          canvas.hidden = wasHidden;
          return true;
        } catch {
          return false;
        }
      },
      sync() {
        if (activeKey) {
          drawFrame(performance.now());
          wake();
        }
      },
    };
    return controller;
  }

  window.GardenLab3D = { mount, get: () => controller };
  window.GardenLab3DSync = () => controller?.sync();
})();
