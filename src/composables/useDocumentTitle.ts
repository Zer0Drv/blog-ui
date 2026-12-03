import { computed, onUnmounted, ref, watch } from 'vue'
import type { RouteMeta } from 'vue-router'
import { t } from '../i18n'
import { DEFAULT_SITE_NAME, useSiteConfig } from './useSiteConfig'

const { siteName } = useSiteConfig()
const routeTitleKey = ref('')
const titleOverride = ref<{ value: string; localized: boolean } | null>(null)

const fullTitle = computed(() => {
  const override = titleOverride.value
  const page = override
    ? (override.localized ? t(override.value) : override.value)
    : (routeTitleKey.value ? t(routeTitleKey.value) : '')
  const site = siteName.value || DEFAULT_SITE_NAME
  return page ? `${page} - ${site}` : site
})

watch(fullTitle, title => {
  if (typeof document !== 'undefined') document.title = title
}, { immediate: true })

export function syncRouteTitle(to: { meta?: RouteMeta }) {
  titleOverride.value = null
  routeTitleKey.value = to.meta?.titleKey || ''
}

export function useDocumentTitle() {
  function setTitle(title?: string | null) {
    const value = title?.trim()
    titleOverride.value = value ? { value, localized: false } : null
  }

  function setTitleKey(key: string) {
    titleOverride.value = { value: key, localized: true }
  }

  function resetTitle() {
    titleOverride.value = null
  }

  onUnmounted(resetTitle)

  return { setTitle, setTitleKey, resetTitle }
}
