// Films the running site while it scrolls at reading speed, one picture for every step, taken without stopping:
//   node scripts/dev/scroll.mjs <outDir> <width> <height> <n|reduce> <from selector|0> <to selector|end> [step in screens] [seconds per screen] [base URL]
// Then: python scripts/dev/sheet.py <out.jpg> 200 1700 <outDir>/*.jpg
import fs from 'node:fs'
import { chromium } from '@playwright/test'

const [out, W, H, mode = 'n', from = '0', to = 'end', step = '0.25', pace = '1.5', url = 'http://localhost:4173'] = process.argv.slice(2)
const [width, height] = [+W, +H]
const touch = width < 800 || height < 500
fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference' })
const page = await context.newPage()
page.on('pageerror', (e) => console.log('ERR', e.message))
await page.goto(url)
await page.waitForFunction(() => document.documentElement.dataset.stage === 'live', null, { timeout: 60000 })
await page.waitForTimeout(4300)
// Sections arrive while scrolling, so go through once before measuring
await page.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }))
await page.waitForTimeout(900)
const place = (selector) => page.evaluate((s) => (s === '0' ? 0 : s === 'end' ? document.documentElement.scrollHeight - innerHeight : document.querySelector(s).getBoundingClientRect().top + scrollY), selector)
const [a, b] = [await place(from), await place(to)]
await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), a)
await page.waitForTimeout(1200)
const client = await context.newCDPSession(page)
const frames = []
client.on('Page.screencastFrame', async (f) => {
  frames.push([f.metadata.scrollOffsetY, f.data])
  await client.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
})
await client.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: width > 1000 ? 900 : width, maxHeight: 900 })
await page.evaluate(
  ([a, b, pace]) =>
    new Promise((done) => {
      const began = performance.now()
      const seconds = (Math.abs(b - a) / innerHeight) * pace
      const go = (t) => {
        const k = Math.min(1, (t - began) / 1000 / seconds)
        scrollTo({ top: a + (b - a) * k, behavior: 'instant' })
        if (k < 1) requestAnimationFrame(go)
        else done()
      }
      requestAnimationFrame(go)
    }),
  [a, b, +pace],
)
await page.waitForTimeout(700)
await client.send('Page.stopScreencast')
const count = Math.round(Math.abs(b - a) / height / +step)
for (let i = 0; i <= count; i++) {
  const y = a + ((b - a) * i) / count
  const frame = frames.reduce((best, f) => (Math.abs(f[0] - y) < Math.abs(best[0] - y) ? f : best))
  fs.writeFileSync(`${out}/${String(i).padStart(3, '0')}.jpg`, Buffer.from(frame[1], 'base64'))
}
console.log(`${((b - a) / height).toFixed(1)} screens, ${frames.length} frames, ${count + 1} pictures`)
await browser.close()
