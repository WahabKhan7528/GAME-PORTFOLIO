/** A floor of the building, written as text in levels.ts and read once when the game loads. */

export type Point = readonly [number, number]

export interface DoorRule {
  /** Plates that must all be held down. Leave out for a gate that follows the clock */
  plates?: string[]
  /** Seconds the door stays open after the plates have been let go */
  hold?: number
  /** Opens and closes by itself: seconds for a full turn, seconds open, and when the first opening begins */
  clock?: { every: number; open: number; first: number }
}

export interface Stop {
  at: Point
  /** Seconds to stand here, and where to look meanwhile */
  wait?: number
  look?: Point
}

export interface LevelPlan {
  id: string
  name: string
  /**
   * `#` wall, `.` floor, space nothing, `S` start, `E` lift, `o` rail (blocks the way, not the view), `W` machinery,
   * small letters are plates, capital letters doors.
   */
  map: string[]
  doors: Record<string, DoorRule>
  guards?: { route: Stop[] }[]
  /** How many echoes can exist at once, and how many seconds each can last */
  echoes: number
  tape: number
}

export const Cell = { Void: 0, Wall: 1, Floor: 2, Rail: 3, Machine: 4, Door: 5 } as const
export type Cell = (typeof Cell)[keyof typeof Cell]

export interface Plate {
  name: string
  x: number
  y: number
}
export interface Door {
  name: string
  x: number
  y: number
  plates: number[]
  hold: number
  clock: { every: number; open: number; first: number } | null
  /** The wall runs left and right of it, so people pass from top to bottom */
  flat: boolean
  /** A door two cells wide has one leaf in each: -1 slides up or left, 1 down or right. 0 is a door of one cell with both leaves in it */
  leaf: -1 | 0 | 1
}

export interface Level {
  plan: LevelPlan
  width: number
  height: number
  cells: Uint8Array
  plates: Plate[]
  doors: Door[]
  /** Which door stands in a cell, or -1 */
  doorAt: Int8Array
  start: Point
  exit: Point
}

export const RATE = 60

export function readLevel(plan: LevelPlan): Level {
  const height = plan.map.length
  const width = Math.max(...plan.map.map((row) => row.length))
  const cells = new Uint8Array(width * height)
  const doorAt = new Int8Array(width * height).fill(-1)
  const plates: Plate[] = []
  const found: { name: string; x: number; y: number }[] = []
  let start: Point | null = null
  let exit: Point | null = null
  plan.map.forEach((row, y) =>
    [...row.padEnd(width)].forEach((sign, x) => {
      let cell: Cell = Cell.Floor
      if (sign === ' ') cell = Cell.Void
      else if (sign === '#') cell = Cell.Wall
      else if (sign === 'o') cell = Cell.Rail
      else if (sign === 'W') cell = Cell.Machine
      else if (sign === 'S') start = [x + 0.5, y + 0.5]
      else if (sign === 'E') exit = [x + 0.5, y + 0.5]
      else if (/[A-Z]/.test(sign)) {
        cell = Cell.Door
        found.push({ name: sign, x, y })
      } else if (/[a-z]/.test(sign)) plates.push({ name: sign, x, y })
      cells[y * width + x] = cell
    }),
  )
  if (!start || !exit) throw new Error(`${plan.id} needs a start and a lift`)
  const doors = found.map(({ name, x, y }): Door => {
    const rule = plan.doors[name]
    if (!rule) throw new Error(`${plan.id}: door ${name} has no rule`)
    doorAt[y * width + x] = found.findIndex((door) => door.x === x && door.y === y)
    const ticks = (seconds: number) => Math.round(seconds * RATE)
    return {
      name,
      x,
      y,
      plates: (rule.plates ?? []).map((plate) => {
        const index = plates.findIndex((p) => p.name === plate)
        if (index < 0) throw new Error(`${plan.id}: door ${name} needs plate ${plate}`)
        return index
      }),
      hold: ticks(rule.hold ?? 0),
      clock: rule.clock ? { every: ticks(rule.clock.every), open: ticks(rule.clock.open), first: ticks(rule.clock.first) } : null,
      flat: cells[(y - 1) * width + x] === Cell.Floor,
      leaf: found.some((door) => door.name === name && door.x + door.y === x + y + 1) ? -1 : found.some((door) => door.name === name && door.x + door.y === x + y - 1) ? 1 : 0,
    }
  })
  return { plan, width, height, cells, plates, doors, doorAt, start, exit }
}

export const cellAt = (level: Level, x: number, y: number): Cell =>
  x < 0 || y < 0 || x >= level.width || y >= level.height ? Cell.Void : (level.cells[y * level.width + x] as Cell)
