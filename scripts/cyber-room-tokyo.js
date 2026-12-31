/* Room 07 · Shibuya glass, elevated terrace and near-field skyline. */
(function () {
  'use strict';
  window.CyberRoomParts = window.CyberRoomParts || {};
  window.CyberRoomParts.tokyo = function (ctx) {
    const { T, scene, materials, craft, addSolid, addInstanced, camera, renderer } = ctx;
    const shell = new T.Group(),
      city = new T.Group();
    scene.add(shell, city);
    const steel = materials.get('dark-steel'),
      wall = materials.get('wall');
    const unit = new T.BoxGeometry();
    const still = { pick: false, cast: false, receive: false };
    const block = (mat, x, y, z, sx, sy, sz, interact) =>
      addSolid(shell, unit, mat, x, y, z, { sx, sy, sz, cast: false, interact, pick: !!interact });
    const temp = new T.Object3D();
    function matrix(x, y, z, sx, sy, sz, ry = 0) {
      temp.position.set(x, y, z);
      temp.scale.set(sx, sy, sz);
      temp.rotation.set(0, ry, 0);
      temp.updateMatrix();
      return temp.matrix.clone();
    }

    // A single curtain wall leaves a clear sightline through to the rail deck.
    block(materials.get('ceiling'), 0, 3.2, 0, 4.8, 0.1, 4.3);
    block(wall, 0, 1.56, 2.16, 4.7, 3.2, 0.12);
    for (const side of [-1, 1]) block(wall, 2.36 * side, 1.56, 0, 0.12, 3.2, 4.3);
    const frames = [-2.28, -1.51, -0.38, 0.5, 1.58, 2.28].map((x) =>
      matrix(x, 1.57, -2.08, 0.021, 3.14, 0.052),
    );
    for (const y of [0.036, 3.11]) frames.push(matrix(0, y, -2.08, 4.6, 0.072, 0.09));
    for (const side of [-1, 1]) {
      frames.push(matrix(side * 2.28, 0.05, 0, 0.035, 0.1, 4.18));
      frames.push(matrix(side * 2.12, 3.02, 0, 0.36, 0.22, 4.2));
    }
    addInstanced(shell, unit, steel, frames, still);
    const shelfLight = new T.MeshBasicMaterial({ color: new T.Color(2.8, 1.14, 0.34) });
    for (const side of [-1, 1]) block(shelfLight, side * 2.03, 2.9, 0, 0.024, 0.017, 4.2);
    const glass = new T.MeshPhysicalMaterial({
      color: 0x789ad3,
      transparent: true,
      opacity: 0.013,
      roughness: 0.48,
      metalness: 0.04,
      depthWrite: false,
      side: T.DoubleSide,
    });
    block(glass, 0, 1.57, -2.1, 4.58, 3.13, 0.008, 'window');

    // The doorway and a recessed amber strip are visible when looking back from the terrace.
    const walnut = new T.MeshStandardMaterial({
      map: materials.get('spruce').map,
      color: 0x48332a,
      roughness: 0.59,
    });
    block(walnut, 0.12, 1.12, 2.075, 1.03, 2.24, 0.045);
    const jamb = [matrix(0.12, 2.256, 2.052, 1.12, 0.044, 0.07)];
    for (const x of [-0.414, 0.654]) jamb.push(matrix(x, 1.12, 2.052, 0.045, 2.24, 0.07));
    jamb.push(matrix(0.48, 1.02, 2.026, 0.067, 0.26, 0.018), matrix(0.42, 1.04, 1.987, 0.18, 0.023, 0.025));
    addInstanced(shell, unit, steel, jamb, still);
    block(shelfLight, 0.12, 0.014, 2.045, 1.01, 0.012, 0.015);
    block(shelfLight, 0.12, 2.298, 2.054, 0.27, 0.009, 0.036);
    const battens = [];
    for (let i = 0; i < 22; i++) battens.push(matrix(0.74 + i * 0.071, 1.57, 2.066, 0.046, 3.15, 0.055));
    addInstanced(shell, unit, walnut, battens, still);
    // Recessed cantilever deck with low-iron glass parapet and satin rail.
    block(steel, 0, -0.095, -3.19, 5.4, 0.17, 2.18);
    const floor = materials.get('floor');
    block(floor, 0, -0.007, -3.19, 5.38, 0.02, 2.18);
    block(glass, 0, 0.48, -4.27, 5.4, 0.96, 0.012, 'balcony');
    block(steel, 0, 0.965, -4.27, 5.4, 0.028, 0.036, 'balcony');
    const posts = [];
    for (const x of [-2.68, -1.34, 1.34, 2.68]) posts.push(matrix(x, 0.48, -4.27, 0.023, 0.96, 0.032));
    for (const x of [-2.68, 2.68]) {
      posts.push(matrix(x, 0.965, -3.19, 0.034, 0.028, 2.18));
      block(glass, x, 0.48, -3.19, 0.012, 0.96, 2.18, 'balcony');
    }
    addInstanced(shell, unit, steel, posts, still);
    ctx.addStation({
      id: 'balcony',
      label: '06',
      pos: [0, 1.67, -3.41],
      target: [0.85, 1.48, -15],
      yawLimit: 2 * Math.PI,
      pitchLimit: 0.63,
      rainBias: 0.22,
      balcony: true,
    });
    ctx.addInteractive({
      key: 'balcony',
      code: 'VISTA // 06',
      title: '露台 · 东京夜航',
      desc: '沿着高架向远处看，列车从两座广告塔之间穿过。拖动视角可环视整座城市。',
      station: 5,
      anchor: new T.Vector3(0, 1.0, -4.27),
      actions: [
        { label: '回到窗边', id: 'window' },
        { label: '开关夜雨', id: 'rain' },
        { label: '京都茶阁 3D ↗', href: './pavilion.html' },
      ],
      onAction(id) {
        if (id === 'window') ctx.actions.focusStation(4);
        else if (id === 'rain') ctx.actions.toggleRain();
      },
    });

    let dirty = true;
    function texture(name) {
      return craft.loadCyberTexture(T, './assets/cyber/tokyo-' + name + '.webp', {
        anisotropy: 4,
        onLoad() {
          dirty = true;
          ctx.requestFrame();
        },
        onError() {
          console.error('[CyberRoom] Failed to load texture', name);
        },
      });
    }
    const sky = texture('sky');
    sky.wrapS = T.MirroredRepeatWrapping;
    sky.repeat.x = 4;
    sky.offset.x = 0.5;
    const horizon = new T.CylinderGeometry(122, 122, 154, 128, 1, true);
    addSolid(
      city,
      horizon,
      new T.MeshBasicMaterial({ map: sky, color: 0x8f9ebc, side: T.BackSide, fog: false }),
      0,
      19,
      0,
      still,
    );
    // Extend the sky above the horizon without vertically stretching the city lights.
    const dome = new T.CylinderGeometry(122, 122, 110, 128, 1, true);
    const skyUV = dome.attributes.uv;
    for (let i = 0; i < skyUV.count; i++) skyUV.setY(i, 1);
    addSolid(
      city,
      dome,
      new T.MeshBasicMaterial({ map: sky, color: 0x8f9ebc, side: T.BackSide, fog: false }),
      0,
      151,
      0,
      still,
    );
    const streets = texture('ground');
    streets.wrapS = streets.wrapT = T.MirroredRepeatWrapping;
    streets.repeat.set(5, 5);
    addSolid(
      city,
      new T.PlaneGeometry(250, 250),
      new T.MeshBasicMaterial({ map: streets, color: 0xaaaaca }),
      0,
      -28.6,
      0,
      { ...still, rx: -Math.PI / 2 },
    );
    const facade = texture('glass');
    ctx.skyGlass = facade;
    facade.wrapS = facade.wrapT = T.RepeatWrapping;
    const atlas = texture('ads');
    const cladding = new T.MeshBasicMaterial({ map: facade });
    const slabs = [],
      equipment = [],
      signs = [],
      edge = [];
    const graphite = new T.MeshBasicMaterial({ color: 0x101932 });
    function office(x, z, w, d, top, rot, ad) {
      const h = 30 + top;
      const geo = new T.BoxGeometry(w, h, d);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(
          i,
          (uv.getX(i) * (i < 8 ? d : w)) / 6.2 + Math.abs(x) * 0.21,
          (uv.getY(i) * h) / 5.9 + Math.abs(z) * 0.39,
        );
      }
      const tower = addSolid(city, geo, cladding, x, top - h / 2, z, { ...still, ry: rot });
      const cos = Math.cos(rot),
        sin = Math.sin(rot);
      const local = (u, y, v, a, b, c) => matrix(x + u * cos + v * sin, y, z - u * sin + v * cos, a, b, c, rot);
      for (let y = top; y > -16; y -= 3.96) slabs.push(local(0, y, 0, w + 0.08, 0.095, d + 0.08));
      for (let i = -3; i <= 3; i++) slabs.push(local((i * w) / 6, top - h / 2, d / 2, 0.035, h, 0.085));
      equipment.push(local(0, top + 0.28, 0, w * 0.72, 0.56, d * 0.72));
      for (let i = -2; i <= 2; i++) {
        equipment.push(local((i * w) / 7, top + 0.67, 0.12, w / 10, 0.35, d * 0.35));
        slabs.push(local((i * w) / 7, top + 0.87, 0.12, w / 11, 0.055, d * 0.28));
      }
      if (!ad) return;
      const [panel, y, width, height] = ad;
      const screenGeo = new T.PlaneGeometry(width, height);
      const coords = screenGeo.attributes.uv;
      for (let i = 0; i < 4; i++) coords.setX(i, panel / 2 + 0.004 + 0.492 * coords.getX(i));
      const screen = new T.Mesh(screenGeo, new T.MeshBasicMaterial({ map: atlas, color: 0xf4eaff }));
      screen.position.set(0, y - tower.position.y, d / 2 + 0.18);
      tower.add(screen);
      signs.push(screen);
      slabs.push(local(0, y, d / 2 + 0.1, width + 0.21, height + 0.24, 0.14));
      for (const side of [-1, 1]) {
        edge.push(local(0, y + side * (height / 2 + 0.08), d / 2 + 0.18, width + 0.2, 0.026, 0.025));
        slabs.push(local(side * width * 0.52, y, d / 2 + 0.15, 0.05, height + 0.3, 0.08));
      }
      // Vertical maintenance tracks along the digital facade.
      for (let i = -2; i <= 2; i++) slabs.push(local((i * width) / 5, y, d / 2 + 0.19, 0.012, height, 0.01));
    }
    office(-8.65, -24.7, 6.45, 5.5, 13.8, 0.46, [0, 4.7, 4.25, 7.45]);
    office(15.1, -25.3, 5.7, 5.5, 7.1, -0.69, [1, 2.44, 4.1, 7.05]);
    office(-15.9, -21.8, 5.3, 5.5, 6.7, 0.19);
    office(18.3, -14, 5.8, 5.9, 11.6, -0.26);
    office(-18.6, -10.4, 6.6, 6.7, 1.7, 0.22);
    office(10.4, -29.8, 3.8, 3.5, 0.36, -0.27);
    office(-1.8, -24.55, 3.6, 3.4, 2.0, 0.35);
    office(-10, -10, 4.8, 5, -3.55, 0.35);
    office(12, -9, 5, 6, -2.25, -0.41);
    addInstanced(city, unit, graphite, slabs, still);
    addInstanced(city, unit, new T.MeshBasicMaterial({ color: 0x27344c }), equipment, still);
    addInstanced(city, unit, new T.MeshBasicMaterial({ color: new T.Color(2.1, 0.04, 0.62) }), edge, still);
    const beacons = [],
      poles = [];
    function blade(x, y, z, label, color, w, h) {
      const mat = new T.MeshBasicMaterial({ map: craft.makeKanjiSignTexture(T, label, color) });
      mat.color.setScalar(1.32);
      addSolid(city, new T.PlaneGeometry(w, h), mat, x, y, z, { ...still, ry: Math.atan2(-x, -z) });
    }
    blade(-5.27, -0.85, -21.6, '夜行線', '#ff2a89', 0.69, 3.54);
    blade(-2.94, -1.1, -22.1, '東京電鉄', '#56deff', 0.62, 3.25);
    blade(8.17, -2, -27.13, '星空酒場', '#ff3f97', 0.77, 4);
    blade(12.33, -1, -21.4, '未来百貨', '#40dbff', 0.73, 3.64);
    for (const [x, z, y] of [
      [-2, -24.55, 2],
      [10.4, -29.8, 0.36],
      [-15.9, -21.8, 6.7],
      [15.1, -25.3, 7.1],
    ]) {
      for (let i = 0; i < 3; i++) {
        const h = 1.1 + (i === 1 ? 0.75 : 0.12);
        beacons.push(matrix(x + i * 0.46, y + h, z, 0.065, 0.085, 0.065));
        poles.push(matrix(x + i * 0.46, y + h / 2, z, 0.033, h, 0.033));
      }
    }
    addInstanced(city, unit, graphite, poles, still);
    addInstanced(city, unit, new T.MeshBasicMaterial({ color: new T.Color(5, 0.01, 0.06) }), beacons, still);
    city.traverse((obj) => obj.layers.enable(1));
    ctx.animateCallbacks.push((t) =>
      signs.forEach((s, i) => s.material.color.setScalar(0.84 + 0.09 * Math.sin(t + i))),
    );

    // Mirror only the exterior layer, at a fraction of the screen resolution.
    const mirror = new T.PerspectiveCamera();
    mirror.layers.set(1);
    const view = new T.Matrix4(),
      direction = new T.Vector3();
    const target = new T.WebGLRenderTarget(ctx.isCompact ? 192 : 448, ctx.isCompact ? 128 : 256);
    floor.map = craft.makeWetTimberTexture(T);
    floor.color.setRGB(2.5, 1.3, 0.74);
    floor.metalness = 0.14;
    floor.roughness = 0.46;
    floor.onBeforeCompile = (shader) => {
      shader.uniforms.uMirror = { value: target.texture };
      shader.uniforms.uMirrorView = { value: view };
      shader.vertexShader =
        'varying vec3 floorPos;\n' +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\n floorPos = (modelMatrix * vec4(transformed,1.)).xyz;',
        );
      shader.fragmentShader =
        'varying vec3 floorPos; uniform sampler2D uMirror; uniform mat4 uMirrorView;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          vec4 p = uMirrorView * vec4(floorPos,1.);
          vec2 st = p.xy / max(.001, p.w) * .5 + .5;
          float grain = sin(floorPos.z * 330.) * sin(floorPos.x * 5. + floorPos.z * 57.);
          st.y += .006 * grain;
          vec3 cityLight = texture2D(uMirror, st).rgb;
          for(int i=1;i<=3;i++){
            vec2 off = vec2(.001, .009) * float(i);
            cityLight += texture2D(uMirror, st+off).rgb + texture2D(uMirror, st-off).rgb;
          }
          vec3 toward = normalize(floorPos - cameraPosition);
          float aperture = 1. - smoothstep(2.12,2.36,abs(floorPos.x + toward.x * (floorPos.z+2.1) / max(.001,-toward.z)));
          outgoingLight = diffuseColor.rgb * .57 + min(outgoingLight, vec3(.07)) * .12 + cityLight * aperture * (.080 + grain*.013) * smoothstep(.2,.8,-toward.z);
          #include <opaque_fragment>`,
        );
    };
    block(floor, 0, -0.04, 0, 4.6, 0.08, 4.2);
    let last = -1;
    ctx.updateReflection = (t, paused) => {
      camera.getWorldDirection(direction);
      if (direction.z > -0.1 || camera.position.z < -2.1) return;
      if (!dirty && !paused && t - last < (ctx.isCompact ? 0.23 : 0.1)) return;
      dirty = false;
      last = t;
      mirror.position.copy(camera.position);
      mirror.position.y *= -1;
      direction.y *= -1;
      mirror.lookAt(direction.add(mirror.position));
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      mirror.updateMatrixWorld();
      view.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
      const shadow = renderer.shadowMap.enabled;
      renderer.shadowMap.enabled = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
      ctx.mirrorCalls = renderer.info.render.calls;
      renderer.setRenderTarget(null);
      renderer.shadowMap.enabled = shadow;
    };

    // Woven inset under the instruments, clear of the floor reflection.
    const rug = document.createElement('canvas');
    rug.width = 768;
    rug.height = 512;
    const weave = rug.getContext('2d');
    weave.fillStyle = '#39272a';
    weave.fillRect(0, 0, 768, 512);
    for (let i = 0; i < 6; i++) {
      const edge = [9, 14, 20, 39, 48, 52][i];
      weave.strokeStyle = ['#a67043', '#31283a', '#c88e56', '#ab7249', '#291d27', '#bc774d'][i];
      weave.lineWidth = i % 2 ? 2 : 4;
      weave.strokeRect(edge, edge, 768 - 2 * edge, 512 - 2 * edge);
    }
    for (let row = 0; row < 13; row++) {
      for (let col = 0; col < 21; col++) {
        weave.save();
        weave.translate(74 + 31 * col, 70 + 31 * row);
        weave.rotate(Math.PI / 4);
        weave.strokeStyle = (col + row) % 2 ? '#6d4740' : '#af7955';
        weave.lineWidth = 3;
        weave.strokeRect(-8, -8, 16, 16);
        weave.fillStyle = '#252232';
        weave.fillRect(-5, -5, 10, 10);
        weave.restore();
      }
    }
    weave.fillStyle = 'rgba(0,0,0,.34)';
    for (let y = 0; y < 512; y += 3) weave.fillRect(0, y, 768, 1);
    const carpet = new T.CanvasTexture(rug);
    carpet.colorSpace = T.SRGBColorSpace;
    carpet.anisotropy = 4;
    addSolid(
      shell,
      new T.PlaneGeometry(1.46, 0.96),
      new T.MeshStandardMaterial({ map: carpet, roughness: 1 }),
      1.48,
      0.002,
      -0.842,
      { rx: -Math.PI / 2, pick: false, cast: false },
    );

    // Rain stays outside the glazing. Each streak is animated in the vertex shader.
    const drops = new T.BufferGeometry(),
      positions = [];
    let seed = 77;
    const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < (ctx.isCompact ? 1800 : 5200); i++) {
      const x = (rand() - 0.5) * 28,
        y = rand() * 16,
        z = -2.18 - rand() * 16;
      positions.push(x, y, z, x, y, z);
    }
    drops.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    // Backlit water beads are attached to the pane, so they move with the window on orbit.
    const beads = document.createElement('canvas');
    beads.width = ctx.isCompact ? 1024 : 2048;
    beads.height = beads.width * 0.6875;
    const g = beads.getContext('2d');
    g.scale(beads.width / 2048, beads.width / 2048);
    for (let i = 0; i < 6100; i++) {
      const x = rand() * 2048,
        y = rand() * 1408,
        r = 0.48 + Math.pow(rand(), 6) * 2.6;
      g.fillStyle = 'rgba(5,12,28,.38)';
      g.beginPath();
      g.ellipse(x, y, r, r * 1.38, 0, 0, 2 * Math.PI);
      g.fill();
      g.fillStyle = 'rgba(182,223,255,.76)';
      g.fillRect(x - 0.55 * r, y + 0.36 * r, r * 1.05, 0.88 * r);
      if (r > 2.75) {
        const length = rand() * 94;
        const grad = g.createLinearGradient(x, y - length, x, y);
        grad.addColorStop(0, 'rgba(115,181,255,0)');
        grad.addColorStop(1, 'rgba(134,193,255,.31)');
        g.fillStyle = grad;
        g.fillRect(x - 0.5, y - length, 1.25, length);
      }
    }
    const beadTex = new T.CanvasTexture(beads);
    beadTex.colorSpace = T.SRGBColorSpace;
    const paneRain = addSolid(
      shell,
      new T.PlaneGeometry(4.6, 3.16),
      new T.MeshBasicMaterial({ map: beadTex, transparent: true, opacity: 0.67, depthWrite: false }),
      0,
      1.57,
      -2.091,
      still,
    );
    const streaks = new T.LineSegments(
      drops,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time: { value: 0 } },
        vertexShader: `
        uniform float time;
        varying float vLight;
        void main() {
          float tip = float(gl_VertexID % 2);
          float r = fract(position.x * 24.21);
          vec3 p = position;
          p.y = mod(p.y - time * (6. + r * 3.), 16.) - 7. - tip * (.065 + .13*r);
          p.x += tip * .008;
          vLight = (.021 + .057*r)*(1.-tip);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        }`,
        fragmentShader: 'varying float vLight; void main(){gl_FragColor=vec4(.54,.76,1.,vLight);}',
      }),
    );
    streaks.frustumCulled = false;
    scene.add(streaks);
    ctx.animateCallbacks.push((t, dt, state) => {
      paneRain.visible = streaks.visible = state.rainActive;
      streaks.material.uniforms.time.value = t;
    });
  };
})();
