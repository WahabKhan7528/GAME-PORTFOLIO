import type { Project } from '@/types/content'
import cover from './media/cover.png'
import one from './media/one.png'
import tall from './media/tall.png'
import loop from './media/loop.webm'

export { linkLabel, statusLabel } from '../../src/config/projects'

/**
 * Made-up entries that fill every field, to see and test how the archive grows. They exist in the sample build only
 * (`npm run sample`) and never reach the real site, where projects are listed in src/config/projects.ts.
 */
const picture = (src: string, name: string, width = 1280, height = 720) => ({ src, alt: `${name}, a test picture`, width, height })

export const projects: Project[] = [
  {
    id: 'sample-full',
    title: 'Sample one',
    kind: 'game',
    status: 'released',
    summary: 'A made-up entry that uses every field: video, pictures, links and a case study.',
    genre: 'Sample genre',
    engine: 'Sample engine',
    technologies: ['First tool', 'Second tool'],
    platforms: ['Android', 'Browser'],
    team: 'Two people, sample role',
    releaseDate: '2026-03-01',
    cover: picture(cover, 'Cover'),
    screenshots: [picture(one, 'Screenshot one')],
    video: { src: loop, poster: picture(cover, 'Poster') },
    links: { demo: 'https://example.com/demo', github: 'https://example.com/code' },
    caseStudy: {
      overview: 'Sample overview. One paragraph that says what the game is and why it was made.',
      features: ['Sample feature one.', 'Sample feature two, written as a longer sentence to see how it wraps on a narrow screen.'],
      challenges: ['Sample challenge and how it was solved.'],
      optimization: ['Sample decision that made it run faster.'],
    },
  },
  {
    id: 'sample-empty',
    title: 'Sample two',
    kind: 'prototype',
    status: 'prototype',
    summary: 'Only the required fields, so nothing but the empty room.',
  },
  {
    id: 'sample-tall',
    title: 'A third sample with a long name',
    kind: 'experiment',
    status: 'in-development',
    summary: 'An upright picture, as phone games have them.',
    platforms: ['Android'],
    cover: picture(tall, 'Upright', 720, 1280),
  },
  {
    id: 'sample-fourth',
    title: 'Sample four',
    kind: 'case-study',
    status: 'in-development',
    summary: 'More games than rooms: this one uses the first room again.',
    waiting: 'Sample line in an empty room.',
  },
]
