import { Cell, cellAt, type Level, type Point, RATE, type Stop } from './level'

/**
 * One step of the game world, 60 times a second, with nothing from the browser in it. The same inputs always give the same
 * result, which is what makes an echo possible: it is not a film of the player but the same keys pressed again.
 */

/** Inputs are one of 32 directions, or this for standing still */
export const STILL = 255
export const HEADINGS = 32
/** Rounded, so that every browser walks in exactly the same direction */
const heading: Point[] = Array.from({ length: HEADINGS }, (_, i) => {
  const angle = (i / HEADINGS) * 2 * Math.PI
  return [Math.round(Math.cos(angle) * 1024) / 1024, Math.round(Math.sin(angle) * 1024) / 1024]
})
export const headingOf = (input: number) => heading[input]
export const towards = (dx: number, dy: number) => (Math.round((Math.atan2(dy, dx) / (2 * Math.PI)) * HEADINGS) + HEADINGS) % HEADINGS

export const BODY = 0.3
const WALK = 0.07
const PATROL = 0.032
const CHASE = 0.05
const TURN = [Math.cos(0.085), Math.sin(0.085)] as const
/** A door takes this many ticks to slide, and lets people and light through once it is half open */
export const SLIDE = 14
export const isOpen = (slide: number) => slide >= SLIDE / 2

/** What guards can see: distance in metres and the cosine of half the angle */
export const SIGHT = 5.2
export const CONE = Math.cos((31 * Math.PI) / 180)
/** How sure a guard has to be to end it. It grows by 1 to 3 a tick, faster the closer the player is */
export const ALARM = 90
/** From here on it comes to look; less is a glimpse, and forgiven */
const GLIMPSE = 20
const SEARCH = 110

export interface Body {
  x: number
  y: number
  /** Where it looks, length 1 */
  fx: number
  fy: number
  /** Metres walked, for the steps in the picture */
  walked: number
}
export interface Echo extends Body {
  /** Next input to replay */
  cursor: number
  gone: boolean
  /** It has left the path that was recorded, because something is different this time */
  lost: boolean
}
export interface DoorState {
  slide: number
  /** Ticks until a held door shuts */
  left: number
}
/** Where a guard has walked since leaving its route. A chain, so that copies of the world can share it */
interface Trail {
  x: number
  y: number
  before: Trail | null
}
export interface Guard extends Body {
  mode: 'patrol' | 'chase' | 'search' | 'return'
  leg: number
  wait: number
  alarm: number
  notice: number
  goal: Point
  stuck: number
  trail: Trail | null
}
export interface World {
  tick: number
  player: Body
  echoes: Echo[]
  plates: boolean[]
  doors: DoorState[]
  guards: Guard[]
  caught: boolean
  done: boolean
}

export interface Take {
  inputs: Uint8Array
  /** Where the player really was after each input: x and y in turn */
  path: Float32Array
  /** World time when it was recorded */
  from: number
}

export type WorldEvent = 'plate-down' | 'plate-up' | 'door-open' | 'door-shut' | 'noticed' | 'erased' | 'lost' | 'caught' | 'done'

export function createWorld(level: Level): World {
  const clock = level.doors.map((door) => (door.clock && clockOpen(door.clock, 0) ? SLIDE : 0))
  return {
    tick: 0,
    player: { x: level.start[0], y: level.start[1], fx: 1, fy: 0, walked: 0 },
    echoes: [],
    plates: level.plates.map(() => false),
    doors: clock.map((slide) => ({ slide, left: 0 })),
    guards: (level.plan.guards ?? []).map(({ route }) => {
      const [x, y] = route[0]!.at
      const [nx, ny] = route[1 % route.length]!.at
      const [fx, fy] = route[0]!.look ?? unit(nx - x, ny - y)
      return { x, y, fx, fy, walked: 0, mode: 'patrol', leg: 0, wait: 0, alarm: 0, notice: 0, goal: [x, y], stuck: 0, trail: null }
    }),
    caught: false,
    done: false,
  }
}

export const copyWorld = (world: World): World => ({
  ...world,
  player: { ...world.player },
  echoes: world.echoes.map((echo) => ({ ...echo })),
  plates: [...world.plates],
  doors: world.doors.map((door) => ({ ...door })),
  guards: world.guards.map((guard) => ({ ...guard })),
})

export function stepWorld(level: Level, world: World, input: number, takes: readonly Take[], tell: (event: WorldEvent) => void) {
  world.tick++
  walk(level, world, world.player, input)
  world.echoes.forEach((echo, i) => {
    if (echo.gone) return
    const take = takes[i]!
    if (echo.cursor >= take.inputs.length) return
    walk(level, world, echo, take.inputs[echo.cursor]!)
    if (!echo.lost && gap(echo, take.path[echo.cursor * 2]!, take.path[echo.cursor * 2 + 1]!) > 0.3) {
      echo.lost = true
      tell('lost')
    }
    echo.cursor++
  })

  level.plates.forEach((plate, i) => {
    const down = anyone(world, (body) => Math.floor(body.x) === plate.x && Math.floor(body.y) === plate.y)
    if (down !== world.plates[i]) tell(down ? 'plate-down' : 'plate-up')
    world.plates[i] = down
  })

  level.doors.forEach((door, i) => {
    const state = world.doors[i]!
    if (door.clock) state.left = clockOpen(door.clock, world.tick) ? 1 : 0
    else if (door.plates.every((plate) => world.plates[plate])) state.left = door.hold + 1
    else if (state.left > 0) state.left--
    const before = isOpen(state.slide)
    if (state.left > 0) state.slide = Math.min(SLIDE, state.slide + 1)
    // Never shuts on anybody
    else if (state.slide > 0 && !inDoorway(world, door.x, door.y)) state.slide--
    const after = isOpen(state.slide)
    if (before !== after) tell(after ? 'door-open' : 'door-shut')
  })

  for (const [i, guard] of world.guards.entries()) stepGuard(level, world, guard, level.plan.guards![i]!.route, tell)

  if (Math.floor(world.player.x) === Math.floor(level.exit[0]) && Math.floor(world.player.y) === Math.floor(level.exit[1])) {
    world.done = true
    tell('done')
  }
}

function clockOpen({ every, open, first }: { every: number; open: number; first: number }, tick: number) {
  return (((tick - first) % every) + every) % every < open
}

const gap = (body: { x: number; y: number }, x: number, y: number) => Math.sqrt((body.x - x) ** 2 + (body.y - y) ** 2)
function unit(x: number, y: number): Point {
  const length = Math.sqrt(x * x + y * y)
  return length > 0 ? [x / length, y / length] : [1, 0]
}

const anyone = (world: World, test: (body: Body) => boolean) => test(world.player) || world.echoes.some((echo) => !echo.gone && test(echo))
const inDoorway = (world: World, x: number, y: number) => {
  const inside = (body: Body) => Math.abs(body.x - x - 0.5) < 0.5 + BODY && Math.abs(body.y - y - 0.5) < 0.5 + BODY
  return anyone(world, inside) || world.guards.some(inside)
}

/** What nobody can walk through. Doors count until they are half open */
function solid(level: Level, world: World, x: number, y: number) {
  const cell = cellAt(level, x, y)
  return cell === Cell.Door ? !isOpen(world.doors[level.doorAt[y * level.width + x]!]!.slide) : cell !== Cell.Floor
}
function opaque(level: Level, world: World, x: number, y: number) {
  return cellAt(level, x, y) !== Cell.Rail && solid(level, world, x, y)
}

function walk(level: Level, world: World, body: Body, input: number) {
  const way = heading[input]
  if (!way) return
  ;[body.fx, body.fy] = way
  push(level, world, body, way[0] * WALK, way[1] * WALK)
}

/** Moves a round body and slides it along whatever is in the way */
function push(level: Level, world: World, body: Body, dx: number, dy: number) {
  const { x, y } = body
  body.x += dx
  body.y += dy
  for (let pass = 0; pass < 2; pass++) {
    const [cx, cy] = [Math.floor(body.x), Math.floor(body.y)]
    for (let v = cy - 1; v <= cy + 1; v++) {
      for (let u = cx - 1; u <= cx + 1; u++) {
        if (!solid(level, world, u, v)) continue
        const nx = body.x - Math.min(Math.max(body.x, u), u + 1)
        const ny = body.y - Math.min(Math.max(body.y, v), v + 1)
        const far = Math.sqrt(nx * nx + ny * ny)
        if (far >= BODY || far === 0) continue
        body.x += (nx / far) * (BODY - far)
        body.y += (ny / far) * (BODY - far)
      }
    }
  }
  const moved = gap(body, x, y)
  body.walked += moved
  return moved
}

/** How far light travels from a point in a direction of length 1, up to `reach` */
export function ray(level: Level, world: World, x: number, y: number, dx: number, dy: number, reach: number) {
  let u = Math.floor(x)
  let v = Math.floor(y)
  const [su, sv] = [dx > 0 ? 1 : -1, dy > 0 ? 1 : -1]
  const [stepU, stepV] = [dx === 0 ? Infinity : Math.abs(1 / dx), dy === 0 ? Infinity : Math.abs(1 / dy)]
  let nextU = dx === 0 ? Infinity : (dx > 0 ? u + 1 - x : x - u) * stepU
  let nextV = dy === 0 ? Infinity : (dy > 0 ? v + 1 - y : y - v) * stepV
  for (;;) {
    const far = Math.min(nextU, nextV)
    if (far >= reach) return reach
    if (nextU < nextV) {
      u += su
      nextU += stepU
    } else {
      v += sv
      nextV += stepV
    }
    if (opaque(level, world, u, v)) return far
  }
}

function sees(level: Level, world: World, guard: Guard, body: Body) {
  const far = gap(guard, body.x, body.y)
  if (far > SIGHT + BODY) return false
  if (far < 0.01) return true
  const [dx, dy] = [(body.x - guard.x) / far, (body.y - guard.y) / far]
  // Close enough to touch counts from every side
  if (far > 0.8 && dx * guard.fx + dy * guard.fy < CONE) return false
  return ray(level, world, guard.x, guard.y, dx, dy, far) >= far
}

/** How much surer one tick makes a guard: the closer somebody is, the more */
function clarity(guard: Guard, body: Body) {
  const far = gap(guard, body.x, body.y)
  return far < 1.8 ? 3 : far < 3.6 ? 2 : 1
}

/** Turns towards a direction, a little each tick. Returns how well it already looks that way, 1 is exactly */
function turn(guard: Guard, x: number, y: number) {
  const dot = guard.fx * x + guard.fy * y
  if (dot > TURN[0]) {
    guard.fx = x
    guard.fy = y
    return 1
  }
  const side = guard.fx * y - guard.fy * x >= 0 ? 1 : -1
  ;[guard.fx, guard.fy] = unit(guard.fx * TURN[0] - guard.fy * TURN[1] * side, guard.fy * TURN[0] + guard.fx * TURN[1] * side)
  return dot
}

function stepGuard(level: Level, world: World, guard: Guard, route: Stop[], tell: (event: WorldEvent) => void) {
  const player = sees(level, world, guard, world.player)
  if (player) {
    guard.alarm += clarity(guard, world.player)
    if (guard.alarm > GLIMPSE && guard.mode !== 'chase') tell('noticed')
    if (guard.alarm >= ALARM) {
      world.caught = true
      tell('caught')
      return
    }
  } else if (guard.alarm > 0) guard.alarm--

  let bait: Echo | null = null
  for (const echo of world.echoes) {
    if (!echo.gone && sees(level, world, guard, echo) && (!bait || gap(guard, echo.x, echo.y) < gap(guard, bait.x, bait.y))) bait = echo
  }
  // Exactly as it reacts to the player, so that a recording works again the way it did the first time
  guard.notice = bait ? Math.min(ALARM, guard.notice + clarity(guard, bait)) : Math.max(0, guard.notice - 1)
  if (bait && guard.notice > GLIMPSE && guard.mode !== 'chase') tell('noticed')
  // A glimpse is forgiven; after a moment the guard comes to look
  const target = player && guard.alarm > GLIMPSE ? world.player : guard.notice > GLIMPSE ? bait : null
  if (target) {
    guard.mode = 'chase'
    guard.goal = [target.x, target.y]
    guard.stuck = 0
  }

  const go = (x: number, y: number, speed: number) => {
    const far = gap(guard, x, y)
    const [dx, dy] = unit(x - guard.x, y - guard.y)
    if (turn(guard, dx, dy) < 0.8) return true
    return push(level, world, guard, dx * Math.min(speed, far), dy * Math.min(speed, far)) > speed * 0.2
  }

  if (guard.mode === 'chase') {
    if (bait && target === bait && gap(guard, bait.x, bait.y) < 0.75) {
      bait.gone = true
      tell('erased')
      guard.mode = 'search'
      guard.wait = SEARCH
      guard.notice = 0
      return
    }
    guard.trail = { x: guard.x, y: guard.y, before: guard.trail }
    const [x, y] = guard.goal
    if (!go(x, y, CHASE)) guard.stuck++
    if (guard.stuck > 20 || gap(guard, x, y) < 0.1) {
      guard.mode = 'search'
      guard.wait = SEARCH
    }
  } else if (guard.mode === 'search') {
    // Looks left, right, and back
    const side = guard.wait > SEARCH * 0.72 || guard.wait < SEARCH * 0.22 ? 1 : -1
    ;[guard.fx, guard.fy] = unit(guard.fx - guard.fy * 0.035 * side, guard.fy + guard.fx * 0.035 * side)
    if (--guard.wait <= 0) guard.mode = 'return'
  } else if (guard.mode === 'return') {
    // Back the way it came, which is always free
    const to = guard.trail
    if (!to) {
      guard.mode = 'patrol'
      guard.wait = 0
    } else {
      const [dx, dy] = unit(to.x - guard.x, to.y - guard.y)
      const far = gap(guard, to.x, to.y)
      if (far < 0.001) guard.trail = to.before
      else if (turn(guard, dx, dy) > 0.7) {
        guard.x = to.x
        guard.y = to.y
        guard.walked += far
        guard.trail = to.before
      }
    }
  } else {
    const stop = route[guard.leg]!
    if (guard.wait > 0) {
      if (stop.look) turn(guard, ...unit(...stop.look))
      if (--guard.wait === 0) guard.leg = (guard.leg + 1) % route.length
    } else if (gap(guard, ...stop.at) < 0.02) {
      if (stop.wait) guard.wait = Math.round(stop.wait * RATE)
      else guard.leg = (guard.leg + 1) % route.length
    } else go(...stop.at, PATROL)
  }
}
