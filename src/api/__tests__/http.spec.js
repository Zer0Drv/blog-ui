import { describe, it, expect, vi, beforeEach } from 'vitest'

// 捕获 http.js 注册的拦截器回调，直接驱动以断言错误码透传
const handlers = {}
const refreshMocks = vi.hoisted(() => ({ post: vi.fn(), request: vi.fn() }))

vi.mock('axios', () => ({
  default: {
    post: refreshMocks.post,
    create: () => ({
      request: refreshMocks.request,
      interceptors: {
        request: { use: fn => { handlers.request = fn } },
        response: { use: (ok, bad) => { handlers.ok = ok; handlers.bad = bad } }
      }
    })
  }
}))

vi.mock('../../ui/feedback', () => ({
  notify: { error: vi.fn() }
}))

// 动态导入确保 mock 先生效
const httpModule = await import('../http')
const http = httpModule.default
const { setUnauthorizedHandler } = httpModule
const { setLocale } = await import('../../i18n')

describe('http 拦截器', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setLocale('zh-CN')
    refreshMocks.post.mockRejectedValue(new Error('No refresh session'))
    setUnauthorizedHandler(null)
  })

  it('并发 401 只轮换一次并分别重试原请求', async () => {
    let finish
    refreshMocks.post.mockReturnValue(new Promise(resolve => { finish = resolve }))
    refreshMocks.request.mockResolvedValue({ ok: true })
    const first = { response: { status: 401 }, config: { url: '/users/me' } }
    const second = { response: { status: 401 }, config: { url: '/notifications' } }
    const results = Promise.all([handlers.bad(first), handlers.bad(second)])
    expect(refreshMocks.post).toHaveBeenCalledTimes(1)
    finish({ data: { refreshed: true } })
    expect(await results).toEqual([{ ok: true }, { ok: true }])
    expect(refreshMocks.request).toHaveBeenCalledTimes(2)
    expect(first.config._refreshed).toBe(true)
  })

  it('重试仍为 401 时不再刷新，登录失败也不刷新', async () => {
    const again = { response: { status: 401 }, config: { url: '/users/me', _refreshed: true } }
    await expect(handlers.bad(again)).rejects.toBe(again)
    const login = { response: { status: 401 }, config: { url: '/auth/login' } }
    await expect(handlers.bad(login)).rejects.toBe(login)
    expect(refreshMocks.post).not.toHaveBeenCalled()
  })

  it('导出 axios 实例', () => {
    expect(http).toBeTruthy()
  })

  it('正常响应剥离 R 体返回 data', () => {
    const resp = { data: { code: '200', data: { a: 1 } }, config: {} }
    expect(handlers.ok(resp)).toEqual({ a: 1 })
  })

  it('rawResponse 时保留完整 R 体', () => {
    const body = { code: '200', data: { a: 1 }, message: 'ok' }
    expect(handlers.ok({ data: body, config: { rawResponse: true } })).toBe(body)
  })

  it('业务错误：reject 的 Error 携带后端 code（如 40050 CAPTCHA_REQUIRED）', async () => {
    const resp = { data: { code: '40050', message: '操作过于频繁，请完成图形验证' }, config: {} }
    const err = await handlers.ok(resp).catch(e => e)
    expect(err).toBeInstanceOf(Error)
    expect(err.message).toBe('操作过于频繁，请完成图形验证')
    expect(err.code).toBe('40050')
    const { notify } = await import('../../ui/feedback')
    expect(notify.error).toHaveBeenCalledWith('操作过于频繁，请完成图形验证')
  })

  it('HTTP 层错误：reject 前把 response.data.code 挂到 err 上', async () => {
    const err = {
      response: { status: 400, data: { code: '40050', message: '验证码错误或已过期' } },
      message: 'Request failed with status code 400'
    }
    await expect(handlers.bad(err)).rejects.toBe(err)
    expect(err.code).toBe('40050')
  })

  it('HTTP 层错误：响应体无 code 时 err.code 为 undefined', async () => {
    const err = { response: { status: 500, data: {} }, message: 'Server Error' }
    await expect(handlers.bad(err)).rejects.toBe(err)
    expect(err.code).toBeUndefined()
  })

  it('blob 成功响应（responseType=blob）返回完整 resp 供读 Content-Disposition', () => {
    const resp = { data: new Blob(['# x']), headers: { 'content-disposition': "attachment; filename*=UTF-8''a.md" }, config: { responseType: 'blob' } }
    expect(handlers.ok(resp)).toBe(resp)
  })

  it('blob 错误体转 JSON 后按业务消息提示并透传 code', async () => {
    const err = {
      response: {
        status: 400,
        data: new Blob([JSON.stringify({ code: '40010', message: '文件大小不能超过 2MB' })], { type: 'application/json' })
      },
      message: 'Request failed with status code 400'
    }
    await expect(handlers.bad(err)).rejects.toBe(err)
    expect(err.code).toBe('40010')
    const { notify } = await import('../../ui/feedback')
    expect(notify.error).toHaveBeenCalledWith('文件大小不能超过 2MB')
  })

  it('401 非探测请求触发装配层注册的回调（不再整页跳转）', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    const err = {
      response: { status: 401, data: { message: '登录已过期' } },
      config: { url: '/articles' },
      message: 'Request failed with status code 401'
    }

    await expect(handlers.bad(err)).rejects.toBe(err)

    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    setUnauthorizedHandler(null)
  })

  it('401 且为 /auth/me 会话探测时静默放行，不触发回调', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    const err = {
      response: { status: 401, data: {} },
      config: { url: '/auth/me' },
      message: 'Request failed with status code 401'
    }

    await expect(handlers.bad(err)).rejects.toBe(err)

    expect(onUnauthorized).not.toHaveBeenCalled()
    setUnauthorizedHandler(null)
  })

  it('未注册回调时 401 不抛额外错误', async () => {
    setUnauthorizedHandler(null)
    const err = {
      response: { status: 401, data: {} },
      config: { url: '/articles' },
      message: 'Request failed with status code 401'
    }

    await expect(handlers.bad(err)).rejects.toBe(err)
  })
})
