import { Suspense } from 'react'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { laterSection } from '@/utils/later'
import styles from './Projects.module.css'

const Archive = laterSection(() => import('./Archive'))

/** The section itself is always on the page, because the menu and the canvas find it by name. Its content is a chunk of its own. */
export function Projects() {
  const plain = (
    <div className="grid">
      <h2 id="projects-title" className={`t-title ${styles.plain}`}>
        Projects
      </h2>
    </div>
  )
  return (
    <section id="projects" tabIndex={-1} data-ground="dark" className={styles.projects} aria-labelledby="projects-title">
      <ErrorBoundary fallback={plain}>
        <Suspense fallback={plain}>
          <Archive />
        </Suspense>
      </ErrorBoundary>
    </section>
  )
}
