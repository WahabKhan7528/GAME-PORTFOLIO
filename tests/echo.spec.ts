import { type BrowserContextOptions, expect, type Page, test } from '@playwright/test'
import { plans } from '../src/games/echo-protocol/levels'
import { follow } from './echo/player'
import { solutions } from './echo/solutions'

// WebKit and Firefox draw without a graphics chip here, which is slow
test.describe.configure({ timeout: 90_000 })

/** The game needs no 3D, and without it these tests are quick and steady */
async function open(page: Page, finished = 0, reduced = false) {
  if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/world-*.glb', (route) => route.abort())
  const floors = Object.fromEntries(plans.slice(0, finished).map(({ id }) => [id, { ticks: 6000, echoes: 2 }]))
  await page.addInitScript((floors) => {
    if (!localStorage.getItem('awk:echo-protocol')) localStorage.setItem('awk:echo-protocol', JSON.stringify({ floors, sound: false }))
  }, floors)
  await page.goto('/')
  await page.locator('html[data-stage=off]').waitFor({ state: 'attached' })
  await page.evaluate(() => document.querySelector('#playground')!.scrollIntoView({ behavior: 'instant' }))
  await expect(floor(page, 1)).toBeVisible({ timeout: 15_000 })
}
const floor = (page: Page, n: number) => page.locator('#playground ol button').nth(n - 1)
const game = (page: Page) => page.getByRole('application', { name: 'Echo Protocol' })
const playing = (page: Page) => page.locator('[data-screen=play]').waitFor()
const leave = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Leave game' })
/** Reads the running game: where the player is and what time it is on the floor */
const look = (page: Page) =>
  page.evaluate(() => {
    const { session } = (document.querySelector('[role="application"] canvas') as unknown as { game: { session: { phase: string; takes: unknown[]; recording: unknown; world: { tick: number; player: { x: number; y: number } } } } }).game
    const { x, y } = session.world.player
    return { phase: session.phase, takes: session.takes.length, recording: !!session.recording, tick: session.world.tick, x, y }
  })

test.describe('a floor from start to finish, with real keys', () => {
  test.describe.configure({ timeout: 120_000 })

  test('floor 1, and its result is remembered', async ({ page }) => {
    await open(page)
    await expect(floor(page, 2)).toBeDisabled()
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await playing(page)
    expect(await page.evaluate(follow, { moves: solutions.foundation!, fast: true })).toMatchObject({ phase: 'done', echoes: 2 })
    const result = page.getByRole('dialog', { name: 'Floor finished' })
    await expect(result).toContainText('Foundation done')
    await expect(result).toContainText('It took three of you')
    await result.getByRole('button', { name: 'Up to the ground floor' }).click()
    await playing(page)
    await expect(game(page)).toContainText('Ground floor')
    await leave(page).click()
    await expect(game(page)).toBeHidden()
    await expect(floor(page, 1)).toHaveAccessibleName(/0:\d\d ?, your best time/)
    await expect(floor(page, 2)).toBeEnabled()
    await page.reload()
    await page.locator('#playground h3').waitFor({ state: 'attached' })
    await page.evaluate(() => document.querySelector('#playground')!.scrollIntoView({ behavior: 'instant' }))
    await expect(floor(page, 2)).toBeEnabled({ timeout: 15_000 })
  })

  for (const [n, reduced] of [[2, true], [3, false]] as const) {
    test(`floor ${n}${reduced ? ', with reduced motion' : ''}`, async ({ page }) => {
      await open(page, n - 1, reduced)
      await floor(page, n).click()
      await playing(page)
      expect(await page.evaluate(follow, { moves: solutions[plans[n - 1]!.id]!, fast: true })).toMatchObject({ phase: 'done' })
      await expect(page.getByRole('dialog', { name: 'Floor finished' })).toBeVisible()
    })
  }
})

test('the game is downloaded only when the visitor comes near it', async ({ page }) => {
  const files: string[] = []
  page.on('request', (request) => files.push(request.url()))
  await page.route('**/world-*.glb', (route) => route.abort())
  await page.goto('/')
  await page.locator('#playground h3').waitFor({ state: 'attached' })
  await page.waitForTimeout(400)
  expect(files.filter((url) => /echo-protocol/.test(url))).toEqual([])
  await page.evaluate(() => document.querySelector('#playground')!.scrollIntoView({ behavior: 'instant' }))
  await expect(floor(page, 1)).toBeVisible()
})

test('while playing, the page behind is out of reach; leaving brings it back as it was', async ({ page }) => {
  await open(page)
  const start = page.getByRole('button', { name: 'Play', exact: true })
  await start.click()
  await playing(page)
  const before = await page.evaluate(() => scrollY)
  await expect(page.locator('main')).toHaveAttribute('inert', '')
  await page.mouse.move(500, 300)
  await page.mouse.wheel(0, 600)
  for (const key of ['PageDown', 'Space', 'End']) await page.keyboard.press(key)
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => scrollY)).toBe(before)
  await leave(page).click()
  await expect(game(page)).toBeHidden()
  await expect(page.locator('main')).not.toHaveAttribute('inert')
  await expect(start).toBeFocused()
  await expect(page.getByRole('banner')).not.toHaveAttribute('data-mode', 'game')
})

test('pause stops time, also when the window loses focus', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await playing(page)
  await page.keyboard.down('KeyD')
  await expect.poll(async () => (await look(page)).tick).toBeGreaterThan(5)
  await page.keyboard.up('KeyD')
  await page.keyboard.press('Escape')
  const paused = page.getByRole('dialog', { name: 'Paused' })
  await expect(paused.getByRole('button', { name: 'Go on' })).toBeFocused()
  const { tick } = await look(page)
  await page.waitForTimeout(400)
  expect((await look(page)).tick).toBe(tick)
  await page.keyboard.press('Escape')
  await expect(paused).toBeHidden()
  await expect.poll(async () => (await look(page)).tick).toBeGreaterThan(tick)
  await page.evaluate(() => dispatchEvent(new Event('blur')))
  await expect(paused).toBeVisible()
  await paused.getByRole('button', { name: 'Start this floor again' }).click()
  await playing(page)
  expect((await look(page)).tick).toBe(0)
})

test('record, again and undo work as buttons, and dragging walks', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await playing(page)
  const from = await look(page)
  await page.getByRole('button', { name: /^Record/ }).click()
  await expect(page.getByRole('button', { name: /^Stop/ })).toBeVisible()
  await page.mouse.move(600, 400)
  await page.mouse.down()
  await page.mouse.move(640, 400, { steps: 4 })
  await expect.poll(async () => (await look(page)).x).toBeGreaterThan(from.x + 1)
  await page.mouse.up()
  await page.getByRole('button', { name: /^Stop/ }).click()
  await expect.poll(async () => await look(page)).toMatchObject({ takes: 1, recording: false, phase: 'ready', x: from.x })
  await page.getByRole('button', { name: /^Undo/ }).click()
  await expect.poll(async () => await look(page)).toMatchObject({ takes: 0, phase: 'ready' })
})

test('the sound can be switched off, and stays off', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await playing(page)
  await page.getByRole('button', { name: 'Sound off' }).click()
  await expect(page.getByRole('button', { name: 'Sound on' })).toBeVisible()
  await page.keyboard.press('KeyM')
  await expect(page.getByRole('button', { name: 'Sound off' })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('awk:echo-protocol')!).sound)).toBe(false)
})

test('every button can be seen and reached at every size', async ({ page }) => {
  await open(page, 0, true)
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await playing(page)
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [667, 375], [844, 390], [768, 1024], [1024, 768], [1440, 900], [2560, 1080]] as const) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(150)
    const boxes = []
    for (const button of [game(page).getByRole('button', { name: /^Record/ }), game(page).getByRole('button', { name: /^Again/ }), game(page).getByRole('button', { name: /^Undo/ }), game(page).getByRole('button', { name: 'Pause' }), leave(page)]) {
      const box = (await button.boundingBox())!
      expect(box.x, `${width}`).toBeGreaterThanOrEqual(0)
      expect(box.y, `${width}`).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, `${width}`).toBeLessThanOrEqual(width)
      expect(box.y + box.height, `${width}`).toBeLessThanOrEqual(height)
      expect(box.height, `${width}`).toBeGreaterThanOrEqual(43.5)
      boxes.push(box)
    }
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
        expect(apart, `buttons overlap at ${width} x ${height}`).toBe(true)
      }
    }
  }
})

test.describe('phone', () => {
  const phone: BrowserContextOptions = { viewport: { width: 390, height: 844 }, hasTouch: true }
  test.use(phone)

  test('dragging a finger walks, on the plan turned upright', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium lets a test move a finger')
    await open(page)
    await page.getByRole('button', { name: 'Play', exact: true }).tap()
    await playing(page)
    const from = await look(page)
    const client = await page.context().newCDPSession(page)
    const touch = (type: string, x: number, y: number) => client.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    await touch('touchStart', 200, 500)
    await touch('touchMove', 200, 470)
    await touch('touchMove', 200, 440)
    // Up on the screen is along the building
    await expect.poll(async () => (await look(page)).x).toBeGreaterThan(from.x + 0.7)
    await touch('touchEnd', 0, 0)
    await page.getByRole('button', { name: /^Record/ }).tap()
    await expect.poll(async () => (await look(page)).recording).toBe(true)
    await expect(game(page)).toContainText('You are being recorded')
  })
})

test('from two games on, there is a list to choose from', async ({ page }) => {
  await page.route('**/world-*.glb', (route) => route.abort())
  await page.goto('http://localhost:4174')
  await page.locator('#playground h3').waitFor({ state: 'attached' })
  await page.evaluate(() => document.querySelector('#playground')!.scrollIntoView({ behavior: 'instant' }))
  await page.getByRole('button', { name: 'Sample game' }).click()
  await expect(page.locator('#playground h3')).toHaveText('Sample game')
  await expect(page.locator('#playground')).toContainText('In development')
  await page.getByRole('button', { name: 'Echo Protocol' }).click()
  await expect(floor(page, 1)).toBeVisible()
})
