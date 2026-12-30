import { useEffect, useRef, useState } from 'react'
import type { Project, ProjectImage, ProjectVideo } from '@/types/content'
import styles from './Archive.module.css'

type Frame = { video: ProjectVideo } | { image: ProjectImage }

/** Everything there is to look at, moving pictures first */
export function framesOf({ video, cover, screenshots = [] }: Project): Frame[] {
  return [...(video ? [{ video }] : []), ...[...(cover ? [cover] : []), ...screenshots].map((image) => ({ image }))]
}

interface ViewerProps {
  project: Project
  still: boolean
  paused: boolean
}

/**
 * Previews of one game, one at a time. Nothing is downloaded before the room is near the screen, and only the picture on
 * show and those already seen are. Changing pictures slides a straight cut across, in the direction of the choice.
 */
export function Viewer({ project, still, paused }: ViewerProps) {
  const root = useRef<HTMLDivElement>(null)
  const frames = framesOf(project)
  const [at, setAt] = useState(0)
  const [before, setBefore] = useState<number | null>(null)
  const [seen, setSeen] = useState(() => new Set([0]))
  const [near, setNear] = useState(false)
  const [part, setPart] = useState<'none' | 'little' | 'enough'>('none')

  useEffect(() => {
    const close = new IntersectionObserver(([entry]) => entry!.isIntersecting && setNear(true), { rootMargin: '100% 0px' })
    const shown = new IntersectionObserver(([entry]) => setPart(entry!.intersectionRatio >= 0.4 ? 'enough' : entry!.isIntersecting ? 'little' : 'none'), { threshold: [0, 0.4] })
    close.observe(root.current!)
    shown.observe(root.current!)
    return () => {
      close.disconnect()
      shown.disconnect()
    }
  }, [])

  const choose = (next: number) => {
    if (next === at) return
    setBefore(at)
    setAt(next)
    setSeen(new Set(seen).add(next))
  }

  return (
    <div ref={root} className={styles.viewer} role="group" aria-label={`Pictures of ${project.title}`}>
      <div className={styles.frames}>
        {frames.map((frame, i) => {
          const role = i === at ? 'now' : i === before ? 'before' : 'off'
          const from = before === null ? 'none' : at > before ? 'right' : 'left'
          return (
            <div key={i} className={styles.frame} data-role={role} data-from={from} aria-hidden={i !== at} inert={i !== at}>
              {near && seen.has(i) && ('video' in frame ? <Loop {...frame.video} title={project.title} visible={i === at && !paused ? part : 'none'} still={still} /> : <Picture {...frame.image} />)}
            </div>
          )
        })}
      </div>
      {frames.length > 1 && (
        <ul className={styles.picker}>
          {frames.map((frame, i) => (
            <li key={i}>
              <button type="button" aria-pressed={i === at} aria-label={'video' in frame ? 'Video' : `Picture ${i + 1} of ${frames.length}: ${frame.image.alt}`} onClick={() => choose(i)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const Picture = ({ src, alt, width, height }: ProjectImage) => <img src={src} alt={alt} width={width} height={height} decoding="async" draggable={false} />

/** A silent loop that only runs while it can be seen. With reduced motion it waits for the visitor to start it. */
function Loop({ src, poster, title, visible, still }: ProjectVideo & { title: string; visible: 'none' | 'little' | 'enough'; still: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  /** What the visitor asked for; null until they have */
  const [wish, setWish] = useState<boolean | null>(null)
  const [failed, setFailed] = useState(false)
  // By itself it starts once enough of it is on screen; when asked to, as long as any of it is
  const run = wish === null ? !still && visible === 'enough' : wish && visible !== 'none'

  useEffect(() => {
    const element = video.current
    if (!element) return
    // Browsers may refuse, for example to save battery. The poster stays and the button still works
    if (run) element.play().catch(() => {})
    else element.pause()
  }, [run])

  if (failed) return <Picture {...poster} />
  return (
    <>
      <video ref={video} src={src} poster={poster.src} width={poster.width} height={poster.height} aria-label={`${title}, silent video: ${poster.alt}`} preload="none" loop muted playsInline onError={() => setFailed(true)} />
      <button type="button" className={`t-label ${styles.play}`} onClick={() => setWish(!run)}>
        {run ? 'Pause' : 'Play'}
        <span className="visually-hidden"> video of {title}</span>
      </button>
    </>
  )
}
