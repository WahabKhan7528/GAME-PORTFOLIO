export type SectionId = 'top' | 'about' | 'projects' | 'skills' | 'playground' | 'contact'

export interface Link {
  label: string
  href: string
}

export type ProjectStatus = 'in-development' | 'prototype' | 'released'
export type ProjectKind = 'game' | 'prototype' | 'experiment' | 'case-study'

export interface ProjectImage {
  src: string
  /** Describes what is on screen, for screen readers */
  alt: string
  width: number
  height: number
}

export interface ProjectVideo {
  /** MP4 (H.264) plays everywhere. Keep it short and without sound: it runs as a silent loop */
  src: string
  /** Shown until the video plays */
  poster: ProjectImage
}

/**
 * Only the first group is required. The archive leaves out anything that is missing,
 * so omit a field instead of filling it with a placeholder.
 */
export interface Project {
  id: string
  title: string
  kind: ProjectKind
  status: ProjectStatus
  summary: string

  engine?: string
  technologies?: string[]
  genre?: string
  platforms?: string[]
  /** Who made it, for example "Solo" or "Four people, I wrote the gameplay code" */
  team?: string
  /** ISO date */
  releaseDate?: string

  /** Without a cover, screenshots or video the room is shown empty, with this line in it */
  waiting?: string
  cover?: ProjectImage
  screenshots?: ProjectImage[]
  video?: ProjectVideo

  links?: Partial<Record<'github' | 'playStore' | 'demo', string>>

  /** Adds the "Read the case study" button */
  caseStudy?: {
    overview: string
    features?: string[]
    challenges?: string[]
    optimization?: string[]
  }
}

/** A game in the Play section, running in the browser */
export interface PlayableGame {
  id: string
  title: string
  pitch: string
  genre: string
  /** False while it is being built: shown, but without a play button */
  ready: boolean
}

/** established: used in shipped work. learning: in active study or first use. */
export type SkillLevel = 'established' | 'learning'

export interface SkillModule {
  id: string
  title: string
  summary: string
  skills: { name: string; level: SkillLevel }[]
}
