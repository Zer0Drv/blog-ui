import { computed, ref, watch } from 'vue'

export type ThemePreference = 'system' | 'light' | 'dark'

const themeKey = 'blog.ui.theme'
const activeWindow = typeof window === 'undefined' ? undefined : window
const scheme = activeWindow?.matchMedia?.('(prefers-color-scheme: dark)')
const motion = activeWindow?.matchMedia?.('(prefers-reduced-motion: reduce)')

export function readPreference(key: string) {
  try {
    return activeWindow?.localStorage.getItem(key) ?? null
  } catch {
    return null
  }
}

export function savePreference(key: string, value: string) {
  try {
    activeWindow?.localStorage.setItem(key, value)
  } catch {
    // A blocked storage API still allows the preference for the current session.
  }
}

export function parseTheme(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system'
}

const theme = ref(parseTheme(readPreference(themeKey)))
const systemDark = ref(scheme?.matches ?? false)
const reducedMotion = ref(motion?.matches ?? false)

export const themePreference = computed(() => theme.value)
export const resolvedTheme = computed(() =>
  theme.value === 'system' ? (systemDark.value ? 'dark' : 'light') : theme.value
)
export const prefersReducedMotion = computed(() => reducedMotion.value)

export function setThemePreference(value: ThemePreference) {
  theme.value = parseTheme(value)
  savePreference(themeKey, theme.value)
}

export function installAppearance() {
  watch(resolvedTheme, value => {
    document.documentElement.dataset.theme = value
  }, { immediate: true, flush: 'sync' })

  scheme?.addEventListener?.('change', event => {
    systemDark.value = event.matches
  })
  motion?.addEventListener?.('change', event => {
    reducedMotion.value = event.matches
  })
  activeWindow?.addEventListener('storage', event => {
    if (event.key === themeKey) theme.value = parseTheme(event.newValue)
  })
}
