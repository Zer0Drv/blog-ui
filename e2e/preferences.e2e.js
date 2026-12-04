import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { chooseOption } from './choose-option.js'

async function openDisplayPreferences(page) {
  const menu = page.locator('.preference-menu')
  if (await menu.getAttribute('open') === null) await menu.locator('summary').click()
  return menu
}

async function capture(page, info, name) {
  const path = info.outputPath(name + '.png')
  await page.screenshot({ path, fullPage: true, animations: 'disabled' })
  await info.attach(name, { path, contentType: 'image/png' })
}

async function expectNoHorizontalOverflow(page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(1)
}

test.describe('language and theme across public pages', () => {
  test.use({ locale: 'ja-JP', colorScheme: 'dark', reducedMotion: 'reduce' })

  test('detects Japanese, persists manual choices, and scopes the reading override to the article', async ({ page }, info) => {
    const fixture = JSON.parse(await readFile('e2e-artifacts/fixture.json', 'utf8'))
    const html = page.locator('html')
    const openingHeading = page.locator('#home-title')
    const language = page.locator('#ui-language')
    const theme = page.locator('#ui-theme')

    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/')
    await expect(html).toHaveAttribute('lang', 'ja-JP')
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await expect(html).toHaveCSS('color-scheme', 'dark')
    await expect(openingHeading).toHaveText('俺の札は、表向きだ。')
    await expect(page.locator('#featured-title, .article-results .row-title').first()).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await capture(page, info, 'home-ja-system-dark-360')

    await page.emulateMedia({ colorScheme: 'light' })
    await expect(html).toHaveAttribute('data-theme', 'light')
    await openDisplayPreferences(page)
    await expect(theme).toHaveText('システム設定に従う')
    await chooseOption(language, '简体中文')
    await expect(html).toHaveAttribute('lang', 'zh-CN')
    await expect(openingHeading).toHaveText('我打明牌。')
    await chooseOption(language, 'English')
    await expect(html).toHaveAttribute('lang', 'en-US')
    await expect(openingHeading).toHaveText('I play face up.')
    await chooseOption(theme, 'Light')
    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(html).toHaveAttribute('data-theme', 'light')

    await page.setViewportSize({ width: 1280, height: 900 })
    await page.reload()
    await expect(html).toHaveAttribute('lang', 'en-US')
    await expect(html).toHaveAttribute('data-theme', 'light')
    await expect(html).toHaveCSS('color-scheme', 'light')
    await expect(openingHeading).toHaveText('I play face up.')
    await expect(page.locator('#featured-title, .article-results .row-title').first()).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await capture(page, info, 'home-en-manual-light-1280')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`/article/${fixture.articles.public}`)
    const reading = page.locator('.reading-card')
    const readingMenu = page.locator('.reading-preferences > summary')
    const readingTheme = page.locator('#reading-theme')
    await expect(page.getByRole('heading', { name: 'Browser fixture' })).toBeVisible()
    await expect(reading).toHaveAttribute('data-reading-theme', 'light')
    await readingMenu.click()
    await expect(readingTheme).toHaveText('Use the site theme')
    await chooseOption(readingTheme, 'Dark')
    await expect(reading).toHaveAttribute('data-reading-theme', 'dark')
    await expect(reading).toHaveCSS('color-scheme', 'dark')
    await expect(html).toHaveAttribute('data-theme', 'light')
    await expect(html).toHaveCSS('color-scheme', 'light')

    await page.reload()
    await expect(reading).toHaveAttribute('data-reading-theme', 'dark')
    await expect(html).toHaveAttribute('data-theme', 'light')
    await expect(page.getByRole('heading', { name: 'Browser fixture' })).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await capture(page, info, 'article-en-reading-dark-390')

    await readingMenu.click()
    await chooseOption(readingTheme, 'Use the site theme')
    await expect(reading).toHaveAttribute('data-reading-theme', 'light')
    await openDisplayPreferences(page)
    await chooseOption(theme, 'Use system setting')
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await expect(reading).toHaveAttribute('data-reading-theme', 'dark')
  })
})

test.describe('unsupported browser language', () => {
  test.use({ locale: 'fr-FR' })

  test('falls back to Simplified Chinese before any manual selection', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await expect(page.locator('#home-title')).toHaveText('我打明牌。')
  })
})

test('home and sign-in render across all three locales, both themes, and both viewport sizes', async ({ browser }) => {
  const languages = [
    { locale: 'zh-CN', opening: '我打明牌。', signIn: '登录' },
    { locale: 'en-US', opening: 'I play face up.', signIn: 'Sign in' },
    { locale: 'ja-JP', opening: '俺の札は、表向きだ。', signIn: 'ログイン' }
  ]
  const viewports = [{ width: 360, height: 800 }, { width: 1280, height: 900 }]
  for (const { locale, opening, signIn } of languages) {
    const context = await browser.newContext({ locale, baseURL: 'http://127.0.0.1:25173', reducedMotion: 'reduce' })
    try {
      const page = await context.newPage()
      for (const viewport of viewports) {
        await page.setViewportSize(viewport)
        for (const colorScheme of ['light', 'dark']) {
          await page.emulateMedia({ colorScheme })
          await page.goto('/')
          await expect(page.locator('html')).toHaveAttribute('lang', locale)
          await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
          await expect(page.locator('#home-title')).toHaveText(opening)
          await expectNoHorizontalOverflow(page)
          await page.goto('/login')
          await expect(page.locator('html')).toHaveCSS('color-scheme', colorScheme)
          await expect(page.getByRole('heading', { name: signIn, exact: true })).toBeVisible()
          await expectNoHorizontalOverflow(page)
        }
      }
    } finally {
      await context.close()
    }
  }
})
