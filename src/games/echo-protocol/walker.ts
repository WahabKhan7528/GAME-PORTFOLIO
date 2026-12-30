import type { Session } from './sim/session'
import { STILL, towards } from './sim/world'

/** Walk to a place, wait some seconds, wait until the clock of the floor shows a time, or press a button */
export type Move = readonly [x: number, y: number] | number | { until: number } | 'record' | 'again' | 'erase'

/** Plays a floor from a list of moves, through the same inputs a person has. The menu shows it at work, and the tests solve every floor with it. */
export class Walker {
  private at = 0
  private waited = 0
  private readonly session: Session
  private readonly moves: readonly Move[]

  constructor(session: Session, moves: readonly Move[]) {
    this.session = session
    this.moves = moves
  }

  get finished() {
    return this.at >= this.moves.length
  }
  /** Position in the list, to say where a solution fails */
  get move() {
    return this.at
  }

  /** The input for the next tick */
  next(): number {
    const { session, moves } = this
    for (;;) {
      if (session.phase !== 'play' && session.phase !== 'ready') return STILL
      const move = moves[this.at]
      if (move === undefined) return STILL
      if (typeof move === 'string') {
        this.at++
        session[move]()
      } else if (typeof move === 'number') {
        if (this.waited++ < move * 60) return STILL
        this.waited = 0
        this.at++
      } else if ('until' in move) {
        if (session.world.tick < move.until * 60) return STILL
        this.at++
      } else {
        const [dx, dy] = [move[0] - session.world.player.x, move[1] - session.world.player.y]
        if (dx * dx + dy * dy > 0.0036) return towards(dx, dy)
        this.at++
      }
    }
  }
}
