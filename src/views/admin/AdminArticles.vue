<template>
  <section class="ui-panel admin-articles">
    <header class="grid gap-4 lg:flex lg:items-end lg:justify-between">
      <div>
        <h1>{{ t('routes.admin-articles') }}</h1>
      </div>
      <div class="ui-actions">
        <button type="button" class="ui-button" :aria-busy="exporting"
          :disabled="exporting || selected.size === 0" @click="exportSelected">
          {{ selected.size ? t('adminArticles.exportCount', { count: formatNumber(selected.size) }) : t('adminArticles.export') }}
        </button>
        <UiSelect v-model="status" class="ui-field" :aria-label="t('adminArticles.filterStatus')" @change="filter" :options="statusOptions" />
        <form class="ui-actions" role="search" @submit.prevent="filter">
          <UiInput v-model="keyword" type="search" clearable :aria-label="t('adminArticles.keyword')"
            :placeholder="t('adminArticles.keyword')" @clear="filter" />
          <button class="ui-button ui-button--primary" type="submit">{{ t('common.search') }}</button>
        </form>
      </div>
    </header>

    <div class="ui-table-wrap mt-5" :aria-busy="loading">
      <table class="ui-table ui-table--responsive">
        <thead>
          <tr>
            <th scope="col">
              <input type="checkbox" :aria-label="t('adminArticles.selectPage')" :checked="allSelected"
                :indeterminate.prop="selected.size > 0 && !allSelected" @change="togglePage" />
            </th>
            <th v-for="column in columns" :key="column" scope="col">{{ t('adminArticles.' + column) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id">
            <td :data-label="t('adminArticles.select')">
              <input type="checkbox" :aria-label="t('adminArticles.selectRow', { title: row.title })"
                :checked="selected.has(row.id)" @change="toggleRow(row.id, $event)" />
            </td>
            <td :data-label="t('adminArticles.title')"><RouterLink :to="`/article/${row.id}`">{{ row.title }}</RouterLink></td>
            <td :data-label="t('adminArticles.slug')">{{ row.slug || '–' }}</td>
            <td :data-label="t('adminArticles.author')">{{ row.author?.nickname || row.author?.username || row.authorNickname || '–' }}</td>
            <td :data-label="t('adminArticles.status')"><span class="ui-tag">{{ labelStatus(row.status) }}</span></td>
            <td :data-label="t('adminArticles.visibility')">{{ t('adminArticles.visibility' + (row.visibility || 'PUBLIC')) }}</td>
            <td :data-label="t('adminArticles.top')"><UiSwitch :model-value="Boolean(row.isTop)" :loading="row.changingTop"
              :aria-label="t('adminArticles.top') + ': ' + row.title" @change="setTop(row, $event)" /></td>
            <td :data-label="t('adminArticles.recommended')"><UiSwitch :model-value="Boolean(row.isRecommended)" :loading="row.changingRecommendation"
              :aria-label="t('adminArticles.recommended') + ': ' + row.title" @change="setRecommended(row, $event)" /></td>
            <td :data-label="t('adminArticles.views')">{{ formatNumber(row.viewCount ?? 0) }}</td>
            <td :data-label="t('adminArticles.date')">{{ formatDate(row.publishTime || row.createTime || '') }}</td>
            <td :data-label="t('adminArticles.actions')">
              <div class="ui-actions">
                <RouterLink class="ui-button ui-button--text" :to="`/article/${row.id}`">{{ t('adminArticles.open') }}</RouterLink>
                <button v-if="row.status !== 'OFFLINE'" type="button" class="ui-button ui-button--danger"
                  @click="takeOffline(row)">{{ t('adminArticles.takeOffline') }}</button>
                <button type="button" class="ui-button ui-button--danger"
                  @click="permanentlyDelete(row)">{{ t('adminArticles.forceDelete') }}</button>
              </div>
            </td>
          </tr>
          <tr v-if="!rows.length"><td colspan="11"><p class="ui-empty" role="status">{{ t(loading ? 'common.loading' : 'adminArticles.empty') }}</p></td></tr>
        </tbody>
      </table>
    </div>

    <UiPagination v-model:current-page="page" v-model:page-size="size" class="mt-4"
      :total="total" :page-sizes="[10, 20, 50]" @current-change="load" @size-change="filter" />
  </section>
</template>

<script setup lang="ts">
import UiSelect from '../../ui/UiSelect.vue'
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { offlineArticle, pageAdminArticles, setArticleRecommended, setArticleTop } from '../../api/admin'
import { exportArticlesZip, forceDeleteArticle } from '../../api/article'
import type { ArticleStatus, ArticleSummary, Id } from '../../api/types'
import { formatDate, formatNumber, t } from '../../i18n'
import { confirmAction, notify } from '../../ui/feedback'
import UiInput from '../../ui/UiInput.vue'
import UiPagination from '../../ui/UiPagination.vue'
import UiSwitch from '../../ui/UiSwitch.vue'

interface ManageableArticle extends ArticleSummary {
  authorNickname?: string
  changingTop?: boolean
  changingRecommendation?: boolean
}

const statuses = ['DRAFT', 'PUBLISHED', 'OFFLINE'] as const
const columns = ['title', 'slug', 'author', 'status', 'visibility', 'top', 'recommended', 'views', 'date', 'actions'] as const
const rows = ref<ManageableArticle[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const status = ref<ArticleStatus | ''>('')
const keyword = ref('')
const loading = ref(false)
const selected = ref(new Set<Id>())
const exporting = ref(false)
const allSelected = computed(() => rows.value.length > 0 && rows.value.every(row => selected.value.has(row.id)))
let requestId = 0

function labelStatus(value?: ArticleSummary['status']) {
  return value ? t('adminArticles.status' + value) : '–'
}

function toggleRow(id: Id, event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  if (event.target.checked) selected.value.add(id)
  else selected.value.delete(id)
}

function togglePage(event: Event) {
  if (event.target instanceof HTMLInputElement) {
    selected.value = new Set(event.target.checked ? rows.value.map(row => row.id) : [])
  }
}

async function exportSelected() {
  if (!selected.value.size || exporting.value) return
  exporting.value = true
  try {
    await exportArticlesZip(rows.value.filter(row => selected.value.has(row.id)).map(row => row.id))
  } catch { /* The request handler reports the failure. */ }
  finally { exporting.value = false }
}

async function load() {
  const id = ++requestId
  loading.value = true
  try {
    const data = await pageAdminArticles({
      page: page.value,
      size: size.value,
      status: status.value || undefined,
      keyword: keyword.value || undefined
    })
    if (id !== requestId) return
    rows.value = data.records || []
    total.value = Number(data.total) || 0
    selected.value.clear()
  } catch { /* The request handler reports the failure. */ }
  finally {
    if (id === requestId) loading.value = false
  }
}

function filter() {
  page.value = 1
  void load()
}

async function setTop(row: ManageableArticle, value: boolean) {
  row.changingTop = true
  try {
    await setArticleTop(row.id, Number(value))
    row.isTop = Number(value)
    notify.success(t(value ? 'adminArticles.pinned' : 'adminArticles.unpinned'))
  } catch { /* The request handler reports the failure. */ }
  finally { row.changingTop = false }
}

async function setRecommended(row: ManageableArticle, value: boolean) {
  row.changingRecommendation = true
  try {
    await setArticleRecommended(row.id, Number(value))
    row.isRecommended = Number(value)
    notify.success(t(value ? 'adminArticles.addedRecommendation' : 'adminArticles.removedRecommendation'))
  } catch { /* The request handler reports the failure. */ }
  finally { row.changingRecommendation = false }
}

async function takeOffline(row: ManageableArticle) {
  try {
    await confirmAction(t('adminArticles.confirmOffline', { title: row.title }), t('adminArticles.takeOffline'), {
      type: 'warning', confirmButtonText: t('adminArticles.takeOffline')
    })
  } catch { return }
  try {
    await offlineArticle(row.id)
    notify.success(t('adminArticles.statusOFFLINE'))
    void load()
  } catch { /* The request handler reports the failure. */ }
}

async function permanentlyDelete(row: ManageableArticle) {
  try {
    await confirmAction(t('adminArticles.confirmDelete', { title: row.title }), t('adminArticles.forceDelete'), {
      type: 'error', confirmButtonText: t('adminArticles.forceDelete')
    })
  } catch { return }
  try {
    await forceDeleteArticle(row.id)
    notify.success(t('adminArticles.deleted'))
    if (rows.value.length === 1 && page.value > 1) page.value -= 1
    void load()
  } catch { /* The request handler reports the failure. */ }
}

onMounted(load)

const statusOptions = computed(() => [
  { value: '', label: t('adminArticles.all') },
  ...statuses.map(value => ({ value, label: labelStatus(value) }))
])
</script>

<style scoped lang="less">
h1 { margin: 0; font-size: clamp(1.35rem, 3vw, 2rem); line-height: 1.2; }
td:has(.ui-empty) { display: table-cell; }
td:has(.ui-empty)::before { display: none; }
</style>
