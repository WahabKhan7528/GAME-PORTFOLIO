import { Suspense } from 'react'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { laterSection } from '@/utils/later'
import styles from './Playground.module.css'

const Arcade = laterSection(() => import('./Arcade'))

/** The section itself is always on the page, because the menu finds it by name. Its content is a chunk of its own, and so is every game. */
export function Playground() {
  const plain = (
    <div className="grid">
      <h2 id="play-title" className={`t-title ${styles.plain}`}>
        Play
      </h2>
    </div>
  )
  return (
    <section id="playground" tabIndex={-1} data-ground="dark" className={styles.playground} aria-labelledby="play-title">
      <ErrorBoundary fallback={plain}>
        <Suspense fallback={plain}>
          <Arcade />
        </Suspense>
      </ErrorBoundary>
    </section>
  )
}
