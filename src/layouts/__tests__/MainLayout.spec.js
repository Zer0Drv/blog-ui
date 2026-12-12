import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import MainLayout from '../MainLayout.vue'
import { useAuthStore } from '../../stores/auth'
import { notifyProfileUpdated } from '../../utils/profileSync'
import { notifyUnreadChanged } from '../../utils/unreadSync'
import { getUnreadCount } from '../../api/notification'
import { getPageNavigation } from '../../api/page'

// 捕获 realtime.on 注册的回调，用于模拟 WS 推送
const listeners = vi.hoisted(() => ({}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ path: '/', query: {} })
}))

vi.mock('../../stores/realtime', () => ({
  useRealtimeStore: () => ({
    connected: false,
    on: (type, cb) => { listeners[type] = cb },
    off: (type, cb) => { if (listeners[type] === cb) delete listeners[type] },
    connect: vi.fn(),
    disconnect: vi.fn()
  })
}))

vi.mock('../../api/notification', () => ({
  getUnreadCount: vi.fn().mockResolvedValue({ count: 0 })
}))

vi.mock('../../api/site', () => ({
  getSiteConfig: vi.fn().mockResolvedValue({})
}))
vi.mock('../../api/page', () => ({ getPageNavigation: vi.fn().mockResolvedValue([]) }))

function mountLayout() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  // Cookie 会话（#13）：登录态由 user 判定
  auth.user = { username: 'tester', nickname: '测试', role: 'USER' }
  const wrapper = mount(MainLayout, {
    global: {
      plugins: [pinia, ElementPlus],
      stubs: { RouterLink: RouterLinkStub, RouterView: true }
    },
    attachTo: document.body
  })
  return { wrapper, auth }
}

describe('MainLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.keys(listeners).forEach(k => delete listeners[k])
    document.body.innerHTML = ''
    getUnreadCount.mockResolvedValue({ count: 0 })
  })

  it('用户下拉菜单包含「个人设置」项（command=settings）', async () => {
    const { wrapper } = mountLayout()
    await flushPromises()
    await wrapper.find('.user-entry').trigger('click')
    await flushPromises()
    const items = Array.from(document.body.querySelectorAll('.el-dropdown-menu__item'))
      .map(el => el.textContent.trim())
    expect(items).toContain('个人设置')
    wrapper.unmount()
  })

  it('导航栏用户入口渲染头像（src 为 resolveUploadUrl 补 /api 前缀后的地址）', async () => {
    const { wrapper, auth } = mountLayout()
    auth.user = { username: 'tester', nickname: '测试', role: 'USER', avatar: '/uploads/202501/a.png' }
    await flushPromises()
    const img = wrapper.find('.user-entry .el-avatar img')
    expect(img.exists()).toBe(true)
    expect(img.attributes('src')).toBe('/api/uploads/202501/a.png')
    wrapper.unmount()
  })

  it('auth.user.avatar 更新后导航栏头像 src 响应式变化', async () => {
    const { wrapper, auth } = mountLayout()
    auth.user = { username: 'tester', nickname: '测试', role: 'USER', avatar: '/uploads/old.png' }
    await flushPromises()
    expect(wrapper.find('.user-entry .el-avatar img').attributes('src')).toBe('/api/uploads/old.png')

    auth.user = { ...auth.user, avatar: '/uploads/new.png' }
    await flushPromises()
    expect(wrapper.find('.user-entry .el-avatar img').attributes('src')).toBe('/api/uploads/new.png')
    wrapper.unmount()
  })

  it('收到资料变更事件后重新 fetchMe 刷新全局用户状态', async () => {
    const { wrapper, auth } = mountLayout()
    auth.fetchMe = vi.fn().mockResolvedValue()
    await flushPromises()
    expect(auth.fetchMe).not.toHaveBeenCalled()
    notifyProfileUpdated()
    expect(auth.fetchMe).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('收到 unread-changed 事件（已读通知/私信）后立即重拉未读数', async () => {
    const { wrapper } = mountLayout()
    await flushPromises()
    const before = getUnreadCount.mock.calls.length
    expect(before).toBeGreaterThan(0) // 挂载时已开始轮询
    notifyUnreadChanged()
    await flushPromises()
    expect(getUnreadCount.mock.calls.length).toBe(before + 1)
    wrapper.unmount()
  })

  it('WS 推送 notification 时立即刷新未读徽标，卸载后注销监听', async () => {
    const { wrapper } = mountLayout()
    await flushPromises()
    expect(typeof listeners.notification).toBe('function')
    expect(typeof listeners.private_message).toBe('function')
    getUnreadCount.mockClear()

    listeners.notification({ type: 'COMMENT_REPLY' })
    await flushPromises()
    expect(getUnreadCount).toHaveBeenCalledTimes(1)

    wrapper.unmount()
    expect(listeners.notification).toBeUndefined()
    expect(listeners.private_message).toBeUndefined()
  })

  it('WS 推送 private_message 时立即刷新未读徽标', async () => {
    const { wrapper } = mountLayout()
    await flushPromises()
    getUnreadCount.mockClear()

    listeners.private_message({ id: 1, senderId: 2 })
    await flushPromises()
    expect(getUnreadCount).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
  it('展示公开页面导航，发布/下架事件后刷新入口', async () => {
    getPageNavigation.mockResolvedValueOnce([{ id: 7, slug: 'about', title: '关于' }])
    const { wrapper } = mountLayout()
    await flushPromises()
    const link = wrapper.findAllComponents(RouterLinkStub).find(link => link.props('to') === '/pages/about')
    expect(link.text()).toBe('关于')
    getPageNavigation.mockResolvedValueOnce([])
    window.dispatchEvent(new Event('page-navigation-changed'))
    await flushPromises()
    expect(wrapper.findAllComponents(RouterLinkStub).some(link => link.props('to') === '/pages/about')).toBe(false)
    wrapper.unmount()
  })
})

it('保存站点配置后即时更新 Logo 与纯文本页脚', async () => {
  const { publishSiteConfig } = await import('../../composables/useSiteConfig')
  const { wrapper } = mountLayout()
  await flushPromises()
  publishSiteConfig({ 'site.logo': '/uploads/brand.svg', 'site.footer': '<b>新的页脚</b>' })
  await flushPromises()
  expect(wrapper.get('.brand img').attributes('src')).toBe('/api/uploads/brand.svg')
  expect(wrapper.get('footer').text()).toContain('<b>新的页脚</b>')
  wrapper.unmount()
})
