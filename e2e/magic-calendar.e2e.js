import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

const range = '/search?publishedFrom=2028-02-15&publishedTo=2028-03-02'
const popup = page => page.locator('.date-popover[role="dialog"]')
const day = (panel, iso) => panel.locator(`button[data-date="${iso}"]`)

test('the wand follows the calendar through a month change and a search submits the selected leap day', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(range)
  const trigger = page.locator('#search-from-trigger')
  const cursor = page.locator('.stage-cursor')
  const panel = popup(page)

  async function expectWand(control) {
    await control.hover()
    await expect(control).toHaveCSS('cursor', 'none')
    await expect(cursor).toHaveClass(/stage-cursor--visible/)
    await expect(cursor).toHaveClass(/stage-cursor--locked/)
    const { x, y, width, height } = await control.boundingBox()
    await expect.poll(() => cursor.locator('.stage-cursor__wand').evaluate((svg, point) => {
      const tip = new DOMPoint(11, 11).matrixTransform(svg.getScreenCTM())
      return Math.hypot(tip.x - point.x, tip.y - point.y)
    }, { x: x + width / 2, y: y + height / 2 })).toBeLessThan(2)
  }

  await expectWand(trigger)
  await trigger.click()
  await expect(panel).toBeVisible()
  await expectWand(panel.locator('.date-next'))
  await panel.locator('.date-next').click()
  await expect(day(panel, '2028-03-02')).toBeEnabled()
  const outsideRange = day(panel, '2028-03-03')
  await expect(outsideRange).toBeDisabled()
  await outsideRange.hover()
  await expect(cursor).toHaveClass(/stage-cursor--visible/)
  await expect(cursor).not.toHaveClass(/stage-cursor--locked/)
  await panel.locator('.date-prev').click()
  const leapDay = day(panel, '2028-02-29')
  await expectWand(leapDay)
  await expect.poll(() => leapDay.evaluate(button => {
    const highlight = button.closest('.glide-menu').querySelector('.glide-menu__pill').getBoundingClientRect()
    const cell = button.getBoundingClientRect()
    return Math.hypot(highlight.x - cell.x, highlight.y - cell.y)
  })).toBeLessThan(2)
  await leapDay.click()
  await expect(panel).toHaveCount(0)
  await expect(page.locator('#search-from')).toHaveValue('2028-02-29')
  await page.locator('.search-form button[type="submit"]').click()
  await expect(page).toHaveURL(/publishedFrom=2028-02-29/)
})

test('closing the calendar inside the scheduling dialog preserves the wall clock time and leaves the editor open', async ({ page }) => {
  const fixture = JSON.parse(await readFile('e2e-artifacts/fixture.json', 'utf8'))
  const login = await page.request.post('/api/auth/login', {
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
    data: { username: fixture.accounts.author, password: 'Browser-e2e-passw0rd!' }
  })
  expect((await login.json()).code).toBe('200')
  await page.goto('/editor/new')
  await page.locator('.workspace-header .ui-button--primary').click()
  await page.locator('input[name="publishMode"][value="schedule"]').check()
  const field = page.locator('#article-publish-time')
  const trigger = page.locator('#article-publish-time-trigger')
  const panel = popup(page)
  await field.fill('2096-02-21T13:14:15')
  await trigger.click()
  await day(panel, '2096-02-29').click()
  await panel.locator('.date-time').fill('17:08:06')
  await panel.locator('.date-apply').click()
  await expect(field).toHaveValue('2096-02-29T17:08:06')
  await trigger.click()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(field).toHaveValue('2096-02-29T17:08:06')
})

test.describe('touch calendar', () => {
  test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true, locale: 'ja-JP', reducedMotion: 'reduce' })
  test('fits the viewport and selects a date by touch', async ({ page }) => {
    await page.goto(range)
    await page.locator('#search-to-trigger').tap()
    const panel = popup(page)
    await expect(panel).toBeVisible()
    const rect = await panel.boundingBox()
    expect(rect.x).toBeGreaterThanOrEqual(0)
    expect(rect.x + rect.width).toBeLessThanOrEqual(320)
    await day(panel, '2028-03-01').tap()
    await expect(page.locator('#search-to')).toHaveValue('2028-03-01')
    await expect(page.locator('.stage-cursor')).toBeHidden()
  })
})
