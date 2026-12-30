import { type ComponentType, lazy } from 'react'
import { useApp } from '@/stores/app'

/** Whether the page came with its content already written into it (scripts/build/prerender.mjs). Always so, except on the development server */
const written = typeof document !== 'undefined' && Boolean(document.getElementById('root')?.firstElementChild)

/** The 3D world needs the processor to itself until its entrance is over */
const ENTRANCE = 4200

let needed: Promise<void> | undefined

/**
 * Settles when everything that has to do with scrolling is needed: at the first sign of life from the visitor, or once the opening is over. Until
 * then the sections are complete as text, and nobody can tell that their code is still missing.
 */
export function whenNeeded() {
  return (needed ??= new Promise((resolve) => {
    if (!written || location.hash || scrollY > 0) return resolve()
    const signs = ['scroll', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    let timer = setTimeout(go, 9000)
    const off = useApp.subscribe(({ load, motion }) => {
      if (load !== 'ready' && load !== 'failed') return
      clearTimeout(timer)
      timer = setTimeout(go, load === 'ready' && motion === 'full' ? ENTRANCE : 200)
    })
    for (const sign of signs) addEventListener(sign, go, { passive: true })
    function go() {
      clearTimeout(timer)
      off()
      for (const sign of signs) removeEventListener(sign, go)
      resolve()
    }
  }))
}

/** Runs `start` when that time has come, and what it returns when the caller is gone. For effects */
export function whenScrolling(start: () => () => void) {
  let stop: (() => void) | undefined
  let gone = false
  void whenNeeded().then(() => {
    if (!gone) stop = start()
  })
  return () => {
    gone = true
    stop?.()
  }
}

/** `lazy` for the sections below the first screen */
export const laterSection = (load: () => Promise<{ default: ComponentType }>) =>
  lazy(() =>
    whenNeeded()
      .then(load)
      .catch((error: unknown) => {
        if (!written) throw error
        // The text from the HTML is still there and complete. Never settling keeps it, where an error would replace it by the bare title
        console.warn('A section stays without its motion', error)
        return new Promise<never>(() => {})
      }),
  )
