import type { SkillLevel, SkillModule } from '@/types/content'

const at = (level: SkillLevel, ...names: string[]) => names.map((name) => ({ name, level }))

/** Top to bottom: each entry is one module of the building in the drawing (see `layer` in src/three/stage/arrange.ts) */
export const skillModules: SkillModule[] = [
  {
    id: 'games',
    title: 'Game development',
    summary: 'The current focus, at work and in personal projects.',
    skills: at(
      'learning',
      'Unity',
      'C#',
      'Gameplay programming',
      'Game mechanics',
      'Game UI',
      'Mobile game development',
      'Game optimization',
      'Animation systems',
    ),
  },
  {
    id: 'graphics',
    title: 'Interactive graphics',
    summary: 'Where the two meet.',
    skills: [
      ...at('established', 'GSAP', 'Interactive design'),
      ...at('learning', 'Three.js', 'WebGL', 'Blender', 'Motion graphics'),
    ],
  },
  {
    id: 'software',
    title: 'Web and software',
    summary: 'The background everything else is built on.',
    skills: at('established', 'JavaScript', 'React', 'Node.js', 'HTML', 'CSS', 'REST APIs', 'Git'),
  },
]

export const levelLabel: Record<SkillLevel, string> = {
  established: 'Established',
  learning: 'Building now',
}
