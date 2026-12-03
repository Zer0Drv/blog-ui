<template>
  <section class="attachment-library" aria-labelledby="attachment-library-title">
    <header class="library-header">
      <h1 id="attachment-library-title">{{ t('routes.my-attachments') }}</h1>
      <div class="library-actions">
        <form class="library-search" role="search" :aria-label="t('attachmentLibrary.searchFiles')" @submit.prevent="onFilter">
          <UiInput v-model="keyword" type="search" :aria-label="t('attachmentLibrary.searchFiles')" :placeholder="t('attachmentLibrary.searchFiles')" clearable @clear="onFilter" />
          <button class="ui-button" type="submit">{{ t('routes.search') }}</button>
        </form>
        <UiFilePicker accept="image/jpeg,image/png,image/gif,image/webp" :request="onUpload">
          <button class="ui-button ui-button--primary" type="button" :aria-busy="uploading" :disabled="uploading">{{ t('attachmentLibrary.uploadImage') }}</button>
        </UiFilePicker>
      </div>
    </header>

    <div class="library-layout">
      <aside class="ui-panel library-groups" aria-labelledby="attachment-group-title">
        <div class="group-heading">
          <h2 id="attachment-group-title">{{ t('attachmentLibrary.groups') }}</h2>
          <button class="ui-button ui-button--text" type="button" @click="onCreateGroup">{{ t('attachmentLibrary.addGroup') }}</button>
        </div>
        <ul class="group-list">
          <li><button class="group-button" type="button" :aria-pressed="groupId === null" @click="onPickGroup(null)">{{ t('attachmentLibrary.all') }}</button></li>
          <li v-for="group in groups" :key="group.id" class="group-row">
            <button class="group-button" type="button" :aria-pressed="groupId === group.id" @click="onPickGroup(group.id)">
              <span class="group-name">{{ group.name }}</span>
              <span class="group-count">{{ formatNumber(group.count ?? group.attachmentCount) }}</span>
            </button>
            <UiDropdown :options="groupActions" @select="command => onGroupCommand(command, group)">
              <button class="ui-button ui-button--text group-more" type="button" :aria-label="t('attachmentLibrary.groupActions', { name: group.name })">
                <span aria-hidden="true">⋯</span>
              </button>
            </UiDropdown>
          </li>
        </ul>
        <p class="empty-groups" v-if="!groups.length">{{ t('attachmentLibrary.noGroups') }}</p>
      </aside>

      <div class="attachment-results" :aria-busy="loading">
        <ul class="attachment-grid">
          <li class="ui-panel attachment-card" v-for="item in rows" :key="item.id">
            <button class="thumbnail" type="button" :aria-label="t('attachmentLibrary.previewFile', { name: fileName(item) })" @click="openPreview(item)">
              <img :src="resolveUploadUrl(item.url)" :alt="fileName(item)" loading="lazy" />
            </button>
            <h2 :title="fileName(item)">{{ fileName(item) }}</h2>
            <div class="card-actions">
              <UiDropdown :options="moveOptions" @select="id => onMove(item, id)">
                <button class="ui-button ui-button--text" type="button">{{ t('attachmentLibrary.selectGroup') }}</button>
              </UiDropdown>
              <button class="ui-button ui-button--text" type="button" :aria-label="t('attachmentLibrary.copyFileLink', { name: fileName(item) })" @click="onCopy(item)">{{ t('attachmentLibrary.copyLink') }}</button>
              <button class="ui-button ui-button--danger ui-button--text" type="button" :aria-label="t('attachmentLibrary.deleteFile', { name: fileName(item) })" @click="onDelete(item)">{{ t('articles.delete') }}</button>
            </div>
          </li>
        </ul>
        <p v-if="!rows.length" class="ui-empty" role="status">{{ t(loading ? 'attachmentLibrary.loading' : 'attachmentLibrary.empty') }}</p>
        <div class="pager">
          <UiPagination v-model:current-page="page" :page-size="PAGE_SIZE" :total="total" @current-change="loadAttachments" />
        </div>
      </div>
    </div>

    <UiDialog v-model="previewOpen" :title="preview ? t('attachmentLibrary.previewFile', { name: fileName(preview) }) : ''" width="64rem" @closed="preview = null">
      <img v-if="preview" :src="resolveUploadUrl(preview.url)" :alt="fileName(preview)" class="large-preview" />
    </UiDialog>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import UiInput from '../ui/UiInput.vue'
import UiFilePicker from '../ui/UiFilePicker.vue'
import UiPagination from '../ui/UiPagination.vue'
import UiDropdown from '../ui/UiDropdown.vue'
import UiDialog from '../ui/UiDialog.vue'
import type { UiOption } from '../ui/options'
import { notify, confirmAction, promptAction } from '../ui/feedback'
import {
  createAttachmentGroup, deleteAttachment, deleteAttachmentGroup, moveAttachment,
  pageAttachmentGroups, pageAttachments, renameAttachmentGroup
} from '../api/attachment'
import type { Attachment, AttachmentGroup, Id } from '../api/types'
import { resolveUploadUrl, uploadImage } from '../api/upload'
import { formatNumber } from '../utils/format'
import { t } from '../i18n'

const PAGE_SIZE = 24
type GroupAction = 'rename' | 'delete'
const groups = ref<AttachmentGroup[]>([])
const rows = ref<Attachment[]>([])
const total = ref(0)
const page = ref(1)
const groupId = ref<Id | null>(null)
const keyword = ref('')
const loading = ref(false)
const uploading = ref(false)
const preview = ref<Attachment | null>(null)
const previewOpen = ref(false)
let groupRequest = 0
let attachmentRequest = 0

const groupActions = computed<UiOption<GroupAction>[]>(() => [
  { label: t('attachmentLibrary.rename'), value: 'rename' },
  { label: t('articles.delete'), value: 'delete' }
])
const moveOptions = computed<UiOption<Id | null>[]>(() => [
  { label: t('attachmentLibrary.ungrouped'), value: null },
  ...groups.value.map(group => ({ label: group.name, value: group.id }))
])

function fileName(item: Attachment) {
  return item.filename || item.url
}

function openPreview(item: Attachment) {
  preview.value = item
  previewOpen.value = true
}

async function loadGroups() {
  const current = ++groupRequest
  try {
    const data = await pageAttachmentGroups()
    if (current === groupRequest) groups.value = data || []
  } catch { /* The HTTP layer reports request errors. */ }
}

async function loadAttachments() {
  const current = ++attachmentRequest
  loading.value = true
  try {
    const data = await pageAttachments({
      page: page.value,
      size: PAGE_SIZE,
      groupId: groupId.value ?? undefined,
      keyword: keyword.value.trim() || undefined
    })
    if (current !== attachmentRequest) return
    rows.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* The HTTP layer reports request errors. */ }
  finally { if (current === attachmentRequest) loading.value = false }
}

function onFilter() {
  page.value = 1
  void loadAttachments()
}

function onPickGroup(id: Id | null) {
  groupId.value = id
  onFilter()
}

async function editGroupName(group?: AttachmentGroup) {
  const renaming = !!group
  const result = await promptAction(
    t(renaming ? 'attachmentLibrary.renameGroupPrompt' : 'attachmentLibrary.groupNamePrompt'),
    t(renaming ? 'attachmentLibrary.renameGroup' : 'attachmentLibrary.addGroup'),
    {
      inputValue: group?.name,
      inputPattern: /\S+/,
      inputErrorMessage: t('attachmentLibrary.groupRequired'),
      inputValidator: value => value.trim().length <= 64 || t('attachmentLibrary.groupTooLong')
    }
  )
  return result.value.trim()
}

async function onCreateGroup() {
  let name: string
  try { name = await editGroupName() }
  catch { return }
  try {
    await createAttachmentGroup(name)
    notify.success(t('attachmentLibrary.groupCreated'))
    void loadGroups()
  } catch { /* The HTTP layer reports request errors. */ }
}

async function onGroupCommand(command: GroupAction, group: AttachmentGroup) {
  if (command === 'rename') {
    let name: string
    try { name = await editGroupName(group) }
    catch { return }
    try {
      await renameAttachmentGroup(group.id, name)
      notify.success(t('attachmentLibrary.groupRenamed'))
      void loadGroups()
    } catch { /* The HTTP layer reports request errors. */ }
    return
  }

  try {
    await confirmAction(t('attachmentLibrary.confirmDeleteGroup', { name: group.name }), t('attachmentLibrary.deleteGroup'), {
      type: 'warning', confirmButtonText: t('articles.delete'), cancelButtonText: t('editor.cancel')
    })
  } catch { return }
  try {
    await deleteAttachmentGroup(group.id)
    notify.success(t('attachmentLibrary.groupDeleted'))
    if (groupId.value === group.id) groupId.value = null
    void loadGroups()
    void loadAttachments()
  } catch { /* The HTTP layer reports request errors. */ }
}

async function onUpload({ file }: { file: File }) {
  if (uploading.value) return
  uploading.value = true
  try {
    await uploadImage(file)
    notify.success(t('attachmentLibrary.uploaded'))
    onFilter()
    void loadGroups()
  } catch { /* The HTTP layer reports request errors. */ }
  finally { uploading.value = false }
}

async function onMove(item: Attachment, id: Id | null) {
  try {
    await moveAttachment(item.id, id)
    notify.success(t('attachmentLibrary.moved'))
    void loadAttachments()
    void loadGroups()
  } catch { /* The HTTP layer reports request errors. */ }
}

async function onCopy(item: Attachment) {
  const link = resolveUploadUrl(item.url)
  try {
    await navigator.clipboard.writeText(link)
    notify.success(t('attachmentLibrary.copied'))
  } catch { notify.warning(t('attachmentLibrary.copyFailed', { link })) }
}

async function onDelete(item: Attachment) {
  try {
    await confirmAction(t('attachmentLibrary.confirmDeleteFile'), t('articles.delete'), {
      type: 'error', confirmButtonText: t('articles.delete'), cancelButtonText: t('editor.cancel')
    })
  } catch { return }
  try {
    await deleteAttachment(item.id)
    notify.success(t('attachmentLibrary.deleted'))
    if (rows.value.length === 1 && page.value > 1) page.value -= 1
    void loadAttachments()
    void loadGroups()
  } catch { /* The HTTP layer reports request errors. */ }
}

onMounted(() => {
  void loadGroups()
  void loadAttachments()
})
onBeforeUnmount(() => { groupRequest++; attachmentRequest++ })
</script>

<style scoped lang="less">
.attachment-library { min-width: 0; }
.library-header, .library-actions, .library-search, .group-heading, .card-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: .6rem;
}
.library-header { justify-content: space-between; gap: .9rem 1.4rem; margin-block-end: 1.1rem; }
.library-header h1 { margin: 0; font-size: clamp(1.65rem, 2vw, 2.25rem); }
.library-layout { display: grid; grid-template-columns: minmax(10rem, 15rem) minmax(0, 1fr); gap: 1.2rem; }
.library-groups { align-self: start; min-width: 0; padding: .8rem; }
.group-heading { justify-content: space-between; gap: .4rem; margin-block-end: .45rem; }
.group-heading h2 { margin: 0; font-size: 1rem; }
.group-list, .attachment-grid { list-style: none; margin: 0; padding: 0; }
.group-list { display: grid; gap: .2rem; }
.group-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .2rem; }
.group-button { display: flex; align-items: center; gap: .4rem; width: 100%; min-width: 0; min-height: 2.5rem; text-align: start; padding: .45rem .55rem; border: 1px solid transparent; border-radius: .45rem; color: var(--text); background: transparent; }
.group-button:hover, .group-button[aria-pressed='true'] { background: var(--surface-raised); }
.group-button[aria-pressed='true'] { border-color: var(--accent); font-weight: 650; }
.group-name { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.group-count, .empty-groups { color: var(--muted); font-size: .84rem; }
.group-more { padding-inline: .65rem; }
.attachment-results { min-width: 0; }
.attachment-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 11rem), 1fr)); gap: .85rem; }
.attachment-card { min-width: 0; padding: .6rem; display: grid; gap: .55rem; align-content: start; }
.attachment-card h2 { margin: 0; font-size: .92rem; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.thumbnail { border: 1px solid var(--border); background: var(--surface-raised); border-radius: .45rem; overflow: hidden; padding: 0; width: 100%; cursor: zoom-in; }
.thumbnail img { width: 100%; display: block; aspect-ratio: 4 / 3; object-fit: cover; }
.card-actions { gap: .15rem .4rem; }
.card-actions button { min-height: 2.3rem; }
.large-preview { display: block; margin-inline: auto; max-width: 100%; max-height: 70dvh; object-fit: contain; }
.pager { display: flex; justify-content: flex-end; margin-block-start: 1rem; }
@media (max-width: 42rem) {
  .library-layout { grid-template-columns: minmax(0, 1fr); }
  .library-search { width: 100%; }
  .library-search :deep(.input-group) { flex: 1 1 10rem; }
  .group-list { grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr)); }
  .pager { justify-content: flex-start; }
}
</style>
