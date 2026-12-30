import { useEffect, useRef } from 'react'
import { setScrollLocked } from '@/animations/clock'
import { gsap } from '@/animations/motion'
import { statusLabel } from '@/config/projects'
import type { Project } from '@/types/content'
import styles from './Archive.module.css'

interface CaseStudyProps {
  project: Project
  /** Where the room is on screen: the sheet opens out of it */
  from: DOMRect
  still: boolean
  onClose: () => void
}

/** The written sheet that belongs to a room. Its four edges slide apart from the room until it fills the screen. */
export function CaseStudy({ project, from, still, onClose }: CaseStudyProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { title, status, caseStudy, cover, screenshots = [] } = project
  const pictures = [...(cover ? [cover] : []), ...screenshots]
  const lists = [
    ['What it does', caseStudy?.features],
    ['What was hard', caseStudy?.challenges],
    ['Making it run well', caseStudy?.optimization],
  ] as const
  const closed = `inset(${Math.max(0, from.top)}px ${Math.max(0, innerWidth - from.right)}px ${Math.max(0, innerHeight - from.bottom)}px ${Math.max(0, from.left)}px)`

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    setScrollLocked(true)
    const opening = gsap.fromTo(element, { clipPath: closed }, { clipPath: 'inset(0px 0px 0px 0px)', duration: still ? 0 : 0.75, ease: 'slide', clearProps: 'clipPath' })
    return () => {
      opening.kill()
      setScrollLocked(false)
    }
  }, [closed, still])

  const close = () => {
    gsap.to(dialog.current, { clipPath: closed, startAt: { clipPath: 'inset(0px 0px 0px 0px)' }, duration: still ? 0 : 0.55, ease: 'slide', overwrite: true, onComplete: () => dialog.current?.close() })
  }

  return (
    <dialog
      ref={dialog}
      className={styles.study}
      data-ground="light"
      data-lenis-prevent
      aria-labelledby="study-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClose={onClose}
    >
      <div className={styles.page}>
        <p className={styles.bar}>
          <span className="t-label">{statusLabel[status]}</span>
          <button type="button" className="t-label" onClick={close}>
            Close
          </button>
        </p>
        <div className="grid">
          <h2 id="study-title" className={`t-display ${styles.name}`}>
            {title}
          </h2>
          <p className={`t-lead ${styles.overview}`}>{caseStudy?.overview}</p>
          {lists.map(
            ([name, items]) =>
              items?.length && (
                <section key={name} className={styles.chapter}>
                  <h3>{name}</h3>
                  <ul>
                    {items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              ),
          )}
          {pictures.map(({ src, alt, width, height }) => (
            <figure key={src} className={styles.plate}>
              <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" />
              <figcaption className="t-label muted">{alt}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </dialog>
  )
}
