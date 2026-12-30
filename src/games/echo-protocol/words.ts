import { RATE } from './sim/level'

/** Ticks as minutes and seconds */
export function clock(ticks: number) {
  const seconds = Math.round(ticks / RATE)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** For a sentence: "8 seconds", "1 minute 5 seconds" */
export function spoken(ticks: number) {
  const seconds = Math.round(ticks / RATE)
  const part = (n: number, unit: string) => (n ? `${n} ${unit}${n === 1 ? '' : 's'}` : '')
  return [part(Math.floor(seconds / 60), 'minute'), part(seconds % 60, 'second')].filter(Boolean).join(' ')
}

const count = ['nobody', 'one', 'two', 'three', 'four', 'five']
export const people = (n: number) => (n === 1 ? 'only one of you' : `${count[n] ?? n} of you`)
