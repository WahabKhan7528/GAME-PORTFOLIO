import type { Pose } from './director'

/**
 * The section through the building, for Projects. A cutting plane travels from the front to the middle of the tower;
 * behind it lies one room for each game. Numbers only, so the page and the tests can use it without Three.js.
 */

/** Where the cutting plane starts (in front of everything) and stops (the middle of the tower), in metres */
export const plane = { from: 6.4, to: -2.5 } as const
/** The front wall is this thick: rooms appear once the plane has passed it */
export const roomFront = -1.3
/** The most a room can take up. Its shape follows the preview on the page, so it is narrower where the preview is upright */
export const roomSize = { width: 5, height: 2.85, depth: 3.6 } as const

/** Floor level and centre line of the rooms, from the top down. With more games than rooms, they are used again in turn */
export const rooms = [
  { x: 0.1, floor: 3.42 },
  { x: 0.1, floor: 0.16 },
  { x: 0.1, floor: -3.7 },
] as const
export const roomOf = (project: number) => rooms[project % rooms.length]!

/** One opening on the page, in pixels from the top left of the screen */
export interface Opening {
  x: number
  y: number
  width: number
  height: number
  /** 0 while the whole building is shown, 1 when the room fills the opening exactly */
  arrival: number
  /** Its lamp, 0 to 1 */
  lit: number
  /** Address of the picture on the wall. Null while the game has none: the frame is there, and empty */
  picture: string | null
}

export const cutAt = (share: number) => plane.from + (plane.to - plane.from) * share

/** Width and height in metres of a room that looks like `opening` */
export function roomShape({ width, height }: Pick<Opening, 'width' | 'height'>) {
  const wide = Math.min(roomSize.width, (roomSize.height * width) / height)
  return { width: wide, height: (wide * height) / width }
}

type Point = readonly [number, number, number]
type Screen = { width: number; height: number }
export interface View {
  pose: Pose
  /** Where the centre of the picture sits on screen, as in Framing */
  shift: readonly [number, number]
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k
const radians = Math.PI / 180

/** The directions "right", "up" and "towards the viewer" for a camera at these angles */
function axes({ azimuth, elevation }: Pick<Pose, 'azimuth' | 'elevation'>) {
  const [a, e] = [azimuth * radians, elevation * radians]
  return {
    right: [Math.cos(a), 0, -Math.sin(a)],
    up: [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)],
    out: [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)],
  } as const
}
const dot = (a: Point | readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!

/** Where a point of the building appears on screen, and how many pixels a metre is there */
export function project({ pose, shift }: View, point: Point, screen: Screen) {
  const { right, up, out } = axes(pose)
  const from = point.map((v, i) => v - pose.target[i]!)
  const lens = 2 * Math.tan((pose.fov * radians) / 2)
  const scale = screen.height / (lens * (pose.height / lens - dot(from, out)))
  return {
    x: screen.width * (0.5 + shift[0]) + dot(from, right) * scale,
    y: screen.height * (0.5 - shift[1]) - dot(from, up) * scale,
    scale,
  }
}

/**
 * Moves a view towards one room. At `arrival` 1 the camera looks straight in and the room's front edge covers the opening on the
 * page to the pixel; on the way the room travels in a straight line on screen while it grows.
 */
export function approach(view: View, index: number, opening: Opening, screen: Screen): View {
  const k = opening.arrival
  if (k <= 0) return view
  const room = roomOf(index)
  const shape = roomShape(opening)
  const point: Point = [room.x, room.floor + shape.height / 2, plane.to]
  const now = project(view, point, screen)
  const x = mix(now.x, opening.x + opening.width / 2, k)
  const y = mix(now.y, opening.y + opening.height / 2, k)
  // From one room to the next the camera steps back a little on the way
  const back = index > 0 ? 1 - 1.6 * k * (1 - k) : 1
  const scale = now.scale ** (1 - k) * (opening.width / shape.width) ** k * back
  const shift = [mix(view.shift[0], 0, k), mix(view.shift[1], 0, k)] as const
  const angles = { azimuth: mix(view.pose.azimuth, 0, k), elevation: mix(view.pose.elevation, 0, k) }
  const { right, up } = axes(angles)
  const across = (x - screen.width * (0.5 + shift[0])) / scale
  const along = (screen.height * (0.5 - shift[1]) - y) / scale
  return {
    shift,
    pose: {
      ...angles,
      fov: mix(view.pose.fov, 26, k),
      height: screen.height / scale,
      target: point.map((v, i) => v - right[i]! * across - up[i]! * along) as Pose['target'],
    },
  }
}

/** The whole building, turning from the last view of About to face the cut */
export function sectionView(from: View, share: number, narrow: boolean): View {
  const k = share * share * (3 - 2 * share)
  const to: Pose = { azimuth: -7, elevation: 4, fov: 14, height: narrow ? 50 : 34.5, target: [-0.4, 4.6, 0] }
  const { pose, shift } = from
  return {
    shift,
    pose: {
      azimuth: mix(pose.azimuth, to.azimuth, k),
      elevation: mix(pose.elevation, to.elevation, k),
      fov: mix(pose.fov, to.fov, k),
      height: pose.height * (to.height / pose.height) ** k,
      target: pose.target.map((v, i) => mix(v, to.target[i]!, k)) as Pose['target'],
    },
  }
}
