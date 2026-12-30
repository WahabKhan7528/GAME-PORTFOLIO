import { Suspense, useEffect, useRef, useState } from 'react'
import { gsap, pageChanged, useGSAP } from '@/animations/motion'
import { DrawingTitle } from '@/components/shared/DrawingTitle'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { playableGames } from '@/config/play'
import { games } from '@/games'
import { useApp } from '@/stores/app'
import { lineSteps } from '@/utils/lines'
import styles from './Arcade.module.css'

/** The games that can be played here. One is on the table; from two on there is a list to choose from. */
export default function Arcade() {
  const root = useRef<HTMLDivElement>(null)
  const still = useApp((s) => s.motion) === 'reduced'
  const [chosen, setChosen] = useState(0)
  /** A game is downloaded when the visitor comes within a screen or two of it */
  const [near, setNear] = useState(false)

  // This chunk arrives after the page was measured, and what is below has moved
  useEffect(pageChanged, [])

  useEffect(() => {
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setNear(true)
        watch.disconnect()
      },
      { rootMargin: '150% 0px' },
    )
    watch.observe(root.current!)
    return () => watch.disconnect()
  }, [])

  // The name lies flat like the floors behind it, and stands up as they tip over. The scroll position moves both
  useGSAP(
    () => {
      if (still) return
      const pitch = root.current!.querySelector<HTMLElement>('[data-pitch]')!
      gsap.fromTo('[data-name]', { rotationX: 84, transformPerspective: 700, transformOrigin: '50% 100%' }, { rotationX: 0, ease: 'power2.out', scrollTrigger: { trigger: '[data-name]', start: 'top 98%', end: 'top 45%', scrub: true } })
      gsap.from(pitch, { clipPath: 'inset(0 0 100% 0)', duration: 0.45, ease: lineSteps(pitch), scrollTrigger: { trigger: pitch, start: 'top 90%', toggleActions: 'play none none reverse' } })
    },
    { scope: root, dependencies: [still, chosen], revertOnUpdate: true },
  )

  const { id, title, genre, pitch, ready } = playableGames[chosen]!
  const Game = games[id]
  return (
    <div ref={root} className={`grid ${styles.arcade}`}>
      <DrawingTitle of="playground" />
      <header className={styles.head}>
        <h2 id="play-title" className="t-title">
          Play
        </h2>
        {playableGames.length > 1 && (
          <ul className={styles.list}>
            {playableGames.map((game, i) => (
              <li key={game.id}>
                <button type="button" aria-pressed={i === chosen} onClick={() => setChosen(i)}>
                  {game.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </header>
      <div className={styles.words}>
        <p className="t-label muted">{genre}</p>
        <h3 className={`t-display ${styles.title}`} data-name>
          {title}
        </h3>
        <p className="t-lead" data-pitch>
          {pitch}
        </p>
        {!ready && <p className="muted">In development. It will be playable here.</p>}
      </div>
      {ready &&
        Game &&
        (near ? (
          <ErrorBoundary key={id} fallback={<p className={styles.failed}>The game could not be loaded. Reload the page to try again.</p>}>
            <Suspense
              fallback={
                <p className={`t-label muted ${styles.room}`} data-loading>
                  Loading the game
                </p>
              }
            >
              <Game still={still} />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <div className={styles.room} />
        ))}
    </div>
  )
}
