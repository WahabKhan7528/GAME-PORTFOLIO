import type { Project } from '@/types/content'

/**
 * The Projects section: games the owner has made or is making. Newest first. See README.md for how to add one.
 * Games that visitors play on this site belong in play.ts instead.
 */
export const projects: Project[] = [
  {
    id: 'mossbound',
    title: 'Mossbound',
    kind: 'game',
    status: 'in-development',
    // Facts from the owner, 2026-12-30
    summary: 'A platform game in the spirit of Super Mario, with a slime as its hero.',
    genre: 'Platformer',
    engine: 'Unity',
    team: 'Solo',
    platforms: ['Not decided yet'],
    waiting: 'The first pictures will hang here.',
  },
]

export const statusLabel: Record<Project['status'], string> = {
  'in-development': 'In development',
  prototype: 'Prototype',
  released: 'Released',
}

export const linkLabel: Record<keyof NonNullable<Project['links']>, string> = {
  demo: 'Play in the browser',
  playStore: 'Get it on Google Play',
  github: 'See the code on GitHub',
}
