import { useEffect, useLayoutEffect, useRef } from 'react'
import { gsap } from '@/animations/motion'
import { useApp } from '@/stores/app'
import { progress } from '@/stores/progress'
import { draft, frameFor } from '@/three/stage/director'
import styles from './Draft.module.css'

/**
 * The opening sequence. While the model loads, its outline is drawn from the ground up, as far as loading has
 * really come. The picture lines up with the 3D camera, so the parts of the building then dock into their own plan.
 */
export function Draft() {
  const root = useRef<HTMLDivElement>(null)
  const count = useRef<HTMLSpanElement>(null)
  const load = useApp((s) => s.load)
  const motion = useApp((s) => s.motion)

  // Same framing as the 3D camera, for any window shape. Before the first paint, or the outline would jump into place
  useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    const place = () => {
      const { hero, shift } = frameFor(element.clientWidth, element.clientHeight)
      const shape = shift[1] ? draft.tall : draft.wide
      element.style.setProperty('--scale', String(shape.height / hero.height))
      element.style.setProperty('--x', String(0.5 + shift[0]))
      element.style.setProperty('--y', String(0.5 - shift[1]))
      element.style.setProperty('--ratio', String(shape.width))
      element.dataset.placed = ''
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // The pen follows the real figure with a little inertia, and never holds anything up
  useEffect(() => {
    const element = root.current
    if (!element) return
    const pen = { at: 0 }
    const show = () => {
      element.style.setProperty('--drawn', pen.at.toFixed(4))
      if (count.current) count.current.textContent = `${Math.round(pen.at * 100)}%`
    }
    const follow = gsap.quickTo(pen, 'at', { duration: motion === 'reduced' ? 0.01 : 0.55, ease: 'power2.out', onUpdate: show })
    return progress.listen((share) => void follow(share))
  }, [motion])

  // The building takes the drawing's place while its parts land
  useEffect(() => {
    const element = root.current
    if (!element || load !== 'ready') return
    const tl = gsap.timeline()
    const quick = motion === 'reduced'
    tl.to(element.querySelector('[data-level]'), { scaleX: 0, duration: quick ? 0 : 0.5, ease: 'release' }, 0)
    tl.to(element.querySelector('[data-count]'), { opacity: 0, duration: quick ? 0 : 0.2, ease: 'none' }, 0)
    tl.to(element, { autoAlpha: 0, duration: quick ? 0 : 1.3, ease: 'none' }, quick ? 0 : 0.9)
    return () => void tl.revert()
  }, [load, motion])

  if (load === 'failed') return null
  return (
    <div ref={root} className={styles.draft}>
      <div className={styles.sheet}>
        <picture>
          <source media="(max-aspect-ratio: 23/20)" srcSet="/images/draft-tall.avif" type="image/avif" />
          <source media="(max-aspect-ratio: 23/20)" srcSet="/images/draft-tall.webp" />
          <source srcSet="/images/draft-wide.avif" type="image/avif" />
          <img src="/images/draft-wide.webp" alt="" />
        </picture>
      </div>
      {/* A surveyor's level: the line the drawing has reached, with the figure at its end */}
      <div className={styles.level}>
        <i data-level />
        <span ref={count} data-count className="t-label">
          0%
        </span>
      </div>
      <p role="status" className="visually-hidden">
        {load === 'ready' ? 'The 3D scene is ready' : 'Loading the 3D scene'}
      </p>
    </div>
  )
}
