import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' })

test('the ace turns at the center before the mirror breaks, and scrolling back deals the hand again', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.optics-sigil__outer')).toBeVisible()
  const stage = page.locator('.hero')
  const cards = page.locator('.card-flourish')
  const ring = page.locator('.optics-sigil__outer')
  const angle = () => cards.evaluate(e => parseFloat(getComputedStyle(e).getPropertyValue('--turn-angle')))
  const travel = await page.locator('.hero-scroll-stage').evaluate(e => e.offsetHeight - e.querySelector('.hero').offsetHeight)
  await page.evaluate(() => {
    window.fractures = []
    window.addEventListener('blog:mirror-transition', e => window.fractures.push({ ...e.detail, angle: getComputedStyle(document.querySelector('.card-flourish')).getPropertyValue('--turn-angle') }))
  })
  await expect.poll(angle).toBe(180)
  const rotation = await ring.getAttribute('transform')
  await expect.poll(() => ring.getAttribute('transform')).not.toBe(rotation)
  await page.mouse.move(260, 210)
  const pan = () => page.locator('.hero-projection').evaluate(e => parseFloat(e.style.getPropertyValue('--stage-pan-x')))
  await expect.poll(pan).toBeLessThan(-1)
  await page.mouse.move(1110, 290)
  await expect.poll(pan).toBeGreaterThan(1)

  await page.mouse.wheel(0, Math.round(travel * .66))
  await expect.poll(angle).toBeLessThan(100)
  await expect.poll(angle).toBeGreaterThan(70)
  const centers = await stage.evaluate(e => {
    const stageBox = e.getBoundingClientRect()
    const card = e.querySelector('.stage-card--ace').getBoundingClientRect()
    const sigil = e.querySelector('.optics-sigil').getScreenCTM()
    const x = stageBox.left + stageBox.width / 2
    const y = stageBox.top + stageBox.height / 2
    return [Math.abs(card.left + card.width / 2 - x), Math.abs(card.top + card.height / 2 - y), Math.abs(sigil.e - x), Math.abs(sigil.f - y)]
  })
  expect(Math.max(...centers)).toBeLessThan(9)
  expect(await page.evaluate(() => window.fractures.length)).toBe(0)
  await page.mouse.wheel(0, Math.round(travel * .23))
  await expect.poll(() => page.evaluate(() => window.fractures.length)).toBe(1)
  expect(await page.evaluate(() => parseFloat(window.fractures[0].angle))).toBe(0)
  await expect(page.locator('.mirror-transition')).toBeVisible()
  await expect(page.locator('.mirror-transition')).toBeHidden()
  await page.mouse.wheel(0, -travel)
  await expect.poll(angle).toBe(180)
  await expect.poll(() => cards.evaluate(e => Number(getComputedStyle(e).getPropertyValue('--spread')))).toBe(1)
  expect(await page.evaluate(() => window.fractures.length)).toBe(1)
})

test('pausing the stage freezes the optics and leaves the article accessible', async ({ page }) => {
  await page.goto('/')
  const video = page.locator('video.hero-stage')
  await expect.poll(() => video.evaluate(e => e.currentTime)).toBeGreaterThan(.1)
  await page.locator('.hero-motion-toggle').click()
  await expect.poll(() => video.evaluate(e => e.paused)).toBe(true)
  const ring = page.locator('.optics-sigil__outer')
  const stopped = await ring.getAttribute('transform')
  await page.mouse.move(990, 350)
  await page.mouse.wheel(0, 190)
  await page.waitForTimeout(200)
  expect(await ring.getAttribute('transform')).toBe(stopped)
  await page.locator('.hero-link').click()
  await expect(page).toHaveURL(/\/article\//)
  await expect(page.locator('.stage-cursor')).toHaveCount(1)
})
