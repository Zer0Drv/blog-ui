import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' })

async function openStage(page) {
  await page.goto('/')
  await expect(page.locator('#featured-title')).toBeVisible()
  await expect(page.locator('.home-stage-art > canvas')).toHaveCount(3)
  await page.evaluate(() => {
    window.stageBreaks = []
    window.addEventListener('blog:mirror-transition', event => {
      const doc = document.scrollingElement
      const mirror = document.querySelector('.mirror-transition')
      window.stageBreaks.push({ distance: doc.scrollHeight - doc.clientHeight - window.scrollY, drawn: !mirror.hidden && mirror.width > 1, ...event.detail })
    })
  })
}

async function scrollToEnd(page) {
  await page.evaluate(() => window.scrollTo({ top: document.scrollingElement.scrollHeight, behavior: 'instant' }))
  await expect.poll(() => page.evaluate(() => document.scrollingElement.scrollHeight - document.documentElement.clientHeight - window.scrollY)).toBeLessThanOrEqual(3)
}

async function pixels(layer) {
  return layer.evaluate(canvas => {
    const reduced = document.createElement('canvas')
    reduced.width = 144
    reduced.height = 96
    const ctx = reduced.getContext('2d')
    ctx.drawImage(canvas, 0, 0, reduced.width, reduced.height)
    const data = ctx.getImageData(0, 0, reduced.width, reduced.height).data
    let hash = 0, weight = 0, horizontal = 0
    for (let i = 0; i < data.length; i += 4) {
      for (let j = 0; j < 4; j++) hash = (Math.imul(hash, 31) + data[i + j]) | 0
      weight += data[i + 3]
      horizontal += (i / 4 % reduced.width) * data[i + 3]
    }
    return { hash, x: weight ? horizontal / weight / reduced.width : 0 }
  })
}

test('the drawn hand changes sides, then breaks the mirror only at the end of the document', async ({ page }) => {
  await openStage(page)
  const crystal = page.locator('canvas.crystal-optics')
  const cards = page.locator('canvas.card-flourish')
  const title = page.locator('#finale-title')
  await expect(page.locator('.home-stage-art :is(img,video)')).toHaveCount(0)
  await expect.poll(async () => (await pixels(cards)).x).toBeGreaterThan(.62)
  const initialFrame = (await pixels(crystal)).hash
  await expect.poll(async () => (await pixels(crystal)).hash).not.toBe(initialFrame)
  const travel = await page.evaluate(() => document.scrollingElement.scrollHeight - document.documentElement.clientHeight)
  await page.mouse.wheel(0, Math.round(travel * .52))
  await expect.poll(async () => (await pixels(cards)).x).toBeLessThan(.32)
  await expect(title).toBeHidden()
  const bounds = await crystal.boundingBox()
  expect(bounds.y).toBe(0)
  expect(bounds.height).toBe(800)
  await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight - innerHeight - 24))
  await expect.poll(async () => (await pixels(cards)).x).toBeCloseTo(.50, 1)
  expect(await page.evaluate(() => window.stageBreaks)).toHaveLength(0)
  await scrollToEnd(page)
  await expect.poll(() => page.evaluate(() => window.stageBreaks.length)).toBe(1)
  await expect(title).toBeVisible()
  await expect(title).toBeInViewport()
  const [impact] = await page.evaluate(() => window.stageBreaks)
  expect(impact.distance).toBeLessThanOrEqual(3)
  expect(impact.drawn).toBe(true)
  expect(impact.clientX).toBeCloseTo(640)
  await expect(page.locator('.mirror-transition')).toBeHidden()
  await page.mouse.wheel(0, -travel - 200)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect.poll(async () => (await pixels(cards)).x).toBeGreaterThan(.62)
  await expect(title).toBeHidden()
  await scrollToEnd(page)
  await expect.poll(() => page.evaluate(() => window.stageBreaks.length)).toBe(2)
})

test('the pause control freezes drawing and preserves access to the articles', async ({ page }) => {
  await openStage(page)
  await page.locator('.hero-motion-toggle').click()
  const crystal = page.locator('canvas.crystal-optics')
  const frozen = (await pixels(crystal)).hash
  await page.mouse.move(100, 310)
  await page.mouse.wheel(0, 250)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
  expect((await pixels(crystal)).hash).toBe(frozen)
  await page.locator('.hero-motion-toggle').click()
  await expect.poll(async () => (await pixels(crystal)).hash).not.toBe(frozen)
  await page.locator('.hero-link').first().click()
  await expect(page).toHaveURL(/\/article\//)
  await expect(page.locator('.home-stage-art')).toHaveCount(0)
})

test('reduced motion keeps the illustrated stage still and opens the footer story directly', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openStage(page)
  const crystal = page.locator('canvas.crystal-optics')
  const initial = (await pixels(crystal)).hash
  await scrollToEnd(page)
  await expect(page.locator('#finale-title')).toBeInViewport()
  expect((await pixels(crystal)).hash).toBe(initial)
  expect(await page.evaluate(() => window.stageBreaks)).toHaveLength(0)
  await expect(page.locator('.hero-motion-toggle')).toHaveCount(0)
})
