import type { WorldFile } from '@/three/world/parseWorld'
import type { QualityTier } from '@/utils/quality'

export interface CriticalAsset {
  id: string
  url: string
  /** Transfer size, used for progress when the server sends no usable Content-Length */
  bytes: number
}

type WorldVersion = 'high' | 'low'

/** Sizes of the files in public/, updated after each export */
const bytes: Record<WorldVersion, Record<WorldFile, number>> = {
  high: { model: 755508, clouds: 47769, 'light-a': 246251, 'light-b': 250420, 'colour-a': 374663, 'colour-b': 363206 },
  low: { model: 543232, clouds: 47769, 'light-a': 108920, 'light-b': 112286, 'colour-a': 135490, 'colour-b': 142588 },
}

const worldAssets = (version: WorldVersion) =>
  (Object.keys(bytes[version]) as WorldFile[]).map((id) => ({
    id,
    url: id === 'model' ? `/models/world-${version}.glb` : id === 'clouds' ? '/textures/clouds.avif' : `/textures/${id}-${version}.avif`,
    bytes: bytes[version][id],
  }))

/** The low version with images every browser can read */
const compatibleAssets: (CriticalAsset & { id: WorldFile })[] = [
  { id: 'model', url: '/models/world-low.glb', bytes: bytes.low.model },
  { id: 'clouds', url: '/textures/clouds.webp', bytes: 90296 },
  { id: 'light-a', url: '/textures/light-a-low.jpg', bytes: 328338 },
  { id: 'light-b', url: '/textures/light-b-low.jpg', bytes: 335498 },
  { id: 'colour-a', url: '/textures/colour-a-low.jpg', bytes: 220352 },
  { id: 'colour-b', url: '/textures/colour-b-low.jpg', bytes: 227241 },
]

/** Files the opening sequence waits for. The low version is the mobile and low-power build of the same model. */
export function criticalAssets(tier: QualityTier, avif: boolean): { detail: WorldVersion; files: CriticalAsset[] } {
  if (!avif) return { detail: 'low', files: compatibleAssets }
  const detail = tier === 'low' ? 'low' : 'high'
  return { detail, files: worldAssets(detail) }
}
