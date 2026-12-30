import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from 'three'

/**
 * The engine in the tower. Air is drawn in at the front and leaves at the back as a jet: three nested
 * shells of moving streaks, plus air lines on both sides. Everything moves in the shaders.
 * The group sits on the axis of the opening. The jet itself is built along +Z and turned around.
 */
export interface ThrusterUniforms {
  time: { value: number }
  /** 0 off, 1 cruising, up to about 1.6 for a burst */
  power: { value: number }
}

const colours = {
  white: new Color('#EAF4FF'),
  light: new Color('#57A8FF'),
  royal: new Color('#1F4FE0'),
  navy: new Color('#0A1C78'),
}

const noise = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
`

const shellVertex = /* glsl */ `
  uniform float time, power, len, r0, r1, flare;
  attribute vec2 polar; // angle, distance along the jet 0..1
  varying vec2 vPolar;
  varying vec3 vN, vView;
  ${noise}
  float radius(float t) {
    // Slight swell after the lip, then a long taper
    return mix(r0, r1, pow(t, 0.8)) + flare * sin(min(t * 6.0, 1.0) * 3.14159) * 0.5;
  }
  void main() {
    float t = polar.y, a = polar.x;
    float flutter = (noise(vec3(cos(a) * 1.5, sin(a) * 1.5, t * 5.0 - time * 7.0)) - 0.5) * 0.28 * t;
    float r = radius(t) + flutter;
    float l = len * (0.72 + 0.28 * power) * (1.0 + 0.03 * sin(time * 31.0) + 0.02 * sin(time * 47.0));
    vec3 p = vec3(cos(a) * r, sin(a) * r, t * l);
    float slope = (radius(t + 0.02) - radius(t)) / (0.02 * l);
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vPolar = polar;
    vN = normalize(normalMatrix * vec3(cos(a), sin(a), -slope));
    vView = normalize(-view.xyz);
    gl_Position = projectionMatrix * view;
  }
`

const shellFragment = /* glsl */ `
  uniform float time, power, swirl, streak, diamonds, strength;
  uniform vec3 inner, outer, tail;
  varying vec2 vPolar;
  varying vec3 vN, vView;
  ${noise}
  void main() {
    float t = vPolar.y;
    float a = vPolar.x + t * swirl - time * 1.4;
    // Streaks stretched along the flow and wound around it
    float s = noise(vec3(cos(a) * streak, sin(a) * streak, t * 3.0 - time * 6.5));
    s = 0.6 * s + 0.4 * noise(vec3(cos(a) * streak * 2.3, sin(a) * streak * 2.3, t * 7.0 - time * 11.0));
    float body = smoothstep(0.28, 0.8, s);
    // Shells are thick where seen face on and vanish at the silhouette, which hides that they are surfaces
    float facing = pow(abs(dot(normalize(vN), normalize(vView))), 1.7);
    float shock = 1.0 + diamonds * pow(0.5 + 0.5 * cos(t * 34.0 - 0.6), 5.0) * (1.0 - t);
    // Bright from the nozzle on: seen from the front it backlights the wheel
    float along = smoothstep(0.0, 0.015, t) * (1.0 - smoothstep(0.5, 1.0, t)) * mix(1.0, 0.8, t);
    vec3 c = mix(outer, inner, clamp(body * 0.85 + (shock - 1.0) * 0.35, 0.0, 1.0));
    c = mix(c, tail, smoothstep(0.2, 0.9, t));
    gl_FragColor = vec4(c * (0.35 + body) * facing * along * shock * strength * power, 1.0);
    #include <colorspace_fragment>
  }
`

function shellGeometry(around: number, along: number) {
  const polar: number[] = []
  const index: number[] = []
  for (let j = 0; j <= along; j++) {
    for (let i = 0; i <= around; i++) polar.push((i / around) * Math.PI * 2, (j / along) ** 1.4)
  }
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * (around + 1) + i
      const b = a + around + 1
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const geometry = new BufferGeometry()
  // Positions come from the shader; three still wants the attribute to exist
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array((polar.length / 2) * 3), 3))
  geometry.setAttribute('polar', new Float32BufferAttribute(polar, 2))
  geometry.setIndex(index)
  return geometry
}

const lineVertex = /* glsl */ `
  uniform float time, power, from, to, wide, narrow, swirl, ease, stretch, thick;
  attribute vec4 seed; // angle, radius, speed, offset
  varying float vT;
  varying vec2 vUv;
  void main() {
    float t = fract(time * seed.z + seed.w);
    vT = t; vUv = uv;
    // ease above 1 accelerates along the way, as air does towards an intake
    float s = pow(t, ease), ds = ease * pow(max(t, 0.02), ease - 1.0);
    float a = seed.x + s * swirl - time * 0.4;
    float r = seed.y * mix(wide, narrow, s);
    vec3 centre = vec3(cos(a) * r, sin(a) * r, mix(from, to, s));
    // Quad stretched along the flow and turned towards the camera
    float dr = seed.y * (narrow - wide);
    vec3 way = vec3(cos(a) * dr - sin(a) * swirl * r, sin(a) * dr + cos(a) * swirl * r, to - from);
    vec4 v0 = modelViewMatrix * vec4(centre, 1.0);
    vec3 flow = normalize((modelViewMatrix * vec4(way, 0.0)).xyz);
    vec3 side = normalize(cross(flow, normalize(-v0.xyz)));
    v0.xyz += flow * position.y * stretch * (0.35 + 1.1 * seed.z) * (0.55 + 0.45 * ds) * (0.6 + 0.6 * power) + side * position.x * thick;
    gl_Position = projectionMatrix * v0;
  }
`

const lineFragment = /* glsl */ `
  uniform float power, strength;
  uniform vec3 inner, outer;
  varying float vT;
  varying vec2 vUv;
  void main() {
    float fade = smoothstep(0.0, 0.08, vT) * (1.0 - smoothstep(0.7, 1.0, vT));
    float shape = smoothstep(0.0, 0.75, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y)) * pow(1.0 - abs(vUv.x * 2.0 - 1.0), 1.6);
    gl_FragColor = vec4(mix(outer, inner, vUv.y) * fade * shape * power * strength, 1.0);
    #include <colorspace_fragment>
  }
`

export function createThruster({ detail = 1, length = 21 } = {}) {
  const uniforms: ThrusterUniforms = { time: { value: 0 }, power: { value: 1 } }
  const group = new Group()
  // The nozzle: behind the fan, pointing out of the back of the tower
  const jet = new Group()
  jet.position.z = -3.7
  jet.rotation.y = Math.PI
  jet.scale.set(1.8, 1.8, 1)
  group.add(jet)
  const shared = { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide } as const
  const geometry = shellGeometry(detail >= 1 ? 48 : 28, detail >= 1 ? 36 : 20)

  const materials: ShaderMaterial[] = []

  const shells = [
    { r0: 0.9, r1: 0.34, flare: 0.14, len: 1, swirl: 2.6, streak: 2.4, diamonds: 0, strength: 1.5, inner: colours.royal, outer: colours.navy, tail: colours.navy },
    { r0: 0.66, r1: 0.2, flare: 0.08, len: 0.88, swirl: 3.4, streak: 2, diamonds: 0.5, strength: 1.15, inner: colours.light, outer: colours.royal, tail: colours.royal },
    { r0: 0.36, r1: 0.04, flare: 0.05, len: 0.66, swirl: 4.5, streak: 1.4, diamonds: 1.8, strength: 1.05, inner: colours.white, outer: colours.light, tail: colours.light },
  ]
  for (const { r0, r1, flare, len, swirl, streak, diamonds, strength, inner, outer, tail } of shells) {
    const u = Object.fromEntries(Object.entries({ r0, r1, flare, swirl, streak, diamonds, strength, inner, outer, tail, len: len * length }).map(([k, value]) => [k, { value }]))
    const mesh = new Mesh(geometry, new ShaderMaterial({ ...shared, vertexShader: shellVertex, fragmentShader: shellFragment, uniforms: { ...uniforms, ...u } }))
    mesh.frustumCulled = false
    jet.add(mesh)
    materials.push(mesh.material)
  }

  const quad = new PlaneGeometry(1, 1)
  const lineGeometries: InstancedBufferGeometry[] = []
  /** Streaks of moving air between two points on the axis */
  function airLines(parent: Group, count: number, salt: number, look: { from: number; to: number; wide: number; narrow: number; swirl: number; ease: number; stretch: number; thick: number; strength: number }, inner: Color, outer: Color) {
    const lines = new InstancedBufferGeometry()
    lines.index = quad.index
    lines.setAttribute('position', quad.getAttribute('position'))
    lines.setAttribute('uv', quad.getAttribute('uv'))
    // Fixed pseudo-random spread, so the flow looks the same on every visit
    const seed = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const f = (k: number) => Math.abs((Math.sin((i + salt) * k) * 43758.5453) % 1)
      seed.set([f(12.9) * Math.PI * 2, 0.35 + 0.62 * f(78.2), 0.55 + 0.75 * f(37.7), f(93.9)], i * 4)
    }
    lines.setAttribute('seed', new InstancedBufferAttribute(seed, 4))
    lines.instanceCount = count
    const settings = Object.fromEntries(Object.entries({ ...look, inner, outer }).map(([k, value]) => [k, { value }]))
    const mesh = new Mesh(lines, new ShaderMaterial({ ...shared, vertexShader: lineVertex, fragmentShader: lineFragment, uniforms: { ...uniforms, ...settings } }))
    mesh.frustumCulled = false
    parent.add(mesh)
    lineGeometries.push(lines)
    materials.push(mesh.material)
  }
  const full = detail >= 1
  airLines(jet, full ? 70 : 32, 1, { from: 0, to: length * 1.1, wide: 0.95, narrow: 0.42, swirl: 1.3, ease: 1, stretch: 1, thick: 0.085, strength: 0.75 }, colours.white, colours.royal)
  // Intake: wide and slow far in front of the tower, fast and tight at the wheel
  airLines(group, full ? 46 : 22, 101, { from: 6.5, to: -1.6, wide: 3.6, narrow: 1.7, swirl: 1.5, ease: 1.7, stretch: 1.6, thick: 0.13, strength: 0.17 }, colours.white, colours.light)

  return {
    group,
    uniforms,
    dispose: () => {
      geometry.dispose()
      quad.dispose()
      for (const g of lineGeometries) g.dispose()
      for (const m of materials) m.dispose()
    },
  }
}
