<template>
  <section class="library-page" aria-labelledby="library-title">
    <header class="library-header">
      <h1 id="library-title">{{ t('routes.my-articles') }}</h1>
      <div class="library-actions">
        <label class="status-filter">
          <span class="sr-only">{{ t('articles.statusFilter') }}</span>
          <UiSelect class="ui-field" v-model="status" @change="onFilter" :options="statusOptions" />
        </label>
        <button class="ui-button" type="button" :aria-busy="importing" :disabled="importing" @click="triggerImport">{{ t('articles.import') }}</button>
        <button class="ui-button ui-button--primary" type="button" @click="router.push('/editor/new')">{{ t('routes.editor-new') }}</button>
        <input ref="importInput" type="file" :accept="IMPORT_ACCEPT" hidden @change="onImportFile" />
      </div>
    </header>

    <div class="ui-panel library-table">
      <div class="ui-table-wrap" :aria-busy="loading">
        <table class="ui-table ui-table--responsive" aria-labelledby="library-title">
          <thead>
            <tr>
              <th scope="col">{{ t('articles.title') }}</th>
              <th scope="col">{{ t('articles.status') }}</th>
              <th scope="col">{{ t('articles.visibility') }}</th>
              <th scope="col">{{ t('editor.category') }}</th>
              <th scope="col">{{ t('articles.updated') }}</th>
              <th scope="col">{{ t('articles.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id">
              <td :data-label="t('articles.title')">
                <div class="row-title">
                  <button class="ui-button ui-button--text" type="button" @click="router.push('/article/' + row.id)">{{ row.title }}</button>
                  <span class="ui-tag" v-if="row.hasWorkingCopy">{{ t('articles.workingCopy') }}</span>
                </div>
              </td>
              <td :data-label="t('articles.status')">
                <div v-if="isScheduled(row)" class="schedule-status">
                  <span class="ui-tag">{{ t('articles.scheduled') }}</span>
                  <time :datetime="row.publishTime || undefined">{{ t('articles.scheduledTime', { time: formatDateTime(row.publishTime) }) }}</time>
                </div>
                <span class="ui-tag" v-else>{{ statusText(row.status) }}</span>
              </td>
              <td :data-label="t('articles.visibility')">{{ visibilityText(row.visibility) }}</td>
              <td :data-label="t('editor.category')">{{ row.categoryName || '–' }}</td>
              <td :data-label="t('articles.updated')"><time v-if="row.updateTime" :datetime="row.updateTime">{{ formatDateTime(row.updateTime) }}</time><span v-else>–</span></td>
              <td :data-label="t('articles.actions')">
                <div class="ui-actions">
                  <template v-if="row.status === 'TRASH'">
                    <button class="ui-button ui-button--text" type="button" @click="onRestore(row)">{{ t('editor.restore') }}</button>
                    <button class="ui-button ui-button--danger ui-button--text" type="button" @click="onForceDelete(row)">{{ t('articles.permanentDelete') }}</button>
                  </template>
                  <template v-else>
                    <button class="ui-button ui-button--primary ui-button--text" type="button" @click="router.push('/editor/' + row.id)">{{ t('articles.edit') }}</button>
                    <button class="ui-button ui-button--text" type="button" v-if="row.status !== 'PUBLISHED'" @click="onChangeStatus(row, 'PUBLISHED')">{{ t('editor.publish') }}</button>
                    <button class="ui-button ui-button--text" type="button" v-else @click="onChangeStatus(row, 'OFFLINE')">{{ t('articles.takeOffline') }}</button>
                    <button class="ui-button ui-button--text" type="button" @click="onExport(row)">{{ t('editor.export') }}</button>
                    <button class="ui-button ui-button--danger ui-button--text" type="button" @click="onDelete(row)">{{ t('articles.delete') }}</button>
                  </template>
                </div>
              </td>
            </tr>
            <tr v-if="!rows.length">
              <td colspan="6"><p class="ui-empty" role="status">{{ t(loading ? 'articles.loading' : 'articles.empty') }}</p></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pager">
        <UiPagination v-model:current-page="page" v-model:page-size="size" :total="total" :page-sizes="[10, 20, 50]" @current-change="load" @size-change="onFilter" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import UiSelect from '../ui/UiSelect.vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { t } from '../i18n'
import { notify, confirmAction } from '../ui/feedback'
import UiPagination from '../ui/UiPagination.vue'
import { deleteArticle, exportArticle, forceDeleteArticle, pageMyArticles, restoreArticle, updateArticleStatus } from '../api/article'
import type { ArticleStatus, ArticleSummary, ArticleVisibility } from '../api/types'
import { IMPORT_ACCEPT, useArticleImport } from '../composables/useArticleImport'
import { formatDateTime } from '../utils/format'

const router = useRouter()
const rows = ref<ArticleSummary[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const status = ref<ArticleStatus | ''>('')
const loading = ref(false)
let sequence = 0

const statusLabels = {
  DRAFT: 'articles.draft',
  PUBLISHED: 'articles.published',
  OFFLINE: 'articles.offline',
  TRASH: 'articles.trash'
}
const visibilityLabels: Record<ArticleVisibility, string> = {
  PUBLIC: 'editor.public',
  PASSWORD: 'editor.restricted',
  PRIVATE: 'articles.private'
}

async function load() {
  const current = ++sequence
  loading.value = true
  try {
    const data = await pageMyArticles({
      page: page.value, size: size.value, status: status.value || undefined
    })
    if (current !== sequence) return
    rows.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* The HTTP layer reports request errors. */ }
  finally { if (current === sequence) loading.value = false }
}

function onFilter() {
  page.value = 1
  void load()
}

async function onChangeStatus(row: ArticleSummary, target: 'PUBLISHED' | 'OFFLINE') {
  if (target === 'PUBLISHED' && row.hasWorkingCopy) {
    notify.info(t('articles.reviewWorkingCopy'))
    void router.push('/editor/' + row.id)
    return
  }
  const publishing = target === 'PUBLISHED'
  const action = t(publishing ? 'editor.publish' : 'articles.takeOffline')
  try {
    await confirmAction(t(publishing ? 'articles.confirmPublish' : 'articles.confirmOffline', { title: row.title }), action, {
      type: 'warning', confirmButtonText: action, cancelButtonText: t('editor.cancel')
    })
  } catch { return }
  try {
    await updateArticleStatus(row.id, target)
    notify.success(t(publishing ? 'articles.publishedSuccess' : 'articles.offlineSuccess'))
    void load()
  } catch { /* The HTTP layer reports request errors. */ }
}

function refreshAfterRemoval() {
  if (rows.value.length === 1 && page.value > 1) page.value -= 1
  void load()
}

async function onDelete(row: ArticleSummary) {
  const action = t('articles.delete')
  try {
    await confirmAction(t('articles.confirmDelete', { title: row.title }), action, {
      type: 'error', confirmButtonText: action, cancelButtonText: t('editor.cancel')
    })
  } catch { return }
  try {
    await deleteArticle(row.id)
    notify.success(t('articles.deleted'))
    refreshAfterRemoval()
  } catch { /* The HTTP layer reports request errors. */ }
}

async function onRestore(row: ArticleSummary) {
  const action = t('editor.restore')
  try {
    await confirmAction(t('articles.confirmRestore', { title: row.title }), action, {
      type: 'info', confirmButtonText: action, cancelButtonText: t('editor.cancel')
    })
  } catch { return }
  try {
    await restoreArticle(row.id)
    notify.success(t('articles.restored'))
    refreshAfterRemoval()
  } catch { /* The HTTP layer reports request errors. */ }
}

async function onForceDelete(row: ArticleSummary) {
  const action = t('articles.permanentDelete')
  try {
    await confirmAction(t('articles.confirmPermanentDelete', { title: row.title }), action, {
      type: 'error', confirmButtonText: action, cancelButtonText: t('editor.cancel')
    })
  } catch { return }
  try {
    await forceDeleteArticle(row.id)
    notify.success(t('articles.deletedPermanently'))
    refreshAfterRemoval()
  } catch { /* The HTTP layer reports request errors. */ }
}

const importInput = ref<HTMLInputElement | null>(null)
const { importing, handleFile: handleImportFile } = useArticleImport({
  onImported: item => router.push('/editor/' + item.id),
  onBatchDone: load
})

function triggerImport() {
  importInput.value?.click()
}

async function onImportFile(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const file = event.target.files?.[0]
  event.target.value = ''
  await handleImportFile(file)
}

async function onExport(row: ArticleSummary) {
  try { await exportArticle(row.id, row.editorType === 'RICHTEXT' ? 'html' : 'md') }
  catch { /* The HTTP layer reports request errors. */ }
}

function isScheduled(row: ArticleSummary) {
  return row.status === 'PUBLISHED' && row.publishTime
    && new Date(row.publishTime.replace(' ', 'T')).getTime() > Date.now()
}

function visibilityText(value: ArticleSummary['visibility']) {
  return t((value && visibilityLabels[value]) || 'editor.public')
}

function statusText(value: ArticleSummary['status']) {
  if (!value) return '–'
  const label = statusLabels[value]
  return label ? t(label) : value
}

onMounted(load)
onBeforeUnmount(() => { sequence++ })

const statusOptions = computed(() => [
  { value: '', label: t('articles.allStatuses') },
  { value: 'DRAFT', label: t('articles.draft') },
  { value: 'PUBLISHED', label: t('articles.published') },
  { value: 'OFFLINE', label: t('articles.offline') }
])
</script>

<style scoped lang="less">
.library-page { min-width: 0; }
.library-header, .library-actions, .row-title { display: flex; align-items: center; gap: .65rem; flex-wrap: wrap; }
.library-header { justify-content: space-between; gap: .9rem 1.5rem; margin-block-end: 1.1rem; }
.library-header h1 { margin: 0; font-size: clamp(1.65rem, 2vw, 2.25rem); }
.library-table { min-width: 0; }
.row-title .ui-button { min-width: 0; text-align: start; overflow-wrap: anywhere; }
.schedule-status { display: grid; justify-items: start; gap: .25rem; }
.schedule-status time { color: var(--muted); font-size: .8rem; }
.pager { display: flex; justify-content: flex-end; margin-block-start: 1rem; }
@media (max-width: 38rem) {
  .library-actions { width: 100%; }
  .library-actions > * { flex: 1 1 auto; }
  .status-filter .ui-select { width: 100%; }
  .pager { justify-content: flex-start; }
}
</style>
