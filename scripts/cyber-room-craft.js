/**
 * Neo-Kyoto Cyberpunk Room 07 — Procedural Materials, Textures & Studio PMREM Factory
 * Zero external image/HDR/model fetches (100% file:// offline safe, Three.js r188).
 */
(function () {
  'use strict';

  function makeBrushedMetalTexture(T, baseHex, scratchAlpha) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = baseHex || '#161f2b';
    g.fillRect(0, 0, 512, 512);
    let s = 8821;
    const rand = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let y = 0; y < 512; y++) {
      const v = Math.round(140 + rand() * 55);
      g.fillStyle = `rgba(${v},${v + 12},${v + 24},${(0.03 + rand() * (scratchAlpha || 0.05)).toFixed(3)})`;
      g.fillRect(0, y, 512, 1);
    }
    // Worn enamel lip sheen near front desk edge
    const edge = g.createLinearGradient(0, 440, 0, 512);
    edge.addColorStop(0, 'rgba(60, 242, 230, 0)');
    edge.addColorStop(0.7, 'rgba(180, 210, 224, 0.08)');
    edge.addColorStop(1, 'rgba(232, 255, 255, 0.16)');
    g.fillStyle = edge;
    g.fillRect(0, 440, 512, 72);

    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function makeConcreteWallTexture(T) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#141d2b';
    g.fillRect(0, 0, 512, 512);
    let s = 19451;
    const rand = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 4200; i++) {
      const x = rand() * 512, y = rand() * 512;
      const v = Math.round(28 + rand() * 34);
      g.fillStyle = `rgba(${v},${v + 8},${v + 18},0.22)`;
      g.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 3);
    }
    // Architectural formwork panel seams & tie holes
    g.strokeStyle = 'rgba(4, 7, 12, 0.65)';
    g.lineWidth = 2;
    g.strokeRect(2, 2, 252, 252);
    g.strokeRect(256, 2, 254, 252);
    g.strokeRect(2, 256, 252, 254);
    g.strokeRect(256, 256, 254, 254);
    g.fillStyle = 'rgba(4, 7, 12, 0.8)';
    [[40, 40], [216, 40], [40, 216], [216, 216], [296, 40], [472, 40], [296, 216], [472, 216]].forEach(([cx, cy]) => {
      g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();
    });
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(2.5, 1.5);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function makeFabricTexture(T) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#151c27';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      g.fillStyle = y % 8 === 0 ? 'rgba(60, 242, 230, 0.05)' : 'rgba(255, 255, 255, 0.04)';
      g.fillRect(0, y, 256, 2);
    }
    for (let x = 0; x < 256; x += 4) {
      g.fillStyle = x % 8 === 0 ? 'rgba(6, 10, 16, 0.32)' : 'rgba(255, 255, 255, 0.03)';
      g.fillRect(x, 0, 2, 256);
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(4, 4);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function makeSpruceWoodTexture(T) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#9d6b3b');
    grad.addColorStop(0.5, '#c28b52');
    grad.addColorStop(1, '#8c5c30');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 3) {
      g.fillStyle = x % 6 === 0 ? 'rgba(62, 34, 14, 0.16)' : 'rgba(255, 224, 178, 0.08)';
      g.fillRect(x, 0, 1.5, 256);
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  // Live Essay Terminal Screen Texture (draws real SITE_CONFIG essay onto 3D center monitor!)
  function createTerminalScreen(T) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;

    function draw(essay, idx, total) {
      g.fillStyle = '#050a12';
      g.fillRect(0, 0, 1024, 512);

      // Subtle scanlines
      g.fillStyle = 'rgba(60, 242, 230, 0.035)';
      for (let y = 0; y < 512; y += 4) g.fillRect(0, y, 1024, 1);

      // Frame border
      g.strokeStyle = 'rgba(60, 242, 230, 0.45)';
      g.lineWidth = 2;
      g.strokeRect(16, 16, 992, 480);

      // Header bar
      g.fillStyle = 'rgba(60, 242, 230, 0.12)';
      g.fillRect(16, 16, 992, 46);
      g.fillStyle = '#3cf2e6';
      g.font = '600 20px "JetBrains Mono", monospace';
      g.fillText(`XINGSU@ROOM-07 // ARCHIVE DECODER   [LOG-0${idx + 1} / 0${total}]`, 34, 46);
      g.fillStyle = '#ffaa2c';
      g.fillText((essay?.stageLabel || 'ARCHIVE').toUpperCase(), 820, 46);

      // Title
      g.fillStyle = '#eef7f6';
      g.font = '600 30px "Inter", "LXGW WenKai", sans-serif';
      const title = essay?.title || '静谧花园 · 个人档案终端';
      g.fillText(title.slice(0, 26), 36, 114);
      if (title.length > 26) g.fillText(title.slice(26, 52), 36, 152);

      // Divider
      g.fillStyle = 'rgba(60, 242, 230, 0.28)';
      g.fillRect(36, 174, 952, 2);

      // Body excerpt wrapped neatly
      g.fillStyle = '#b4cfd4';
      g.font = '400 21px "Inter", "LXGW WenKai", sans-serif';
      const body = essay?.excerpt || (essay?.content && essay.content[0]) || '';
      const charsPerLine = 38;
      let y = 218;
      for (let i = 0; i < body.length && y < 410; i += charsPerLine) {
        g.fillText(body.slice(i, i + charsPerLine), 36, y);
        y += 34;
      }

      // Tags & bottom status
      const tags = (essay?.tags || []).map((t) => `#${t}`).join('   ');
      g.fillStyle = '#3cf2e6';
      g.font = '500 18px "JetBrains Mono", monospace';
      g.fillText(tags, 36, 446);
      g.fillStyle = '#6f8e98';
      g.fillText('CLICK MONITOR OR PRESS [切屏手稿] TO CYCLE ARCHIVES · KEEP THINKING', 36, 478);

      tex.needsUpdate = true;
    }

    return { texture: tex, draw };
  }

  // Secondary telemetry oscilloscope monitor texture
  function createScopeScreen(T) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;

    function update(t, rainOn) {
      g.fillStyle = '#040810';
      g.fillRect(0, 0, 512, 512);
      g.strokeStyle = 'rgba(60, 242, 230, 0.14)';
      g.lineWidth = 1;
      for (let i = 32; i < 512; i += 48) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
      }
      g.strokeStyle = '#3cf2e6';
      g.lineWidth = 3;
      g.beginPath();
      for (let x = 24; x <= 488; x += 6) {
        const nx = (x - 24) / 464;
        const y = 210 + Math.sin(nx * 14 + t * 2.8) * 46 + Math.cos(nx * 29 - t * 4.2) * 18;
        if (x === 24) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();

      g.fillStyle = '#ffaa2c';
      g.font = '600 18px "JetBrains Mono", monospace';
      g.fillText('NEO-KYOTO // SIGNAL RECEIVER', 28, 48);
      g.fillStyle = '#eef7f6';
      g.fillText(`WEATHER: ${rainOn ? 'NIGHT RAIN [ACTIVE]' : 'CLEAR OBSIDIAN'}`, 28, 356);
      g.fillStyle = '#3cf2e6';
      g.fillText('COORD: 31.23°N 121.47°E', 28, 392);
      g.fillStyle = '#9ab7bd';
      g.fillText('AUDIO BUS: A3 MIN9 STANDBY', 28, 428);
      g.fillText('PORTAL: PAVILION.HTML READY', 28, 464);
      tex.needsUpdate = true;
    }

    update(0, true);
    return { texture: tex, update };
  }

  // Build synthetic Neo-Kyoto room PMREM reflection env (cyan window + amber tube + obsidian walls)
  function createRoomEnv(T, renderer) {
    const pmrem = new T.PMREMGenerator(renderer);
    const envScene = new T.Scene();
    envScene.background = new T.Color(0x05080f);
    // Cool cyan window softbox
    const winPanel = new T.Mesh(
      new T.PlaneGeometry(4.2, 2.4),
      new T.MeshBasicMaterial({ color: new T.Color(0.35, 1.35, 1.32), side: T.DoubleSide })
    );
    winPanel.position.set(0, 1.2, -4.0);
    envScene.add(winPanel);
    // Slim warm amber service tube
    const tube = new T.Mesh(
      new T.BoxGeometry(2.6, 0.16, 0.16),
      new T.MeshBasicMaterial({ color: new T.Color(1.6, 0.92, 0.28) })
    );
    tube.position.set(0, 2.6, -2.5);
    envScene.add(tube);
    // Subtle crimson accent strip
    const crim = new T.Mesh(
      new T.BoxGeometry(0.18, 1.4, 0.18),
      new T.MeshBasicMaterial({ color: new T.Color(1.3, 0.24, 0.44) })
    );
    crim.position.set(-3.8, 1.4, 0.4);
    envScene.add(crim);

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt;
  }

  // Crisp backlit mechanical keyboard top texture
  function makeKeyboardTexture(T) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#0c121c';
    g.fillRect(0, 0, 512, 192);
    g.strokeStyle = 'rgba(60, 242, 230, 0.45)';
    g.lineWidth = 3;
    g.strokeRect(4, 4, 504, 184);
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 15; col++) {
        if (r === 4 && col >= 4 && col <= 9) continue;
        const x = 14 + col * 32;
        const y = 16 + r * 32;
        const isAccent = (r === 0 && col === 0) || (r === 2 && col === 14);
        const isWasd = (r === 1 && col === 2) || (r === 2 && col >= 1 && col <= 3);
        g.fillStyle = isAccent ? '#ff3b6b' : isWasd ? '#183c48' : '#1b2636';
        g.fillRect(x, y, 26, 24);
        g.strokeStyle = isWasd ? 'rgba(60, 242, 230, 0.85)' : 'rgba(180, 220, 228, 0.22)';
        g.lineWidth = 1;
        g.strokeRect(x, y, 26, 24);
      }
    }
    // Spacebar with cyan legend strip
    g.fillStyle = '#182434';
    g.fillRect(14 + 4 * 32, 16 + 4 * 32, 6 * 32 - 6, 24);
    g.fillStyle = '#3cf2e6';
    g.fillRect(14 + 6 * 32, 26 + 4 * 32, 52, 4);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  // Procedural 256x256 shelf cartridge label texture (zero CORS/file:// issues)
  function makeMiniCartridgeTexture(T, code, title, tag, accentHex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#0e1520';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = accentHex;
    g.fillRect(12, 12, 232, 34);
    g.fillStyle = '#060a10';
    g.font = '700 16px "JetBrains Mono", monospace';
    g.fillText(`${code} // ${tag}`, 20, 35);

    g.strokeStyle = accentHex;
    g.lineWidth = 2;
    g.beginPath(); g.arc(128, 114, 38, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#e8ffff';
    g.lineWidth = 1.5;
    g.strokeRect(108, 94, 40, 40);
    g.fillStyle = accentHex;
    g.beginPath(); g.arc(128, 114, 5, 0, Math.PI * 2); g.fill();

    g.fillStyle = '#eef7f6';
    g.font = '600 20px "Inter", sans-serif';
    g.fillText(title, 18, 192);
    for (let i = 0; i < 24; i++) {
      g.fillStyle = i % 4 === 0 ? accentHex : 'rgba(232, 255, 255, 0.55)';
      g.fillRect(18 + i * 7, 212, (i % 3) + 1.5, 22);
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  window.CyberRoomCraft = {
    makeBrushedMetalTexture,
    makeConcreteWallTexture,
    makeFabricTexture,
    makeSpruceWoodTexture,
    makeKeyboardTexture,
    makeMiniCartridgeTexture,
    createTerminalScreen,
    createScopeScreen,
    createRoomEnv,
  };
})();
