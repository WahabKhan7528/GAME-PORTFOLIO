import type { CriticalAsset } from '@/config/assets'

/** Streams one file, reporting bytes as they arrive. */
async function stream(asset: CriticalAsset, onBytes: (n: number) => void, signal?: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(asset.url, signal ? { signal } : {})
  if (!response.ok) throw new Error(`${asset.url}: HTTP ${response.status}`)
  if (!response.body) return response.arrayBuffer()

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.length
    onBytes(size)
  }
  const out = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out.buffer
}

/**
 * Loads the critical set in parallel. Progress is the share of real bytes received,
 * from 0 to 1. Each file is retried once before the whole load rejects.
 */
export async function loadAssets(
  assets: CriticalAsset[],
  onProgress: (progress: number) => void,
  signal?: AbortSignal,
): Promise<Map<string, ArrayBuffer>> {
  const total = assets.reduce((sum, a) => sum + a.bytes, 0)
  const received = new Map<string, number>()
  const report = (asset: CriticalAsset, bytes: number) => {
    received.set(asset.id, Math.min(bytes, asset.bytes))
    let sum = 0
    for (const n of received.values()) sum += n
    onProgress(total ? sum / total : 1)
  }

  const entries = await Promise.all(
    assets.map(async (asset) => {
      const attempt = () => stream(asset, (n) => report(asset, n), signal)
      const data = await attempt().catch((error: unknown) => {
        if (signal?.aborted) throw error
        return attempt()
      })
      report(asset, asset.bytes)
      return [asset.id, data] as const
    }),
  )
  onProgress(1)
  return new Map(entries)
}
