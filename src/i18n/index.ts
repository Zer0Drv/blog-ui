import { computed, watch } from 'vue'
import { createI18n } from 'vue-i18n'
import { readPreference, savePreference } from '../preferences'
import { commonMessages } from './common'
import componentMessages from '../components/messages'
import coreMessages from '../router/coreMessages'
import publicMessages from '../views/publicMessages'
import workspaceMessages from '../views/workspaceMessages'
import editorMessages from '../views/editorMessages'
import socialMessages from '../views/socialMessages'
import adminMessages from '../views/adminMessages'
import libraryMessages from '../views/libraryMessages'

export const locales = ['zh-CN', 'en-US', 'ja-JP'] as const
export type Locale = typeof locales[number]

const languageKey = 'blog.ui.language'

export function matchLanguage(languages: readonly string[]): Locale {
  for (const language of languages) {
    const base = language.toLowerCase().split('-')[0]
    if (base === 'zh') return 'zh-CN'
    if (base === 'en') return 'en-US'
    if (base === 'ja') return 'ja-JP'
  }
  return 'zh-CN'
}

const saved = readPreference(languageKey)
const initial = locales.find(language => language === saved) ??
  matchLanguage(typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language])

export const i18n = createI18n({
  legacy: false,
  locale: initial,
  fallbackLocale: 'zh-CN',
  messages: Object.fromEntries(locales.map(language => [
    language,
    {
      ...commonMessages[language],
      ...componentMessages[language],
      ...coreMessages[language],
      ...publicMessages[language],
      ...workspaceMessages[language],
      ...editorMessages[language],
      ...socialMessages[language],
      ...adminMessages[language],
      ...libraryMessages[language]
    }
  ]))
})

export const locale = computed(() =>
  locales.find(language => language === i18n.global.locale.value) ?? initial
)

export function installLocale() {
  watch(locale, value => {
    document.documentElement.lang = value
  }, { immediate: true, flush: 'sync' })
}

export function setLocale(value: Locale) {
  if (!locales.includes(value)) return
  i18n.global.locale.value = value
  savePreference(languageKey, value)
}

export function t(key: string, params: Record<string, unknown> = {}) {
  return i18n.global.t(key, params)
}

export function formatDate(value: string | number | Date, options: Intl.DateTimeFormatOptions = {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
}) {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.valueOf()) ? '–' : new Intl.DateTimeFormat(locale.value, options).format(date)
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(locale.value, options).format(value)
}
