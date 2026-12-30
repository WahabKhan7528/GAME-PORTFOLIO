import type { Move } from '../../src/games/echo-protocol/walker'

/**
 * Runs inside the page and plays a floor by pressing real keys, looking at where the player is after every tick.
 * `fast` takes over the clock of the game, so that a slow machine plays exactly as a quick one and nobody has to wait; otherwise the game runs as
 * it does for a visitor. It must not use anything from outside its own body, because the browser gets it as text.
 */
export async function follow({ moves, fast }: { moves: readonly Move[]; fast: boolean }) {
  interface Seen {
    session: { phase: string; spent: number; takes: unknown[]; world: { tick: number; player: { x: number; y: number } } }
    camera: { turn: number }
    advance: (seconds: number) => void
  }
  const { game } = document.querySelector('[role="application"] canvas') as HTMLCanvasElement & { game: Seen }
  const frame = () => new Promise(requestAnimationFrame)
  const advance = game.advance.bind(game)
  let ticks = 0
  const next = async () => {
    if (!fast) return void (await frame())
    advance(1 / 60)
    if (++ticks % 45 === 0) await frame()
  }
  // The game's own frames go on drawing, but no longer move time
  if (fast) game.advance = () => {}

  const key = (type: 'keydown' | 'keyup', code: string) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }))
  const held = new Set<string>()
  const hold = (codes: string[]) => {
    for (const code of [...held]) if (!codes.includes(code)) held.delete(code) && key('keyup', code)
    for (const code of codes) if (!held.has(code)) held.add(code) && key('keydown', code)
  }
  const button = { record: 'Space', again: 'KeyR', erase: 'KeyZ' } as const
  try {
    for (const [i, move] of moves.entries()) {
      while (['rewind', 'caught'].includes(game.session.phase)) await next()
      if (typeof move === 'string') {
        hold([])
        await next()
        key('keydown', button[move])
        key('keyup', button[move])
        await next()
      } else if (typeof move === 'number' || 'until' in move) {
        hold([])
        const until = typeof move === 'number' ? game.session.world.tick + move * 60 : move.until * 60
        while (game.session.world.tick < until) await next()
      } else {
        for (let tries = 0; ; tries++) {
          const { session, camera } = game
          if (session.phase === 'done') break
          if (session.phase === 'caught') throw new Error(`Seen at move ${i}, tick ${session.world.tick}`)
          const { x, y } = session.world.player
          const [dx, dy] = [move[0] - x, move[1] - y]
          if (Math.abs(dx) < 0.11 && Math.abs(dy) < 0.11) break
          if (tries > 900) throw new Error(`Stuck at move ${i}: ${x.toFixed(1)}, ${y.toFixed(1)}`)
          // The plan may be turned on its side
          const [cos, sin] = [Math.round(Math.cos(camera.turn)), Math.round(Math.sin(camera.turn))]
          const [sx, sy] = [dx * cos - dy * sin, dx * sin + dy * cos]
          hold([...(Math.abs(sx) >= 0.11 ? [sx > 0 ? 'KeyD' : 'KeyA'] : []), ...(Math.abs(sy) >= 0.11 ? [sy > 0 ? 'KeyS' : 'KeyW'] : [])])
          await next()
        }
      }
    }
  } finally {
    hold([])
    if (fast) game.advance = advance
  }
  const { session } = game
  return { phase: session.phase, seconds: session.spent / 60, echoes: session.takes.length }
}
