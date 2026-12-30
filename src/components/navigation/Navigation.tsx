import { type FocusEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { goTo } from '@/animations/clock'
import { gsap, ScrollTrigger, useGSAP } from '@/animations/motion'
import { SectionLink } from '@/components/shared/SectionLink'
import { sections, site } from '@/config/site'
import { useApp } from '@/stores/app'
import { progress } from '@/stores/progress'
import type { SectionId } from '@/types/content'
import { Gear } from './Gear'
import styles from './Navigation.module.css'
import { floors, Tower } from './Tower'

/**
 * landing   three pieces joined by a rod
 * docked    gear and menu locked together, action stowed: while reading down the page
 * extended  the action slides out again when the visitor scrolls back up
 * open      the menu piece unfolds into a panel
 * game      one piece with one job: leaving the game
 */
type Mode = 'landing' | 'docked' | 'extended' | 'open' | 'game'

/** Left edges and sizes in pixels, measured from the middle of the screen */
interface Shape {
  gear: number
  core: number
  width: number
  height: number
  action: number
  /** 1 out, 0 stowed behind the menu piece */
  out: number
  /** Corner radius where gear and menu meet: round when apart, flat when docked */
  seam: number
  rod: number
}

const PIECE = 48
const ROUND = 14

export function Navigation() {
  const section = useApp((s) => s.section)
  const motion = useApp((s) => s.motion)
  const gameActive = useApp((s) => s.gameActive)
  const setMotion = useApp((s) => s.setMotion)
  const [travel, setTravel] = useState<'landing' | 'docked' | 'extended'>('landing')
  const [open, setOpen] = useState(false)
  const mode: Mode = gameActive ? 'game' : open ? 'open' : travel
  const current = sections.find((s) => s.id === section) ?? sections[0]!
  const label = mode === 'game' ? 'Leave game' : mode === 'landing' || mode === 'open' ? 'Menu' : current.label
  const still = motion === 'reduced'

  const root = useRef<HTMLElement>(null)
  const rig = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const ruler = useRef<HTMLSpanElement>(null)
  const shape = useRef<Shape | null>(null)
  const shown = useRef({ label: '', front: 0 })
  /** The menu piece's full size and direction, read once per change and never while something is moving */
  const full = useRef({ width: 0, height: 0, up: false })
  const pieces = useRef<Record<'core' | 'face' | 'row' | 'puck' | 'action' | 'rod', HTMLElement> | null>(null)
  const opened = useRef(0)

  /** Where every piece belongs in a given mode */
  const plan = useCallback((to: Mode, text: string, action: string): Shape => {
    const measure = (t: string) => {
      ruler.current!.textContent = t
      return Math.ceil(ruler.current!.getBoundingClientRect().width)
    }
    const box = rig.current!
    const find = (name: string) => box.querySelector<HTMLElement>(`[data-${name}]`)!
    pieces.current ??= { core: find('core'), face: find('face'), row: find('row'), puck: find('puck'), action: find('action'), rod: find('rod') }
    full.current = { width: pieces.current.core.offsetWidth, height: pieces.current.core.offsetHeight, up: getComputedStyle(box).getPropertyValue('--up').trim() === '1' }
    const screen = document.documentElement.clientWidth
    if (to === 'open') {
      const width = Math.min(screen - 16, 640)
      const { height } = full.current
      return { gear: -width / 2, core: -width / 2, width, height, action: width / 2 - 60, out: 0, seam: ROUND, rod: 0 }
    }
    const width = 16 + 14 + measure(text) + (to === 'game' ? 18 : 14 + 18 + 18)
    const button = measure(action) + 40
    const out = to === 'landing' || to === 'extended' ? 1 : 0
    const gap = out ? 8 : 0
    const total = PIECE + gap + width + (out ? gap + button : 0)
    const gear = -total / 2
    const core = gear + PIECE + gap
    return { gear, core, width, height: PIECE, action: core + width + (out ? gap : -button), out, seam: out ? ROUND : 3, rod: out }
  }, [])

  /** Draws a shape. Only transforms, clipping and corner radii change, so the page is never laid out again. */
  const draw = useCallback(() => {
    const s = shape.current
    const to = pieces.current
    if (!s || !to) return
    root.current!.dataset.ready = ''
    const { width, height, up } = full.current
    const left = s.core + width / 2
    const right = width - left - s.width
    const rest = height - s.height
    const cut = (n: number) => `inset(${(up ? rest : 0) + n}px ${right + n}px ${(up ? 0 : rest) + n}px ${left + n}px round ${s.seam}px ${ROUND}px ${ROUND}px ${s.seam}px)`
    to.core.style.clipPath = cut(0)
    to.face.style.clipPath = cut(1)
    to.row.style.transform = `translateX(${left}px)`
    to.row.style.width = `${s.width}px`
    to.puck.style.transform = `translateX(${s.gear}px)`
    to.puck.style.borderRadius = `${ROUND}px ${s.seam}px ${s.seam}px ${ROUND}px`
    to.action.style.transform = `translateX(${s.action}px)`
    to.action.style.clipPath = `inset(0 0 0 ${(1 - s.out) * 100}%)`
    to.rod.style.transform = `translateX(${s.gear + 24}px) scaleX(${Math.max(0, (s.action - s.gear) * s.rod)})`
  }, [])

  // Morph whenever the mode or the text changes
  useLayoutEffect(() => {
    const target = plan(mode, label, current.action.label)
    if (!shape.current) {
      // First appearance: the gear alone, then the other pieces come out of it
      shape.current = still ? target : { ...target, gear: -PIECE / 2, core: -PIECE / 2, width: PIECE, action: -PIECE / 2, out: 0, seam: 3, rod: 0 }
    }
    if (still) {
      Object.assign(shape.current, target)
      draw()
      return
    }
    const wide = mode === 'open'
    const tween = gsap.to(shape.current, { ...target, duration: wide ? 0.62 : 0.52, ease: 'dock', overwrite: true, onUpdate: draw })
    draw()
    return () => void tween.kill()
  }, [mode, label, current, still, plan, draw])

  // Text changes roll in the direction of travel
  useLayoutEffect(() => {
    const spans = rig.current!.querySelectorAll<HTMLElement>('[data-label]')
    const state = shown.current
    if (state.label === label) return
    const before = sections.findIndex((s) => s.label === state.label)
    const after = sections.findIndex((s) => s.label === label)
    const down = after >= before ? 1 : -1
    const leaving = spans[state.front]!
    state.front = 1 - state.front
    const entering = spans[state.front]!
    entering.textContent = label
    const first = state.label === ''
    state.label = label
    if (first || still) {
      leaving.textContent = ''
      gsap.set(leaving, { yPercent: -110 })
      gsap.set(entering, { yPercent: 0 })
      return
    }
    // Emptied afterwards, or the button would still contain the old word for screen readers and voice control
    gsap.fromTo(leaving, { yPercent: 0 }, { yPercent: -110 * down, duration: 0.4, ease: 'slide', overwrite: true, onComplete: () => void (leaving.textContent = '') })
    gsap.fromTo(entering, { yPercent: 110 * down }, { yPercent: 0, duration: 0.4, ease: 'slide', overwrite: true })
  }, [label, still])

  // Fonts and window size change the measurements
  useEffect(() => {
    const settle = () => {
      if (!shape.current) return
      gsap.killTweensOf(shape.current)
      Object.assign(shape.current, plan(mode, label, current.action.label))
      draw()
    }
    addEventListener('resize', settle)
    void document.fonts.ready.then(settle)
    return () => removeEventListener('resize', settle)
  }, [mode, label, current, plan, draw])

  // Scrolling: the gear turns, the gauge follows, and direction decides between docked and extended
  useGSAP(
    () => {
      const gear = root.current!.querySelector('[data-gear]')
      const turn = still ? null : gsap.quickTo(gear, 'rotation', { duration: 0.6, ease: 'power3.out' })
      const car = gsap.quickSetter(root.current!.querySelector('[data-gauge]')!, 'y', 'px')
      let mark = 0
      let tooth = 0
      let floor = 0
      const follow = (self: ScrollTrigger) => {
        const y = self.scroll()
        // One tooth at a time, like the wheel it is taken from
        const nextTooth = Math.round(y / 60)
        if (nextTooth !== tooth) turn?.((tooth = nextTooth) * 20)
        // Whole pixels only: fourteen small repaints for the entire page
        const nextFloor = Math.round(self.progress * 14)
        if (nextFloor !== floor) car((floor = nextFloor))
        if (y < innerHeight * 0.3) {
          mark = y
          setTravel('landing')
        } else if (Math.abs(y - mark) > 48) {
          setTravel(y > mark ? 'docked' : 'extended')
          mark = y
        }
        if (Math.abs(y - opened.current) > 90) setOpen(false)
      }
      // Also at the start: the page can be read and scrolled before this code has arrived
      const trigger = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: follow, onRefresh: follow })
      return () => trigger.kill()
    },
    { scope: root, dependencies: [still], revertOnUpdate: true },
  )

  // While the world loads, a ring closes around the gear
  useEffect(() => {
    const ring = root.current!.querySelector<SVGCircleElement>('[data-ring]')!
    const stop = progress.listen((share) => {
      ring.style.strokeDashoffset = String(1 - share)
      if (share === 1) gsap.to(ring, { opacity: 0, duration: 0.8, delay: 0.6, ease: 'none' })
    })
    const off = useApp.subscribe((s) => s.load === 'failed' && gsap.set(ring, { opacity: 0 }))
    return () => {
      stop()
      off()
    }
  }, [])

  // What the open panel shows: floors slide out of the shaft, the tower is drawn, the lift goes to this section
  useGSAP(
    (_, contextSafe) => {
      if (!open) return
      gsap.set('[data-lift]', { y: floors[section] })
      if (still) return
      // After the click has been answered: the panel is still as small as the button, so nothing of this can be seen yet
      const start = contextSafe!(() => {
        gsap.from('[data-item] > a > *', { yPercent: 120, duration: 0.55, stagger: 0.022, delay: 0.05, ease: 'dock' })
        gsap.fromTo('[data-tower] path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.8, stagger: 0.03, delay: 0.07, ease: 'draft' })
        gsap.from('[data-lift]', { y: floors.contact, duration: 0.9, delay: 0.12, ease: 'slide' })
      })
      const timer = setTimeout(start, 30)
      return () => clearTimeout(timer)
    },
    { scope: root, dependencies: [open, still] },
  )

  const visit = (id: SectionId) => gsap.to(root.current!.querySelector('[data-lift]'), { y: floors[id], duration: still ? 0 : 0.5, ease: 'slide', overwrite: true })

  const close = useCallback((focus = false) => {
    setOpen(false)
    if (focus) toggle.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    opened.current = scrollY
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close(true)
    const outside = (e: PointerEvent) => !rig.current!.contains(e.target as Node) && close()
    addEventListener('keydown', key)
    addEventListener('pointerdown', outside)
    return () => {
      removeEventListener('keydown', key)
      removeEventListener('pointerdown', outside)
    }
  }, [open, close])

  const press = () => {
    if (mode === 'game') useApp.getState().setGameActive(false)
    else setOpen(!open)
  }

  // The object leans towards the pointer, which shows that its pieces have depth
  const lean = (e: React.PointerEvent) => {
    if (still || e.pointerType !== 'mouse' || open) return
    const box = rig.current!.getBoundingClientRect()
    gsap.to(rig.current, { rotationY: ((e.clientX - box.left) / box.width - 0.5) * 9, rotationX: -((e.clientY - box.top) / PIECE - 0.5) * 10, duration: 0.5, ease: 'power2.out', overwrite: 'auto' })
  }
  const settle = () => void gsap.to(rig.current, { rotationY: 0, rotationX: 0, duration: 0.7, ease: 'power2.out', overwrite: 'auto' })

  const leave = (e: FocusEvent) => {
    if (open && e.relatedTarget && !rig.current!.contains(e.relatedTarget as Node)) close()
  }

  return (
    <header ref={root} className={styles.nav} data-mode={mode}>
      <nav aria-label="Main" onBlur={leave}>
        <div ref={rig} className={styles.rig} onPointerMove={lean} onPointerLeave={settle}>
          <i className={styles.rod} data-rod />
          <a
            href="#top"
            className={styles.puck}
            data-puck
            aria-label={`${site.name}, back to the top`}
            onClick={(e) => {
              e.preventDefault()
              close()
              goTo('top', still, sections[0]!.label)
            }}
          >
            <Gear className={styles.gear} />
            <svg className={styles.ring} viewBox="0 0 48 48" aria-hidden="true">
              <circle data-ring cx="24" cy="24" r="20.5" pathLength="1" />
            </svg>
          </a>

          <div className={styles.core} data-core>
            <div className={styles.face} data-face>
              <button
                ref={toggle}
                type="button"
                className={styles.row}
                data-row
                onClick={press}
                aria-expanded={mode === 'game' ? undefined : open}
                aria-controls={mode === 'game' ? undefined : 'menu'}
                aria-label={mode === 'game' ? 'Leave game' : open ? 'Close menu' : `Menu, now at ${current.label}`}
              >
                <span className={styles.gauge}>
                  <i data-gauge />
                </span>
                <span className={styles.label}>
                  <span data-label />
                  <span data-label />
                </span>
                <span className={styles.latch}>
                  <i />
                  <i />
                </span>
              </button>

              <div id="menu" className={styles.panel} inert={!open}>
                <ul className={styles.list} onPointerLeave={() => void visit(section)}>
                  {sections.map(({ id, label: name, note }) => (
                    <li key={id} data-item>
                      <SectionLink
                        to={id}
                        aria-current={section === id ? 'location' : undefined}
                        onClick={() => close()}
                        onPointerEnter={() => void visit(id)}
                        onFocus={() => void visit(id)}
                      >
                        <span className={styles.name}>{name}</span>
                        <span className={styles.note}>{note}</span>
                      </SectionLink>
                    </li>
                  ))}
                </ul>
                <Tower className={styles.tower} />
                <p className={styles.foot}>
                  <button type="button" role="switch" aria-checked={motion === 'full'} onClick={() => setMotion(still ? 'full' : 'reduced')}>
                    Motion <span>{still ? 'off' : 'on'}</span>
                  </button>
                  {site.email && <a href={`mailto:${site.email}`}>Email me</a>}
                </p>
              </div>
            </div>
          </div>

          <SectionLink to={current.action.to} className={styles.action} data-action tabIndex={mode === 'landing' || mode === 'extended' ? 0 : -1} aria-hidden={mode !== 'landing' && mode !== 'extended'}>
            {current.action.label}
          </SectionLink>
        </div>
        <span ref={ruler} className={styles.ruler} aria-hidden="true" />
      </nav>
    </header>
  )
}
