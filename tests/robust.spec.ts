import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'
import { about, site } from '../src/config/site'

// What can go wrong around the site: missing files, large text, other ways of using it, and time
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const without3D = (page: Page) => page.route('**/world-*.glb', (route) => route.abort())
const settled = (page: Page, stage: 'live' | 'off') => expect(page.locator('html')).toHaveAttribute('data-stage', stage, { timeout: 60_000 })
const show = (page: Page, id: string) => page.evaluate((id) => document.getElementById(id)!.scrollIntoView({ behavior: 'instant' }), id)

test.describe('accessibility rules (axe)', () => {
  /** Without 3D the sections have their own solid ground, so contrast can be judged. Over the canvas axe takes the colour behind it */
  async function problems(page: Page) {
    return page.evaluate(async () => {
      const { axe } = window as unknown as { axe: { run: (root: Document, options: object) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }
      const { violations } = await axe.run(document, { resultTypes: ['violations'] })
      return violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`)
    })
  }
  for (const [name, width, height, address] of [
    ['desktop', 1440, 900, '/'],
    ['phone', 390, 844, '/'],
    ['several games', 1280, 720, 'http://localhost:4174/'],
  ] as const) {
    test(`page, menu and game: ${name}`, async ({ page }) => {
      test.setTimeout(60_000)
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await without3D(page)
      await page.goto(address)
      await settled(page, 'off')
      await show(page, 'playground')
      await page.locator('#playground ol button').first().waitFor()
      await page.addScriptTag({ path: axePath })
      expect(await problems(page)).toEqual([])
      const menu = page.getByRole('button', { name: /^Menu/ })
      await menu.click()
      expect(await problems(page)).toEqual([])
      await page.keyboard.press('Escape')
      await page.locator('#playground ol button').first().click()
      await expect(page.getByRole('button', { name: 'Leave game' })).toBeVisible()
      await expect(page.getByRole('button', { name: /^Record/ })).toBeVisible()
      expect(await problems(page)).toEqual([])
    })
  }
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`when the code of the sections cannot be loaded, everything can still be read (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await page.route(/assets\/(Story|Archive|Modules|Arcade|Closing)-.*\.js/, (route) => route.abort())
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await without3D(page)
    await page.goto('/')
    await settled(page, 'off')
    await show(page, 'contact')
    await page.waitForTimeout(800)
    for (const { title, text } of about.story) {
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      await expect(page.getByText(text)).toBeVisible()
    }
    for (const name of ['Mossbound', 'What I build with', 'Echo Protocol']) await expect(page.getByRole('heading', { name })).toBeVisible()
    await expect(page.getByRole('link', { name: site.email! })).toBeVisible()
    expect(errors).toEqual([])
  })
}

test('when the game cannot be loaded, the page says so and goes on', async ({ page }) => {
  await page.route(/assets\/echo-protocol-.*\.js/, (route) => route.abort())
  await without3D(page)
  await page.goto('/')
  await settled(page, 'off')
  await show(page, 'playground')
  await expect(page.getByText('The game could not be loaded')).toBeVisible()
  await expect(page.getByRole('link', { name: site.email! })).toBeAttached()
})

test('large text and strong zoom never make the page wider than the screen', async ({ page }) => {
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await without3D(page)
  // 320 x 256 is a laptop screen at 400% zoom
  for (const [width, height, size] of [[390, 844, 200], [844, 390, 200], [768, 1024, 200], [320, 256, 100], [640, 360, 100]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.addStyleTag({ content: `html { font-size: ${size}% !important }` })
    await settled(page, 'off')
    await show(page, 'contact')
    await page.locator('#playground ol button').first().waitFor()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `at ${width} x ${height}, text ${size}%`).toBeLessThanOrEqual(0)
    await page.getByRole('button', { name: /^Menu/ }).click()
    const contact = page.locator('#menu a').last()
    await expect(contact).toBeInViewport({ ratio: 0.9 })
    await expect(page.locator('#menu a').first()).toBeInViewport({ ratio: 0.9 })
  }
})

test('dragging turns the island', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  await settled(page, 'live')
  // Until the entrance is over and the hint has come
  await page.waitForTimeout(5000)
  const picture = async () => (await page.screenshot({ clip: { x: 700, y: 150, width: 400, height: 350 } })).toString('base64')
  // Rain, clouds and the jet move all the time and change about a tenth of it
  const before = await picture()
  await page.mouse.move(850, 350)
  await page.mouse.down()
  await page.mouse.move(1050, 350, { steps: 10 })
  const share = async () =>
    page.evaluate(
      async (pictures) => {
        const [a, b] = await Promise.all(
          pictures.map(async (data) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
            const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!
            c.drawImage(image, 0, 0)
            return c.getImageData(0, 0, image.width, image.height).data
          }),
        )
        let n = 0
        for (let i = 0; i < a!.length; i += 4) if (Math.abs(a![i]! - b![i]!) + Math.abs(a![i + 2]! - b![i + 2]!) > 60) n++
        return n / (a!.length / 4)
      },
      [before, await picture()],
    )
  await expect.poll(share, { timeout: 20_000 }).toBeGreaterThan(0.3)
  await page.mouse.up()
})

test('walking through the page and the game again and again leaves nothing behind', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium counts what is in memory')
  test.setTimeout(60_000)
  await without3D(page)
  await page.goto('/')
  await settled(page, 'off')
  const devtools = await page.context().newCDPSession(page)
  const round = async () => {
    for (const id of ['about', 'projects', 'skills', 'contact', 'playground']) {
      await show(page, id)
      await page.waitForTimeout(150)
    }
    await page.locator('#playground ol button').first().click()
    await page.getByRole('button', { name: 'Leave game' }).click()
    await expect(page.getByRole('application')).toHaveCount(0)
    await devtools.send('HeapProfiler.collectGarbage')
    return devtools.send('Memory.getDOMCounters')
  }
  await round()
  const early = await round()
  for (let i = 0; i < 3; i++) await round()
  const late = await round()
  expect(late.nodes - early.nodes).toBeLessThan(40)
  expect(late.jsEventListeners - early.jsEventListeners).toBeLessThan(10)
})
