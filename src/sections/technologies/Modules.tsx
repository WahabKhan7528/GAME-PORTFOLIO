import { useEffect, useRef, useState } from 'react'
import { duration, gsap, pageChanged, ScrollTrigger, useGSAP } from '@/animations/motion'
import { DrawingTitle } from '@/components/shared/DrawingTitle'
import { levelLabel, skillModules } from '@/config/skills'
import { useApp } from '@/stores/app'
import { director } from '@/three/stage/director'
import styles from './Technologies.module.css'

const wide = '(min-aspect-ratio: 23/20)'

/**
 * The building taken apart. Each group of skills is one of its modules, joined to it by a line; the chosen module
 * is built in colour on top of the drawing. All text is always on the page: choosing only changes the picture.
 */
export default function Modules() {
  const root = useRef<HTMLDivElement>(null)
  const motion = useApp((s) => s.motion)
  const [active, setActive] = useState(0)
  /** The modules are far enough apart to look at one */
  const [apart, setApart] = useState(false)
  const still = motion === 'reduced'

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add({ wide, tall: `not all and ${wide}` }, (context) => {
        const redraw = () => {
          director.dirty = true
          setApart(director.explode > 0.7)
        }
        if (still) {
          director.explode = 1
          redraw()
        } else {
          const tl = gsap.timeline({ defaults: { ease: 'sine.inOut' }, onUpdate: redraw, scrollTrigger: { trigger: root.current!.parentElement, start: 'top 70%', end: 'bottom 85%', scrub: 0.4 } })
          tl.fromTo(director, { explode: 0 }, { explode: 1, duration: 0.42 }).to(director, { explode: 1, duration: 0.36 })
          // On wide screens the building closes again before the next section
          if (context.conditions?.wide) tl.to(director, { explode: 0, duration: 0.22 })
        }
        // On tall screens the module follows the text that is being read
        if (context.conditions?.tall) {
          gsap.utils.toArray<HTMLElement>('[data-module]').forEach((item, i) =>
            ScrollTrigger.create({ trigger: item, start: 'top 55%', end: 'bottom 55%', onToggle: (self) => self.isActive && setActive(i) }),
          )
        }
        return () => {
          director.explode = 0
        }
      })
    },
    { scope: root, dependencies: [still], revertOnUpdate: true },
  )

  // The words arrive as the modules do: along one axis, one after the other, with a hard stop. Then the marks are filled in
  useGSAP(
    () => {
      if (still) return
      for (const block of gsap.utils.toArray<HTMLElement>('[data-dock]')) {
        const tl = gsap.timeline({ scrollTrigger: { trigger: block, start: 'top 88%', toggleActions: 'play none none reverse' } })
        tl.fromTo(block, { x: -70, clipPath: 'inset(-1rem 100% -1rem -1rem)' }, { x: 0, clipPath: 'inset(-1rem -1rem -1rem -1rem)', duration: 0.6 })
        tl.fromTo(block.querySelectorAll('[data-level]'), { '--mark': 0 }, { '--mark': 1, duration: 0.3, stagger: 0.03, ease: 'back.out(2)' }, 0.3)
      }
    },
    { scope: root, dependencies: [still], revertOnUpdate: true },
  )

  // On tall screens the section grows when its content arrives, and everything was measured without it
  useEffect(pageChanged, [])

  // Build the chosen module up in colour and let go of the others
  useEffect(() => {
    const redraw = () => void (director.dirty = true)
    const tweens = director.build.map((_, i) => {
      const on = i === active && apart
      return gsap.to(director.build, { [i]: on ? 1 : 0, duration: still ? 0 : on ? 1.15 : 0.45, ease: 'draft', onUpdate: redraw, onComplete: redraw })
    })
    return () => tweens.forEach((tween) => tween.kill())
  }, [active, apart, still])

  // Lines from the text to the modules. The stage reports where the modules are on screen after every frame, so nothing may be measured in here:
  // the page would have to be laid out again each time. Everything is measured when the layout changes, and moved with the scroll position
  useEffect(() => {
    const panel = root.current!
    const drawing = panel.querySelector<SVGElement>('[data-lines]')!
    const lines = [...panel.querySelectorAll<SVGPathElement>('[data-line]')]
    const dots = [...panel.querySelectorAll<SVGRectElement>('[data-dot]')]
    const heads = [...panel.querySelectorAll<HTMLElement>('[data-head]')]
    const shifted = heads.map((head) => [head.closest('[data-module]')!, head.closest('[data-dock]')!])
    const slide = (i: number) => shifted[i]!.reduce((sum, element) => sum + Number(gsap.getProperty(element, 'x')), 0)
    let place = { left: 0, top: 0, bottom: 0, height: 0 }
    let starts: [number, number][] = []
    let scroll = 0

    const report = (points: [number, number][]) => {
      // The panel sticks to the top of the screen for as long as its section lasts
      const top = Math.min(Math.max(place.top - scroll, 0), place.bottom - scroll - place.height)
      points.forEach(([x, y], i) => {
        const from = [starts[i]![0] + slide(i), starts[i]![1]] as const
        const to = [x - place.left, y - top] as const
        // Level out of the text, then straight to the module
        const bend = from[0] + (to[0] - from[0]) * 0.42
        lines[i]!.setAttribute('d', `M${from[0].toFixed(1)} ${from[1].toFixed(1)}H${bend.toFixed(1)}L${to[0].toFixed(1)} ${to[1].toFixed(1)}`)
        lines[i]!.style.strokeDashoffset = String(1 - Math.min(1, director.explode * 1.15))
        dots[i]!.setAttribute('transform', `translate(${to[0].toFixed(1)} ${to[1].toFixed(1)})`)
        dots[i]!.style.opacity = director.explode > 0.85 ? '1' : '0'
      })
    }
    const measure = () => {
      // Tall screens show no lines, and then there is nothing to work out either
      if (getComputedStyle(drawing).display === 'none') return void (director.onAnchors = null)
      const section = panel.parentElement!.getBoundingClientRect()
      const frame = panel.getBoundingClientRect()
      place = { left: frame.left, top: section.top + scrollY, bottom: section.bottom + scrollY, height: frame.height }
      starts = heads.map((head, i) => {
        const box = head.getBoundingClientRect()
        return [box.right - frame.left + 14 - slide(i), box.top + box.height / 2 - frame.top]
      })
      director.onAnchors = report
      director.dirty = true
    }
    const follow = (self: ScrollTrigger) => void (scroll = self.scroll())
    const trigger = ScrollTrigger.create({ trigger: panel.parentElement, start: 'top bottom', end: 'bottom top', onUpdate: follow, onRefresh: follow })
    ScrollTrigger.addEventListener('refresh', measure)
    const off = useApp.subscribe((now, before) => now.load !== before.load && requestAnimationFrame(measure))
    void document.fonts.ready.then(measure)
    return () => {
      trigger.kill()
      ScrollTrigger.removeEventListener('refresh', measure)
      off()
      director.onAnchors = null
    }
  }, [])

  // The chosen entry comes forward like a drawer
  useEffect(() => {
    if (still) return
    const items = root.current!.querySelectorAll('[data-module]')
    const step = matchMedia(wide).matches ? 18 : 0
    gsap.to(items, { x: (i: number) => (i === active && apart ? step : 0), duration: duration.base, overwrite: true })
  }, [active, apart, still])

  const choose = (i: number) => {
    if (matchMedia(wide).matches) setActive(i)
  }

  return (
    <div ref={root} className={styles.panel}>
      <DrawingTitle of="skills" />
      <div className={`grid ${styles.head}`}>
        <h2 id="skills-title" className="t-title" data-dock>
          What I build with
        </h2>
        <p className={`t-label ${styles.key}`} data-dock>
          <span data-level="established">{levelLabel.established}</span>
          <span data-level="learning">{levelLabel.learning}</span>
        </p>
      </div>
      <ul className={`grid ${styles.modules}`}>
        {skillModules.map((module, i) => (
          <li key={module.id} className={styles.module} data-module data-active={active === i && apart} onPointerEnter={(e) => e.pointerType === 'mouse' && choose(i)}>
            <div className={styles.sheet} data-dock>
              <h3>
                <button type="button" aria-pressed={active === i} onClick={() => choose(i)} onFocus={() => choose(i)} data-head>
                  {module.title}
                </button>
              </h3>
              <p className="muted">{module.summary}</p>
              <ul className={styles.list}>
                {module.skills.map(({ name, level }) => (
                  <li key={name} data-level={level}>
                    {name}
                    <span className="visually-hidden">, {levelLabel[level].toLowerCase()}</span>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
      <svg className={styles.lines} aria-hidden="true" data-lines>
        {skillModules.map(({ id }, i) => (
          <g key={id} data-active={active === i && apart}>
            <path data-line pathLength="1" />
            <rect data-dot x="-4" y="-4" width="8" height="8" />
          </g>
        ))}
      </svg>
    </div>
  )
}
