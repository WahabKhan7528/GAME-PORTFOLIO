import { expect, type Page, test } from '@playwright/test'
import { about, site } from '../src/config/site'
import { director, storeys } from '../src/three/stage/director'

// Drawing without a graphics chip is slow
test.describe.configure({ timeout: 90_000 })

const footer = (page: Page) => page.locator('#contact')
const words = (page: Page) => page.locator('#contact [data-word]').evaluateAll((all) => all.map((word) => Number(getComputedStyle(word).opacity)))

/** Scrolls until a share of the footer has come up. The page grows while its sections arrive, so the way is measured on every step */
async function rise(page: Page, share: number) {
  await page.locator('#contact [data-word]').first().waitFor({ state: 'attached' })
  await page.locator('#playground h3').waitFor({ state: 'attached' })
  await page.evaluate(async (share) => {
    for (let i = 0, still = 0; i < 40 && still < 4; i++) {
      const box = document.querySelector('#contact')!.getBoundingClientRect()
      const before = scrollY
      scrollTo({ top: scrollY + box.top - innerHeight + box.height * share, behavior: 'instant' })
      await new Promise(requestAnimationFrame)
      still = Math.abs(scrollY - before) < 1 ? still + 1 : 0
    }
  }, share)
}
async function open(page: Page, { motion = true, stage = false } = {}) {
  if (!motion) await page.emulateMedia({ reducedMotion: 'reduce' })
  if (!stage) await page.route('**/world-*.glb', (route) => route.abort())
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-stage', stage ? 'live' : 'off', { timeout: 60_000 })
}
/** How much light there is in the building: the sum over the right part of the screen, where no words are */
async function light(page: Page) {
  const png = await page.screenshot()
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
    const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!
    c.drawImage(image, 0, 0)
    const { data: px } = c.getImageData(image.width * 0.62, image.height * 0.1, image.width * 0.2, image.height * 0.75)
    let sum = 0
    for (let i = 0; i < px.length; i += 4) sum += px[i]! + px[i + 1]! + px[i + 2]!
    return sum / (px.length / 4)
  }, png.toString('base64'))
}

test('there is one word, one light and one name for every storey', () => {
  expect(site.closing.split(' ')).toHaveLength(storeys)
  expect(director.night.lights).toHaveLength(storeys)
  expect(about.story).toHaveLength(storeys)
})

test('everything needed to get in touch is there without motion and without 3D', async ({ page }) => {
  await open(page, { motion: false })
  await rise(page, 1)
  await expect(footer(page).getByRole('heading')).toHaveText(new RegExp(site.closing.replaceAll(' ', '\\s+')))
  expect(await words(page)).toEqual([1, 1, 1, 1, 1])
  await expect(footer(page).getByRole('link', { name: site.email! })).toHaveAttribute('href', `mailto:${site.email}`)
  for (const { label, href } of site.links) await expect(footer(page).getByRole('link', { name: label })).toHaveAttribute('href', href)
  await expect(page.locator('#contact img')).toBeVisible()
  await footer(page).getByRole('link', { name: 'Back to the top' }).click()
  await expect(page.locator('#top')).toBeFocused()
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('the words light up one after the other, and go out again on the way back', async ({ page }) => {
  await open(page)
  await rise(page, 0.5)
  await expect.poll(async () => (await words(page)).map((opacity) => opacity > 0.9)).toEqual([true, true, false, false, false])
  await rise(page, 1)
  await expect.poll(async () => (await words(page)).every((opacity) => opacity > 0.99)).toBe(true)
  await rise(page, 0.35)
  await expect.poll(async () => (await words(page)).map((opacity) => opacity > 0.9)).toEqual([true, false, false, false, false])
})

test('the address can be copied', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium lets a test look into the clipboard')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page, { motion: false })
  await rise(page, 1)
  await footer(page).getByRole('button', { name: 'Copy address' }).click()
  await expect(footer(page).getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(site.email)
})

test('pointing at the address wakes the building, and the way to the top ends in the hero', async ({ page }) => {
  await open(page, { stage: true })
  await rise(page, 1)
  await expect.poll(async () => (await words(page)).every((opacity) => opacity > 0.99), { timeout: 20_000 }).toBe(true)
  // The words are out before the building is where drawing is slow, so wait until the picture stays the same
  let dark = 0
  await expect
    .poll(
      async () => {
        const before = dark
        dark = await light(page)
        return Math.abs(dark - before)
      },
      { timeout: 20_000, intervals: [500] },
    )
    .toBeLessThan(0.5)
  await footer(page).getByRole('link', { name: site.email! }).hover()
  await expect.poll(() => light(page), { timeout: 20_000 }).toBeGreaterThan(dark * 1.25)
  await footer(page).getByRole('link', { name: 'Back to the top' }).click()
  await expect(page.locator('#top')).toBeFocused({ timeout: 30_000 })
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'landing')
  await expect.poll(() => light(page), { timeout: 20_000 }).toBeGreaterThan(dark * 2)
  // Scrolling works again, and the footer is as it was
  await rise(page, 1)
  await expect(footer(page).getByRole('link', { name: site.email! })).toBeInViewport()
})

test('the menu never covers the last line of the page', async ({ page }) => {
  await open(page, { motion: false })
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1440, 900], [2560, 1080]] as const) {
    await page.setViewportSize({ width, height })
    await rise(page, 1)
    const last = (await footer(page).getByRole('link', { name: 'Back to the top' }).boundingBox())!
    const menu = (await page.getByRole('button', { name: /^Menu/ }).boundingBox())!
    expect(last.y + last.height <= menu.y || menu.y + menu.height <= last.y, `at ${width} x ${height}`).toBe(true)
    expect(last.y + last.height).toBeLessThanOrEqual(height)
  }
})
