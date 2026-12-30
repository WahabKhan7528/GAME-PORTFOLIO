import type { LevelPlan } from './sim/level'

/**
 * The floors, from the bottom of the building up. All of them share one grid, so the lift of one floor is exactly under the start
 * of the next. Every floor has a solution in tests/echo/solutions.ts; change both together.
 */
export const plans: LevelPlan[] = [
  {
    id: 'foundation',
    name: 'Foundation',
    map: [
      '  ########     ########',
      '  #......#######......#',
      '  #.a....#.....#......#',
      '  #......#.....#..##..#',
      '  #..##..A.....#..##..#',
      '  #..##..#.....B......#',
      '  #......#.....#....E.#',
      '  #.S....#..b..#......#',
      '  #......#.....########',
      '  ########.....#       ',
      '         #######       ',
    ],
    doors: { A: { plates: ['a'] }, B: { plates: ['b'] } },
    echoes: 2,
    tape: 10,
  },
  {
    id: 'ground',
    name: 'Ground floor',
    map: [
      '######################',
      '#....#......####.....#',
      '#....#......#..#..a..#',
      '#....#...c..#..#.....#',
      '#....C......B..A.....#',
      '#.E..#......#..#.....#',
      '#....#...d..#..#....S#',
      '#....#......####..b..#',
      '######......#  #.....#',
      '     ########  #######',
    ],
    doors: { A: { plates: ['a'] }, B: { plates: ['b'] }, C: { plates: ['c', 'd'], hold: 3 } },
    echoes: 2,
    tape: 14,
  },
  {
    id: 'engine',
    name: 'Engine room',
    map: [
      '   ####################',
      '   #...........#......#',
      '   #...........K....a.#',
      '####........##.#......#',
      '#.......WWW....########',
      '#.S.....WWW...........#',
      '#.......WWW...........#',
      '####........##.#####..#',
      '   #...........#   #..#',
      '   #...........#   #AA#',
      '   #############   #.E#',
      '                   ####',
    ],
    doors: { K: { clock: { every: 7, open: 1.8, first: 5 } }, A: { plates: ['a'] } },
    guards: [
      { route: [{ at: [13, 2.5], wait: 0.6 }, { at: [5.5, 2.5], wait: 1, look: [0, 1] }] },
      { route: [{ at: [20.5, 6] }, { at: [15.5, 6], wait: 1.5, look: [-1, 0] }] },
    ],
    echoes: 3,
    tape: 16,
  },
]
