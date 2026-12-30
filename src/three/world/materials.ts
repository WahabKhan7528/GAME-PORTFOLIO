import { AdditiveBlending, Color, DoubleSide, ShaderMaterial, type Texture, Vector3, Vector4 } from 'three'
import { fixedParts } from './parts'

/**
 * The world is unlit at runtime. Light was baked separately from surface colour, as three complete
 * states in the three channels of one texture (or of a vertex colour, for metalwork and people):
 *   r sun, g lamps and windows, b ambient
 * `sun`, `lamps` and `ambient` are the colour and strength of each state. Animating them relights
 * the whole scene, coloured light included, for the cost of three multiplications.
 */
export interface WorldUniforms {
  sun: { value: Color }
  lamps: { value: Color }
  ambient: { value: Color }
  /** Light that ignores the bake. Zero normally; used when parts are apart and walls show that no baked light reached */
  fill: { value: Color }
  exposure: { value: number }
  /** Colour the world sinks into below `fadeTop` */
  ground: { value: Color }
  fadeTop: { value: number }
  fadeBottom: { value: number }
  sunDirection: { value: Vector3 }
  /** Light thrown by the engine: colour times power */
  thrust: { value: Color }
  /**
   * Offset of each fixed part, and in w the height it is built up to: geometry above that is pressed flat onto it.
   * Entry 0 is for parts that are not merged and never changes; the others follow the order of fixedParts.
   */
  partOffset: { value: Vector4[] }
  /** How far the lamps of each storey are on, from the ground up: 1 everywhere except at night. The borders are in `lampsOn` below */
  storeys: { value: number[] }
  /** A window that stays lit whatever its storey does: its place, and in w how large it is. 0 for none */
  lastLight: { value: Vector4 }
  /** +1 when the jet leaves the front of the tower, -1 for the back */
  thrustSide: { value: number }
}

/** Colour of each light at strength 1. Warm lamps against a cool fill. */
export const lightColour = {
  sun: new Color().setRGB(1, 0.95, 0.87),
  lamps: new Color().setRGB(1, 0.72, 0.42),
  ambient: new Color().setRGB(0.62, 0.78, 1),
}

export function setLight(uniforms: WorldUniforms, sun: number, lamps: number, ambient: number) {
  uniforms.sun.value.copy(lightColour.sun).multiplyScalar(sun)
  uniforms.lamps.value.copy(lightColour.lamps).multiplyScalar(lamps)
  uniforms.ambient.value.copy(lightColour.ambient).multiplyScalar(ambient)
}

/** Light of the jet at power 1: white-blue, so brass stays brass */
export const thrustColour = new Color().setRGB(0.55, 0.95, 2.1)

/** Heights above and below everything, for `partOffset` */
export const SHOWN = 1e4
export const HIDDEN = -1e4

/** Must match SCALE in blender/pack.py and blender/bake.py */
const LIGHT_SCALE = 'vec3(1.2, 5.0, 1.2)'

/** Moves merged parts in the vertex shader. Shared with the ink drawing. */
export const partShader = /* glsl */ `
  attribute float _part;
  uniform vec4 partOffset[${fixedParts.length + 1}];
  void placePart(inout vec4 world) {
    vec4 offset = partOffset[int(_part + 0.5)];
    world.xyz += offset.xyz;
    world.y = min(world.y, offset.w);
  }
  // Outside the view on every side: a hidden part costs nothing after this point
  void hidePart() {
    if (partOffset[int(_part + 0.5)].w < -1000.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`

const vertexShader = /* glsl */ `
  ${partShader}
  #if defined(ATLAS)
    varying vec2 vUv;
  #else
    attribute vec3 color;
    varying vec3 vColor0;
    #if !defined(GLOW)
      attribute vec3 color_1;
      varying vec3 vColor1;
    #endif
  #endif
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    #if defined(ATLAS)
      vUv = uv;
    #else
      vColor0 = color;
      #if !defined(GLOW)
        vColor1 = color_1;
      #endif
    #endif
    vec4 world = modelMatrix * vec4(position, 1.0);
    placePart(world);
    vWorld = world.xyz;
    #if !defined(GLOW)
      vNormalW = mat3(modelMatrix) * normal;
    #endif
    gl_Position = projectionMatrix * viewMatrix * world;
    hidePart();
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 sun;
  uniform vec3 lamps;
  uniform vec3 ambient;
  uniform vec3 fill;
  uniform float exposure;
  uniform vec3 ground;
  uniform float fadeTop;
  uniform float fadeBottom;
  uniform vec3 sunDirection;
  uniform vec3 thrust;
  uniform float thrustSide;
  uniform float storeys[5];
  uniform vec4 lastLight;
  #if defined(ATLAS)
    uniform sampler2D lightMap;
    uniform sampler2D colourMap;
    varying vec2 vUv;
  #else
    varying vec3 vColor0;
    varying vec3 vColor1;
  #endif
  varying vec3 vWorld;
  varying vec3 vNormalW;

  float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

  // Under the island, the square, the blocks beside the tower, the engine room, the control room. Borders lie in the slabs between them
  float lampsOn() {
    float y = vWorld.y;
    float on = mix(storeys[0], storeys[1], smoothstep(-1.1, -0.7, y));
    on = mix(on, storeys[2], smoothstep(3.2, 3.6, y));
    on = mix(on, storeys[3], smoothstep(6.3, 6.7, y));
    on = mix(on, storeys[4], smoothstep(12.2, 12.7, y));
    return max(on, 1.0 - smoothstep(lastLight.w * 0.3, lastLight.w + 0.001, distance(vWorld, lastLight.xyz)));
  }

  // Centre of the opening in the tower, with the jet along z
  const vec2 ENGINE = vec2(-0.65, 8.95);

  vec3 engineLight(vec3 n) {
    float z = (vWorld.z + 2.4) * thrustSide;
    vec3 source = vec3(ENGINE, -2.4 + thrustSide * clamp(z, 1.6, 6.5));
    vec3 to = source - vWorld;
    float d2 = dot(to, to);
    float facing = max(dot(n, to * inversesqrt(d2)) * 0.8 + 0.2, 0.0);
    // The balcony and roofs hide the jet from anything below them that is close to the wall
    float open = max(smoothstep(6.2, 6.7, vWorld.y), smoothstep(2.0, 4.5, z));
    return thrust * facing * open / (1.0 + d2 * 0.5);
  }

  void main() {
    float alpha = 1.0;
    #if defined(GLOW)
      // Brightens without drifting in hue, so an orange sign stays orange
      vec3 tint = vColor0 * vColor0;
      float peak = max(tint.r, max(tint.g, tint.b)) + 1e-4;
      float level = 1.0 - exp(-peak * dot(lamps, vec3(0.333)) * lampsOn() * 8.0);
      vec3 c = mix(tint / peak, vec3(1.0, 0.86, 0.42), 0.14 * level) * level;
    #else
      #if defined(ATLAS)
        vec3 s = texture2D(lightMap, vUv).rgb;
        vec3 surface = texture2D(colourMap, vUv).rgb;
      #else
        vec3 s = vColor0;
        vec3 surface = vColor1 * vColor1;
      #endif
      s *= s * ${LIGHT_SCALE};
      vec3 n = normalize(vNormalW);
      // Inside the tunnel the baked ring light belongs to the engine, so it takes the engine's colour
      float tunnel = smoothstep(2.5, 1.7, distance(vWorld.xy, ENGINE)) * smoothstep(-5.0, -4.2, vWorld.z) * smoothstep(0.2, -0.9, vWorld.z);
      vec3 arriving = sun * s.r + mix(lamps * lampsOn(), thrust * 0.45, tunnel) * s.g + ambient * s.b + fill * (0.6 + 0.4 * n.y) + engineLight(n);
      vec3 c = surface * arriving;
      #if defined(METAL)
        // Highlight in the metal's own colour, only where the bake says light arrives
        vec3 h = normalize(sunDirection + normalize(cameraPosition - vWorld));
        c += surface * arriving * pow(max(dot(n, h), 0.0), 20.0) * 1.6;
      #elif defined(ECHO)
        // A recording, not a person: bright at the edges, hollow in the middle
        float facing = abs(dot(n, normalize(cameraPosition - vWorld)));
        alpha = mix(0.75, 0.16, facing) * (0.82 + 0.18 * step(0.5, fract(vWorld.y * 9.0)));
        c = surface;
      #endif
    #endif
    #if !defined(GLOW)
      c = 1.0 - exp(-c * exposure);
    #endif
    c = mix(ground, c, smoothstep(fadeBottom, fadeTop, vWorld.y));
    gl_FragColor = vec4(c, alpha);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - 0.5) / 255.0;
  }
`

export type WorldMaterialName = 'atlas_a' | 'atlas_b' | 'metal' | 'glow' | 'figure' | 'echo'
export interface Atlas {
  light: Texture
  colour: Texture
}

export function createWorldMaterials(a: Atlas, b: Atlas) {
  const uniforms: WorldUniforms = {
    sun: { value: new Color() },
    lamps: { value: new Color() },
    ambient: { value: new Color() },
    fill: { value: new Color(0, 0, 0) },
    exposure: { value: 1.5 },
    ground: { value: new Color('#111111') },
    fadeTop: { value: -8 },
    fadeBottom: { value: -13 },
    sunDirection: { value: new Vector3(-0.6, 0.61, 0.52).normalize() },
    thrust: { value: new Color() },
    thrustSide: { value: -1 },
    storeys: { value: [1, 1, 1, 1, 1] },
    lastLight: { value: new Vector4(0, 0, 0, 0) },
    partOffset: { value: ['', ...fixedParts].map(() => new Vector4(0, 0, 0, SHOWN)) },
  }
  setLight(uniforms, 1.5, 0.5, 0.45)
  const make = (define: string, atlas?: Atlas) =>
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines: { [define]: '' },
      // Uniform objects are shared, so one change reaches every material
      uniforms: { ...uniforms, ...(atlas && { lightMap: { value: atlas.light }, colourMap: { value: atlas.colour } }) },
    })
  const glow = make('GLOW')
  glow.side = DoubleSide
  const echo = make('ECHO')
  echo.transparent = true
  echo.depthWrite = false
  echo.blending = AdditiveBlending
  const materials: Record<WorldMaterialName, ShaderMaterial> = {
    atlas_a: make('ATLAS', a),
    atlas_b: make('ATLAS', b),
    metal: make('METAL'),
    glow,
    figure: make('FIGURE'),
    echo,
  }
  return { uniforms, materials }
}
