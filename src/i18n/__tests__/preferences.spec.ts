import { effectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type LocaleTree = { [key: string]: string | LocaleTree }
const themeKey = 'blog.ui.theme'
const languageKey = 'blog.ui.language'
const originalLanguages = Object.getOwnPropertyDescriptor(window.navigator, 'languages')

function messageLeaves(messages: LocaleTree, prefix = ''): [string, string][] {
  return Object.entries(messages).flatMap(([key, value]) => typeof value === 'string'
    ? [[prefix + key, value]]
    : messageLeaves(value, prefix + key + '.'))
}

function placeholders(value: string) {
  return [...new Set(Array.from(value.matchAll(/\{\s*([\w-]+)\s*\}/g), match => match[1]))].sort()
}

function setLanguages(languages: string[]) {
  Object.defineProperty(window.navigator, 'languages', { configurable: true, value: languages })
}

function mediaQuery(query: string, matches: boolean) {
  const changes = new EventTarget()
  return {
    media: query,
    matches,
    addEventListener: changes.addEventListener.bind(changes),
    setMatches(value: boolean) {
      this.matches = value
      changes.dispatchEvent(Object.assign(new Event('change'), { matches: value }))
    }
  }
}

describe('application display preferences', () => {
  beforeEach(() => {
    vi.resetModules()
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.lang = ''
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    if (originalLanguages) Object.defineProperty(window.navigator, 'languages', originalLanguages)
  })

  it('has matching keys and named substitutions in all three compiled locales', async () => {
    const { i18n, locales } = await import('../index')
    const keys = Object.fromEntries(locales.map(language => [
      language,
      new Map(messageLeaves(i18n.global.getLocaleMessage(language) as LocaleTree))
    ]))
    const reference = keys['zh-CN']
    expect(reference.size).toBeGreaterThan(0)

    for (const language of locales) {
      const dictionary = keys[language]
      const missing = [...reference.keys()].filter(key => !dictionary.has(key))
      const extra = [...dictionary.keys()].filter(key => !reference.has(key))
      const empty = [...dictionary].filter(([, value]) => !value.trim()).map(([key]) => key)
      const substitutions = [...reference].flatMap(([key, text]) => {
        const translation = dictionary.get(key)
        if (translation === undefined) return []
        const expected = placeholders(text)
        const actual = placeholders(translation)
        return expected.join() === actual.join() ? [] : [{ key, expected, actual }]
      })
      expect({ missing, extra, empty, substitutions }, language).toEqual({
        missing: [], extra: [], empty: [], substitutions: []
      })
    }

    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      for (const language of locales) {
        for (const [key, text] of keys[language]) {
          const named = Object.fromEntries(placeholders(text).map(name => [name, 2]))
          i18n.global.t(key, named, { locale: language })
        }
      }
      expect(errors.mock.calls).toEqual([])
    } finally {
      errors.mockRestore()
    }
  })

  it.each([
    { languages: ['fr-FR', 'ja'], stored: null, expected: 'ja-JP' },
    { languages: ['en-GB', 'zh-TW'], stored: null, expected: 'en-US' },
    { languages: ['ja-JP'], stored: 'en-US', expected: 'en-US' },
    { languages: ['it-IT'], stored: 'unsupported', expected: 'zh-CN' }
  ])('initializes $expected for $languages and preference $stored', async ({ languages, stored, expected }) => {
    setLanguages(languages)
    if (stored) window.localStorage.setItem(languageKey, stored)
    const { installLocale, locale, setLocale } = await import('../index')
    const scope = effectScope()
    try {
      scope.run(installLocale)
      expect(locale.value).toBe(expected)
      expect(document.documentElement.lang).toBe(expected)

      setLocale('ja-JP')
      expect(locale.value).toBe('ja-JP')
      expect(document.documentElement.lang).toBe('ja-JP')
      expect(window.localStorage.getItem(languageKey)).toBe('ja-JP')
    } finally {
      scope.stop()
    }
  })

  it('follows live media settings and restores an explicit choice after module reload', async () => {
    const scheme = mediaQuery('(prefers-color-scheme: dark)', true)
    const motion = mediaQuery('(prefers-reduced-motion: reduce)', false)
    vi.stubGlobal('matchMedia', (query: string) => query === scheme.media ? scheme : motion)

    const preferences = await import('../../preferences')
    const scope = effectScope()
    try {
      scope.run(preferences.installAppearance)
      expect(preferences.themePreference.value).toBe('system')
      expect(preferences.resolvedTheme.value).toBe('dark')
      expect(document.documentElement.dataset.theme).toBe('dark')
      expect(preferences.prefersReducedMotion.value).toBe(false)

      scheme.setMatches(false)
      motion.setMatches(true)
      expect(preferences.resolvedTheme.value).toBe('light')
      expect(preferences.prefersReducedMotion.value).toBe(true)
      preferences.setThemePreference('light')
      scheme.setMatches(true)
      expect(document.documentElement.dataset.theme).toBe('light')
      expect(window.localStorage.getItem(themeKey)).toBe('light')

      vi.resetModules()
      const reloaded = await import('../../preferences')
      expect(reloaded.themePreference.value).toBe('light')
      expect(reloaded.resolvedTheme.value).toBe('light')
    } finally {
      scope.stop()
    }
  })
})
