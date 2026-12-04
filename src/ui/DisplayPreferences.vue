<template>
  <div class="display-preferences">
    <details class="preference-menu" @keydown.esc.prevent.stop="close">
      <summary ref="trigger" :aria-label="currentLanguage + ' · ' + t('common.language') + ' / ' + t('common.appearance')">
        <Languages :size="16" aria-hidden="true" />
        <span>{{ currentLanguage }}</span>
      </summary>
      <div class="preference-panel">
        <label for="ui-language">{{ t('common.language') }}</label>
        <UiSelect id="ui-language" class="ui-field" :model-value="locale" @update:model-value="changeLanguage" :options="languageOptions" />
        <label for="ui-theme">{{ t('common.appearance') }}</label>
        <UiSelect id="ui-theme" class="ui-field" :model-value="themePreference" @update:model-value="changeTheme" :options="themeOptions" />
      </div>
    </details>
    <ClickSpark>
      <button class="quick-theme" type="button"
        :aria-label="t(resolvedTheme === 'dark' ? 'common.switchLight' : 'common.switchDark')"
        @click="setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark')">
        <component :is="resolvedTheme === 'dark' ? Sun : Moon" :size="17" aria-hidden="true" />
      </button>
    </ClickSpark>
  </div>
</template>

<script setup lang="ts">
import UiSelect from './UiSelect.vue'
import { computed, useTemplateRef } from 'vue'
import { Languages, Moon, Sun } from '@lucide/vue'
import { locale, locales, setLocale, t } from '../i18n'
import { parseTheme, resolvedTheme, setThemePreference, themePreference } from '../preferences'
import ClickSpark from './motion/ClickSpark.vue'

const trigger = useTemplateRef<HTMLElement>('trigger')
const abbreviation = { 'zh-CN': '中', 'en-US': 'EN', 'ja-JP': '日' }
const currentLanguage = computed(() => abbreviation[locale.value])

function changeLanguage(value: unknown) {
  const language = locales.find(candidate => candidate === value)
  if (language) setLocale(language)
}

function changeTheme(value: unknown) {
  setThemePreference(parseTheme(value))
}

function close() {
  const details = trigger.value?.parentElement
  if (details instanceof HTMLDetailsElement) details.open = false
  trigger.value?.focus()
}

const languageOptions = [
  { value: 'zh-CN', label: '简体中文', lang: 'zh-CN' },
  { value: 'en-US', label: 'English', lang: 'en-US' },
  { value: 'ja-JP', label: '日本語', lang: 'ja-JP' }
] as const
const themeOptions = computed(() => [
  { value: 'system', label: t('common.system') },
  { value: 'light', label: t('common.light') },
  { value: 'dark', label: t('common.dark') }
])
</script>

<style scoped lang="less">
.display-preferences {
  display: flex;
  align-items: center;
  gap: .35rem;
  min-width: max-content;
}

.preference-menu { position: relative; }

summary, .quick-theme {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: .38rem;
  padding: .32rem .7rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  list-style: none;
}

summary::-webkit-details-marker { display: none; }
summary:hover, [open] > summary, .quick-theme:hover { border-color: var(--accent); }
summary span { font-size: .76rem; font-weight: 720; }

.preference-panel {
  position: absolute;
  inset-inline-end: 0;
  z-index: 12;
  display: grid;
  gap: .36rem;
  width: max-content;
  min-width: 11rem;
  margin-top: .48rem;
  padding: .72rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: var(--shadow);

  label { color: var(--muted); font-size: .8rem; }
  .ui-select + label { margin-top: .34rem; }
}

@media (max-width: 720px) {
  summary, .quick-theme { min-height: 44px; }
}
</style>
