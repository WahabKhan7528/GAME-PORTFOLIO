import { gsap } from '@/animations/motion'
import { hintFor, noticeFor } from './hints'
import { type Button, Input } from './input'
import { GAP, paintFloor, pixelRatio, planCamera, type Region, Sheets } from './render/floor'
import { blend, type Camera, Lens, PLAN } from './render/lens'
import { line, paintCone, paintDials, paintDoors, paintGround, paintFaces, paintGuard, paintMarks, paintPerson, paintTops, paintWheel, tone } from './render/paint'
import type { Shape } from './render/shape'
import { paintTape } from './render/tape'
import { RATE } from './sim/level'
import { Session } from './sim/session'
import { ALARM, type Body, createWorld, STILL, type World } from './sim/world'
import { Sound } from './sound'

export type Screen = 'flight' | 'play' | 'paused' | 'cleared'

/** What the page around the canvas shows. Sent only when something in it changes, never every frame */
export interface Hud {
  screen: Screen
  floor: number
  recording: boolean
  used: number
  hint: string | null
  notice: string | null
  touch: boolean
  sound: boolean
}
export interface Result {
  floor: number
  ticks: number
  echoes: number
}

interface Flight {
  from: Camera
  to: Camera
  start: number
  seconds: number
  /** How visible each floor is at a point of the way */
  shown: (floor: number, k: number) => number
  /** Extra tilt back towards the building, 0 to 1 */
  dip: number
  done: () => void
}

interface Options {
  canvas: HTMLCanvasElement
  shapes: Shape[]
  still: boolean
  sound: boolean
  floor: number
  /** Where the building stands on the page, so the way in starts from the same picture */
  begin: Camera
  onHud: (hud: Hud) => void
  onCleared: (result: Result) => void
}

const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Runs one game: time, input, sound and drawing. React only sees the Hud. */
export class Game {
  private readonly o: Options
  private readonly ctx: CanvasRenderingContext2D
  private readonly sheets: Sheets
  private readonly input: Input
  private readonly sound: Sound
  private hud: Hud
  session: Session
  camera: Camera
  private flight: Flight | null = null
  private size = { width: 1, height: 1, ratio: 1 }
  private stage: Region = { x: 0, y: 0, width: 1, height: 1 }
  private tape: Region | null = null
  /** Fraction of a tick that is not simulated yet */
  private owed = 0
  private time = 0
  /** Whether the still layers under and over the people fit the current camera */
  private baked = false
  /** 0 white on black, 1 black on white: the negative that shows while recording */
  private wipe = 0
  private wipeAt = { x: 0, y: 0 }
  private noticeUntil = 0
  private steps = 0
  private angles = new Map<string, number>()
  private span = 12
  private clearedAt = 0
  private dirty = true
  /** The other floors as they are seen on the way, with nobody moving */
  private readonly worlds: World[]

  private readonly waking: number

  constructor(options: Options) {
    this.o = options
    const ctx = options.canvas.getContext('2d')
    if (!ctx) throw new Error('This browser cannot draw the game')
    this.ctx = ctx
    this.sheets = new Sheets(options.shapes.length)
    this.worlds = options.shapes.map(({ level }) => createWorld(level))
    this.sound = new Sound(options.sound)
    // Starting the sound takes a fifth of a second. First the picture answers the click
    this.waking = window.setTimeout(() => this.sound.wake(), 60)
    this.input = new Input(options.canvas, this.press, () => this.tell({ touch: this.input.touch }))
    this.camera = options.begin
    this.session = this.open(options.floor)
    this.hud = { screen: 'flight', floor: options.floor, recording: false, used: 0, hint: null, notice: null, touch: this.input.touch, sound: options.sound }
    options.onHud(this.hud)
    addEventListener('blur', this.away)
    document.addEventListener('visibilitychange', this.away)
    gsap.ticker.add(this.frame)
  }

  destroy() {
    clearTimeout(this.waking)
    gsap.ticker.remove(this.frame)
    removeEventListener('blur', this.away)
    document.removeEventListener('visibilitychange', this.away)
    this.input.destroy()
    this.sound.destroy()
  }

  /** Sizes come from the page, measured when the layout changes and never while drawing */
  resize(width: number, height: number, stage: Region, tape: Region | null) {
    const first = this.size.width === 1
    const ratio = pixelRatio(width, height)
    this.size = { width, height, ratio }
    this.o.canvas.width = Math.round(width * ratio)
    this.o.canvas.height = Math.round(height * ratio)
    this.ctx.scale(ratio, ratio)
    this.sheets.size(width, height, ratio)
    this.stage = stage
    this.tape = tape
    this.baked = false
    this.dirty = true
    const to = this.plan(this.hud.floor)
    if (first) this.fly(to, 1.5, 0, (i, k) => (i === this.hud.floor ? 1 : 1 - k * 2.4), () => this.begin())
    else if (this.flight) this.flight.to = to
    else this.camera = to
  }

  /** Starts a floor. From the one below, the camera rides up with the lift */
  go(floor: number) {
    const from = this.hud.floor
    this.sound.wake()
    this.session = this.open(floor)
    this.tell({ floor, screen: 'flight', recording: false, used: 0, hint: null, notice: null })
    this.baked = false
    this.fly(this.plan(floor), 1.5, from === floor ? 0 : 1, (i, k) => (i === floor ? (from === floor ? 1 : k * 2.6 - 0.8) : i === from ? 1.8 - k * 2.6 : 0), () => this.begin())
  }

  /** Back to the picture on the page */
  leave(to: Camera, done: () => void) {
    this.wipe = 0
    this.sound.rest()
    this.tell({ screen: 'flight', recording: false, hint: null, notice: null })
    this.fly(to, 0.9, 0, (i, k) => (i === this.hud.floor ? 1 : k * 2 - 1), done)
  }

  pause = () => {
    if (this.hud.screen !== 'play') return
    this.input.release()
    this.sound.rest()
    this.dirty = true
    this.tell({ screen: 'paused' })
  }
  resume = () => {
    if (this.hud.screen !== 'paused') return
    this.sound.wake()
    this.tell({ screen: 'play' })
  }
  setSound(on: boolean) {
    this.sound.set(on)
    this.tell({ sound: on })
  }

  press = (button: Button) => {
    const { screen } = this.hud
    this.sound.wake()
    if (button === 'sound') return this.setSound(!this.hud.sound)
    if (button === 'pause') return screen === 'paused' ? this.resume() : this.pause()
    if (screen === 'play') this.session[button]()
  }

  private away = (event: Event) => {
    if (event.type === 'blur' || document.hidden) this.pause()
  }

  private plan(floor: number) {
    return planCamera(this.o.shapes[floor]!, floor, this.stage)
  }
  private open(floor: number) {
    this.angles.clear()
    this.span = 12
    this.steps = 0
    this.owed = 0
    return new Session(this.o.shapes[floor]!.level, this.o.still)
  }
  private begin() {
    this.baked = false
    this.tell({ screen: 'play', hint: hintFor(this.session, this.input.touch) })
  }

  private fly(to: Camera, seconds: number, dip: number, shown: Flight['shown'], done: () => void) {
    if (this.o.still) {
      this.camera = to
      this.flight = null
      this.dirty = true
      return done()
    }
    this.flight = { from: this.camera, to, start: this.time || gsap.ticker.time, seconds, shown, dip, done }
  }

  private tell(change: Partial<Hud>) {
    const next = { ...this.hud, ...change }
    if ((Object.keys(change) as (keyof Hud)[]).every((key) => this.hud[key] === next[key])) return
    this.hud = next
    this.o.onHud(next)
  }

  private frame = (time: number, delta: number) => {
    const seconds = Math.min(delta, 100) / 1000
    this.time = time
    if (this.size.width === 1) return
    if (this.flight) return this.drawFlight(this.flight)
    if (this.hud.screen === 'play') this.advance(seconds)
    else if (this.hud.screen === 'cleared') this.dirty ||= time - this.clearedAt < 2
    if (this.hud.screen !== 'play' && !this.dirty) return
    this.dirty = false
    this.draw(seconds)
  }

  private advance(seconds: number) {
    const { session } = this
    const heading = this.input.heading(this.camera.turn)
    this.owed += seconds * RATE
    for (; this.owed >= 1; this.owed--) session.step(session.phase === 'ready' || session.phase === 'play' ? heading : STILL)

    const stepsNow = Math.floor(session.world.player.walked / 0.74)
    if (session.phase === 'play' && stepsNow !== this.steps) this.sound.step()
    this.steps = stepsNow

    for (const event of session.events) {
      this.sound.play(event)
      const notice = noticeFor(event, session, this.input.touch)
      if (notice) {
        this.noticeUntil = this.time + (event === 'caught' ? 1.6 : 4.5)
        this.tell({ notice })
      }
    }
    session.events.length = 0
    if (this.hud.notice && this.time > this.noticeUntil) this.tell({ notice: null })
    this.tell({ recording: session.recording !== null, used: session.takes.length, hint: hintFor(session, this.input.touch) })
    if (session.phase === 'done') {
      this.clearedAt = this.time
      this.input.release()
      this.tell({ screen: 'cleared', hint: null, notice: null })
      this.o.onCleared({ floor: this.hud.floor, ticks: session.spent, echoes: session.takes.length })
    }
  }

  private drawFlight(flight: Flight) {
    const { ctx, sheets, size, o } = this
    const t = clamp((this.time - flight.start) / flight.seconds)
    const k = smooth(smooth(t))
    this.camera = blend(flight.from, flight.to, k)
    const arc = Math.sin(Math.PI * k) * flight.dip
    const camera = { ...this.camera, tilt: this.camera.tilt - arc * 0.8, zoom: this.camera.zoom * (1 - arc * 0.25) }
    ctx.clearRect(0, 0, size.width, size.height)
    o.shapes.forEach((shape, i) => {
      const shown = clamp(flight.shown(i, k))
      if (shown <= 0) return
      const world = i === this.hud.floor ? this.session.world : this.worlds[i]!
      // Hatching appears as the walls turn into a plan
      const look = { quick: true, hatch: clamp((camera.tilt - 1.1) / 0.4) }
      if (shown === 1) return paintFloor(ctx, camera, shape, i, world, this.time, look)
      paintFloor(sheets.clean(i), camera, shape, i, world, this.time, look)
      sheets.put(ctx, i, shown)
    })
    if (t < 1) return
    this.flight = null
    this.camera = flight.to
    this.dirty = true
    flight.done()
  }

  /** Walls and floor never change while the camera stands still, so they are drawn once: the floor on one sheet, the walls on another */
  private bake(lens: Lens, shape: Shape, z: number) {
    paintGround(this.sheets.clean(0), lens, shape, z)
    const over = this.sheets.clean(1)
    paintFaces(over, lens, shape, z)
    paintTops(over, lens, shape, z)
    this.baked = true
  }

  private draw(seconds: number) {
    const { ctx, session, size, sheets, camera } = this
    const shape = this.o.shapes[this.hud.floor]!
    const z = this.hud.floor * GAP
    const lens = new Lens(camera)
    if (!this.baked) this.bake(lens, shape, z)
    const [before, now, share] = session.view(this.owed)
    const people = this.between(before, now, share, seconds)

    ctx.fillStyle = tone.ink
    ctx.fillRect(0, 0, size.width, size.height)
    sheets.put(ctx, 0, 1)
    paintMarks(ctx, lens, shape, z, now, this.time)
    for (const { body, guard } of people) if (guard) paintCone(ctx, lens, shape, z, now, { ...guard, ...body })
    this.drawPaths(lens, z, now)
    for (const { body, guard, look, angle } of people) {
      if (guard) paintGuard(ctx, lens, z, { ...guard, ...body }, angle)
      else paintPerson(ctx, lens, z, body, angle, look)
    }
    paintDoors(ctx, lens, shape, z, now)
    sheets.put(ctx, 1, 1)
    paintWheel(ctx, lens, shape, z, now.tick + share)
    paintDials(ctx, lens, shape, z, now)
    this.drawSigns(lens, z, people, now)
    if (this.tape) {
      const end = Math.max(12, now.tick / RATE + 1, ...session.takes.map((take) => (take.from + take.inputs.length) / RATE + 1))
      this.span += (end - this.span) * Math.min(1, seconds * 8 || 1)
      paintTape(ctx, this.tape, session, now.tick + share - 1, this.span)
    }
    this.drawNegative(lens, z, people.at(-1)!.body, seconds)
    this.drawStick()
  }

  /** Everybody's position between two ticks, and which way they face, turned smoothly */
  private between(a: World, b: World, share: number, seconds: number) {
    const mix = <T extends Body>(from: T | undefined, to: T): Body => {
      const p = from ?? to
      return { x: p.x + (to.x - p.x) * share, y: p.y + (to.y - p.y) * share, fx: to.fx, fy: to.fy, walked: p.walked + (to.walked - p.walked) * share }
    }
    const face = (key: string, body: Body) => {
      const goal = Math.atan2(body.fy, body.fx)
      const last = this.angles.get(key) ?? goal
      const turn = Math.atan2(Math.sin(goal - last), Math.cos(goal - last))
      const next = last + turn * Math.min(1, seconds * 16)
      this.angles.set(key, next)
      return next
    }
    const list = b.guards.map((guard, i) => {
      const body = mix(a.guards[i], guard)
      return { body, guard: guard as World['guards'][number] | null, look: 'player' as 'player' | 'echo' | 'lost', angle: Math.atan2(guard.fy, guard.fx), number: 0 }
    })
    b.echoes.forEach((echo, i) => {
      if (echo.gone) return
      const body = mix(a.echoes[i], echo)
      list.push({ body, guard: null, look: echo.lost ? 'lost' : 'echo', angle: face(`echo${i}`, body), number: i + 1 })
    })
    const body = mix(a.player, b.player)
    list.push({ body, guard: null, look: 'player', angle: face('player', body), number: 0 })
    return list
  }

  /** What is still to come of each echo, and what has been recorded so far */
  private drawPaths(lens: Lens, z: number, now: World) {
    const { ctx, session } = this
    const along = (path: ArrayLike<number>, from: number, to: number) => {
      ctx.beginPath()
      for (let i = from; i < to; i += 4) {
        lens.at(path[i * 2]!, path[i * 2 + 1]!, z)
        ctx.lineTo(lens.px, lens.py)
      }
      if (to > 0) {
        lens.at(path[to * 2 - 2]!, path[to * 2 - 1]!, z)
        ctx.lineTo(lens.px, lens.py)
      }
      ctx.stroke()
    }
    const end = () => {
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(lens.px, lens.py, 0.16 * lens.scale, 0, 7)
      ctx.stroke()
    }
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.lineWidth = line(lens, 2)
    if (session.phase === 'done') {
      // The whole solution, everybody's way drawn at once
      const k = this.o.still ? 1 : clamp((this.time - this.clearedAt) / 1.4)
      ctx.strokeStyle = tone.ash
      for (const take of session.takes) along(take.path, 0, Math.round(k * take.inputs.length))
      ctx.strokeStyle = tone.white
      ctx.lineWidth = line(lens, 3.5)
      along(session.way, 0, Math.round((k * session.way.length) / 2))
    } else {
      ctx.strokeStyle = 'rgba(245,245,245,0.6)'
      now.echoes.forEach((echo, i) => {
        const take = session.takes[i]
        if (!take || echo.gone || echo.cursor >= take.inputs.length) return
        ctx.setLineDash([0.5, 0.22 * lens.scale])
        along(take.path, echo.cursor, take.inputs.length)
        end()
      })
      if (session.recording) {
        ctx.setLineDash([])
        ctx.strokeStyle = tone.soft
        along(session.recording.path, 0, session.recording.path.length / 2)
      }
    }
    ctx.setLineDash([])
    ctx.lineCap = 'butt'
  }

  /** Rings and numbers above the walls: they matter more than the building */
  private drawSigns(lens: Lens, z: number, people: ReturnType<Game['between']>, now: World) {
    const { ctx, session } = this
    const ring = (body: Body, radius: number, share: number, weight: number, colour: string) => {
      lens.at(body.x, body.y, z + 0.3)
      ctx.beginPath()
      ctx.arc(lens.px, lens.py, radius * lens.scale, -PLAN, -PLAN + share * 2 * Math.PI)
      ctx.strokeStyle = colour
      ctx.lineWidth = line(lens, weight)
      ctx.stroke()
    }
    const player = people.at(-1)!.body
    const sure = Math.max(0, ...now.guards.map((guard) => guard.alarm)) / ALARM
    if (session.recording) {
      const left = 1 - session.recording.inputs.length / session.tape
      ring(player, 0.62, 1, 5, 'rgba(8,8,8,0.6)')
      ring(player, 0.62, left, 3, tone.soft)
    } else if (session.phase === 'ready') ring(player, 0.62 + 0.05 * Math.sin(this.time * 4), 1, 1.5, tone.ash)
    if (sure > 0) {
      ring(player, 0.86, 1, 7, 'rgba(8,8,8,0.7)')
      ring(player, 0.86, Math.min(1, sure), 5, tone.white)
    }
    const size = Math.max(11, 0.4 * lens.camera.zoom)
    ctx.font = `650 ${size}px Archivo, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const sign = (body: Body, text: string, solid: boolean) => {
      lens.at(body.x, body.y, z + 0.5)
      const [x, y] = [lens.px, lens.py - 0.74 * lens.scale]
      const r = size * 0.72
      ctx.fillStyle = solid ? tone.white : tone.ink
      ctx.strokeStyle = solid ? tone.ink : tone.soft
      ctx.lineWidth = line(lens, 1.5)
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 7)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = solid ? tone.ink : tone.soft
      ctx.fillText(text, x, y + size * 0.05)
    }
    for (const { body, guard, look, number } of people) {
      if (guard && (guard.alarm > 0 || guard.mode === 'chase')) sign(body, '!', true)
      else if (guard && guard.mode === 'search') sign(body, '?', false)
      else if (number) sign(body, look === 'lost' ? '?' : String(number), false)
    }
  }

  /** While recording, the drawing is its own negative. It spreads from the player and draws back into them */
  private drawNegative(lens: Lens, z: number, player: Body, seconds: number) {
    const { ctx, size } = this
    const goal = this.session.recording ? 1 : 0
    if (goal !== this.wipe) {
      lens.at(player.x, player.y, z)
      this.wipeAt = { x: lens.px, y: lens.py }
      const by = this.o.still ? 1 : seconds / 0.42
      this.wipe = goal ? Math.min(1, this.wipe + by) : Math.max(0, this.wipe - by)
    }
    if (this.wipe <= 0) return
    ctx.globalCompositeOperation = 'difference'
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    if (this.wipe >= 1) ctx.rect(0, 0, size.width, size.height)
    else ctx.arc(this.wipeAt.x, this.wipeAt.y, smooth(this.wipe) * Math.hypot(size.width, size.height), 0, 7)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawStick() {
    const { stick } = this.input
    if (!stick || !this.input.touch) return
    const { ctx } = this
    ctx.strokeStyle = 'rgba(115,115,115,0.9)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(stick.x, stick.y, 46, 0, 7)
    ctx.stroke()
    ctx.fillStyle = 'rgba(115,115,115,0.75)'
    ctx.beginPath()
    ctx.arc(stick.x + stick.dx, stick.y + stick.dy, 19, 0, 7)
    ctx.fill()
  }
}
