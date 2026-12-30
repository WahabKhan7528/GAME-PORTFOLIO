import type { Move } from './walker'

/** One way through the first floor. The menu shows it at work, which explains the game without a word */
export const demo: readonly Move[] = [
  // The echo stands on the first plate, the player goes through the first door
  'record', [4.5, 2.5], 0.3, 'record',
  [7.5, 6.5], [8.4, 4.5], 0.6, [11, 4.5],
  // The same again in the second room
  'record', [12.5, 7.5], 0.3, 'record',
  [14.2, 5.5], 0.6, [17.5, 5.5], [20.5, 6.5],
]
