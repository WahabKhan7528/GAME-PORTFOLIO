import { Suspense } from 'react'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { about } from '@/config/site'
import { laterSection } from '@/utils/later'
import styles from './About.module.css'

const Story = laterSection(() => import('./Story'))

/** The section itself is always on the page, because the menu and the canvas find it by name. Its content is a chunk of its own. */
export function About() {
  const plain = (
    <div className={styles.plain}>
      <div className={`grid ${styles.sheet}`}>
        <h2 id="about-title" className={`t-title ${styles.statement}`}>
          {about.statement}
        </h2>
      </div>
    </div>
  )
  return (
    <section id="about" tabIndex={-1} data-ground="light" className={styles.about} aria-labelledby="about-title">
      <ErrorBoundary fallback={plain}>
        <Suspense fallback={plain}>
          <Story />
        </Suspense>
      </ErrorBoundary>
    </section>
  )
}
