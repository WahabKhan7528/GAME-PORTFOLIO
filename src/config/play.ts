import type { PlayableGame } from '@/types/content'

/** The Play section: games that run right here in the browser. The first one is shown first. Their code is listed in src/games/index.ts. */
export const playableGames: PlayableGame[] = [
  {
    id: 'echo-protocol',
    title: 'Echo Protocol',
    pitch: 'You are alone in a locked facility. Record what you do, replay it, and work with yourself.',
    genre: 'Stealth puzzle',
    ready: true,
  },
]
