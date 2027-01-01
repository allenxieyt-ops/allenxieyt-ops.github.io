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
      target: [0.85, 1.14, -15],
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
    ctx.walnut = texture('walnut');
    walnut.map = ctx.walnut;
    walnut.color.set(0xb0896a);
    const facade = texture('glass');
    ctx.skyGlass = texture('offices');
    ctx.skyGlass.wrapS = ctx.skyGlass.wrapT = T.RepeatWrapping;
    facade.wrapS = facade.wrapT = T.RepeatWrapping;
    const atlas = texture('ads');
    const cladding = new T.MeshBasicMaterial({ map: facade });
    const curtain = new T.MeshBasicMaterial({ map: ctx.skyGlass, color: 0xafbad2 });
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
    const spills = [],
      spillColors = [];
    function spill(x, y, z, w, h, color, opacity) {
      spills.push(matrix(x, y, z, w, h, 1));
      spillColors.push(new T.Color(color).multiplyScalar(opacity));
    }
    spill(13.2, 3, -41, 20, 13, 0x45caff, 0.23);
    spill(12.6, 13, -41, 10, 15, 0x43bfff, 0.22);
    spill(-6, 3.6, -20, 10, 12, 0xff308a, 0.117);
    spill(-5, -2, -19, 8, 10, 0xff3186, 0.11);
    spill(12.5, 1, -20, 8, 14, 0xff489d, 0.11);
    spill(2, -0.3, -21, 25, 5, 0x74ccff, 0.087);
    spill(2, -4.1, -19, 5, 2.7, 0xff3934, 0.19);
    const slabs = [],
      equipment = [],
      signs = [],
      edge = [];
    const graphite = new T.MeshBasicMaterial({ color: 0x101932 });
    function office(x, z, w, d, top, rot, ad) {
      const h = 30 + top;
      const geo = new T.BoxGeometry(w, h, d, ad ? 36 : 1);
      // Bow the front of the curtain wall and carry the same radius into each screen rail.
      const bow = (u) => (ad ? 0.86 * (1 - ((2 * u) / w) ** 2) : 0);
      if (ad) {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) + bow(p.getX(i)));
      }
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(
          i,
          (uv.getX(i) * (i < 8 ? d : w)) / 6.2 + Math.abs(x) * 0.21,
          (uv.getY(i) * h) / 5.9 + Math.abs(z) * 0.39,
        );
      }
      const tower = addSolid(city, geo, ad || x < -10 ? curtain : cladding, x, top - h / 2, z, {
        ...still,
        ry: rot,
      });
      const cos = Math.cos(rot),
        sin = Math.sin(rot);
      const local = (u, y, v, a, b, c) => matrix(x + u * cos + v * sin, y, z - u * sin + v * cos, a, b, c, rot);
      function ledge(y, width, offset, thickness, group) {
        const count = 20,
          step = width / count;
        for (let j = 0; j < count; j++) {
          const u = (j + 0.5) * step - width / 2;
          const slope = (bow(u + step / 2) - bow(u - step / 2)) / step;
          const m = local(u, y, d / 2 + bow(u) + offset, 1, 1, 1);
          m.multiply(new T.Matrix4().makeRotationY(-Math.atan(slope)));
          m.scale(new T.Vector3(step * Math.hypot(1, slope) + 0.008, thickness, 0.054));
          group.push(m);
        }
      }
      for (let y = top; y > -16; y -= 3.96) {
        slabs.push(local(0, y, 0, w + 0.08, 0.08, d + 0.08));
        if (ad) ledge(y, w, 0.02, 0.069, slabs);
      }
      if (ad) {
        for (let j = -10; j <= 10; j++) {
          const u = (j * w) / 21;
          slabs.push(local(u, top - h / 2, d / 2 + bow(u), 0.023, h, 0.075));
        }
        ledge(top - 0.17, w, 0.08, 0.041, edge);
        ledge(top - 12.04, w, 0.08, 0.043, edge);
      }
      for (let i = -3; i <= 3; i++) slabs.push(local((i * w) / 6, top - h / 2, d / 2, 0.035, h, 0.085));
      equipment.push(local(0, top + 0.22, 0, w * 0.76, 0.44, d * 0.76));
      for (let i = 0; i < 6; i++) {
        slabs.push(local(0, top + 0.065 + i * 0.064, d * 0.38, w * 0.76, 0.03, 0.052));
        slabs.push(local(-w * 0.38, top + 0.065 + i * 0.064, 0, 0.052, 0.03, d * 0.76));
      }
      for (const side of [-1, 1]) {
        slabs.push(local(0, top + 0.24, side * d * 0.47, w * 0.94, 0.023, 0.023));
        for (let i = -5; i <= 5; i++)
          slabs.push(local(i * w * 0.094, top + 0.12, side * d * 0.47, 0.023, 0.24, 0.023));
        equipment.push(local(side * w * 0.41, top + 0.14, 0, 0.09, 0.14, d * 0.48));
      }
      for (let i = 0; i < 18; i++) slabs.push(local(-w * 0.48, top - i * 0.106, d * 0.48, 0.23, 0.018, 0.022));
      for (const dx of [-0.11, 0.11])
        slabs.push(local(-w * 0.48 + dx, top - 0.81, d * 0.48, 0.022, 2.06, 0.022));
      for (let i = -2; i <= 2; i++) {
        equipment.push(local((i * w) / 7, top + 0.67, 0.12, w / 10, 0.49, d * 0.35));
        slabs.push(local((i * w) / 7, top + 0.94, 0.12, w / 11, 0.055, d * 0.28));
      }
      if (!ad) return;
      for (let j = -6; j <= 6; j++) {
        const u = (j * w) / 14;
        slabs.push(local(u, top - 10, d / 2 + bow(u) + 0.015, 0.015, 20, 0.032));
      }
      const [panel, y, width, height] = ad;
      const screenGeo = new T.PlaneGeometry(width, height, 36, 1);
      const pixels = screenGeo.attributes.position;
      for (let i = 0; i < pixels.count; i++) pixels.setZ(i, bow(pixels.getX(i)));
      const panelMat = new T.MeshBasicMaterial({ map: atlas });
      panelMat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          #include <map_fragment>
          vec2 grid = vMapUv * vec2(144.,108.);
          vec2 line = abs(fract(grid)-.5);
          float coverage = 1.-smoothstep(.35,1.2,fwidth(grid.y));
          diffuseColor.rgb *= 1.-coverage*.39*smoothstep(.30,.50,max(line.x,line.y));
          diffuseColor.rgb += vec3(.008,.016,.038);
        `,
        );
      };
      const coords = screenGeo.attributes.uv;
      for (let i = 0; i < coords.count; i++) coords.setX(i, panel / 2 + 0.004 + 0.492 * coords.getX(i));
      const screen = new T.Mesh(screenGeo, panelMat);
      screen.position.set(0, y - tower.position.y, d / 2 + 0.18);
      tower.add(screen);
      signs.push(screen);
      slabs.push(local(0, y, d / 2 + 0.1, width + 0.21, height + 0.24, 0.14));
      for (const side of [-1, 1]) {
        ledge(y + side * (height / 2 + 0.04), width + 0.18, 0.19, 0.04, edge);
        ledge(y + side * (height / 2 + 0.14), width + 0.22, 0.14, 0.13, slabs);
        slabs.push(local(side * width * 0.52, y, d / 2 + 0.15 + bow(width * 0.52), 0.05, height + 0.3, 0.08));
      }
      // Vertical maintenance tracks along the digital facade.
      for (let i = -2; i <= 2; i++)
        slabs.push(local((i * width) / 5, y, d / 2 + 0.19 + bow((i * width) / 5), 0.014, height, 0.01));
    }
    office(-7.95, -24.7, 6.45, 5.5, 13.8, 0.16, [0, 4.45, 4.18, 7.16]);
    office(14.1, -25.3, 5.7, 5.5, 7.1, -0.69, [1, 2.44, 4.1, 7.05]);
    office(-15.9, -21.8, 5.3, 5.5, 6.7, 0.19);
    office(18.3, -14, 5.8, 5.9, 11.6, -0.26);
    office(-18.6, -10.4, 6.6, 6.7, 1.7, 0.22);
    office(11.8, -29.8, 3.8, 3.5, -2.24, -0.27);
    office(-1.8, -24.55, 3.6, 3.4, 2.0, 0.35);
    office(-10, -10, 4.8, 5, -3.55, 0.35);
    office(12, -9, 5, 6, -2.25, -0.41);
    // Two distinct stepped silhouettes on the far bank, framed between the LED towers.
    const trimBands=[], litBands=[];
    function arcTower(x,z,top,radius,faces,twist) {
      const levels=[[-28,1], [top-5,1], [top-4.94,.88], [top-1.15,.88], [top-1.1,.7], [top,.7]];
      const p=[], uv=[], index=[];
      for (const [y,scale] of levels){
        for(let i=0;i<=faces;i++){
          const a=(i/faces)*Math.PI*2+twist*(y-top);
          p.push(x+radius*scale*Math.sin(a), y, z+radius*scale*Math.cos(a));
          uv.push(i/faces*2,(y+28)/7);
        }
      }
      for(let k=0;k<levels.length-1;k++) for(let i=0;i<faces;i++){
        const a=k*(faces+1)+i,b=a+faces+1;
        index.push(a,a+1,b,b,a+1,b+1);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(index);
      addSolid(city,geo,cladding,0,0,0,still);
      for(const [y,scale] of levels.slice(1)) {
        const r=radius*scale+.028;
        trimBands.push(matrix(x,y,z,r,.092,r));
      }
      for(const s of [-1,1]){
        equipment.push(matrix(x+s*.42,top+.24,z,.46,.5,.53));
        slabs.push(matrix(x+s*.42,top+.7,z,.028,1.16,.028));
        litBands.push(matrix(x+s*.42,top+1.3,z,.086,.11,.086));
      }
      spill(x+.42,top+1.3,z+.04,.96,.96,0xff1545,.54);
    }
    arcTower(-4.74,-33.75,6.3,1.42,20,.011);
    arcTower(4.37,-34.4,8.2,1.60,8,-.046);
    addInstanced(city,new T.CylinderGeometry(1,1,1,24),new T.MeshBasicMaterial({color:0x416486}),trimBands,still);
    addInstanced(city,unit,new T.MeshBasicMaterial({color:new T.Color(4,.028,.06)}),litBands,still);
    // Lower mixed-use blocks frame the expressway without hiding the tower.
    office(-4.76,-26.42,2.36,2.7,-4.2,.32);
    office(2.65,-21.9,2.94,2.15,-6.55,.32);
    office(21.4,-4.1,4.12,4.4,-3.84,.32);
    // Raised rail-side walkways with individual glazed bays and a service spine.
    for(const [x,z,y,length,angle] of [[-11.52,-23.19,1.6,7.76,.34],[-.18,-34.07,2.88,7.55,.071]]){
      for(const dy of [-.24,.24]) slabs.push(matrix(x,y+dy,z,length,.074,.63,angle));
      const cs=Math.cos(angle), sn=Math.sin(angle);
      for(let u=-length/2;u<length/2;u+=.25){
        equipment.push(matrix(x+u*cs,y,z-u*sn,.03,.48,.58,angle));
        if(u+.23<length/2){
          const t=u+.125;
          const v=(Math.cos(17*t)>.22);
          (v?edge:slabs).push(matrix(x+t*cs,y+.04,z-t*sn,.21,.22,.31,angle));
        }
      }
    }
    // Weatherproof fan decks with intake rings, recessed rotor blades and safety grilles.
    const collars=[],wells=[], louvers=[];
    for(const [x,z,w,rot,top] of [[-10,-10,4.8,.35,-3.55],[12,-9,5,-.41,-2.25],[-1.8,-24.55,3.6,.35,2],[11.8,-29.8,3.8,-.27,-2.24]]){
      // Drainage curb, conduit loops and an array of heat-exchanger fins.
      const local=(u,y,v,a,b,c)=>matrix(x+Math.cos(rot)*u+Math.sin(rot)*v,top+y,z-Math.sin(rot)*u+Math.cos(rot)*v,a,b,c,rot);
      for(const s of [-1,1]){
        for(let j=0;j<3;j++)louvers.push(local(0,.13+j*.078,s*1.83,w*.91,.052,.045));
        for(let i=-6;i<=6;i++)slabs.push(local(i*w/14,.17,s*1.83,.035,.34,.038));
      }
      for(let j=-2;j<=2;j++){
        for(let f=-5;f<=5;f++){
          const u=j*w/7+f*w*.008;
          louvers.push(local(u,.684,.12+1.05*.84,.011,.33,.03));
          louvers.push(local(j*w/7+w*.051,.684,.12+f*.153,.018,.33,.024));
        }
        const a=x+Math.cos(rot)*j*w/7, b=z-Math.sin(rot)*j*w/7, r=w*.039;
        for(const k of [-1,1]){
          const ax=a+Math.sin(rot)*(.12+k*.34),az=b+Math.cos(rot)*(.12+k*.34);
          collars.push(matrix(ax,top+.992,az,r,1,r));
          wells.push(matrix(ax,top+.972,az,r,.022,r));
          for(let v=-3;v<=3;v++){
            const t=v*r*.24;
            louvers.push(matrix(ax+t,top+1.01,az,.011,.012,2*Math.sqrt(r*r-t*t)));
          }
        }
        for(let n=0;n<5;n++) slabs.push(matrix(a+Math.sin(rot)*1.07,top+.53+.079*n,b+Math.cos(rot)*1.07,w*.087,.026,.025,rot));
      }
    }
    const zinc = new T.MeshBasicMaterial({color:0x586478});
    addInstanced(city,new T.TorusGeometry(1,.064,5,22).rotateX(Math.PI/2),zinc,
      collars.map(m=>m.scale(new T.Vector3(1,.2,1))),still);
    addInstanced(city,new T.CylinderGeometry(1,1,1,22),graphite,wells,still);
    addInstanced(city,unit,new T.MeshBasicMaterial({color:0x43586a}),louvers,still);
    // Mechanical penthouses, exhaust boxes, cable trays, safety rails and access ladders.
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
    blade(10.33, -4.4, -27.13, '星空酒場', '#ff3f97', 0.77, 4);
    blade(12.33, -1, -21.4, '未来百貨', '#40dbff', 0.73, 3.64);
    for (const [x, z, y] of [
      [-2, -24.55, 2],
      [11.8, -29.8, -2.24],
      [-15.9, -21.8, 6.7],
      [14.1, -25.3, 7.1],
    ]) {
      for (let i = 0; i < 3; i++) {
        const h = 1.1 + (i === 1 ? 0.75 : 0.12);
        beacons.push(matrix(x + i * 0.46, y + h, z, 0.086, 0.11, 0.086));
        poles.push(matrix(x + i * 0.46, y + h / 2, z, 0.033, h, 0.033));
      }
    }
    addInstanced(city, unit, graphite, poles, still);
    addInstanced(city, unit, new T.MeshBasicMaterial({ color: new T.Color(5, 0.01, 0.06) }), beacons, still);
    for (const [x, y, z] of [
      [-1.54, 3.85, -24.55],
      [10.86, 2.21, -29.8],
      [14.56, 8.95, -25.3],
    ])
      spill(x, y, z + 0.05, 1.12, 1.12, 0xff143d, 0.85);
    // Camera-facing halos share one draw, including in the reflected view.
    const haze = new T.MeshBasicMaterial({
      map: flareTexture,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    haze.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition=modelViewMatrix * instanceMatrix[3];
        mvPosition.xy += position.xy * vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position = projectionMatrix * mvPosition;
      `,
      );
    };
    const pools = addInstanced(city, new T.PlaneGeometry(), haze, spills, still);
    spillColors.forEach((c, i) => pools.setColorAt(i, c));
    city.traverse((obj) => obj.layers.enable(1));
    // Keep the two animated LEDs out of the skyline cache.
    signs.forEach(s => { s.userData.liveAd = true; });
    ctx.animateCallbacks.push((t) =>
      signs.forEach((s, i) => s.material.color.setScalar(0.73 + 0.05 * Math.sin(t + i))),
    );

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
