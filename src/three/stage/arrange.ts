import type { WorldPart } from '../world/parts'
import { type Pose, storeys } from './director'

/**
 * Where the parts of the building are while the page tells a story with them. All functions of scroll position
 * and nothing else, so scrolling back runs everything backwards.
 */

/** The storey of the About section that brings each part in, and the axis it comes along. Large parts come from the right: the text is on the left */
const arrival: Record<WorldPart, { storey: number; axis: 'x' | 'y' | 'z'; from: number }> = {
  base: { storey: 1, axis: 'y', from: -34 },
  drift: { storey: 1, axis: 'y', from: -34 },
  structure: { storey: 2, axis: 'x', from: 46 },
  tower: { storey: 3, axis: 'y', from: 40 },
  walkways: { storey: 3, axis: 'x', from: 42 },
  echo_a: { storey: 3, axis: 'x', from: 42 },
  echo_b: { storey: 3, axis: 'x', from: 42 },
  windsock: { storey: 3, axis: 'x', from: 42 },
  turbine: { storey: 4, axis: 'z', from: -34 },
  wheel: { storey: 4, axis: 'z', from: 26 },
  anchor: { storey: 4, axis: 'z', from: 26 },
  crown: { storey: 4, axis: 'y', from: 30 },
  props: { storey: 4, axis: 'y', from: 34 },
  greens: { storey: 4, axis: 'y', from: 34 },
  figure: { storey: 4, axis: 'y', from: 34 },
  crane: { storey: 5, axis: 'y', from: 36 },
  jib: { storey: 5, axis: 'y', from: 36 },
  load: { storey: 5, axis: 'y', from: 0 },
  cables: { storey: 5, axis: 'y', from: 36 },
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const easeOut = (t: number) => 1 - (1 - t) ** 3
export const smooth = (t: number) => t * t * (3 - 2 * t)

/** How far a part is from its place: 0 docked, 1 away. `q` counts storeys; between 0 and 1 the finished building clears down to its foundation. */
function away(storey: number, q: number) {
  if (storey === 1) return 0
  if (q <= 1) return easeOut(clamp((q - 0.12) / 0.72)) ** 1.6
  return 1 - easeOut(clamp((q - (storey - 1) - 0.08) / 0.72))
}

/** Offset of a part at story position `q` */
export function storyOffset(part: WorldPart, q: number): { axis: 'x' | 'y' | 'z'; by: number; gone: boolean } {
  const { storey, axis, from } = arrival[part]
  const share = q <= 0 ? 0 : away(storey, q)
  return { axis, by: share * from, gone: share > 0.995 }
}

/** One view per storey. The first is the elevation that the hero hands over to. */
const views: Omit<Pose, 'fov'>[] = [
  { azimuth: 27, elevation: 15, height: 27, target: [0, -3.5, 0] },
  { azimuth: -28, elevation: 13, height: 23, target: [-0.5, 1.4, 0] },
  { azimuth: 33, elevation: 14, height: 30, target: [0.3, 5, 0] },
  { azimuth: 14, elevation: 7, height: 20.5, target: [-1.2, 8.4, 0] },
  { azimuth: -16, elevation: 9, height: 36, target: [-1.6, 5.2, 0] },
]

/** Camera for story position `q`, starting from the elevation */
export function storyPose(elevation: Pose, q: number, narrow: boolean): Pose {
  const at = Math.min(storeys, Math.max(0, q))
  const i = Math.min(storeys - 1, Math.floor(at))
  const k = smooth(clamp((at - i) / 0.86))
  const view = (n: number): Pose => (n === 0 ? elevation : { fov: 14, ...views[n - 1]!, height: views[n - 1]!.height * (narrow ? 1.42 : 1) })
  const [a, b] = [view(i), view(i + 1)]
  const mix = (x: number, y: number) => x + (y - x) * k
  return {
    azimuth: mix(a.azimuth, b.azimuth),
    elevation: mix(a.elevation, b.elevation),
    fov: a.fov * (b.fov / a.fov) ** k,
    height: a.height * (b.height / a.height) ** k,
    target: a.target.map((v, n) => mix(v, b.target[n]!)) as Pose['target'],
  }
}

/** The three modules of the skills section, in the order of src/config/skills.ts */
const layer: Record<WorldPart, 0 | 1 | 2> = {
  crown: 0, crane: 0, jib: 0, load: 0,
  tower: 1, wheel: 1, anchor: 1, turbine: 1, walkways: 1, windsock: 1,
  base: 2, structure: 2, drift: 2, figure: 2, echo_a: 2, echo_b: 2, props: 2,
  // Hidden while the building is apart: they belong to more than one module
  cables: 1, greens: 1,
}
export const shared: WorldPart[] = ['cables', 'greens']
export const layerOf = (part: WorldPart) => layer[part]
/** How far each module lifts when the building is taken apart */
export const lift = [9.5, 0, -8.5] as const
/** Lowest and highest point of each module, to build it up between them */
export const span = [[6.4, 20.5], [0, 13], [-10.5, 9]] as const
/** Where the line from the text meets each module, in metres */
export const anchorPoints = [[-3.7, 14.4, -0.4], [-2.8, 8.9, -1], [-7, 1.6, 1.7]] as const

export function modulesPose(narrow: boolean, focus: readonly number[]): Pose {
  // Leans a little towards the module in colour
  const lean = focus.reduce((sum, k, i) => sum + k * lift[i]!, 0) * 0.12
  return { azimuth: 38, elevation: 21, fov: 9, height: narrow ? 70 : 53, target: [0.6, 5.6 + lean, 0] }
}
