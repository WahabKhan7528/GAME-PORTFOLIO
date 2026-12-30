import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(useGSAP, ScrollTrigger)

/** The same curves as `cubic-bezier()` in CSS. GSAP's CustomEase can do far more, and would be 3 kB on the first screen */
function curve(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => ((1 - 3 * b + 3 * a) * t + 3 * b - 6 * a) * t * t + 3 * a * t
  return (progress: number) => {
    if (progress <= 0 || progress >= 1) return progress <= 0 ? 0 : 1
    // How far along the curve this moment is, found by halving
    let t = progress
    for (let low = 0, high = 1, i = 0; i < 22; i++) {
      if (at(x1, x2, t) < progress) low = t
      else high = t
      t = (low + high) / 2
    }
    return at(y1, y2, t)
  }
}

/** The site's four gestures. Meanings are in DESIGN_SYSTEM.md. */
const gestures: Record<string, [number, number, number, number]> = { dock: [0.5, 0, 0.1, 1], slide: [0.76, 0, 0.24, 1], draft: [0.3, 0.1, 0.7, 0.9], release: [0.6, 0, 0.9, 0.4] }
for (const [name, points] of Object.entries(gestures)) gsap.registerEase(name, curve(...points))

export const duration = { quick: 0.25, base: 0.6, long: 1.1, scene: 1.8 } as const

gsap.defaults({ ease: 'dock', duration: duration.base })

/** Shared conditions for gsap.matchMedia. Pinning is allowed on `desktop` only. */
export const media = {
  desktop: '(min-width: 60rem) and (min-height: 34rem)',
  compact: '(max-width: 59.99rem), (max-height: 33.99rem)',
  finePointer: '(hover: hover) and (pointer: fine)',
} as const

let height = 0
let timer = 0
/**
 * Say so when a part of the page has arrived or changed its size. Everything that depends on the scroll position is measured again, but only if the page
 * has really become longer or shorter: measuring everything takes a quarter of a second on a slow phone, and the parts tend to arrive together.
 */
export function pageChanged() {
  clearTimeout(timer)
  timer = window.setTimeout(measure, 80)
}
function measure() {
  const change = Math.abs(document.documentElement.scrollHeight - height)
  // A line more or less can wait until the page stands still
  if (change > 0 && change < 24 && ScrollTrigger.isScrolling()) timer = window.setTimeout(measure, 150)
  else if (change) ScrollTrigger.refresh()
}
if (typeof document !== 'undefined') ScrollTrigger.addEventListener('refresh', () => (height = document.documentElement.scrollHeight))

export { gsap, ScrollTrigger, useGSAP }
