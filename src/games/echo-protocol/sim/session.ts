import { type Level, RATE } from './level'
import { copyWorld, createWorld, STILL, stepWorld, type Take, type World, type WorldEvent } from './world'

export type SessionEvent = WorldEvent | 'record' | 'cancel' | 'rewind' | 'ready' | 'full' | 'go'

/**
 * ready    the world stands still until the player moves
 * play     time runs
 * caught   a guard is sure; a short stop before time goes back
 * rewind   time runs backwards. Only a picture: the world itself is already where it will continue
 * done     the lift is reached
 */
export type Phase = 'ready' | 'play' | 'caught' | 'rewind' | 'done'

const CAUGHT = 50
/** Shorter than this is a slip of the finger, not a recording */
const SHORTEST = 15

/**
 * One visit to a floor: recording, going back in time, and trying again.
 * After a recording the world returns to the moment it began, with one echo more in it.
 */
export class Session {
  world: World
  takes: Take[] = []
  phase: Phase = 'ready'
  recording: { inputs: number[]; path: number[]; from: World } | null = null
  /** Ticks played on this floor, everything included */
  spent = 0
  events: SessionEvent[] = []
  /** Every tick since time last went back, for running it backwards on screen */
  history: World[] = []
  /** Where the player has been in the time that counts: x and y for every tick, without what was taken back */
  way: number[] = []
  /** Counts down during `caught` and `rewind` */
  left = 0
  /** Length of the current rewind in ticks */
  length = 0
  /** The world at the start, and after each take: where "again" returns to */
  private anchors: World[]
  /** The world as it was just before each take began */
  private before: World[] = []
  readonly level: Level
  /** Skips the picture of time running backwards */
  private readonly instant: boolean

  constructor(level: Level, instant = false) {
    this.level = level
    this.instant = instant
    this.world = createWorld(level)
    this.anchors = [copyWorld(this.world)]
  }

  get tape() {
    return this.level.plan.tape * RATE
  }
  get free() {
    return this.level.plan.echoes - this.takes.length
  }
  private get busy() {
    return this.phase === 'caught' || this.phase === 'rewind' || this.phase === 'done'
  }

  /** The record button: starts a recording, or ends it and brings the echo to life */
  record() {
    if (this.busy) return
    if (this.recording) return this.finish()
    if (this.free <= 0) return void this.events.push('full')
    this.recording = { inputs: [], path: [], from: copyWorld(this.world) }
    this.history = []
    this.phase = 'ready'
    this.events.push('record')
  }

  /** Back to the last recording, or to the start. A running recording is thrown away */
  again() {
    if (this.busy) return
    this.back(this.recording?.from ?? this.anchors.at(-1)!)
  }

  /** Takes the last echo away and returns to the moment before it was recorded */
  erase() {
    if (this.busy) return
    if (this.recording) return this.again()
    if (!this.takes.length) return
    this.takes = this.takes.slice(0, -1)
    this.anchors.pop()
    this.back(this.before.pop()!)
  }

  step(input: number) {
    if (this.phase === 'caught' && --this.left <= 0) return this.back(this.recording?.from ?? this.anchors.at(-1)!)
    if (this.phase === 'rewind' && --this.left <= 0) return this.settle()
    if (this.phase === 'ready' && input !== STILL) {
      this.phase = 'play'
      this.events.push('go')
    }
    if (this.phase !== 'play') return

    this.history.push(copyWorld(this.world))
    this.spent++
    stepWorld(this.level, this.world, input, this.takes, (event) => this.events.push(event))
    const { recording, world } = this
    this.way.push(world.player.x, world.player.y)
    if (recording) {
      recording.inputs.push(input)
      recording.path.push(world.player.x, world.player.y)
    }
    if (world.caught) {
      this.phase = 'caught'
      this.left = CAUGHT
    } else if (world.done) {
      this.phase = 'done'
      this.recording = null
    } else if (recording && recording.inputs.length >= this.tape) this.finish()
  }

  /** What to draw between two ticks: the world before and after, and how far along `share` is */
  view(share: number): [World, World, number] {
    if (this.phase === 'rewind' && this.history.length > 1) {
      const t = Math.max(0, (this.left - share) / this.length)
      // Starts and stops gently, like a heavy wheel
      const at = t * t * (3 - 2 * t) * (this.history.length - 1)
      const i = Math.min(this.history.length - 2, Math.floor(at))
      return [this.history[i]!, this.history[i + 1]!, at - i]
    }
    const last = this.history.at(-1)
    return this.phase === 'play' && last ? [last, this.world, share] : [this.world, this.world, 1]
  }

  private finish() {
    const { inputs, path, from } = this.recording!
    if (inputs.length < SHORTEST) {
      this.events.push('cancel')
      return this.back(from)
    }
    this.takes = [...this.takes, { inputs: Uint8Array.from(inputs), path: Float32Array.from(path), from: from.tick }]
    this.before.push(copyWorld(from))
    from.echoes.push({ ...from.player, cursor: 0, gone: false, lost: false })
    this.anchors.push(copyWorld(from))
    this.back(from)
  }

  private back(to: World) {
    this.recording = null
    this.history.push(copyWorld(this.world))
    this.world = copyWorld(to)
    this.way.length = to.tick * 2
    this.length = this.instant ? 1 : Math.min(54, Math.max(16, Math.round(this.history.length / 9)))
    this.left = this.length
    this.phase = 'rewind'
    this.events.push('rewind')
  }

  private settle() {
    this.history = []
    this.phase = 'ready'
    this.events.push('ready')
  }
}
