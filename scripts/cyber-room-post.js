/**
 * Tokyo Room 07 — Linear HalfFloat HDR MSAA + Lens Raindrops + Volumetric Window Rays
 * Adapted from MengTo/Skills:
 *   - build-lens-raindrops (half-res RGBA8 slope/height field + refraction composite)
 *   - light-a-threejs-workspace & 3d-sky-rays (radial crepuscular shafts through louvers)
 *   - build-ultra-realistic-game-interiors (single ACES Filmic pass + anti-banding dither)
 * Zero-build classic IIFE (100% file:// compatible, Three.js r188).
 */
(function () {
  'use strict';

  function createPostPipeline(ctx) {
    const T = ctx.T;
    const renderer = ctx.renderer;
    const isCompact = !!ctx.isCompact;
    const gl = renderer.getContext();
    const isWebGL2 = !!(renderer.capabilities && renderer.capabilities.isWebGL2);
    const hasHalfFloat = isWebGL2 && !!(
      gl.getExtension('EXT_color_buffer_float') ||
      gl.getExtension('EXT_color_buffer_half_float')
    );

    let hdrToggle = true;
    let raindropToggle = true;
    let wetness = 0;
    let rainPhase = 0;
    let lastFrameCalls = 0;
    let lastFrameTriangles = 0;

    function fallbackRender(scene, camera) {
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      lastFrameCalls = renderer.info.render.calls;
      lastFrameTriangles = renderer.info.render.triangles;
    }

    if (!hasHalfFloat || !T.HalfFloatType) {
      return {
        enabled: false,
        samples: 0,
        render(scene, camera) { fallbackRender(scene, camera); },
        setSize() {},
        setHdrEnabled() {},
        setRaindropEnabled() {},
        getState() { return { hdrEnabled: false, samples: 0, raindropActive: false, supported: false }; },
        dispose() {},
      };
    }

    const maxSamples = (renderer.capabilities && renderer.capabilities.maxSamples) || 0;
    const desiredSamples = Math.min(2, maxSamples);

    let sceneRT = null;
    try {
      sceneRT = new T.WebGLRenderTarget(2, 2, {
        type: T.HalfFloatType,
        format: T.RGBAFormat,
        colorSpace: T.LinearSRGBColorSpace,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
        wrapS: T.ClampToEdgeWrapping,
        wrapT: T.ClampToEdgeWrapping,
        depthBuffer: true,
        stencilBuffer: false,
        samples: desiredSamples,
      });
    } catch {
      return {
        enabled: false,
        samples: 0,
        render(scene, camera) { fallbackRender(scene, camera); },
        setSize() {},
        setHdrEnabled() {},
        setRaindropEnabled() {},
        getState() { return { hdrEnabled: false, samples: 0, raindropActive: false, supported: false }; },
        dispose() {},
      };
    }

    // Half-resolution linear RGBA8 raindrop slope/height buffer (MengTo build-lens-raindrops)
    const dropRT = new T.WebGLRenderTarget(2, 2, {
      type: T.UnsignedByteType,
      format: T.RGBAFormat,
      colorSpace: T.NoColorSpace,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      wrapS: T.ClampToEdgeWrapping,
      wrapT: T.ClampToEdgeWrapping,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });

    const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new T.PlaneGeometry(2, 2);

    // Pass 1: Raindrop scalar height + analytical finite-difference slope field
    const dropUniforms = {
      uFieldSize: { value: new T.Vector2(320, 180) },
      uAspect: { value: 16 / 9 },
      uPhase: { value: 0 },
      uIntensity: { value: 0.65 },
    };
    const dropMat = new T.ShaderMaterial({
      uniforms: dropUniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: T.NoBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: [
        'precision highp float;',
        'varying vec2 vUv;',
        'uniform vec2 uFieldSize;',
        'uniform float uAspect;',
        'uniform float uPhase;',
        'uniform float uIntensity;',
        'float hashCell(vec2 id) {',
        '  vec3 h = fract(vec3(id.xyx) * vec3(0.1031, 0.1030, 0.0973));',
        '  h += dot(h, h.yzx + 33.33);',
        '  return fract((h.x + h.y) * h.z);',
        '}',
        'float dropletLayer(vec2 p, float density, float travel, float wet, bool moving) {',
        '  vec2 grid = p * density;',
        '  float column = floor(grid.x);',
        '  grid.y += hashCell(vec2(column, 1.0)) * 8.0;',
        '  grid.y += travel * mix(0.65, 1.35, hashCell(vec2(column, 3.0)));',
        '  vec2 cell = floor(grid);',
        '  float seed = hashCell(cell + 7.3);',
        '  float coverage = smoothstep(seed, seed + 0.12, wet * (moving ? 0.72 : 0.90));',
        '  float radius = mix(0.062, 0.165, hashCell(cell + 19.0));',
        '  vec2 center = vec2(mix(0.24, 0.76, hashCell(cell + 2.6)), moving ? 0.28 : 0.52);',
        '  vec2 local = fract(grid) - center;',
        '  if (moving) local.x += 0.022 * sin(8.0 * local.y + seed * 6.28318);',
        '  vec2 head = local / vec2(radius, radius * (moving ? 1.24 : 1.0));',
        '  float height = pow(max(0.0, 1.0 - dot(head, head)), 1.45);',
        '  if (moving) {',
        '    float along = clamp(local.y / 0.54, 0.0, 1.0);',
        '    float width = radius * mix(0.34, 0.06, along);',
        '    float thread = 1.0 - smoothstep(0.0, width, abs(local.x));',
        '    height = max(height, 0.24 * thread * smoothstep(0.0, 0.08, local.y) * (1.0 - along));',
        '  }',
        '  return coverage * height;',
        '}',
        'float dropHeight(vec2 p) {',
        '  float wet = clamp(uIntensity, 0.0, 1.0);',
        '  float beads = dropletLayer(p, 36.0, 0.0, wet, false);',
        '  float runners = dropletLayer(p + vec2(0.13, 0.21), 11.5, uPhase * 0.50, wet, true);',
        '  return max(0.62 * beads, runners);',
        '}',
        'void main() {',
        '  vec2 p = vUv * vec2(uAspect, 1.0);',
        '  float stepSize = 1.0 / max(1.0, uFieldSize.y);',
        '  float h = dropHeight(p);',
        '  vec2 slope = vec2(',
        '    dropHeight(p + vec2(stepSize, 0.0)) - dropHeight(p - vec2(stepSize, 0.0)),',
        '    dropHeight(p + vec2(0.0, stepSize)) - dropHeight(p - vec2(0.0, stepSize))',
        '  ) / (2.0 * stepSize);',
        '  vec2 encoded = vec2(128.0 / 255.0) + (127.0 / 255.0) * clamp(slope / 125.0, -1.0, 1.0);',
        '  gl_FragColor = vec4(encoded, h, 1.0);',
        '}',
      ].join('\n'),
    });
    const dropScene = new T.Scene();
    const dropQuad = new T.Mesh(quadGeo, dropMat);
    dropQuad.frustumCulled = false;
    dropScene.add(dropQuad);

    // Separable quarter-resolution glow keeps small signs legible at night.
    const glowTargets = [0,1].map(() => new T.WebGLRenderTarget(1,1,{
      type:T.HalfFloatType,depthBuffer:false, minFilter:T.LinearFilter, magFilter:T.LinearFilter
    }));
    const glowPass = new T.ShaderMaterial({
      uniforms:{ source:{value:null}, stepUV:{value:new T.Vector2()}, extract:{value:false} },
      depthWrite:false,depthTest:false,toneMapped:false,
      vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        varying vec2 vUv;
        uniform sampler2D source;
        uniform vec2 stepUV;
        uniform bool extract;
        void main(){
          vec3 sum=vec3(0.);
          for(int i=-6;i<=6;i++){
            float d=float(i);
            vec3 c=texture2D(source,vUv+d*stepUV).rgb;
            if(extract) c *= smoothstep(.14,.66,max(c.r,max(c.g,c.b)));
            sum+=min(c,vec3(2.5))*exp(-.083*d*d);
          }
          gl_FragColor=vec4(sum*.164,1.);
        }`
    });
    const glowScene=new T.Scene();
    const glowQuad=new T.Mesh(quadGeo,glowPass);
    glowQuad.frustumCulled=false;
    glowScene.add(glowQuad);

    // Pass 2: HDR Composite — lens raindrop refraction + soft window volumetric bloom shafts + single ACES + dither
    const postUniforms = {
      tScene: { value: sceneRT.texture },
      tPane: {value:null},
      paneEye: {value:new T.Vector3()},
      paneRay: {value:new T.Matrix3()},
      paneWet: {value:0},
      tGlow: { value: glowTargets[1].texture },
      tField: { value: dropRT.texture },
      uAspect: { value: 16 / 9 },
      uTexel: { value: new T.Vector2(1 / 1280, 1 / 720) },
      uExposure: { value: 1.06 },
      uDropAmount: { value: 0.0 },
      uDropBend: { value: 0.0032 },
      uDropMaskY: { value: 0.0 },
      uRayUv: { value: new T.Vector2(0.5, 0.6) },
      uRayStrength: { value: 0.0 },
      uRayColor: { value: new T.Color(0x3cf2e6) },
      uBloomStrength: { value: 0.22 },
      uVignette: { value: 0.22 },
    };
    const postMat = new T.ShaderMaterial({
      uniforms: postUniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: [
        'precision highp float;',
        'varying vec2 vUv;',
        'uniform sampler2D tScene;',
        'uniform sampler2D tPane;',
        'uniform mat3 paneRay;',
        'uniform vec3 paneEye;',
        'uniform float paneWet;',
        'uniform sampler2D tGlow;',
        'uniform sampler2D tField;',
        'uniform float uAspect;',
        'uniform vec2 uTexel;',
        'uniform float uExposure;',
        'uniform float uDropAmount;',
        'uniform float uDropBend;',
        'uniform float uDropMaskY;',
        'uniform vec2 uRayUv;',
        'uniform float uRayStrength;',
        'uniform vec3 uRayColor;',
        'uniform float uBloomStrength;',
        'uniform float uVignette;',
        'float hash12(vec2 p) {',
        '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
        '  p3 += dot(p3, p3.yzx + 33.33);',
        '  return fract((p3.x + p3.y) * p3.z);',
        '}',
        'vec3 acesFilm(vec3 x) {',
        '  const float a = 2.51;',
        '  const float b = 0.03;',
        '  const float c = 2.43;',
        '  const float d = 0.59;',
        '  const float e = 0.14;',
        '  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);',
        '}',
        'vec3 sampleBright(vec2 uv) {',
        '  vec3 col = texture2D(tScene, clamp(uv, 0.0, 1.0)).rgb;',
        '  float luma = max(col.r, max(col.g, col.b));',
        '  return col * smoothstep(0.34, 1.20, luma);',
        '}',
        'void main() {',
        '  vec2 uv = vUv;',
        '  float glint = 0.0;',
        '  if (uDropAmount > 0.002) {',
        '    float yMask = uDropMaskY > 0.001 ? smoothstep(uDropMaskY, uDropMaskY + 0.14, vUv.y) : 1.0;',
        '    float amt = uDropAmount * yMask;',
        '    if (amt > 0.002) {',
        '      vec3 fd = texture2D(tField, vUv).rgb;',
        '      vec2 slope = (fd.rg * 255.0 - 128.0) / 127.0;',
        '      vec2 bend = slope * vec2(1.0 / uAspect, 1.0) * uDropBend * amt;',
        '      uv = clamp(vUv + bend, 0.0, 1.0);',
        '      glint = max(0.0, dot(slope, vec2(-0.58, 0.81))) * fd.b * amt * 0.11;',
        '    }',
        '  }',
        // Project into the actual glazing. Keep the droplet fixed on the glass when the eye turns.
        '  if(paneWet>0.) {',
        '    vec3 ray = paneRay * vec3(2.*vUv-1.,1.);',
        '    float travel=(paneEye.z+2.091)/max(.001,-ray.z);',
        '    vec2 windowUV=(paneEye.xy+travel*ray.xy-vec2(0.,1.57))/vec2(4.6,3.16)+.5;',
        '    float bead=texture2D(tPane,windowUV).a;',
        '    vec2 curve=vec2(dFdx(bead),dFdy(bead));',
        '    if(ray.z<0. && all(lessThan(abs(windowUV-.5),vec2(.5)))) {',
        '      uv+=clamp(curve*10.,-3.,3.)*uTexel*paneWet;',
        '      glint+=max(0.,curve.y-curve.x)*.38*paneWet;',
        '    }',
        '  }',
        '  vec3 hdr = texture2D(tScene, uv).rgb;',
        '  // Restrained 4-tap HDR highlight bloom for neon signs, amber tubes & screen edge',
        '  if (uBloomStrength > 0.001) {',
        '    vec2 off = uTexel * 1.6;',
        '    vec3 b = sampleBright(uv + vec2(off.x, off.y))',
        '           + sampleBright(uv + vec2(-off.x, off.y))',
        '           + sampleBright(uv + vec2(off.x, -off.y))',
        '           + sampleBright(uv + vec2(-off.x, -off.y));',
        '    hdr += (b * 0.25) * uBloomStrength;',
        '  }',
        '  // Volumetric radial shafts streaming through north rain louver window',
        '  if (uRayStrength > 0.002) {',
        '    const int STEPS = 14;',
        '    vec2 delta = (uv - uRayUv) * (0.72 / float(STEPS));',
        '    float jit = hash12(gl_FragCoord.xy);',
        '    vec2 sc = uv - delta * jit;',
        '    float acc = 0.0;',
        '    float w = 1.0;',
        '    float wSum = 0.0;',
        '    for (int i = 0; i < STEPS; i++) {',
        '      sc -= delta;',
        '      float inside = step(0.0, sc.x) * step(sc.x, 1.0) * step(0.0, sc.y) * step(sc.y, 1.0);',
        '      vec3 sCol = texture2D(tScene, clamp(sc, 0.0, 1.0)).rgb;',
        '      float cyanEnergy = max(0.0, sCol.g * 0.55 + sCol.b * 0.65 - sCol.r * 0.25);',
        '      acc += smoothstep(0.45, 1.35, cyanEnergy) * inside * w;',
        '      wSum += w;',
        '      w *= 0.91;',
        '    }',
        '    vec2 ad = (uv - uRayUv) * vec2(uAspect, 1.0);',
        '    float radial = exp(-dot(ad, ad) * 1.65);',
        '    hdr += uRayColor * (acc / max(wSum, 1e-4)) * radial * uRayStrength;',
        '  }',
        '  hdr += texture2D(tGlow,uv).rgb * .36;',
        '  hdr *= (1.0 + glint);',
        '  // Subtle cinematic edge framing (never crushes room corners)',
        '  vec2 centered = vUv * 2.0 - 1.0;',
        '  float vig = 1.0 - dot(centered * vec2(0.85, 0.95), centered * vec2(0.85, 0.95)) * uVignette;',
        '  hdr *= clamp(vig, 0.72, 1.0);',
        '  vec3 mapped = acesFilm(hdr * uExposure);',
        '  vec3 srgb = pow(mapped, vec3(1.0 / 2.2));',
        '  // Anti-banding triangular dither for dark obsidian gradients',
        '  float dither = (hash12(gl_FragCoord.xy) - 0.5) * (1.2 / 255.0);',
        '  gl_FragColor = vec4(clamp(srgb + dither, 0.0, 1.0), 1.0);',
        '}',
      ].join('\n'),
    });
    const postScene = new T.Scene();
    const postQuad = new T.Mesh(quadGeo, postMat);
    postQuad.frustumCulled = false;
    postScene.add(postQuad);

    function setSize(w, h, dpr) {
      const rw = Math.max(2, Math.floor(w * dpr));
      const rh = Math.max(2, Math.floor(h * dpr));
      sceneRT.setSize(rw, rh);
      const scale = Math.max(isCompact ? 6 : 4, rw / 420);
      glowTargets.forEach(rt => rt.setSize(Math.ceil(rw/scale),Math.ceil(rh/scale)));
      const dw = Math.max(2, Math.floor(rw * (isCompact ? 0.32 : 0.38)));
      const dh = Math.max(2, Math.floor(rh * (isCompact ? 0.32 : 0.38)));
      dropRT.setSize(dw, dh);
      const aspect = Math.max(0.25, w / Math.max(1, h));
      dropUniforms.uFieldSize.value.set(dw, dh);
      dropUniforms.uAspect.value = aspect;
      postUniforms.uAspect.value = aspect;
      postUniforms.uTexel.value.set(1 / rw, 1 / rh);
    }

    // Hold static city colour AND depth. A new pose renders geometry directly during
    // motion. The train, rain, traffic, animated screens and interiors remain live.
    const cityCamera = new T.PerspectiveCamera();
    cityCamera.layers.set(2);
    const cityRT = new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType, depthTexture: new T.DepthTexture(1,1,T.UnsignedIntType),
      minFilter:T.NearestFilter, magFilter:T.NearestFilter
    });
    const copy = new T.ShaderMaterial({
      uniforms:{colorMap:{value:cityRT.texture},depthMap:{value:cityRT.depthTexture}},
      vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader:`
        uniform sampler2D colorMap;
        uniform sampler2D depthMap;
        void main(){
          ivec2 p=ivec2(gl_FragCoord.xy);
          gl_FragColor=texelFetch(colorMap,p,0);
          gl_FragDepth=texelFetch(depthMap,p,0).r;
        }`,
      toneMapped:false
    });
    const backdrop=new T.Mesh(quadGeo,copy);
    backdrop.renderOrder=-1000;
    backdrop.frustumCulled=false;
    backdrop.visible=false;
    let cityParts=null, version=-1, valid=false;
    function prepareCity(scene,camera) {
      if(!cityParts){
        cityParts=[];
        scene.traverse(obj=>{
          if(obj.layers.isEnabled(1) && obj.material && !obj.userData.liveAd){
            obj.layers.enable(2);
            cityParts.push(obj);
          }
        });
        scene.add(backdrop);
      }
      const revision=ctx.cityRevision||0;
      const changed=!cityCamera.matrixWorld.equals(camera.matrixWorld)
        || !cityCamera.projectionMatrix.equals(camera.projectionMatrix)
        || cityRT.width!==sceneRT.width || cityRT.height!==sceneRT.height || revision!==version;
      if (changed) valid=false;
      if (!ctx.viewStable || ctx.isBlocked()) return 0;
      let captured=0;
      if(!valid){
        cityCamera.position.copy(camera.position);
        cityCamera.quaternion.copy(camera.quaternion);
        cityCamera.projectionMatrix.copy(camera.projectionMatrix);
        cityRT.setSize(sceneRT.width,sceneRT.height);
        const shadow=renderer.shadowMap.enabled;
        renderer.shadowMap.enabled=false;
        renderer.setRenderTarget(cityRT);
        renderer.render(scene,cityCamera);
        captured=renderer.info.render.calls;
        renderer.shadowMap.enabled=shadow;
        valid=true;
        version=revision;
      }
      for(const obj of cityParts) obj.layers.disable(0);
      backdrop.visible=true;
      return captured;
    }

    const tmpProj = new T.Vector3();

    function render(scene, camera, dt, frameOpts) {
      if (!hdrToggle) {
        fallbackRender(scene, camera);
        return;
      }

      const opts = frameOpts || {};
      const rainOn = !!opts.rainActive;
      const rainBias = typeof opts.rainBias === 'number' ? opts.rainBias : 0.42;
      const targetWet = (rainOn && raindropToggle) ? Math.max(0, Math.min(1, rainBias)) : 0;
      const rate = targetWet > wetness ? 1.8 : 0.85;
      if (dt > 0) {
        wetness += (targetWet - wetness) * -Math.expm1(-rate * dt);
        if (targetWet === 0 && wetness < 0.002) wetness = 0;
        rainPhase += dt * (0.75 + 1.85 * wetness);
      } else {
        wetness = targetWet;
      }

      // Compute projected window shaft origin
      let rayStrength = typeof opts.rayStrength === 'number' ? opts.rayStrength : 0.32;
      if (opts.rayAnchor && rayStrength > 0.002) {
        tmpProj.copy(opts.rayAnchor).project(camera);
        if (tmpProj.z < 1.0 && Math.abs(tmpProj.x) < 1.8 && Math.abs(tmpProj.y) < 1.8) {
          postUniforms.uRayUv.value.set(tmpProj.x * 0.5 + 0.5, tmpProj.y * 0.5 + 0.5);
        } else {
          rayStrength = 0;
        }
      } else {
        rayStrength = 0;
      }

      // 1. Render linear HDR scene into MSAA HalfFloat target (no double tone-mapping)
      const prevTM = renderer.toneMapping;
      renderer.toneMapping = T.NoToneMapping;
      const cityCalls = prepareCity(scene,camera);
      renderer.setRenderTarget(sceneRT);

      renderer.render(scene, camera);
      if(backdrop.visible){
        backdrop.visible=false;
        for(const obj of cityParts) obj.layers.enable(0);
      }
      const sceneCalls = renderer.info.render.calls+cityCalls;
      const sceneTris = renderer.info.render.triangles;

      // 2. Render half-res raindrop slope/height field only when active
      const dropAmt = wetness > 0.002 ? Math.min(1, wetness * 1.15) : 0;
      const u = glowPass.uniforms;
      for (let i=0;i<2;i++) {
        const rt=glowTargets[i];
        u.source.value = i ? glowTargets[0].texture : sceneRT.texture;
        u.extract.value = i === 0;
        u.stepUV.value.set(i ? 0 : 1/rt.width, i ? 1/rt.height : 0);
        renderer.setRenderTarget(rt);
        renderer.render(glowScene,postCam);
      }
      let extraCalls = 3;
      let extraTris = 6;
      if (dropAmt > 0.002) {
        dropUniforms.uIntensity.value = Math.min(1, 0.28 + wetness * 0.72);
        dropUniforms.uPhase.value = rainPhase;
        renderer.setRenderTarget(dropRT);
        renderer.render(dropScene, postCam);
        extraCalls += 1;
        extraTris += 2;
      }

      // 3. Final HDR -> ACES -> sRGB composite with lens raindrop refraction + window shafts
      postUniforms.tPane.value=ctx.beadTex;
      postUniforms.paneWet.value=rainOn && ctx.state.curStation===4 && camera.position.z>-2.05 ? 1 : 0;
      postUniforms.paneEye.value.copy(camera.position);
      const proj=camera.projectionMatrix.elements;
      postUniforms.paneRay.value.setFromMatrix4(camera.matrixWorld);
      const axes=postUniforms.paneRay.value.elements;
      for(let i=0;i<3;i++){
        axes[i]/=proj[0]; axes[i+3]/=proj[5]; axes[i+6]*=-1;
      }
      postUniforms.uDropAmount.value = dropAmt;
      postUniforms.uDropBend.value = opts.balcony ? 0.0032 : 0.0026;
      postUniforms.uDropMaskY.value = typeof opts.dropMaskY === 'number' ? opts.dropMaskY : 0.0;
      postUniforms.uRayStrength.value = rayStrength;
      postUniforms.uExposure.value = opts.balcony ? 1.12 : 1.06;

      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
      renderer.toneMapping = prevTM;
      lastFrameCalls = sceneCalls + extraCalls;
      lastFrameTriangles = sceneTris + extraTris;
    }

    return {
      enabled: true,
      samples: desiredSamples,
      render,
      setSize,
      setHdrEnabled(on) { hdrToggle = !!on; },
      setRaindropEnabled(on) { raindropToggle = !!on; },
      getState() {
        return {
          supported: true,
          hdrEnabled: hdrToggle,
          samples: desiredSamples,
          raindropEnabled: raindropToggle,
          raindropActive: hdrToggle && raindropToggle && wetness > 0.002,
          wetness: Math.round(wetness * 100) / 100,
          drawCalls: lastFrameCalls,
          triangles: lastFrameTriangles,
        };
      },
      dispose() {
        cityRT.dispose();
        copy.dispose();
        sceneRT.dispose();
        dropRT.dispose();
        quadGeo.dispose();
        dropMat.dispose();
        postMat.dispose();
        glowTargets.forEach(rt => rt.dispose());
        glowPass.dispose();
      },
    };
  }

  window.CyberRoomParts = window.CyberRoomParts || {};
  window.CyberRoomParts.post = createPostPipeline;
})();
