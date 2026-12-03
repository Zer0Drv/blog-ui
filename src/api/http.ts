import axios from 'axios'
import type { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios'
import { notify } from '../ui/feedback'
import { apiErrorMessage } from './errorMessages'
import type { Result } from './types'

type BlogRequestConfig = AxiosRequestConfig & {
  rawResponse?: boolean
  silent?: boolean
  _refreshed?: boolean
}

interface RequestWithoutBody {
  <T = unknown>(url: string, config: BlogRequestConfig & { rawResponse: true }): Promise<Result<T>>
  (url: string, config: BlogRequestConfig & { responseType: 'blob' }): Promise<AxiosResponse<Blob>>
  <T = unknown>(url: string, config?: BlogRequestConfig): Promise<T>
}

interface RequestWithBody {
  <T = unknown>(url: string, data: unknown, config: BlogRequestConfig & { rawResponse: true }): Promise<Result<T>>
  (url: string, data: unknown, config: BlogRequestConfig & { responseType: 'blob' }): Promise<AxiosResponse<Blob>>
  <T = unknown>(url: string, data?: unknown, config?: BlogRequestConfig): Promise<T>
}

interface BlogHttp {
  get: RequestWithoutBody
  delete: RequestWithoutBody
  post: RequestWithBody
  put: RequestWithBody
  patch: RequestWithBody
}

// 后端统一响应 R<T>{code,data,message}，文件下载和显式 rawResponse 保留各自结构。
const transport = axios.create({
  baseURL: '/api',
  timeout: 15000,
  withCredentials: true,
  headers: { 'X-Requested-With': 'XMLHttpRequest' }
})

let unauthorizedHandler: (() => void) | null = null
let refreshPromise: Promise<AxiosResponse> | null = null

export function refreshSession() {
  if (!refreshPromise) {
    const execute = () => axios.post('/api/auth/refresh', null, {
      withCredentials: true, timeout: 15000, headers: { 'X-Requested-With': 'XMLHttpRequest' }
    })
    // Serialize rotations across tabs when Web Locks is supported.
    const locks = globalThis.navigator?.locks
    const pending = typeof locks?.request === 'function'
      ? Promise.resolve(locks.request('blog-session-refresh', execute))
      : execute()
    refreshPromise = pending.finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

export function setUnauthorizedHandler(fn: (() => void) | null) {
  unauthorizedHandler = fn
}

function readBlobAsJson(blob: Blob): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      try { resolve(JSON.parse(String(reader.result))) } catch (error) { reject(error) }
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

function errorDetails(value: unknown) {
  if (!value || typeof value !== 'object') return {}
  return {
    code: 'code' in value && typeof value.code === 'string' ? value.code : undefined,
    message: 'message' in value && typeof value.message === 'string' ? value.message : undefined
  }
}

transport.interceptors.response.use(
  response => {
    const config = response.config as BlogRequestConfig | undefined
    if (config?.responseType === 'blob') return response
    const body = response.data
    if (body && typeof body === 'object' && 'code' in body) {
      if (body.code === '200') return config?.rawResponse ? body : body.data
      const { code, message } = errorDetails(body)
      if (!config?.silent) notify.error(apiErrorMessage(code, message, 'errors.request'))
      return Promise.reject(Object.assign(new Error(message || apiErrorMessage(code, undefined, 'errors.request')), { code }))
    }
    return body
  },
  async (error: AxiosError<unknown>) => {
    const config = error.config as (NonNullable<AxiosError['config']> & BlogRequestConfig) | undefined
    if (error.response?.status === 401 && config && !config._refreshed &&
        !/\/auth\/(login|register|refresh|totp\/login|oauth\/exchange)$/.test(config.url || '')) {
      config._refreshed = true
      try {
        await refreshSession()
        return transport.request(config)
      } catch { /* standard session-expired handling below */ }
    }

    if (error.response?.data instanceof Blob) {
      try {
        error.response.data = await readBlobAsJson(error.response.data)
      } catch { /* 非 JSON 错误体，保持原样 */ }
    }

    const sessionProbe = /\/auth\/me$/.test(config?.url || '')
    if (error.response?.status === 401 && !sessionProbe && location.pathname !== '/login') unauthorizedHandler?.()
    const { code, message } = errorDetails(error.response?.data)
    if (!config?.silent && (error.response?.status !== 401 || !sessionProbe)) {
      notify.error(apiErrorMessage(code, message || error.message, 'errors.network'))
    }

    error.code = code
    return Promise.reject(error)
  }
)

// Axios' public method types cannot express the result of application interceptors.
export default transport as unknown as BlogHttp
