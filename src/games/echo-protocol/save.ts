/** What is remembered between visits, in this browser only */
export interface Saved {
  /** Best result per floor */
  floors: Record<string, { ticks: number; echoes: number }>
  sound: boolean
}

const KEY = 'awk:echo-protocol'

export function readSave(): Saved {
  const empty: Saved = { floors: {}, sound: true }
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!saved || typeof saved !== 'object') return empty
    const { floors, sound } = saved as Partial<Saved>
    const valid = Object.entries(floors ?? {}).filter(([, best]) => Number.isFinite(best?.ticks) && Number.isFinite(best?.echoes))
    return { floors: Object.fromEntries(valid), sound: sound !== false }
  } catch {
    // Blocked or damaged storage: the game starts from the beginning
    return empty
  }
}

export function writeSave(saved: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved))
  } catch {
    // Progress lasts for this visit only
  }
}
