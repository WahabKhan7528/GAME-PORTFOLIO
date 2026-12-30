import type Lenis from 'lenis'
import { gsap, media, ScrollTrigger } from './motion'

let lenis: Lenis | null = null

const raf = (time: number) => lenis?.raf(time * 1000)

/**
 * gsap.ticker is the site's only clock: Lenis, ScrollTrigger and the 3D stage all follow it.
 * Touch devices keep native scrolling. Returns a cleanup function.
 */
export function startSmoothScroll(): () => void {
  if (!matchMedia(media.finePointer).matches) return () => {}
  let stopped = false
  // Loaded on its own, so phones never download it. Until it arrives, scrolling is simply native
  void import('lenis').then(({ default: Smooth }) => {
    if (stopped) return
    lenis = new Smooth({ autoRaf: false, lerp: 0.14, anchors: false })
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)
  })
  return () => {
    stopped = true
    gsap.ticker.remove(raf)
    gsap.ticker.lagSmoothing(500, 33)
    lenis?.destroy()
    lenis = null
  }
}

export function setScrollLocked(locked: boolean) {
  if (locked) lenis?.stop()
  else lenis?.start()
}

/** At the end of the page there is a shorter way back to its beginning (see Closing.tsx). It says whether it has taken over */
let wayHome: (() => boolean) | null = null
export const setWayHome = (way: typeof wayHome) => void (wayHome = way)

/** Further than this many screens, the page is not scrolled through but left and entered again */
const FAR = 2.2

/** Scrolls to a section and moves keyboard focus with it. `name` is written on the doors when it is a long way */
export function goTo(id: string, instant = false, name?: string) {
  if (id === 'top' && !instant && wayHome?.()) return
  const target = document.getElementById(id)
  if (!target) return
  const jump = () => {
    target.scrollIntoView({ behavior: 'instant' })
    ScrollTrigger.update()
    // Whatever follows the scroll position with a delay has to be there at once, or the building would be seen reassembling itself
    for (const trigger of ScrollTrigger.getAll()) {
      // 0 for those that follow without a delay, whatever its type says
      const tween = trigger.getTween() as gsap.core.Tween | 0 | undefined
      if (tween) tween.progress(1)
    }
  }
  if (instant) jump()
  else if (name && Math.abs(target.getBoundingClientRect().top) > innerHeight * FAR) void import('@/components/transition/doors').then(({ ride }) => ride(name, jump), jump)
  else if (lenis) lenis.scrollTo(target, { duration: 1.2, lock: true })
  else target.scrollIntoView({ behavior: 'smooth' })
  target.focus({ preventScroll: true })
  history.replaceState(null, '', id === 'top' ? location.pathname : `#${id}`)
}
