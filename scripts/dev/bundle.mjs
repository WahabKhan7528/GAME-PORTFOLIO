// What the build is made of: node scripts/dev/bundle.mjs [how many modules per file]   (builds into memory, touches nothing)
import { gzipSync } from 'node:zlib'
import { build } from 'vite'

const top = Number(process.argv[2] ?? 12)
const { output } = await build({ logLevel: 'error', build: { write: false } })
const name = (id) => id.replace(/\\/g, '/').replace(/^.*node_modules\//, '').replace(/^.*\/src\//, 'src/').replace(/\?.*$/, '')
const group = (id) => (id.startsWith('src/') ? id : id.split('/').slice(0, id.startsWith('@') ? 2 : 1).join('/') + (/three\/(src|build|examples)/.test(id) ? ` ${id.split('/').slice(1, 3).join('/')}` : ''))
for (const chunk of output.filter((file) => file.type === 'chunk').sort((a, b) => b.code.length - a.code.length)) {
  const size = gzipSync(chunk.code).length
  console.log(`\n${chunk.fileName}  ${(chunk.code.length / 1000).toFixed(0)} kB, gzip ${(size / 1000).toFixed(1)} kB`)
  const sums = new Map()
  for (const [id, { renderedLength }] of Object.entries(chunk.modules)) sums.set(group(name(id)), (sums.get(group(name(id))) ?? 0) + renderedLength)
  const all = [...sums.values()].reduce((a, b) => a + b, 0)
  // Shares of the code before it is made small, which is close enough to see where the weight is
  for (const [id, length] of [...sums].sort((a, b) => b[1] - a[1]).slice(0, top)) if (length / all > 0.01) console.log(`   ${((length / all) * 100).toFixed(0).padStart(3)}%  about ${((length / all) * size / 1000).toFixed(1).padStart(6)} kB  ${id}`)
}
