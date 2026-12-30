import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { prerender } from './scripts/build/prerender.mjs'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig(({ mode }) => {
  // The same site with made-up projects and games, to see and test how the lists grow. Never deployed
  const sample = mode === 'sample'
  return {
    plugins: [react(), prerender({ mode })],
    resolve: { alias: [...(sample ? ['projects', 'play'].map((list) => ({ find: `@/config/${list}`, replacement: here(`./tests/sample/${list}.ts`) })) : []), { find: '@', replacement: here('./src') }] },
    // One style sheet: the page is in the HTML from top to bottom, so all of it has to look right from the start
    build: { target: 'es2022', cssCodeSplit: false, ...(sample && { outDir: 'dist-sample' }) },
    server: { watch: { ignored: ['**/dist-sample/**', '**/blender/work/**'] } },
  }
})
