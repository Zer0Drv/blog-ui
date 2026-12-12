import { safeRedirect } from './safeRedirect'

// OAuth 往返会离开 SPA。仅在当前标签页保存站内路径，回调时消费一次。
const key = 'blog:oauth-redirect'

export function rememberOAuthRedirect(value) {
  try {
    sessionStorage.setItem(key, safeRedirect(value))
  } catch { /* 存储不可用时仍可登录，回跳首页 */ }
}

export function takeOAuthRedirect() {
  try {
    const target = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    return safeRedirect(target)
  } catch { return '/' }
}
