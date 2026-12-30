import { useEffect, useRef } from 'react'
import { duration, gsap, useGSAP } from '@/animations/motion'
import { SectionLink } from '@/components/shared/SectionLink'
import { site } from '@/config/site'
import { useApp } from '@/stores/app'
import { whenScrolling } from '@/utils/later'
import styles from './Hero.module.css'

export function Hero() {
  const root = useRef<HTMLElement>(null)
  const motion = useApp((s) => s.motion)
  const live = useApp((s) => s.load === 'ready')

  // Leaving: the type goes up faster than the page and hands over to the sheet
  useEffect(() => {
    if (motion === 'reduced') return
    return whenScrolling(() => {
      const context = gsap.context(() => {
        gsap.to('[data-copy]', { yPercent: -28, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } })
      }, root)
      return () => context.revert()
    })
  }, [motion])

  useGSAP(
    () => {
      if (!live || motion === 'reduced') return
      gsap.from('[data-hint]', { opacity: 0, duration: duration.base, delay: 3.6, ease: 'none' })
      gsap.fromTo('[data-hint]', { opacity: 1 }, { opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: root.current, start: 'top top', end: '12% top', scrub: true } })
    },
    { scope: root, dependencies: [live, motion], revertOnUpdate: true },
  )

  // One place beside the island, one beside the headline; CSS shows whichever fits
  const hint = (place: string | undefined) =>
    live &&
    motion === 'full' && (
      <p className={`t-label muted ${styles.hint} ${place}`} data-hint>
        Drag to turn the island. <span>Hold to push the engine.</span>
      </p>
    )

  return (
    <section ref={root} id="top" tabIndex={-1} data-ground="dark" className={styles.hero} aria-labelledby="hero-title">
      <div className={`grid ${styles.inner}`}>
        <p className={`t-label ${styles.identity}`}>
          {site.name}
          <span className="muted">
            {site.role}
            <span className={styles.where}>, intern at Void Games</span>
          </span>
        </p>
        <div className={styles.copy} data-copy>
          {hint(styles.hintCompact)}
          <h1 id="hero-title">
            {site.headline.map((line) => (
              <span key={line} className={`t-display ${styles.mask}`}>
                <span data-line>{line}</span>{' '}
              </span>
            ))}
            <span className={`t-title ${styles.mask} ${styles.sub}`}>
              <span data-line>{site.subline}</span>
            </span>
          </h1>
          <p className={styles.intro}>{site.intro}</p>
          <p className={styles.actions} data-late>
            <SectionLink to="playground" className={`cut ${styles.primary}`}>
              Play Echo Protocol
            </SectionLink>
            <SectionLink to="projects" className={styles.second}>
              <span className="ruled">See my projects</span>
            </SectionLink>
          </p>
          <dl className={styles.facts} data-late>
            {site.facts.map(([label, text]) => (
              <div key={label}>
                <dt className="muted">{label}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
        {hint(styles.hintWide)}
      </div>
    </section>
  )
}
