import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' })

async function openStage(page) {
  await page.goto('/')
  await expect(page.locator('#featured-title')).toBeVisible()
  await expect(page.locator('.home-stage-art > canvas')).toHaveCount(3)
}

async function openReadingStage(page, minimumArticles = 4) {
  // The isolated backend seeds one public article. Four summaries give the
  // homepage two reading stops and a second card to turn to in the gallery.
  await page.route(url => url.pathname === '/api/articles' && url.searchParams.get('page') === '1', async route => {
    const response = await route.fetch()
    if (!response.ok()) return route.fulfill({ response })
    const body = await response.json()
    const records = body.data?.records
    if (!Array.isArray(records) || records.length === 0 || records.length >= minimumArticles) {
      return route.fulfill({ response })
    }
    const padded = [...records]
    while (padded.length < minimumArticles) {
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

function cardPaint(cards) {
  return cards.evaluate(canvas => {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
    let ink = 0, solid = 0, parchment = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]) ink++
      if (data[i + 3] < 175) continue
      solid++
      if (data[i] > 175 && data[i + 1] > 145 && data[i + 2] > 105) parchment++
    }
    return { ink, paleFraction: solid ? parchment / solid : 0 }
  })
}

async function expectOffscreen(page, range, cards, position) {
  await scrub(page, range, position)
  await expect(cards).toHaveAttribute('data-ace-phase', 'offscreen')
  await expect(cards).toHaveAttribute('data-ace-face', 'back')
  await expect(cards).toHaveAttribute('data-ace-on-screen', 'false')
  // Include every physical pixel at the four canvas edges, even a translucent glint.
  await expect.poll(async () => (await cardPaint(cards)).ink).toBe(0)
}

test('article text stays readable while the separator and camera follow the reading stop', async ({ page }) => {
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
  await expect.poll(opacity).toBe(1)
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
  await expect.poll(opacity).toBe(1)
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
  await expect(home.locator('.hero .hero-kicker')).toHaveText(/\S/)
  await expect(home.locator('.row-meta time').first()).toHaveText(/\S/)
  await expect(home.locator('.motion-text, [data-stage-ink], [data-ink-painted]')).toHaveCount(0)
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

test('the article deck defers engraving and only draws the shared foil when the pointer changes', async ({ page }) => {
  await page.addInitScript(() => {
    window.foilDraws = 0
    if (typeof WebGL2RenderingContext === 'undefined') return
    const draw = WebGL2RenderingContext.prototype.drawArrays
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      if (this.canvas.parentElement?.classList.contains('holo-card__foil')) window.foilDraws++
      return draw.apply(this, args)
    }
  })
  await openReadingStage(page, 12)
  const deck = page.locator('#article-deck')
  const active = deck.locator('.arc-card--active.holo-card')
  await expect(active).toBeAttached()
  await expect(deck.locator('canvas')).toHaveCount(0)
  await active.scrollIntoViewIfNeeded()
  await active.hover({ position: { x: 40, y: 75 } })
  const foil = active.locator('.holo-card__foil')
  const lightPosition = () => foil.evaluate(el => el.style.getPropertyValue('--holo-x'))
  await expect.poll(lightPosition).toMatch(/%$/)
  const first = await lightPosition()
  await active.hover({ position: { x: 120, y: 75 } })
  await expect.poll(lightPosition).not.toBe(first)
  const count = await page.evaluate(() => window.foilDraws)
  // Browsers without WebGL use the same pointer coordinates in the CSS foil.
  await expect(deck.locator('.holo-card__foil canvas')).toHaveCount(count ? 1 : 0)
  await page.waitForTimeout(250)
  expect(await page.evaluate(() => window.foilDraws)).toBe(count)
})

test('a clipped card sharpens and fades in continuously as it slides into the hand', async ({ page }) => {
  await openReadingStage(page, 12)
  const stage = page.locator('.arc-stage')
  await stage.scrollIntoViewIfNeeded()
  const bounds = await stage.boundingBox()
  const active = stage.locator('[data-card-slot="0"]')
  const edge = stage.locator('[data-card-slot="2"]')
  const appearance = card => card.evaluate(el => {
    const overlay = getComputedStyle(el, '::after')
    return {
      opacity: Number(getComputedStyle(el).opacity), overlay: overlay.display,
      filter: overlay.backdropFilter, mask: overlay.maskImage
    }
  })
  expect((await appearance(active)).overlay).toBe('none')
  const before = await appearance(edge)
  expect(before.opacity).toBeLessThan(.89)
  expect(before.filter).toMatch(/blur\([1-9]/)
  expect(before.mask).toContain('linear-gradient')
  const startX = bounds.x + bounds.width / 2, y = bounds.y + 80
  await page.mouse.move(startX, y)
  await page.mouse.down()
  await page.mouse.move(startX - 90, y, { steps: 5 })
  const middle = await appearance(edge)
  expect(middle.opacity).toBeGreaterThan(before.opacity)
  expect(middle.filter).not.toBe(before.filter)
  await page.mouse.move(startX - 280, y, { steps: 8 })
  const inside = await appearance(edge)
  expect(inside.opacity).toBeGreaterThan(middle.opacity)
  expect(inside.overlay).toBe('none')
  await page.mouse.up()
})

test('the spinning cursor follows the painted corners of tilted cards and upright controls', async ({ page }) => {
  await openReadingStage(page)
  const stage = page.locator('.arc-stage')
  await stage.scrollIntoViewIfNeeded()
  const corners = page.locator('.stage-cursor__corner')
  const centers = () => corners.evaluateAll(elements => elements.map(el => {
    const rect = el.getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  }))
  const session = await page.context().newCDPSession(page)
  const { root } = await session.send('DOM.getDocument')

  async function expectFreeSpin() {
    const area = await stage.boundingBox()
    const x = area.x + 8, y = area.y + area.height - 8
    await page.mouse.move(x, y)
    await expect(corners.first()).toBeVisible()
    await expect.poll(async () => Math.max(...(await centers()).map(p => Math.hypot(p.x - x, p.y - y)))).toBeLessThan(26)
    const angle = async () => {
      const [left, right] = await centers()
      return Math.atan2(right.y - left.y, right.x - left.x)
    }
    const initial = await angle()
    await expect.poll(async () => Math.abs(Math.sin(await angle() - initial))).toBeGreaterThan(.4)
  }

  async function expectFitted(selector, tilt) {
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector })
    // Chromium supplies the transformed border quad independently of the cursor's geometry code.
    const { model } = await session.send('DOM.getBoxModel', { nodeId })
    const quad = model.border
    const topEdgeRise = quad[3] - quad[1]
    if (tilt === 0) expect(Math.abs(topEdgeRise)).toBeLessThan(1)
    else expect(topEdgeRise * tilt).toBeGreaterThan(12)
    await expect.poll(async () => {
      const points = await centers()
      return Math.max(...points.map((p, i) => Math.hypot(p.x - quad[2 * i], p.y - quad[2 * i + 1])))
    }).toBeLessThan(16)
    return quad
  }

  async function expectCardCorners(size) {
    await expect(corners).toHaveCount(4)
    await expect.poll(() => corners.evaluateAll((elements, size) => elements.every(corner => {
      const paths = corner.querySelectorAll('path')
      if (paths.length !== 2 || getComputedStyle(corner).width !== size) return false
      const [engraving, diamond] = paths
      return engraving.getTotalLength() > 30 && getComputedStyle(engraving).stroke !== 'none'
        && diamond.getBBox().width > 2 && getComputedStyle(diamond).fill !== 'none'
    }), size)).toBe(true)
  }

  await expectFreeSpin()
  await expectCardCorners('8px')
  for (const side of [-1, 1]) {
    const selector = '.arc-card[data-card-slot="' + side + '"]'
    const card = page.locator(selector)
    await card.hover()
    const quad = await expectFitted(selector, side)
    await expect(page.locator('.stage-cursor')).toHaveText('')
    await expectCardCorners('14px')
    if (side === -1) {
      const cx = (quad[0] + quad[4]) / 2, cy = (quad[1] + quad[5]) / 2
      const topWidth = Math.hypot(quad[2] - quad[0], quad[3] - quad[1])
      for (const fraction of [.22, .78]) {
        const x = Math.round(quad[0] + fraction * (quad[4] - quad[0]))
        const y = Math.round(quad[1] + fraction * (quad[5] - quad[1]))
        await page.mouse.move(x, y, { steps: 8 })
        expect(await card.evaluate((el, { x, y }) => el.contains(document.elementFromPoint(x, y)), { x, y })).toBe(true)
        // Default Target Cursor parallax shifts the four corners together by 8%
        // of the pointer's displacement from the card center, preserving its tilt.
        const dx = (x - cx) * .08, dy = (y - cy) * .08
        const fitError = async () => {
          const [tl, tr, br] = await centers()
          const centerError = Math.hypot((tl.x + br.x) / 2 - cx - dx, (tl.y + br.y) / 2 - cy - dy)
          const slopeError = Math.abs((tr.y - tl.y) * (quad[2] - quad[0]) - (tr.x - tl.x) * (quad[3] - quad[1])) / topWidth
          return Math.max(centerError, slopeError)
        }
        await expect.poll(fitError).toBeLessThan(2)
        await page.waitForTimeout(280)
        expect(await fitError()).toBeLessThan(2)
      }
    }
    if (side === 1) {
      // Keep the pointer still while the card moves beneath it.
      await card.evaluate(async el => {
        await el.animate([{ translate: '0 0' }, { translate: '25px 15px' }],
          { duration: 150, fill: 'forwards' }).finished
      })
      await expectFitted(selector, side)
    }
  }
  const button = '.arc-controls button:last-child'
  await page.locator(button).hover()
  await expectFitted(button, 0)
  await expect(page.locator('.stage-cursor')).toHaveText('')
  await expectCardCorners('14px')
  await expectFreeSpin()
  await session.detach()
})

test('the wand stays visible while editing, selecting text and choosing an option', async ({ page }) => {
  await page.goto('/')
  const cursor = page.locator('.stage-cursor')
  const search = page.locator('header input[type="search"]')
  async function expectWand(target) {
    await target.hover()
    await expect(cursor).toBeVisible()
    await expect(cursor).toHaveClass(/stage-cursor--locked/)
    await expect(target).toHaveCSS('cursor', 'none')
    await expect(cursor).toHaveText('')
  }
  await expectWand(search)
  const rect = await search.boundingBox()
  const x = Math.round(rect.x + rect.width / 2), y = Math.round(rect.y + rect.height / 2)
  await page.mouse.click(x, y)
  await expect(cursor.locator('.wand-tip')).toHaveCSS('fill', 'none')
  await expect.poll(() => cursor.locator('.stage-cursor__wand').evaluate((svg, point) => {
    const tip = new DOMPoint(11, 11).matrixTransform(svg.getScreenCTM())
    return Math.hypot(tip.x - point.x, tip.y - point.y)
  }, {x, y})).toBeLessThan(1)
  await search.pressSequentially('mirror quartz')
  await expect(search).toHaveValue('mirror quartz')
  await search.press('Shift+Home')
  expect(await search.evaluate(el => el.value.slice(el.selectionStart, el.selectionEnd))).toBe('mirror quartz')
  await expect(cursor).toBeVisible()
  await expect(search).toHaveCSS('cursor', 'none')
  await search.press('Tab')
  await expect(cursor).toBeHidden()

  await page.locator('#article-deck').scrollIntoViewIfNeeded()
  const deckScroll = await page.evaluate(() => scrollY)
  await page.locator('.preference-menu summary').click()
  const language = page.locator('.preference-panel').getByRole('combobox').first()
  await expectWand(language)
  await language.click()
  const option = page.getByRole('option', {name:'English', exact:true})
  await expect(option).toBeInViewport()
  await expect(page.locator('.site-bar')).toBeInViewport()
  expect(Math.abs(await page.evaluate(() => scrollY) - deckScroll)).toBeLessThan(2)
  await expectWand(option)
  await option.click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
})

async function expectFullBackdrop(page) {
  const backdrop = await page.locator('.crystal-optics').evaluate(canvas => {
    const rect = canvas.getBoundingClientRect()
    const ctx = canvas.getContext('2d')
    const { width, height } = canvas
    const pixels = [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1],
      [width >> 1, 0], [width >> 1, height - 1], [0, height >> 1], [width - 1, height >> 1]]
      .map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data))
    return {
      inset: Math.max(rect.left, rect.top, document.documentElement.clientWidth - rect.right, innerHeight - rect.bottom),
      painted: pixels.every(([r, g, b, a]) => a === 255 && Math.max(r, g, b) > 12),
      variation: Math.max(...[0, 1, 2].map(channel => {
        const values = pixels.map(pixel => pixel[channel])
        return Math.max(...values) - Math.min(...values)
      }))
    }
  })
  expect(backdrop.inset).toBeLessThan(1)
  expect(backdrop.painted).toBe(true)
  expect(backdrop.variation).toBeGreaterThan(12)
}

test('scrubbing the finale holds and reverses the same glass cuts, impact and shards', async ({ page }) => {
  await openStage(page)
  const range = await runway(page)
  const mirror = page.locator('.mirror-transition')
  const title = page.locator('#finale-title')
  const cards = page.locator('.card-flourish')
  const crystal = page.locator('.crystal-optics')
  // Observe the radius supplied to the actual rim drawing call, in CSS pixels.
  const rim = await crystal.evaluateHandle(canvas => {
    const sample = { radius: 0 }
    const ctx = canvas.getContext('2d')
    const drawEllipse = ctx.ellipse.bind(ctx)
    ctx.ellipse = (...args) => {
      if (args[0] === 0 && args[1] === 0 && args[2] === 99 && args[3] === 99) {
        const matrix = ctx.getTransform()
        sample.radius = args[2] * Math.hypot(matrix.a, matrix.b) * canvas.clientWidth / canvas.width
      }
      drawEllipse(...args)
    }
    return sample
  })
  const radius = () => rim.evaluate(sample => sample.radius)
  expect(range.length).toBeGreaterThan(650)
  await expect.poll(async () => (await pixels(cards)).x).toBeGreaterThan(.62)
  for (const travel of [0, .27, .53, .79]) {
    await scroll(page, range.start * travel)
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
    await expect(cards).toHaveAttribute('data-ace-face', 'back')
  }
  await scroll(page, range.start * .53)
  await expect.poll(async () => (await pixels(cards)).x).toBeLessThan(.32)
  await expect(mirror).toBeHidden()
  await scrub(page, range, .19)
  await expect(mirror).toHaveAttribute('data-phase', 'charge')
  await expect(cards).toHaveAttribute('data-ace-face', 'back')
  await expect.poll(radius).toBeGreaterThan(100)
  const neutralRadius = await radius()
  await expect.poll(async () => (await pixels(cards)).x).toBeCloseTo(.50, 1)
  await expect(title).toBeHidden()
  await scrub(page, range, .4)
  await expect(cards).toHaveAttribute('data-ace-phase', 'windup')
  await expect(cards).toHaveAttribute('data-ace-face', 'back')
  await expect.poll(async () => (await pixels(cards)).x).toBeGreaterThan(.65)
  const turningRadius = await radius()
  expect(turningRadius).toBeLessThan(neutralRadius)
  await expectOffscreen(page, range, cards, .58)
  await expectOffscreen(page, range, cards, .63)
  const windupRadius = await radius()
  expect(windupRadius).toBeLessThan(turningRadius)
  await scrub(page, range, .65)
  await expect(mirror).toHaveAttribute('data-phase', 'cracks')
  const cracks = await pixels(mirror)
  const loadedRadius = await radius()
  expect(loadedRadius).toBeLessThan(windupRadius)
  // Let more than the old timed charge elapse without any scroll input.
  await page.waitForTimeout(2400)
  expect(await pixels(mirror)).toEqual(cracks)
  expect(await radius()).toBeCloseTo(loadedRadius, 2)
  await expect(title).toBeHidden()
  await scrub(page, range, .66)
  await expect(cards).toHaveAttribute('data-ace-phase', 'throw')
  await expect(cards).toHaveAttribute('data-ace-face', 'back')
  await scrub(page, range, .70)
  await expect(cards).toHaveAttribute('data-ace-phase', 'throw')
  expect(await radius()).toBeLessThan(loadedRadius)
  expect(await radius()).toBeLessThan(neutralRadius * .93)
  await expectFullBackdrop(page)
  await scrub(page, range, .71)
  await expect(cards).toHaveAttribute('data-ace-face', 'front')
  await expect(cards).toHaveAttribute('data-ace-on-screen', 'true')
  await scrub(page, range, .755)
  await expect(mirror).toHaveAttribute('data-phase', 'impact')
  await expect(cards).toHaveAttribute('data-ace-phase', 'impact')
  await expect(cards).toHaveAttribute('data-ace-face', 'front')
  // The ink on the ace sits on pale stock; the burgundy back has no such field.
  await expect.poll(async () => (await cardPaint(cards)).paleFraction).toBeGreaterThan(.4)
  const impactRadius = await radius()
  expect(impactRadius).toBeGreaterThan(neutralRadius * 1.01)
  await scrub(page, range, .87)
  await expect(mirror).toHaveAttribute('data-phase', 'shards')
  await expect(cards).toHaveAttribute('data-ace-phase', 'released')
  expect(await radius()).toBeLessThan(impactRadius)
  const shards = await pixels(mirror)
  const ink = () => title.evaluate(el => getComputedStyle(el).opacity)
  await expect.poll(ink).toBe('1')
  await scrub(page, range, 1)
  await expect(mirror).toBeHidden()
  await expectFullBackdrop(page)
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
  expect(await radius()).toBeCloseTo(loadedRadius, 2)
  await expectFullBackdrop(page)
  await expectOffscreen(page, range, cards, .63)
  await scrub(page, range, .4)
  await expect(cards).toHaveAttribute('data-ace-face', 'back')
  await expect.poll(async () => (await cardPaint(cards)).ink).toBeGreaterThan(0)
  await expect(title).toBeHidden()
  await scrub(page, range, 0)
  await expect(mirror).toBeHidden()
})

test('pausing mid-fracture restores readable text and resuming keeps the scroll position', async ({ page }) => {
  await openStage(page)
  const range = await runway(page)
  const cards = page.locator('.card-flourish')
  await expectOffscreen(page, range, cards, .6)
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
  await expect(cards).toHaveAttribute('data-ace-face', 'back')
  await expect.poll(async () => (await cardPaint(cards)).ink).toBe(0)
  await expect(page.locator('#finale-title')).toBeHidden()
  await scrub(page, range, 1)
  await page.locator('#finale-title a').click()
  await expect(page).toHaveURL(/\/article\//)
  await expect(page.locator('.home-stage-art')).toHaveCount(0)
})

test('reduced motion removes the sticky runway and leaves the footer story readable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openReadingStage(page)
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
    const cards = page.locator('.card-flourish')
    await expectOffscreen(page, range, cards, .58)
    await expectOffscreen(page, range, cards, .63)
    await scrub(page, range, .705)
    await expectFullBackdrop(page)
    await scrub(page, range, .755)
    await expect(cards).toHaveAttribute('data-ace-face', 'front')
    await expect.poll(async () => (await cardPaint(cards)).paleFraction).toBeGreaterThan(.4)
    await expectOffscreen(page, range, cards, .6)
    await expectFullBackdrop(page)
    await scrub(page, range, 1)
    await page.locator('#finale-title a').tap()
    await expect(page).toHaveURL(/\/article\//)
  })
})
