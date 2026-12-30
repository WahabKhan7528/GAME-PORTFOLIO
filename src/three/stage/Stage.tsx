import { advance, createRoot, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { Color, MathUtils, type Mesh, type Object3D, type PerspectiveCamera, type Scene, Vector3, type WebGLRenderer } from 'three'
import { gsap } from '@/animations/motion'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { useApp } from '@/stores/app'
import { FrameGovernor, type QualityTier } from '@/utils/quality'
import { takeCanvas } from '@/utils/webgl'
import { setLight, thrustColour } from '../world/materials'
import { parseWorld, type World, type WorldFile } from '../world/parseWorld'
import { type WorldPart, worldParts } from '../world/parts'
import { createStorm, flashAmbient, type Storm } from '../world/storm'
import { createThruster } from '../world/thruster'
import { anchorPoints, layerOf, lift, modulesPose, shared, span, storyOffset, storyPose } from './arrange'
import { director, type Framing, frameFor, lastWindow, type Pose, storeys } from './director'
import { createEntrance } from './entrance'
import { createInk } from './ink'
import { approach, cutAt, plane, roomFront, rooms, roomShape, sectionView, type View } from './rooms'
import { createSection } from './section'

export interface StageProps {
  files: Record<WorldFile, ArrayBuffer>
  /** Which build of the model was downloaded */
  detail: 'high' | 'low'
  /** First frame is on screen */
  onLive: () => void
  /** Share of the preparation that is done, 0 to 1 */
  onProgress: (share: number) => void
  onFail: (error: unknown) => void
}

const pixelRatio: Record<QualityTier, number> = { low: 1, balanced: 1.25, high: 2 }
const rainShare: Record<QualityTier, number> = { low: 0.5, balanced: 1, high: 1 }
const GROUND = new Color('#111111')
const PAPER = new Color('#e5e5e5')
const NIGHT = new Color('#080808')
/** Moonlight uses the baked light of the sun, so it has the right shadows */
const MOON = new Color().setRGB(0.065, 0.1, 0.2)
const NIGHT_SKY = new Color().setRGB(0.014, 0.021, 0.04)

// For trying out states by hand on the development server. Not in the build
if (import.meta.env.DEV) Object.assign(window, { director })

/**
 * The canvas. React Three Fiber's own <Canvas> hands all of Three.js to its renderer, used or not, and the whole library is downloaded.
 * Nothing here is written as JSX but <primitive>, so the root is made by hand and the build can leave the rest out.
 */
export default function Stage({ files, detail, onLive, onProgress, onFail }: StageProps) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const frame = box.current!
    const canvas = frame.appendChild(takeCanvas())
    canvas.style.display = 'block'
    const root = createRoot(canvas)
    const coarse = matchMedia('(pointer: coarse)').matches
    const fit = () => {
      const { clientWidth: width, clientHeight: height } = frame
      if (!width || !height) return
      // Small touch screens are dense, so 1 would look soft there; they also have far fewer pixels to fill
      const cap = Math.max(pixelRatio[useApp.getState().quality], coarse ? 1.5 : 1)
      root
        .configure({
          flat: true,
          frameloop: 'never',
          dpr: Math.min(devicePixelRatio, cap),
          size: { width, height, top: 0, left: 0 },
          gl: { antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' },
          onCreated: ({ gl, scene }) => {
            scene.background = GROUND
            // Reading shader logs makes the page wait for the graphics driver
            gl.debug.checkShaderErrors = import.meta.env.DEV
          },
        })
        .catch(onFail)
    }
    const size = new ResizeObserver(fit)
    const off = useApp.subscribe((now, before) => now.quality !== before.quality && fit())
    fit()
    // After a pause: opening the canvas has taken long enough
    const start = setTimeout(() =>
      root.render(
        <ErrorBoundary fallback={null} onError={onFail}>
          <Building files={files} detail={detail} onLive={onLive} onProgress={onProgress} onFail={onFail} />
        </ErrorBoundary>,
      ),
    )
    size.observe(frame)
    return () => {
      clearTimeout(start)
      size.disconnect()
      off()
      root.unmount()
      canvas.remove()
    }
  }, [files, detail, onLive, onProgress, onFail])

  return <div ref={box} style={{ width: '100%', height: '100%' }} />
}

interface Set3D {
  world: World
  storm: Storm
  thruster: ReturnType<typeof createThruster>
  ink: ReturnType<typeof createInk>
  /** The rooms for Projects. Made when they are first asked for: nobody needs them on the first screen */
  section: () => ReturnType<typeof createSection>
  leave: () => void
}

/** Lets the page answer in between. A slow phone would otherwise stand still for seconds while the world is set up */
const breath = () => new Promise<void>((resolve) => setTimeout(resolve))

function Building({ files, detail, onLive, onFail, onProgress }: StageProps) {
  const { gl, scene, camera, size } = useThree()
  const [set, setSet] = useState<Set3D | null>(null)
  const quality = useApp((s) => s.quality)
  const running = useRef(false)
  const resting = useRef(false)
  /** Everything has been handed over to the graphics chip. Before that, nobody would see what is drawn, and drawing would hold up the rest */
  const prepared = useRef(false)
  const entranceTimeline = useRef<gsap.core.Timeline | null>(null)

  // Build everything once
  useEffect(() => {
    let cancelled = false
    let made: Set3D | null = null
    parseWorld(files)
      .then(async (world) => {
        const full = detail === 'high'
        await breath()
        const storm = createStorm(world.clouds, world.uniforms, { drops: full ? 520 : 240, lightning: !director.still })
        await breath()
        const thruster = createThruster({ detail: full ? 1 : 0 })
        thruster.group.position.set(-0.65, 8.95, 0)
        world.scene.add(thruster.group)
        await breath()
        const ink = createInk(world.uniforms.partOffset)
        let section: ReturnType<typeof createSection> | undefined
        made = { world, storm, thruster, ink, section: () => (section ??= createSection(world, ink.target)), leave: () => section?.dispose() }
        if (cancelled) release(made)
        else {
          onProgress(0.4)
          setSet(made)
        }
      })
      .catch(onFail)
    return () => {
      cancelled = true
      if (made) release(made)
    }
  }, [files, detail, onFail, onProgress])

  // Warm up the shaders, show the first frame, then play the entrance
  useEffect(() => {
    if (!set) return
    let entrance: gsap.core.Timeline | undefined
    let cancelled = false
    let rooms = 0
    const prepare = async () => {
      await Promise.all([gl.compileAsync(scene, camera), set.ink.prepare(gl)])
      onProgress(0.75)
      // One large upload per frame keeps the page responsive while the headline is still moving
      for (const texture of set.world.textures) {
        if (cancelled) return
        gl.initTexture(texture)
        await new Promise(requestAnimationFrame)
        onProgress(0.75 + (0.15 * (set.world.textures.indexOf(texture) + 1)) / set.world.textures.length)
      }
      // Whatever is drawn for the first time has to be handed over and set up. All of it in the first picture would be one long stop, so it is
      // drawn beforehand, a few parts at a time and into a single pixel nobody sees
      const parts: Object3D[] = []
      scene.traverse((node) => (node as Mesh).isMesh && node.visible && parts.push(node))
      for (const part of parts) part.visible = false
      gl.setScissorTest(true)
      gl.setScissor(0, 0, 1, 1)
      let began = performance.now()
      for (const [i, part] of parts.entries()) {
        const { frustumCulled } = part
        // Wherever the camera looks right now
        Object.assign(part, { visible: true, frustumCulled: false })
        if (!cancelled) gl.render(scene, camera)
        Object.assign(part, { visible: false, frustumCulled })
        if (cancelled || performance.now() - began < 10) continue
        onProgress(0.9 + (0.1 * (i + 1)) / parts.length)
        await new Promise(requestAnimationFrame)
        began = performance.now()
      }
      gl.setScissorTest(false)
      for (const part of parts) part.visible = true
      onProgress(1)
    }
    void prepare().then(() => {
      if (cancelled) return
      const { world, storm } = set
      const arrivedLate = director.leave > 0.5
      if (!director.still && !arrivedLate) {
        entrance = createEntrance(world.parts, () => storm.strike(1))
        entranceTimeline.current = entrance
        entrance.eventCallback('onComplete', () => {
          running.current = true
          prepareRooms()
        })
      } else {
        running.current = true
        if (arrivedLate) storm.strike(1)
        prepareRooms()
      }
      prepared.current = true
      director.dirty = true
      advance(gsap.ticker.time)
      onLive()
    })
    // Not needed for the first screen, so it waits until that is there and the entrance is over
    const prepareRooms = () => void (rooms = window.setTimeout(() => void set.section().prepare(gl), 400))
    return () => {
      cancelled = true
      prepared.current = false
      clearTimeout(rooms)
      entrance?.revert()
    }
  }, [set, gl, scene, camera, onLive, onProgress])

  useEffect(() => {
    heroHeight = document.getElementById('top')?.offsetHeight ?? innerHeight
    set?.storm.setRain(director.still ? 0 : rainShare[quality])
    director.dirty = true
  }, [set, quality, size])

  // One clock: gsap.ticker asks for a frame only when there is something to draw
  useEffect(() => {
    if (!set) return
    let rough = false
    let changed = 0
    const tick = (time: number) => {
      if (!prepared.current || !director.scene || useApp.getState().gameActive) return
      // Whoever scrolls on during the entrance finds the building finished
      if (!running.current && (director.story > 0 || director.scene !== 'island')) entranceTimeline.current?.progress(1)
      const moving = !director.still && ((director.scene === 'island' && director.leave < 1) || director.scene === 'night')
      if (moving || director.dirty) {
        director.dirty = false
        rough = true
        changed = time
        resting.current = false
        advance(time)
      } else if (rough && time - changed > 0.12) {
        // Nothing has moved for a moment: draw the lines once more at twice the resolution, then stop
        rough = false
        resting.current = true
        advance(time)
      }
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [set])

  useBuildingFrame(set, running, resting)

  return set && (
    <>
      <primitive object={set.world.scene} />
      <primitive object={set.storm.group} />
    </>
  )
}

function release({ world, storm, thruster, ink, leave }: Set3D) {
  leave()
  world.dispose()
  storm.dispose()
  thruster.dispose()
  ink.dispose()
}

interface Memory {
  last: number
  turn: number
  fan: number
  governor: FrameGovernor | null
  baseSlew: number | null
}
interface FrameContext extends Set3D {
  gl: WebGLRenderer
  scene: Scene
  camera: PerspectiveCamera
  size: { width: number; height: number }
  framing: Framing
  now: number
  fine: boolean
}
const flashTint = new Color()
const moonlight = new Color()
/** The hero is one small-viewport high. Read on resize only: asking for it while drawing would force a layout */
let heroHeight = 0
const point = new Vector3()

/** Everything that happens in a frame, in order: move, light, frame the shot, draw. */
function useBuildingFrame(set: Set3D | null, running: { current: boolean }, resting: { current: boolean }) {
  const memory = useRef<Memory>({ last: 0, turn: 0, fan: 0, governor: null, baseSlew: null })

  useFrame(({ gl, scene, camera, size }) => {
    if (!set) return
    const m = memory.current
    const now = director.still ? 4 : gsap.ticker.time
    const delta = Math.min(0.1, Math.max(0, now - m.last))
    if (running.current && !director.still && director.scene === 'island' && director.leave < 1 && m.last > 0) watchSpeed(m, now - m.last)
    m.last = now
    const context: FrameContext = { ...set, gl, scene, camera: camera as PerspectiveCamera, size, framing: frameFor(size.width, size.height), now, fine: resting.current }

    turnMachines(context, m, delta)
    // The page is a stack of windows onto this canvas. Where two of them are on screen, the later one is drawn over the earlier
    const { edge } = director
    const below = (share: number) => Math.round(size.height * (1 - share))
    // Play lies between Skills and the footer and is higher than the screen, so the night is always alone
    if (edge.contact < 1) return drawNight(context, running.current, below(edge.contact))
    if (edge.projects > 0) drawIsland(context, running.current, below(edge.projects))
    if (edge.projects < 1 && edge.skills > 0) drawSection(context, running.current, below(edge.projects), below(edge.skills))
    if (edge.skills < 1) drawModules(context, running.current, below(edge.skills))
  }, 1)
}

function turnMachines({ world, thruster, framing, now }: FrameContext, m: Memory, delta: number) {
  const { parts, uniforms } = world
  // At night the engine runs down, and starts again when the building wakes up
  const power = director.edge.contact < 1 ? Math.max(director.night.engine, director.night.wake) : 1
  const thrust = (director.thrust + director.boost) * power
  // Speeds are integrated, so changing the thrust never makes a part jump
  m.turn += delta * (0.35 * power + 0.5 * thrust)
  m.fan += delta * 9 * thrust
  parts.wheel.rotation.z = -m.turn
  parts.anchor.rotation.z = Math.sin(m.turn * 9) * 0.07
  parts.turbine.rotation.z = -m.fan
  parts.load.rotation.z = Math.sin(now / 1.9) * 0.02
  parts.windsock.rotation.set(Math.sin(now * 2.3) * 0.07, Math.sin(now * 1.7) * 0.12, 0)
  m.baseSlew ??= parts.jib.rotation.y
  parts.jib.rotation.y = m.baseSlew + framing.slew + Math.sin(now * 0.13) * 0.05
  thruster.uniforms.time.value = now
  thruster.uniforms.power.value = thrust
  uniforms.thrust.value.copy(thrustColour).multiplyScalar(thrust * (1 + 0.05 * Math.sin(now * 31) + 0.04 * Math.sin(now * 47)))
}

/** Hero and About: the storm outside, then the same building as a drawing that tells a story. */
function drawIsland(context: FrameContext, running: boolean, covered: number) {
  const { gl, scene, camera, size, framing, now, world, storm, thruster } = context
  const { parts, home, uniforms } = world
  const k = director.still ? 0 : gsap.parseEase('sine.inOut')(director.leave)
  const story = director.still ? 0 : director.story

  world.scene.position.y = Math.sin(now * 0.45) * 0.16 * (1 - k) * (director.still ? 0 : director.sway)
  // During the entrance the timeline owns the positions
  if (running) {
    for (const name of worldParts) {
      const { axis, by, gone } = storyOffset(name, story)
      const { position } = parts[name]
      position.copy(home[name])
      position[axis] += by
      parts[name].visible = !gone
    }
  }
  if (story <= 0) parts.drift.position.y = -7 + Math.sin(now * 0.6) * 0.22
  world.syncParts()

  uniforms.ground.value.copy(GROUND)
  uniforms.fill.value.setScalar(0)
  uniforms.fadeTop.value = -8
  uniforms.fadeBottom.value = -13
  setLight(uniforms, director.sun, director.lamps, director.ambient)
  storm.setLevel(director.storm)
  thruster.group.visible = uniforms.thrust.value.b > 0.02

  const { hero, drawing } = framing
  shoot(camera, story > 0 ? storyPose(drawing, story, framing.narrow) : between(hero, drawing, k), framing.shift, size)
  const flash = storm.update(now, camera) * 0.75
  uniforms.ambient.value.add(flashTint.copy(flashAmbient).multiplyScalar(flash))

  // The built world above the edge of the sheet, its drawing below
  const edge = Math.min(size.height, Math.max(0, (1 - director.leave) * heroHeight))
  const paper = size.height - edge
  gl.setScissorTest(paper >= 1)
  if (edge >= 1) {
    if (paper >= 1) gl.setScissor(0, paper, size.width, edge)
    gl.render(scene, camera)
  }
  if (paper >= 1) drawInk(context, paper, covered)
  gl.setScissorTest(false)
}

/**
 * The footer: the hero at night, from the same place. As `wake` goes to 1 it turns into the hero exactly, so the page can jump back to its
 * beginning without anything on screen moving.
 */
function drawNight({ gl, scene, camera, size, framing, now, world, storm, thruster }: FrameContext, running: boolean, rows: number) {
  if (!running) return
  const { parts, home, uniforms } = world
  const { lights, last, wake } = director.night
  world.scene.position.y = Math.sin(now * 0.45) * 0.16 * (director.still ? 0 : director.sway)
  for (const name of worldParts) {
    parts[name].position.copy(home[name])
    parts[name].visible = true
  }
  parts.drift.position.y = -7 + Math.sin(now * 0.6) * 0.22
  world.syncParts()

  uniforms.ground.value.copy(NIGHT).lerp(GROUND, wake)
  uniforms.fill.value.setScalar(0)
  uniforms.fadeTop.value = -8
  uniforms.fadeBottom.value = -13
  setLight(uniforms, director.sun * wake, mix(1, director.lamps, wake), director.ambient * wake)
  uniforms.sun.value.add(moonlight.copy(MOON).multiplyScalar(1 - wake))
  uniforms.ambient.value.add(moonlight.copy(NIGHT_SKY).multiplyScalar(1 - wake))
  lights.forEach((light, i) => (uniforms.storeys.value[i] = mix(light, 1, wake)))
  uniforms.lastLight.value.set(lastWindow[0], lastWindow[1] + world.scene.position.y, lastWindow[2], 1.7 * last)
  storm.group.visible = wake > 0
  storm.setLevel(director.storm * wake)
  thruster.group.visible = uniforms.thrust.value.b > 0.02

  shoot(camera, { ...framing.hero, azimuth: framing.hero.azimuth + director.yaw, elevation: framing.hero.elevation + director.pitch }, framing.shift, size)
  if (wake > 0) uniforms.ambient.value.add(flashTint.copy(flashAmbient).multiplyScalar(storm.update(now, camera) * 0.75 * wake))

  const background = scene.background
  scene.background = uniforms.ground.value
  gl.setScissorTest(rows < size.height)
  gl.setScissor(0, 0, size.width, rows)
  gl.render(scene, camera)
  gl.setScissorTest(false)
  scene.background = background
  uniforms.storeys.value.fill(1)
  uniforms.lastLight.value.w = 0
  storm.group.visible = true
}

/** Skills: the building taken apart into three modules. The chosen one is built in colour on top of its own drawing. */
function drawModules(context: FrameContext, running: boolean, rows: number) {
  const { gl, scene, camera, size, framing, world, storm, thruster } = context
  const { parts, home, uniforms } = world
  if (!running) return
  world.scene.position.y = 0
  for (const name of worldParts) {
    parts[name].position.copy(home[name])
    parts[name].visible = !shared.includes(name) || director.explode <= 0
    // The load hangs from the jib and moves with it
    if (name !== 'load') parts[name].position.y += lift[layerOf(name)]! * director.explode
  }
  world.syncParts()
  shoot(camera, modulesPose(framing.narrow, director.build), framing.narrow ? [0, 0.2] : [0.2, 0], size)

  gl.setScissorTest(true)
  drawInk(context, rows)

  const built = director.build
  if (built.some((b) => b > 0)) {
    // Height the module has been built up to, in its lifted position
    const top = (name: WorldPart) => {
      const i = layerOf(name)
      const [low, high] = span[i]!
      return built[i]! >= 1 ? 1e4 : built[i]! <= 0 ? -1e4 : low + (high - low) * built[i]! + lift[i]! * director.explode
    }
    // Separate parts cannot be cut, so they appear once the building has reached them
    for (const name of worldParts) parts[name].visible = name in partHeights ? built[layerOf(name)]! > partHeights[name as keyof typeof partHeights] : built[layerOf(name)]! > 0
    if (director.explode > 0) for (const name of shared) parts[name].visible = false
    world.syncParts(top)
    uniforms.ground.value.copy(PAPER)
    uniforms.fill.value.setRGB(0.2, 0.215, 0.24)
    // The lowest module hangs far below the usual fade
    uniforms.fadeTop.value = -40
    uniforms.fadeBottom.value = -50
    setLight(uniforms, 1.5, 0.45, 0.9)
    storm.group.visible = thruster.group.visible = false
    parts.echo_a.visible = parts.echo_b.visible = false
    const background = scene.background
    scene.background = null
    gl.autoClear = false
    gl.clearDepth()
    gl.render(scene, camera)
    gl.autoClear = true
    scene.background = background
    storm.group.visible = thruster.group.visible = true
    for (const name of worldParts) parts[name].visible = true
  }
  gl.setScissorTest(false)

  if (director.onAnchors) {
    const points = anchorPoints.map(([x, y, z], i): [number, number] => {
      point.set(x, y + lift[i]! * director.explode, z).project(camera)
      return [((point.x + 1) / 2) * size.width, ((1 - point.y) / 2) * size.height]
    })
    director.onAnchors(points)
  }
}

const loose: [WorldPart, number][] = [['load', 0], ['cables', -0.4], ['windsock', -1.9]]

/** Projects: the same building in white on black, cut open, with one room for each game. */
function drawSection(context: FrameContext, running: boolean, rows: number, covered: number) {
  const { gl, scene, camera, size, framing, world, storm, thruster, section, fine } = context
  if (!running) return
  const { parts, home } = world
  world.scene.position.y = 0
  for (const name of worldParts) {
    parts[name].position.copy(home[name])
    parts[name].visible = true
  }
  const { openings } = director
  const focus = openings.reduce((most, { arrival }) => Math.max(most, arrival), 0)
  // In front of a room the plane has to be exactly where the page expects it, so the pointer lets go of it
  const share = Math.min(1, Math.max(0, director.cut + director.nudge * (1 - focus)))
  // The plane takes away what these hang from, and they would be left in the air
  for (const [name, z] of loose) if (cutAt(share) < z) parts[name].visible = false
  world.syncParts()

  // Continues the last view of About, so the building stays where it is while its paper turns black
  let view: View = sectionView({ pose: storyPose(framing.drawing, storeys, framing.narrow), shift: framing.shift }, director.cut, framing.narrow)
  let here = -1
  openings.forEach((opening, i) => {
    view = approach(view, i, opening, size)
    if (opening.arrival > 0) here = i
  })
  shoot(camera, view.pose, view.shift, size)

  // The light goes with the visitor: rooms next to the one being looked at grow dark
  const light = Math.min(1, Math.max(0, (roomFront - cutAt(share)) / (roomFront - plane.to)))
  const lamp = (i: number) => mix(1, 0.08 + 0.92 * openings[i]!.arrival * (1 - (openings[i + 1]?.arrival ?? 0)), focus) * openings[i]!.lit * light
  // Several games can share a room; the one being looked at decides how it is furnished
  const visitor = here < 0 ? director.guest : here
  const states = rooms.map((_, room) => {
    const games = openings.map((_, i) => i).filter((i) => i % rooms.length === room)
    const i = games.includes(visitor) ? visitor : games.findLast((i) => i < visitor) ?? games[0]
    return i === undefined ? undefined : { ...roomShape(openings[i]!), light: lamp(i), picture: openings[i]!.picture, visitor: i === visitor }
  })
  // While Skills comes up, the lines behind the room fade first: then there is one drawing on screen to make, not two
  const leaving = Math.min(1, Math.max(0, (director.edge.skills - 0.68) / 0.3))
  gl.setScissorTest(true)
  gl.setScissor(0, covered, size.width, rows - covered)
  storm.group.visible = thruster.group.visible = false
  section().render(gl, scene, camera, share, states, { rows: Math.round(rows * gl.getPixelRatio()), covered: Math.floor(covered * gl.getPixelRatio()), paperFrom: framing.paperFrom * (1 - focus), fine: fine && rows >= size.height, strength: mix(1, 0.15, focus) * leaving, opened: director.cut })
  storm.group.visible = thruster.group.visible = true
  gl.setScissorTest(false)
}

/** Share of its module that has to be built before a separate part appears */
const partHeights = { wheel: 0.7, anchor: 0.8, turbine: 0.7, windsock: 0.4, jib: 0.6, load: 0.6, figure: 0.55, drift: 0.1 }

function drawInk({ gl, scene, camera, size, framing, storm, thruster, ink, fine }: FrameContext, paper: number, covered = 0) {
  gl.setScissor(0, covered, size.width, paper - covered)
  storm.group.visible = thruster.group.visible = false
  ink.render(gl, scene, camera, { rows: Math.round(paper * gl.getPixelRatio()), covered: Math.floor(covered * gl.getPixelRatio()), paperFrom: framing.paperFrom, fine: fine && paper >= size.height })
  storm.group.visible = thruster.group.visible = true
}

function watchSpeed(m: Memory, seconds: number) {
  const { quality, setQuality } = useApp.getState()
  m.governor ??= new FrameGovernor(quality)
  const next = m.governor.sample(seconds * 1000)
  if (next) setQuality(next)
}

const mix = MathUtils.lerp
/** Sizes and lenses blend by ratio, which keeps the apparent speed of a zoom constant */
const blend = (a: number, b: number, k: number) => a * (b / a) ** k

function between(a: Pose, b: Pose, k: number): Pose {
  return {
    // Pointer look belongs to the hero and fades with it
    azimuth: mix(a.azimuth + director.yaw, b.azimuth, k),
    elevation: mix(a.elevation + director.pitch, b.elevation, k),
    fov: blend(a.fov, b.fov, k),
    height: blend(a.height, b.height, k),
    target: a.target.map((v, i) => mix(v, b.target[i]!, k)) as Pose['target'],
  }
}

function shoot(camera: PerspectiveCamera, pose: Pose, [sx, sy]: readonly [number, number], size: { width: number; height: number }) {
  const azimuth = MathUtils.degToRad(pose.azimuth)
  const elevation = MathUtils.degToRad(pose.elevation)
  const distance = pose.height / 2 / Math.tan(MathUtils.degToRad(pose.fov / 2))
  const [x, y, z] = pose.target

  camera.position.set(x + distance * Math.sin(azimuth) * Math.cos(elevation), y + distance * Math.sin(elevation), z + distance * Math.cos(azimuth) * Math.cos(elevation))
  camera.lookAt(x, y, z)
  camera.fov = pose.fov
  camera.near = Math.max(1, distance - 45)
  camera.far = distance + 60
  camera.aspect = size.width / size.height
  camera.setViewOffset(size.width, size.height, -sx * size.width, sy * size.height, size.width, size.height)
  camera.updateMatrixWorld()
}
