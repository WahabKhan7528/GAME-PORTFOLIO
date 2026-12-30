import type { Object3D } from 'three'
import { gsap } from '@/animations/motion'
import type { WorldPart } from '../world/parts'
import { director } from './director'

/** Where each part waits before it docks, in metres from its place. Parts travel on one axis only. */
const from: Partial<Record<WorldPart, Partial<Record<'x' | 'y' | 'z', number>>>> = {
  base: { y: -22 },
  drift: { y: -14 },
  structure: { x: -26 },
  tower: { y: 30 },
  props: { y: 16 },
  greens: { y: 16 },
  cables: { y: 26 },
  turbine: { z: -18 },
  wheel: { z: 12 },
  anchor: { z: 12 },
  walkways: { z: 14 },
  windsock: { z: 14 },
  crane: { y: 26 },
  jib: { y: 26 },
  crown: { y: 26 },
}
/** Seconds at which each part starts to move */
const cue: Partial<Record<WorldPart, number>> = {
  base: 0, drift: 0.1, structure: 0.28, tower: 0.42, turbine: 0.72, walkways: 0.8, windsock: 0.8, props: 0.92, greens: 0.98, cables: 1.2, crane: 0.95, wheel: 1.05, anchor: 1.05, crown: 1.1, jib: 1.15,
}
const people: WorldPart[] = ['figure', 'echo_a', 'echo_b']

/** The level assembles, the power comes on, the engine lights, and the first lightning strikes. */
export function createEntrance(parts: Record<WorldPart, Object3D>, strike: () => void) {
  const tl = gsap.timeline({ defaults: { duration: 0.95, ease: 'dock' } })
  // The camera holds still: the parts are landing in the outline the loader has drawn
  tl.fromTo(director, { sway: 0 }, { sway: 1, duration: 2.5, ease: 'draft' }, 2.6)
  tl.fromTo(director, { sun: 0.35, ambient: 0.4 }, { sun: 1, ambient: 0.5, duration: 1.6, ease: 'draft' }, 0.6)

  for (const [name, offset] of Object.entries(from) as [WorldPart, Record<string, number>][]) {
    const { position } = parts[name]
    const start = Object.fromEntries(Object.entries(offset).map(([axis, d]) => [axis, position[axis as 'x'] + d]))
    tl.from(position, start, cue[name])
    // Parts that wait in view stay hidden until they move
    tl.fromTo(parts[name], { visible: false }, { visible: true, duration: 0.01 }, cue[name])
  }
  for (const name of people) tl.fromTo(parts[name], { visible: false }, { visible: true, duration: 0.01 }, 1.95)

  // Power: two false starts, then on
  tl.set(director, { lamps: 0, thrust: 0, storm: 0 }, 0)
  tl.set(director, { lamps: 0.5 }, 1.95).set(director, { lamps: 0.05 }, 2.03).set(director, { lamps: 0.7 }, 2.14).set(director, { lamps: 0.15 }, 2.2)
  tl.to(director, { lamps: 0.8, duration: 0.5, ease: 'draft' }, 2.28)
  tl.to(director, { thrust: 1.5, duration: 0.35, ease: 'release' }, 2.35).to(director, { thrust: 1, duration: 0.9, ease: 'draft' }, 2.7)
  tl.to(director, { storm: 1, duration: 1.4, ease: 'draft' }, 1.7)
  tl.call(strike, undefined, 3.05)
  return tl
}
