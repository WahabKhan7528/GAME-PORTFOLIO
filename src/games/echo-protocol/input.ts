import { HEADINGS, STILL, towards } from './sim/world'

export type Button = 'record' | 'again' | 'erase' | 'pause' | 'sound'

const keys: Record<string, readonly [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
}
const buttons: Record<string, Button> = { Space: 'record', KeyR: 'again', KeyZ: 'erase', Backspace: 'erase', Escape: 'pause', KeyP: 'pause', KeyM: 'sound' }
/** These would scroll the page behind the game */
const scrolling = new Set(['Space', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'])

/** Pixels before a drag counts, and how far the thumb gets from the middle before the middle follows */
const DEAD = 9
const REACH = 46

/** Keys, and dragging anywhere on the plan with a finger or the mouse. Both end up as one of 32 directions */
export class Input {
  /** The stick under the finger, for drawing: where it began and where it is */
  stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null
  touch: boolean
  private held = new Set<string>()
  private stop = new AbortController()
  private readonly press: (button: Button) => void
  private readonly onMode: () => void

  constructor(surface: HTMLElement, press: (button: Button) => void, onMode: () => void) {
    this.press = press
    this.onMode = onMode
    this.touch = matchMedia('(pointer: coarse)').matches
    const { signal } = this.stop
    addEventListener('keydown', this.down, { signal })
    addEventListener('keyup', (e) => this.held.delete(e.code), { signal })
    addEventListener('blur', () => this.release(), { signal })
    surface.addEventListener('pointerdown', this.grab, { signal })
    surface.addEventListener('pointermove', this.drag, { signal })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) surface.addEventListener(type, (e) => void (this.stick?.id === e.pointerId && (this.stick = null)), { signal })
    // Neither the page nor the browser may move under the game
    surface.addEventListener('touchmove', (e) => e.preventDefault(), { signal, passive: false })
    surface.addEventListener('wheel', (e) => e.preventDefault(), { signal, passive: false })
    surface.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  }

  release() {
    this.held.clear()
    this.stick = null
  }
  destroy() {
    this.stop.abort()
  }

  /** Direction on the plan for a camera that is turned by `turn` */
  heading(turn: number): number {
    let [x, y] = [0, 0]
    if (this.stick) {
      const { dx, dy } = this.stick
      if (Math.hypot(dx, dy) < DEAD) return STILL
      ;[x, y] = [dx, dy]
    } else {
      for (const code of this.held) {
        x += keys[code]![0]
        y += keys[code]![1]
      }
      ;[x, y] = [Math.sign(x), Math.sign(y)]
      if (!x && !y) return STILL
    }
    return (towards(x, y) - Math.round((turn / (2 * Math.PI)) * HEADINGS) + HEADINGS) % HEADINGS
  }

  private mode(touch: boolean) {
    if (this.touch === touch) return
    this.touch = touch
    this.onMode()
  }

  private down = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    // Buttons and links on top of the game keep their own keys
    const own = event.target instanceof Element && event.target.closest('button, a, [role="dialog"]')
    if (own && (event.code === 'Space' || event.code === 'Enter')) return
    if (scrolling.has(event.code)) event.preventDefault()
    if (keys[event.code]) {
      this.held.add(event.code)
      this.mode(false)
      return
    }
    const button = buttons[event.code]
    if (!button || event.repeat) return
    this.mode(false)
    this.press(button)
  }

  private grab = (event: PointerEvent) => {
    if (this.stick || event.button > 0) return
    const surface = event.currentTarget as HTMLElement
    surface.setPointerCapture(event.pointerId)
    this.stick = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 }
    if (event.pointerType !== 'mouse') this.mode(true)
  }

  private drag = (event: PointerEvent) => {
    const { stick } = this
    if (!stick || stick.id !== event.pointerId) return
    stick.dx = event.clientX - stick.x
    stick.dy = event.clientY - stick.y
    const far = Math.hypot(stick.dx, stick.dy)
    if (far <= REACH) return
    const k = REACH / far
    stick.x += stick.dx * (1 - k)
    stick.y += stick.dy * (1 - k)
    stick.dx *= k
    stick.dy *= k
  }
}
