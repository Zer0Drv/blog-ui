import { describe, it, expect, beforeEach, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { mount } from '@vue/test-utils'

// mock 站点配置接口，验证「站点名来自 GET /site/config，失败兜底 嘉豪的牌桌」
vi.mock('../../api/site', () => ({
  getSiteConfig: vi.fn()
}))

// 每个用例重置模块注册表，保证模块级状态（站点名/路由标题/覆盖标题）互不污染
async function load() {
  const { setLocale } = await import('../../i18n')
  setLocale('zh-CN')
  const title = await import('../useDocumentTitle')
  const site = await import('../useSiteConfig')
  const { getSiteConfig } = await import('../../api/site')
  return { ...title, ...site, getSiteConfig, setLocale }
}

describe('useDocumentTitle / syncRouteTitle', () => {
  beforeEach(() => {
    vi.resetModules()
    sessionStorage.clear()
  })

  it('meta.titleKey 存在：组合为 `<页面标题> - 嘉豪的牌桌`（兜底站点名）', async () => {
    const { syncRouteTitle } = await load()

    syncRouteTitle({ meta: { titleKey: 'routes.home' } })
    await nextTick()

    expect(document.title).toBe('首页 - 嘉豪的牌桌')
  })

  it('meta.titleKey 缺失：只显示站点名', async () => {
    const { syncRouteTitle } = await load()

    syncRouteTitle({ meta: {} })
    await nextTick()
    expect(document.title).toBe('嘉豪的牌桌')

    syncRouteTitle({})
    await nextTick()
    expect(document.title).toBe('嘉豪的牌桌')
  })

  it('站点配置到达后标题自动换成真实站点名（无需再次导航）', async () => {
    const { syncRouteTitle, ensureSiteConfig, getSiteConfig } = await load()
    getSiteConfig.mockResolvedValue({ 'site.name': '我的小站' })

    syncRouteTitle({ meta: { titleKey: 'routes.home' } })
    await nextTick()
    expect(document.title).toBe('首页 - 嘉豪的牌桌')

    await ensureSiteConfig()
    await nextTick()
    expect(document.title).toBe('首页 - 我的小站')
  })

  it('站点配置拉取失败：保持兜底站点名 嘉豪的牌桌', async () => {
    const { syncRouteTitle, ensureSiteConfig, getSiteConfig } = await load()
    getSiteConfig.mockRejectedValue(new Error('网络错误'))

    syncRouteTitle({ meta: { titleKey: 'routes.archives' } })
    await ensureSiteConfig()
    await nextTick()

    expect(document.title).toBe('归档 - 嘉豪的牌桌')
  })

  it('sessionStorage 有缓存时仍重新校验服务器', async () => {
    sessionStorage.setItem('site:config', JSON.stringify({ 'site.name': '缓存小站' }))
    const { syncRouteTitle, ensureSiteConfig, getSiteConfig } = await load()

    await ensureSiteConfig()
    syncRouteTitle({ meta: { titleKey: 'routes.home' } })
    await nextTick()

    expect(getSiteConfig).toHaveBeenCalled()
    expect(document.title).toBe('首页 - 嘉豪的牌桌')
  })
})

describe('useDocumentTitle 动态覆盖', () => {
  beforeEach(() => {
    vi.resetModules()
    sessionStorage.clear()
  })

  function mountConsumer(mod) {
    return mount(defineComponent({
      template: '<div />',
      setup() {
        return mod.useDocumentTitle()
      }
    }))
  }

  it('setTitle 覆盖为动态标题，resetTitle 恢复路由标题', async () => {
    const mod = await load()
    mod.syncRouteTitle({ meta: { titleKey: 'routes.article-detail' } })
    const wrapper = mountConsumer(mod)

    wrapper.vm.setTitle('深入理解 Vue 响应式')
    await nextTick()
    expect(document.title).toBe('深入理解 Vue 响应式 - 嘉豪的牌桌')

    wrapper.vm.resetTitle()
    await nextTick()
    expect(document.title).toBe('文章详情 - 嘉豪的牌桌')

    wrapper.unmount()
  })

  it('组件卸载时自动恢复路由标题', async () => {
    const mod = await load()
    mod.syncRouteTitle({ meta: { titleKey: 'routes.user-profile' } })
    const wrapper = mountConsumer(mod)

    wrapper.vm.setTitle('neo')
    await nextTick()
    expect(document.title).toBe('neo - 嘉豪的牌桌')

    wrapper.unmount()
    await nextTick()
    expect(document.title).toBe('用户主页 - 嘉豪的牌桌')
  })

  it('syncRouteTitle 会清掉动态覆盖（离开详情页回到路由标题）', async () => {
    const mod = await load()
    mod.syncRouteTitle({ meta: { titleKey: 'routes.article-detail' } })
    const wrapper = mountConsumer(mod)

    wrapper.vm.setTitle('某篇文章')
    await nextTick()
    expect(document.title).toBe('某篇文章 - 嘉豪的牌桌')

    mod.syncRouteTitle({ meta: { titleKey: 'routes.home' } })
    await nextTick()
    expect(document.title).toBe('首页 - 嘉豪的牌桌')

    wrapper.unmount()
  })

  it('语言切换重算路由标题和口令提示，保留真实文章标题', async () => {
    const mod = await load()
    mod.syncRouteTitle({ meta: { titleKey: 'routes.article-detail' } })
    const wrapper = mountConsumer(mod)
    mod.setLocale('en-US')
    await nextTick()
    expect(document.title).toBe('Article - 嘉豪的牌桌')
    wrapper.vm.setTitleKey('routes.article-password')
    await nextTick()
    expect(document.title).toBe('Article access password required - 嘉豪的牌桌')
    wrapper.vm.setTitle('原文章标题')
    mod.setLocale('ja-JP')
    await nextTick()
    expect(document.title).toBe('原文章标题 - 嘉豪的牌桌')
    wrapper.vm.resetTitle()
    await nextTick()
    expect(document.title).toBe('記事 - 嘉豪的牌桌')
    wrapper.unmount()
  })

  it('setTitle 空值不产生覆盖', async () => {
    const mod = await load()
    mod.syncRouteTitle({ meta: { titleKey: 'routes.article-detail' } })
    const wrapper = mountConsumer(mod)

    wrapper.vm.setTitle('')
    await nextTick()
    expect(document.title).toBe('文章详情 - 嘉豪的牌桌')

    wrapper.unmount()
  })
})
