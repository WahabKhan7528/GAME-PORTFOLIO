import { readFile, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'

/**
 * Vite plugin: writes the finished page into index.html after the build. Visitors read the text as soon as the file arrives, before any code
 * has run, and search engines see all of it. In the browser React takes the same elements over (src/main.tsx).
 */
export function prerender({ mode }) {
  let out = 'dist'
  let root = '.'
  let stage = ''
  let later = []
  return {
    name: 'prerender',
    apply: (_, { isSsrBuild }) => !isSsrBuild,
    configResolved(config) {
      if (config.command !== 'build') return
      root = config.root
      out = resolve(root, config.build.outDir)
    },
    writeBundle(_, bundle) {
      const files = Object.keys(bundle)
      stage = files.find((name) => /\/Stage-.*\.js$/.test(name)) ?? ''
      // The sections further down and what they share. Small, and needed all at once when the visitor starts to scroll
      later = Object.values(bundle).flatMap((file) => (/\/(Story|Archive|Modules|Arcade|Closing)-/.test(file.fileName) ? [file.fileName, ...(file.imports ?? [])] : [])).filter((name, i, all) => all.indexOf(name) === i && !/\/index-/.test(name))
    },
    async closeBundle() {
      if (!stage) return
      // Inside the project, so that Node finds the libraries it asks for
      const temporary = resolve(root, 'node_modules/.prerender')
      await build({
        mode,
        root,
        logLevel: 'error',
        build: { ssr: 'src/entry-server.tsx', outDir: temporary, emptyOutDir: true, copyPublicDir: false, rolldownOptions: { output: { entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' } } },
        // Their files are written for browsers and bundlers, and Node cannot read them as they are
        ssr: { noExternal: [/gsap/] },
      })
      // The few things from a browser that are asked for while drawing the page once
      globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
      const { render } = await import(`${pathToFileURL(resolve(temporary, 'entry-server.mjs')).href}?${Date.now()}`)
      const html = await render()
      await rm(temporary, { recursive: true, force: true })
      const file = resolve(out, 'index.html')
      const page = await readFile(file, 'utf8')
      await writeFile(
        file,
        page
          .replace('<div id="root"></div>', () => `<div id="root">${html}</div>`)
          // The 3D code is only asked for once the page runs. Told earlier, the browser fetches it whenever the line is free
          .replace('</head>', () => `${[stage, ...later].map((name) => `  <link rel="modulepreload" crossorigin href="/${name}" fetchpriority="low">\n`).join('  ')}  </head>`),
      )
    },
  }
}
