// Frame times and loading on the running preview, in real Chrome with the graphics chip:
//   node scripts/measure.mjs [width] [height] [pixel ratio] [cpu slowdown] [play]
// With "play" at the end only the Play section and floor 3 of Echo Protocol are measured.
// HEADLESS=1 measures without a window, for when the screen is off or locked: then a window gets one frame a second
import { chromium } from '@playwright/test'

const [width = 1536, height = 864, ratio = 1.25, slow = 1] = process.argv.slice(2).map(Number)
const touch = width < 800
const browser = await chromium.launch({ channel: 'chrome', headless: !!process.env.HEADLESS, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--window-position=0,0', `--window-size=${width},${height + 90}`] })
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: ratio, isMobile: touch, hasTouch: touch })
const page = await context.newPage()
if (slow > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slow })
const onlyPlay = process.argv[6] === 'play'
await page.addInitScript(() => {
  localStorage.setItem('awk:echo-protocol', JSON.stringify({ floors: { foundation: { ticks: 900, echoes: 2 }, ground: { ticks: 900, echoes: 2 } }, sound: false }))
  const m = (window.m = { lcp: 0, cls: 0, long: [], frames: [] })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (m.lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (m.cls += e.value))).observe({ type: 'layout-shift', buffered: true })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => m.long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true })
  let last = 0
  const tick = (t) => {
    if (last) m.frames.push([t, t - last])
    last = t
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
await page.goto('http://localhost:4173')
await page.waitForFunction(() => document.documentElement.dataset.stage === 'live')
const live = await page.evaluate(() => performance.now())
await page.waitForTimeout(4500)
const mark = () => page.evaluate(() => performance.now())
const a = await mark()
await page.waitForTimeout(6000)
const b = await mark()
await page.evaluate(
  () =>
    new Promise((done) => {
      const start = performance.now()
      const step = (t) => {
        const k = Math.min(1, (t - start) / 3000)
        scrollTo(0, k * innerHeight)
        if (k < 1) requestAnimationFrame(step)
        else done()
      }
      requestAnimationFrame(step)
    }),
)
const c = await mark()
/** Scrolls an element through the screen at a steady reading pace and returns the time it took */
const through = async (selector, seconds) => {
  await page.evaluate((s) => scrollTo({ top: scrollY + document.querySelector(s).getBoundingClientRect().top - innerHeight, behavior: 'instant' }), selector)
  await page.waitForTimeout(600)
  const from = await mark()
  await page.evaluate(
    ([s, seconds]) =>
      new Promise((done) => {
        const start = performance.now()
        const y = scrollY
        const distance = document.querySelector(s).offsetHeight
        const step = (t) => {
          const k = Math.min(1, (t - start) / (seconds * 1000))
          scrollTo(0, y + distance * k)
          if (k < 1) requestAnimationFrame(step)
          else done()
        }
        requestAnimationFrame(step)
      }),
    [selector, seconds],
  )
  return [from, await mark()]
}
/** The menu at rest, the way in, floor 3 with both guards, and the same while recording */
const game = async () => {
  await page.evaluate(() => document.querySelector('#playground').scrollIntoView({ behavior: 'instant' }))
  await page.waitForTimeout(1200)
  const menu = [await mark(), await page.waitForTimeout(3000).then(mark)]
  await page.locator('#playground ol button').nth(2).click()
  await page.locator('[data-screen=flight]').waitFor()
  const wayIn = [await mark(), await page.locator('[data-screen=play]').waitFor().then(mark)]
  await page.keyboard.press('KeyD', { delay: 100 })
  const floor = [await mark(), await page.waitForTimeout(3500).then(mark)]
  await page.keyboard.press('Space')
  await page.keyboard.press('KeyA', { delay: 100 })
  await page.waitForTimeout(500)
  const recording = [await mark(), await page.waitForTimeout(3000).then(mark)]
  return { menu, wayIn, floor, recording }
}
if (onlyPlay) {
  const arrive = await through('#playground', 3)
  const parts = { arrive, ...(await game()) }
  console.log(
    JSON.stringify(
      await page.evaluate(
        (parts) =>
          Object.fromEntries(
            Object.entries(parts).map(([name, [from, to]]) => {
              const f = m.frames.filter(([t]) => t > from && t <= to).map(([, d]) => d).sort((x, y) => x - y)
              return [name, { fps: Math.round(1000 / (f.reduce((s, d) => s + d, 0) / f.length)), worst5percent_ms: Math.round(f[Math.floor(f.length * 0.95)]), max_ms: Math.round(f.at(-1)) }]
            }),
          ),
        parts,
      ),
    ),
  )
  await browser.close()
  process.exit()
}
const story = await through('#about ol', 6)
const projects = await through('#projects', 6)
const skills = await through('#skills', 4)
const footer = await through('#contact', 4)
await page.waitForTimeout(800)
const night = [await mark(), await page.waitForTimeout(3000).then(mark)]
const result = await page.evaluate(
  ({ live, a, b, c, story, projects, skills, footer, night }) => {
    const part = (from, to) => {
      const f = m.frames.filter(([t]) => t > from && t <= to).map(([, d]) => d).sort((x, y) => x - y)
      return { fps: Math.round(1000 / (f.reduce((s, d) => s + d, 0) / f.length)), worst5percent_ms: Math.round(f[Math.floor(f.length * 0.95)]), max_ms: Math.round(f.at(-1)) }
    }
    const canvas = document.querySelector('canvas')
    return { lcp_ms: Math.round(m.lcp), cls: +m.cls.toFixed(4), sceneLive_ms: Math.round(live), entrance: part(live, live + 4000), hero: part(a, b), transition: part(b, c), story: part(...story), projects: part(...projects), skills: part(...skills), footer: part(...footer), night: part(...night), longTasks: m.long.filter(([t]) => t < live + 4000), canvas: [canvas.width, canvas.height] }
  },
  { live, a, b, c, story, projects, skills, footer, night },
)
console.log(JSON.stringify({ viewport: [width, height, ratio], slow, ...result }))
await browser.close()
