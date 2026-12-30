import { CONE, isOpen, ray, SIGHT, SLIDE, type Body, type Guard, type World } from '../sim/world'
import { type Lens, PLAN } from './lens'
import type { Shape, Side } from './shape'

/** The same greys as src/styles/tokens.css. A canvas cannot read them from there while drawing */
export const tone = { black: '#080808', ink: '#111111', charcoal: '#191919', graphite: '#292929', iron: '#414141', mid: '#737373', ash: '#a3a3a3', paper: '#e5e5e5', soft: '#f5f5f5', white: '#ffffff' } as const

export const WALL = 0.9
const SLAB = 0.4
type Ink = CanvasRenderingContext2D

/** Lines keep their weight on small floors and grow a little on large ones */
export const line = (lens: Lens, weight: number) => weight * Math.max(0.6, Math.min(1.5, lens.camera.zoom / 34))

function trace(ctx: Ink, lens: Lens, outlines: number[][], z: number, dx = 0, dy = 0) {
  ctx.beginPath()
  for (const points of outlines) {
    for (let i = 0; i < points.length; i += 2) {
      lens.at(points[i]! + dx, points[i + 1]! + dy, z)
      if (i) ctx.lineTo(lens.px, lens.py)
      else ctx.moveTo(lens.px, lens.py)
    }
    ctx.closePath()
  }
}

function strokes(ctx: Ink, lens: Lens, segments: number[], z: number) {
  ctx.beginPath()
  for (let i = 0; i < segments.length; i += 4) {
    lens.at(segments[i]!, segments[i + 1]!, z)
    ctx.moveTo(lens.px, lens.py)
    lens.at(segments[i + 2]!, segments[i + 3]!, z)
    ctx.lineTo(lens.px, lens.py)
  }
  ctx.stroke()
}

function quad(ctx: Ink, lens: Lens, points: readonly (readonly [number, number, number])[]) {
  ctx.beginPath()
  for (const [x, y, z] of points) {
    lens.at(x, y, z)
    ctx.lineTo(lens.px, lens.py)
  }
  ctx.closePath()
}

/** An upright box, drawn as the sides that can be seen and its lid */
function box(ctx: Ink, lens: Lens, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, lid: string, side: string) {
  if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return
  ctx.fillStyle = side
  const faces = [
    [x0, y0, x1, y0, 0, -1],
    [x1, y0, x1, y1, 1, 0],
    [x1, y1, x0, y1, 0, 1],
    [x0, y1, x0, y0, -1, 0],
  ] as const
  for (const [ax, ay, bx, by, nx, ny] of faces) {
    if (!lens.faces(nx, ny, ax, ay)) continue
    quad(ctx, lens, [[ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1]])
    ctx.fill()
  }
  ctx.fillStyle = lid
  quad(ctx, lens, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])
  ctx.fill()
}

const sideTone = (nx: number, ny: number) => (ny > 0 ? '#3b3b3b' : nx < 0 ? '#333333' : nx > 0 ? '#272727' : '#222222')

/** All upright faces of one direction in a single shape. A handful of large shapes is what keeps the camera moves smooth */
function faces(ctx: Ink, lens: Lens, sides: Side[], bottom: number, top: number, colour: (nx: number, ny: number) => string) {
  for (const [nx, ny] of [[0, -1], [1, 0], [-1, 0], [0, 1]] as const) {
    ctx.beginPath()
    for (const s of sides) {
      if (s.nx !== nx || s.ny !== ny || !lens.faces(nx, ny, s.x0, s.y0)) continue
      lens.at(s.x0, s.y0, bottom)
      ctx.moveTo(lens.px, lens.py)
      for (const [x, y, z] of [[s.x1, s.y1, bottom], [s.x1, s.y1, top], [s.x0, s.y0, top]] as const) {
        lens.at(x, y, z)
        ctx.lineTo(lens.px, lens.py)
      }
      ctx.closePath()
    }
    ctx.fillStyle = colour(nx, ny)
    ctx.fill()
  }
}

/** The floor itself: slab, grid, and the shadows the walls throw on it. `quick` leaves out what nobody sees while the camera moves */
export function paintGround(ctx: Ink, lens: Lens, shape: Shape, z: number, quick = false) {
  const { level, box: area } = shape
  if (lens.camera.tilt < PLAN) faces(ctx, lens, shape.slabRuns, z - SLAB, z, (_, ny) => (ny > 0 ? '#2b2b2b' : '#1f1f1f'))
  trace(ctx, lens, shape.slab, z)
  ctx.fillStyle = '#1c1c1c'
  ctx.fill()
  ctx.save()
  if (!quick) ctx.clip()
  const grid: number[] = []
  for (let x = area.x0 + 1; x < area.x1; x++) grid.push(x, area.y0, x, area.y1)
  for (let y = area.y0 + 1; y < area.y1; y++) grid.push(area.x0, y, area.x1, y)
  ctx.strokeStyle = '#272727'
  ctx.lineWidth = line(lens, 1)
  if (!quick) strokes(ctx, lens, grid, z)
  trace(ctx, lens, shape.walls, z, 0.34, 0.42)
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.fill('nonzero')
  ctx.restore()
  // The shaft it came up through
  const [x, y] = level.start
  ctx.strokeStyle = tone.iron
  ctx.lineWidth = line(lens, 1.5)
  shaft(ctx, lens, x, y, z, 0.42)
}

/** The sign for a lift on any floor plan: a square with a cross */
function shaft(ctx: Ink, lens: Lens, x: number, y: number, z: number, r: number) {
  quad(ctx, lens, [[x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]])
  ctx.stroke()
  strokes(ctx, lens, [x - r, y - r, x + r, y + r, x + r, y - r, x - r, y + r], z)
}

/** Whatever lies on the floor and changes: cables, plates and the lift */
export function paintMarks(ctx: Ink, lens: Lens, shape: Shape, z: number, world: World, time: number) {
  const { level } = shape
  for (const { plate, points } of shape.wires) {
    const on = world.plates[plate]
    ctx.beginPath()
    for (let i = 0; i < points.length; i += 2) {
      lens.at(points[i]!, points[i + 1]!, z)
      ctx.lineTo(lens.px, lens.py)
    }
    ctx.lineWidth = line(lens, on ? 2.5 : 1.5)
    ctx.strokeStyle = on ? tone.soft : '#5a5a5a'
    const unit = lens.camera.zoom / 8
    ctx.setLineDash(on ? [unit * 1.6, unit * 0.8] : [unit * 0.6, unit * 0.9])
    // The signal runs from the plate to the door
    ctx.lineDashOffset = on ? -time * lens.camera.zoom * 1.2 : 0
    ctx.stroke()
    ctx.setLineDash([])
  }
  level.plates.forEach(({ x, y }, i) => {
    const on = world.plates[i]
    const r = on ? 0.36 : 0.42
    const c = 0.13
    const [mx, my] = [x + 0.5, y + 0.5]
    quad(ctx, lens, [[mx - r + c, my - r, z], [mx + r - c, my - r, z], [mx + r, my - r + c, z], [mx + r, my + r - c, z], [mx + r - c, my + r, z], [mx - r + c, my + r, z], [mx - r, my + r - c, z], [mx - r, my - r + c, z]])
    ctx.fillStyle = on ? tone.soft : tone.graphite
    ctx.strokeStyle = tone.soft
    ctx.lineWidth = line(lens, 2)
    ctx.fill()
    ctx.stroke()
    const s = 0.16
    quad(ctx, lens, [[mx - s, my - s, z], [mx + s, my - s, z], [mx + s, my + s, z], [mx - s, my + s, z]])
    ctx.strokeStyle = on ? tone.ink : tone.ash
    ctx.lineWidth = line(lens, 1.5)
    ctx.stroke()
  })
  const [ex, ey] = level.exit
  const breath = 0.5 + 0.5 * Math.sin(time * 2.2)
  quad(ctx, lens, [[ex - 0.5, ey - 0.5, z], [ex + 0.5, ey - 0.5, z], [ex + 0.5, ey + 0.5, z], [ex - 0.5, ey + 0.5, z]])
  ctx.fillStyle = `rgba(245,245,245,${0.1 + 0.12 * breath})`
  ctx.fill()
  ctx.strokeStyle = tone.soft
  ctx.lineWidth = line(lens, 2)
  shaft(ctx, lens, ex, ey, z, 0.42)
}

/** Sliding doors, two leaves each */
export function paintDoors(ctx: Ink, lens: Lens, shape: Shape, z: number, world: World) {
  shape.level.doors.forEach((door, i) => {
    const { slide } = world.doors[i]!
    const open = slide / SLIDE
    const shut = (door.leaf ? 1 : 0.5) * (1 - open)
    const [x, y] = [door.x, door.y]
    const t = 0.17
    const lid = isOpen(slide) ? tone.ash : tone.paper
    const leaf = (from: number, to: number) =>
      door.flat ? box(ctx, lens, x + from, y + 0.5 - t, x + to, y + 0.5 + t, z, z + 0.8, lid, tone.mid) : box(ctx, lens, x + 0.5 - t, y + from, x + 0.5 + t, y + to, z, z + 0.8, lid, tone.mid)
    if (door.leaf <= 0) leaf(0, shut)
    if (door.leaf >= 0) leaf(1 - shut, 1)
    if (open < 0.02 && door.leaf >= 0) {
      // The line where the two leaves meet
      const m = door.leaf ? 0 : 0.5
      ctx.strokeStyle = tone.ink
      ctx.lineWidth = line(lens, 1.5)
      strokes(ctx, lens, door.flat ? [x + m, y + 0.5 - t, x + m, y + 0.5 + t] : [x + 0.5 - t, y + m, x + 0.5 + t, y + m], z + 0.8)
    }
  })
}

/** Dials beside the doors that depend on time: what is left for a held door, the hand of the clock for a gate */
export function paintDials(ctx: Ink, lens: Lens, shape: Shape, z: number, world: World) {
  shape.level.doors.forEach((door, i) => {
    const { left } = world.doors[i]!
    const share = door.clock ? (((world.tick - door.clock.first) % door.clock.every) + door.clock.every) % door.clock.every / door.clock.every : door.hold && left > 0 ? left / (door.hold + 1) : 0
    if (!door.clock && share === 0) return
    lens.at(door.x + 0.5, door.y + 1.5, z + WALL)
    const r = 0.36 * lens.scale
    const { px, py } = lens
    ctx.fillStyle = tone.ink
    ctx.strokeStyle = tone.soft
    ctx.lineWidth = line(lens, 1.5)
    ctx.beginPath()
    ctx.arc(px, py, r, 0, 7)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = tone.soft
    ctx.beginPath()
    ctx.moveTo(px, py)
    if (door.clock) {
      // Filled part: the time it is open. The hand goes round and passes over it
      const part = door.clock.open / door.clock.every
      ctx.arc(px, py, r * 0.78, -PLAN, -PLAN + part * 2 * Math.PI)
      ctx.fill()
      const a = share * 2 * Math.PI - PLAN
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r)
      ctx.strokeStyle = share < part ? tone.ink : tone.soft
      ctx.lineWidth = line(lens, 3)
      ctx.stroke()
    } else {
      ctx.arc(px, py, r * 0.78, -PLAN, -PLAN + share * 2 * Math.PI)
      ctx.fill()
    }
  })
}

/** Something that stands on the floor and has to be sorted between the walls */
export interface Sprite {
  x: number
  y: number
  draw: () => void
}

/** The faces of the walls that can be seen, with whoever stands between them */
export function paintFaces(ctx: Ink, lens: Lens, shape: Shape, z: number, sprites: Sprite[] = [], quick = false) {
  const top = z + WALL
  if (quick) {
    faces(ctx, lens, shape.wallRuns, z, top, sideTone)
    for (const sprite of sprites) sprite.draw()
    return
  }
  const items: { near: number; draw: () => void }[] = sprites.map(({ x, y, draw }) => ({ near: lens.at(x, y, z).near, draw }))
  for (const s of shape.wallSides) {
    if (!lens.faces(s.nx, s.ny, s.x0, s.y0)) continue
    items.push({
      near: lens.at((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, z).near,
      draw: () => {
        ctx.fillStyle = ctx.strokeStyle = sideTone(s.nx, s.ny)
        ctx.lineWidth = 0.75
        quad(ctx, lens, [[s.x0, s.y0, z], [s.x1, s.y1, z], [s.x1, s.y1, top], [s.x0, s.y0, top]])
        ctx.fill()
        ctx.stroke()
      },
    })
  }
  items.sort((a, b) => a.near - b.near)
  for (const item of items) item.draw()
}

/** Machinery and the tops of the walls. The tops are the cut through the building, so they are hatched, 0 not at all to 1 */
export function paintTops(ctx: Ink, lens: Lens, shape: Shape, z: number, hatch = 1) {
  const top = z + WALL
  if (shape.machine) {
    const { x, y, r } = shape.machine
    box(ctx, lens, x - r, y - r, x + r, y + r, z, z + 0.55, '#202020', '#2c2c2c')
    quad(ctx, lens, [[x - r, y - r, z + 0.55], [x + r, y - r, z + 0.55], [x + r, y + r, z + 0.55], [x - r, y + r, z + 0.55]])
    ctx.strokeStyle = tone.mid
    ctx.lineWidth = line(lens, 1.5)
    ctx.stroke()
  }
  trace(ctx, lens, shape.walls, top)
  ctx.fillStyle = tone.ink
  ctx.fill('evenodd')
  if (hatch > 0) {
    ctx.strokeStyle = `rgba(89,89,89,${hatch})`
    ctx.lineWidth = line(lens, 1)
    strokes(ctx, lens, shape.hatch, top)
  }
  trace(ctx, lens, shape.walls, top)
  ctx.strokeStyle = tone.soft
  ctx.lineJoin = 'miter'
  ctx.lineWidth = line(lens, 2)
  ctx.stroke()
}

/** The escapement wheel. It moves one tooth at a time, in step with the gate it drives */
export function paintWheel(ctx: Ink, lens: Lens, shape: Shape, z: number, tick: number) {
  if (!shape.machine) return
  const { x, y, r } = shape.machine
  const beat = tick / 30
  const step = Math.floor(beat) + Math.min(1, (beat % 1) * 5) ** 0.5
  const turn = (step * 2 * Math.PI) / 20
  const height = z + 0.75
  const ring = (radius: number, from = 0) => {
    ctx.beginPath()
    for (let i = 0; i <= 40; i++) {
      const a = from + (i / 40) * 2 * Math.PI
      lens.at(x + Math.cos(a) * radius, y + Math.sin(a) * radius, height)
      ctx.lineTo(lens.px, lens.py)
    }
    ctx.closePath()
  }
  const R = r * 0.9
  ctx.beginPath()
  for (let i = 0; i < 20; i++) {
    const a = turn + (i / 20) * 2 * Math.PI
    for (const [radius, by] of [[R * 0.8, 0], [R, 0.12], [R * 0.8, 0.2]] as const) {
      lens.at(x + Math.cos(a + by) * radius, y + Math.sin(a + by) * radius, height)
      ctx.lineTo(lens.px, lens.py)
    }
  }
  ctx.closePath()
  ctx.fillStyle = tone.graphite
  ctx.fill()
  ctx.strokeStyle = tone.soft
  ctx.lineWidth = line(lens, 1.75)
  ctx.stroke()
  ring(R * 0.62)
  ctx.fillStyle = '#1c1c1c'
  ctx.fill()
  ctx.stroke()
  const spokes: number[] = []
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * 2 * Math.PI
    spokes.push(x + Math.cos(a) * R * 0.16, y + Math.sin(a) * R * 0.16, x + Math.cos(a) * R * 0.62, y + Math.sin(a) * R * 0.62)
  }
  ctx.lineWidth = line(lens, 3)
  strokes(ctx, lens, spokes, height)
  ring(R * 0.16)
  ctx.fillStyle = tone.soft
  ctx.fill()
}

/** The light a guard sees by. It ends where a wall or a shut door does */
export function paintCone(ctx: Ink, lens: Lens, shape: Shape, z: number, world: World, guard: Guard) {
  const half = Math.acos(CONE)
  const middle = Math.atan2(guard.fy, guard.fx)
  lens.at(guard.x, guard.y, z)
  const { px, py } = lens
  const hot = guard.alarm > 0 || guard.mode === 'chase'
  ctx.beginPath()
  ctx.moveTo(px, py)
  const rays = 56
  for (let i = 0; i <= rays; i++) {
    const a = middle + half * ((i / rays) * 2 - 1)
    const [dx, dy] = [Math.cos(a), Math.sin(a)]
    const far = ray(shape.level, world, guard.x, guard.y, dx, dy, SIGHT)
    lens.at(guard.x + dx * far, guard.y + dy * far, z)
    ctx.lineTo(lens.px, lens.py)
  }
  ctx.closePath()
  const fill = ctx.createRadialGradient(px, py, 0, px, py, SIGHT * lens.camera.zoom)
  fill.addColorStop(0, hot ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.42)')
  fill.addColorStop(1, hot ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.1)')
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = hot ? tone.white : 'rgba(255,255,255,0.45)'
  ctx.lineWidth = line(lens, 1)
  ctx.stroke()
}

export type Look = 'player' | 'echo' | 'lost'

/** A person from above: feet, shoulders, a backpack and a head. The player is solid, an echo only an outline */
export function paintPerson(ctx: Ink, lens: Lens, z: number, body: Body, angle: number, look: Look) {
  const { camera } = lens
  if (camera.tilt < 1.3) return paintStanding(ctx, lens, z, body, look)
  lens.at(body.x, body.y, z + 0.3)
  const m = lens.scale * 1.2
  const solid = look === 'player'
  ctx.save()
  ctx.translate(lens.px, lens.py)
  ctx.rotate(angle + camera.turn)
  const stride = Math.sin(body.walked * 8.5) * 0.15
  ctx.lineWidth = line(lens, 1.75)
  ctx.strokeStyle = tone.soft
  ctx.fillStyle = solid ? tone.ash : tone.ink
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(stride * side * m, 0.12 * side * m, 0.13 * m, 0.075 * m, 0, 0, 7)
    ctx.fill()
    if (!solid) ctx.stroke()
  }
  if (look === 'lost') ctx.setLineDash([0.12 * m, 0.1 * m])
  ctx.fillStyle = solid ? tone.white : 'rgba(17,17,17,0.82)'
  ctx.beginPath()
  ctx.roundRect(-0.3 * m, -0.15 * m, 0.2 * m, 0.3 * m, 0.05 * m)
  ctx.fill()
  if (!solid) ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, 0, 0.17 * m, 0.33 * m, 0, 0, 7)
  ctx.fill()
  ctx.lineWidth = line(lens, solid ? 1.5 : 1.75)
  ctx.strokeStyle = solid ? tone.ink : tone.soft
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0.03 * m, 0, 0.14 * m, 0, 7)
  ctx.fillStyle = solid ? tone.white : 'rgba(17,17,17,0.82)'
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

/** The same person seen from the side, for the menu and the way in */
function paintStanding(ctx: Ink, lens: Lens, z: number, body: Body, look: Look) {
  const solid = look === 'player'
  const bob = Math.abs(Math.sin(body.walked * 8.5)) * 0.05
  const draw = (weight: number, colour: string) => {
    ctx.strokeStyle = ctx.fillStyle = colour
    ctx.lineCap = 'round'
    lens.at(body.x, body.y, z + 0.16 + bob)
    ctx.lineWidth = 0.3 * lens.scale + weight
    ctx.beginPath()
    ctx.moveTo(lens.px, lens.py)
    lens.at(body.x, body.y, z + 0.6 + bob)
    ctx.lineTo(lens.px, lens.py)
    ctx.stroke()
    lens.at(body.x, body.y, z + 0.98 + bob)
    ctx.beginPath()
    ctx.arc(lens.px, lens.py, 0.15 * lens.scale + weight / 2, 0, 7)
    ctx.fill()
    ctx.lineCap = 'butt'
  }
  if (solid) draw(0, tone.white)
  else {
    draw(line(lens, 2.5), tone.soft)
    draw(0, tone.ink)
  }
}

/** A guard is a machine: angular, grey, with a lamp in front */
export function paintGuard(ctx: Ink, lens: Lens, z: number, guard: Guard, angle: number) {
  const { camera } = lens
  if (camera.tilt < 1.3) {
    box(ctx, lens, guard.x - 0.3, guard.y - 0.3, guard.x + 0.3, guard.y + 0.3, z + 0.08, z + 0.6, tone.ash, tone.mid)
    return
  }
  lens.at(guard.x, guard.y, z + 0.4)
  const m = lens.scale
  ctx.save()
  ctx.translate(lens.px, lens.py)
  ctx.rotate(angle + camera.turn)
  ctx.lineWidth = line(lens, 2)
  ctx.strokeStyle = tone.ink
  ctx.fillStyle = tone.mid
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.rect(-0.3 * m, side * 0.3 * m - 0.07 * m, 0.6 * m, 0.14 * m)
    ctx.fill()
    ctx.stroke()
  }
  ctx.fillStyle = tone.paper
  ctx.beginPath()
  for (const [x, y] of [[0.36, -0.14], [0.36, 0.14], [0.18, 0.29], [-0.3, 0.29], [-0.36, 0.2], [-0.36, -0.2], [-0.3, -0.29], [0.18, -0.29]] as const) ctx.lineTo(x * m, y * m)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = tone.ink
  ctx.beginPath()
  ctx.arc(-0.06 * m, 0, 0.13 * m, 0, 7)
  ctx.fill()
  ctx.beginPath()
  ctx.rect(0.24 * m, -0.12 * m, 0.08 * m, 0.24 * m)
  ctx.fill()
  ctx.restore()
}
