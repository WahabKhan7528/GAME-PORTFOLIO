import { type ComponentType, lazy, type LazyExoticComponent } from 'react'

export interface GameProps {
  /** Reduced motion: show results, not movement */
  still: boolean
}

/**
 * The code behind each entry of src/config/play.ts, by id. A game renders two blocks into the grid of the Play section, its menu and its picture, and
 * opens itself over the whole page (see echo-protocol/index.tsx). While it is played it sets `useApp.gameActive`.
 */
export const games: Record<string, LazyExoticComponent<ComponentType<GameProps>>> = {
  'echo-protocol': lazy(() => import('./echo-protocol')),
}
