import { expect, type Page, test } from '@playwright/test'
import { storyOffset, storyPose } from '../src/three/stage/arrange'
import { frameFor, storeys } from '../src/three/stage/director'
import { about } from '../src/config/site'
import { skillModules } from '../src/config/skills'
import { worldParts } from '../src/three/world/parts'

test.describe('the building behind the story', () => {
  test('there is one stage of the drawing for every entry of the story', () => {
    expect(about.story).toHaveLength(storeys)
    expect(skillModules).toHaveLength(3)
  })

  test('starts and ends with every part in place, and has only the foundation in between', () => {
    for (const part of worldParts) {
      expect(Math.abs(storyOffset(part, 0).by), part).toBe(0)
      expect(Math.abs(storyOffset(part, storeys).by), part).toBeLessThan(0.001)
    }
    const present = worldParts.filter((part) => !storyOffset(part, 1).gone && part !== 'load')
    expect(present).toEqual(['base', 'drift'])
  })

  test('the camera never jumps', () => {
    const { drawing } = frameFor(1440, 900)
    let last = storyPose(drawing, 0, false)
    expect(last).toEqual(drawing)
    for (let q = 0.01; q <= storeys; q += 0.01) {
      const next = storyPose(drawing, q, false)
      expect(Math.abs(next.azimuth - last.azimuth)).toBeLessThan(2.5)
      expect(Math.abs(next.height / last.height - 1)).toBeLessThan(0.03)
      last = next
    }
  })
})

async function bring(page: Page, selector: string, to: number) {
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
}

/** Pixels with real colour in them, right half of the screen. The site itself has none. */
async function coloured(page: Page) {
  const png = await page.screenshot()
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
    const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!
    c.drawImage(image, 0, 0)
    const { data: px } = c.getImageData(image.width / 2, 0, image.width / 2, image.height)
    let n = 0
    for (let i = 0; i < px.length; i += 4) if (Math.max(px[i]!, px[i + 1]!, px[i + 2]!) - Math.min(px[i]!, px[i + 1]!, px[i + 2]!) > 60) n++
    return n
  }, png.toString('base64'))
}

test.describe('sections', () => {
  test.describe.configure({ timeout: 90_000 })

  test('titles stay whole sentences for everybody, however they are cut up to be moved', async ({ page }) => {
    await page.route('**/world-*.glb', (route) => route.abort())
    await page.goto('/')
    await bring(page, '#about', 0.2)
    await expect(page.locator('#about h2 .slot').first()).toBeAttached()
    await expect(page.getByRole('heading', { name: about.statement, exact: true })).toBeVisible()
    await page.locator('#projects h2').waitFor({ state: 'attached' })
    await bring(page, '#projects', 0)
    await expect(page.getByRole('heading', { name: 'Projects', exact: true })).toBeVisible()
    // Another width breaks the lines elsewhere, and the sentence is still the same
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByRole('heading', { name: about.statement, exact: true })).toBeAttached()
  })

  test('the story can be read without 3D and without motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.route('**/world-*.glb', (route) => route.abort())
    await page.goto('/')
    for (const { title, text } of about.story) {
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      await expect(page.getByText(text)).toBeVisible()
    }
    for (const { title, skills } of skillModules) {
      const group = page.locator('[data-module]').filter({ has: page.getByRole('button', { name: title }) })
      await expect(group.getByRole('listitem')).toHaveCount(skills.length)
    }
    // Which skills are established is said in words too, not only by the mark
    await expect(page.locator('#skills').getByRole('listitem').filter({ hasText: /^Unity/ }).last()).toHaveText('Unity, building now')
  })

  test('choosing a group of skills builds its part of the building in colour', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-stage', 'live', { timeout: 60_000 })
    await bring(page, '#skills', -0.25)
    const web = page.getByRole('button', { name: 'Web and software' })
    await expect(page.getByRole('button', { name: 'Game development' })).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => coloured(page), { timeout: 20_000 }).toBeGreaterThan(400)
    await web.click()
    await expect(web).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => coloured(page), { timeout: 20_000 }).toBeGreaterThan(400)
  })

  test('About is a drawing: ink on paper and no colour', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-stage', 'live', { timeout: 60_000 })
    await bring(page, '[data-storey]:nth-child(3)', 0)
    await page.waitForTimeout(1500)
    expect(await coloured(page)).toBeLessThan(20)
  })
})
