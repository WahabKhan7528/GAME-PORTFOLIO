import { useCallback, useEffect, useRef, useState } from 'react'
import { gsap, pageChanged, ScrollTrigger, useGSAP } from '@/animations/motion'
import type { GameProps } from '@/games'
import styles from './EchoProtocol.module.css'
import type { Result } from './game'
import { plans } from './levels'
import { EDGE, REST } from './render/floor'
import { type Shape, shapeOf } from './render/shape'
import { readSave, type Saved, writeSave } from './save'
import { Screen } from './Screen'
import { readLevel } from './sim/level'
import { Stack } from './stack'
import { clock } from './words'

/** Worked out floor by floor, with a pause after each. This file is loaded while somebody is scrolling, and one long stop would be felt */
const shapes: Shape[] = []
for (const plan of plans) {
  await new Promise((resolve) => setTimeout(resolve))
  shapes.push(shapeOf(readLevel(plan)))
}

/** Echo Protocol in the Play section: the floors of the building above each other, and a list to start them from */
export default function EchoProtocol({ still }: GameProps) {
  const picture = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const start = useRef<HTMLButtonElement>(null)
  const stack = useRef<Stack | null>(null)
  const [saved, setSaved] = useState(readSave)
  /** The floor being played, or null while the section is just a section */
  const [playing, setPlaying] = useState<number | null>(null)

  const done = plans.map(({ id }) => saved.floors[id])
  const next = done.findIndex((best) => !best)
  const first = next < 0 ? 0 : next

  useEffect(() => {
    const drawing = new Stack(canvas.current!, shapes, still)
    stack.current = drawing
    const size = new ResizeObserver(([entry]) => drawing.resize(entry!.contentRect.width, entry!.contentRect.height))
    size.observe(picture.current!)
    return () => {
      size.disconnect()
      drawing.run(false)
      stack.current = null
    }
  }, [still])

  // The picture moves only while somebody can see it, and rests while the game is open
  useEffect(() => {
    if (playing !== null) return
    const drawing = stack.current!
    const watch = new IntersectionObserver(([entry]) => drawing.run(entry!.isIntersecting), { rootMargin: '15% 0px' })
    watch.observe(picture.current!)
    return () => {
      watch.disconnect()
      drawing.run(false)
    }
  }, [playing, still])

  // The building tips over as the section comes up: first seen from the side, then from above
  useGSAP(
    () => {
      if (still) return
      const tip = (self: ScrollTrigger) => {
        const k = 1 - (1 - self.progress) ** 2
        if (stack.current) stack.current.tilt = EDGE + (REST - EDGE) * k
      }
      ScrollTrigger.create({ trigger: picture.current, start: 'top 95%', end: 'top 12%', onUpdate: tip, onRefresh: tip })
    },
    { dependencies: [still], revertOnUpdate: true },
  )
  // The section has grown with the game. Outside of useGSAP, whose scope would keep other sections from finding their triggers
  useEffect(pageChanged, [])

  const point = (floor: number | null) => {
    const drawing = stack.current
    if (!drawing) return
    drawing.light.forEach((_, i) => gsap.to(drawing.light, { [i]: floor === null || floor === i ? 1 : 0.22, duration: still ? 0 : 0.3, ease: 'none', overwrite: 'auto' }))
  }

  const play = (floor: number) => {
    point(null)
    // Opening the game keeps a slow phone busy for a moment, so the button is seen to go down first
    requestAnimationFrame(() => setTimeout(() => setPlaying(floor)))
  }

  const save = useCallback((change: (saved: Saved) => Saved) => {
    setSaved((before) => {
      const after = change(before)
      writeSave(after)
      return after
    })
  }, [])

  const cleared = useCallback(
    ({ floor, ticks, echoes }: Result) =>
      save((before) => {
        const { id } = plans[floor]!
        const best = before.floors[id]
        return best && best.ticks <= ticks ? before : { ...before, floors: { ...before.floors, [id]: { ticks, echoes } } }
      }),
    [save],
  )

  /** Where the building stands on the screen right now */
  const home = useCallback(() => {
    const { left, top } = canvas.current!.getBoundingClientRect()
    const { camera } = stack.current!
    return { ...camera, left: camera.left + left, top: camera.top + top }
  }, [])

  const close = useCallback(() => setPlaying(null), [])
  // Back on the page, the keyboard goes on where it left. In an effect, because until then the page is still out of reach
  const played = useRef(false)
  useEffect(() => {
    if (playing !== null) played.current = true
    else if (played.current) start.current?.focus({ preventScroll: true })
  }, [playing])

  return (
    <>
      <div className={styles.menu}>
        <button ref={start} type="button" className={`cut ${styles.start}`} onClick={() => play(first)}>
          {next > 0 ? `Go on with ${plans[first]!.name.toLowerCase()}` : next < 0 ? 'Play again' : 'Play'}
        </button>
        <ol className={styles.floors} onPointerLeave={() => point(null)}>
          {plans.map(({ id, name }, i) => {
            const best = done[i]
            const open = i === 0 || !!done[i - 1]
            return (
              <li key={id}>
                <button type="button" disabled={!open} onClick={() => play(i)} onPointerEnter={() => point(i)} onFocus={() => point(i)} onBlur={() => point(null)}>
                  <span className={styles.number}>
                    <span className="visually-hidden">Floor </span>
                    {i + 1}
                  </span>{' '}
                  <span className={styles.name}>{name}</span>{' '}
                  <span className="t-label muted">
                    {best ? clock(best.ticks) : open ? 'Open' : 'Locked'}
                    <span className="visually-hidden">{best ? ', your best time' : open ? '' : ', opens after the floor below it'}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <p className="t-label muted">
          <span className={styles.keyboard}>Arrow keys or WASD to walk, Space to record. A mouse works too.</span>
          <span className={styles.touch}>Drag to walk, one button to record.</span>
        </p>
      </div>
      <div ref={picture} className={styles.picture} aria-hidden="true">
        <canvas ref={canvas} style={{ visibility: playing === null ? 'visible' : 'hidden' }} />
      </div>
      {playing !== null && <Screen shapes={shapes} floor={playing} still={still} saved={saved} home={home} onCleared={cleared} onSound={(sound) => save((before) => ({ ...before, sound }))} onClose={close} />}
    </>
  )
}
