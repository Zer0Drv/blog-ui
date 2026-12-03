<template>
  <section class="ui-panel" :aria-busy="loading || saving">
    <header class="header">
      <h1>{{ t('routes.admin-site') }}</h1>
      <button class="ui-button ui-button--primary" form="site-settings" type="submit" :disabled="loading || saving"
        :aria-busy="saving">{{ t('common.save') }}</button>
    </header>
    <form id="site-settings" class="ui-form site-form" @submit.prevent="onSave">
      <div v-for="field in fields" :key="field.key" class="ui-form-field">
        <label :for="field.name">{{ t('siteSettings.' + field.name) }}</label>
        <UiInput :id="field.name" v-model="form[field.key]" :type="field.type"
          :maxlength="field.limit" :rows="field.type === 'textarea' ? 3 : undefined"
          :placeholder="'example' in field ? field.example : undefined"
          :aria-describedby="field.name === 'address' ? 'site-address-help' : undefined" />
        <p v-if="field.name === 'address'" id="site-address-help" class="form-tip">{{ t('siteSettings.addressHelp') }}</p>
      </div>
      <div class="ui-form-field">
        <div class="ui-actions"><UiSwitch id="site-review" v-model="reviewRequired" aria-describedby="site-review-help" /><label for="site-review">{{ t('siteSettings.review') }}</label></div>
        <p id="site-review-help" class="form-tip">{{ t('siteSettings.reviewHelp') }}</p>
      </div>
      <div class="ui-form-field">
        <div class="ui-actions"><UiSwitch id="site-friends" v-model="friendLinksEnabled" aria-describedby="site-friends-help" /><label for="site-friends">{{ t('siteSettings.friendLinks') }}</label></div>
        <p id="site-friends-help" class="form-tip">{{ t('siteSettings.friendLinksHelp') }}</p>
      </div>
      <fieldset class="navigation-picker ui-form-field" aria-describedby="site-navigation-help">
        <legend>{{ t('siteSettings.navigation') }}</legend>
        <div class="available-pages">
          <p v-if="!pageOptions.length" class="form-tip">{{ t('common.empty') }}</p>
          <label v-for="item in pageOptions" :key="item.id" class="choice">
            <input type="checkbox" :checked="navigationSlugs.includes(item.slug)"
              :disabled="navigationSlugs.length >= 20 && !navigationSlugs.includes(item.slug)"
              @change="selectPage(item.slug, $event)" />
            <span>{{ item.title }}</span>
            <span class="ui-tag">{{ t(item.status === 'PUBLISHED' ? 'adminArticles.statusPUBLISHED' : 'siteSettings.unpublished') }}</span>
          </label>
        </div>
        <ol v-if="navigationSlugs.length" class="navigation-order">
          <li v-for="(slug, index) in navigationSlugs" :key="slug">
            <span>{{ pageOptions.find(item => item.slug === slug)?.title || slug }}</span>
            <div class="ui-actions">
              <button class="ui-button" type="button" :disabled="index === 0" @click="moveNavigation(index, -1)">{{ t('siteSettings.moveUp') }}</button>
              <button class="ui-button" type="button" :disabled="index === navigationSlugs.length - 1" @click="moveNavigation(index, 1)">{{ t('siteSettings.moveDown') }}</button>
              <button class="ui-button ui-button--danger" type="button" @click="removePage(slug)">{{ t('settings.remove') }}</button>
            </div>
          </li>
        </ol>
        <p id="site-navigation-help" class="form-tip">{{ t('siteSettings.navigationHelp') }}</p>
      </fieldset>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { getAdminSiteConfig, saveAdminSiteConfig } from '../../api/admin'
import { listAdminPages, notifyPageNavigationChanged } from '../../api/page'
import type { SiteConfig, SitePage } from '../../api/types'
import { publishSiteConfig } from '../../composables/useSiteConfig'
import { t } from '../../i18n'
import { notify } from '../../ui/feedback'
import UiInput from '../../ui/UiInput.vue'
import UiSwitch from '../../ui/UiSwitch.vue'

const fields = [
  { key: 'site.name', name: 'name', type: 'text', limit: 64, example: '嘉豪的牌桌' },
  { key: 'site.description', name: 'description', type: 'textarea', limit: 255 },
  { key: 'site.logo', name: 'logo', type: 'text', limit: 512 },
  { key: 'site.icp', name: 'icp', type: 'text', limit: 64 },
  { key: 'site.footer', name: 'footer', type: 'text', limit: 255 },
  { key: 'site.base_url', name: 'address', type: 'text', limit: 255, example: 'http://localhost:5173' }
] as const
const keys = [...fields.map(field => field.key), 'comment.review_required', 'site.friend_links_enabled', 'site.page_navigation']
const loading = ref(false)
const saving = ref(false)
const form = reactive<SiteConfig>(Object.fromEntries(keys.map(key => [key, ''])))
const navigationSlugs = ref<string[]>([])
const pageOptions = ref<SitePage[]>([])

function parseNavigation(raw: string) {
  try {
    const parsed: unknown = JSON.parse(raw || '[]')
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : []
  } catch { return [] }
}

function removePage(slug: string) {
  navigationSlugs.value = navigationSlugs.value.filter(value => value !== slug)
}

function selectPage(slug: string, event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  if (!event.target.checked) removePage(slug)
  else if (navigationSlugs.value.length < 20) navigationSlugs.value.push(slug)
}

function moveNavigation(index: number, direction: -1 | 1) {
  const other = index + direction
  if (other < 0 || other >= navigationSlugs.value.length) return
  const next = [...navigationSlugs.value]
  const current = next[index]
  next[index] = next[other]
  next[other] = current
  navigationSlugs.value = next
}

const reviewRequired = computed({
  get: () => form['comment.review_required'] === 'true',
  set: value => { form['comment.review_required'] = value ? 'true' : 'false' }
})
const friendLinksEnabled = computed({
  get: () => form['site.friend_links_enabled'] === 'true',
  set: value => { form['site.friend_links_enabled'] = value ? 'true' : 'false' }
})

async function load() {
  loading.value = true
  try {
    const data = await getAdminSiteConfig()
    for (const key of keys) form[key] = data?.[key] ?? ''
    navigationSlugs.value = parseNavigation(form['site.page_navigation'])
    const pages = await listAdminPages({ page: 1, size: 500 })
    pageOptions.value = pages.records || []
  } catch { /* The request handler reports the failure. */ }
  finally { loading.value = false }
}

async function onSave() {
  if (loading.value || saving.value) return
  saving.value = true
  try {
    form['site.page_navigation'] = JSON.stringify(navigationSlugs.value)
    const values = Object.fromEntries(keys.map(key => [key, form[key] || '']))
    const data = await saveAdminSiteConfig(values)
    for (const key of keys) form[key] = data?.[key] ?? values[key]
    publishSiteConfig(Object.fromEntries(['site.name', 'site.description', 'site.icp', 'site.friend_links_enabled'].map(key => [key, form[key]])))
    notify.success(t('siteSettings.saved'))
    notifyPageNavigationChanged()
  } catch { /* The request handler reports the failure. */ }
  finally { saving.value = false }
}

onMounted(load)
</script>

<style scoped lang="less">
.header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .65rem; margin-bottom: 1.25rem; }
h1 { margin: 0; font-size: clamp(1.35rem, 3vw, 2rem); }
.site-form { max-width: 48rem; }
.navigation-picker { margin: 0; padding: .7rem; border: 1px solid var(--border); border-radius: var(--radius); }
.navigation-picker legend { padding-inline: .35rem; font-weight: 650; }
.available-pages { max-height: 14rem; overflow-y: auto; }
.choice { display: flex; align-items: center; gap: .65rem; min-height: 2.75rem; }
.navigation-order { margin: .3rem 0; padding-inline-start: 1.3rem; }
.navigation-order li { margin-block: .5rem; overflow-wrap: anywhere; }
.navigation-order li span { display: inline-block; margin-block-end: .25rem; }
.form-tip { margin: 0; color: var(--muted); font-size: .85rem; }
</style>
