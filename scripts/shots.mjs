// Screenshots of the running preview in real Chrome with the graphics chip:
//   node scripts/shots.mjs <outDir> <width>x<height>[@scroll in screens][@seconds to wait][@reduce] ...
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const [out, ...shots] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
for (const shot of shots) {
  const [size, scroll = '0', wait = '6', mode] = shot.split('@')
  const [width, height] = size.split('x').map(Number)
  const touch = width < 800 || height < 500
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1, reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference' })
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/THREE.Clock/.test(m.text()) && console.log(size, m.type(), m.text()))
  page.on('pageerror', (e) => console.log(size, 'pageerror', e.message))
  await page.goto(process.env.URL ?? 'http://localhost:4173')
  await page.waitForTimeout(Number(wait) * 1000)
  for (const s of scroll.split(',')) {
    if (Number(s)) {
      await page.evaluate((y) => scrollTo({ top: y * innerHeight, behavior: 'instant' }), Number(s))
      await page.waitForTimeout(700)
    }
    await page.screenshot({ path: `${out}/${size}-${s}.png` })
  }
  console.log(size, await page.evaluate(() => document.documentElement.dataset.stage))
  await page.close()
}
await browser.close()
