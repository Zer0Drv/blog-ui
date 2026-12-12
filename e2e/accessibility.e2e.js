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
  await expect(page.getByRole('textbox', { name: '搜索文章', exact: true })).toBeVisible()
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
  await expect(page.getByRole('status')).toContainText('共找到')
  await checkAccessibility(page, info)
})

test('sign-in meets automated WCAG 2.1 AA checks', async ({ page }, info) => {
  await page.goto('/login')
  await expect(page.getByRole('button', { name: '登录', exact: true })).toBeVisible()
  await checkAccessibility(page, info)
})

async function signInAuthor(page) {
  const fixture = JSON.parse(await readFile('e2e-artifacts/fixture.json', 'utf8'))
  const response = await page.request.post('/api/auth/login', {
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
    data: { username: fixture.accounts.author, password: 'Browser-e2e-passw0rd!' }
  })
  expect(response.ok()).toBeTruthy()
  expect((await response.json()).code).toBe('200')
  return fixture
}

async function tabTo(page, target) {
  await expect(target).toBeVisible()
  for (let i = 0; i < 50; i++) {
    await page.keyboard.press('Tab')
    if (await target.evaluate(element => document.activeElement === element)) return
  }
  await expect(target).toBeFocused()
}

test('keyboard opens an article from the home page', async ({ page }) => {
  const fixture = JSON.parse(await readFile('e2e-artifacts/fixture.json', 'utf8'))
  await page.goto('/')
  const article = page.getByRole('link', { name: `E2E public ${fixture.runId}` })
  await tabTo(page, article)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Browser fixture' })).toBeVisible()
})

test('author can open notifications by keyboard and access WCAG 2.1 AA views', async ({ page }, info) => {
  await signInAuthor(page)
  await page.goto('/')
  await tabTo(page, page.getByRole('button', { name: /^通知中心/ }))
  await page.keyboard.press('Space')
  await expect(page.getByRole('heading', { name: '通知中心' })).toBeVisible()
  await expect(page.locator('.notifications .el-empty, .notify-item').first()).toBeVisible()
  await checkAccessibility(page, info)

  await page.goto('/settings')
  await expect(page.getByRole('switch', { name: '订阅新文章' })).toBeEnabled()
  // CI 固定的 df5d9a7 尚未提供 /auth/sessions，等待设备区显示其最终状态后再扫描。
  const devices = page.locator('.session-devices')
  const retry = devices.getByRole('alert').filter({ hasText: '无法读取登录设备。' })
    .getByRole('button', { name: '重试', exact: true })
  await expect(devices.locator('.device').first().or(retry)).toBeVisible()
  await expect(page.getByText('正在读取安全设置…')).toHaveCount(0)
  await checkAccessibility(page, info)

  await page.goto('/editor/new')
  await expect(page.getByPlaceholder('请输入文章标题')).toBeEnabled()
  await expect(page.getByRole('textbox', { name: 'Markdown 正文' })).toBeVisible()
  await checkAccessibility(page, info)
})

test.describe('mobile navigation', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  async function checkWidth(page) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  }

  test('search, messages and attachment groups remain accessible', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: 'Blog' })).toBeVisible()
    await checkWidth(page)
    const fixture = await signInAuthor(page)
    await page.goto('/messages')
    await expect(page.locator('.conv-empty, .conv-item').first()).toBeVisible()
    await checkWidth(page)
    await page.getByRole('link', { name: '全站搜索' }).tap()
    await expect(page).toHaveURL(/\/search$/)

    const name = `分组-${fixture.runId}`
    await page.goto('/my/attachments')
    await tabTo(page, page.getByRole('button', { name: '新建', exact: true }))
    await page.keyboard.press('Enter')
    const input = page.locator('.el-message-box input')
    await expect(input).toBeFocused()
    await page.keyboard.insertText(name)
    await page.keyboard.press('Enter')
    const manage = page.getByRole('button', { name: `管理分组：${name}`, exact: true })
    await tabTo(page, manage)
    await checkWidth(page)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('menuitem', { name: '重命名' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(input).toHaveValue(name)
    await page.keyboard.press('Escape')
    await expect(input).toBeHidden()
    await manage.tap()
    await page.getByRole('menuitem', { name: '删除' }).tap()
    await page.locator('.el-message-box').getByRole('button', { name: '删除' }).tap()
    await expect(manage).toHaveCount(0)
  })
})
