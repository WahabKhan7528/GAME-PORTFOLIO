import { useEffect, useRef } from 'react'
import { gsap, pageChanged, useGSAP } from '@/animations/motion'
import { DrawingTitle } from '@/components/shared/DrawingTitle'
import { about } from '@/config/site'
import { useApp } from '@/stores/app'
import { director, storeys } from '@/three/stage/director'
import { lineSteps, splitLines } from '@/utils/lines'
import styles from './About.module.css'

/**
 * A career as a building. The drawing behind the text clears down to its foundation, and every storey of the story
 * brings its part of the building back. The scroll position is the only input, so it runs backwards just as well.
 */
export default function Story() {
  const root = useRef<HTMLDivElement>(null)
  const motion = useApp((s) => s.motion)

  useGSAP(
    () => {
      const items = gsap.utils.toArray<HTMLElement>('[data-storey]')
      const list = items[0]?.parentElement
      if (motion === 'reduced' || !list) return

      // One unit of story per storey, whole when that storey is in the middle of the screen
      const half = () => items[0]!.offsetHeight / 2
      gsap.fromTo(
        director,
        { story: 0 },
        {
          story: storeys,
          ease: 'none',
          onUpdate: () => void (director.dirty = true),
          scrollTrigger: { trigger: list, start: () => `top center+=${half()}`, end: () => `bottom center+=${half()}`, scrub: 0.5, invalidateOnRefresh: true },
        },
      )

      // Drafting: the pen rules a line, then the lettering is set on it. Early enough to be read, and whole lines at a time
      for (const item of items) {
        const text = item.querySelector<HTMLElement>('[data-text]')!
        const tl = gsap.timeline({ scrollTrigger: { trigger: item.querySelector('[data-card]'), start: 'top 90%', toggleActions: 'play none none reverse' } })
        tl.from(item.querySelector('[data-rule]'), { scaleX: 0, duration: 0.7, ease: 'draft' })
        tl.from(item.querySelector('[data-level]'), { clipPath: 'inset(0 100% 0 0)', duration: 0.45, ease: 'draft' }, 0.05)
        tl.from(item.querySelector('[data-title]'), { yPercent: 108, duration: 0.5 }, 0.12)
        tl.from(text, { clipPath: 'inset(0 0 100% 0)', duration: 0.5, ease: lineSteps(text) }, 0.22)
      }
    },
    { scope: root, dependencies: [motion], revertOnUpdate: true },
  )

  // The statement is lettered as by hand: a guide line for every line, the letters set on it, and the guides rubbed out
  useEffect(() => {
    const title = root.current!.querySelector<HTMLElement>('h2')!
    if (motion === 'reduced') return
    let undo = () => {}
    let width = 0
    const letter = () => {
      if (title.offsetWidth === width) return
      undo()
      width = title.offsetWidth
      const { slots, restore } = splitLines(title)
      const tl = gsap.timeline({ scrollTrigger: { trigger: title, start: 'top 86%', toggleActions: 'play none none reverse' } })
      slots.forEach((slot, i) => {
        tl.fromTo(slot, { '--guide': 0 }, { '--guide': 1, duration: 0.45, ease: 'draft' }, i * 0.09)
        tl.from(slot.firstElementChild, { yPercent: 112, duration: 0.7 }, 0.2 + i * 0.09)
        tl.set(slot, { '--from': '100%' }, 0.9 + i * 0.09).to(slot, { '--guide': 0, duration: 0.4, ease: 'draft' }, 0.9 + i * 0.09)
      })
      undo = () => {
        tl.scrollTrigger?.kill()
        tl.kill()
        restore()
      }
    }
    // Lines break differently once the real font is there, and on every new width
    let observer: ResizeObserver | undefined
    void document.fonts.ready.then(() => {
      observer = new ResizeObserver(letter)
      observer.observe(title)
    })
    return () => {
      observer?.disconnect()
      undo()
    }
  }, [motion])

  // This chunk arrives after the page was measured
  useEffect(pageChanged, [])

  return (
    <div ref={root}>
      <DrawingTitle of="about" />
      <div className={`grid ${styles.sheet}`}>
        <h2 id="about-title" className={`t-title ${styles.statement}`}>
          {about.statement}
        </h2>
        <img className={styles.still} src="/images/draft-wide.webp" width="1152" height="1200" alt="" loading="lazy" />
      </div>
      <ol className={styles.story}>
        {about.story.map(({ level, when, title, text }) => (
          <li key={title} className={`grid ${styles.storey}`} data-storey>
            <div className={styles.card} data-card>
              <i className={styles.rule} data-rule />
              <p className="t-label" data-level>
                {level}
                {when && <span className="muted">{when}</span>}
              </p>
              <h3 className={styles.title}>
                <span data-title>{title}</span>
              </h3>
              <p className={styles.text} data-text>
                {text}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
