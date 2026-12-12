import { ref } from 'vue'
import { getSiteConfig } from '../api/site'

export const DEFAULT_SITE_NAME = 'Blog'
const siteName = ref(DEFAULT_SITE_NAME)
const siteDescription = ref('')
const siteLogo = ref('')
const siteFooter = ref('')
const siteIcp = ref('')
const friendLinksEnabled = ref(true)
const siteConfigReady = ref(false)
let loadPromise = null
let generation = 0

function readText(value, fallback = '') {
  return typeof value === 'string' && value.length > 0 ? value : fallback
}

function apply(config) {
  const values = config && typeof config === 'object' && !Array.isArray(config) ? config : {}
  siteName.value = readText(values['site.name'], DEFAULT_SITE_NAME)
  siteDescription.value = readText(values['site.description'])
  const logo = readText(values['site.logo'])
  siteLogo.value = /^(https?:\/\/|\/uploads\/)/i.test(logo) ? logo : ''
  siteFooter.value = readText(values['site.footer'])
  siteIcp.value = readText(values['site.icp'])
  friendLinksEnabled.value = values['site.friend_links_enabled'] !== 'false'
  siteConfigReady.value = true
}

// Only committed values may be published; invalidate any older in-flight read.
export function publishSiteConfig(config) {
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
  return { siteName, siteDescription, siteLogo, siteFooter, siteIcp, friendLinksEnabled, siteConfigReady }
}
