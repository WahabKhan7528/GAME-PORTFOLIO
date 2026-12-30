import { useRef } from 'react'
import { linkLabel, statusLabel } from '@/config/projects'
import type { Project } from '@/types/content'
import styles from './Archive.module.css'
import { EmptyRoom } from './EmptyRoom'
import { framesOf, Viewer } from './Viewer'

interface EntryProps {
  project: Project
  mirrored: boolean
  still: boolean
  /** Something covers the page, so nothing should play */
  paused: boolean
  /** `button` gets the focus back afterwards. Safari does not focus buttons that are clicked, so it cannot do that by itself */
  onRead: (from: DOMRect, button: HTMLElement) => void
}

const month = (iso: string) => new Date(iso).toLocaleDateString('en', { year: 'numeric', month: 'long', timeZone: 'UTC' })

/** One game: its name on the slab above the room, the room itself, and the facts beside it. Missing facts are left out. */
export function Entry({ project, mirrored, still, paused, onRead }: EntryProps) {
  const room = useRef<HTMLDivElement>(null)
  const { id, title, status, summary, genre, engine, technologies, team, platforms, releaseDate, links, caseStudy, waiting } = project
  const facts = [
    ['Genre', genre],
    ['Engine', engine],
    ['Built with', technologies?.join(', ')],
    ['Team', team],
    ['Platform', platforms?.join(', ')],
    ['Released', releaseDate && month(releaseDate)],
  ].filter(([, value]) => value)
  const targets = Object.entries(links ?? {}) as [keyof typeof linkLabel, string][]

  return (
    <li id={`project-${id}`} tabIndex={-1} className={`grid ${styles.entry}`} data-entry data-mirrored={mirrored}>
      <div className={styles.head}>
        {/* Cut in two along the middle; the halves slide together */}
        <h3 className={styles.title} data-text={title}>
          <span>{title}</span>
        </h3>
        <p className={`t-label ${styles.status}`} data-status={status}>
          {statusLabel[status]}
        </p>
      </div>
      <div ref={room} className={styles.room} data-room>
        {framesOf(project).length ? (
          <Viewer project={project} still={still} paused={paused} />
        ) : (
          <>
            <EmptyRoom />
            {waiting && <p className={`t-label ${styles.waiting}`}>{waiting}</p>}
          </>
        )}
      </div>
      <div className={styles.facts}>
        <p className="t-lead">{summary}</p>
        {facts.length > 0 && (
          <dl>
            {facts.map(([name, value]) => (
              <div key={name}>
                <dt className="t-label">{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {(caseStudy || targets.length > 0) && (
          <p className={styles.actions}>
            {caseStudy && (
              <button type="button" className={`cut ${styles.read}`} aria-haspopup="dialog" onClick={(event) => onRead(room.current!.getBoundingClientRect(), event.currentTarget)}>
                Read the case study
              </button>
            )}
            {targets.map(([kind, href]) => (
              <a key={kind} href={href} target="_blank" rel="noreferrer">
                <span className="ruled">{linkLabel[kind]}</span>
              </a>
            ))}
          </p>
        )}
      </div>
    </li>
  )
}
