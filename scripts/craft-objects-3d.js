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

  const SIZE = 128;
  let THREE = null;
  let renderer = null;
  let camera = null;
  let hostCanvas = null;
  let loadingPromise = null;
  let sectionVisible = false;
  let rafId = 0;
  let lastNow = 0;
  let cards = [];

  /* Shared material palette matching Quiet Garden's Yakisugi / Brass / Celadon / Washi world */
  let mats = null;
  function getMats(T) {
    if (mats) return mats;
    mats = {
      cedar: new T.MeshStandardMaterial({ color: 0x262d27, roughness: 0.78, metalness: 0.08 }),
      hinoki: new T.MeshStandardMaterial({ color: 0xc29e6c, roughness: 0.62, metalness: 0.04 }),
      brass: new T.MeshStandardMaterial({ color: 0xd8b97a, roughness: 0.28, metalness: 0.86 }),
      titanium: new T.MeshStandardMaterial({ color: 0x8ea09a, roughness: 0.32, metalness: 0.82 }),
      obsidian: new T.MeshStandardMaterial({ color: 0x1a2622, roughness: 0.24, metalness: 0.32 }),
      celadon: new T.MeshStandardMaterial({ color: 0x7fb0a2, roughness: 0.22, metalness: 0.14 }),
      washi: new T.MeshStandardMaterial({ color: 0xefe9d8, roughness: 0.88, metalness: 0.0 }),
      vermilion: new T.MeshStandardMaterial({ color: 0xb8462d, roughness: 0.44, metalness: 0.06 }),
      glass: new T.MeshPhysicalMaterial({
        color: 0xd9efe8,
        roughness: 0.08,
        metalness: 0.1,
        transmission: 0.55,
        transparent: true,
        opacity: 0.82,
      }),
    };
    return mats;
  }

  /* 9 distinct recognizable miniature instrument silhouettes mapped to FIG. 01 .. FIG. 09 */
  function buildCraftMesh(T, code) {
    const M = getMats(T);
    const root = new T.Group();
    const num = parseInt(String(code || '1').replace(/\D/g, ''), 10) || 1;

    switch (num) {
      case 1: {
        // FIG. 01: Acoustic Folk Guitar Miniature (hinoki body, soundhole, brass frets)
        const lowerBout = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.20, 22), M.hinoki);
        lowerBout.rotation.x = Math.PI * 0.5;
        lowerBout.position.set(0, -0.34, 0);
        const upperBout = new T.Mesh(new T.CylinderGeometry(0.31, 0.31, 0.19, 20), M.hinoki);
        upperBout.rotation.x = Math.PI * 0.5;
        upperBout.position.set(0, 0.02, 0);
        const hole = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.21, 18), M.obsidian);
        hole.rotation.x = Math.PI * 0.5;
        hole.position.set(0, -0.10, 0.01);
        const bridge = new T.Mesh(new T.BoxGeometry(0.28, 0.06, 0.06), M.cedar);
        bridge.position.set(0, -0.44, 0.11);
        const neck = new T.Mesh(new T.BoxGeometry(0.12, 0.72, 0.08), M.cedar);
        neck.position.set(0, 0.50, 0.02);
        const head = new T.Mesh(new T.BoxGeometry(0.18, 0.22, 0.08), M.brass);
        head.position.set(0, 0.88, 0.02);
        const str = new T.Mesh(new T.BoxGeometry(0.05, 1.24, 0.02), M.brass);
        str.position.set(0, 0.16, 0.11);
        root.add(lowerBout, upperBout, hole, bridge, neck, head, str);
        root.rotation.z = -0.32;
        break;
      }
      case 2: {
        // FIG. 02: P3 & P5 OST Vinyl Disc & Vermilion Tonearm
        const disc = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 0.06, 30), M.obsidian);
        disc.rotation.x = Math.PI * 0.42;
        const groove = new T.Mesh(new T.TorusGeometry(0.46, 0.016, 8, 30), M.celadon);
        groove.rotation.x = -Math.PI * 0.08;
        groove.position.z = 0.03;
        const label = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.075, 22), M.vermilion);
        label.rotation.x = Math.PI * 0.42;
        const spindle = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.14, 12), M.brass);
        spindle.rotation.x = Math.PI * 0.42;
        const arm = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.76, 10), M.brass);
        arm.position.set(0.46, 0.08, 0.12);
        arm.rotation.z = 0.42;
        root.add(disc, groove, label, spindle, arm);
        break;
      }
      case 3: {
        // FIG. 03: Night-Listening Over-Ear Headphones
        const band = new T.Mesh(new T.TorusGeometry(0.50, 0.055, 12, 28, Math.PI), M.cedar);
        band.position.y = 0.06;
        const innerBand = new T.Mesh(new T.TorusGeometry(0.46, 0.028, 10, 24, Math.PI), M.brass);
        innerBand.position.y = 0.06;
        const cupL = new T.Mesh(new T.CylinderGeometry(0.22, 0.24, 0.18, 20), M.obsidian);
        cupL.rotation.z = Math.PI * 0.5;
        cupL.position.set(-0.48, -0.14, 0);
        const padL = new T.Mesh(new T.TorusGeometry(0.18, 0.06, 10, 20), M.washi);
        padL.rotation.y = Math.PI * 0.5;
        padL.position.set(-0.39, -0.14, 0);
        const cupR = new T.Mesh(new T.CylinderGeometry(0.22, 0.24, 0.18, 20), M.obsidian);
        cupR.rotation.z = Math.PI * 0.5;
        cupR.position.set(0.48, -0.14, 0);
        const padR = new T.Mesh(new T.TorusGeometry(0.18, 0.06, 10, 20), M.washi);
        padR.rotation.y = Math.PI * 0.5;
        padR.position.set(0.39, -0.14, 0);
        root.add(band, innerBand, cupL, padL, cupR, padR);
        break;
      }
      case 4: {
        // FIG. 04: Faceted Match Football & Orbit Passing Ring
        const ball = new T.Mesh(new T.IcosahedronGeometry(0.52, 1), M.washi);
        const core = new T.Mesh(new T.IcosahedronGeometry(0.535, 0), M.obsidian);
        core.scale.setScalar(0.99);
        const passArc = new T.Mesh(new T.TorusGeometry(0.72, 0.028, 10, 32), M.celadon);
        passArc.rotation.set(Math.PI * 0.42, 0.28, 0);
        const marker = new T.Mesh(new T.SphereGeometry(0.08, 10, 8), M.brass);
        marker.position.set(0.70, 0.14, 0);
        root.add(ball, core, passArc, marker);
        break;
      }
      case 5: {
        // FIG. 05: Man City Tactical Slate & Spatial Passing Arc
        const pitch = new T.Mesh(new T.BoxGeometry(1.18, 0.10, 0.84), M.cedar);
        pitch.position.y = -0.18;
        const border = new T.Mesh(new T.BoxGeometry(1.06, 0.115, 0.72), M.obsidian);
        border.position.y = -0.175;
        const centerCircle = new T.Mesh(new T.TorusGeometry(0.18, 0.018, 8, 24), M.celadon);
        centerCircle.rotation.x = Math.PI * 0.5;
        centerCircle.position.y = -0.11;
        const arc = new T.Mesh(new T.TorusGeometry(0.42, 0.032, 10, 24, Math.PI), M.celadon);
        arc.position.set(0, -0.10, 0);
        arc.rotation.y = 0.24;
        const p1 = new T.Mesh(new T.SphereGeometry(0.085, 12, 10), M.brass);
        p1.position.set(-0.40, -0.05, 0.10);
        const p2 = new T.Mesh(new T.SphereGeometry(0.085, 12, 10), M.washi);
        p2.position.set(0.40, -0.05, -0.10);
        const p3 = new T.Mesh(new T.SphereGeometry(0.075, 12, 10), M.celadon);
        p3.position.set(0.04, 0.32, 0);
        root.add(pitch, border, centerCircle, arc, p1, p2, p3);
        break;
      }
      case 6: {
        // FIG. 06: Midnight Kickoff Dial & Stadium Light Ring
        const rim = new T.Mesh(new T.TorusGeometry(0.52, 0.068, 12, 28), M.obsidian);
        const face = new T.Mesh(new T.CylinderGeometry(0.48, 0.48, 0.06, 26), M.cedar);
        face.rotation.x = Math.PI * 0.5;
        const handH = new T.Mesh(new T.BoxGeometry(0.055, 0.26, 0.04), M.brass);
        handH.position.set(0.07, 0.08, 0.06);
        handH.rotation.z = -0.58;
        const handM = new T.Mesh(new T.BoxGeometry(0.04, 0.36, 0.04), M.washi);
        handM.position.set(-0.08, 0.10, 0.08);
        handM.rotation.z = 0.72;
        const centerPin = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), M.vermilion);
        centerPin.position.z = 0.09;
        const stand = new T.Mesh(new T.BoxGeometry(0.54, 0.08, 0.18), M.brass);
        stand.position.y = -0.56;
        root.add(rim, face, handH, handM, centerPin, stand);
        break;
      }
      case 7: {
        // FIG. 07: Conversational AI — Calm Dual-Mirror Optical Prism
        const plinth = new T.Mesh(new T.CylinderGeometry(0.54, 0.60, 0.14, 6), M.cedar);
        plinth.position.y = -0.46;
        const prism = new T.Mesh(new T.CylinderGeometry(0.46, 0.46, 0.90, 3), M.glass);
        prism.position.y = 0.08;
        const mirrorCore = new T.Mesh(new T.BoxGeometry(0.05, 0.84, 0.64), M.brass);
        mirrorCore.position.y = 0.08;
        const halo = new T.Mesh(new T.TorusGeometry(0.56, 0.025, 10, 28), M.celadon);
        halo.rotation.x = Math.PI * 0.5;
        halo.position.y = 0.08;
        root.add(plinth, mirrorCore, prism, halo);
        break;
      }
      case 8: {
        // FIG. 08: Vibe Coding — Tactile Keycap & Floating Crystal Nodes
        const base = new T.Mesh(new T.BoxGeometry(1.12, 0.20, 1.12), M.cedar);
        base.position.y = -0.34;
        const plate = new T.Mesh(new T.BoxGeometry(1.00, 0.05, 1.00), M.brass);
        plate.position.y = -0.21;
        const cap = new T.Mesh(new T.CylinderGeometry(0.42, 0.54, 0.48, 4), M.washi);
        cap.rotation.y = Math.PI * 0.25;
        cap.position.y = 0.08;
        const spark = new T.Mesh(new T.OctahedronGeometry(0.18, 0), M.celadon);
        spark.position.set(0, 0.56, 0);
        const ring = new T.Mesh(new T.TorusGeometry(0.32, 0.02, 8, 24), M.brass);
        ring.rotation.x = Math.PI * 0.42;
        ring.position.set(0, 0.52, 0);
        root.add(base, plate, cap, spark, ring);
        break;
      }
      default: {
        // FIG. 09: Quiet Garden Archive — Miniature Pavilion Roof & Rolled Scroll
        const deck = new T.Mesh(new T.BoxGeometry(1.08, 0.10, 0.88), M.hinoki);
        deck.position.y = -0.36;
        const pillarL = new T.Mesh(new T.BoxGeometry(0.09, 0.58, 0.09), M.cedar);
        pillarL.position.set(-0.38, -0.02, -0.26);
        const pillarR = new T.Mesh(new T.BoxGeometry(0.09, 0.58, 0.09), M.cedar);
        pillarR.position.set(0.38, -0.02, -0.26);
        const roof = new T.Mesh(new T.ConeGeometry(0.84, 0.34, 4), M.obsidian);
        roof.rotation.y = Math.PI * 0.25;
        roof.position.y = 0.40;
        const ridge = new T.Mesh(new T.BoxGeometry(0.46, 0.06, 0.08), M.brass);
        ridge.position.y = 0.58;
        const scroll = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.62, 16), M.washi);
        scroll.rotation.z = Math.PI * 0.5;
        scroll.position.set(0, -0.20, 0.14);
        root.add(deck, pillarL, pillarR, roof, ridge, scroll);
        break;
      }
    }

    // Store composed three-quarter starting pose on inner group
    root.rotation.set(0.24, -0.46, 0.06);
    const pivot = new T.Group();
    pivot.add(root);
    return pivot;
  }

  function buildSceneForCode(T, code) {
    const scene = new T.Scene();
    const key = new T.DirectionalLight(0xfff1d6, 2.4);
    key.position.set(2.4, 3.2, 2.8);
    const rim = new T.DirectionalLight(0x9ed4c8, 1.35);
    rim.position.set(-2.6, 1.4, -2.0);
    const fill = new T.AmbientLight(0xdbe4d8, 0.65);
    scene.add(key, rim, fill);
    const pivot = buildCraftMesh(T, code);
    scene.add(pivot);
    return { scene, pivot };
  }

  function ensureRenderer() {
    if (renderer) return Promise.resolve(true);
    if (loadingPromise) return loadingPromise;
    if (typeof window.GardenLoadThree !== 'function') return Promise.resolve(false);
    loadingPromise = window.GardenLoadThree().then((T) => {
      if (!T) return false;
      THREE = T;
      hostCanvas = document.createElement('canvas');
      hostCanvas.width = SIZE;
      hostCanvas.height = SIZE;
      renderer = new T.WebGLRenderer({
        canvas: hostCanvas,
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
      renderer.setPixelRatio(1);
      renderer.setSize(SIZE, SIZE, false);
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      camera = new T.PerspectiveCamera(34, 1, 0.1, 20);
      camera.position.set(0, 0.36, 3.15);
      camera.lookAt(0, 0, 0);
      return true;
    }).catch(() => false);
    return loadingPromise;
  }

  function renderCard(card) {
    if (!renderer || !card.scene || !card.ctx2d) return;
    card.pivot.rotation.y = card.yaw;
    card.pivot.rotation.x = card.pitch;
    renderer.clear();
    renderer.render(card.scene, camera);
    card.ctx2d.clearRect(0, 0, card.canvas.width, card.canvas.height);
    card.ctx2d.drawImage(hostCanvas, 0, 0, card.canvas.width, card.canvas.height);
    card.dirty = false;
  }

  function step(now) {
    rafId = 0;
    if (!renderer || !sectionVisible || document.hidden) {
      lastNow = 0;
      return;
    }
    const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000)) : 0.016;
    lastNow = now;
    const blocked = isMotionBlocked();
    const damp = blocked ? 1 : 1 - Math.exp(-10 * dt);
    let keepGoing = false;

    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      if (!c.scene) continue;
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
      if (c.dirty) renderCard(c);
    }

    if (keepGoing && !blocked) {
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
    if (!listEl) return;
    cards = [...listEl.querySelectorAll('.craft-plate-row')].map((row) => {
      const canvas = row.querySelector('.craft-obj-canvas');
      if (!canvas) return null;
      const code = canvas.dataset.craftCode || 'FIG. 01';
      const ctx2d = canvas.getContext('2d');
      const card = {
        row,
        canvas,
        ctx2d,
        code,
        scene: null,
        pivot: null,
        hovered: false,
        pointerYaw: 0,
        pointerPitch: 0,
        hoverSpin: 0,
        yaw: 0,
        pitch: 0,
        dirty: true,
      };
      if (THREE) {
        const built = buildSceneForCode(THREE, code);
        card.scene = built.scene;
        card.pivot = built.pivot;
      }
      if (!row.dataset.craft3dBound) {
        row.dataset.craft3dBound = '1';
        row.addEventListener('pointerenter', () => {
          card.hovered = true;
          card.dirty = true;
          wake();
        });
        row.addEventListener('pointermove', (e) => {
          if (e.pointerType === 'touch') return;
          const r = row.getBoundingClientRect();
          const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
          const ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
          card.pointerYaw = nx * 0.7;
          card.pointerPitch = ny * 0.22;
          card.dirty = true;
          wake();
        }, { passive: true });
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
    }).filter(Boolean);

    if (renderer && sectionVisible) {
      cards.forEach((c) => { c.dirty = true; });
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
      { rootMargin: '220px 0px', threshold: 0.01 }
    );
    io.observe(toolsSection);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && sectionVisible) wake();
    });
    window.addEventListener('garden:motionchange', () => {
      cards.forEach((c) => { c.dirty = true; });
      wake();
    });
    hydrateCards();
  }

  window.GardenCraftObjects = { init, refresh };
})();
