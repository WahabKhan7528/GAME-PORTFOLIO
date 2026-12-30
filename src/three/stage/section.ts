import {
  AlwaysDepth, AlwaysStencilFunc, BackSide, BoxGeometry, BufferGeometry, CircleGeometry, Color, ConeGeometry, DataTexture, DoubleSide, Float32BufferAttribute, FrontSide, GreaterDepth, Group,
  IncrementWrapStencilOp, KeepStencilOp, LessStencilFunc, LineSegments, Mesh, type Object3D, type PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, type Texture, TextureLoader, Vector3, Vector4,
  type WebGLRenderer, type WebGLRenderTarget,
} from 'three'
import type { World } from '../world/parseWorld'
import { compile, createSheet, nothing, type Sheet, surfaceFragment, surfaceVertex } from './ink'
import { director } from './director'
import { cutAt, plane, roomFront, rooms, roomSize } from './rooms'

/**
 * The building cut open. Everything in front of a plane is left out, and material that the plane passes through is
 * filled the way section drawings do it. Which points are inside material is counted, not guessed: looking from the plane
 * into the building, a point is inside when more surfaces are left than entered. The stencil buffer does the counting.
 */

/** One room as the page wants it */
export interface RoomState {
  width: number
  height: number
  /** Lamp, 0 to 1 */
  light: number
  /** What hangs on the wall. Null is an empty frame */
  picture: string | null
  /** Someone stands in front of it */
  visitor: boolean
}

const roomVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vFacing;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vFacing = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
/** Bare concrete under one lamp. `INSIDE` is the room itself, seen from within; without it, things that stand in the room. */
const roomFragment = /* glsl */ `
  uniform vec3 low, high, lamp, surface, person;
  #if defined(PICTURE)
    uniform sampler2D map;
    uniform vec4 crop;
    varying vec2 vUv;
  #endif
  uniform float light;
  varying vec3 vWorld;
  varying vec3 vFacing;
  float seam(float v, float every) { float d = abs(fract(v / every + 0.5) - 0.5) * every; return smoothstep(0.022, 0.008, d); }
  float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    vec3 n = normalize(gl_FrontFacing ? vFacing : -vFacing);
    vec3 to = lamp - vWorld;
    float d2 = dot(to, to);
    vec3 l = to * inversesqrt(d2);
    // The shade lets light out below only
    float cone = smoothstep(0.02, 0.5, l.y);
    float direct = max(dot(n, l), 0.0) * cone / (0.7 + d2);
    vec3 c = surface;
    #if defined(PICTURE)
      c *= texture2D(map, vUv * crop.xy + crop.zw).rgb;
    #endif
    float corners = 1.0;
    #if defined(INSIDE)
      vec3 a = vWorld - low, b = high - vWorld;
      vec3 near = min(a, b);
      vec3 open = 1.0 - 0.72 * exp(-near * 3.2);
      open = mix(open, vec3(1.0), abs(n));
      corners = open.x * open.y * mix(open.z, 1.0, step(b.z, a.z));
      // Shuttering: the joints the boards left in the concrete
      float joints = abs(n.y) > 0.5 ? max(seam(vWorld.x - low.x, 1.25), seam(b.z, 1.2)) : abs(n.x) > 0.5 ? max(seam(b.z, 1.2), seam(a.y, 1.12)) : max(seam(a.x, 1.25), seam(a.y, 1.12));
      c *= 1.0 - 0.32 * joints;
      // Where the person stands
      vec2 foot = (vWorld.xz - person.xz) / vec2(0.42, 0.3);
      if (n.y > 0.5) direct *= 1.0 - 0.85 * exp(-dot(foot, foot));
    #endif
    vec3 warm = vec3(1.0, 0.85, 0.64) * direct * 5.2;
    // Light thrown back by the floor and the picture, strongest near them
    vec3 bounce = vec3(1.0, 0.95, 0.88) * (0.13 + 0.2 / (1.0 + 0.55 * d2)) * corners;
    c *= (warm * mix(0.7, 1.0, corners) + bounce) * light;
    #if defined(BULB)
      c = vec3(1.0, 0.9, 0.7) * 3.0 * light;
    #endif
    c = 1.0 - exp(-c * 1.5);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - 0.5) / 255.0;
  }
`

const ground = new Color('#111111')
const maskVertex = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #if defined(OPEN)
      gl_Position.z = gl_Position.w * 0.99999;
    #endif
  }
`
const maskFragment = /* glsl */ `void main() { gl_FragColor = vec4(1.0); }`

export function createSection(world: World, target: WebGLRenderTarget) {
  const cut = { value: plane.from as number }
  const near = { value: 1 }
  const far = { value: 2 }
  const partOffset: { value: Vector4[] } = world.uniforms.partOffset

  // First pass: what is left of the building, then the cut material, then the openings
  const pass = (defines: Record<string, string>, settings: object = {}) =>
    new ShaderMaterial({ vertexShader: surfaceVertex, fragmentShader: surfaceFragment, uniforms: { partOffset, near, far, cut }, defines, ...settings })
  const surface = pass({ CUT: '' })
  // Counts only what lies behind the plane, whose depth is already there: the graphics chip skips the rest without running a shader
  const counting = new ShaderMaterial({
    vertexShader: surfaceVertex,
    fragmentShader: maskFragment,
    uniforms: { partOffset },
    colorWrite: false,
    depthFunc: GreaterDepth,
    depthWrite: false,
    side: DoubleSide,
    stencilWrite: true,
    stencilFunc: AlwaysStencilFunc,
    stencilZPass: IncrementWrapStencilOp,
  })
  const plate = new ShaderMaterial({ vertexShader: maskVertex, fragmentShader: maskFragment, colorWrite: false })
  const material = pass({ FLAG: 'vec2(1.0, 1.0)' }, { stencilWrite: true, stencilFunc: LessStencilFunc, stencilRef: 128 })
  const opening = pass({ FLAG: 'vec2(1.0, 0.0)' }, { depthFunc: AlwaysDepth })
  const cap = new Mesh(new PlaneGeometry(60, 60), material)
  const holes = rooms.map(() => new Mesh(new PlaneGeometry(1, 1), opening))
  const caps = new Scene()
  caps.add(cap, ...holes)
  // Window panes and lamps are single sheets, not solids, so they would spoil the count
  const sheets: Object3D[] = []
  world.scene.traverse((node) => {
    const mesh = node as Mesh
    if (mesh.isMesh && (mesh.material as ShaderMaterial).defines?.GLOW !== undefined) sheets.push(mesh)
  })
  const sheet = createSheet('section')

  // Second pass: the rooms, lit and in colour like the rest of the model
  const inside = new Scene()
  const sets = rooms.map((room) => createRoom(world, room, cut))
  inside.add(...sets.map((set) => set.group))
  // The rooms are drawn over the finished drawing, so the wall around their openings has to hide what is behind it:
  // depth only, near on the plane and far again in each opening
  const wall = new ShaderMaterial({ vertexShader: maskVertex, fragmentShader: maskFragment, colorWrite: false })
  const gap = new ShaderMaterial({ vertexShader: maskVertex, fragmentShader: maskFragment, colorWrite: false, depthFunc: AlwaysDepth, defines: { OPEN: '' } })
  const front = new Mesh(cap.geometry, wall)
  const gaps = holes.map((hole) => new Mesh(hole.geometry, gap))
  front.renderOrder = -2
  for (const mesh of gaps) mesh.renderOrder = -1
  inside.add(front, ...gaps)
  const frame = createFrame()
  inside.add(frame)
  const made = [surface, counting, plate, material, opening, wall, gap, frame.material, ...sets.flatMap((set) => set.materials)]

  return {
    prepare: (gl: WebGLRenderer) => Promise.all([compile(gl, [surface, counting, plate, material, opening], target), compile(gl, sheet.materials, null), compile(gl, inside, null)]),
    render(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, share: number, states: readonly (RoomState | undefined)[], look: Sheet) {
      cut.value = cutAt(share)
      near.value = camera.near
      far.value = camera.far
      cap.position.z = front.position.z = cut.value
      // Ends below the mast once that is gone (see CUT in ink.ts), or the ends of its wires would stay behind as dots
      const top = cut.value < -2 ? 16.4 : 30
      cap.scale.y = (top + 30) / 60
      cap.position.y = (top - 30) / 2
      const reached = cut.value < roomFront
      rooms.forEach((_, i) => {
        const state = states[i]
        holes[i]!.visible = gaps[i]!.visible = sets[i]!.group.visible = Boolean(state) && reached
        if (!state) return
        sets[i]!.set(state)
        holes[i]!.position.set(rooms[i]!.x, rooms[i]!.floor + state.height / 2, cut.value)
        holes[i]!.scale.set(state.width, state.height, 1)
        gaps[i]!.position.copy(holes[i]!.position)
        gaps[i]!.scale.copy(holes[i]!.scale)
      })
      frame.position.z = cut.value
      // Comes in with the plane and leaves when it has arrived
      const strength = Math.min(1, share * 8, (1 - share) * 5) * 0.8
      frame.material.uniforms.strength!.value = strength
      frame.visible = strength > 0.01

      if (look.strength === 0) {
        gl.setClearColor(ground, 1)
        gl.clear()
      } else sheet.render(gl, camera, target, look, () => {
        const background = scene.background
        const { autoClear } = gl
        scene.background = nothing
        gl.autoClear = false
        gl.state.buffers.stencil.setClear(128)
        gl.setClearColor(nothing, 1)
        gl.clear(true, true, true)
        scene.background = null
        if (share > 0) {
          cap.material = plate
          for (const hole of holes) hole.visible = false
          gl.render(caps, camera)
          cap.material = material
          for (const mesh of sheets) mesh.visible = false
          // Up for every surface left, down for every surface entered, in one go. Three only knows one operation for both sides
          // of a surface; it sets that when it changes, so after setting it here the two sides can be told apart by hand
          const { stencil } = gl.state.buffers
          const context = gl.getContext()
          stencil.setOp(KeepStencilOp, KeepStencilOp, IncrementWrapStencilOp)
          context.stencilOpSeparate(context.FRONT, context.KEEP, context.KEEP, context.DECR_WRAP)
          scene.overrideMaterial = counting
          gl.render(scene, camera)
          stencil.setOp(KeepStencilOp, KeepStencilOp, KeepStencilOp)
          for (const mesh of sheets) mesh.visible = true
          for (const [i, hole] of holes.entries()) hole.visible = gaps[i]!.visible
          gl.clearDepth()
        }
        scene.overrideMaterial = surface
        gl.render(scene, camera)
        if (share > 0) gl.render(caps, camera)
        gl.state.buffers.stencil.setClear(0)
        scene.overrideMaterial = null
        scene.background = background
        gl.autoClear = autoClear
      })
      if (share <= 0) return
      gl.autoClear = false
      gl.clearDepth()
      gl.render(inside, camera)
      gl.autoClear = true
    },
    dispose() {
      for (const material of made) material.dispose()
      for (const set of sets) set.dispose()
      for (const { group } of sets) group.traverse((node) => node.userData.own && (node as Mesh).geometry.dispose())
      cap.geometry.dispose()
      for (const hole of holes) hole.geometry.dispose()
      frame.geometry.dispose()
      sheet.dispose()
    },
  }
}
/** The cutting plane itself, as the thin frame that travels through the building */
function createFrame() {
  const [l, r, b, t] = [-9.4, 9.6, -11.2, 21.4]
  const shape = new BufferGeometry()
  shape.setAttribute('position', new Float32BufferAttribute([l, b, 0, r, b, 0, r, b, 0, r, t, 0, r, t, 0, l, t, 0, l, t, 0, l, b, 0], 3))
  const material = new ShaderMaterial({
    vertexShader: maskVertex,
    fragmentShader: /* glsl */ `uniform float strength; void main() { gl_FragColor = vec4(vec3(0.96), strength); }`,
    uniforms: { strength: { value: 0 } },
    transparent: true,
  })
  return new LineSegments(shape, material)
}

/** Fills the 16:9 frame on the wall with a picture of any shape, cut at the edges */
function cover(crop: Vector4, { width, height }: { width: number; height: number }) {
  const ratio = width / height / (16 / 9)
  const [x, y] = [Math.min(1, 1 / ratio), Math.min(1, ratio)]
  crop.set(x, y, (1 - x) / 2, (1 - y) / 2)
}

/** One room: bare concrete, a lamp, a picture on the wall and someone looking at it */
function createRoom(world: World, room: (typeof rooms)[number], cut: { value: number }) {
  const back = plane.to - roomSize.depth
  const uniforms = {
    low: { value: new Vector3() },
    high: { value: new Vector3() },
    lamp: { value: new Vector3() },
    person: { value: new Vector3(0, -100, 0) },
    light: { value: 0 },
  }
  const make = (colour: string, defines: Record<string, string> = {}, side: typeof FrontSide | typeof BackSide | typeof DoubleSide = FrontSide) =>
    new ShaderMaterial({ vertexShader: roomVertex, fragmentShader: roomFragment, uniforms: { ...uniforms, surface: { value: new Color(colour) } }, defines, side })
  const concrete = make('#b9b4ab', { INSIDE: '' }, BackSide)
  const steel = make('#2a2b2e', {}, DoubleSide)
  const canvas = make('#f2efe8', { PICTURE: '' })
  const blank = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  blank.needsUpdate = true
  const map: { value: Texture } = { value: blank }
  const crop = new Vector4(1, 1, 0, 0)
  Object.assign(canvas.uniforms, { map, crop: { value: crop } })
  const bulb = make('#ffffff', { BULB: '' }, DoubleSide)

  const group = new Group()
  const add = (shape: BufferGeometry, material: ShaderMaterial, parent: Object3D = group) => {
    const mesh = new Mesh(shape, material)
    mesh.userData.own = true
    parent.add(mesh)
    return mesh
  }
  const shell = add(new BoxGeometry(1, 1, 1), concrete)
  const cable = add(new BoxGeometry(0.025, 1, 0.025), steel)
  const shade = add(new ConeGeometry(0.24, 0.15, 24, 1, true), steel)
  const glow = add(new CircleGeometry(0.13, 20).rotateX(Math.PI / 2), bulb)

  const picture = new Group()
  group.add(picture)
  add(new BoxGeometry(2.4, 1.35, 0.05), canvas, picture)
  for (const [w, h, x, y] of [[2.52, 0.06, 0, 0.705], [2.52, 0.06, 0, -0.705], [0.06, 1.47, 1.23, 0], [0.06, 1.47, -1.23, 0]] as const) {
    add(new BoxGeometry(w, h, 0.1), steel, picture).position.set(x, y, 0.01)
  }
  const person = world.parts.figure.clone()
  person.rotation.set(0, Math.PI, 0)
  person.position.set(room.x - 1.05, room.floor, back + 1.9)
  group.add(person)

  let hung: string | null = null
  /** Hangs a picture. It is downloaded the first time the room is drawn; until then the frame is empty */
  const hang = (address: string | null) => {
    if (address === hung) return
    hung = address
    if (map.value !== blank) map.value.dispose()
    map.value = blank
    if (!address) return
    new TextureLoader().load(address, (texture) => {
      if (hung !== address) return texture.dispose()
      texture.colorSpace = SRGBColorSpace
      cover(crop, texture.image as HTMLImageElement)
      map.value = texture
      director.dirty = true
    })
  }

  return {
    group,
    materials: [concrete, steel, canvas, bulb],
    dispose() {
      hang(null)
      blank.dispose()
    },
    set({ width, height, light, picture: address, visitor }: RoomState) {
      const front = Math.min(cut.value, roomFront)
      hang(address)
      const ceiling = room.floor + height
      uniforms.low.value.set(room.x - width / 2, room.floor, back)
      uniforms.high.value.set(room.x + width / 2, ceiling, front)
      shell.position.set(room.x, room.floor + height / 2, (back + front) / 2)
      shell.scale.set(width, height, front - back)
      const drop = 0.16
      const middle = back + 1.25
      cable.position.set(room.x, ceiling - drop / 2, middle)
      cable.scale.y = drop
      shade.position.set(room.x, ceiling - drop - 0.06, middle)
      glow.position.set(room.x, ceiling - drop - 0.12, middle)
      uniforms.lamp.value.set(room.x, ceiling - drop - 0.15, middle)
      uniforms.light.value = light
      person.visible = visitor
      picture.position.set(room.x, room.floor + height * 0.5, back + 0.06)
      uniforms.person.value.set(person.position.x, visitor ? room.floor : -100, person.position.z)
    },
  }
}
