/** Development page for checking exported models: npm run dev, then /model.html or /model.html?low */
import { Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { setLight, thrustColour } from './materials'
import { parseWorld, type WorldFile, worldFiles } from './parseWorld'
import type { WorldPart } from './parts'
import { createStorm, flashAmbient } from './storm'
import { createThruster } from './thruster'

const version = location.search.includes('low') ? 'low' : 'high'
const get = async (path: string) => (await fetch(path)).arrayBuffer()
const url = (file: WorldFile) =>
  file === 'model' ? `/models/world-${version}.glb` : file === 'clouds' ? '/textures/clouds.avif' : `/textures/${file}-${version}.avif`
const files = Object.fromEntries(await Promise.all(worldFiles.map(async (f) => [f, await get(url(f))]))) as Record<WorldFile, ArrayBuffer>
const world = await parseWorld(files)

const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
document.body.append(renderer.domElement)
const scene = new Scene()
scene.background = new Color('#111111')
scene.add(world.scene)
const high = version === 'high'
const thruster = createThruster({ detail: high ? 1 : 0 })
thruster.group.position.set(-0.65, 8.95, 0)
scene.add(thruster.group)
const storm = createStorm(world.clouds, world.uniforms, { drops: high ? 520 : 240 })
scene.add(storm.group)
setTimeout(() => storm.strike(1), 1500)
const camera = new PerspectiveCamera(39.6, 1, 1, 200)
camera.position.set(25.7, 16.5, 30.6)
const controls = new OrbitControls(camera, renderer.domElement)
controls.target.set(0.4, 5.2, -1)

const form = document.querySelector('form')!
const output = document.querySelector('output')!
const value = (name: string) => Number((form.elements.namedItem(name) as HTMLInputElement).value)
const lift: Partial<Record<WorldPart, [number, number, number]>> = {
  base: [0, -5, 0], crown: [0, 7, 0], structure: [-3, 0, 2], walkways: [0, 1, 6], windsock: [0, 1, 6], crane: [-7, 3, -2], jib: [-7, 6, -2], props: [0, -2.5, 8], wheel: [0, 0, 7], anchor: [0, 1.5, 9], turbine: [0, 0, 5],
}
const home = Object.fromEntries(Object.entries(world.parts).map(([name, node]) => [name, node.position.clone()]))

let last = performance.now()
const flashTint = new Color()
const times: number[] = []
renderer.setAnimationLoop((now) => {
  times.push(now - last)
  last = now
  if (times.length > 60) times.shift()
  setLight(world.uniforms, value('sun'), value('lamps'), value('ambient'))
  for (const [name, offset] of Object.entries(lift)) {
    const k = value('explode')
    world.parts[name as WorldPart].position.copy(home[name]!).add({ x: offset[0] * k, y: offset[1] * k, z: offset[2] * k })
  }
  const power = value('thrust')
  const t = now / 1000
  const flash = storm.update(t, camera) * 0.75
  world.uniforms.ambient.value.add(flashTint.copy(flashAmbient).multiplyScalar(flash))
  thruster.uniforms.time.value = t
  thruster.uniforms.power.value = power
  world.uniforms.thrust.value.copy(thrustColour).multiplyScalar(power * (1 + 0.05 * Math.sin(t * 31) + 0.04 * Math.sin(t * 47)))
  world.syncParts()
  // The wheel turns steadily; the anchor rocks once for every two of its 18 teeth
  const turn = t * 0.75
  world.parts.wheel.rotation.z = -turn
  world.parts.anchor.rotation.z = Math.sin(turn * 9) * 0.07
  world.parts.turbine.rotation.z = -t * 9 * power
  world.parts.load.rotation.z = Math.sin(now / 1900) * 0.02
  controls.update()
  renderer.render(scene, camera)
  const { triangles, calls } = renderer.info.render
  output.textContent = `${version}: ${triangles.toLocaleString('en')} triangles, ${calls} draw calls\n${(1000 / (times.reduce((a, b) => a + b, 0) / times.length)).toFixed(0)} fps`
})
const resize = () => {
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
addEventListener('resize', resize)
resize()
Object.assign(window, { ready: true, view: { camera, controls, world, renderer, scene, storm, thruster } })
