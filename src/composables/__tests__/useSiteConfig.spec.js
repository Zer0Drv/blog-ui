import { beforeEach, expect, it, vi } from 'vitest'
vi.mock('../../api/site', () => ({ getSiteConfig: vi.fn() }))
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); sessionStorage.clear() })

it('committed save wins over an older response', async () => {
  const { getSiteConfig } = await import('../../api/site')
  const config = await import('../useSiteConfig')
  let resolve
  getSiteConfig.mockReturnValue(new Promise(done => { resolve = done }))
  const pending = config.ensureSiteConfig()
  await Promise.resolve()
  config.publishSiteConfig({ 'site.friend_links_enabled': 'false' })
  resolve({ 'site.friend_links_enabled': 'true' })
  await pending
  expect(config.useSiteConfig().friendLinksEnabled.value).toBe(false)
  expect(sessionStorage.getItem('site:config')).toBeNull()
})

it('failed reads can be retried and stale session cache is never authoritative', async () => {
  sessionStorage.setItem('site:config', JSON.stringify({ 'site.friend_links_enabled': 'true' }))
  const { getSiteConfig } = await import('../../api/site')
  const config = await import('../useSiteConfig')
  getSiteConfig.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ 'site.friend_links_enabled': 'false' })
  expect(await config.ensureSiteConfig()).toBe(false)
  expect(await config.ensureSiteConfig()).toBe(true)
  expect(config.useSiteConfig().friendLinksEnabled.value).toBe(false)
  expect(JSON.parse(sessionStorage.getItem('site:config'))['site.friend_links_enabled']).toBe('true')
})

it('applies the expected config fields and uses defaults for malformed responses', async () => {
  const { getSiteConfig } = await import('../../api/site')
  const config = await import('../useSiteConfig')
  const { siteName, siteDescription, siteIcp, friendLinksEnabled, siteConfigReady } = config.useSiteConfig()
  getSiteConfig.mockResolvedValueOnce({
    'site.name': '我的小站',
    'site.description': '记录与分享',
    'site.icp': '备案编号',
    'site.friend_links_enabled': 'false',
    'site.unused': '额外字段'
  })
  await config.ensureSiteConfig()
  expect([siteName.value, siteDescription.value, siteIcp.value, friendLinksEnabled.value]).toEqual([
    '我的小站', '记录与分享', '备案编号', false
  ])
  expect(sessionStorage.getItem('site:config')).toBeNull()

  getSiteConfig.mockResolvedValueOnce({
    'site.name': [],
    'site.description': 2,
    'site.icp': {},
    'site.friend_links_enabled': false
  }).mockResolvedValueOnce(null)
  await config.ensureSiteConfig(true)
  expect([siteName.value, siteDescription.value, siteIcp.value, friendLinksEnabled.value]).toEqual([
    config.DEFAULT_SITE_NAME, '', '', true
  ])
  expect(await config.ensureSiteConfig(true)).toBe(true)
  expect(siteConfigReady.value).toBe(true)
})

it('revalidates after a cross-tab change or when the window regains focus', async () => {
  const { getSiteConfig } = await import('../../api/site')
  const config = await import('../useSiteConfig')
  const { siteName } = config.useSiteConfig()
  config.publishSiteConfig({ 'site.name': '刚保存的名称' })
  expect(siteName.value).toBe('刚保存的名称')

  getSiteConfig.mockResolvedValue({ 'site.name': '其他标签页保存的名称' })
  window.dispatchEvent(new StorageEvent('storage', { key: 'site:config:changed' }))
  await config.ensureSiteConfig()
  expect(siteName.value).toBe('其他标签页保存的名称')

  getSiteConfig.mockResolvedValue({ 'site.name': '重新聚焦后获取的名称' })
  window.dispatchEvent(new Event('focus'))
  await config.ensureSiteConfig()
  expect(siteName.value).toBe('重新聚焦后获取的名称')
})
