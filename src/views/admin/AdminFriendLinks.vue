<template>
  <section class="ui-panel">
    <header class="ui-panel-heading links-header">
      <h1>{{ t('nav.linksAdmin') }}</h1>
      <div class="flex flex-wrap gap-2">
        <UiInput v-model="keyword" :placeholder="t('backoffice.linkSearch')" :aria-label="t('backoffice.linkSearch')" clearable @keyup.enter="onFilter" @clear="onFilter" />
        <UiSelect v-model="statusFilter" class="ui-field" :aria-label="t('backoffice.allStatuses')" @change="onFilter" :options="statusOptions" />
        <button class="ui-button ui-button--primary" type="button" @click="onCreate">{{ t('backoffice.newLink') }}</button>
      </div>
    </header>
    <div class="ui-table-wrap" :aria-busy="loading">
      <table class="ui-table ui-table--responsive" role="table">
        <thead><tr>
          <th scope="col">ID</th>
          <th scope="col">{{ t('backoffice.logo') }}</th>
          <th scope="col">{{ t('backoffice.name') }}</th>
          <th scope="col">URL</th>
          <th scope="col">{{ t('backoffice.description') }}</th>
          <th scope="col">{{ t('backoffice.order') }}</th>
          <th scope="col">{{ t('backoffice.status') }}</th>
          <th scope="col">{{ t('backoffice.actions') }}</th>
        </tr></thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id">
            <td data-label="ID"><div>{{ row.id }}</div></td>
            <td :data-label="t('backoffice.logo')"><div><UiAvatar v-if="row.logo" :name="row.name" :src="row.logo" :size="32" /><span v-else>–</span></div></td>
            <td :data-label="t('backoffice.name')"><div>{{ row.name }}</div></td>
            <td data-label="URL"><div><a :href="row.url" target="_blank" rel="noopener noreferrer">{{ row.url }}</a></div></td>
            <td :data-label="t('backoffice.description')"><div>{{ row.description || '–' }}</div></td>
            <td :data-label="t('backoffice.order')"><div>{{ row.sort ?? '–' }}</div></td>
            <td :data-label="t('backoffice.status')"><div><span class="ui-tag">{{ t(row.status === 1 ? 'backoffice.enabled' : 'backoffice.disabled') }}</span></div></td>
            <td :data-label="t('backoffice.actions')"><div class="ui-actions">
              <button class="ui-button ui-button--text" type="button" @click="onEdit(row)">{{ t('backoffice.edit') }}</button>
              <button class="ui-button ui-button--text" type="button" @click="onToggleStatus(row)">{{ t(row.status === 1 ? 'backoffice.disable' : 'backoffice.enable') }}</button>
              <button class="ui-button ui-button--danger ui-button--text" type="button" @click="onDelete(row)">{{ t('backoffice.delete') }}</button>
            </div></td>
          </tr>
          <tr v-if="!rows.length"><td colspan="8"><p class="ui-empty" role="status">{{ t(loading ? 'common.loading' : 'backoffice.noLinks') }}</p></td></tr>
        </tbody>
      </table>
    </div>
    <UiPagination v-model:current-page="page" v-model:page-size="size" class="pager" :total="total"
      :page-sizes="[20, 50, 100]" @current-change="load" @size-change="onFilter" />

    <UiDialog v-model="dialogVisible" :title="t(editingId != null ? 'backoffice.editLink' : 'backoffice.newLink')"
      :close-on-click-modal="!saving" :close-on-press-escape="!saving" :show-close="!saving">
      <form id="friend-link-form" class="ui-form" @submit.prevent="onSave">
        <div class="ui-form-field"><label for="friend-name">{{ t('backoffice.name') }}</label>
          <UiInput id="friend-name" ref="nameInput" v-model="form.name" required maxlength="64" :placeholder="t('backoffice.siteName')" />
        </div>
        <div class="ui-form-field"><label for="friend-url">URL</label>
          <UiInput id="friend-url" ref="urlInput" v-model="form.url" type="url" required maxlength="512" placeholder="https://example.com" />
        </div>
        <div class="ui-form-field"><label for="friend-logo">{{ t('backoffice.logo') }}</label>
          <UiInput id="friend-logo" v-model="form.logo" maxlength="512" :placeholder="t('backoffice.logoUrl')" />
        </div>
        <div class="ui-form-field"><label for="friend-description">{{ t('backoffice.description') }}</label>
          <UiInput id="friend-description" v-model="form.description" type="textarea" :rows="2" maxlength="255" :placeholder="t('backoffice.linkDescription')" />
        </div>
        <div class="ui-form-field"><label for="friend-order">{{ t('backoffice.order') }}</label>
          <input id="friend-order" v-model.number="form.sort" class="ui-field" type="number" min="0" max="99999" aria-describedby="friend-order-hint">
          <span id="friend-order-hint" class="form-tip">{{ t('backoffice.orderHint') }}</span>
        </div>
        <p v-if="validation" class="field-error" role="alert">{{ t(validation) }}</p>
      </form>
      <template #footer>
        <button class="ui-button" type="button" :disabled="saving" @click="dialogVisible = false">{{ t('backoffice.cancel') }}</button>
        <button class="ui-button ui-button--primary" type="submit" form="friend-link-form" :aria-busy="saving" :disabled="saving">{{ t('backoffice.save') }}</button>
      </template>
    </UiDialog>
  </section>
</template>

<script setup lang="ts">
import UiSelect from '../../ui/UiSelect.vue'
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import UiInput from '../../ui/UiInput.vue'
import UiAvatar from '../../ui/UiAvatar.vue'
import UiPagination from '../../ui/UiPagination.vue'
import UiDialog from '../../ui/UiDialog.vue'
import { t } from '../../i18n'
import { notify, confirmAction } from '../../ui/feedback'
import type { FriendLink, Id } from '../../api/types'
import { createFriendLink, deleteFriendLink, pageFriendLinks, setFriendLinkStatus, updateFriendLink } from '../../api/admin'

const rows = ref<FriendLink[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(20)
const keyword = ref('')
const statusFilter = ref<number | null>(null)
const loading = ref(false)
let requestId = 0

const dialogVisible = ref(false)
const editingId = ref<Id | null>(null)
const saving = ref(false)
const validation = ref('')
const nameInput = useTemplateRef('nameInput')
const urlInput = useTemplateRef('urlInput')
const form = ref({ name: '', url: '', logo: '', description: '', sort: 0 })

async function load() {
  const id = ++requestId
  loading.value = true
  try {
    const data = await pageFriendLinks({
      page: page.value, size: size.value, keyword: keyword.value.trim() || undefined, status: statusFilter.value ?? undefined
    })
    if (id !== requestId) return
    rows.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* The request handler reports the error. */ } finally {
    if (id === requestId) loading.value = false
  }
}

function onFilter() { page.value = 1; void load() }
function onCreate() {
  editingId.value = null
  validation.value = ''
  form.value = { name: '', url: '', logo: '', description: '', sort: 0 }
  dialogVisible.value = true
}
function onEdit(row: FriendLink) {
  editingId.value = row.id
  validation.value = ''
  form.value = { name: row.name, url: row.url, logo: row.logo ?? '', description: row.description ?? '', sort: row.sort ?? 0 }
  dialogVisible.value = true
}

async function onSave() {
  if (saving.value) return
  const name = form.value.name.trim()
  const url = form.value.url.trim()
  if (!name) { validation.value = 'backoffice.enterName'; nameInput.value?.focus(); return }
  if (!url || !/^https?:\/\//i.test(url)) {
    validation.value = url ? 'backoffice.linkProtocol' : 'backoffice.enterLink'
    urlInput.value?.focus()
    return
  }
  validation.value = ''
  saving.value = true
  const payload = { name, url, logo: form.value.logo.trim(), description: form.value.description.trim(), sort: Number(form.value.sort) || 0 }
  try {
    if (editingId.value != null) {
      await updateFriendLink(editingId.value, payload)
      notify.success(t('backoffice.saved'))
    } else {
      await createFriendLink(payload)
      notify.success(t('backoffice.created'))
    }
    dialogVisible.value = false
    void load()
  } catch { /* The request handler reports the error. */ } finally { saving.value = false }
}

async function onToggleStatus(row: FriendLink) {
  const next = row.status === 1 ? 0 : 1
  try {
    await setFriendLinkStatus(row.id, next)
    notify.success(t(next === 1 ? 'backoffice.enabledSuccess' : 'backoffice.disabledSuccess'))
    void load()
  } catch { /* The request handler reports the error. */ }
}

async function onDelete(row: FriendLink) {
  try {
    await confirmAction(t('backoffice.confirmDeleteLink', { name: row.name }), t('backoffice.deleteConfirmation'), {
      type: 'warning', confirmButtonText: t('backoffice.delete'), cancelButtonText: t('backoffice.cancel')
    })
    await deleteFriendLink(row.id)
    notify.success(t('backoffice.deleted'))
    if (rows.value.length === 1 && page.value > 1) page.value--
    void load()
  } catch { /* Cancelled or reported by the request handler. */ }
}

onMounted(load)

const statusOptions = computed(() => [
  { value: null, label: t('backoffice.allStatuses') },
  { value: 1, label: t('backoffice.enabled') },
  { value: 0, label: t('backoffice.disabled') }
])
</script>

<style scoped lang="less">
.links-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
.links-header h1 { margin: 0; font-size: clamp(1.35rem, 3vw, 2.2rem); letter-spacing: -.025em; }
.pager { justify-content: flex-end; margin-top: 16px; }
.form-tip { color: var(--muted); font-size: .84rem; }
.field-error { color: var(--danger); margin: 0; }
</style>
