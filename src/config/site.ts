import type { Link, SectionId } from '@/types/content'

export const site = {
  name: 'Abdul Wahab Khan Arib',
  shortName: 'Wahab Khan',
  role: 'Game developer',
  /** One entry per line on screen. Each line is set to the same width: after changing a word, measure again (see `.mask` in Hero.module.css) */
  headline: ['I build', 'worlds.'],
  subline: 'And the systems behind them.',
  intro: 'I came to games from the web. Now I work in Unity and C#, on what you see and on the rules that run underneath.',
  /** The three lines under the buttons, on screens with room for them */
  facts: [
    ['At work', 'Game development intern at Void Games'],
    ['Making', 'Mossbound, a platformer starring a slime'],
    ['Play here', 'Echo Protocol, a stealth puzzle'],
  ],
  /** The last words of the page. One for each storey of the building, so keep five */
  closing: 'The next world starts here.',
  // Public on wahabkhan.me. Set to null to hide the email action.
  email: 'haribkhan0625@gmail.com' as string | null,
  // Verified against wahabkhan.me on 2026-12-29. Add new profiles here.
  links: [
    { label: 'GitHub', href: 'https://github.com/WahabKhan7528' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/abdul-wahab-khan-arib/' },
    { label: 'Web development portfolio', href: 'https://www.wahabkhan.me/' },
  ] satisfies Link[],
}

export interface Section {
  id: SectionId
  label: string
  /** One line in the open menu */
  note: string
  /** The button beside the menu while this section is on screen */
  action: { label: string; to: SectionId }
}

export const sections: Section[] = [
  { id: 'top', label: 'World', note: 'The island', action: { label: 'Play', to: 'playground' } },
  { id: 'about', label: 'About', note: 'From web to games', action: { label: 'Contact', to: 'contact' } },
  { id: 'projects', label: 'Projects', note: 'Games I am making', action: { label: 'Play', to: 'playground' } },
  { id: 'skills', label: 'Skills', note: 'What I build with', action: { label: 'Contact', to: 'contact' } },
  { id: 'playground', label: 'Play', note: 'Games to try right here', action: { label: 'Projects', to: 'projects' } },
  { id: 'contact', label: 'Contact', note: 'Say hello', action: { label: 'Top', to: 'top' } },
]

export interface Storey {
  /** Which part of the building this is; the drawing shows it arriving */
  level: string
  title: string
  text: string
  /** Leave out if the date is not confirmed */
  when?: string
}

export const about = {
  statement: 'I learned to build software on the web. Now I build games with it.',
  /** From the ground up. The drawing beside it has five stages, so keep five entries (see `storeys` in director.ts). */
  story: [
    {
      level: 'Foundation',
      title: 'Computer science',
      text: 'I am a computer science graduate. Before any framework or engine, it taught me to ask how a thing works underneath.',
    },
    {
      level: 'Ground floor',
      when: 'Dec 2024 to Apr 2025',
      title: 'Front-end intern, Enigmatix',
      text: 'My first professional code: interface components in React, inside a real development workflow, learning from senior developers.',
    },
    {
      level: 'The tower',
      when: 'From Apr 2025',
      title: 'Freelance developer',
      text: 'Full-stack work in React and Node.js for clients, among them a portfolio site and a college management system.',
    },
    {
      level: 'Engine room',
      when: 'Now',
      title: 'Game development intern, Void Games',
      text: 'Unity and C#. Games ask for the same discipline with less room to hide: state, timing and feedback all have to be right within a single frame.',
    },
    {
      level: 'The crane',
      title: 'Still building',
      text: 'I am early in this. Gameplay systems, interactive environments and technical art are what I am working towards, so the crane stays up.',
    },
  ] satisfies Storey[] as Storey[],
}
