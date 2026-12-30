import { gsap } from '@/animations/motion'
import { demo } from './demo'
import { paintFloor, pixelRatio, REST, Sheets, stackCamera } from './render/floor'
import { type Camera, Lens } from './render/lens'
import { paintGround, paintTops } from './render/paint'
import type { Shape } from './render/shape'
import { Session } from './sim/session'
import { createWorld } from './sim/world'
import { Walker } from './walker'

/** The picture in the Play section: the floors above each other, with somebody solving the first one */
export class Stack {
  camera: Camera
  /** Radians. Written by the scroll position */
  tilt = REST
  /** How bright each floor is, 0 to 1. The chosen one stands out */
  readonly light: number[]
  private readonly shapes: Shape[]
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D | null
  private readonly sheets: Sheets
  private readonly worlds
  private readonly still: boolean
  private session!: Session
  private walker!: Walker
  private size = { width: 0, height: 0 }
  /** The tilt the finished parts were drawn for. NaN when they have to be drawn again */
  private drawnTilt = NaN
  private drawnLight: number[] = []
  private rest = 0
  private owed = 0
  /** Whether the finished parts on the sheets fit the current tilt */
  private baked = false
  private running = false
  private drawnAt = 0

  constructor(canvas: HTMLCanvasElement, shapes: Shape[], still: boolean) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.shapes = shapes
    this.still = still
    this.light = shapes.map(() => 1)
    // One for each floor, and two for the parts of the first floor that stay the same while somebody walks on it
    this.sheets = new Sheets(shapes.length + 2)
    this.worlds = shapes.map(({ level }) => createWorld(level))
    this.camera = stackCamera({ x: 0, y: 0, width: 1, height: 1 }, REST, shapes.length)
    this.restart()
    // Without motion one telling moment is shown: the echo on its plate, the player in the open door
    if (still) for (let i = 0; i < 210; i++) this.session.step(this.walker.next())
  }

  resize(width: number, height: number) {
    if (!width || !height) return
    this.size = { width, height }
    const ratio = pixelRatio(width, height)
    this.canvas.width = Math.round(width * ratio)
    this.canvas.height = Math.round(height * ratio)
    this.ctx?.scale(ratio, ratio)
    this.sheets.size(width, height, ratio)
    this.drawnTilt = NaN
    this.baked = false
    this.camera = stackCamera({ x: 0, y: 0, width, height }, this.tilt, this.shapes.length)
    // Drawn when it is about to be seen, not while the visitor is still reading the section above
    if (this.running) this.draw(gsap.ticker.time)
  }

  /** Runs only while it can be seen */
  run(on: boolean) {
    if (on === this.running) return
    this.running = on
    if (on) gsap.ticker.add(this.frame)
    else gsap.ticker.remove(this.frame)
  }

  private restart() {
    this.session = new Session(this.shapes[0]!.level)
    this.walker = new Walker(this.session, demo)
    this.rest = 0
  }

  private frame = (time: number, delta: number) => {
    if (!this.still) {
      this.owed = Math.min(this.owed + delta * 0.06, 5)
      for (; this.owed >= 1; this.owed--) {
        this.session.step(this.walker.next())
        this.session.events.length = 0
        if (this.session.phase === 'done' && this.rest++ > 100) this.restart()
      }
    }
    // Half the frames are enough for a small picture that stands still
    const same = this.tilt === this.drawnTilt && this.light.every((light, i) => light === this.drawnLight[i])
    if (same && this.baked && (this.still || time - this.drawnAt < 0.03)) return
    this.drawnAt = time
    this.draw(time)
  }

  private draw(time: number) {
    const { ctx, size, shapes, sheets } = this
    if (!ctx || !size.width) return
    const moved = this.tilt !== this.drawnTilt
    this.camera = stackCamera({ x: 0, y: 0, ...size }, this.tilt, shapes.length)
    ctx.clearRect(0, 0, size.width, size.height)
    const world = this.session.view(this.owed)[1]
    if (moved && !this.still) {
      // The page is scrolling: straight onto the canvas, without the fine lines. They follow when it stands still
      shapes.forEach((shape, i) => paintFloor(ctx, this.camera, shape, i, i ? this.worlds[i]! : world, time, { quick: true, hatch: 0 }))
      this.drawnTilt = this.tilt
      this.baked = false
      return
    }
    const [under, over] = [shapes.length, shapes.length + 1]
    if (moved || !this.baked) {
      const lens = new Lens(this.camera)
      paintGround(sheets.clean(under), lens, shapes[0]!, 0)
      paintTops(sheets.clean(over), lens, shapes[0]!, 0, 0)
      for (let i = 1; i < shapes.length; i++) paintFloor(sheets.clean(i), this.camera, shapes[i]!, i, this.worlds[i]!, 0, { hatch: 0 })
      this.baked = true
    }
    const first = sheets.clean(0)
    paintFloor(first, this.camera, shapes[0]!, 0, world, this.still ? 0 : time, { layers: { under: () => sheets.put(first, under, 1), over: () => sheets.put(first, over, 1) } })
    this.drawnTilt = this.tilt
    this.drawnLight = [...this.light]
    shapes.forEach((_, i) => sheets.put(ctx, i, this.light[i]!))
  }
}
