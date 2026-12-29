/**
 * 3D Feature Objects Shelf for Chapter 3 Curated Craft List
 * Adapted from MengTo/Skills: agent-skills/3d/3d-feature-objects
 *
 * Uses ONE shared offscreen WebGLRenderer (lazy-loaded via window.GardenLoadThree()
 * ONLY when Chapter 3 nears the viewport) and copies each dirty visible craft card
 * into its 2D thumbnail canvas. Zero extra WebGL contexts, zero idle GPU frames,
 * shortest-arc angular return (atan2(sin, cos)), and full reduced-motion safety.
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }

  const THUMB_SIZE = Math.min(156, Math.max(112, Math.round(78 * Math.min(window.devicePixelRatio || 1, 2))));
  let buildScene;
  let renderer = null;
  let camera = null;
  let hostCanvas = null;
  let loadingPromise = null;
  let sectionVisible = false;
  let rafId = 0;
  let lastNow = 0;
  let lastThumbDraw = 0;
  let cards = [];

  function ensureRenderer() {
    if (renderer) return Promise.resolve(true);
    if (loadingPromise) return loadingPromise;
    if (typeof window.GardenLoadThree !== 'function') return Promise.resolve(false);
    loadingPromise = window
      .GardenLoadThree()
      .then((T) => {
        if (!T) return false;
        buildScene = window.GardenCraftModels(T);
        hostCanvas = document.createElement('canvas');
        hostCanvas.width = THUMB_SIZE;
        hostCanvas.height = THUMB_SIZE;
        renderer = new T.WebGLRenderer({
          canvas: hostCanvas,
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
        });
        renderer.shadowMap.enabled = false;
        renderer.setPixelRatio(1);
        renderer.setSize(THUMB_SIZE, THUMB_SIZE, false);
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1;
        camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
        camera.position.z = 4;
        return true;
      })
      .catch(() => false);
    return loadingPromise;
  }

  function draw(asset, ctx, yaw, pitch, highQuality = false) {
    const { scene, pivot, span } = asset;
    pivot.rotation.set(asset.pitch + pitch, asset.yaw + yaw, 0);
    // Allow extra clearance when a long diagonal turns towards a screen edge.
    const turn = Math.min(1, 2 * (Math.abs(yaw) + Math.abs(pitch)));
    camera.zoom = 2 / (span + Math.max(0, asset.diameter - span) * turn);
    camera.updateProjectionMatrix();
    const size = ctx.canvas.width;
    if (renderer.shadowMap.enabled !== highQuality) {
      renderer.shadowMap.enabled = highQuality;
      renderer.shadowMap.needsUpdate = highQuality;
    }
    if (hostCanvas.width !== size) renderer.setSize(size, size, false);
    renderer.render(scene, camera);
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(hostCanvas, 0, 0);
  }

  const viewer = document.createElement('dialog');
  viewer.className = 'craft-view';
  viewer.setAttribute('aria-labelledby', 'craft-view-title');
  viewer.innerHTML = `
    <header><span id="craft-view-title"></span><button type="button">关闭</button></header>
    <canvas tabindex="0" aria-label="拖动或用方向键旋转模型" width="1024" height="1024"></canvas>
    <footer><span>拖动或按方向键旋转</span><button type="button">复位</button></footer>`;
  const stage = viewer.querySelector('canvas');
  const viewCtx = stage.getContext('2d');
  let current,
    pointer,
    frame = 0,
    yaw = 0,
    pitch = 0;
  function rotate(dx, dy) {
    yaw += dx;
    pitch = Math.max(-Math.PI, Math.min(Math.PI, pitch + dy));
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (current) draw(current, viewCtx, yaw, pitch, true);
      });
  }
  function reset() {
    pitch = yaw = 0;
    rotate(0, 0);
  }
  function inspect(card) {
    if (!card.asset && buildScene) card.asset = buildScene(card.code);
    current = card.asset;
    if (!current) return;
    viewer.querySelector('#craft-view-title').textContent = card.row.querySelector('strong').textContent;
    card.hovered = false;
    viewer.showModal();
    stage.width = stage.height = Math.min(
      1024,
      Math.ceil(stage.clientWidth * Math.min(1.5, Math.max(1, window.devicePixelRatio || 1))),
    );

    reset();
  }
  viewer.querySelector('header button').onclick = () => viewer.close();
  viewer.querySelector('footer button').onclick = reset;
  viewer.onclose = () => {
    current = pointer = null;
    viewCtx.clearRect(0, 0, stage.width, stage.height);
    wake();
  };
  viewer.onkeydown = (e) => {
    const delta = { ArrowLeft: [-0.19, 0], ArrowRight: [0.19, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[
      e.key
    ];
    if (!delta) return;
    e.preventDefault();
    e.stopPropagation();
    rotate(...delta);
  };
  stage.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    stage.setPointerCapture(e.pointerId);
    pointer = e;
  };
  stage.onpointermove = (e) => {
    if (!pointer || e.pointerId !== pointer.pointerId) return;
    const scale = 5 / stage.clientWidth;
    rotate((e.clientX - pointer.clientX) * scale, (e.clientY - pointer.clientY) * scale);
    pointer = e;
  };
  stage.onlostpointercapture = () => {
    pointer = null;
  };

  function step(now) {
    rafId = 0;
    if (!renderer || !sectionVisible || document.hidden || viewer.open) {
      lastNow = 0;
      return;
    }
    const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000)) : 0.016;
    lastNow = now;
    const blocked = isMotionBlocked();
    const damp = blocked ? 1 : 1 - Math.exp(-10 * dt);
    let keepGoing = false;
    let builtThisFrame = false;
    const allowHoverBlit = now - lastThumbDraw >= 32;

    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      // Time-slice initial 3D model construction: build at most 1 unbuilt card per frame
      if (!c.asset) {
        if (!builtThisFrame && buildScene) {
          builtThisFrame = true;
          c.asset = buildScene(c.code);
          c.dirty = true;
        } else {
          keepGoing = true;
          continue;
        }
      }
      let targetYaw = 0;
      let targetPitch = 0;
      if (c.hovered && !blocked) {
        c.hoverSpin += 0.58 * dt;
        targetYaw = c.pointerYaw + c.hoverSpin;
        targetPitch = c.pointerPitch;
        keepGoing = true;
      } else {
        c.hoverSpin = 0;
      }
      // Shortest-arc angular delta (exact 3d-feature-objects rule)
      const dYaw = Math.atan2(Math.sin(targetYaw - c.yaw), Math.cos(targetYaw - c.yaw));
      const dPitch = targetPitch - c.pitch;
      if (Math.abs(dYaw) > 0.0025 || Math.abs(dPitch) > 0.0025) {
        c.yaw += dYaw * damp;
        c.pitch += dPitch * damp;
        c.dirty = true;
        if (!blocked) keepGoing = true;
      } else if (c.yaw !== targetYaw || c.pitch !== targetPitch) {
        c.yaw = targetYaw;
        c.pitch = targetPitch;
        c.dirty = true;
      }
      if (c.dirty) {
        if (c.paintedOnce && !allowHoverBlit) {
          keepGoing = true;
        } else {
          draw(c.asset, c.ctx2d, c.yaw, c.pitch, false);
          c.dirty = false;
          c.paintedOnce = true;
          lastThumbDraw = now;
          c.row.querySelector('.craft-obj-thumb').disabled = false;
        }
      }
    }

    if (keepGoing && (!blocked || cards.some((c) => !c.asset || c.dirty))) {
      rafId = requestAnimationFrame(step);
    } else {
      lastNow = 0;
    }
  }

  function wake() {
    if (!rafId && renderer && sectionVisible && !document.hidden) {
      lastNow = 0;
      rafId = requestAnimationFrame(step);
    }
  }

  function hydrateCards() {
    const listEl = document.getElementById('tools-grid');
    if (!listEl || !renderer) return;
    if (cards.length && cards.every((c) => listEl.contains(c.row))) {
      wake();
      return;
    }
    cards = [...listEl.querySelectorAll('.craft-plate-row')]
      .map((row) => {
        const canvas = row.querySelector('.craft-obj-canvas');
        if (!canvas) return null;
        if (canvas.width !== THUMB_SIZE || canvas.height !== THUMB_SIZE) {
          canvas.width = THUMB_SIZE;
          canvas.height = THUMB_SIZE;
        }
        const code = canvas.dataset.craftCode || 'FIG. 01';
        const ctx2d = canvas.getContext('2d');
        const card = {
          row,
          canvas,
          ctx2d,
          code,
          asset: null,
          paintedOnce: false,
          hovered: false,
          pointerYaw: 0,
          pointerPitch: 0,
          hoverSpin: 0,
          yaw: 0,
          pitch: 0,
          dirty: true,
        };
        row.querySelector('.craft-obj-thumb').onclick = () => inspect(card);
        if (!row.dataset.craft3dBound) {
          row.dataset.craft3dBound = '1';
          row.addEventListener('pointerenter', (e) => {
            if (e.pointerType === 'touch') return;
            card.hovered = true;
            card.dirty = true;
            wake();
          });
          row.addEventListener(
            'pointermove',
            (e) => {
              if (e.pointerType === 'touch') return;
              const r = row.getBoundingClientRect();
              const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
              const ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
              card.pointerYaw = nx * 0.7;
              card.pointerPitch = ny * 0.22;
              card.dirty = true;
              wake();
            },
            { passive: true },
          );
          const leave = () => {
            card.hovered = false;
            card.pointerYaw = 0;
            card.pointerPitch = 0;
            card.dirty = true;
            wake();
          };
          row.addEventListener('pointerleave', leave);
          row.addEventListener('pointercancel', leave);
        }
        return card;
      })
      .filter(Boolean);

    if (renderer && sectionVisible) {
      cards.forEach((c) => {
        c.dirty = true;
      });
      wake();
    }
  }

  function refresh() {
    hydrateCards();
    if (sectionVisible && !renderer) {
      ensureRenderer().then((ok) => {
        if (ok) hydrateCards();
      });
    }
  }

  function init() {
    const toolsSection = document.getElementById('tools');
    if (!toolsSection) return;
    document.body.append(viewer);
    const io = new IntersectionObserver(
      ([entry]) => {
        sectionVisible = !!entry.isIntersecting;
        if (sectionVisible) {
          ensureRenderer().then((ok) => {
            if (ok) hydrateCards();
          });
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
          lastNow = 0;
        }
      },
      { rootMargin: '220px 0px', threshold: 0.01 },
    );
    io.observe(toolsSection);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && sectionVisible) wake();
    });
    window.addEventListener('garden:motionchange', () => {
      cards.forEach((c) => {
        c.dirty = true;
      });
      wake();
    });
    hydrateCards();
  }

  window.GardenCraftObjects = { init, refresh };
})();
