import { watchEffect } from 'vue'
import { useSiteConfig } from '../composables/useSiteConfig'
import { t } from '../i18n'
import type { Id } from '../api/types'

// 复用后端匿名 HTML 的同一可见性与 canonical 策略，避免客户端另造分享规则。
let generation = 0
let pending: AbortController | null = null
let showDefaultDescription = true

const { siteName, siteDescription } = useSiteConfig()

watchEffect(() => {
  const description = siteDescription.value || t('site.defaultDescription')
  if (!showDefaultDescription || typeof document === 'undefined') return
  document.head.querySelectorAll<HTMLMetaElement>('meta[name="description"], meta[property="og:description"]').forEach(node => {
    node.content = description
  })
})
const selector = 'meta[name="description"], meta[name="robots"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]'

export function resetArticleMetadata() {
  generation++
  pending?.abort()
  pending = null
  document.head.querySelectorAll(selector).forEach(node => node.remove())
  showDefaultDescription = true
  const description = siteDescription.value || t('site.defaultDescription')
  for (const [attribute, key, value] of [
    ['name', 'description', description],
    ['property', 'og:title', siteName.value],
    ['property', 'og:description', description],
    ['property', 'og:type', 'website']
  ]) {
    const node = document.createElement('meta')
    node.setAttribute(attribute, key)
    node.content = value || ''
    document.head.append(node)
  }
}

export async function loadArticleMetadata(key: Id) {
  resetArticleMetadata()
  const current = generation
  const controller = new AbortController()
  pending = controller
  const robots = document.createElement('meta')
  robots.name = 'robots'
  robots.content = 'noindex, nofollow'
  document.head.append(robots)
  try {
    const response = await fetch(`/api/article/${encodeURIComponent(key)}`, {
      credentials: 'omit', cache: 'no-store', signal: controller.signal
    })
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return
    const html = await response.text()
    if (current !== generation) return
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    showDefaultDescription = false
    document.head.querySelectorAll(selector).forEach(node => node.remove())
    for (const source of parsed.head.querySelectorAll(selector)) {
      if (source.tagName === 'LINK') {
        const node = document.createElement('link')
        const href = source.getAttribute('href') || ''
        if (!/^https?:\/\//.test(href)) continue
        node.rel = 'canonical'
        node.href = href
        document.head.append(node)
      } else {
        const node = document.createElement('meta')
        const name = source.getAttribute('name')
        const key = name || source.getAttribute('property')
        if (!key) continue
        node.setAttribute(name ? 'name' : 'property', key)
        node.setAttribute('content', source.getAttribute('content') || '')
        document.head.append(node)
      }
    }
  } catch { /* 旧后端 / 网络错误保留无文章信息的 head，不使用上篇文章的 metadata。 */ }
  finally { if (pending === controller) pending = null }
}
