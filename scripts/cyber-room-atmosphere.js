/*
 * Cyber Room - atmosphere part
 *
 * window.CyberRoomParts.atmosphere(T, material)
 *   Composes into a MeshBasicMaterial (including instanced, vertex-colored or
 *   textured materials) by preserving its existing onBeforeCompile/cache key
 *   and replacing Three r188's fog_fragment with a low-cost atmospheric
 *   scattering model tuned for the rainy midnight-blue Tokyo block.
 *
 * Model:
 *   - FogExp2 density is shaped by an analytic vertical density average:
 *     streets stay hazy, tower tops stay clearer.
 *   - Closed-form point-light ray integrals add restrained local wet-air glow
 *     around the cyan tower (z=-46, x=14) and the magenta neon (z=-24, x=-8/+14).
 *   - Bright warm windows / neon receive reduced extinction and in-scatter so
 *     distant highlights stay legible.
 *   No extra passes, textures, ray marching or per-frame CPU work.
 */
(function (global) {
  'use strict';

  var VERSION = 'cyber-room-atmosphere@1';
  var WORLDPOS_VAR = 'vCraWorldPos';
  var appliedMaterials = typeof WeakSet === 'function' ? new WeakSet() : null;

  var VERTEX_PARS = [
    '#include <fog_pars_vertex>',
    '#ifdef USE_FOG',
    'varying vec3 ' + WORLDPOS_VAR + ';',
    '#endif'
  ].join('\n');

  var VERTEX_FOG = [
    '#include <fog_vertex>',
    '#ifdef USE_FOG',
    'vec4 craWorld = vec4( transformed, 1.0 );',
    '#ifdef USE_BATCHING',
    'craWorld = batchingMatrix * craWorld;',
    '#endif',
    '#ifdef USE_INSTANCING',
    'craWorld = instanceMatrix * craWorld;',
    '#endif',
    WORLDPOS_VAR + ' = ( modelMatrix * craWorld ).xyz;',
    '#endif'
  ].join('\n');

  var FRAGMENT_PARS = [
    '#include <fog_pars_fragment>',
    '#ifdef USE_FOG',
    'varying vec3 ' + WORLDPOS_VAR + ';',
    '',
    '// Average of exp(-y / height) along the vertical span of the view ray.',
    'float craHeightAverage( float y0, float y1, float invHeight ) {',
    '    y0 = max( y0, 0.0 );',
    '    y1 = max( y1, 0.0 );',
    '    float dy = y1 - y0;',
    '    if ( abs( dy ) < 0.05 ) {',
    '        return exp( -0.5 * ( y0 + y1 ) * invHeight );',
    '    }',
    '    return ( exp( -y0 * invHeight ) - exp( -y1 * invHeight ) ) / ( dy * invHeight );',
    '}',
    '',
    '// Closed-form integral of a soft point-light halo along the view ray.',
    '// angle / PI is the fraction of the surrounding glow volume in front of the fragment.',
    'float craLightHalo( vec3 rayDir, float rayDist, vec3 lightPos, float radius, float core ) {',
    '    vec3 toLight = lightPos - cameraPosition;',
    '    float along = dot( toLight, rayDir );',
    '    float perp2 = dot( toLight, toLight ) - along * along;',
    '    float radius2 = radius * radius;',
    '    if ( perp2 >= radius2 ) return 0.0;',
    '    perp2 = max( perp2, 0.0 );',
    '    float window = 1.0 - smoothstep( 0.0, 1.0, perp2 / radius2 );',
    '    float a = sqrt( perp2 + core * core );',
    '    float angle = atan( ( rayDist - along ) / a ) - atan( -along / a );',
    '    float front = smoothstep( -radius * 1.5, radius * 0.25, along );',
    '    return window * ( core / a ) * ( angle * 0.31830988618 ) * front;',
    '}',
    '#endif'
  ].join('\n');

  var FRAGMENT_FOG = [
    '#ifdef USE_FOG',
    'vec3 craBase = gl_FragColor.rgb;',
    'vec3 craDelta = ' + WORLDPOS_VAR + ' - cameraPosition;',
    'float craDist = length( craDelta );',
    'vec3 craRayDir = craDelta / max( craDist, 0.0001 );',
    '',
    '// Layered FogExp2 optical depth: low streets denser than upper floors.',
    'float craAvgDensity = craHeightAverage( cameraPosition.y, ' + WORLDPOS_VAR + '.y, 0.0625 );',
    '#ifdef FOG_EXP2',
    'float craFogDensity = fogDensity;',
    '#else',
    'float craFogDensity = 0.0135;',
    '#endif',
    'float craDepth = craFogDensity * craDist * craAvgDensity;',
    'float craOptical = craDepth * craDepth;',
    'float craFogAmount = 1.0 - exp( -craOptical );',
    '',
    '// Midnight-blue ambient scatter with a faint teal city lift near ground level.',
    'vec3 craHaze = mix( fogColor, vec3( 0.014, 0.034, 0.072 ), 0.28 );',
    'float craLow = smoothstep( 0.54, 0.94, craAvgDensity );',
    'craHaze += vec3( 0.010, 0.022, 0.028 ) * craLow;',
    '',
    '// Restrained local light fog: two cyan sources through the tower height',
    '// and one magenta source per neon cluster.',
    'vec3 craGlow = vec3( 0.0 );',
    'craGlow += vec3( 0.28, 0.42, 0.82 ) * ( 0.050 * craLightHalo( craRayDir, craDist, vec3( 26.25, -11.2, -52.9 ), 9.5, 2.4 ) );',
    'craGlow += vec3( 0.52, 0.22, 0.7 ) * ( 0.040 * craLightHalo( craRayDir, craDist, vec3( 26.25, -8.8, -52.9 ), 10.5, 2.6 ) );',
    'craGlow += vec3( 0.95, 0.11, 0.08 ) * ( 0.090 * craLightHalo( craRayDir, craDist, vec3( -4.15, -1.05, -11.6 ), 4.6, 1.2 ) );',
    'craGlow += vec3( 0.95, 0.52, 0.2 ) * ( 0.045 * craLightHalo( craRayDir, craDist, vec3( -5.0, -21.5, -47.0 ), 7.0, 1.6 ) );',
    'craGlow *= clamp( craFogDensity * 74.074074, 0.0, 1.35 );',
    '',
    '// Highlight protection: bright warm windows and saturated neon keep more',
    '// of their own radiance and receive less blue in-scatter at distance.',
    'float craPeak = max( max( craBase.r, craBase.g ), craBase.b );',
    'float craFloor = min( min( craBase.r, craBase.g ), craBase.b );',
    'float craLuma = dot( craBase, vec3( 0.2126, 0.7152, 0.0722 ) );',
    'float craWarmRatio = clamp( ( craBase.r - craBase.b ) / ( craLuma + 0.04 ), 0.0, 1.0 );',
    'float craWarm = smoothstep( 0.06, 0.42, craWarmRatio );',
    'float craSat = clamp( ( craPeak - craFloor ) / ( craPeak + 0.04 ), 0.0, 1.0 );',
    'float craLit = smoothstep( 0.48, 0.88, craPeak );',
    'float craWindow = smoothstep( 0.20, 0.58, craLuma ) * mix( 0.2, 1.0, craWarm ) * craLit;',
    'float craNeon = 0.82 * smoothstep( 0.24, 0.62, craSat ) * smoothstep( 0.52, 0.90, craPeak );',
    'float craProtect = clamp( max( craWindow, craNeon ), 0.0, 1.0 );',
    '',
    'float craTransmit = exp( -craOptical * mix( 1.0, 0.42, craProtect ) );',
    'vec3 craScatter = ( craHaze * craFogAmount + craGlow ) * ( 1.0 - 0.45 * craProtect );',
    'gl_FragColor.rgb = craBase * craTransmit + craScatter;',
    '#endif'
  ].join('\n');

  function patchAtmosphereShader(shader) {
    if (!shader) return;

    var vs = shader.vertexShader;
    var fs = shader.fragmentShader;
    if (typeof vs !== 'string' || typeof fs !== 'string') return;
    if (fs.indexOf('craLightHalo') !== -1) return;

    var vertexParsAnchor = '#include <fog_pars_vertex>';
    var vertexFogAnchor = '#include <fog_vertex>';
    var fragmentParsAnchor = '#include <fog_pars_fragment>';
    var fragmentFogAnchor = '#include <fog_fragment>';

    // All-or-nothing so an incompatible third-party shader is never left half patched.
    if (vs.indexOf(vertexParsAnchor) === -1 || vs.indexOf(vertexFogAnchor) === -1 ||
        fs.indexOf(fragmentParsAnchor) === -1 || fs.indexOf(fragmentFogAnchor) === -1) {
      return;
    }

    shader.vertexShader = vs
      .replace(vertexParsAnchor, VERTEX_PARS)
      .replace(vertexFogAnchor, VERTEX_FOG);

    shader.fragmentShader = fs
      .replace(fragmentParsAnchor, FRAGMENT_PARS)
      .replace(fragmentFogAnchor, FRAGMENT_FOG);
  }

  function applyAtmosphere(T, material) {
    if (Array.isArray(material)) {
      for (var i = 0; i < material.length; i++) {
        applyAtmosphere(T, material[i]);
      }
      return material;
    }

    if (!material || typeof material !== 'object') return material;

    if (appliedMaterials) {
      if (appliedMaterials.has(material)) return material;
    } else if (material.__craAtmosphere === VERSION) {
      return material;
    }

    var previousCompile = typeof material.onBeforeCompile === 'function' ? material.onBeforeCompile : null;

    // Capture the existing cache key before replacing onBeforeCompile. The default
    // Material#customProgramCacheKey reads onBeforeCompile.toString(), so calling
    // it now preserves any earlier custom shader's identity in the key.
    var baseCacheKey = '';
    if (typeof material.customProgramCacheKey === 'function') {
      try {
        var previousKey = material.customProgramCacheKey.call(material);
        if (previousKey !== undefined && previousKey !== null) baseCacheKey = String(previousKey);
      } catch (error) {
        baseCacheKey = previousCompile ? String(previousCompile) : '';
      }
    } else if (previousCompile) {
      baseCacheKey = String(previousCompile);
    }

    material.onBeforeCompile = function (shader, renderer) {
      if (previousCompile) {
        previousCompile.call(material, shader, renderer);
      }
      patchAtmosphereShader(shader);
    };

    material.customProgramCacheKey = function () {
      return baseCacheKey + '|' + VERSION;
    };

    material.needsUpdate = true;

    if (appliedMaterials) {
      appliedMaterials.add(material);
    } else {
      material.__craAtmosphere = VERSION;
    }

    return material;
  }

  global.CyberRoomParts = global.CyberRoomParts || {};
  global.CyberRoomParts.atmosphere = applyAtmosphere;
})(typeof window !== 'undefined' ? window : this);
