import {
  AdditiveBlending,
  BufferGeometry,
  type Camera,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector3,
} from 'three'
import type { WorldUniforms } from './materials'

/**
 * Five storm clouds, their rain, and lightning, in three draw calls.
 * Clouds are cards showing volumes that were computed ahead of time (blender/clouds.py).
 */
interface CloudSpec {
  at: [number, number, number]
  /** Width in metres. Height is three quarters of it */
  size: number
  /** Which of the four images, and whether to mirror it */
  image: number
  flip?: boolean
  /** Share of the rain */
  rain: number
}

/** Placed for the hero camera: around the tower on screen, behind the crane, bridge and windsock */
const clouds: CloudSpec[] = [
  { at: [-16.2, 15.5, -0.8], size: 14, image: 0, rain: 1 },
  { at: [6.2, 17.2, -12.9], size: 14, image: 1, rain: 1 },
  { at: [-9.7, 13, -10.1], size: 17, image: 2, rain: 0.7 },
  { at: [-12.5, 6, 7.8], size: 9.5, image: 3, flip: true, rain: 0.8 },
  { at: [9.3, 3.5, -13], size: 10.5, image: 0, flip: true, rain: 0.8 },
]
/** The cloud whose strikes mostly hit the mast */
const MAST_CLOUD = 1
/** Top of the mast on the tower, which draws some of the strikes */
const MAST = new Vector3(0.35, 20.1, -2.3)
/** Rain and wind lean from the front of the tower to the back */
const LEAN = new Vector3(0.04, -1, -0.16).normalize()
const FLASH = new Color().setRGB(0.62, 0.8, 1.35)

const cloudVertex = /* glsl */ `
  uniform float time;
  attribute vec4 place;  // centre, width
  attribute vec4 look;   // image column, image row, mirror, phase
  attribute float flash;
  varying vec2 vUv, vLocal;
  varying float vFlash;
  void main() {
    vec3 c = place.xyz;
    c.x += sin(time * 0.11 + look.w * 6.28) * 0.5;
    c.y += sin(time * 0.17 + look.w * 9.0) * 0.18;
    vec4 view = viewMatrix * vec4(c, 1.0);
    // Cards stay upright and face the camera
    view.xy += position.xy * vec2(place.w, place.w * 0.75);
    vLocal = uv;
    vec2 cell = vec2(mix(uv.x, 1.0 - uv.x, look.z), 1.0 - uv.y);
    vUv = (look.xy + cell) * 0.5;
    vFlash = flash;
    gl_Position = projectionMatrix * view;
  }
`

const cloudFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 sun, ambient, flashColour, ground;
  uniform float time, exposure, level;
  varying vec2 vUv, vLocal;
  varying float vFlash;
  void main() {
    // A slow roll in the edges, small enough to stay inside the image's empty border
    vec2 roll = vec2(sin(vLocal.y * 9.0 + time * 0.35), cos(vLocal.x * 7.0 - time * 0.28)) * 0.0035;
    vec4 t = texture2D(map, vUv + roll);
    if (t.a < 0.004) discard;
    vec3 s = t.rgb * t.rgb;
    // Heavy, dark cloud: the sun only catches the tops
    vec3 c = sun * pow(s.r, 1.5) * 0.17 + ambient * (s.b * 0.17 + 0.012) + flashColour * s.g * vFlash * 2.6;
    c = 1.0 - exp(-c * exposure);
    gl_FragColor = vec4(c, t.a * level);
    #include <colorspace_fragment>
  }
`

const rainVertex = /* glsl */ `
  uniform float time;
  uniform vec3 lean;
  attribute vec4 drop;  // start, phase
  attribute vec2 run;   // speed, length of the streak
  varying vec2 vUv;
  varying float vFade;
  void main() {
    const float FALL = 24.0;
    float t = fract(drop.w + time * run.x / FALL);
    vec3 head = drop.xyz + lean * t * FALL;
    vec4 view = viewMatrix * vec4(head, 1.0);
    vec3 dir = normalize((viewMatrix * vec4(lean, 0.0)).xyz);
    vec3 side = normalize(cross(dir, normalize(-view.xyz)));
    view.xyz += dir * position.y * run.y + side * position.x * 0.028;
    vUv = uv;
    vFade = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.72, 1.0, t));
    gl_Position = projectionMatrix * view;
  }
`

const rainFragment = /* glsl */ `
  uniform vec3 tint;
  uniform float flashAll, level;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    float a = (1.0 - vUv.y) * (1.0 - abs(vUv.x * 2.0 - 1.0)) * vFade;
    gl_FragColor = vec4(tint * a * (0.55 + flashAll * 0.8) * level, 1.0);
  }
`

const boltVertex = /* glsl */ `
  attribute float side;
  varying float vSide;
  varying float vAlong;
  attribute float along;
  void main() {
    vSide = side; vAlong = along;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`

const boltFragment = /* glsl */ `
  uniform float power;
  varying float vSide, vAlong;
  void main() {
    float d = abs(vSide);
    float core = smoothstep(0.13, 0.03, d);
    float halo = pow(1.0 - d, 3.0) * 0.4;
    float end = 1.0 - smoothstep(0.75, 1.0, vAlong);
    gl_FragColor = vec4((vec3(0.92, 0.96, 1.0) * core + vec3(0.2, 0.42, 1.0) * halo) * power * end, 1.0);
  }
`

/** Small seeded generator, so placement is identical on every visit. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const POINTS = 26
const BRANCHES = 3

export interface Storm {
  group: Group
  /** Strength of the current flash, 0 to about 1. Add it to the world's ambient light. */
  update: (time: number, camera: Camera) => number
  /** Starts a strike now, for scripted moments. Ignored if the last one was under 2.4 s ago */
  strike: (cloud?: number) => void
  /** Fades clouds and rain, 0 to 1 */
  setLevel: (level: number) => void
  /** Share of the rain to draw, 0 to 1 */
  setRain: (share: number) => void
  dispose: () => void
}

export function createStorm(map: Texture, world: WorldUniforms, { drops = 520, lightning = true } = {}): Storm {
  const group = new Group()
  const level = { value: 1 }
  const time = { value: 0 }
  const random = seeded(4711)
  const quad = new PlaneGeometry(1, 1)
  const instanced = () => {
    const g = new InstancedBufferGeometry()
    g.index = quad.index
    g.setAttribute('position', quad.getAttribute('position'))
    g.setAttribute('uv', quad.getAttribute('uv'))
    return g
  }

  // Clouds
  const n = clouds.length
  const cloudGeometry = instanced()
  const place = new InstancedBufferAttribute(new Float32Array(n * 4), 4)
  const look = new InstancedBufferAttribute(new Float32Array(n * 4), 4)
  const flash = new InstancedBufferAttribute(new Float32Array(n), 1)
  for (const a of [place, look, flash]) a.setUsage(DynamicDrawUsage)
  cloudGeometry.setAttribute('place', place)
  cloudGeometry.setAttribute('look', look)
  cloudGeometry.setAttribute('flash', flash)
  cloudGeometry.instanceCount = n
  const cloudMesh = new Mesh(
    cloudGeometry,
    new ShaderMaterial({
      vertexShader: cloudVertex,
      fragmentShader: cloudFragment,
      transparent: true,
      depthWrite: false,
      uniforms: { time, level, map: { value: map }, sun: world.sun, ambient: world.ambient, exposure: world.exposure, ground: world.ground, flashColour: { value: FLASH } },
    }),
  )
  cloudMesh.renderOrder = 1

  // Rain. Each drop belongs to one cloud and starts under its base
  const rainGeometry = instanced()
  const drop = new Float32Array(drops * 4)
  const run = new Float32Array(drops * 2)
  const share = clouds.reduce((sum, c) => sum + c.rain, 0)
  // Clouds take turns by weight, so drawing only the first part of the list still rains from all of them
  const owed = clouds.map(() => 0)
  for (let i = 0; i < drops; i++) {
    clouds.forEach((c, k) => (owed[k]! += c.rain / share))
    const k = owed.indexOf(Math.max(...owed))
    owed[k]!--
    const c = clouds[k]!
    const angle = random() * Math.PI * 2
    const r = Math.sqrt(random())
    drop.set([c.at[0] + Math.cos(angle) * r * c.size * 0.3, c.at[1] - c.size * 0.13, c.at[2] + Math.sin(angle) * r * c.size * 0.16, random()], i * 4)
    run.set([13 + random() * 7, 0.7 + random() * 0.9], i * 2)
  }
  rainGeometry.setAttribute('drop', new InstancedBufferAttribute(drop, 4))
  rainGeometry.setAttribute('run', new InstancedBufferAttribute(run, 2))
  rainGeometry.instanceCount = drops
  const flashAll = { value: 0 }
  const additive = { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide } as const
  const rainMesh = new Mesh(
    rainGeometry,
    new ShaderMaterial({ ...additive, vertexShader: rainVertex, fragmentShader: rainFragment, uniforms: { time, level, flashAll, lean: { value: LEAN }, tint: { value: new Color('#9DB4D6') } } }),
  )
  rainMesh.renderOrder = 2

  // Lightning: one ribbon buffer, rewritten when a strike begins
  const ribbons = 1 + BRANCHES
  const boltGeometry = new BufferGeometry()
  const boltPosition = new Float32BufferAttribute(new Float32Array(ribbons * POINTS * 2 * 3), 3).setUsage(DynamicDrawUsage)
  const sides = new Float32Array(ribbons * POINTS * 2)
  const alongs = new Float32Array(ribbons * POINTS * 2)
  const index: number[] = []
  for (let b = 0; b < ribbons; b++) {
    for (let p = 0; p < POINTS; p++) {
      const v = (b * POINTS + p) * 2
      sides[v] = -1
      sides[v + 1] = 1
      alongs[v] = alongs[v + 1] = p / (POINTS - 1)
      if (p < POINTS - 1) index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3)
    }
  }
  boltGeometry.setAttribute('position', boltPosition)
  boltGeometry.setAttribute('side', new Float32BufferAttribute(sides, 1))
  boltGeometry.setAttribute('along', new Float32BufferAttribute(alongs, 1))
  boltGeometry.setIndex(index)
  const boltPower = { value: 0 }
  const boltMesh = new Mesh(boltGeometry, new ShaderMaterial({ ...additive, vertexShader: boltVertex, fragmentShader: boltFragment, uniforms: { power: boltPower } }))
  boltMesh.renderOrder = 3
  boltMesh.visible = false

  for (const mesh of [cloudMesh, rainMesh, boltMesh]) {
    mesh.frustumCulled = false
    group.add(mesh)
  }

  const eye = new Vector3()
  const p = new Vector3()
  const q = new Vector3()
  const across = new Vector3()
  const path = Array.from({ length: POINTS }, () => new Vector3())

  function ribbon(slot: number, from: Vector3, to: Vector3, width: number, jag: number) {
    // Offsets wander instead of jumping, which reads as one connected channel
    let ox = 0
    let oz = 0
    for (let k = 0; k < POINTS; k++) {
      const t = k / (POINTS - 1)
      const hold = Math.min(1, t * 6, (1 - t) * 6 + (to === MAST ? 0 : 0.6))
      ox = ox * 0.72 + (Math.random() - 0.5) * jag
      oz = oz * 0.72 + (Math.random() - 0.5) * jag * 0.6
      path[k]!.lerpVectors(from, to, t).add(q.set(ox * hold, (Math.random() - 0.5) * jag * 0.25 * hold, oz * hold))
    }
    for (let k = 0; k < POINTS; k++) {
      p.copy(path[k]!)
      across.subVectors(path[Math.min(k + 1, POINTS - 1)]!, path[Math.max(k - 1, 0)]!).cross(q.subVectors(eye, p)).normalize()
      const w = width * (1 - 0.55 * (k / (POINTS - 1)))
      const v = (slot * POINTS + k) * 2
      boltPosition.setXYZ(v, p.x - across.x * w, p.y - across.y * w, p.z - across.z * w)
      boltPosition.setXYZ(v + 1, p.x + across.x * w, p.y + across.y * w, p.z + across.z * w)
    }
  }

  let now = 0
  let started = -Infinity
  let active = 0
  let next = Infinity
  let last = -1

  function strike(which?: number) {
    if (!lightning || now - started < 2.4) return
    let k = which ?? Math.floor(Math.random() * n)
    if (which === undefined && k === last) k = (k + 1) % n
    last = active = k
    started = now
    // At least 2.4 s apart, and each strike pulses twice: well under three flashes a second
    next = now + 2.4 + Math.random() * 3.4
    const { at, size } = clouds[k]!
    const from = new Vector3(at[0] + (Math.random() - 0.5) * size * 0.25, at[1] - size * 0.1, at[2])
    const hitsMast = k === MAST_CLOUD && Math.random() < 0.75
    const to = hitsMast ? MAST : new Vector3(from.x + (Math.random() - 0.5) * 5, -7 - Math.random() * 3, from.z + (Math.random() - 0.5) * 3)
    ribbon(0, from, to, 0.62, hitsMast ? 0.7 : 1.5)
    // Read every root before the branches reuse the path buffer
    const branches: [Vector3, Vector3][] = []
    for (let b = 1; b <= BRANCHES; b++) {
      const root = path[Math.floor(POINTS * (0.2 + 0.18 * b))]!.clone()
      const tip = root.clone().add(q.set((Math.random() - 0.5) * 7, -1.5 - Math.random() * 3.5, (Math.random() - 0.5) * 3))
      branches.push([root, tip])
    }
    branches.forEach(([root, tip], b) => ribbon(b + 1, root, tip, 0.3, 0.8))
    boltPosition.needsUpdate = true
  }

  /** Two pulses: a leader, a short gap, then the main stroke dying away. */
  const envelope = (age: number) => {
    if (age < 0 || age > 0.9) return 0
    const first = age < 0.07 ? 0.55 : 0
    const main = age >= 0.13 ? Math.exp(-(age - 0.13) * 6.5) : 0
    return Math.max(first, main)
  }

  const order = clouds.map((_, k) => k)
  const depth = new Float32Array(n)

  return {
    group,
    strike,
    setLevel(value) {
      level.value = value
      cloudMesh.visible = value > 0
    },
    setRain(value) {
      rainGeometry.instanceCount = Math.round(drops * value)
      rainMesh.visible = value > 0
    },
    update(t, camera) {
      now = time.value = t
      // Strikes begin only once something has set the first one off
      camera.getWorldPosition(eye)
      if (lightning && t >= next) strike()
      const power = envelope(t - started)

      // Far cards first. Five items, so sorting every frame costs nothing
      clouds.forEach(({ at }, k) => (depth[k] = p.fromArray(at).distanceToSquared(eye)))
      order.sort((a, b) => depth[b]! - depth[a]!)
      order.forEach((k, slot) => {
        const { at, size, image, flip } = clouds[k]!
        place.setXYZW(slot, at[0], at[1], at[2], size)
        look.setXYZW(slot, image % 2, Math.floor(image / 2), flip ? 1 : 0, k / n)
        // Neighbours catch a little of the light
        flash.setX(slot, k === active ? power : power * 0.12)
      })
      place.needsUpdate = look.needsUpdate = flash.needsUpdate = true

      boltPower.value = Math.min(1, power * 1.5)
      boltMesh.visible = power > 0.12
      flashAll.value = power
      return power
    },
    dispose() {
      for (const mesh of [cloudMesh, rainMesh, boltMesh]) {
        mesh.geometry.dispose()
        ;(mesh.material as ShaderMaterial).dispose()
      }
      quad.dispose()
      map.dispose()
    },
  }
}

/** Colour a flash adds to the world's ambient light, per unit of strength. */
export const flashAmbient = FLASH
