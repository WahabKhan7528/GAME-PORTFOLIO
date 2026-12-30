import { type RefObject, useEffect, useRef, useState } from 'react'
import { goTo, setScrollLocked, setWayHome } from '@/animations/clock'
import { gsap, pageChanged, ScrollTrigger, useGSAP } from '@/animations/motion'
import { DrawingTitle } from '@/components/shared/DrawingTitle'
import { about, site } from '@/config/site'
import { useApp } from '@/stores/app'
import { director, frameFor } from '@/three/stage/director'
import { project } from '@/three/stage/rooms'
import styles from './Closing.module.css'

const words = site.closing.split(' ')
/** How much of the footer has come up when each storey goes dark, from the lowest to the control room */
const cues = [0.3, 0.45, 0.62, 0.78, 0.93]
/** Middle of each storey in the model, in metres */
const levels = [-6.4, 1.2, 4.9, 9, 14.2]
/** A word that is still waiting for its light */
const DIM = 0.13

/** Which storeys are lit although their time is over, and whether they take the light back from their words */
interface Call {
  storeys: readonly number[]
  taking: boolean
}
const everything: Call = { storeys: [0, 1, 2, 3, 4], taking: false }

/**
 * The hero at night. Storey by storey the light leaves the building and goes into the sentence, until one window is left. Going back to the
 * top switches everything on again, and because it is the same picture from the same place, the page is then simply at its beginning.
 */
export default function Closing() {
  const root = useRef<HTMLDivElement>(null)
  const still = useApp((s) => s.motion) === 'reduced'
  const live = useApp((s) => s.load === 'ready')
  const off = useApp((s) => s.load === 'failed')
  const [copied, setCopied] = useState(false)
  /** Set by the choreography below, so that links and words can ask for light */
  const call = useRef<(call: Call | null) => void>(() => {})

  // This chunk arrives after the page was measured
  useEffect(pageChanged, [])

  useGSAP(
    () => {
      const { night } = director
      const spans = gsap.utils.toArray<HTMLElement>('[data-word]')
      const marks = gsap.utils.toArray<HTMLElement>('[data-level]')
      const out = words.map(() => still)
      let called: Call | null = null
      let leaving = false
      const draw = () => void (director.dirty = true)

      const settle = (seconds = 0.3) => {
        if (leaving) return
        words.forEach((_, i) => {
          const asked = called?.storeys.includes(i) ?? false
          gsap.to(night.lights, { [i]: !out[i] || asked ? 1 : 0, duration: still ? 0 : seconds, ease: 'power2.in', overwrite: 'auto', onUpdate: draw, onComplete: draw })
          marks[i]!.dataset.on = String(!out[i] || asked)
          gsap.to(spans[i]!, { opacity: out[i] && !(asked && called!.taking) ? 1 : DIM, duration: still ? 0 : seconds, ease: 'power2.in', overwrite: true })
        })
      }
      call.current = (next) => {
        if (next?.taking && called?.taking && next.storeys[0] === called.storeys[0]) return
        called = next
        settle(0.18)
      }
      const reset = () => Object.assign(night, { lights: [1, 1, 1, 1, 1], last: 1, engine: 1, wake: 0 })

      if (still) {
        night.engine = 0
        settle()
        return reset
      }

      gsap.set(spans, { opacity: DIM })
      const rule = gsap.quickSetter('[data-rule]', 'scaleY')
      const follow = (self: ScrollTrigger) => {
        if (leaving) return
        const p = self.progress
        night.engine = 1 - gsap.utils.clamp(0, 1, (p - 0.35) / 0.5) ** 0.7
        const changed = cues.filter((cue, i) => out[i] !== (out[i] = p >= cue))
        if (changed.length) settle()
        rule(p)
      }
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top bottom',
        end: 'bottom bottom',
        onUpdate: follow,
        onRefresh: follow,
      })

      // Back to the beginning: the lights come on from the top down, the engine starts, the storm returns
      const home = () => {
        if (leaving || !live || director.scene !== 'night' || director.edge.contact > 0.35) return false
        leaving = true
        setScrollLocked(true)
        gsap.killTweensOf([night.lights, spans])
        const tl = gsap.timeline({
          onComplete: () => {
            setScrollLocked(false)
            goTo('top', true)
            leaving = false
            gsap.set('[data-leaves]', { clearProps: 'clipPath' })
            // The headline is raised again, as on the first visit
            gsap.from('#top [data-line]', { yPercent: 112, duration: 1.1, stagger: 0.09 })
            gsap.from('#top [data-late]', { clipPath: 'inset(0 0 100% 0)', y: 14, stagger: 0.07, delay: 0.35 })
          },
        })
        tl.to('[data-leaves]', { clipPath: 'inset(0 0 100% 0)', duration: 0.45, stagger: 0.04, ease: 'release' }, 0)
        for (const i of [4, 3, 2, 1, 0]) tl.to(night.lights, { [i]: 1, duration: 0.12, ease: 'none' }, 0.25 + (4 - i) * 0.13)
        tl.to(night, { engine: 1, duration: 0.8, ease: 'release' }, 0.55)
        tl.to(night, { wake: 1, duration: 1.2, ease: 'draft' }, 0.75)
        return true
      }
      setWayHome(home)

      return () => {
        setWayHome(null)
        call.current = () => {}
        reset()
      }
    },
    { scope: root, dependencies: [still, live], revertOnUpdate: true },
  )

  useLevels(root)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email!)
      setCopied(true)
    } catch {
      // Not allowed here: the address is on the page and can be selected
    }
  }
  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 2600)
    return () => clearTimeout(id)
  }, [copied])

  /** Light for as long as something is pointed at or has the focus */
  const light = (wanted: Call) => ({
    onPointerEnter: () => call.current(wanted),
    onPointerLeave: () => call.current(null),
    onFocus: () => call.current(wanted),
    onBlur: () => call.current(null),
  })

  /** A word or a level mark gives its light back. Only when the mouse moves: it may already lie there when the visitor arrives */
  const take = (i: number) => ({
    onPointerMove: () => call.current({ storeys: [i], taking: true }),
    onPointerLeave: () => call.current(null),
  })

  return (
    <div ref={root} className={`grid ${styles.closing}`}>
      <DrawingTitle of="contact" />
      {off && (
        <picture>
          <source srcSet="/images/night.avif" type="image/avif" />
          <img className={styles.still} src="/images/night.jpg" width="1700" height="1100" alt="" loading="lazy" />
        </picture>
      )}
      <div className={styles.levels} aria-hidden="true" data-leaves>
        <i data-rule />
        {about.story.map(({ level }, i) => (
          <span key={level} data-level data-on="true" {...take(i)}>
            {level}
          </span>
        ))}
      </div>
      <h2 id="contact-title" className={`t-display ${styles.words}`} data-leaves>
        {words.map((word, i) => (
          <span key={word}>
            <span data-word {...take(i)}>
              {word}
            </span>{' '}
          </span>
        ))}
      </h2>
      <div className={styles.contact} data-leaves>
        {site.email && (
          <p className={styles.write}>
            <a href={`mailto:${site.email}`} className={`ruled ${styles.email}`} {...light(everything)}>
              {site.email}
            </a>
            <button type="button" className={copied ? undefined : 'cut'} onClick={() => void copy()} data-copied={copied} {...light(everything)}>
              <span aria-live="polite">{copied ? 'Copied' : 'Copy address'}</span>
            </button>
          </p>
        )}
        <ul className={styles.links}>
          {site.links.map(({ label, href }, i) => (
            <li key={href}>
              <a href={href} {...light({ storeys: [Math.max(0, 3 - i)], taking: false })}>
                <span className="ruled">{label}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <p className={`t-label ${styles.end}`} data-leaves>
        {/* The year may have changed since the page was built */}
        <span className="muted" suppressHydrationWarning>
          © {new Date().getFullYear()} {site.name}
        </span>
        <a
          href="#top"
          className={styles.switch}
          onClick={(event) => {
            event.preventDefault()
            goTo('top', still, 'World')
          }}
        >
          <i />
          Back to the top
        </a>
      </p>
    </div>
  )
}

/** Puts the level marks at the height of their storeys. The camera of the stage is plain arithmetic, so the page can ask where a storey is on screen */
function useLevels(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const box = root.current!
    const marks = [...box.querySelectorAll<HTMLElement>('[data-level]')]
    const place = () => {
      const [width, height] = [document.documentElement.clientWidth, innerHeight]
      const { hero, shift } = frameFor(width, height)
      // The canvas is fixed to the screen. At the end of the page the lower edges of screen and footer are the same
      const above = box.offsetHeight - height
      marks.forEach((mark, i) => (mark.style.top = `${above + project({ pose: hero, shift }, [2, levels[i]!, 0], { width, height }).y}px`))
    }
    place()
    box.dataset.placed = ''
    const size = new ResizeObserver(place)
    size.observe(box)
    return () => size.disconnect()
  }, [root])
}
