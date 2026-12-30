import { demo } from '../../src/games/echo-protocol/demo'
import type { Move } from '../../src/games/echo-protocol/walker'

/** One way through each floor. If a floor changes, its solution has to change with it. */
export const solutions: Record<string, readonly Move[]> = {
  foundation: demo,
  ground: [
    // One echo works both doors: the first until the player is between them, then the second
    'record', [18.5, 2.5], 2.6, [18.5, 7.5], 0.3, 'record',
    [16.6, 4.5], 0.4, [13.9, 4.5], 2.6, [10.5, 4.5],
    // Two plates at once, then three seconds to get out
    'record', [9.5, 3.5], 0.3, 'record',
    [9.5, 6.5], 0.5, [6.6, 4.5], [4, 4.5], [2.5, 5.5],
  ],
  engine: [
    // Behind both guards, and through the clock gate onto the plate that opens the lift
    'record', [5, 7.6], [6.5, 8.6], [13.4, 8.6], { until: 4.5 }, [14.5, 7.4], [14.4, 3], { until: 6.1 }, [17, 2.5], [20.5, 2.5], 0.3, 'record',
    // Into the light of the second guard, and away to the north with it behind
    'record', [5, 7.6], [6.5, 8.6], [11.4, 8.4], { until: 9 }, [11.6, 6], { until: 9.9 }, [11.5, 2.8], [9.5, 2.6], 'record',
    // Meanwhile around the corner, and into the corridor as soon as it is empty
    [5, 7.6], [6.5, 8.6], [13.4, 8.6], { until: 11.4 }, [14.5, 7.4], [15.5, 6.4], [20, 6.5], [21, 8.4], [21.4, 10.5],
  ],
}
