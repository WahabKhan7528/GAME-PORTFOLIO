/**
 * One camera for the menu, the way into the game and the game itself. With `tilt` at a right angle it looks straight down and
 * the building is a floor plan; anything less shows it standing up.
 */
export interface Camera {
  /** The point it looks at, in metres. x and y lie on the floor, z goes up */
  x: number
  y: number
  z: number
  /** Radians around the vertical, and up from the horizon */
  turn: number
  tilt: number
  /** Pixels per metre at the point it looks at */
  zoom: number
  /** Distance in metres. The further away, the less perspective */
  far: number
  /** Where that point appears on the canvas, in pixels */
  left: number
  top: number
}

export const PLAN = Math.PI / 2

/** A camera made ready for many points. `at` leaves its answer in px, py and near, so nothing is allocated while drawing */
export class Lens {
  px = 0
  py = 0
  /** Towards the viewer, for sorting */
  near = 0
  scale = 1
  readonly camera: Camera
  private readonly ct: number
  private readonly st: number
  private readonly ce: number
  private readonly se: number

  constructor(camera: Camera) {
    this.camera = camera
    this.ct = Math.cos(camera.turn)
    this.st = Math.sin(camera.turn)
    this.ce = Math.cos(camera.tilt)
    this.se = Math.sin(camera.tilt)
  }

  at(x: number, y: number, z: number) {
    const c = this.camera
    const [dx, dy, dz] = [x - c.x, y - c.y, z - c.z]
    const v = dx * this.st + dy * this.ct
    this.near = v * this.ce + dz * this.se
    this.scale = (c.zoom * c.far) / (c.far - this.near)
    this.px = c.left + (dx * this.ct - dy * this.st) * this.scale
    this.py = c.top + (v * this.se - dz * this.ce) * this.scale
    return this
  }

  /** True when a wall with this outward direction shows its face */
  faces(nx: number, ny: number, x: number, y: number) {
    const c = this.camera
    // From the wall to the eye, on the floor plane
    const ex = c.x + this.st * this.ce * c.far - x
    const ey = c.y + this.ct * this.ce * c.far - y
    return nx * ex + ny * ey > 0
  }
}

/** Between two cameras. Zoom changes by ratio, so the speed looks even */
export function blend(a: Camera, b: Camera, k: number): Camera {
  const mix = (p: number, q: number) => p + (q - p) * k
  return {
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    z: mix(a.z, b.z),
    turn: mix(a.turn, b.turn),
    tilt: mix(a.tilt, b.tilt),
    zoom: a.zoom * (b.zoom / a.zoom) ** k,
    far: a.far * (b.far / a.far) ** k,
    left: mix(a.left, b.left),
    top: mix(a.top, b.top),
  }
}
