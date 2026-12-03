import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' })

async function openStage(page) {
  await page.goto('/')
  await expect(page.locator('#featured-title')).toBeVisible()
  await expect(page.locator('.home-stage-art > canvas')).toHaveCount(3)
}

async function openReadingStage(page) {
  // The isolated backend seeds one public article. Four summaries give the
  // homepage two reading stops and a second card to turn to in the gallery.
  await page.route(url => url.pathname === '/api/articles' && url.searchParams.get('page') === '1', async route => {
    const response = await route.fetch()
    if (!response.ok()) return route.fulfill({ response })
    const body = await response.json()
    const records = body.data?.records
    if (!Array.isArray(records) || records.length === 0 || records.length >= 4) {
      return route.fulfill({ response })
    }
    const padded = [...records]
    while (padded.length < 4) {
      const number = padded.length + 1
      padded.push({
        ...records[0], id: -number, slug: 'e2e-stage-card-' + number,
        title: 'Stage reading fixture ' + number, isTop: 0, isRecommended: 0
      })
    }
    await route.fulfill({ response, json: {
      ...body, data: { ...body.data, records: padded, total: Math.max(body.data.total, padded.length) }
    } })
  }, { times: 1 })
  await openStage(page)
}

function scroll(page, y) {
  return page.evaluate(top => window.scrollTo({top, behavior: 'instant'}), y)
}

async function runway(page) {
  return page.locator('.stage-finale').evaluate(el => {
    const frame = el.querySelector('.finale-frame')
    return {
      start: scrollY + el.getBoundingClientRect().top - parseFloat(getComputedStyle(frame).top),
      length: el.offsetHeight - frame.offsetHeight
    }
  })
}

async function scrub(page, geometry, fraction) {
  await scroll(page, geometry.start + geometry.length * fraction)
  await expect.poll(() => page.locator('.mirror-transition').evaluate((el, target) => Math.abs(Number(el.dataset.progress) - target), fraction)).toBeLessThan(.002)
}

async function pixels(layer) {
  return layer.evaluate(canvas => {
    const small = document.createElement('canvas')
    small.width = 144
    small.height = 96
    const ctx = small.getContext('2d')
    ctx.drawImage(canvas, 0, 0, small.width, small.height)
    const data = ctx.getImageData(0, 0, small.width, small.height).data
    let hash = 0, weight = 0, horizontal = 0
    for (let i = 0; i < data.length; i += 4) {
      for (let j = 0; j < 4; j++) hash = (Math.imul(hash, 31) + data[i + j]) | 0
      weight += data[i + 3]
      horizontal += (i / 4 % small.width) * data[i + 3]
    }
    return { hash, x: weight ? horizontal / weight / small.width : 0 }
  })
}

test('reaching each article holds its position between the translucent entrance and exit', async ({ page }) => {
  await openReadingStage(page)
  const rows = page.locator('[data-reading-track] > .article-row')
  const row = rows.first()
  const title = row.locator('.row-title-text')
  const layout = await row.evaluate(el => {
    const track = el.parentElement
    return {
      start: scrollY + track.getBoundingClientRect().top - parseFloat(getComputedStyle(el).top),
      hold: track.offsetHeight - el.offsetHeight
    }
  })
  const opacity = () => title.evaluate(el => Number(getComputedStyle(el).opacity))
  expect(layout.hold).toBeGreaterThan(150)
  await scroll(page, layout.start - 290)
  await expect(row).toHaveAttribute('data-reading-state', 'arriving')
  await expect.poll(opacity).toBeGreaterThan(0)
  await expect.poll(opacity).toBeLessThan(.95)
  await scroll(page, layout.start + 20)
  await expect(row).toHaveAttribute('data-reading-state', 'held')
  await expect.poll(opacity).toBe(1)
  const seat = await row.boundingBox()
  const beam = () => row.evaluate(el => getComputedStyle(el, '::before').transform)
  const beamAtRest = await beam()
  const cards = page.locator('.card-flourish')
  const handAtRest = (await pixels(cards)).x
  await scroll(page, layout.start + layout.hold - 15)
  await expect(row).toHaveAttribute('data-reading-state', 'held')
  expect(Math.abs((await row.boundingBox()).y - seat.y)).toBeLessThan(2)
  expect(Math.abs((await pixels(cards)).x - handAtRest)).toBeLessThan(.015)
  await scroll(page, layout.start + layout.hold + 150)
  await expect(row).toHaveAttribute('data-reading-state', 'leaving')
  await expect.poll(opacity).toBeLessThan(.9)
  await expect.poll(beam).not.toBe(beamAtRest)
  const second = rows.nth(1)
  expect(Math.abs((await second.boundingBox()).x - seat.x)).toBeGreaterThan(150)
  await scroll(page, layout.start + layout.hold / 2)
  await expect(row).toHaveAttribute('data-reading-state', 'held')
  await expect.poll(opacity).toBe(1)
})

test('the reading table opens real articles from the deck and keeps the full archive reachable', async ({ page }) => {
  const fetched = []
  page.on('request', request => fetched.push(new URL(request.url()).pathname))
  await openReadingStage(page)
  const home = page.locator('.home')
  await expect(home.locator('[role=search], input[type=search], select, .index-pager, .row-tags, .index-filters')).toHaveCount(0)
  expect(fetched.filter(path => /^\/api\/(categories|tags)(\/|$)/.test(path))).toEqual([])
  await expect(home.locator('.hero-kicker .motion-text--echo .motion-text__source')).toHaveText(/\S/)
  await expect(home.locator('.row-meta time .motion-text--decrypt').first()).toBeAttached()
  const archive = home.locator('a[href="/archives"]')
  await expect(archive).toHaveAttribute('href', '/archives')
  const deck = home.locator('.arc-gallery')
  await expect(deck.getByRole('heading')).toHaveAccessibleName(/\S/)
  const active = deck.locator('.arc-card--active')
  await deck.scrollIntoViewIfNeeded()
  const first = await active.getAttribute('href')
  const firstTitle = await active.locator('.arc-title').innerText()
  await deck.getByRole('button').last().click()
  await expect(active).not.toHaveAttribute('href', first)
  await active.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(active).toHaveAttribute('href', first)
  await expect(active).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(url => url.pathname === first)
  await expect(page.getByRole('heading', { level: 1, name: firstTitle, exact: true })).toBeVisible()
})

test('scrubbing the finale holds and reverses the same glass cuts, impact and shards', async ({ page }) => {
  await openStage(page)
  const range = await runway(page)
  const mirror = page.locator('.mirror-transition')
  const title = page.locator('#finale-title')
  const cards = page.locator('.card-flourish')
  const crystal = page.locator('.crystal-optics')
  expect(range.length).toBeGreaterThan(650)
  await expect.poll(async () => (await pixels(cards)).x).toBeGreaterThan(.62)
  await scroll(page, range.start * .53)
  await expect.poll(async () => (await pixels(cards)).x).toBeLessThan(.32)
  await expect(mirror).toBeHidden()
  await scrub(page, range, .19)
  await expect(mirror).toHaveAttribute('data-phase', 'charge')
  await expect.poll(async () => (await pixels(cards)).x).toBeCloseTo(.50, 1)
  await expect(title).toBeHidden()
  await scrub(page, range, .65)
  await expect(mirror).toHaveAttribute('data-phase', 'cracks')
  const cracks = await pixels(mirror)
  // Let more than the old timed charge elapse without any scroll input.
  await page.waitForTimeout(2400)
  expect(await pixels(mirror)).toEqual(cracks)
  await expect(title).toBeHidden()
  await scrub(page, range, .755)
  await expect(mirror).toHaveAttribute('data-phase', 'impact')
  await scrub(page, range, .87)
  await expect(mirror).toHaveAttribute('data-phase', 'shards')
  const shards = await pixels(mirror)
  const ink = () => title.evaluate(el => getComputedStyle(el).opacity)
  await expect.poll(ink).not.toBe('1')
  await scrub(page, range, 1)
  await expect(mirror).toBeHidden()
  await expect(title).toBeInViewport()
  await expect.poll(ink).toBe('1')
  for (const layer of [cards, crystal]) {
    const captured = (await pixels(layer)).hash
    await expect.poll(async () => (await pixels(layer)).hash).not.toBe(captured)
  }
  await scrub(page, range, .87)
  expect(await pixels(mirror)).toEqual(shards)
  await scrub(page, range, .65)
  expect(await pixels(mirror)).toEqual(cracks)
  await expect(title).toBeHidden()
  await scrub(page, range, 0)
  await expect(mirror).toBeHidden()
})

test('pausing mid-fracture restores readable text and resuming keeps the scroll position', async ({ page }) => {
  await openStage(page)
  const range = await runway(page)
  await scrub(page, range, .55)
  const toggle = page.locator('.hero-motion-toggle')
  await toggle.click()
  const mirror = page.locator('.mirror-transition')
  await expect(mirror).toBeHidden()
  await expect(page.locator('#finale-title')).toBeVisible()
  const crystal = page.locator('.crystal-optics')
  const frozen = await pixels(crystal)
  await page.mouse.move(71, 370)
  await page.waitForTimeout(170)
  expect(await pixels(crystal)).toEqual(frozen)
  await toggle.click()
  await expect(mirror).toHaveAttribute('data-phase', 'cracks')
  await expect(page.locator('#finale-title')).toBeHidden()
  await scrub(page, range, 1)
  await page.locator('#finale-title a').click()
  await expect(page).toHaveURL(/\/article\//)
  await expect(page.locator('.home-stage-art')).toHaveCount(0)
})

test('reduced motion removes the sticky runway and leaves the footer story readable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openStage(page)
  const crystal = page.locator('.crystal-optics')
  const frozen = await pixels(crystal)
  await expect(page.locator('.finale-frame')).toHaveCSS('position', 'relative')
  await expect(page.locator('.article-row').first()).toHaveCSS('position', 'relative')
  await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight))
  await expect(page.locator('#finale-title')).toBeInViewport()
  expect(await pixels(crystal)).toEqual(frozen)
  await expect(page.locator('.mirror-transition')).toBeHidden()
  await expect(page.locator('.hero-motion-toggle')).toHaveCount(0)
})

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('a touch drag advances the mirror, holds on release, and can scrub backwards', async ({ page }) => {
    await openStage(page)
    const range = await runway(page)
    await scrub(page, range, .35)
    const mirror = page.locator('.mirror-transition')
    const session = await page.context().newCDPSession(page)
    async function drag(from, to) {
      await session.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: 175, y: from}]})
      for (let i = 1; i <= 9; i++) {
        await session.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: 175, y: from + (to - from) * i / 9}]})
        await page.waitForTimeout(24)
      }
      await page.waitForTimeout(180)
      await session.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []})
    }
    const progress = () => mirror.evaluate(el => Number(el.dataset.progress))
    await drag(630, 360)
    await expect.poll(progress).toBeGreaterThan(.45)
    await page.waitForTimeout(200)
    const held = await progress()
    await page.waitForTimeout(500)
    expect(await progress()).toBe(held)
    await drag(370, 600)
    await expect.poll(progress).toBeLessThan(held - .1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await scrub(page, range, 1)
    await page.locator('#finale-title a').tap()
    await expect(page).toHaveURL(/\/article\//)
  })
})
