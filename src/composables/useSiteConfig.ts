import { ref } from 'vue'
import { getSiteConfig } from '../api/site'
import type { SiteConfig } from '../api/types'

export const DEFAULT_SITE_NAME = '嘉豪的牌桌'
const siteName = ref(DEFAULT_SITE_NAME)
const siteDescription = ref('')
const siteIcp = ref('')
const friendLinksEnabled = ref(true)
const siteConfigReady = ref(false)
let loadPromise: Promise<boolean> | null = null
let generation = 0

function readText(value: unknown, fallback = '') {
  return typeof value === 'string' && value.length > 0 ? value : fallback
}

function apply(config: SiteConfig | null | undefined) {
  const values = config && typeof config === 'object' && !Array.isArray(config) ? config : {}
  siteName.value = readText(values['site.name'], DEFAULT_SITE_NAME)
  siteDescription.value = readText(values['site.description'])
  siteIcp.value = readText(values['site.icp'])
  friendLinksEnabled.value = values['site.friend_links_enabled'] !== 'false'
  siteConfigReady.value = true
}

// Only committed values may be published; invalidate any older in-flight read.
export function publishSiteConfig(config: SiteConfig) {
  generation++
  apply(config)
  loadPromise = Promise.resolve(true)
  try { localStorage.setItem('site:config:changed', Date.now() + ':' + Math.random()) } catch { /* focus revalidates */ }
}

export function ensureSiteConfig(force = false) {
  if (loadPromise && !force) return loadPromise
  const version = ++generation
  loadPromise = Promise.resolve().then(() => getSiteConfig()).then(config => {
    if (version === generation) apply(config)
    return version === generation
  }).catch(() => {
    if (version === generation) loadPromise = null
    return false
  })
  return loadPromise
}

// New documents always read the server; other tabs converge on save or focus.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === 'site:config:changed') void ensureSiteConfig(true)
  })
  window.addEventListener('focus', () => { void ensureSiteConfig(true) })
}

export function useSiteConfig() {
  return { siteName, siteDescription, siteIcp, friendLinksEnabled, siteConfigReady }
}
