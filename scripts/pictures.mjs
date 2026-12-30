// Pictures made from the running preview: node scripts/pictures.mjs <outDir>
//   world, og        fallback picture and social preview
//   night            stands in for the 3D in the footer
//   draft-wide/tall  the loader's outline of the island, in ink on paper, exactly as the hero camera sees it
// blender/drafts.py and the notes in README.md turn them into the files in public/images.
import { chromium } from '@playwright/test'

const out = process.argv[2]
const only = process.argv[3]
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
const take = async (name, width, height, css, drawing = false, end = false) => {
  if (only && !name.startsWith(only)) return
  // With reduced motion the drawing keeps the hero's camera, which is what the loader needs
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: drawing ? 'reduce' : 'no-preference' })
  await page.goto(process.env.URL ?? 'http://localhost:4173')
  await page.addStyleTag({ content: css })
  await page.waitForFunction(() => document.documentElement.dataset.stage === 'live')
  if (drawing) await page.evaluate(() => scrollTo({ top: innerHeight, behavior: 'instant' }))
  // The page grows while its sections arrive
  for (let i = 0; end && i < 4; i++) {
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
    await page.waitForTimeout(700)
  }
  // Past the entrance and its first strike
  await page.waitForTimeout(drawing ? 2000 : 8000)
  await page.screenshot({ path: `${out}/${name}.png` })
  await page.close()
}
const bare = 'header, nav, #top > *, #top::before, #about > * { visibility: hidden !important }'
await take('draft-wide', 2000, 1200, bare, true)
await take('draft-tall', 1500, 1800, bare, true)
await take('world', 1700, 1100, bare)
await take('night', 1700, 1100, 'header, nav, #contact > * { visibility: hidden !important }', false, true)
await take('og', 1200, 630, 'header, nav, #top [data-hint], #top h1 ~ * { display: none !important }')
await browser.close()
