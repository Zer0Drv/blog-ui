import axios from 'axios'
import { ElMessage } from 'element-plus'

// 后端统一响应 R<T>{code,data,message}：code!=='200' 按业务错误 reject
// 认证已改为 HttpOnly Cookie（AUTH_TOKEN，#13）：withCredentials 让浏览器自动携带，
// 前端不再持有/拼接 token；X-Requested-With 供后端识别 XHR 请求（配合 CSRF 防护）
const http = axios.create({
  baseURL: '/api',
  timeout: 15000,
  withCredentials: true,
  headers: { 'X-Requested-With': 'XMLHttpRequest' }
})

// 401 出口（#22）：http 层不 import store/router（防循环依赖），由装配层（main.js）反向注册回调
let unauthorizedHandler = null
let redirecting = false
let refreshPromise = null
const generationKey = 'blog:refresh-generation'

// 只共享刷新代次，凭据始终留在 HttpOnly Cookie 内。存储不可用时退回本页合并。
function refreshGeneration() {
  try { return Number(localStorage.getItem(generationKey)) || 0 } catch { return null }
}

http.interceptors.request.use(config => {
  config._refreshGeneration = refreshGeneration()
  return config
})

export function refreshSession(generation = refreshGeneration()) {
  if (!refreshPromise) {
    const execute = async () => {
      // 请求发出至获得跨标签页锁之间，其他页面可能已成功刷新。
      const current = refreshGeneration()
      if (current !== null && generation !== null && current !== generation) return
      const response = await axios.post('/api/auth/refresh', null, {
        withCredentials: true, timeout: 15000, headers: { 'X-Requested-With': 'XMLHttpRequest' }
      })
      if (response.data?.code != null && String(response.data.code) !== '200') {
        throw new Error(response.data.message || '刷新会话失败')
      }
      if (current !== null) {
        try { localStorage.setItem(generationKey, String(current + 1)) } catch { /* 存储不可用 */ }
      }
    }
    let locks
    try { locks = globalThis.navigator?.locks } catch { /* 隐私模式可能禁止使用锁 */ }
    refreshPromise = (locks?.request ? locks.request('blog-session-refresh', execute) : execute())
      .finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

function notifyExpired() {
  if (!unauthorizedHandler || redirecting || location.pathname === '/login') return
  redirecting = true
  // 不让失败请求等待导航完成，编辑页离开守卫可能正在等待该请求。
  Promise.resolve().then(() => unauthorizedHandler?.())
    .catch(error => console.error('会话过期跳转失败', error))
    .finally(() => { redirecting = false })
}

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn
}

// 读取 Blob 错误体为 JSON（FileReader 兼容浏览器与 jsdom，Blob.text 在 jsdom 缺失）
function readBlobAsJson(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      try { resolve(JSON.parse(reader.result)) } catch (e) { reject(e) }
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

http.interceptors.response.use(
  resp => {
    // 文件下载（blob）：返回完整响应，调用方需读 Content-Disposition 解析文件名
    if (resp.config?.responseType === 'blob') return resp
    const body = resp.data
    if (body && typeof body === 'object' && 'code' in body) {
      // rawResponse：调用方需要完整 R 体（如读取 message 做敏感词审核提示）时跳过 data 剥离
      if (body.code === '200') return resp.config?.rawResponse ? body : body.data
      if (!resp.config?.silent) ElMessage.error(body.message || '请求失败')
      // 业务错误：后端 code 挂到 Error 上（如 CAPTCHA_REQUIRED 供页面判断）
      const e = new Error(body.message || '请求失败')
      e.code = body.code
      return Promise.reject(e)
    }
    return body
  },
  async err => {
    const config = err.config
    const url = (config?.url || '').split('?')[0]
    const isSessionProbe = /\/auth\/me$/.test(url)
    const isLogout = /\/auth\/logout$/.test(url)
    const isAuthAction = /\/auth\/(login|register|refresh|totp\/login|oauth\/exchange)$/.test(url)
    const isUnauthorized = err.response?.status === 401
    if (isUnauthorized && config && !config._refreshed && !isLogout && !isAuthAction) {
      config._refreshed = true
      try {
        await refreshSession(config._refreshGeneration)
        return http.request(config)
      } catch (refreshError) {
        // 探测时刷新服务短暂不可用，不能把原请求的 401 当成最终结果。
        if (isSessionProbe && refreshError?.response?.status !== 401) return Promise.reject(refreshError)
      }
    }
    // 文件流（blob）错误体：后端统一错误也是 JSON，转出来读业务码/消息
    if (err.response?.data instanceof Blob) {
      try {
        err.response.data = await readBlobAsJson(err.response.data)
      } catch { /* 非 JSON 错误体，保持原样 */ }
    }
    if (isUnauthorized && !isAuthAction) {
      // 探测和主动登出无需提示。其他请求仅由登录页显示一次过期警告。
      if (!isSessionProbe && !isLogout) notifyExpired()
    } else if (!config?.silent) {
      ElMessage.error(err.response?.data?.message || err.message || '网络错误')
    }
    // HTTP 层错误：同样透传后端 code（限流/参数错误等也走 HTTP 状态码时可用）
    err.code = err.response?.data?.code
    return Promise.reject(err)
  }
)

export default http
