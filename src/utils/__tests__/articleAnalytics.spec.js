import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let originalNavigationMethod

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-01T23:59:00Z'))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 204 }))
  localStorage.clear()
  history.replaceState(null, '', '/article/first')
  originalNavigationMethod = Object.getOwnPropertyDescriptor(performance, 'getEntriesByType')
  Object.defineProperty(performance, 'getEntriesByType', {
    configurable: true,
    value: vi.fn().mockReturnValue([{ name: location.href }])
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  if (originalNavigationMethod) {
    Object.defineProperty(performance, 'getEntriesByType', originalNavigationMethod)
  } else {
    delete performance.getEntriesByType
  }
})

function sentPayloads() {
  return fetch.mock.calls.map(([, options]) => JSON.parse(options.body))
}

describe('公开文章统计采集', () => {
  it('每次刷新发出浏览，跨页面重载时每篇文章每日只计一次去重阅读', async () => {
    const beforeReload = await import('../articleAnalytics')
    await beforeReload.recordPublicArticleRead(7)
    vi.resetModules()
    const afterReload = await import('../articleAnalytics')
    await afterReload.recordPublicArticleRead(7)
    await afterReload.recordPublicArticleRead(8)
    vi.setSystemTime(new Date('2026-12-02T00:00:00Z'))
    await afterReload.recordPublicArticleRead(7)
    expect(sentPayloads().map(payload => payload.firstToday)).toEqual([true, false, true, true])
  })

  it('仅发送外部落地页的主机名，后续站内阅读不沿用来源', async () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://news.example.org:8443/posts/item?token=removed#hash')
    const { recordPublicArticleRead } = await import('../articleAnalytics')
    await recordPublicArticleRead(7)
    history.pushState(null, '', '/article/second')
    await recordPublicArticleRead(8)
    expect(fetch).toHaveBeenNthCalledWith(1, '/api/articles/7/analytics-view', expect.objectContaining({
      method: 'POST',
      keepalive: true,
      referrerPolicy: 'no-referrer',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
    }))
    expect(sentPayloads().map(payload => payload.referrer)).toEqual(['news.example.org', null])
  })

  it('从本站其他页面进入的阅读不继承原页面的外站来源', async () => {
    performance.getEntriesByType.mockReturnValue([{ name: `${location.origin}/` }])
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://news.example.org/')
    const { recordPublicArticleRead } = await import('../articleAnalytics')
    await recordPublicArticleRead(7)
    expect(sentPayloads()).toEqual([{ firstToday: true, referrer: null }])
  })

  it('存储不可用时用当前文档去重，传输失败不抛出', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    fetch.mockRejectedValueOnce(new Error('offline'))
    const { recordPublicArticleRead } = await import('../articleAnalytics')
    await expect(recordPublicArticleRead(7)).resolves.toBeUndefined()
    await recordPublicArticleRead(7)
    expect(sentPayloads().map(payload => payload.firstToday)).toEqual([true, false])
  })
})
