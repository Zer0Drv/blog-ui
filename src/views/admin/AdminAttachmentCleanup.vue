<template><section class="cleanup ui-panel">
    <h1>{{ t('routes.admin-attachment-cleanup') }}</h1>
    <p>{{ t('cleanup.observeHelp') }}</p>
    <p>{{ t('cleanup.referencesHelp') }}</p>
    <p>{{ t('cleanup.managedHelp') }}</p>
    <div class="toolbar">
      <button class="ui-button ui-button--primary" type="button" data-testid="scan" @click="scan" :disabled="busy || loading">{{ t('cleanup.scan') }}</button>
      <button class="ui-button" type="button" data-testid="refresh" @click="load" :disabled="busy || loading">{{ t('common.refresh') }}</button>
      <strong>{{ t('cleanup.reclaimed', { size: bytes(report?.reclaimedBytes || 0) }) }}</strong>
    </div>
    <p class="hint">{{ t('cleanup.sizeHelp') }}</p>
    <p v-if="scanResult" role="status">{{ t('cleanup.scanResult', { scanned: formatNumber(scanResult.scanned), protected: formatNumber(scanResult.protected), marked: formatNumber(scanResult.marked) }) }}</p>
    <p v-if="error" role="alert" class="error">{{ t(error.key, { message: error.message }) }}</p>
    <div v-if="report?.states.length" class="totals">
      <span v-for="item in report.states" :key="item.state">{{ t('cleanup.countByState', { state: label(item.state), count: formatNumber(item.objectCount), size: bytes(item.sizeBytes) }) }}</span>
    </div>
    <div class="ui-table-wrap" :aria-busy="loading || busy">
      <table class="ui-table ui-table--responsive">
        <thead><tr><th v-for="column in columns" :key="column" scope="col">{{ t('cleanup.' + column) }}</th></tr></thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id" :data-testid="`object-${row.id}`">
            <td :data-label="t('cleanup.object')"><div><span>{{ row.storage }}</span><br><code>{{ row.objectKey }}</code>
              <p>{{ t('cleanup.fileType', { type: fileType(row.objectKey) }) }}</p>
              <ObjectPreview v-if="managedImage(row.objectKey) && ['OBSERVING', 'RETAINED', 'RESTORED'].includes(row.state)"
                :src="`/api/admin/attachments/cleanup/${row.id}/preview`"
                :original="`/api/admin/attachments/cleanup/${row.id}/preview?download=true`" download />
              <span v-else>{{ t(managedImage(row.objectKey) ? 'cleanup.noPreview' : 'cleanup.unsupported') }}</span></div>
            </td>
            <td :data-label="t('cleanup.size')">{{ bytes(row.sizeBytes) }}</td>
            <td :data-label="t('cleanup.status')"><div>{{ label(row.state) }}<p v-if="row.lastError" class="error">{{ row.lastError }}</p></div></td>
            <td :data-label="t('cleanup.eligible')">{{ formatDate(row.eligibleAt || '') }}</td>
            <td :data-label="t('cleanup.actions')"><div class="ui-actions">
              <button class="ui-button" type="button" v-if="['OBSERVING', 'RETAINED', 'PURGING'].includes(row.state)" :data-testid="`restore-${row.id}`" @click="restore(row)" :disabled="busy || loading">{{ t('cleanup.restore') }}</button>
              <button class="ui-button ui-button--danger" type="button" v-if="['OBSERVING', 'PURGING'].includes(row.state)" :data-testid="`purge-${row.id}`" @click="purge(row)" :disabled="!row.canPurge || busy || loading">{{ t(row.state === 'PURGING' ? 'cleanup.retryPurge' : 'cleanup.purge') }}</button>
            </div></td>
          </tr>
          <tr v-if="!rows.length"><td colspan="5">{{ t(loading ? 'common.loading' : 'cleanup.empty') }}</td></tr>
        </tbody>
      </table>
    </div>
    <div class="toolbar pagination">
      <button class="ui-button" type="button" data-testid="previous" @click="changePage(-1)" :disabled="page <= 1 || busy || loading">{{ t('ui.previousPage') }}</button>
      <span>{{ t('cleanup.paging', { page: formatNumber(page), count: formatNumber(total) }) }}</span>
      <button class="ui-button" type="button" data-testid="next" @click="changePage(1)" :disabled="page * 20 >= total || busy || loading">{{ t('ui.nextPage') }}</button>
    </div>
  </section></template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import ObjectPreview from '../../components/ObjectPreview.vue'
import { notify, confirmAction } from '../../ui/feedback'
import { pageAttachmentCleanup, getAttachmentCleanupReport, scanAttachmentObjects, restoreAttachmentObject, purgeAttachmentObject } from '../../api/attachmentCleanup'
import type { AttachmentCleanupItem, AttachmentCleanupReport, AttachmentCleanupScan, AttachmentCleanupState } from '../../api/types'
import { formatDate, formatNumber, t } from '../../i18n'

const columns = ['object', 'size', 'status', 'eligible', 'actions'] as const
const rows = ref<AttachmentCleanupItem[]>([])
const report = ref<AttachmentCleanupReport>()
const total = ref(0)
const page = ref(1)
const loading = ref(false)
const busy = ref(false)
const error = ref<{ key: string; message?: string }>()
const scanResult = ref<AttachmentCleanupScan>()
const label = (state: AttachmentCleanupState) => t('cleanup.state' + state)
const managedImage = (key: string) => /^[0-9]{4}(?:0[1-9]|1[0-2])\/[a-f0-9]{32}\.(?:jpg|jpeg|png|gif|webp)$/.test(key)
const fileType = (key: string) => key.match(/\.([a-z0-9]{1,10})$/i)?.[1]?.toUpperCase() ?? t('cleanup.unknownType')

function bytes(value: number) {
  if (value < 1024) return formatNumber(value) + ' B'
  if (value < 1048576) return formatNumber(value / 1024, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' KB'
  return formatNumber(value / 1048576, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' MB'
}

async function load() {
  loading.value = true
  error.value = undefined
  try {
    const [list, stats] = await Promise.all([pageAttachmentCleanup({ page: page.value, size: 20 }), getAttachmentCleanupReport()])
    rows.value = list.records
    total.value = list.total
    report.value = stats
    return true
  } catch (e) {
    error.value = { key: 'cleanup.loadFailed', message: e instanceof Error ? e.message : '' }
    return false
  } finally { loading.value = false }
}

async function mutate<Result>(action: () => Promise<Result>, success: (result: Result) => string) {
  if (busy.value || loading.value) return
  busy.value = true
  error.value = undefined
  try {
    const result = await action()
    notify.success(success(result))
    if (!await load()) error.value = { key: 'cleanup.refreshFailed' }
  } catch (e) {
    // Refresh before another attempt because the server may have committed the change.
    await load()
    error.value = { key: 'cleanup.operationPending', message: e instanceof Error ? e.message : '' }
  } finally { busy.value = false }
}

function scan() {
  return mutate(async () => {
    scanResult.value = await scanAttachmentObjects()
  }, () => t('cleanup.scanComplete'))
}

function restore(row: AttachmentCleanupItem) {
  return mutate(() => restoreAttachmentObject(row.id), () => t('cleanup.restored'))
}

async function purge(row: AttachmentCleanupItem) {
  if (busy.value || loading.value || !row.canPurge) return
  try {
    await confirmAction(t('cleanup.confirmPurge', { key: row.objectKey, size: bytes(row.sizeBytes) }), t('cleanup.purgeTitle'), { type: 'warning', confirmButtonText: t('cleanup.purge') })
  } catch { return }
  return mutate(() => purgeAttachmentObject(row.id), result => {
    if (result.state === 'MISSING') return t('cleanup.notReclaimed')
    if (result.state === 'RETAINED') return t('cleanup.referencesFound')
    if (result.state === 'OBSERVING') return t('cleanup.observationRestarted')
    return label(result.state)
  })
}

async function changePage(delta: number) {
  const previous = page.value
  page.value += delta
  if (!await load()) page.value = previous
}

onMounted(load)
</script>

<style scoped lang="less">
h1 { margin-top: 0; font-size: clamp(1.35rem, 3vw, 2rem); }
p { line-height: 1.7; }
.toolbar, .totals { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin: 16px 0; }
.hint { color: var(--muted); font-size: .85rem; }
.error { color: var(--danger); }
th, td { vertical-align: top; }
code { overflow-wrap: anywhere; }
.pagination { justify-content: flex-end; }
</style>
