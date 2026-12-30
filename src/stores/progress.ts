type Listener = (share: number) => void

const listeners = new Set<Listener>()
let share = 0

/**
 * Loading progress from 0 to 1. Kept outside React state because it changes many times a second
 * and is only ever drawn, by the loader and by the ring around the gear in the menu.
 */
export const progress = {
  get: () => share,
  set(value: number) {
    // Retries can report less than before; what is shown never goes backwards
    if (value <= share) return
    share = Math.min(1, value)
    for (const listener of listeners) listener(share)
  },
  listen(listener: Listener) {
    listeners.add(listener)
    listener(share)
    return () => void listeners.delete(listener)
  },
}
