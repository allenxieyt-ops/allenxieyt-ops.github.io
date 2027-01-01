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
    const frames = [-2.28, -1.59, -0.26, 0.7, 1.65, 2.28].map((x) =>
      matrix(x, 1.57, -2.08, 0.014, 3.14, 0.036),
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
      opacity: 0.018,
      roughness: 0.27,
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
    // A ribbed washi lamp casts a warm pool above the amplifier.
    const lampX = 2.065,
      lampZ = -1.29;
    const ledgeWood = walnut;
    block(ledgeWood, 2.095, 0.765, -1.17, 0.41, 0.038, 1.18);
    const struts = [];
    for (const z of [-1.57, -0.77]) {
      struts.push(matrix(2.26, 0.623, z, 0.038, 0.245, 0.032));
      struts.push(matrix(2.097, 0.73, z, 0.33, 0.03, 0.032));
      const m = matrix(2.104, 0.606, z, 1, 1, 1);
      m.multiply(new T.Matrix4().makeRotationZ(-0.61)).scale(new T.Vector3(0.38, 0.018, 0.02));
      struts.push(m);
    }
    addInstanced(shell, unit, steel, struts, still);
    addSolid(shell, new T.CylinderGeometry(0.072, 0.104, 0.06, 36), steel, lampX, 0.814, lampZ, still);
    const paper = new T.MeshBasicMaterial({ color: new T.Color(2.3, 0.89, 0.26) });
    paper.onBeforeCompile = (shader) => {
      shader.fragmentShader =
        'varying vec3 shadePos;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        float fibres=fract(sin(dot(floor(shadePos.xy*2048.),vec2(12.98,4.14)))*1381.);
        diffuseColor.rgb *= (.84+.16*fibres)*(1.-.53*smoothstep(.05,.144,abs(shadePos.y)));
        diffuseColor.rgb *= 1.-.45*smoothstep(.82,1.,cos(shadePos.y*355.));
      `,
        );
      shader.vertexShader =
        'varying vec3 shadePos;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nshadePos=position;');
    };
    addSolid(
      shell,
      new T.SphereGeometry(0.156, 48, 32, 0, Math.PI * 2, 0.36, Math.PI - 0.72),
      paper,
      lampX,
      0.99,
      lampZ,
      still,
    );
    const wire = [];
    for (let i = 0; i < 6; i++) wire.push(matrix(lampX, 0.99, lampZ, 1, 1, 1, (i * Math.PI) / 6));
    addInstanced(shell, new T.TorusGeometry(0.156, 0.00135, 5, 48), steel, wire, still);
    // Recessed cantilever deck with low-iron glass parapet and satin rail.
    const landingStart = shell.children.length;
    block(steel, 0, -0.095, -3.19, 5.4, 0.17, 2.18);
    const floor = materials.get('floor');
    block(floor, 0, -0.007, -3.19, 5.38, 0.02, 2.18);
    block(glass, 0, 0.48, -4.27, 5.4, 0.96, 0.012, 'balcony');
    block(steel, 0, 0.965, -4.27, 5.4, 0.013, 0.036, 'balcony');
    const posts = [];
    for (const x of [-2.68, -1.34, 1.34, 2.68]) posts.push(matrix(x, 0.48, -4.27, 0.023, 0.96, 0.032));
    for (const x of [-2.68, 2.68]) {
      posts.push(matrix(x, 0.965, -3.19, 0.034, 0.028, 2.18));
      block(glass, x, 0.48, -3.19, 0.012, 0.96, 2.18, 'balcony');
    }
    addInstanced(shell, unit, steel, posts, still);
    // Four steps down to the observation deck keep the avenue in sight.
    shell.children.slice(landingStart).forEach((mesh) => (mesh.position.y -= 0.68));
    const steps = [],
      nosings = [];
    for (let i = 0; i < 4; i++) {
      steps.push(matrix(-1.81, -0.085 - i * 0.17, -2.26 - i * 0.31, 0.92, 0.17, 0.31));
      nosings.push(matrix(-1.81, -0.022 - i * 0.17, -2.417 - i * 0.31, 0.83, 0.009, 0.006));
    }
    addInstanced(shell, unit, walnut, steps, still);
    addInstanced(shell, unit, shelfLight, nosings, still);
    ctx.addStation({
      id: 'balcony',
      label: '06',
      pos: [0, 1.11, -3.41],
      target: [0, -3.258, -15.41],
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
      anchor: new T.Vector3(0, 0.3, -4.27),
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
          ctx.cityRevision = (ctx.cityRevision || 0) + 1;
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
    const horizon = addSolid(
      city,
      new T.CylinderGeometry(122, 122, 154, 128, 1, true),
      new T.MeshBasicMaterial({ map: sky, color: 0x1f2c44, side: T.BackSide, fog: false }),
      0,
      19,
      0,
      still,
    );
    const dome = new T.CylinderGeometry(122, 122, 110, 128, 1, true);
    const skyUV = dome.attributes.uv;
    for (let i = 0; i < skyUV.count; i++) skyUV.setY(i, 1);
    const domeMesh = addSolid(
      city,
      dome,
      new T.MeshBasicMaterial({ map: sky, color: 0x1f2c44, side: T.BackSide, fog: false }),
      0,
      151,
      0,
      still,
    );
    horizon.layers.enable(1);
    domeMesh.layers.enable(1);
    ctx.walnut = texture('walnut');
    walnut.map = ctx.walnut;
    walnut.color.set(0xb0896a);
    ctx.skyGlass = texture('offices');
    ctx.skyGlass.wrapS = ctx.skyGlass.wrapT = T.RepeatWrapping;
    const glowMap = document.createElement('canvas');
    glowMap.width = glowMap.height = 128;
    const glowCtx = glowMap.getContext('2d');
    const halo = glowCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, k] of [
      [0, 1],
      [0.08, 0.59],
      [0.26, 0.21],
      [0.6, 0.056],
      [1, 0],
    ])
      halo.addColorStop(r, 'rgba(255,255,255,' + k + ')');
    glowCtx.fillStyle = halo;
    glowCtx.fillRect(0, 0, 128, 128);
    const flareTexture = new T.CanvasTexture(glowMap);

    // Mirror only the exterior layer, at a fraction of the screen resolution.
    const mirror = new T.PerspectiveCamera();
    mirror.layers.set(1);
    const view = new T.Matrix4(),
      direction = new T.Vector3();
    const target = new T.WebGLRenderTarget(ctx.isCompact ? 192 : 448, ctx.isCompact ? 128 : 256);
    floor.map = ctx.walnut;
    floor.color.setRGB(0.44, 0.37, 0.32);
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
          float board = fract(floorPos.z * 5.4);
          float grain = sin(floorPos.z * 330.) * sin(floorPos.x * 5. + floorPos.z * 57.) + .45*sin(floorPos.z*121.);
          st.y += .013 * grain + .006 * sin(floor(floorPos.z * 5.4));
          vec3 cityLight = texture2D(uMirror, st).rgb;
          for(int i=1;i<=3;i++){
            vec2 off = vec2(.001, .015) * float(i);
            cityLight += texture2D(uMirror, st+off).rgb + texture2D(uMirror, st-off).rgb;
          }
          vec3 toward = normalize(floorPos - cameraPosition);
          float aperture = 1. - smoothstep(2.12,2.36,abs(floorPos.x + toward.x * (floorPos.z+2.1) / max(.001,-toward.z)));
          outgoingLight = diffuseColor.rgb * .33 + min(outgoingLight, vec3(.14)) * .18 + cityLight * aperture * (.155 + grain*.032) * smoothstep(.2,.8,-toward.z);
          // Broad reflections of the table lamp and paper globe on satin floorboards.
          vec2 reflected = vec2(toward.x,-toward.y)/max(.001,-toward.z);
          vec2 deskRay = (vec2(-1.08,1.49)-floorPos.xy)/max(.001, floorPos.z+1.24);
          vec2 globeRay = (vec2(2.065,.99)-floorPos.xy)/max(.001, floorPos.z+1.29);
          vec2 dLamp=(reflected-deskRay)*vec2(9.,2.2);
          vec2 dGlobe=(reflected-globeRay)*vec2(8.,1.8);
          float glint=exp(-dot(dLamp,dLamp))+exp(-dot(dGlobe,dGlobe));
          outgoingLight += vec3(.26,.108,.036)*glint*(1.+.18*grain);
          // The rough varnish stretches neon highlights along the grain.
          vec2 R = vec2(toward.x, -toward.y) / max(.01,-toward.z);
          float spread = R.x+.013*grain;
          float rose = exp(-abs(spread+.30)*20.) + .54*exp(-abs(spread-.53)*30.);
          float blue = exp(-abs(spread-.29)*37.)+.64*exp(-abs(spread+.06)*53.);
          float warm = exp(-abs(spread-.127)*36.)+.35*exp(-abs(spread+.13)*24.);
          outgoingLight += (vec3(.28,.027,.094)*rose + vec3(.023,.133,.24)*blue + vec3(.21,.099,.037)*warm)
            * aperture * (.68+.32*grain) * smoothstep(.45,.89,-toward.z) * exp(-max(floorPos.z+2.,0.)*.78);
          outgoingLight *= .52 + .48*smoothstep(0.,.024,board);
          outgoingLight += vec3(.009,.005,.002) * smoothstep(.97,1.,board);
          #include <opaque_fragment>`,
        );
    };
    block(floor, 0, -0.04, 0, 4.6, 0.08, 4.2);
    // Static city, projected with the capture matrix. Reuse the reflection at rest.
    let last = -1;
    const reflectedFrom=new T.Vector3(), reflectedDir=new T.Vector3();
    let reflectedAspect=0;
    ctx.updateReflection = (t, paused) => {
      camera.getWorldDirection(direction);
      if (direction.z > -0.1 || camera.position.z < -2.1) return;
      if (!dirty && reflectedAspect===camera.aspect) {
        if (reflectedFrom.distanceToSquared(camera.position)<.00001 && reflectedDir.dot(direction)>.99999) return;
        if (!paused && t-last < (ctx.isCompact ? .13 : .066)) return;
      }
      reflectedAspect=camera.aspect;
      reflectedFrom.copy(camera.position);
      reflectedDir.copy(direction);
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

    // Contact occlusion for objects too small for the key shadow map.
    const ao = document.createElement('canvas');
    ao.width = ao.height = 128;
    const ink = ao.getContext('2d'),
      radial = ink.createRadialGradient(64, 64, 0, 64, 64, 64);
    radial.addColorStop(0, 'rgba(0,0,0,.9)');
    radial.addColorStop(0.45, 'rgba(0,0,0,.54)');
    radial.addColorStop(1, 'rgba(0,0,0,0)');
    ink.fillStyle = radial;
    ink.fillRect(0, 0, 128, 128);
    const contact = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(ao),
      transparent: true,
      depthWrite: false,
    });
    const patch = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const shadows = [
      [1.31, -1.73, 0.73, 0.69],
      [1.43, -1.12, 0.75, 0.53],
      [1.88, -0.94, 0.72, 0.58],
      [-1.28, -0.83, 1.92, 2.55],
      [-0.71, -0.44, 1.15, 1.1],
      [2.08, 0.34, 0.9, 2.18],
    ];
    addInstanced(
      shell,
      patch,
      contact,
      shadows.map(([x, z, w, d]) => matrix(x, 0.004, z, w, 1, d)),
      still,
    );
    ctx.contact = { patch, contact };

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
    for (let i = 0; i < (ctx.isCompact ? 2800 : 7600); i++) {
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
    for (let i = 0; i < 10400; i++) {
      const x = rand() * 2048,
        y = rand() * 1408,
        r = 0.52 + Math.pow(rand(), 6) * 2.95;
      g.fillStyle = 'rgba(5,12,28,.38)';
      g.beginPath();
      g.ellipse(x, y, r, r * 1.38, 0, 0, 2 * Math.PI);
      g.fill();
      g.fillStyle = 'rgba(182,223,255,.76)';
      g.beginPath();
      g.ellipse(x-.07*r,y+.72*r,.65*r,.36*r,-.29,0,Math.PI*2);
      g.fill();
      g.strokeStyle='rgba(185,218,254,.26)';
      g.lineWidth=.68;
      g.beginPath();g.arc(x,y-r*.33,r*.86,3.42,5.61);g.stroke();
      if (r > 2.75) {
        const length = rand() * 94;
        const grad = g.createLinearGradient(x, y - length, x, y);
        grad.addColorStop(0, 'rgba(115,181,255,0)');
        grad.addColorStop(1, 'rgba(134,193,255,.31)');
        g.fillStyle = grad;
        g.strokeStyle = grad;
        g.lineWidth = 0.7 + r * 0.27;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x - 3, y - length * 0.27, x + 3, y - length * 0.45, x + rand() * 4 - 2, y - length);
        g.stroke();
      }
    }
    const beadTex = new T.CanvasTexture(beads);
    beadTex.colorSpace = T.SRGBColorSpace;
    ctx.beadTex=beadTex;
    const paneRain = addSolid(
      shell,
      new T.PlaneGeometry(4.6, 3.16),
      new T.MeshBasicMaterial({ map: beadTex, transparent: true, opacity: 0.58, depthWrite: false }),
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
          vLight = (.017 + .044*r)*(1.-tip);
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
