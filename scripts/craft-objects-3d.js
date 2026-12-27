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
        // FIG. 01: Topre 45g Electrostatic Keyboard Keycap + Switch Housing
        const base = new T.Mesh(new T.BoxGeometry(1.18, 0.22, 1.18), M.cedar);
        base.position.y = -0.34;
        const plate = new T.Mesh(new T.BoxGeometry(1.06, 0.06, 1.06), M.brass);
        plate.position.y = -0.20;
        const cap = new T.Mesh(new T.CylinderGeometry(0.46, 0.58, 0.56, 4), M.washi);
        cap.rotation.y = Math.PI * 0.25;
        cap.position.y = 0.12;
        const accent = new T.Mesh(new T.BoxGeometry(0.32, 0.06, 0.08), M.vermilion);
        accent.position.set(0, 0.41, 0.18);
        root.add(base, plate, cap, accent);
        break;
      }
      case 2: {
        // FIG. 02: Grid Notebook & Extra-Fine Brass Fountain Pen
        const book = new T.Mesh(new T.BoxGeometry(1.06, 0.16, 1.24), M.washi);
        book.position.set(-0.08, -0.24, 0);
        const cover = new T.Mesh(new T.BoxGeometry(1.10, 0.05, 1.28), M.cedar);
        cover.position.set(-0.08, -0.33, 0);
        const penGrp = new T.Group();
        const barrel = new T.Mesh(new T.CylinderGeometry(0.08, 0.095, 1.08, 14), M.obsidian);
        const ring = new T.Mesh(new T.CylinderGeometry(0.10, 0.10, 0.08, 14), M.brass);
        ring.position.y = 0.14;
        const nib = new T.Mesh(new T.ConeGeometry(0.075, 0.30, 8), M.brass);
        nib.position.y = -0.68;
        nib.rotation.z = Math.PI;
        penGrp.add(barrel, ring, nib);
        penGrp.rotation.set(0.32, 0.1, -0.78);
        penGrp.position.set(0.14, 0.16, 0.12);
        root.add(cover, book, penGrp);
        break;
      }
      case 3: {
        // FIG. 03: 3000K Brass Architect Desk Lamp
        const foot = new T.Mesh(new T.CylinderGeometry(0.42, 0.48, 0.10, 20), M.cedar);
        foot.position.y = -0.52;
        const stem = new T.Mesh(new T.CylinderGeometry(0.045, 0.055, 0.96, 12), M.brass);
        stem.position.set(-0.18, -0.02, 0);
        stem.rotation.z = -0.24;
        const shade = new T.Mesh(new T.ConeGeometry(0.46, 0.42, 20, 1, true), M.brass);
        shade.position.set(0.16, 0.34, 0);
        shade.rotation.z = -0.52;
        const bulb = new T.Mesh(new T.SphereGeometry(0.14, 14, 10), M.washi);
        bulb.position.set(0.24, 0.22, 0);
        root.add(foot, stem, shade, bulb);
        break;
      }
      case 4: {
        // FIG. 04: Obsidian Vault — Faceted Obsidian Crystal + Celadon Orbit Ring
        const crystal = new T.Mesh(new T.OctahedronGeometry(0.62, 0), M.obsidian);
        crystal.scale.set(0.84, 1.18, 0.84);
        const halo = new T.Mesh(new T.TorusGeometry(0.68, 0.032, 10, 32), M.celadon);
        halo.rotation.set(Math.PI * 0.42, 0.25, 0);
        const pin = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), M.brass);
        pin.position.set(0.68, 0.12, 0);
        root.add(crystal, halo, pin);
        break;
      }
      case 5: {
        // FIG. 05: iA Writer — Curved Archival Sheet & Brass Paperweight
        const sheet = new T.Mesh(new T.BoxGeometry(0.96, 1.18, 0.06), M.washi);
        sheet.rotation.x = -0.28;
        const bar = new T.Mesh(new T.BoxGeometry(0.84, 0.13, 0.18), M.brass);
        bar.position.set(0, -0.26, 0.18);
        const rule1 = new T.Mesh(new T.BoxGeometry(0.62, 0.035, 0.02), M.cedar);
        rule1.position.set(-0.08, 0.24, 0.05);
        rule1.rotation.x = -0.28;
        const rule2 = new T.Mesh(new T.BoxGeometry(0.46, 0.035, 0.02), M.celadon);
        rule2.position.set(-0.16, 0.06, 0.09);
        rule2.rotation.x = -0.28;
        root.add(sheet, bar, rule1, rule2);
        break;
      }
      case 6: {
        // FIG. 06: Readwise Pocket Book with Vermilion Bookmark
        const spine = new T.Mesh(new T.BoxGeometry(0.24, 1.14, 0.88), M.cedar);
        spine.position.x = -0.34;
        const pages = new T.Mesh(new T.BoxGeometry(0.74, 1.06, 0.80), M.washi);
        pages.position.x = 0.08;
        const cover = new T.Mesh(new T.BoxGeometry(0.78, 1.14, 0.06), M.hinoki);
        cover.position.set(0.08, 0, 0.43);
        const ribbon = new T.Mesh(new T.BoxGeometry(0.14, 0.44, 0.03), M.vermilion);
        ribbon.position.set(0.24, -0.58, 0.18);
        ribbon.rotation.z = 0.18;
        root.add(spine, pages, cover, ribbon);
        break;
      }
      case 7: {
        // FIG. 07: Native WebGL2 Optical Glass Prism on Charred Plinth
        const plinth = new T.Mesh(new T.CylinderGeometry(0.56, 0.62, 0.16, 6), M.cedar);
        plinth.position.y = -0.46;
        const prism = new T.Mesh(new T.CylinderGeometry(0.48, 0.48, 0.92, 3), M.glass);
        prism.position.y = 0.08;
        const core = new T.Mesh(new T.CylinderGeometry(0.20, 0.20, 0.86, 3), M.celadon);
        core.position.y = 0.08;
        root.add(plinth, core, prism);
        break;
      }
      case 8: {
        // FIG. 08: Optical Extraction Lens Barrel
        const outer = new T.Mesh(new T.CylinderGeometry(0.52, 0.56, 0.78, 24), M.obsidian);
        outer.rotation.x = Math.PI * 0.42;
        const ring = new T.Mesh(new T.TorusGeometry(0.54, 0.05, 10, 24), M.brass);
        ring.position.set(0, 0.04, 0.18);
        ring.rotation.x = -0.25;
        const glass = new T.Mesh(new T.SphereGeometry(0.42, 18, 12), M.glass);
        glass.scale.set(1, 1, 0.34);
        glass.position.set(0, 0.10, 0.34);
        glass.rotation.x = -0.25;
        root.add(outer, ring, glass);
        break;
      }
      default: {
        // FIG. 09: Precision Caliper / Brass Loupe Frame
        const ring = new T.Mesh(new T.TorusGeometry(0.48, 0.075, 14, 28), M.brass);
        const lens = new T.Mesh(new T.CylinderGeometry(0.44, 0.44, 0.06, 24), M.glass);
        lens.rotation.x = Math.PI * 0.5;
        const handle = new T.Mesh(new T.CylinderGeometry(0.065, 0.085, 0.54, 12), M.cedar);
        handle.position.set(0.36, -0.48, 0);
        handle.rotation.z = 0.65;
        const tick = new T.Mesh(new T.BoxGeometry(0.24, 0.04, 0.04), M.celadon);
        tick.position.set(-0.48, 0, 0.06);
        root.add(ring, lens, handle, tick);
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
