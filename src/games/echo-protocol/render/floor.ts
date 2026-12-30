import type { Body, World } from '../sim/world'
import { type Camera, Lens, PLAN } from './lens'
import { paintCone, paintDials, paintDoors, paintGround, paintFaces, paintGuard, paintMarks, paintPerson, paintTops, paintWheel, type Sprite } from './paint'
import type { Shape } from './shape'

/** Metres between two floors where they are shown above each other */
export const GAP = 9
/** The common grid of all floors */
const GRID = { width: 23, height: 12 } as const

export interface Region {
  x: number
  y: number
  width: number
  height: number
}

/** How far the menu tips the building over: it arrives nearly edge-on and settles here */
export const REST = 0.44
export const EDGE = 0.05

/** All floors above each other, standing. The size is that of the picture at rest, so tipping it over does not zoom */
export function stackCamera(region: Region, tilt: number, floors: number): Camera {
  const turn = 0.6
  const across = GRID.width * Math.cos(turn) + GRID.height * Math.sin(turn)
  const deep = GRID.width * Math.sin(turn) + GRID.height * Math.cos(turn)
  const tall = deep * Math.sin(REST) + (floors - 1) * GAP * Math.cos(REST) + 3
  return {
    x: GRID.width / 2,
    y: GRID.height / 2,
    z: ((floors - 1) * GAP) / 2,
    turn,
    tilt,
    zoom: Math.min(region.width / (across + 0.5), region.height / tall),
    far: 240,
    left: region.x + region.width / 2,
    top: region.y + region.height / 2,
  }
}

/** Straight down on one floor. The plan is turned on its side where that makes it larger */
export function planCamera(shape: Shape, floor: number, region: Region): Camera {
  const { x0, y0, x1, y1 } = shape.box
  const [w, h] = [x1 - x0 + 0.9, y1 - y0 + 0.9]
  const lying = Math.min(region.width / w, region.height / h)
  const upright = Math.min(region.width / h, region.height / w)
  return {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    z: floor * GAP,
    turn: upright > lying * 1.05 ? -PLAN : 0,
    tilt: PLAN,
    zoom: Math.min(78, Math.max(lying, upright > lying * 1.05 ? upright : 0)),
    far: 26,
    left: region.x + region.width / 2,
    top: region.y + region.height / 2,
  }
}

const angle = (body: Body) => Math.atan2(body.fy, body.fx)

/** The two layers of a floor that change only with the camera: what is under the people, and what is over them */
export interface Layers {
  under: () => void
  over: () => void
}

/**
 * One complete floor with everybody on it, for any camera. `layers` can put finished pictures in place of the parts that never change, and `quick` is
 * for a camera that moves. The game itself looks straight down and draws in its own order (see game.ts).
 */
export function paintFloor(ctx: CanvasRenderingContext2D, camera: Camera, shape: Shape, floor: number, world: World, time: number, { layers, quick = false, hatch = 1 }: { layers?: Layers; quick?: boolean; hatch?: number } = {}) {
  const lens = new Lens(camera)
  const z = floor * GAP
  if (layers) layers.under()
  else paintGround(ctx, lens, shape, z, quick)
  paintMarks(ctx, lens, shape, z, world, time)
  for (const guard of world.guards) paintCone(ctx, lens, shape, z, world, guard)
  const sprites: Sprite[] = [
    ...world.guards.map((guard) => ({ x: guard.x, y: guard.y, draw: () => paintGuard(ctx, lens, z, guard, angle(guard)) })),
    ...world.echoes.filter((echo) => !echo.gone).map((echo) => ({ x: echo.x, y: echo.y, draw: () => paintPerson(ctx, lens, z, echo, angle(echo), 'echo') })),
    { x: world.player.x, y: world.player.y, draw: () => paintPerson(ctx, lens, z, world.player, angle(world.player), 'player') },
  ]
  paintDoors(ctx, lens, shape, z, world)
  paintFaces(ctx, lens, shape, z, sprites, quick)
  if (layers) layers.over()
  else paintTops(ctx, lens, shape, z, hatch)
  paintWheel(ctx, lens, shape, z, world.tick)
  paintDials(ctx, lens, shape, z, world)
}

/** One see-through sheet per floor, so a whole floor can be faded without its lines showing through each other */
export class Sheets {
  private readonly sheets: CanvasRenderingContext2D[]
  private width = 0
  private height = 0

  constructor(count: number) {
    this.sheets = Array.from({ length: count }, () => {
      const ctx = document.createElement('canvas').getContext('2d')
      if (!ctx) throw new Error('This browser cannot draw the game')
      return ctx
    })
  }

  size(width: number, height: number, ratio: number) {
    this.width = width
    this.height = height
    for (const ctx of this.sheets) {
      ctx.canvas.width = Math.round(width * ratio)
      ctx.canvas.height = Math.round(height * ratio)
      ctx.scale(ratio, ratio)
    }
  }
  /** An empty sheet to draw on */
  clean(i: number) {
    const ctx = this.sheets[i]!
    ctx.clearRect(0, 0, this.width, this.height)
    return ctx
  }
  put(ctx: CanvasRenderingContext2D, i: number, alpha: number) {
    if (alpha <= 0.003) return
    ctx.globalAlpha = Math.min(1, alpha)
    ctx.drawImage(this.sheets[i]!.canvas, 0, 0, this.width, this.height)
    ctx.globalAlpha = 1
  }
}

/** Sharp, but never more pixels than a small graphics chip can fill */
export function pixelRatio(width: number, height: number) {
  return Math.min(devicePixelRatio, 2, Math.sqrt(3.4e6 / (width * height)))
}
