/**
 * Genuine 3D Readable Archival Book (40-Segment Curved Page Turn)
 * Adapted from MengTo/Skills: agent-skills/3d/build-readable-3d-books/scripts/turn-leaf.mjs
 * Lazy-loaded via window.GardenLoadThree() ONLY when the user opens "3D 翻书 ↗" in Chapter 2,
 * and disposes every GPU buffer, texture, and renderer cleanly upon close.
 */
(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }

  // Exact MengTo turn-leaf.mjs strip integration — preserves exact paper width through the curl
  function turnLeaf(geometry, progress) {
    const { width, height, widthSegments: nx, heightSegments: ny } = geometry.parameters;
    const pos = geometry.attributes.position;
    const t = Math.min(1, Math.max(0, progress));
    const curl = 0.82 * Math.sin(Math.PI * t);
    let x = 0, z = 0;
    for (let i = 0; i <= nx; i++) {
      if (i > 0) {
        const u = (i - 0.5) / nx;
        const angle = Math.PI * t + curl * (0.5 - u);
        x += (Math.cos(angle) * width) / nx;
        z += (Math.sin(angle) * width) / nx;
      }
      for (let row = 0; row <= ny; row++) {
        pos.setXYZ(row * (nx + 1) + i, x, height * (0.5 - row / ny), z);
      }
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }

  // Wrap Chinese & mixed prose cleanly inside Canvas2D book pages
  function wrapLines(ctx, text, maxWidth) {
    const lines = [];
    let line = '';
    for (const ch of text) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function bakePageTexture(T, note, idx, total, side) {
    const W = 768, H = 1024;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');

    // Warm archival washi paper gradient + subtle gutter shadow
    const bg = g.createLinearGradient(side === 'left' ? W : 0, 0, side === 'left' ? 0 : W, 0);
    bg.addColorStop(0, '#e5dcc7');
    bg.addColorStop(0.08, '#f5efe0');
    bg.addColorStop(0.92, '#f8f3e7');
    bg.addColorStop(1, '#ede5d2');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // Subtle paper fiber lines
    g.fillStyle = 'rgba(92, 76, 52, 0.035)';
    for (let y = 24; y < H; y += 16) {
      g.fillRect(0, y, W, 1);
    }

    // Editorial frame border
    g.strokeStyle = 'rgba(84, 72, 52, 0.24)';
    g.lineWidth = 1.5;
    g.strokeRect(54, 58, W - 108, H - 116);

    const padX = 88;
    const innerW = W - padX * 2;

    const curNo = String(idx + 1).padStart(2, '0');
    const totNo = String(total).padStart(2, '0');

    if (side === 'left') {
      // Left page: Archival chapter folio plate, botanical emblem, excerpt, tags & links
      g.fillStyle = '#6c5f4c';
      g.font = '500 20px "JetBrains Mono", monospace';
      g.fillText(`FOLIO ${curNo} / ${totNo}  ·  ${note.date}`, padX, 118);

      // Decorative seal pill
      g.fillStyle = note.stage === 'evergreen' ? '#365840' : note.stage === 'bud' ? '#8c652c' : '#4a6e77';
      g.fillRect(padX, 146, 128, 36);
      g.fillStyle = '#faf5e8';
      g.font = '500 20px "LXGW WenKai Local", "LXGW WenKai", "Kaiti SC", Georgia, serif';
      g.fillText(note.stageLabel, padX + 20, 171);

      // Fine ink illustration motif (minimalist botanical pine branch & circle)
      g.save();
      g.translate(W * 0.5, 365);
      g.strokeStyle = 'rgba(38, 54, 42, 0.22)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(0, 0, 108, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = 'rgba(34, 49, 39, 0.72)';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(-78, 54);
      g.quadraticCurveTo(-10, 6, 72, -48);
      g.stroke();
      for (let b = 0; b < 5; b++) {
        const bx = -46 + b * 24;
        const by = 32 - b * 16;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx - 16, by - 30);
        g.moveTo(bx, by);
        g.lineTo(bx + 26, by - 12);
        g.stroke();
      }
      // Small vermilion stamp
      g.fillStyle = '#9e2b1d';
      g.fillRect(54, 34, 34, 34);
      g.fillStyle = '#f8f2e4';
      g.font = '600 18px "LXGW WenKai Local", "LXGW WenKai", "Kaiti SC", serif';
      g.fillText('静', 62, 57);
      g.restore();

      // Excerpt block
      g.fillStyle = '#332c22';
      g.font = '500 28px "LXGW WenKai Local", "LXGW WenKai", "Kaiti SC", Georgia, serif';
      let y = 556;
      for (const line of wrapLines(g, note.title, innerW)) {
        g.fillText(line, padX, y);
        y += 42;
      }

      g.strokeStyle = 'rgba(92, 76, 52, 0.28)';
      g.beginPath();
      g.moveTo(padX, y + 6);
      g.lineTo(padX + 120, y + 6);
      g.stroke();

      g.fillStyle = '#53493a';
      g.font = '400 22px "LXGW WenKai Local", "LXGW WenKai", "Kaiti SC", Georgia, serif';
      y += 44;
      for (const line of wrapLines(g, note.excerpt, innerW)) {
        g.fillText(line, padX, y);
        y += 36;
      }

      // Tags footer
      g.fillStyle = '#7b6d58';
      g.font = '500 18px "JetBrains Mono", "LXGW WenKai Local", "LXGW WenKai", monospace';
      g.fillText(`# ${note.tags.join('   # ')}   ·   约 ${note.readTime}`, padX, H - 96);
    } else {
      // Right page: Full essay typography
      g.fillStyle = '#756854';
      g.font = '500 18px "JetBrains Mono", monospace';
      g.fillText(`QUIET GARDEN MANUSCRIPT · ${curNo}`, padX, 114);

      g.fillStyle = '#201b14';
      g.font = '600 32px "LXGW WenKai Local", "LXGW WenKai", "Kaiti SC", Georgia, serif';
      let y = 172;
      for (const line of wrapLines(g, note.title, innerW)) {
        g.fillText(line, padX, y);
        y += 46;
      }

      g.strokeStyle = 'rgba(114, 96, 68, 0.3)';
      g.beginPath();
      g.moveTo(padX, y - 12);
      g.lineTo(W - padX, y - 12);
      g.stroke();

      g.fillStyle = '#2c261d';
      g.font = '400 23px "LXGW WenKai Local", "LXGW WenKai", "Kaiti SC", Georgia, serif';
      y += 28;
      for (const para of note.content) {
        const isHeading = para.startsWith('## ');
        const text = isHeading ? para.slice(3) : '　　' + para;
        g.fillStyle = isHeading ? '#1e1812' : '#2c261d';
        g.font = isHeading
          ? '600 24px "LXGW WenKai Local", "LXGW WenKai", "Kaiti SC", Georgia, serif'
          : '400 23px "LXGW WenKai Local", "LXGW WenKai", "Kaiti SC", Georgia, serif';
        if (isHeading) y += 6;
        const lines = wrapLines(g, text, innerW);
        for (const ln of lines) {
          if (y > H - 118) break;
          g.fillText(ln, padX, y);
          y += 38;
        }
        y += isHeading ? 10 : 14;
        if (y > H - 118) break;
      }

      g.fillStyle = '#7a6c58';
      g.font = '500 18px "JetBrains Mono", monospace';
      g.textAlign = 'right';
      g.fillText(`— ${curNo} / ${totNo} —`, W - padX, H - 94);
      g.textAlign = 'left';
    }

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  let activeSession = null;

  async function open(startNoteId, trigger) {
    const dlg = document.getElementById('book-3d-dialog');
    const host = document.getElementById('book-3d-stage');
    const titleEl = document.getElementById('book-3d-title');
    const counterEl = document.getElementById('book-3d-counter');
    const prevBtn = document.getElementById('book-3d-prev');
    const nextBtn = document.getElementById('book-3d-next');
    const closeBtn = document.getElementById('book-3d-close');
    const fallbackBtn = document.getElementById('book-3d-text-btn');
    const statusEl = document.getElementById('book-3d-status');
    const notes = window.SITE_CONFIG?.notes?.items || [];
    if (!dlg || !host || !notes.length) return;

    const savedScrollY = window.scrollY;
    let currentIdx = Math.max(0, notes.findIndex((n) => n.id === startNoteId));
    let requestedIdx = currentIdx;

    if (!dlg.open) {
      dlg.showModal();
      window.GardenPaperCinder?.sweep(dlg, { theme: 'dark', dir: -1, duration: 1020 });
      window.GardenParticlesControl?.stop();
      window.GardenFallingLeavesSync?.();
      window.GardenWaxSealSync?.();
      window.GardenLab3DSync?.();
    }

    if (statusEl) statusEl.textContent = '正在展开 3D 实体手稿书…';
    let T;
    try {
      T = await window.GardenLoadThree();
    } catch {
      if (statusEl) statusEl.textContent = '3D 引擎未能加载，请使用平铺静读。';
      return;
    }

    // Ensure LXGW WenKai local subsets are decoded before painting page Canvas textures
    if (document.fonts && document.fonts.load) {
      await Promise.race([
        Promise.allSettled([
          document.fonts.load('400 23px "LXGW WenKai Local"', '静谧花园'),
          document.fonts.load('600 28px "LXGW WenKai Local"', '静谧花园'),
        ]),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    }

    // Build renderer cleanly for this modal session (fully disposed on close)
    const canvas = document.createElement('canvas');
    canvas.className = 'book-3d-canvas';
    host.replaceChildren(canvas);

    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      if (statusEl) statusEl.textContent = '当前设备不支持 WebGL，请使用平铺静读。';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, 1.5, 0.1, 30);

    // Warm Kyoto study desk lighting
    const key = new T.DirectionalLight(0xfff1d8, 2.15);
    key.position.set(2.4, 4.2, 3.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const fill = new T.DirectionalLight(0xa8c6be, 0.72);
    fill.position.set(-3.0, 2.2, 2.0);
    scene.add(fill);

    const rim = new T.HemisphereLight(0xfff6e4, 0x16221b, 0.78);
    scene.add(rim);

    // Book dimensions
    const pageW = 1.48, pageH = 1.98;
    const bookGroup = new T.Group();
    scene.add(bookGroup);

    // Linen/cedar hardcover boards & spine
    const coverMat = new T.MeshStandardMaterial({ color: 0x243026, roughness: 0.78, metalness: 0.05 });
    const brassMat = new T.MeshStandardMaterial({ color: 0xc9a868, roughness: 0.35, metalness: 0.7 });
    const stackEdgeMat = new T.MeshStandardMaterial({ color: 0xe6dcc5, roughness: 0.85 });

    const leftBoard = new T.Mesh(new T.BoxGeometry(pageW + 0.09, pageH + 0.1, 0.045), coverMat);
    leftBoard.position.set(-(pageW + 0.09) * 0.5 - 0.015, 0, -0.068);
    leftBoard.receiveShadow = true;
    bookGroup.add(leftBoard);

    const rightBoard = new T.Mesh(new T.BoxGeometry(pageW + 0.09, pageH + 0.1, 0.045), coverMat);
    rightBoard.position.set((pageW + 0.09) * 0.5 + 0.015, 0, -0.068);
    rightBoard.receiveShadow = true;
    bookGroup.add(rightBoard);

    const spineMesh = new T.Mesh(new T.BoxGeometry(0.11, pageH + 0.1, 0.072), coverMat);
    spineMesh.position.set(0, 0, -0.064);
    bookGroup.add(spineMesh);

    const spineBandTop = new T.Mesh(new T.BoxGeometry(0.115, 0.03, 0.078), brassMat);
    spineBandTop.position.set(0, pageH * 0.34, -0.064);
    bookGroup.add(spineBandTop);
    const spineBandBot = spineBandTop.clone();
    spineBandBot.position.y = -pageH * 0.34;
    bookGroup.add(spineBandBot);

    // Page block stacks beneath left and right pages (thickness updates with bookmark)
    const leftBlock = new T.Mesh(new T.BoxGeometry(pageW, pageH - 0.01, 0.05), stackEdgeMat);
    leftBlock.position.set(-pageW * 0.5 - 0.008, 0, -0.024);
    bookGroup.add(leftBlock);

    const rightBlock = new T.Mesh(new T.BoxGeometry(pageW, pageH - 0.01, 0.05), stackEdgeMat);
    rightBlock.position.set(pageW * 0.5 + 0.008, 0, -0.024);
    bookGroup.add(rightBlock);

    // Lazy per-spread baked texture cache
    const spreads = new Map();
    function getSpread(i) {
      if (!spreads.has(i)) {
        spreads.set(i, {
          left: bakePageTexture(T, notes[i], i, notes.length, 'left'),
          right: bakePageTexture(T, notes[i], i, notes.length, 'right'),
        });
      }
      return spreads.get(i);
    }

    const leftMat = new T.MeshStandardMaterial({ roughness: 0.88, metalness: 0.0 });
    const rightMat = new T.MeshStandardMaterial({ roughness: 0.88, metalness: 0.0 });

    const leftPage = new T.Mesh(new T.PlaneGeometry(pageW, pageH, 1, 1), leftMat);
    leftPage.position.set(-pageW * 0.5 - 0.004, 0, 0.004);
    leftPage.receiveShadow = true;
    bookGroup.add(leftPage);

    const rightPage = new T.Mesh(new T.PlaneGeometry(pageW, pageH, 1, 1), rightMat);
    rightPage.position.set(pageW * 0.5 + 0.004, 0, 0.004);
    rightPage.receiveShadow = true;
    bookGroup.add(rightPage);

    // 40-segment curved turning leaf with distinct front & back printed UV faces
    const leafGeo = new T.PlaneGeometry(pageW, pageH, 40, 1);
    const leafFrontMat = new T.MeshStandardMaterial({ roughness: 0.86, side: T.FrontSide });
    const leafBackMat = new T.MeshStandardMaterial({ roughness: 0.86, side: T.BackSide });
    // Mirror back UVs horizontally on a paired back geometry so reverse-side type reads properly!
    const leafBackGeo = new T.PlaneGeometry(pageW, pageH, 40, 1);
    const backUv = leafBackGeo.attributes.uv;
    for (let i = 0; i < backUv.count; i++) {
      backUv.setX(i, 1 - backUv.getX(i));
    }
    backUv.needsUpdate = true;

    const leafFront = new T.Mesh(leafGeo, leafFrontMat);
    const leafBack = new T.Mesh(leafBackGeo, leafBackMat);
    leafFront.position.z = 0.01;
    leafBack.position.z = 0.009;
    leafFront.visible = false;
    leafBack.visible = false;
    bookGroup.add(leafFront, leafBack);

    function syncSpreadUI(idx) {
      const note = notes[idx];
      const sp = getSpread(idx);
      leftMat.map = sp.left;
      leftMat.needsUpdate = true;
      rightMat.map = sp.right;
      rightMat.needsUpdate = true;

      // Update left/right page stack thickness based on bookmark progress,
      // keeping the top face strictly behind the printed page planes (z = 0.004)
      const ratio = notes.length > 1 ? idx / (notes.length - 1) : 0.5;
      const leftScale = 0.35 + ratio * 0.9;
      const rightScale = 1.25 - ratio * 0.9;
      leftBlock.scale.z = leftScale;
      rightBlock.scale.z = rightScale;
      leftBlock.position.z = -0.004 - (0.05 * leftScale) * 0.5;
      rightBlock.position.z = -0.004 - (0.05 * rightScale) * 0.5;

      if (titleEl) titleEl.textContent = note.title;
      if (counterEl) counterEl.textContent = `0${idx + 1} / 0${notes.length}`;
      if (prevBtn) prevBtn.disabled = idx <= 0;
      if (nextBtn) nextBtn.disabled = idx >= notes.length - 1;
      if (statusEl) statusEl.textContent = '拖拽纸页或使用左右键翻阅实体手稿 · ESC 返回';
    }

    // Turn state machine (supports rapid consecutive turns cleanly)
    let turning = null; // { from, to, dir, progress, start }
    let liftProgress = isMotionBlocked() ? 1 : 0;
    let aimX = 0, aimY = 0, curX = 0, curY = 0;
    let raf = 0;
    let prevTime = 0;
    let disposed = false;

    function startTurn(nextIdx) {
      nextIdx = Math.max(0, Math.min(notes.length - 1, nextIdx));
      requestedIdx = nextIdx;
      if (nextIdx === currentIdx && !turning) return;

      if (isMotionBlocked()) {
        turning = null;
        leafFront.visible = leafBack.visible = false;
        currentIdx = nextIdx;
        syncSpreadUI(currentIdx);
        renderOnce(0);
        return;
      }

      if (turning) return; // Will advance toward requestedIdx automatically on turn completion

      const dir = nextIdx > currentIdx ? 1 : -1;
      const fromSp = getSpread(currentIdx);
      const toSp = getSpread(nextIdx);

      if (dir > 0) {
        // Forward turn: old left stays under, new right revealed under, leaf carries old right -> new left
        leftMat.map = fromSp.left;
        rightMat.map = toSp.right;
        leafFrontMat.map = fromSp.right;
        leafBackMat.map = toSp.left;
      } else {
        // Backward turn: new left revealed under, old right stays under, leaf carries new right -> old left
        leftMat.map = toSp.left;
        rightMat.map = fromSp.right;
        leafFrontMat.map = toSp.right;
        leafBackMat.map = fromSp.left;
      }
      leftMat.needsUpdate = rightMat.needsUpdate = true;
      leafFrontMat.needsUpdate = leafBackMat.needsUpdate = true;

      leafFront.visible = leafBack.visible = true;
      const p0 = dir > 0 ? 0 : 1;
      turnLeaf(leafGeo, p0);
      turnLeaf(leafBackGeo, p0);

      turning = { from: currentIdx, to: nextIdx, dir, start: performance.now(), duration: 660 };
      window.GardenAudio?.play('paper');
      wake();
    }

    function fitCamera() {
      const w = Math.max(240, host.clientWidth);
      const h = Math.max(240, host.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Pull camera gracefully further back on narrow mobile viewports so the full spread reads cleanly
      const dist = w / h < 1.05 ? 5.65 : w / h < 1.35 ? 4.55 : 3.92;
      camera.position.set(0, -0.32, dist);
      camera.lookAt(0, 0.02, 0);
      camera.updateProjectionMatrix();
    }

    function renderOnce(dt) {
      const blocked = isMotionBlocked();
      if (liftProgress < 1) {
        liftProgress = blocked ? 1 : Math.min(1, liftProgress + dt * 2.1);
      }
      const easeLift = 1 - Math.pow(1 - liftProgress, 3);

      const k = blocked ? 1 : 1 - Math.exp(-dt * 8);
      curX += (aimX - curX) * k;
      curY += (aimY - curY) * k;

      bookGroup.position.set(0, (1 - easeLift) * -0.45, (1 - easeLift) * -0.7);
      bookGroup.rotation.set(
        -0.14 + (1 - easeLift) * 0.34 + curY * 0.14,
        curX * 0.22,
        0
      );

      if (turning) {
        const raw = Math.min(1, (performance.now() - turning.start) / turning.duration);
        const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
        const p = turning.dir > 0 ? eased : 1 - eased;
        turnLeaf(leafGeo, p);
        turnLeaf(leafBackGeo, p);

        if (raw >= 1) {
          currentIdx = turning.to;
          turning = null;
          leafFront.visible = leafBack.visible = false;
          syncSpreadUI(currentIdx);
          if (requestedIdx !== currentIdx) {
            startTurn(currentIdx + (requestedIdx > currentIdx ? 1 : -1));
          }
        }
      }

      renderer.render(scene, camera);
    }

    let contextLost = false;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLost = true;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (statusEl) statusEl.textContent = '3D 上下文已暂停，正在恢复或可切换平铺静读。';
    }, false);
    canvas.addEventListener('webglcontextrestored', () => {
      contextLost = false;
      if (statusEl) statusEl.textContent = '';
      wake();
    }, false);

    function tick(now) {
      raf = 0;
      if (disposed || contextLost || !dlg.open || document.hidden) return;
      const dt = prevTime ? Math.min(1 / 30, (now - prevTime) / 1000) : 0.016;
      prevTime = now;
      renderOnce(dt);
      const stillMoving =
        !isMotionBlocked() &&
        (turning || liftProgress < 1 || Math.hypot(aimX - curX, aimY - curY) > 0.0025);
      if (stillMoving) {
        raf = requestAnimationFrame(tick);
      } else {
        prevTime = 0;
      }
    }

    function wake() {
      if (!disposed && !contextLost && dlg.open && !raf) {
        prevTime = 0;
        raf = requestAnimationFrame(tick);
      }
    }

    // Pointer lean + horizontal swipe/drag to turn pages
    let dragStart = null;
    const onMove = (e) => {
      if (e.pointerType === 'touch' || isMotionBlocked()) return;
      const r = host.getBoundingClientRect();
      aimX = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      aimY = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
      wake();
    };
    const onLeave = () => { aimX = 0; aimY = 0; wake(); };
    const onDown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      dragStart = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const onUp = (e) => {
      if (!dragStart) return;
      const dx = e.clientX - dragStart.x;
      const dtMs = performance.now() - dragStart.t;
      const r = host.getBoundingClientRect();
      const relX = (e.clientX - r.left) / Math.max(1, r.width);
      dragStart = null;
      if (Math.abs(dx) > 36) {
        startTurn(requestedIdx + (dx < 0 ? 1 : -1));
      } else if (Math.abs(dx) < 8 && dtMs < 400) {
        // Tap right half -> next page, tap left half -> prev page
        if (relX > 0.56) startTurn(requestedIdx + 1);
        else if (relX < 0.44) startTurn(requestedIdx - 1);
      }
    };
    const onKey = (e) => {
      if (!dlg.open) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); startTurn(requestedIdx + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); startTurn(requestedIdx - 1); }
    };

    host.addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerleave', onLeave);
    host.addEventListener('pointerdown', onDown);
    host.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKey);

    const ro = new ResizeObserver(() => { fitCamera(); renderOnce(0); });
    ro.observe(host);

    const onPrev = () => startTurn(requestedIdx - 1);
    const onNext = () => startTurn(requestedIdx + 1);
    const onClose = () => dlg.close();
    const onTextRead = () => {
      const id = notes[currentIdx]?.id;
      dlg.close();
      if (id && window.GardenRead) window.GardenRead(id, trigger);
    };

    prevBtn?.addEventListener('click', onPrev);
    nextBtn?.addEventListener('click', onNext);
    closeBtn?.addEventListener('click', onClose);
    fallbackBtn?.addEventListener('click', onTextRead);

    function dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKey);
      prevBtn?.removeEventListener('click', onPrev);
      nextBtn?.removeEventListener('click', onNext);
      closeBtn?.removeEventListener('click', onClose);
      fallbackBtn?.removeEventListener('click', onTextRead);

      for (const sp of spreads.values()) {
        sp.left.dispose();
        sp.right.dispose();
      }
      spreads.clear();
      [leftBoard.geometry, rightBoard.geometry, spineMesh.geometry, spineBandTop.geometry,
       leftBlock.geometry, rightBlock.geometry, leftPage.geometry, rightPage.geometry,
       leafGeo, leafBackGeo].forEach((geo) => geo.dispose());
      [coverMat, brassMat, stackEdgeMat, leftMat, rightMat, leafFrontMat, leafBackMat].forEach((m) => m.dispose());
      renderer.dispose();
      host.replaceChildren();
      activeSession = null;

      window.GardenParticlesControl?.start();
      window.GardenFallingLeavesSync?.();
      window.GardenWaxSealSync?.();
      window.GardenLab3DSync?.();
      if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
      if (Math.abs(window.scrollY - savedScrollY) > 4) {
        window.scrollTo({ top: savedScrollY, behavior: 'instant' });
      }
    }

    dlg.addEventListener('close', dispose, { once: true });

    syncSpreadUI(currentIdx);
    fitCamera();
    renderOnce(0);
    wake();

    activeSession = {
      sync() {
        if (isMotionBlocked() && turning) {
          currentIdx = turning.to;
          turning = null;
          leafFront.visible = leafBack.visible = false;
          syncSpreadUI(currentIdx);
        }
        renderOnce(0);
        wake();
      },
      state: () => ({ currentIdx, requestedIdx, isTurning: !!turning }),
    };
  }

  window.GardenBook3D = {
    open,
    state: () => activeSession?.state() || null,
  };
  window.GardenBook3DSync = () => activeSession?.sync();
})();
