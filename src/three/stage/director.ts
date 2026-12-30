import type { Opening } from './rooms'

/**
 * Values that drive the stage. GSAP timelines, scroll and pointer input write to them; the render
 * loop reads them once per frame. A plain object on purpose: nothing here should re-render React.
 * This file has no Three.js in it, so the page can use it before the 3D code has loaded.
 */
export const director = {
  /** What the canvas is a window for right now. Null while other sections cover it: nothing is drawn then */
  scene: 'island' as 'island' | 'section' | 'modules' | 'night' | null,
  /** 0 hero, 1 the About sheet covers the screen */
  leave: 0,
  /** Where the top edges of Projects, Skills and the footer are, as a share of the screen height: 1 still below it, 0 at its top or gone past */
  edge: { projects: 1, skills: 1, contact: 1 },
  /** Position in the story of the About section, counted in storeys: 0 finished building, 1 foundation, 5 crane */
  story: 0,
  /** Skills: how far the building is taken apart, and how much of each module is built in colour */
  explode: 0,
  build: [0, 0, 0] as [number, number, number],
  /** Skills: called after each frame with the screen position of the three modules, for the lines that point at them */
  onAnchors: null as ((points: [number, number][]) => void) | null,
  /** Projects: how far the cutting plane has come, 0 to 1, and how far the pointer pushes it */
  cut: 0,
  nudge: 0,
  /** Projects: where each game wants its room on screen. Filled by the page, one entry per game */
  openings: [] as Opening[],
  /** Projects: whose room the visitor stands in while the whole building is shown */
  guest: 0,
  /** Footer: the hero's own picture at night */
  night: {
    /** The lamps of each storey, from under the island to the control room */
    lights: [1, 1, 1, 1, 1] as [number, number, number, number, number],
    /** The one window that stays on */
    last: 1,
    /** 1 the engine runs, 0 it has come to a stop */
    engine: 1,
    /** 0 night, 1 exactly the hero as it is seen at the top of the page */
    wake: 0,
  },
  sun: 1,
  lamps: 0.8,
  ambient: 0.5,
  /** Engine power, and how much holding the pointer adds */
  thrust: 1,
  boost: 0,
  /** Clouds and rain, 0 to 1 */
  storm: 1,
  /** How much the island floats up and down, 0 while it is being assembled */
  sway: 1,
  /** Pointer look, in degrees */
  yaw: 0,
  pitch: 0,
  /** Reduced motion: time stands still and frames are drawn only when something changes */
  still: false,
  /** Set when a frame is needed although nothing is animating */
  dirty: true,
}

/** The pane of the control room that stays lit in the footer, in metres */
export const lastWindow = [2.3, 14.2, -1.5] as const

/** Number of storeys in the About story. Must match `story` in src/config/site.ts */
export const storeys = 5

export interface Pose {
  /** Degrees around the tower, 0 is straight at the front */
  azimuth: number
  elevation: number
  fov: number
  /** Metres visible from top to bottom of the screen */
  height: number
  target: [number, number, number]
}

export interface Framing {
  hero: Pose
  /** Straight on and nearly without perspective: an elevation drawing */
  drawing: Pose
  /** Type below the building instead of beside it */
  narrow: boolean
  /** Where the tower stands on screen, as a share of width and height from the centre */
  shift: [number, number]
  /** Radians the crane turns away from its baked heading, to keep it on narrow screens */
  slew: number
  /** Ink fades to clean paper below this share of the screen height, where text sits on narrow screens */
  paperFrom: number
}

/**
 * The loader's outline drawings, as captured by scripts/pictures.mjs: which part of the hero view they show.
 * `height` is the visible height in metres of the shot, `width` the share of that height the picture is wide.
 */
export const draft = { wide: { height: 32.8, width: 0.96 }, tall: { height: 44, width: 0.62 } } as const

/** Composition for a screen shape. Wide screens put type on the left; tall ones put it below. */
export function frameFor(width: number, height: number): Framing {
  const aspect = width / height
  const target: Pose['target'] = [0.4, 5.2, -1]
  if (aspect > 1.15) {
    const room = Math.min(1, (aspect - 1.15) / 0.45)
    return {
      hero: { azimuth: 38.7, elevation: 15.6, fov: 39.6, height: 33.6 - 0.8 * room, target },
      drawing: { azimuth: 0, elevation: 0, fov: 6, height: 44 - 10 * room, target: [-0.6, 5, 0] },
      narrow: false,
      shift: [0.15 + 0.01 * room, 0],
      slew: 0,
      paperFrom: 0,
    }
  }
  return {
    hero: { azimuth: 38.7, elevation: 15.6, fov: 39.6, height: 44, target },
    drawing: { azimuth: 0, elevation: 0, fov: 6, height: Math.max(42, 22.5 / aspect), target: [0.6, 5, 0] },
    narrow: true,
    shift: [0, 0.1],
    slew: -1.15,
    paperFrom: 0.4,
  }
}
