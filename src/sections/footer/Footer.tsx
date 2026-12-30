import { Suspense } from 'react'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { site } from '@/config/site'
import { laterSection } from '@/utils/later'
import styles from './Footer.module.css'

const Closing = laterSection(() => import('./Closing'))

/** The section itself is always on the page, because the menu and the canvas find it by name. Its content is a chunk of its own. */
export function Footer() {
  const plain = (
    <div className="grid">
      <div className={styles.plain}>
        <h2 id="contact-title" className="t-display">
          {site.closing}
        </h2>
        {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}
      </div>
    </div>
  )
  return (
    <footer id="contact" tabIndex={-1} data-ground="black" className={styles.footer} aria-labelledby="contact-title">
      <ErrorBoundary fallback={plain}>
        <Suspense fallback={plain}>
          <Closing />
        </Suspense>
      </ErrorBoundary>
    </footer>
  )
}
