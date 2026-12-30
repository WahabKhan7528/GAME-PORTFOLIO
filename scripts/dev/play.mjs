// Plays Echo Protocol in the running site with real keys and photographs it:
//   node scripts/dev/play.mjs <outDir> <width> <height> <n|reduce> <floor 1-3> [seconds between pictures] [base URL]
// The moves come from tests/echo/solutions.ts. Without 3D, which the game does not need.
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { loadTs } from './ts.mjs'

const [out, W, H, mode = 'n', floor = '1', every = '2', url = 'http://localhost:4173'] = process.argv.slice(2)
const [w, h, touch] = [+W, +H, +W < 800 || +H < 500]
mkdirSync(out, { recursive: true })
const { solutions } = await loadTs('tests/echo/solutions.ts')
const { plans } = await loadTs('src/games/echo-protocol/levels.ts')
const { follow } = await loadTs('tests/echo/player.ts')
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] })
const page = await (await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1, reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference' })).newPage()
page.on('pageerror', (e) => console.log('ERR', e.message))
page.on('console', (m) => m.type() === 'error' && !/world-|ERR_FAILED/.test(m.text()) && console.log('console', m.text()))
await page.route('**/world-*.glb', (route) => route.abort())
const saved = Object.fromEntries(plans.slice(0, +floor - 1).map(({ id }) => [id, { ticks: 1500, echoes: 2 }]))
await page.addInitScript((floors) => localStorage.setItem('awk:echo-protocol', JSON.stringify({ floors, sound: false })), saved)
await page.goto(url)
await page.waitForFunction(() => document.documentElement.dataset.stage === 'off')
await page.evaluate(() => document.querySelector('#playground').scrollIntoView())
const start = page.locator('#playground ol button').nth(+floor - 1)
await start.waitFor()
await page.waitForTimeout(700)
let n = 0
const shot = (name) => page.screenshot({ path: `${out}/w${w}${mode}-f${floor}-${String(n++).padStart(2, '0')}${name}.png` })
await shot('section')
await start.click()
if (mode !== 'reduce') {
  await page.waitForTimeout(550)
  await shot('flight')
}
await page.locator('[data-screen=play]').waitFor()
await page.waitForTimeout(300)
await shot('start')
const run = page.evaluate(follow, { moves: solutions[plans[+floor - 1].id], fast: false })
let over = false
run.then((r) => ((over = true), console.log(JSON.stringify(r))), (e) => ((over = true), console.log('STUCK', e.message.split('\n')[0])))
while (!over) {
  await page.waitForTimeout(+every * 1000)
  if (!over) await shot('')
}
await page.waitForTimeout(2200)
await shot('end')
await browser.close()
