import { RATE } from '../sim/level'
import type { Session } from '../sim/session'
import { STILL, type Take } from '../sim/world'
import type { Region } from './floor'
import { tone } from './paint'

/** Where a take stands still for a while: pairs of ticks. Worked out once for each take */
const pauses = new WeakMap<Take, number[]>()
function pausesOf(take: Take) {
  let list = pauses.get(take)
  if (list) return list
  list = []
  let from = -1
  for (let i = 0; i <= take.inputs.length; i++) {
    if (take.inputs[i] === STILL) from = from < 0 ? i : from
    else if (from >= 0) {
      if (i - from > 15) list.push(from, i)
      from = -1
    }
  }
  pauses.set(take, list)
  return list
}

/**
 * All recordings side by side in time, like the tracks of a video. Thin where an echo walks, thick where it stands, dotted once it
 * has finished and stays where it is. The upright line is now.
 */
export function paintTape(ctx: CanvasRenderingContext2D, area: Region, session: Session, now: number, seconds: number) {
  const { x, y, width, height } = area
  const at = (tick: number) => x + (Math.max(0, tick) / RATE / seconds) * width
  const rows = session.level.plan.echoes
  const row = Math.min(14, (height - 8) / rows)
  const base = y + rows * row + 4
  ctx.lineCap = 'butt'
  ctx.strokeStyle = tone.mid
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x, base)
  ctx.lineTo(x + width, base)
  for (let s = 0; s <= seconds; s++) {
    ctx.moveTo(at(s * RATE), base)
    ctx.lineTo(at(s * RATE), base + (s % 5 ? 3 : 7))
  }
  ctx.stroke()

  const track = (i: number, from: number, length: number, stands: number[], live: boolean) => {
    const middle = y + (i + 0.5) * row
    ctx.strokeStyle = ctx.fillStyle = tone.soft
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(at(from), middle)
    ctx.lineTo(at(from + length), middle)
    ctx.stroke()
    for (let n = 0; n < stands.length; n += 2) ctx.fillRect(at(from + stands[n]!), middle - 3.5, at(stands[n + 1]!) - at(stands[n]!), 7)
    if (live) return
    ctx.strokeStyle = tone.ash
    ctx.setLineDash([2, 4])
    ctx.beginPath()
    ctx.moveTo(at(from + length) + 3, middle)
    ctx.lineTo(x + width, middle)
    ctx.stroke()
    ctx.setLineDash([])
  }
  session.takes.forEach((take, i) => track(i, take.from, take.inputs.length, pausesOf(take), false))
  if (session.recording) track(session.takes.length, session.recording.from.tick, session.recording.inputs.length, [], true)

  const head = at(now)
  ctx.fillStyle = tone.white
  ctx.fillRect(head - 1, y - 3, 2, base - y + 6)
  ctx.beginPath()
  ctx.moveTo(head - 5, y - 8)
  ctx.lineTo(head + 5, y - 8)
  ctx.lineTo(head, y - 2)
  ctx.fill()
}
