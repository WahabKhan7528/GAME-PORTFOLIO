import { expect, test } from '@playwright/test'
import { about, site } from '../src/config/site'
import { chooseTier, FrameGovernor } from '../src/utils/quality'

const widths = [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920, 2560]

test('loads without console errors and shows every section', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  for (const id of ['top', 'about', 'projects', 'skills', 'playground', 'contact']) {
    await expect(page.locator(`#${id}`)).toBeAttached()
  }
  expect(errors).toEqual([])
})

test.describe('before any code has run', () => {
  test.use({ javaScriptEnabled: false })

  test('the whole page can be read, and the menu is not in the way', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText(site.intro)).toBeInViewport()
    for (const { title, text } of about.story) {
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      await expect(page.getByText(text)).toBeVisible()
    }
    for (const name of ['Mossbound', 'What I build with', 'Echo Protocol']) await expect(page.getByRole('heading', { name })).toBeVisible()
    await expect(page.getByRole('link', { name: site.email! })).toBeVisible()
    await expect(page.locator('#menu')).toBeHidden()
  })
})

test('nothing moves when the code takes the page over', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((go) => (release = go))
  await page.route(/assets\/index-.*\.js/, async (route) => {
    await held
    await route.continue()
  })
  await page.route('**/world-*.glb', (route) => route.abort())
  await page.goto('/', { waitUntil: 'commit' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  // Not `fonts.ready`: Firefox and WebKit settle it only when the whole page has loaded, and its code is held back here
  await page.waitForFunction(() => [...document.fonts].some((font) => font.family.replace(/["']/g, '') === 'Archivo' && font.status === 'loaded'))
  // Where every section and the text of the first screen are
  const places = () => page.evaluate(() => ['#about', '#projects', '#skills', '#playground', '#contact', '#top h1', '#top h1 ~ p'].map((s) => Math.round(document.querySelector(s)!.getBoundingClientRect().top + scrollY)))
  const before = await places()
  release()
  await expect(page.locator('html')).toHaveAttribute('data-stage', 'off', { timeout: 30_000 })
  // Without 3D About becomes a plain text, so only what comes before it is compared
  expect((await places()).slice(5)).toEqual(before.slice(5))
  expect((await places())[0]).toBe(before[0])
})

test('nothing jumps when the font arrives late', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium reports what has moved')
  await page.route('**/*.woff2', async (route) => {
    await new Promise((go) => setTimeout(go, 700))
    await route.continue()
  })
  await page.route('**/world-*.glb', (route) => route.abort())
  await page.addInitScript(() => {
    Object.assign(window, { moved: 0 })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) (window as unknown as { moved: number }).moved += (entry as PerformanceEntry & { value: number }).value
    }).observe({ type: 'layout-shift', buffered: true })
  })
  for (const [width, height] of [[320, 568], [360, 740], [390, 844], [768, 1024], [1440, 900]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/', { waitUntil: 'commit' })
    await page.waitForFunction(() => [...document.fonts].some((font) => font.family.replace(/["']/g, '') === 'Archivo' && font.status === 'loaded'))
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => (window as unknown as { moved: number }).moved), `at ${width} x ${height}`).toBeLessThan(0.01)
  }
})

test('Play keeps the room its game will need, so the end of the page stays where it is', async ({ page }) => {
  await page.route('**/world-*.glb', (route) => route.abort())
  for (const [width, height] of [[390, 844], [844, 390], [1280, 720], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-stage', 'off', { timeout: 30_000 })
    const room = () => page.evaluate(() => document.querySelector('#playground')!.getBoundingClientRect().height)
    const before = await room()
    await page.evaluate(() => document.querySelector('#playground')!.scrollIntoView())
    await page.locator('#playground ol button').first().waitFor()
    // The help for the keyboard is a line longer than that for a finger
    expect(Math.abs((await room()) - before), `at ${width} x ${height}`).toBeLessThan(24)
  }
})

test('no horizontal overflow or clipped text at any target width', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 })
    // A new width sets sizes in motion; what counts is where things end up
    await page.evaluate(() => document.getAnimations().forEach((animation) => animation.effect?.getTiming().iterations !== Infinity && animation.finish()))
    const wide = await page.evaluate(() =>
      [...document.querySelectorAll('h1,h1 span,h2,h3,p,a:not(.skip-link),li')]
        .filter((e) => !e.matches('.visually-hidden') && getComputedStyle(e).visibility !== 'hidden')
        .filter((e) => e.getBoundingClientRect().right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline')
        .map((e) => e.textContent?.slice(0, 40)),
    )
    expect(wide, `at ${width}px`).toEqual([])
  }
})

test('reduced motion turns smooth scrolling off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await expect(page.locator('html')).not.toHaveClass(/lenis/)
})

test.describe('quality', () => {
  const base = { cores: 8, memory: 8, coarsePointer: false, saveData: false, cssPixels: 2e6 }

  test('first guess suits the device', () => {
    expect(chooseTier({ ...base, gpu: 'ANGLE (Intel, Intel(R) UHD Graphics)' })).toBe('balanced')
    expect(chooseTier({ ...base, gpu: 'NVIDIA GeForce RTX 4060' })).toBe('high')
    expect(chooseTier({ ...base, gpu: 'Google SwiftShader' })).toBe('low')
    expect(chooseTier({ ...base, coarsePointer: true, memory: 3, cores: 8 })).toBe('low')
  })

  test('governor steps down on slow frames and never retries a failed tier', () => {
    const governor = new FrameGovernor('high')
    const run = (ms: number, frames: number) => {
      const changes = []
      for (let i = 0; i < frames; i++) {
        const next = governor.sample(ms)
        if (next) changes.push(next)
      }
      return changes
    }
    expect(run(33, 90)).toEqual(['balanced'])
    expect(run(16, 45 * 40)).toEqual([])
    expect(run(33, 90)).toEqual(['low'])
    expect(run(16, 45 * 40)).toEqual([])
  })

  test('governor ignores idle gaps', () => {
    const governor = new FrameGovernor('balanced')
    for (let i = 0; i < 500; i++) expect(governor.sample(1000)).toBeNull()
  })
})
