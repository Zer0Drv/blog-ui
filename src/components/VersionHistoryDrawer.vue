<template>
  <UiDialog :model-value="visible" :title="tr('title')" width="680px" placement="right" @update:model-value="emit('update:visible', $event)">
    <form v-if="versions.length" class="compare-controls" @submit.prevent="compare">
      <label>{{ tr('base') }}
        <select v-model="fromVersion" class="ui-field">
          <option v-for="version in versions" :key="version.version" :value="version.version">v{{ version.version }}</option>
        </select>
      </label>
      <label>{{ tr('target') }}
        <select v-model="toVersion" class="ui-field">
          <option value="saved">{{ tr('saved') }}</option>
          <option v-for="version in versions" :key="version.version" :value="version.version">v{{ version.version }}</option>
        </select>
      </label>
      <button class="ui-button ui-button--primary" type="submit" :disabled="comparing">{{ tr('compare') }}</button>
    </form>
    <p v-if="compareFailed" role="alert">{{ tr('failed') }}</p>
    <ArticleVersionComparison v-if="comparison" v-bind="comparison" :after-label="comparison.afterLabel ?? tr('saved')" />

    <p v-if="loading" role="status">{{ t('ui.loading') }}</p>
    <p v-else-if="!versions.length">{{ tr('empty') }}</p>
    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr><th scope="col">{{ tr('version') }}</th><th scope="col">{{ tr('postTitle') }}</th><th scope="col">{{ tr('time') }}</th><th scope="col">{{ tr('actions') }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="row in versions" :key="row.version">
            <th scope="row">v{{ row.version }}</th>
            <td>{{ row.title }}</td>
            <td>{{ formatDateTime(row.createTime) }}</td>
            <td>
              <button type="button" class="ui-button ui-button--text" @click="onPreview(row)">{{ tr('preview') }}</button>
              <button type="button" class="ui-button ui-button--text" :disabled="busy" @click="emit('restore', row.version)">{{ tr('restore') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <UiDialog v-model="previewVisible" :title="tr('previewTitle', { version: preview?.version || '' })" width="720px">
      <p v-if="previewLoading" role="status">{{ t('ui.loading') }}</p>
      <div v-if="preview" class="preview-body">
        <MdContentPreview v-if="preview.editorType === 'MARKDOWN'" :content="preview.content || ''" :editor-id="previewId" />
        <div v-else class="rich-preview" v-html="sanitizedPreview"></div>
      </div>
    </UiDialog>
  </UiDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UiDialog from '../ui/UiDialog.vue'
import { t } from '../i18n'
import { formatDateTime } from '../utils/format'
import type { Article, ArticleVersion, Id } from '../api/types'
import { getArticleEditing, getArticleVersion, listArticleVersions } from '../api/article'
import { sanitizeHtml } from '../utils/sanitize'
import MdContentPreview from './MdContentPreview.vue'
import ArticleVersionComparison from './ArticleVersionComparison.vue'

const props = defineProps<{ visible?: boolean; articleId: Id; busy?: boolean }>()
// The editor owns flushing, the revision token and restore confirmation.
const emit = defineEmits<{ 'update:visible': [boolean]; restore: [number] }>()
const tr = (key: string, params?: Record<string, unknown>) => t(`components.versions.${key}`, params)

const versions = ref<ArticleVersion[]>([])
const loading = ref(false)
const previewVisible = ref(false)
const previewLoading = ref(false)
const preview = ref<ArticleVersion | null>(null)
const previewId = computed(() => `version-preview-${props.articleId}`)
const fromVersion = ref<number | null>(null)
const toVersion = ref<number | 'saved'>('saved')
const comparison = ref<{ before: ArticleVersion; after: ArticleVersion | Article; beforeLabel: string; afterLabel?: string } | null>(null)
const comparing = ref(false)
const compareFailed = ref(false)
let request = 0
let listRequest = 0
let previewRequest = 0

watch([fromVersion, toVersion, () => props.articleId, () => props.visible], () => {
  request++
  comparison.value = null
  comparing.value = false
  compareFailed.value = false
}, { flush: 'sync' })
watch([() => props.articleId, () => props.visible], () => {
  listRequest++
  previewRequest++
  versions.value = []
  previewVisible.value = false
  if (props.visible) void load()
}, { immediate: true, flush: 'sync' })

// #9：历史快照同样可能包含恶意 HTML，预览前消毒
const sanitizedPreview = computed(() => sanitizeHtml(preview.value?.content || ''))

async function load() {
  const ticket = ++listRequest
  loading.value = true
  fromVersion.value = null
  toVersion.value = 'saved'
  try {
    const rows = await listArticleVersions(props.articleId) || []
    if (ticket !== listRequest) return
    versions.value = rows
    fromVersion.value = rows[0]?.version ?? null
  } catch { /* 拦截器已提示 */ } finally {
    if (ticket === listRequest) loading.value = false
  }
}

async function compare() {
  if (comparing.value || fromVersion.value == null) return
  const ticket = ++request
  const id = props.articleId
  const from = fromVersion.value
  const to = toVersion.value
  comparing.value = true
  compareFailed.value = false
  comparison.value = null
  try {
    const before = getArticleVersion(id, from)
    const after = to === 'saved' ? getArticleEditing(id) : to === from ? before : getArticleVersion(id, to)
    const [left, right] = await Promise.all([before, after])
    if (ticket !== request) return
    comparison.value = {
      before: left, after: right, beforeLabel: `v${from}`,
      afterLabel: to === 'saved' ? undefined : `v${to}`
    }
  } catch {
    if (ticket === request) compareFailed.value = true
  } finally {
    if (ticket === request) comparing.value = false
  }
}

async function onPreview(row: ArticleVersion) {
  const ticket = ++previewRequest
  previewVisible.value = true
  previewLoading.value = true
  preview.value = null
  try {
    const result = await getArticleVersion(props.articleId, row.version)
    if (ticket === previewRequest) preview.value = result
  } catch { /* 拦截器已提示 */ } finally {
    if (ticket === previewRequest) previewLoading.value = false
  }
}

</script>

<style scoped lang="less">
.compare-controls { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: end; margin-bottom: 16px; }
.compare-controls label { display: grid; gap: 4px; }
.compare-controls select { min-height: 32px; font: inherit; }
.comparison { margin-bottom: 16px; }
.preview-body {
  min-height: 200px;
}
.rich-preview {
  line-height: 1.7;
  word-break: break-word;
}
.table-wrap { max-inline-size: 100%; overflow: auto; }
table { width: 100%; border-collapse: collapse; text-align: start; }
th, td { padding: .5rem; border-block-end: 1px solid var(--border); text-align: start; }
</style>
