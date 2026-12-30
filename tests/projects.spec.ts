import { expect, type Page, test } from '@playwright/test'
import { projects as listed } from '../src/config/projects'
import { frameFor, storeys } from '../src/three/stage/director'
import { storyPose } from '../src/three/stage/arrange'
import { approach, type Opening, project, roomOf, rooms, roomShape, sectionView, type View } from '../src/three/stage/rooms'

/** The same site built with four made-up projects, see vite.config.ts and tests/sample */
const SAMPLE = 'http://localhost:4174'
const entry = (page: Page, id: string) => page.locator(`#project-${id}`)

/** The archive is a chunk of its own and may still be on its way, and the page is shorter without 3D */
async function settled(page: Page, selector = '[data-entry]') {
  await page.locator(selector).first().waitFor({ state: 'attached' })
  await page.locator('html[data-stage]').waitFor({ state: 'attached', timeout: 60_000 })
}

async function glide(page: Page, selector: string, to = 0) {
  await settled(page, selector)
  await page.evaluate(
    async ([selector, to]) => {
      const goal = scrollY + document.querySelector(selector)!.getBoundingClientRect().top - innerHeight * to
      const from = scrollY
      for (let i = 1; i <= 15; i++) {
        scrollTo({ top: from + ((goal - from) * i) / 15, behavior: 'instant' })
        await new Promise(requestAnimationFrame)
      }
    },
    [selector, to] as const,
  )
  // Rooms slide open when they are reached. Pressing something earlier makes Playwright scroll the page to look for it
  await page.waitForTimeout(150)
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running' || animation.effect?.getTiming().iterations === Infinity))
}
const without3D = (page: Page) => page.route('**/world-*.glb', (route) => route.abort())

test.describe('the camera and the page agree', () => {
  const screens = [[1440, 900], [2560, 1080], [844, 390], [390, 844], [320, 568]] as const
  const opening = (width: number, height: number, arrival: number): Opening => ({ x: width * 0.05, y: height * 0.3, width: width * 0.6, height: width * 0.6 * 0.5625, arrival, lit: 1, picture: null })
  const start = (width: number, height: number): View => {
    const { drawing, shift, narrow } = frameFor(width, height)
    return sectionView({ pose: storyPose(drawing, storeys, narrow), shift }, 1, narrow)
  }

  test('a room fills its opening to the pixel once the camera has arrived', () => {
    for (const [width, height] of screens) {
      for (const i of [0, 1, 2, 3]) {
        const on = opening(width, height, 1)
        const view = approach(start(width, height), i, on, { width, height })
        const { width: w, height: h } = roomShape(on)
        const { x, floor } = roomOf(i)
        const a = project(view, [x - w / 2, floor + h, -2.5], { width, height })
        const b = project(view, [x + w / 2, floor, -2.5], { width, height })
        expect(a.x).toBeCloseTo(on.x, 3)
        expect(a.y).toBeCloseTo(on.y, 3)
        expect(b.x).toBeCloseTo(on.x + on.width, 3)
        expect(b.y).toBeCloseTo(on.y + on.height, 3)
      }
    }
  })

  test('the building does not jump where About ends and Projects begins, nor on the way into a room', () => {
    const { drawing, shift, narrow } = frameFor(1440, 900)
    const last = { pose: storyPose(drawing, storeys, narrow), shift }
    expect(sectionView(last, 0, narrow)).toEqual(last)
    const from = start(1440, 900)
    const at = (k: number) => project(approach(from, 0, opening(1440, 900, k), { width: 1440, height: 900 }), [0, 5, -2.5], { width: 1440, height: 900 })
    let before = project(from, [0, 5, -2.5], { width: 1440, height: 900 })
    for (let k = 0.002; k <= 1; k += 0.002) {
      const now = at(k)
      expect(Math.hypot(now.x - before.x, now.y - before.y), `at ${k}`).toBeLessThan(6)
      before = now
    }
  })

  test('rooms never overlap, whatever shape the previews have', () => {
    for (const ratio of [16 / 9, 4 / 3, 9 / 16]) {
      const { height } = roomShape({ width: 100 * ratio, height: 100 })
      for (let i = 1; i < rooms.length; i++) expect(rooms[i]!.floor + height).toBeLessThan(rooms[i - 1]!.floor)
    }
  })
})

test.describe('the real archive', () => {
  test('shows every project with its status, and claims nothing that is not in the configuration', async ({ page }) => {
    await without3D(page)
    await page.goto('/')
    await expect(page.locator('[data-entry]')).toHaveCount(listed.length)
    const mossbound = entry(page, 'mossbound')
    await expect(mossbound.getByRole('heading', { name: 'Mossbound' })).toBeAttached()
    await expect(mossbound.getByText('In development')).toBeAttached()
    await expect(mossbound.getByRole('definition')).toHaveText(['Platformer', 'Unity', 'Solo', 'Not decided yet'])
    await expect(mossbound.getByText('The first pictures will hang here.')).toBeAttached()
    // No pictures, links or case study exist yet, so none are offered
    await expect(mossbound.locator('img, video, a, button')).toHaveCount(0)
    await expect(page.locator('#projects').getByText('Sample')).toHaveCount(0)
  })

  test('reads the same with reduced motion: everything is there at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await without3D(page)
    await page.goto('/')
    await expect(entry(page, 'mossbound')).toHaveAttribute('data-open', 'true')
    // The room is a drawing on the page here, not a window onto the canvas
    await expect(entry(page, 'mossbound').locator('svg')).toBeVisible()
    for (const text of ['In development', 'Platformer', 'The first pictures will hang here.']) {
      expect(await entry(page, 'mossbound').getByText(text).evaluate((e) => [e, ...function* () { for (let p = e.parentElement; p; p = p.parentElement) yield p }()].every((p) => !getComputedStyle(p).clipPath.includes('100%')))).toBe(true)
    }
  })

  test('scrolling cuts the building open and leads into the room', async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-stage', 'live', { timeout: 60_000 })
    const mossbound = entry(page, 'mossbound')
    // The code for scrolling waits until the opening is over
    await expect(mossbound).toHaveAttribute('data-open', 'false', { timeout: 30_000 })
    await glide(page, '#project-mossbound')
    await expect(mossbound).toHaveAttribute('data-open', 'true')
    // The room itself is drawn by the canvas: the page only frames it, and the orange jacket is the only colour
    await expect(mossbound.locator('svg')).toBeHidden()
    const box = (await mossbound.locator('[data-room]').boundingBox())!
    const orange = async () => {
      const png = await page.screenshot({ clip: box })
      return page.evaluate(async (data) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
        const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!
        c.drawImage(image, 0, 0)
        const { data: px } = c.getImageData(0, 0, image.width, image.height)
        let n = 0
        for (let i = 0; i < px.length; i += 4) if (px[i]! > 120 && px[i]! - px[i + 2]! > 90) n++
        return n / (px.length / 4)
      }, png.toString('base64'))
    }
    await expect.poll(orange, { timeout: 20_000 }).toBeGreaterThan(0.005)
    // And back out again
    await glide(page, '#projects')
    await expect(mossbound).toHaveAttribute('data-open', 'false')
  })
})

test.describe('an archive with several games', () => {
  test.beforeEach(async ({ page }) => {
    await without3D(page)
  })

  test('grows from the configuration alone, and leaves out what is missing', async ({ page }) => {
    await page.goto(SAMPLE)
    await expect(page.locator('[data-entry]')).toHaveCount(4)
    await expect(entry(page, 'sample-full').getByRole('definition')).toHaveCount(6)
    await expect(entry(page, 'sample-full').getByRole('link')).toHaveCount(2)
    await expect(entry(page, 'sample-empty').getByRole('definition')).toHaveCount(0)
    await expect(entry(page, 'sample-empty').locator('a, button')).toHaveCount(0)
  })

  test('the list of games leads to each one', async ({ page }) => {
    await page.goto(SAMPLE)
    await settled(page)
    await page.locator('#projects').getByRole('link', { name: 'A third sample with a long name' }).click()
    await expect(entry(page, 'sample-tall')).toBeFocused()
    await expect(entry(page, 'sample-tall')).toBeInViewport()
    await expect(page).toHaveURL(/#project-sample-tall$/)
  })

  test('media is fetched only near the screen, one picture at a time, and video stops out of view', async ({ page, browserName }) => {
    await page.goto(SAMPLE)
    await expect(page.locator('[data-entry]')).toHaveCount(4)
    expect(await page.locator('[data-entry] :is(img, video)').count()).toBe(0)

    await glide(page, '#project-sample-full')
    const game = entry(page, 'sample-full')
    await expect(game.locator('video, img')).toHaveCount(1)
    const video = game.locator('video')
    const paused = () => video.evaluate((v: HTMLVideoElement) => v.paused)
    // Playwright's WebKit for Windows cannot play video; there the poster takes its place
    if (browserName !== 'webkit') {
      await expect.poll(paused).toBe(false)
      await game.getByRole('button', { name: /Pause/ }).click()
      await expect.poll(paused).toBe(true)
      await game.getByRole('button', { name: /Play/ }).click()
      await expect.poll(paused).toBe(false)
      await glide(page, '#skills')
      await expect.poll(paused).toBe(true)
      await glide(page, '#project-sample-full')
    }
    await game.getByRole('button', { name: /Picture 3 of 3/ }).click()
    await expect(game.getByRole('img', { name: 'Screenshot one, a test picture' })).toBeVisible()
    if (browserName !== 'webkit') await expect.poll(paused).toBe(true)
    // The picture in between was never asked for
    await expect(game.locator('img[alt^="Cover"]')).toHaveCount(0)
  })

  test('video waits for the visitor when motion is reduced', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(SAMPLE)
    await glide(page, '#project-sample-full')
    const video = entry(page, 'sample-full').locator('video')
    await page.waitForTimeout(500)
    expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)
    await entry(page, 'sample-full').getByRole('button', { name: /^Play video/ }).click()
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false)
  })

  test('a video that is mostly out of view stops by itself, but plays when asked to', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit')
    await page.goto(SAMPLE)
    await glide(page, '#project-sample-full')
    const game = entry(page, 'sample-full')
    const paused = () => game.locator('video').evaluate((v: HTMLVideoElement) => v.paused)
    await expect.poll(paused).toBe(false)
    // Only the lowest quarter of the room is left on screen
    const { y, height } = (await game.locator('[data-room]').boundingBox())!
    await page.evaluate((by) => scrollBy({ top: by, behavior: 'instant' }), y + height * 0.75)
    await expect.poll(paused).toBe(true)
    await game.getByRole('button', { name: /^Play video/ }).dispatchEvent('click')
    await expect.poll(paused).toBe(false)
  })

  test('the case study opens over the page, keeps the keyboard inside, and gives focus back', async ({ page }) => {
    await page.goto(SAMPLE)
    await glide(page, '#project-sample-full')
    const open = page.getByRole('button', { name: 'Read the case study' })
    const study = page.getByRole('dialog', { name: 'Sample one' })
    await open.click()
    await expect(study).toBeVisible()
    for (const name of ['What it does', 'What was hard', 'Making it run well']) await expect(study.getByRole('heading', { name })).toBeAttached()
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest('dialog')))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(study).toHaveCount(0)
    await expect(open).toBeFocused()
    await open.click()
    await study.getByRole('button', { name: 'Close' }).click()
    await expect(study).toHaveCount(0)
  })

  test('nothing is cut off or runs over the edge at any width', async ({ page }) => {
    await page.goto(SAMPLE)
    await expect(page.locator('[data-entry]')).toHaveCount(4)
    for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1024, 768], [1440, 900], [2560, 1080]] as const) {
      await page.setViewportSize({ width, height })
      const bad = await page.evaluate(() => {
        const wide = [...document.querySelectorAll('#projects :is(h2, h3, p, dt, dd, a, button, [data-room])')]
          .filter((e) => e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)
          .map((e) => e.textContent?.slice(0, 40))
        // Room and facts must stand beside or below each other, never on top. A sticky room is meant to be covered
        const over = [...document.querySelectorAll('[data-entry]')].filter((e) => {
          const room = e.querySelector('[data-room]')!
          if (getComputedStyle(room).position === 'sticky') return false
          const a = room.getBoundingClientRect()
          const b = room.nextElementSibling!.getBoundingClientRect()
          return a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1
        })
        return [...wide, ...over.map((e) => `overlap in ${e.id}`)]
      })
      expect(bad, `at ${width} x ${height}`).toEqual([])
    }
  })
})
