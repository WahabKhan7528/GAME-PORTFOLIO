import { Suspense } from 'react'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { laterSection } from '@/utils/later'
import styles from './Technologies.module.css'

const Modules = laterSection(() => import('./Modules'))

/** The section itself is always on the page, because the menu and the canvas find it by name. Its content is a chunk of its own. */
export function Technologies() {
  const plain = (
    <div className={`grid ${styles.panel}`}>
      <h2 id="skills-title" className="t-title">
        What I build with
      </h2>
    </div>
  )
  return (
    <section id="skills" tabIndex={-1} data-ground="light" className={styles.skills} aria-labelledby="skills-title">
      <ErrorBoundary fallback={plain}>
        <Suspense fallback={plain}>
          <Modules />
        </Suspense>
      </ErrorBoundary>
    </section>
  )
}
