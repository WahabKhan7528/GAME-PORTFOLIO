import { expect, type Page, test } from '@playwright/test'

const menu = (page: Page) => page.getByRole('button', { name: /^(Menu|Close menu)/ })
const item = (page: Page, name: string) => page.locator('#menu').getByRole('link', { name: new RegExp(`^${name}`) })

/** Scrolls in steps, as a person does; the menu reacts to direction. */
async function scrollTo(page: Page, screens: number) {
  await page.evaluate(async (to) => {
    const from = scrollY
    for (let i = 1; i <= 10; i++) {
      window.scrollTo({ top: from + ((to * innerHeight - from) * i) / 10, behavior: 'instant' })
      await new Promise(requestAnimationFrame)
    }
  }, screens)
}

test.beforeEach(async ({ page }) => {
  // The 3D scene has its own tests; without it these are quick and steady
  await page.route('**/world-*.glb', (route) => route.abort())
  await page.goto('/')
})

test('opens, shows where you are, and closes in every usual way', async ({ page }) => {
  await expect(item(page, 'Skills')).toBeHidden()
  await menu(page).click()
  await expect(menu(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(item(page, 'World')).toHaveAttribute('aria-current', 'location')

  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(menu(page)).toBeFocused()

  await menu(page).click()
  await page.mouse.click(20, 500)
  await expect(menu(page)).toHaveAttribute('aria-expanded', 'false')

  await menu(page).click()
  await menu(page).click()
  await expect(menu(page)).toHaveAttribute('aria-expanded', 'false')
})

test('a section link closes the menu, scrolls there and moves focus', async ({ page }) => {
  await menu(page).click()
  await item(page, 'Skills').click()
  await expect(page.locator('#skills')).toBeFocused()
  await expect(page).toHaveURL(/#skills$/)
  await expect(page.locator('#skills')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Menu, now at Skills' })).toHaveAttribute('aria-expanded', 'false')
})

test('a long way is a ride in the lift, a short one is scrolled, and without motion there are no doors', async ({ page }) => {
  await page.locator('#playground h3').waitFor({ state: 'attached' })
  // The doors take themselves away again, so they are watched for from inside the page
  await page.evaluate(() => {
    Object.assign(window, { doors: [] as string[] })
    new MutationObserver((changes) => {
      for (const { addedNodes } of changes) for (const node of addedNodes) if (node instanceof HTMLElement && node.ariaHidden === 'true') (window as unknown as { doors: string[] }).doors.push(node.textContent!)
    }).observe(document.body, { childList: true })
  })
  const doors = () => page.evaluate(() => (window as unknown as { doors: string[] }).doors)
  await menu(page).click()
  await item(page, 'Contact').click()
  await expect(page.locator('#contact')).toBeFocused()
  await expect.poll(doors).toEqual(['ContactContact'])
  await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('#contact')!.getBoundingClientRect().top))).toBeLessThan(2)
  await expect(page.locator('body > [aria-hidden=true]')).toHaveCount(0)

  // Play is the section above
  await menu(page).click()
  await item(page, 'Play').click()
  await expect(page.locator('#playground')).toBeInViewport({ ratio: 0.5 })
  expect(await doors()).toHaveLength(1)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await menu(page).click()
  await item(page, 'World').click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  expect(await doors()).toHaveLength(1)
})

test('closed links cannot be reached with the keyboard; open ones follow the button', async ({ page, browserName }) => {
  // Safari only tabs to links when a system setting is on
  test.skip(browserName === 'webkit')
  await menu(page).focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('#menu')).not.toBeFocused()
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Play', exact: true })).toBeFocused()
  await menu(page).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(item(page, 'World')).toBeFocused()
})

test('docks while reading down and extends again on the way up', async ({ page }) => {
  const header = page.getByRole('banner')
  await expect(header).toHaveAttribute('data-mode', 'landing')
  await scrollTo(page, 1.6)
  await expect(header).toHaveAttribute('data-mode', 'docked')
  await scrollTo(page, 1.3)
  await expect(header).toHaveAttribute('data-mode', 'extended')
  await scrollTo(page, 0)
  await expect(header).toHaveAttribute('data-mode', 'landing')
})

test('motion can be switched off, and the choice is remembered', async ({ page }) => {
  await menu(page).click()
  const motion = page.getByRole('switch', { name: /Motion/ })
  await expect(motion).toHaveAttribute('aria-checked', 'true')
  await motion.click()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
})

test('fits and works at every width', async ({ page }) => {
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1280, 720], [2560, 1080]] as const) {
    await page.setViewportSize({ width, height })
    await menu(page).click()
    await expect(menu(page)).toHaveAttribute('aria-expanded', 'true')
    for (const name of ['World', 'About', 'Projects', 'Skills', 'Play', 'Contact']) {
      const box = (await item(page, name).boundingBox())!
      expect(box.x, `${name} at ${width}`).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, `${name} at ${width}`).toBeLessThanOrEqual(width)
      expect(box.y, `${name} at ${width}`).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height, `${name} at ${width}`).toBeLessThanOrEqual(height)
      expect(box.height, `${name} at ${width} is tall enough to tap`).toBeGreaterThanOrEqual(36)
    }
    await page.keyboard.press('Escape')
  }
})

test('Projects lists games being made, Play the ones to try here, and neither repeats the other', async ({ page }) => {
  // Both are chunks of their own and may still be on their way
  for (const id of ['projects', 'playground']) await page.locator(`#${id} h3`).first().waitFor({ state: 'attached' })
  const titles = (id: string) => page.locator(`#${id} h3`).allTextContents()
  const [projects, play] = [await titles('projects'), await titles('playground')]
  expect(projects).toContain('Mossbound')
  expect(play).toContain('Echo Protocol')
  expect(projects.filter((title) => play.includes(title))).toEqual([])
})
