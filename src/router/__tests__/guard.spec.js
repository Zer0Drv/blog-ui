import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { ElMessage } from 'element-plus'

// 守卫必经 auth.ensureSession() → GET /auth/me：mock http 层按用例控制登录态，
// 隔离登录后的 WebSocket 生命周期，避免 jsdom 启动真实的重连计时器。
vi.mock('../../stores/realtime', () => ({
  useRealtimeStore: () => ({ connect: vi.fn(), disconnect: vi.fn() })
}))

vi.mock('../../api/http', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn()
  }
}))

vi.mock('element-plus', async importOriginal => {
  const mod = await importOriginal()
  return { ...mod, ElMessage: { ...mod.ElMessage, warning: vi.fn() } }
})

import http from '../../api/http'
import router from '../index'
import { useAuthStore } from '../../stores/auth'

describe('路由守卫分支（Cookie 会话，#22）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    sessionStorage.clear()
    vi.clearAllMocks()
  })

  it('已登录访问 /login 回跳首页', async () => {
    http.get.mockResolvedValue({ id: 1, username: 'neo', role: 'USER' })

    await router.push('/login')

    expect(router.currentRoute.value.name).toBe('home')
  })

  it('public 页面未登录放行', async () => {
    http.get.mockRejectedValue(Object.assign(new Error('Unauthorized'), { response: { status: 401 } }))

    await router.push('/')

    expect(router.currentRoute.value.name).toBe('home')
    expect(useAuthStore().isLoggedIn).toBe(false)
  })

  it('未登录访问需登录页跳登录页', async () => {
    http.get.mockRejectedValue(Object.assign(new Error('Unauthorized'), { response: { status: 401 } }))

    await router.push('/settings?tab=profile#name')

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/settings?tab=profile#name')
  })

  it('首轮 502 后守卫重新探测成功，回到原深链', async () => {
    http.get.mockRejectedValueOnce({ response: { status: 502 } })
      .mockResolvedValueOnce({ id: 2, role: 'USER' })
    await router.push('/messages?peerId=7#last')
    expect(router.currentRoute.value.fullPath).toBe('/messages?peerId=7#last')
    expect(http.get).toHaveBeenCalledTimes(2)
  })

  it('meta.roles 拒绝：非写作者访问 /my/articles 回首页并提示', async () => {
    http.get.mockResolvedValue({ id: 1, username: 'neo', role: 'USER' })

    await router.push('/my/articles')

    expect(router.currentRoute.value.name).toBe('home')
    expect(ElMessage.warning).toHaveBeenCalledWith('无权限访问该页面')
  })

  it('meta.roles 放行：AUTHOR 可访问 /my/articles', async () => {
    http.get.mockResolvedValue({ id: 1, username: 'neo', role: 'AUTHOR' })

    await router.push('/my/articles')

    expect(router.currentRoute.value.name).toBe('my-articles')
  })

  it('meta.roles 放行：ADMIN 可访问 /admin', async () => {
    http.get.mockResolvedValue({ id: 1, username: 'neo', role: 'ADMIN' })

    await router.push('/admin')

    expect(router.currentRoute.value.name).toBe('admin-dashboard')
  })

  it('系统参数页仅允许 ADMIN', async () => {
    http.get.mockResolvedValue({ id: 1, username: 'neo', role: 'AUTHOR' })
    await router.push('/admin/sys/config')
    expect(router.currentRoute.value.name).toBe('home')
    setActivePinia(createPinia())
    http.get.mockResolvedValue({ id: 1, username: 'neo', role: 'ADMIN' })
    await router.push('/admin/sys/config')
    expect(router.currentRoute.value.name).toBe('admin-sys-config')
  })

  it('系列公开路由允许匿名，管理入口只允许写作者', async () => {
    http.get.mockRejectedValue(Object.assign(new Error('Unauthorized'), { response: { status: 401 } }))
    await router.push('/series/learning')
    expect(router.currentRoute.value.name).toBe('series-detail')
    setActivePinia(createPinia())
    http.get.mockResolvedValue({ id: 1, role: 'USER' })
    await router.push('/my/series')
    expect(router.currentRoute.value.name).toBe('home')
    setActivePinia(createPinia())
    http.get.mockResolvedValue({ id: 2, role: 'AUTHOR' })
    await router.push('/my/series/new')
    expect(router.currentRoute.value.name).toBe('series-new')
    setActivePinia(createPinia())
    http.get.mockResolvedValue({ id: 3, role: 'SUPER_ADMIN' })
    await router.push('/my/series/7')
    expect(router.currentRoute.value.name).toBe('series-edit')
  })
})
