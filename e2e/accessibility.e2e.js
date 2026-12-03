import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function checkAccessibility(page, info) {
  const { violations } = await new AxeBuilder({ page }).withTags(wcagTags).analyze()

  if (violations.length) {
    await info.attach('axe-violations', {
      body: JSON.stringify(violations, null, 2),
      contentType: 'application/json'
    })
  }

  expect(violations.map(({ id, nodes }) => ({
    rule: id,
    targets: nodes.map(({ target }) => target)
  }))).toEqual([])
}

test('home meets automated WCAG 2.1 AA checks', async ({ page }, info) => {
  const fixture = JSON.parse(await readFile('e2e-artifacts/fixture.json', 'utf8'))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: `E2E public ${fixture.runId}` })).toBeVisible()
  await checkAccessibility(page, info)
})

test('article meets automated WCAG 2.1 AA checks', async ({ page }, info) => {
  const fixture = JSON.parse(await readFile('e2e-artifacts/fixture.json', 'utf8'))
  await page.goto(`/article/${fixture.articles.public}`)
  await expect(page.getByRole('heading', { name: 'Browser fixture' })).toBeVisible()
  await checkAccessibility(page, info)
})

test('search meets automated WCAG 2.1 AA checks', async ({ page }, info) => {
  await page.goto('/search')
  await expect(page.getByRole('main').getByRole('status')).toContainText(/找到 \d+ 篇文章/)
  await checkAccessibility(page, info)
})

test('sign-in meets automated WCAG 2.1 AA checks', async ({ page }, info) => {
  await page.goto('/login')
  await expect(page.getByRole('button', { name: '登录', exact: true })).toBeVisible()
  await checkAccessibility(page, info)
})

test('mobile dark home meets automated WCAG 2.1 AA checks', async ({ page }, info) => {
  const fixture = JSON.parse(await readFile('e2e-artifacts/fixture.json', 'utf8'))
  await page.setViewportSize({ width: 360, height: 800 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('heading', { name: `E2E public ${fixture.runId}` })).toBeVisible()
  await checkAccessibility(page, info)
})
