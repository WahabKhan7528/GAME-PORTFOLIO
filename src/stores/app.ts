import { create } from 'zustand'
import type { SectionId } from '@/types/content'
import type { QualityTier } from '@/utils/quality'

export type MotionMode = 'full' | 'reduced'
export type LoadState = 'idle' | 'loading' | 'ready' | 'failed'

const MOTION_KEY = 'awk:motion'
const reducedQuery = '(prefers-reduced-motion: reduce)'

function readMotion(): MotionMode {
  try {
    const saved = localStorage.getItem(MOTION_KEY)
    if (saved === 'full' || saved === 'reduced') return saved
  } catch {
    // Storage can be blocked; the system preference still applies
  }
  return matchMedia(reducedQuery).matches ? 'reduced' : 'full'
}

interface AppState {
  section: SectionId
  quality: QualityTier
  motion: MotionMode
  /** True while the game owns input. Smooth scrolling and the hero stop. */
  gameActive: boolean
  load: LoadState
  setSection: (section: SectionId) => void
  setQuality: (quality: QualityTier) => void
  /** An explicit choice, remembered over the system preference */
  setMotion: (motion: MotionMode) => void
  setGameActive: (active: boolean) => void
  setLoad: (load: LoadState) => void
}

/** Discrete state only. Values that change every frame live in refs and GSAP. */
export const useApp = create<AppState>()((set) => ({
  section: 'top',
  quality: 'balanced',
  // What the page was built with. The visitor's own choice follows below, once React has taken the page over
  motion: 'full',
  gameActive: false,
  load: 'idle',
  setSection: (section) => set({ section }),
  setQuality: (quality) => set({ quality }),
  setMotion: (motion) => {
    try {
      localStorage.setItem(MOTION_KEY, motion)
    } catch {
      // Applies for this visit only
    }
    set({ motion })
  },
  setGameActive: (gameActive) => set({ gameActive }),
  setLoad: (load) => set({ load }),
}))

useApp.setState({ motion: readMotion() })
matchMedia(reducedQuery).addEventListener('change', () => useApp.setState({ motion: readMotion() }))
