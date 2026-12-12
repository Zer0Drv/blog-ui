// 友链仅接受完整的 HTTP(S) 地址，保留管理员填写的原始路径。
export function safeHttpUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return ''
  try {
    const url = new URL(value)
    return url.hostname && !url.username && !url.password ? value : ''
  } catch { return '' }
}
