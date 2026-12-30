import type { PlayableGame } from '@/types/content'
import { playableGames as real } from '../../src/config/play'

/** The real game and a made-up second one, to see and test the list that appears from two games on. Sample build only */
export const playableGames: PlayableGame[] = [
  ...real,
  { id: 'sample-game', title: 'Sample game', pitch: 'A made-up entry that is not finished yet.', genre: 'Sample genre', ready: false },
]
