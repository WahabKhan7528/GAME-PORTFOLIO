export const tiers = ['low', 'balanced', 'high'] as const
export type QualityTier = (typeof tiers)[number]

export interface DeviceSignals {
  cores: number
  /** GB, Chromium only */
  memory?: number | undefined
  coarsePointer: boolean
  saveData: boolean
  /** Physical pixels the hero would fill at DPR 1 */
  cssPixels: number
  /** WebGL renderer string, when the browser reveals it */
  gpu?: string | undefined
}

export function readSignals(gpu?: string): DeviceSignals {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  return {
    cores: nav.hardwareConcurrency || 4,
    memory: nav.deviceMemory,
    coarsePointer: matchMedia('(pointer: coarse)').matches,
    saveData: nav.connection?.saveData ?? false,
    cssPixels: innerWidth * innerHeight,
    gpu,
  }
}

/** First guess only. FrameGovernor corrects it from measured frame times. */
export function chooseTier(s: DeviceSignals): QualityTier {
  if (s.saveData || s.cores <= 2 || (s.memory ?? 8) <= 2) return 'low'
  if (s.gpu && /swiftshader|llvmpipe|software|basic render/i.test(s.gpu)) return 'low'
  if (s.coarsePointer) return s.cores >= 6 && (s.memory ?? 4) >= 4 ? 'balanced' : 'low'
  if (s.gpu && /nvidia|geforce|radeon (rx|pro)|apple m\d/i.test(s.gpu)) return 'high'
  return s.cssPixels > 3_200_000 ? 'low' : 'balanced'
}

export interface GovernorOptions {
  /** Frames per decision */
  window?: number
  slowMs?: number
  fastMs?: number
}

/**
 * Turns frame times into tier changes without oscillating:
 * two slow windows in a row step down, eight fast windows step up,
 * and once a step up has failed that tier is never tried again.
 */
export class FrameGovernor {
  private samples: number[] = []
  private slow = 0
  private fast = 0
  private ceiling: number
  private index: number
  private readonly window: number
  private readonly slowMs: number
  private readonly fastMs: number

  constructor(tier: QualityTier, { window = 45, slowMs = 24, fastMs = 17.5 }: GovernorOptions = {}) {
    this.index = tiers.indexOf(tier)
    this.ceiling = tiers.length - 1
    this.window = window
    this.slowMs = slowMs
    this.fastMs = fastMs
  }

  /** Returns the new tier when it changes, otherwise null. */
  sample(deltaMs: number): QualityTier | null {
    // On-demand rendering and hidden tabs leave gaps that say nothing about speed
    if (deltaMs > 200) return null
    this.samples.push(deltaMs)
    if (this.samples.length < this.window) return null

    const median = this.samples.sort((a, b) => a - b)[this.window >> 1]!
    this.samples = []
    this.slow = median > this.slowMs ? this.slow + 1 : 0
    this.fast = median < this.fastMs ? this.fast + 1 : 0

    if (this.slow >= 2 && this.index > 0) {
      this.ceiling = this.index - 1
      return this.move(-1)
    }
    if (this.fast >= 8 && this.index < this.ceiling) return this.move(1)
    return null
  }

  private move(step: number): QualityTier {
    this.index += step
    this.slow = 0
    this.fast = 0
    return tiers[this.index]!
  }
}
