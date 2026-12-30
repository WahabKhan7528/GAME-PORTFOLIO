import { Cell, cellAt, type Level } from '../sim/level'

/** A straight piece of wall face: from a to b, looking towards n */
export interface Side {
  x0: number
  y0: number
  x1: number
  y1: number
  nx: number
  ny: number
}

/** Everything about a floor that never changes, worked out once for drawing */
export interface Shape {
  level: Level
  /** Outlines as lists of x and y, for filling with the even-odd rule */
  slab: number[][]
  walls: number[][]
  /** Metre by metre, for sorting between people */
  wallSides: Side[]
  /** The same in as few pieces as possible, for drawing them all at once */
  wallRuns: Side[]
  slabRuns: Side[]
  /** Hatching on cut walls: x0, y0, x1, y1 */
  hatch: number[]
  machine: { x: number; y: number; r: number } | null
  rails: Side[]
  /** Cables from each plate to its door, along the floor */
  wires: { plate: number; door: number; points: number[] }[]
  /** The part of the grid that is built on */
  box: { x0: number; y0: number; x1: number; y1: number }
}

/** Unit edges between cells that belong and cells that do not, with the outside on the side of n */
function edges(level: Level, inside: (cell: Cell) => boolean): Side[] {
  const list: Side[] = []
  const has = (x: number, y: number) => inside(cellAt(level, x, y))
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      if (!has(x, y)) continue
      if (!has(x, y - 1)) list.push({ x0: x, y0: y, x1: x + 1, y1: y, nx: 0, ny: -1 })
      if (!has(x + 1, y)) list.push({ x0: x + 1, y0: y, x1: x + 1, y1: y + 1, nx: 1, ny: 0 })
      if (!has(x, y + 1)) list.push({ x0: x + 1, y0: y + 1, x1: x, y1: y + 1, nx: 0, ny: 1 })
      if (!has(x - 1, y)) list.push({ x0: x, y0: y + 1, x1: x, y1: y, nx: -1, ny: 0 })
    }
  }
  return list
}

/** Joins edges that lie in one line */
function runs(sides: Side[]): Side[] {
  const ends = new Map<string, Side>()
  const result: Side[] = []
  const id = (x: number, y: number, side: Side) => `${x},${y},${side.nx},${side.ny}`
  // Edges come row by row, so a piece may grow at either end
  for (const side of sides) {
    const before = ends.get(`to ${id(side.x0, side.y0, side)}`)
    const after = ends.get(`from ${id(side.x1, side.y1, side)}`)
    const run = before ?? after ?? { ...side }
    if (before) Object.assign(before, { x1: side.x1, y1: side.y1 })
    else if (after) Object.assign(after, { x0: side.x0, y0: side.y0 })
    else result.push(run)
    ends.set(`to ${id(run.x1, run.y1, run)}`, run)
    ends.set(`from ${id(run.x0, run.y0, run)}`, run)
  }
  return result
}

/** Joins edges to closed outlines with only the corners left */
function loops(sides: Side[]): number[][] {
  const from = new Map<string, Side[]>()
  for (const side of sides) {
    const key = `${side.x0},${side.y0}`
    from.set(key, [...(from.get(key) ?? []), side])
  }
  const result: number[][] = []
  for (const first of sides) {
    const start = from.get(`${first.x0},${first.y0}`)
    if (!start?.includes(first)) continue
    const loop: number[] = []
    let side: Side | undefined = first
    let last: Side | null = null
    while (side) {
      const here: Side[] = from.get(`${side.x0},${side.y0}`)!
      here.splice(here.indexOf(side), 1)
      if (!last || last.nx !== side.nx || last.ny !== side.ny) loop.push(side.x0, side.y0)
      last = side
      const next: Side[] = from.get(`${side.x1},${side.y1}`) ?? []
      // Where two outlines touch at a corner, stay on this one
      const now: Side = side
      side = next.find((s) => now.nx * (s.x1 - s.x0) + now.ny * (s.y1 - s.y0) < 0) ?? next[0]
    }
    result.push(loop)
  }
  return result
}

export function shapeOf(level: Level): Shape {
  const wall = (cell: Cell) => cell === Cell.Wall
  const built = (cell: Cell) => cell !== Cell.Void
  const wallSides = edges(level, wall)
  const slabSides = edges(level, built)
  const hatch: number[] = []
  const rails: Side[] = []
  const machine: [number, number][] = []
  const step = 0.25
  const box = { x0: Infinity, y0: Infinity, x1: 0, y1: 0 }
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const cell = cellAt(level, x, y)
      if (cell === Cell.Void) continue
      box.x0 = Math.min(box.x0, x)
      box.y0 = Math.min(box.y0, y)
      box.x1 = Math.max(box.x1, x + 1)
      box.y1 = Math.max(box.y1, y + 1)
      if (cell === Cell.Machine) machine.push([x, y])
      if (cell === Cell.Rail) rails.push({ x0: x, y0: y + 0.5, x1: x + 1, y1: y + 0.5, nx: 0, ny: 1 })
      if (cell !== Cell.Wall) continue
      for (let c = x + y + step / 2; c < x + y + 2; c += step) {
        const left = Math.max(x, c - y - 1)
        const right = Math.min(x + 1, c - y)
        hatch.push(left, c - left, right, c - right)
      }
    }
  }
  const middle = (i: 0 | 1) => machine.reduce((sum, cell) => sum + cell[i] + 0.5, 0) / machine.length
  const wires = level.doors.flatMap((door, d) =>
    // A double door is wired once
    level.doors.findIndex((other) => other.name === door.name) < d
      ? []
      : door.plates.map((plate) => {
          const { x, y } = level.plates[plate]!
          const [px, py, dx, dy] = [x + 0.5, y + 0.5, door.x + 0.5, door.y + 0.5]
          // Arrives at the door along the wall it stands in
          return { plate, door: d, points: door.flat ? [px, py, px, dy, dx, dy] : [px, py, dx, py, dx, dy] }
        }),
  )
  return {
    level,
    slab: loops(slabSides),
    walls: loops(wallSides),
    wallSides,
    wallRuns: runs(wallSides),
    slabRuns: runs(slabSides),
    hatch,
    machine: machine.length ? { x: middle(0), y: middle(1), r: Math.sqrt(machine.length) / 2 } : null,
    rails,
    wires,
    box,
  }
}
