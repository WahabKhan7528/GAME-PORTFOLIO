import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { setScrollLocked } from '@/animations/clock'
import { useApp } from '@/stores/app'
import styles from './EchoProtocol.module.css'
import { Game, type Hud, type Result } from './game'
import type { Camera } from './render/lens'
import type { Shape } from './render/shape'
import type { Saved } from './save'
import { people, spoken } from './words'

interface ScreenProps {
  shapes: Shape[]
  floor: number
  still: boolean
  saved: Saved
  home: () => Camera
  onCleared: (result: Result) => void
  onSound: (on: boolean) => void
  onClose: () => void
}

/** The game over the whole page. The canvas does the drawing; everything that is text or a button is ordinary HTML on top of it. */
export function Screen({ shapes, floor, still, saved, home, onCleared, onSound, onClose }: ScreenProps) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const tape = useRef<HTMLDivElement>(null)
  const game = useRef<Game | null>(null)
  const active = useApp((s) => s.gameActive)
  const [hud, setHud] = useState<Hud | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [full, setFull] = useState(() => document.fullscreenElement !== null)
  // The game lives as long as this screen. What it was opened with does not change underneath it
  const opened = useRef({ floor, still, sound: saved.sound })
  const cleared = useRef(onCleared)
  useEffect(() => void (cleared.current = onCleared), [onCleared])

  useLayoutEffect(() => {
    const box = root.current!
    const begin = opened.current
    const running = new Game({
      canvas: canvas.current!,
      shapes,
      still: begin.still,
      sound: begin.sound,
      floor: begin.floor,
      begin: home(),
      onHud: setHud,
      onCleared: (won) => {
        setResult(won)
        cleared.current(won)
      },
    })
    game.current = running
    // Lets the tests see where the player is, so that they can play with real keys
    Object.assign(canvas.current!, { game: running })
    const place = (element: HTMLElement | null) => {
      const { left, top, width, height } = element!.getBoundingClientRect()
      return { x: left, y: top, width, height }
    }
    const measure = () => {
      const strip = place(tape.current)
      running.resize(box.clientWidth, box.clientHeight, place(stage.current), strip.width > 40 && strip.height > 10 ? strip : null)
    }
    const size = new ResizeObserver(measure)
    size.observe(box)
    size.observe(stage.current!)
    box.focus({ preventScroll: true })
    return () => {
      size.disconnect()
      running.destroy()
      game.current = null
    }
  }, [shapes, home])

  // The page behind is out of reach: for scrolling, for the keyboard and for screen readers. The menu stays, it is the way out
  useEffect(() => {
    const behind = document.querySelectorAll<HTMLElement>('main, footer, .skip-link')
    behind.forEach((element) => (element.inert = true))
    setScrollLocked(true)
    useApp.getState().setGameActive(true)
    const change = () => setFull(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', change)
    return () => {
      behind.forEach((element) => (element.inert = false))
      setScrollLocked(false)
      document.removeEventListener('fullscreenchange', change)
      useApp.getState().setGameActive(false)
    }
  }, [])

  // "Leave game" in the site's menu, or here: the building stands up again and the page is back
  useEffect(() => {
    if (active || useApp.getState().gameActive) return
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    const running = game.current
    if (running) running.leave(home(), onClose)
    else onClose()
  }, [active, home, onClose])

  const focus = useCallback((button: HTMLButtonElement | null) => button?.focus({ preventScroll: true }), [])
  const leave = () => useApp.getState().setGameActive(false)
  const go = (to: number) => {
    setResult(null)
    box().focus({ preventScroll: true })
    game.current?.go(to)
  }
  const box = () => root.current!
  const press = (button: 'record' | 'again' | 'erase') => () => {
    game.current?.press(button)
    // The keys belong to the game again, not to the button that was clicked
    box().focus({ preventScroll: true })
  }
  const resume = () => {
    box().focus({ preventScroll: true })
    game.current?.resume()
  }
  const fullscreen = () => void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})

  // A button and the M key change the sound; it is remembered for the next visit
  const heard = hud?.sound
  useEffect(() => {
    if (heard !== undefined && heard !== opened.current.sound) {
      opened.current.sound = heard
      onSound(heard)
    }
  }, [heard, onSound])

  const now = hud ?? { screen: 'flight' as const, floor, recording: false, used: 0, hint: null, notice: null, touch: false, sound: saved.sound }
  const { plan } = shapes[now.floor]!.level
  const playing = now.screen === 'play'
  const free = plan.echoes - now.used
  const last = now.floor === shapes.length - 1
  const best = saved.floors[plan.id]

  return createPortal(
    <div ref={root} className={styles.screen} tabIndex={-1} data-screen={now.screen} data-ground={now.recording ? 'light' : 'dark'} data-touch={now.touch} role="application" aria-label="Echo Protocol">
      <canvas ref={canvas} className={styles.canvas} />
      <div className={styles.head} inert={!playing}>
        <p className={styles.where}>
          <span>{now.floor + 1}</span> {plan.name}
        </p>
        <div className={styles.tools}>
          <button type="button" className="t-label" aria-pressed={now.sound} onClick={() => game.current?.press('sound')}>
            Sound {now.sound ? 'on' : 'off'}
          </button>
          <button type="button" className="t-label" onClick={() => game.current?.pause()}>
            Pause
          </button>
        </div>
      </div>
      <p className={styles.hint} aria-live="polite" data-notice={now.notice !== null}>
        {playing && (now.notice ?? now.hint)}
      </p>
      <div ref={stage} className={styles.stage} />
      <div ref={tape} className={styles.tape} />
      <div className={styles.keys} inert={!playing}>
        <button type="button" onClick={press('again')} title="Back to the last recording">
          Again <kbd>R</kbd>
        </button>
        <button type="button" onClick={press('erase')} disabled={!now.used && !now.recording} title="Undo the last recording">
          Undo <kbd>Z</kbd>
        </button>
      </div>
      <button type="button" className={styles.record} onClick={press('record')} inert={!playing} data-on={now.recording} disabled={!free && !now.recording}>
        <i />
        <span>{now.recording ? 'Stop' : 'Record'}</span>
        <small>{now.recording ? 'and go back' : `${free} left`}</small>
        <kbd>Space</kbd>
      </button>

      {now.screen === 'paused' && (
        <div className={styles.panel} role="dialog" aria-label="Paused" data-ground="dark">
          <h2 className="t-title">Paused</h2>
          <ul>
            <li>
              <button ref={focus} type="button" onClick={resume}>
                Go on
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go(now.floor)}>
                Start this floor again
              </button>
            </li>
            {shapes.map(({ level }, i) =>
              i !== now.floor && (i === 0 || saved.floors[shapes[i - 1]!.level.plan.id]) ? (
                <li key={level.plan.id}>
                  <button type="button" onClick={() => go(i)}>
                    Floor {i + 1}, {level.plan.name}
                  </button>
                </li>
              ) : null,
            )}
            {document.fullscreenEnabled && (
              <li>
                <button type="button" onClick={fullscreen}>
                  {full ? 'Leave full screen' : 'Full screen'}
                </button>
              </li>
            )}
            <li>
              <button type="button" onClick={leave}>
                Leave game
              </button>
            </li>
          </ul>
          <p className="t-label muted">{now.touch ? 'Drag anywhere to walk. Record, stop, and time goes back with one echo more.' : 'Arrow keys or WASD to walk, Space to record and stop, R to try again, Z to undo a recording, M for sound, Esc for this menu.'}</p>
        </div>
      )}

      {now.screen === 'cleared' && result && (
        <div className={styles.result} role="dialog" aria-label="Floor finished" data-ground="light">
          <div>
            <h2 className="t-title">{last ? 'You are out.' : `${plan.name} done`}</h2>
            <p>
              It took {people(result.echoes + 1)} and {spoken(result.ticks)}.{best && best.ticks < result.ticks ? ` Your best is ${spoken(best.ticks)}.` : ''}
            </p>
          </div>
          <p>
            <button ref={focus} type="button" className={`cut ${styles.start}`} onClick={() => (last ? leave() : go(now.floor + 1))}>
              {last ? 'Back to the page' : `Up to the ${shapes[now.floor + 1]!.level.plan.name.toLowerCase()}`}
            </button>
            <button type="button" onClick={() => go(now.floor)}>
              Play it again
            </button>
          </p>
        </div>
      )}
    </div>,
    document.body,
  )
}
