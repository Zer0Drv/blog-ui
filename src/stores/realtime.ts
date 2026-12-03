import { ref } from 'vue'
import { defineStore } from 'pinia'
import { refreshSession } from '../api/http'
import type { Message, Notification } from '../api/types'

interface RealtimeTopics {
  private_message: Message
  notification: Notification
}

export type RealtimeTopic = keyof RealtimeTopics
export type RealtimeListener<T extends RealtimeTopic> = (data: RealtimeTopics[T]) => unknown
type SharedListener = (data: never) => unknown

// WebSocket 实时通道：私信（private_message）+ 通知（notification）推送
// 断线指数退避重连（1s→2s→4s→8s→16s，上限 5 次）；WS 不可用时各页面轮询兜底
// 鉴权：同源 Cookie（AUTH_TOKEN）由浏览器握手时自动携带，URL 不再传 token（#13）
// 注意：本 store 不 import auth store（防循环依赖），仅在已登录（fetchMe 成功）后被调用
export const useRealtimeStore = defineStore('realtime', () => {
  const connected = ref(false)

  const MAX_RECONNECT = 5
  let ws: WebSocket | null = null
  let reconnectAttempts = 0
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined
  let manualClose = false
  let needsRefresh = false
  const listeners = new Map<string, Set<SharedListener>>()

  function on<T extends RealtimeTopic>(type: T, cb: RealtimeListener<T>) {
    const current = listeners.get(type) ?? new Set<SharedListener>()
    current.add(cb)
    listeners.set(type, current)
  }

  function off<T extends RealtimeTopic>(type: T, cb: RealtimeListener<T>) {
    listeners.get(type)?.delete(cb)
  }

  function dispatch(type: string, data: unknown) {
    listeners.get(type)?.forEach(cb => {
      try { cb(data as never) } catch { /* 单个订阅者异常不影响其他订阅者 */ }
    })
  }

  function connect() {
    // 已连接/连接中不重复连
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return
    clearTimeout(reconnectTimer)
    reconnectTimer = undefined
    manualClose = false
    // 同源：http(s)://host -> ws(s)://host，开发环境经 vite 代理转发到后端；
    // 浏览器握手自动携带同源 Cookie 完成鉴权，不再拼 ?token=（#13）
    const url = location.origin.replace(/^http/, 'ws') + '/ws'
    let socket: WebSocket
    try {
      socket = new WebSocket(url)
    } catch {
      return // 环境无 WebSocket（如单测 jsdom）：静默跳过，轮询兜底
    }
    ws = socket
    socket.onopen = () => {
      connected.value = true
      reconnectAttempts = 0
    }
    socket.onmessage = e => {
      let msg: unknown
      try { msg = JSON.parse(String(e.data)) } catch { return }
      if (msg && typeof msg === 'object' && 'type' in msg &&
          typeof msg.type === 'string' && msg.type) {
        dispatch(msg.type, 'data' in msg ? msg.data : undefined)
      }
    }
    socket.onerror = () => { /* 错误后必有 onclose，统一在 onclose 里处理重连 */ }
    socket.onclose = event => {
      needsRefresh = event?.code === 1008 || event?.code === 1006
      connected.value = false
      if (ws === socket) ws = null
      if (manualClose) return // 主动断开不重连
      scheduleReconnect()
    }
  }

  function scheduleReconnect() {
    if (reconnectAttempts >= MAX_RECONNECT || reconnectTimer) return
    const delay = 1000 * 2 ** reconnectAttempts // 1s→2s→4s→8s→16s
    reconnectAttempts += 1
    reconnectTimer = setTimeout(async () => {
      reconnectTimer = undefined
      if (needsRefresh) {
        try { await refreshSession() } catch { /* polling will handle expired sessions */ }
        needsRefresh = false
      }
      if (manualClose) return
      connect()
    }, delay)
  }

  function disconnect() {
    manualClose = true
    clearTimeout(reconnectTimer)
    reconnectTimer = undefined
    reconnectAttempts = 0
    if (ws) {
      const socket = ws
      ws = null
      try { socket.close() } catch { /* 已关闭则忽略 */ }
    }
    connected.value = false
  }

  return { connected, connect, disconnect, on, off }
})
