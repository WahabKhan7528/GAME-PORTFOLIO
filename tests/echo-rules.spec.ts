import { expect, test } from '@playwright/test'
import { plans } from '../src/games/echo-protocol/levels'
import { type LevelPlan, readLevel } from '../src/games/echo-protocol/sim/level'
import { Session, type SessionEvent } from '../src/games/echo-protocol/sim/session'
import { type Move, Walker } from '../src/games/echo-protocol/walker'
import { solutions } from './echo/solutions'

/** Plays a list of moves without a browser. Returns the session and everything that happened */
function play(plan: LevelPlan, moves: readonly Move[], seconds = 60) {
  const session = new Session(readLevel(plan), true)
  const walker = new Walker(session, moves)
  const events: SessionEvent[] = []
  for (let i = 0; i < seconds * 60 && session.phase !== 'done'; i++) {
    session.step(walker.next())
    events.push(...session.events.splice(0))
  }
  return { session, walker, events }
}
const small = (map: string[], rest: Partial<LevelPlan> = {}): LevelPlan => ({ id: 'test', name: 'Test', map, doors: {}, echoes: 2, tape: 5, ...rest })

test.describe('floors', () => {
  for (const plan of plans) {
    test(`${plan.name} can be finished, and in the same way every time`, () => {
      const first = play(plan, solutions[plan.id]!)
      expect(first.session.phase, `stopped at move ${first.walker.move}`).toBe('done')
      expect(first.events).not.toContain('caught')
      expect(first.events).not.toContain('lost')
      expect(first.session.takes.length).toBeLessThanOrEqual(plan.echoes)
      const second = play(plan, solutions[plan.id]!)
      expect(second.session.world).toEqual(first.session.world)
      expect(second.session.spent).toBe(first.session.spent)
    })

    test(`${plan.name} cannot be finished alone`, () => {
      const level = readLevel(plan)
      // Everything one person can reach while every door that needs plates is shut
      const reached = new Set<string>()
      const todo = [[Math.floor(level.start[0]), Math.floor(level.start[1])] as const]
      while (todo.length) {
        const [x, y] = todo.pop()!
        const sign = plan.map[y]?.[x] ?? ' '
        if (reached.has(`${x},${y}`) || ' #oW'.includes(sign) || (/[A-DF-RT-Z]/.test(sign) && !plan.doors[sign]!.clock)) continue
        reached.add(`${x},${y}`)
        todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1])
      }
      expect(reached.has(`${Math.floor(level.exit[0])},${Math.floor(level.exit[1])}`)).toBe(false)
      // And nobody is quick enough to press a plate and then use its door
      for (const door of level.doors.filter(({ plates, hold }) => plates.length === 1 && !hold)) {
        const plate = level.plates[door.plates[0]!]!
        const straight = Math.hypot(Math.max(0, Math.abs(plate.x - door.x) - 1), Math.max(0, Math.abs(plate.y - door.y) - 1))
        expect(straight, `plate ${plate.name}`).toBeGreaterThan(1.2)
      }
    })
  }

  test('the lift of each floor is under the start of the next', () => {
    const levels = plans.map(readLevel)
    for (let i = 1; i < levels.length; i++) expect(levels[i]!.start).toEqual(levels[i - 1]!.exit)
  })
})

test.describe('recording', () => {
  const room = small(['#########', '#S......#', '#.......#', '#......E#', '#########'])

  test('time goes back to where the recording began, and the echo walks the same way', () => {
    const { session } = play(room, ['record', [5.5, 2.5], 0.5, 'record', [1.5, 3.5], 2], 5)
    expect(session.takes).toHaveLength(1)
    const [echo] = session.world.echoes
    const { path } = session.takes[0]!
    expect([echo!.x, echo!.y]).toEqual([path.at(-2), path.at(-1)].map((v) => expect.closeTo(v!, 5)))
    expect(echo!.lost).toBe(false)
  })

  test('the world stands still until the player moves', () => {
    const session = new Session(readLevel(room), true)
    for (let i = 0; i < 100; i++) session.step(255)
    expect(session.world.tick).toBe(0)
    session.step(0)
    for (let i = 0; i < 9; i++) session.step(255)
    expect(session.world.tick).toBe(10)
  })

  test('again and undo return to the right moment', () => {
    const { session } = play(room, [[3.5, 1.5], 'record', [5.5, 1.5], 0.3, 'record', [3.5, 3.5]], 4)
    const steps = (n: number) => Array.from({ length: n }, () => session.step(255))
    session.again()
    steps(2)
    expect(session.takes).toHaveLength(1)
    expect(session.world.echoes[0]!.cursor).toBe(0)
    expect(session.world.player.x).toBeCloseTo(3.5, 0)
    session.erase()
    steps(2)
    expect(session.takes).toHaveLength(0)
    expect(session.world.echoes).toHaveLength(0)
    expect(session.world.tick).toBeGreaterThan(0)
    session.again()
    steps(2)
    expect(session.world.tick).toBe(0)
  })

  test('a recording ends by itself when it is full, and there are only so many', () => {
    const { session, events } = play(room, ['record', [2.5, 1.5], 9], 8)
    expect(session.takes[0]!.inputs).toHaveLength(5 * 60)
    expect(events).toContain('rewind')
    const { events: more } = play(room, ['record', [2.5, 1.5], 0.3, 'record', 'record', [2.5, 2.5], 0.3, 'record', 'record'], 5)
    expect(more).toContain('full')
  })

  test('pressing the button twice by accident records nothing', () => {
    const session = new Session(readLevel(room), true)
    session.record()
    session.record()
    session.step(255)
    expect(session.takes).toHaveLength(0)
    expect(session.phase).toBe('ready')
  })
})

test.describe('doors and guards', () => {
  test('a held door closes on time, but never on somebody', () => {
    const plan = small(['###########', '#Sa..A...E#', '###########'], { doors: { A: { plates: ['a'], hold: 2 } } })
    const { session, events } = play(plan, [[2.5, 1.5], 0.2, [3.6, 1.5], 3.5], 6)
    expect(events).toContain('door-shut')
    expect(session.world.doors[0]!.slide).toBe(0)
    const inside = play(plan, [[2.5, 1.5], 0.2, [5.5, 1.5], 4], 6)
    expect(inside.session.world.doors[0]!.slide).toBeGreaterThan(7)
  })

  test('an echo that finds a door shut is stopped and says so', () => {
    const plan = small(['###########', '#S...A...E#', '#.a..#....#', '###########'], { doors: { A: { plates: ['a'] } }, echoes: 3 })
    const session = new Session(readLevel(plan), true)
    const events: SessionEvent[] = []
    const run = (moves: Move[], ticks = 400) => {
      const walker = new Walker(session, moves)
      for (let i = 0; i < ticks; i++) {
        session.step(walker.next())
        events.push(...session.events.splice(0))
      }
    }
    run(['record', [2.5, 2.5], 0.3, 'record'])
    run(['record', [1.5, 1.4], 0.6, [4, 1.5], [7.5, 1.5], 'record'])
    expect(events).not.toContain('lost')
    // As if a guard had caught the first echo
    session.world.echoes[0]!.gone = true
    run([[1.5, 1.4], 4])
    expect(events).toContain('lost')
    expect(session.world.echoes[1]!.x).toBeLessThan(5)
  })

  const hall = (map: string[]) => small(map, { guards: [{ route: [{ at: [8.5, 1.5], look: [-1, 0], wait: 99 }] }], echoes: 1 })

  test('a guard sees along its light, not through walls, and forgives a glimpse', () => {
    const open = play(hall(['###########', '#....S....#', '#.........#', '#........E#', '###########']), [[4.5, 1.5], 3], 4)
    expect(open.events).toContain('noticed')
    expect(open.events).toContain('caught')
    const wall = play(hall(['###########', '#....S.#..#', '#......#..#', '#........E#', '###########']), [[4.5, 1.5], 3], 4)
    expect(wall.events).not.toContain('noticed')
    const glimpse = play(hall(['###########', '#S...#....#', '#.........#', '#....#...E#', '###########']), [[1.5, 2.2], 0.1, [1.5, 1.5], 3], 4)
    expect(glimpse.events).not.toContain('caught')
  })

  test('a guard runs after an echo, takes it away and goes back to its place', () => {
    const plan = hall(['#############', '#.#.......#.#', '#..S.....E..#', '#############'])
    // The player hides around the corner meanwhile
    const { session, events } = play(plan, ['record', [3.6, 1.5], 0.4, 'record', [1.5, 2.4], [1.4, 1.4], 14], 18)
    expect(events).toContain('erased')
    const [guard] = session.world.guards
    expect(guard!.mode).toBe('patrol')
    expect(guard!.x).toBeCloseTo(8.5, 1)
  })
})
