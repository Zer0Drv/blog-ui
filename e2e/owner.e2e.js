import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { chooseOption } from './choose-option.js'
const password = 'Browser-e2e-passw0rd!'
const headers = { 'X-Requested-With': 'XMLHttpRequest' }
test.use({ locale: 'zh-CN' })

test('owner reauthentication → freeze admin → old session denied → unfreeze; ordinary admin denied', async ({ page, browser }) => {
  const fixture = JSON.parse(await readFile('e2e-artifacts/fixture.json', 'utf8'))
  const admin = await browser.newContext({ baseURL: 'http://127.0.0.1:25173' })
  const login = await admin.request.post('/api/auth/login', { headers, data: { username: fixture.accounts.admin, password } })
  expect((await login.json()).code).toBe('200')
  const forbidden = await admin.request.post(`/api/admin/owner/users/${fixture.accountIds.ADMIN}`, { headers, data: {} })
  expect(forbidden.status()).toBe(403)
  await page.goto('/login')
  await page.getByLabel('用户名', { exact: true }).fill(fixture.accounts.super_admin)
  await page.getByLabel('密码', { exact: true }).fill(password)
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page).toHaveURL('http://127.0.0.1:25173/')
  // Remove only the short access credential: the real interceptor must rotate refresh.
  await page.context().clearCookies({ name: 'AUTH_TOKEN' })
  await page.goto('/admin/users')
  const row = page.getByRole('row').filter({ hasText: fixture.accounts.admin })
  const trigger = row.getByRole('button', { name: '应急处置' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: '管理员应急处置' })
  const operation = dialog.getByRole('combobox', { name: '操作' })
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await expect(dialog).toBeVisible()
    await expect.poll(() => dialog.evaluate(element => {
      const r = element.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return r.width > 0 && r.left >= 0 && r.right <= window.innerWidth &&
        r.top >= 0 && r.bottom <= window.innerHeight && element.contains(hit)
    })).toBe(true)
    await expect.poll(() => dialog.evaluate(element => {
      const actionCells = [...document.querySelectorAll('main tbody td:last-child')]
      const points = [[2, 2], ...actionCells.map(cell => {
        const { left, width, top, height } = cell.getBoundingClientRect()
        return [left + width / 2, top + height / 2]
      })]
      return points.every(([x, y]) => {
        if (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight) return true
        const hit = document.elementFromPoint(x, y)
        return hit && (element.contains(hit) || hit.closest('.ui-dialog-overlay'))
      })
    })).toBe(true)
    await chooseOption(operation, '修正邮箱')
    await expect(dialog.getByRole('textbox', { name: '新邮箱', exact: true })).toBeVisible()
    await page.keyboard.press('Tab')
    await expect.poll(() => dialog.evaluate(element => element.contains(document.activeElement))).toBe(true)
    await page.screenshot({ path: `e2e-artifacts/owner-dialog-${viewport.width}.png` })
  }
  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  await expect(trigger).toBeFocused()
  await page.setViewportSize({ width: 1280, height: 900 })
  await trigger.click()
  await chooseOption(operation, '冻结账号')
  await dialog.getByLabel('你的密码', { exact: true }).fill('incorrect-password')
  await dialog.getByLabel('确认用户名', { exact: true }).fill(fixture.accounts.admin)
  let response = page.waitForResponse(r => r.url().endsWith(`/admin/owner/users/${fixture.accountIds.ADMIN}`) && r.request().method() === 'POST')
  await dialog.getByRole('button', { name: '确认执行' }).click()
  expect((await (await response).json()).code).not.toBe('200')
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('你的密码', { exact: true }).fill(password)
  response = page.waitForResponse(r => r.url().endsWith(`/admin/owner/users/${fixture.accountIds.ADMIN}`) && r.request().method() === 'POST')
  await dialog.getByRole('button', { name: '确认执行' }).click()
  expect((await (await response).json()).code).toBe('200')
  await expect(dialog).not.toBeVisible()
  await expect(row).toContainText('已封禁')
  expect((await admin.request.get('/api/auth/me')).status()).toBe(401)
  expect((await admin.request.post('/api/auth/refresh', { headers })).status()).toBe(401)
  await trigger.click()
  await chooseOption(operation, '解冻账号')
  await dialog.getByLabel('你的密码', { exact: true }).fill(password)
  await dialog.getByLabel('确认用户名', { exact: true }).fill(fixture.accounts.admin)
  await dialog.getByRole('button', { name: '确认执行' }).click()
  await expect(dialog).not.toBeVisible()
  await expect(row).toContainText('正常')
  await admin.close()
})
