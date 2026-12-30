import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const { rolldown } = await import(pathToFileURL(createRequire(`${root}node_modules/vite/package.json`).resolve('rolldown')).href)

/** Bundles a TypeScript file of the project in memory and imports it, so scripts can use the game's own rules */
export async function loadTs(path) {
  const bundle = await rolldown({ input: root + path, platform: 'node', resolve: { alias: { '@': `${root}src` } } })
  const { output } = await bundle.generate({ format: 'esm' })
  return import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`)
}
