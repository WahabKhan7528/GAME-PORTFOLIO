import type { Session, SessionEvent } from './sim/session'

/** What the tutorial says right now. Asked after every change, so it must be cheap */
export function hintFor(session: Session, touch: boolean): string | null {
  const { world, takes, recording, phase, level } = session
  const { player } = world
  if (phase === 'done' || phase === 'caught' || phase === 'rewind') return null
  const record = touch ? 'Record' : 'Space'
  const down = (name: string) => world.plates[level.plates.findIndex((plate) => plate.name === name)]!

  if (level.plan.id === 'foundation') {
    if (recording) {
      const plate = player.x < 9 ? 'a' : 'b'
      return down(plate) ? `Now stop the recording: press ${touch ? 'Stop' : record}.` : 'You are being recorded. Walk onto the plate.'
    }
    const inside = player.x > 10 && player.x < 15
    if (takes.length === 0) {
      if (player.walked < 2.5) return touch ? 'Drag anywhere to walk.' : 'Walk with the arrow keys or WASD.'
      return `A door opens only while someone stands on its plate. Press ${record} to record yourself doing that.`
    }
    if (takes.length === 1) {
      if (inside) return `The same again: press ${record}, walk onto the plate, stop.`
      const echo = world.echoes[0]!
      if (echo.cursor >= takes[0]!.inputs.length && !down('a')) return `Your echo is not on the plate. Press ${touch ? 'Undo' : 'Z'} and record it again.`
      return 'Time went back. Your echo now does what you did, so go through the door.'
    }
    return player.x > 15.5 || down('b') ? 'The square with the cross is the lift.' : null
  }

  if (level.plan.id === 'ground') {
    if (recording) return null
    if (player.x > 14.5) return takes.length ? null : 'These two doors must open one after the other. One echo can do more than one thing.'
    if (player.x < 11.5 && player.x > 6 && !down('c') && !down('d')) return 'This door wants both plates at once. Then it stays open for three seconds.'
    return null
  }

  if (level.plan.id === 'engine') {
    if (recording) return null
    if (player.x > 13 && player.y < 4.6 && !down('a')) return 'The gate keeps time with the wheel. Its dial shows when it opens.'
    if (takes.length === 0) return player.walked < 6 ? 'Stay out of the light. A guard cannot tell you from your echo.' : null
    if (down('a') && player.x < 15) return 'The way to the lift is open. Let the guard in the corridor see an echo, and it will run after it.'
  }
  return null
}

/** Said for a few seconds when something has happened */
export function noticeFor(event: SessionEvent, session: Session, touch: boolean): string | null {
  switch (event) {
    case 'caught':
      return 'Seen. Time goes back.'
    case 'erased':
      return 'A guard caught your echo.'
    case 'lost':
      return 'Something was in your echo’s way this time. It only repeats what you did.'
    case 'full':
      return `${session.level.plan.echoes === 2 ? 'Both' : 'All'} echoes are in use. Press ${touch ? 'Undo' : 'Z'} to take the last one away.`
    default:
      return null
  }
}
