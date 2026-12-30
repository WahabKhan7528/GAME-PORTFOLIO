import { useEffect, useRef, useState } from 'react'
import { goTo } from '@/animations/clock'
import { gsap, pageChanged, ScrollTrigger, useGSAP } from '@/animations/motion'
import { DrawingTitle } from '@/components/shared/DrawingTitle'
import { projects, statusLabel } from '@/config/projects'
import { useApp } from '@/stores/app'
import { director } from '@/three/stage/director'
import { lineSteps } from '@/utils/lines'
import type { Project } from '@/types/content'
import styles from './Archive.module.css'
import { CaseStudy } from './CaseStudy'
import { Entry } from './Entry'

const tall = '(max-aspect-ratio: 23/20)'

/**
 * The building cut open. A plane slides through the drawing, then the camera flies into one room after another; each room's
 * front edge lands exactly around the preview of its game. The page scrolls normally, nothing is pinned to the scroll wheel.
 */
export default function Archive() {
  const root = useRef<HTMLDivElement>(null)
  const still = useApp((s) => s.motion) === 'reduced'
  const off = useApp((s) => s.load === 'failed')
  const [reading, setReading] = useState<{ project: Project; from: DOMRect; button: HTMLElement } | null>(null)

  useGSAP(
    () => {
      const entries = gsap.utils.toArray<HTMLElement>('[data-entry]')
      const openings = projects.map((project) => ({ x: 0, y: 0, width: 1600, height: 900, arrival: 0, lit: 1, picture: (project.cover ?? project.video?.poster ?? project.screenshots?.[0])?.src ?? null }))
      director.openings = openings

      // Measured when the layout changes, never while drawing
      let places: { x: number; top: number; bottom: number; stick: number; width: number; height: number }[] = []
      let screen = 1
      let sheets = false
      const measure = () => {
        screen = innerHeight
        sheets = matchMedia(tall).matches
        places = entries.map((entry) => {
          const room = entry.querySelector<HTMLElement>('[data-room]')!
          const outer = entry.getBoundingClientRect()
          const inner = room.getBoundingClientRect()
          const sticks = getComputedStyle(room).position === 'sticky'
          return {
            x: inner.left,
            // A sticky room may be anywhere, so its natural place is worked out from the entry
            top: scrollY + (sticks ? outer.top + parseFloat(getComputedStyle(entry).paddingTop) : inner.top),
            bottom: scrollY + outer.bottom - (sticks ? parseFloat(getComputedStyle(room).marginBottom) : 0),
            stick: sticks ? parseFloat(getComputedStyle(room).top) : -Infinity,
            width: inner.width,
            height: inner.height,
          }
        })
      }
      const place = (scroll: number) => {
        const [from, to] = sheets ? [1.15, 0.5] : [1.3, 0.8]
        places.forEach(({ x, top, bottom, stick, width, height }, i) => {
          const y = Math.min(Math.max(top - scroll, stick), bottom - scroll - height)
          const t = gsap.utils.clamp(0, 1, (from - (top - scroll + height / 2) / screen) / (from - to))
          Object.assign(openings[i]!, { x, y, width, height, arrival: still ? 0 : t * t * (3 - 2 * t) })
          const open = still || t > 0.97
          if (entries[i]!.dataset.open !== String(open)) entries[i]!.dataset.open = String(open)
        })
        director.dirty = true
      }
      const follow = (self: ScrollTrigger) => place(self.scroll())
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top bottom',
        end: 'bottom top',
        onRefresh: (self) => {
          measure()
          follow(self)
        },
        onUpdate: follow,
      })

      if (still) director.cut = 1
      else {
        // The heading is cut along its middle like the building behind it, and its halves slide together
        const heading = root.current!.querySelector<HTMLElement>('[data-heading]')!
        const lead = heading.nextElementSibling as HTMLElement
        const tl = gsap.timeline({ defaults: { ease: 'slide' }, scrollTrigger: { trigger: heading, start: 'top 84%', toggleActions: 'play none none reverse' } })
        tl.fromTo(heading.firstElementChild, { clipPath: 'inset(-0.1em 100% 46% -1em)', xPercent: -10 }, { clipPath: 'inset(-0.1em -1em 46% -1em)', xPercent: 0, duration: 0.75 }, 0)
        tl.fromTo(heading.lastElementChild, { clipPath: 'inset(53.4% -1em -0.2em 100%)', xPercent: 10 }, { clipPath: 'inset(53.4% -1em -0.2em -1em)', xPercent: 0, duration: 0.75 }, 0)
        tl.fromTo(lead, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.45, ease: lineSteps(lead) }, 0.25)
        gsap.fromTo(
          director,
          { cut: 0 },
          { cut: 1, ease: 'slide', onUpdate: () => void (director.dirty = true), scrollTrigger: { trigger: root.current, start: 'top 30%', end: () => `top -${innerHeight * 0.72}`, scrub: 0.5, invalidateOnRefresh: true } },
        )
      }
      return () => {
        director.openings = []
        director.cut = 0
      }
    },
    { scope: root, dependencies: [still], revertOnUpdate: true },
  )

  // The chunk arrives after the page was measured, and everything below has moved; without 3D the section is shorter. Outside of useGSAP, whose scope would
  // keep other sections from finding their own triggers
  useEffect(pageChanged, [still, off])

  // The pointer pushes the plane a little in or out, never so far that the rooms close again
  useGSAP(
    () => {
      if (still || !matchMedia('(hover: hover) and (pointer: fine)').matches) return
      const intro = root.current!.querySelector<HTMLElement>('[data-intro]')!
      const push = gsap.quickTo(director, 'nudge', { duration: 0.8, ease: 'power3.out', onUpdate: () => void (director.dirty = true) })
      const move = (e: PointerEvent) => void push((0.5 - e.clientX / innerWidth) * 0.22 * director.cut)
      const leave = () => void push(0)
      intro.addEventListener('pointermove', move, { passive: true })
      intro.addEventListener('pointerleave', leave)
      return () => {
        intro.removeEventListener('pointermove', move)
        intro.removeEventListener('pointerleave', leave)
        director.nudge = 0
      }
    },
    { scope: root, dependencies: [still], revertOnUpdate: true },
  )

  /** Puts the visitor into one room and dims the others while its name is pointed at */
  const point = (at: number | null) => {
    director.guest = at ?? 0
    director.openings.forEach((opening, i) => {
      gsap.to(opening, { lit: at === null || at === i ? 1 : 0.18, duration: still ? 0 : 0.35, ease: 'none', overwrite: true, onUpdate: () => void (director.dirty = true) })
    })
  }

  return (
    <div ref={root} className={styles.archive}>
      <DrawingTitle of="projects" />
      <header className={styles.intro} data-intro>
        <div className={`grid ${styles.panel}`}>
          <div className={styles.words}>
            <div className={styles.heading}>
              <h2 id="projects-title" className={`t-title ${styles.halves}`} data-heading>
                <span>Projects</span>
                {!still && <span aria-hidden="true">Projects</span>}
              </h2>
              <p className="t-lead">Cut the building open, and every room is a game I have made or am making.</p>
            </div>
            {projects.length > 1 && (
              <ul className={styles.directory} onPointerLeave={() => point(null)}>
                {projects.map(({ id, title, status }, i) => (
                  <li key={id}>
                    <a
                      href={`#project-${id}`}
                      onPointerEnter={() => point(i)}
                      onFocus={() => point(i)}
                      onBlur={() => point(null)}
                      onClick={(event) => {
                        event.preventDefault()
                        goTo(`project-${id}`, still)
                      }}
                    >
                      {title}
                    </a>
                    <span className="t-label muted">{statusLabel[status]}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <img className={styles.still} src="/images/draft-wide.webp" width="1152" height="1200" alt="" loading="lazy" />
        </div>
      </header>
      <ol>
        {projects.map((project, i) => (
          <Entry key={project.id} project={project} mirrored={i % 2 === 1} still={still} paused={reading !== null} onRead={(from, button) => setReading({ project, from, button })} />
        ))}
      </ol>
      {reading && (
        <CaseStudy
          project={reading.project}
          from={reading.from}
          still={still}
          onClose={() => {
            setReading(null)
            reading.button.focus({ preventScroll: true })
          }}
        />
      )}
    </div>
  )
}
