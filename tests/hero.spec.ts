import { expect, type Page, test } from '@playwright/test'

const stage = (page: Page) => page.locator('html')
const canvas = (page: Page) => page.locator('canvas')

/** Share of the canvas area that differs from the ground colour, read from a screenshot. */
async function drawn(page: Page) {
  const png = await page.screenshot()
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
    const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!
    c.drawImage(image, 0, 0)
    const { data: px } = c.getImageData(image.width / 2, 80, image.width / 2, image.height - 160)
    let n = 0
    for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i]! - 17) + Math.abs(px[i + 1]! - 17) + Math.abs(px[i + 2]! - 17) > 40) n++
    return n / (px.length / 4)
  }, png.toString('base64'))
}

test.describe('hero stage', () => {
  // Software rendering is slow, and that is what the test browsers may use
  test.describe.configure({ timeout: 90_000 })

  test('the outline is drawn as loading goes on, then the island takes its place', async ({ page }) => {
    await page.addInitScript(() => {
      Object.assign(window, { shift: 0 })
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) (window as unknown as { shift: number }).shift += (e as unknown as { value: number }).value
        }).observe({ type: 'layout-shift', buffered: true })
      }
    })
    await page.route('**/world-*.glb', async (route) => {
      await new Promise((r) => setTimeout(r, 3000))
      await route.continue()
    })
    await page.goto('/')
    // The headline is there long before the model
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/I build\s*worlds\.\s*And the systems behind them\./)
    const figure = page.locator('[data-count]')
    const percent = async () => Number.parseInt((await figure.textContent()) ?? '0')
    // Held back: everything but the model has arrived, so it stops part of the way
    await expect.poll(percent).toBeGreaterThan(5)
    expect(await percent()).toBeLessThan(68)
    await expect(page.getByText('Loading the 3D scene')).toBeAttached()

    await expect(stage(page)).toHaveAttribute('data-stage', 'live', { timeout: 60_000 })
    await expect(page.getByText('The 3D scene is ready')).toBeAttached()
    await expect(figure).toBeHidden({ timeout: 15_000 })
    expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.02)
  })

  test('scrolling hands over to a drawing on paper', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(stage(page)).toHaveAttribute('data-stage', 'live', { timeout: 60_000 })
    // The canvas fades in, so look until it is there
    await expect.poll(() => drawn(page), { timeout: 20_000 }).toBeGreaterThan(0.12)
    await page.evaluate(() => scrollTo(0, innerHeight))
    // Everything is far from the dark ground now: the sheet covers the screen
    await expect.poll(() => drawn(page), { timeout: 20_000 }).toBeGreaterThan(0.85)
  })

  test('without WebGL a picture takes its place', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
    })
    await page.goto('/')
    await expect(stage(page)).toHaveAttribute('data-stage', 'off')
    await expect(page.getByRole('img', { name: /concrete tower/i })).toBeVisible()
    await expect(canvas(page)).toHaveCount(0)
    await expect(page.locator('#about')).toHaveCSS('background-color', 'rgb(229, 229, 229)')
  })

  test('a failed download shows the picture after one retry', async ({ page }) => {
    let tries = 0
    await page.route('**/world-*.glb', (route) => {
      tries++
      return route.abort()
    })
    await page.goto('/')
    await expect(page.getByRole('img', { name: /concrete tower/i })).toBeVisible({ timeout: 20_000 })
    expect(tries).toBe(2)
  })

  test('a lost graphics context falls back and recovers', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(stage(page)).toHaveAttribute('data-stage', 'live', { timeout: 60_000 })
    await page.evaluate(() => {
      const gl = document.querySelector('canvas')!.getContext('webgl2')!
      const lose = gl.getExtension('WEBGL_lose_context')!
      Object.assign(window, { lose })
      lose.loseContext()
    })
    await expect(page.getByRole('img', { name: /concrete tower/i })).toBeVisible()
    await page.evaluate(() => (window as unknown as { lose: WEBGL_lose_context }).lose.restoreContext())
    await expect(stage(page)).toHaveAttribute('data-stage', 'live')
    await expect.poll(() => drawn(page), { timeout: 20_000 }).toBeGreaterThan(0.12)
  })

  test('drawing stops when nothing moves', async ({ page }) => {
    await page.addInitScript(() => {
      const draw = WebGL2RenderingContext.prototype.drawElements
      Object.assign(window, { draws: 0 })
      WebGL2RenderingContext.prototype.drawElements = function (...args) {
        ;(window as unknown as { draws: number }).draws++
        return draw.apply(this, args)
      }
    })
    const draws = () => page.evaluate(() => (window as unknown as { draws: number }).draws)
    await page.goto('/')
    await expect(stage(page)).toHaveAttribute('data-stage', 'live', { timeout: 60_000 })
    await page.evaluate(() => scrollTo(0, innerHeight * 2.5))
    // Without a graphics chip the last rooms are still being prepared for a while. After that it has to stop, and stay so
    let before = -1
    await expect
      .poll(
        async () => {
          const last = before
          before = await draws()
          return before - last
        },
        { timeout: 20_000, intervals: [1500] },
      )
      .toBe(0)
    await page.waitForTimeout(3000)
    expect(await draws()).toBe(before)
  })
})
