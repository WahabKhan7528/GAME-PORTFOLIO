import { setScrollLocked } from '@/animations/clock'
import { gsap } from '@/animations/motion'
import styles from './doors.module.css'

let riding = false
/** Nobody is kept in the lift longer than this, in milliseconds */
const LONGEST = 2200

/**
 * A long way through the page, as a ride in its lift: the doors shut, `arrive` moves the page behind them, and they open on the new floor.
 * Scrolling the whole way instead would flash dark and light sheets past the visitor several times a second.
 */
export function ride(name: string, arrive: () => void) {
  if (riding) return
  riding = true
  setScrollLocked(true)
  const box = document.createElement('div')
  box.className = styles.doors!
  box.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < 2; i++) {
    const door = box.appendChild(document.createElement('div'))
    door.className = styles.door!
    door.appendChild(document.createElement('p')).textContent = name
  }
  document.body.append(box)
  const [left, right] = box.children
  const slide = (from: number, to: number, duration: number, done: () => void) => {
    gsap.fromTo(left!, { xPercent: -from }, { xPercent: -to, duration, ease: 'slide' })
    gsap.fromTo(right!, { xPercent: from }, { xPercent: to, duration, ease: 'slide', onComplete: done })
  }
  const open = () =>
    slide(0, 101, 0.55, () => {
      riding = false
      setScrollLocked(false)
      box.remove()
    })
  // Parts of the page load when somebody comes near them, and make it longer. The doors stay shut until the new floor is where it belongs
  const shut = performance.now()
  let height = 0
  const settle = () => {
    const waited = performance.now() - shut
    const now = document.documentElement.scrollHeight
    if (now === height && !document.querySelector('[data-loading]')) return open()
    if (waited > LONGEST) return open()
    height = now
    arrive()
    gsap.delayedCall(0.14, settle)
  }
  slide(101, 0, 0.5, settle)
}
