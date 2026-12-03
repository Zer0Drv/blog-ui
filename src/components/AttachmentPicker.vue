<template>
  <UiDialog :model-value="visible" :title="tr('title')" width="760px" @update:model-value="emit('update:visible', $event)">
    <UiTabs v-model="tab" :options="tabs" :label="tr('title')">
      <template #panel-library>
        <form class="filter-bar" @submit.prevent="onFilter">
          <UiSelect v-model="groupId" :options="groupOptions" :placeholder="tr('all')" :aria-label="tr('all')" :empty-value="null" clearable @change="onFilter" />
          <input v-model="keyword" class="ui-field" type="search" :placeholder="tr('keyword')" :aria-label="tr('keyword')" />
          <button class="ui-button" type="submit">{{ tr('search') }}</button>
        </form>
        <p v-if="loading" role="status">{{ t('ui.loading') }}</p>
        <div v-else class="grid">
          <button v-for="item in rows" :key="item.id" type="button" class="grid-item ui-button" @click="onPick(item.url)">
            <img :src="resolveUploadUrl(item.url)" loading="lazy" class="grid-img" alt="" />
            <span>{{ item.filename || item.name || item.url }}</span>
          </button>
          <p v-if="!rows.length">{{ tr('none') }}</p>
        </div>
        <UiPagination v-model:current-page="page" :page-size="24" :total="total" hide-on-single-page @current-change="loadAttachments" />
      </template>
      <template #panel-upload>
        <label class="upload-zone" @dragover.prevent @drop.prevent="onDrop">
          {{ tr('drop') }}
          <input type="file" :accept="allowedTypes.join(',')" :disabled="uploading" @change="onFileSelected" />
        </label>
        <p v-if="uploading" role="status">{{ tr('uploading') }}</p>
      </template>
    </UiTabs>
  </UiDialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { pageAttachmentGroups, pageAttachments } from '../api/attachment'
import type { Attachment, AttachmentGroup, Id } from '../api/types'
import { resolveUploadUrl, uploadImage } from '../api/upload'
import { notify } from '../ui/feedback'
import UiDialog from '../ui/UiDialog.vue'
import UiPagination from '../ui/UiPagination.vue'
import UiSelect from '../ui/UiSelect.vue'
import UiTabs from '../ui/UiTabs.vue'
import { t } from '../i18n'

const props = defineProps<{ visible?: boolean }>()
const emit = defineEmits<{ 'update:visible': [boolean]; select: [string] }>()
const tr = (key: string) => t(`components.attachment.${key}`)
const tab = ref<'library' | 'upload'>('library')
const tabs = computed(() => [{ value: 'library' as const, label: tr('library') }, { value: 'upload' as const, label: tr('upload') }])
const groups = ref<AttachmentGroup[]>([])
const groupOptions = computed(() => groups.value.map(group => ({ value: group.id, label: `${group.name} (${group.count ?? group.attachmentCount ?? 0})` })))
const rows = ref<Attachment[]>([])
const total = ref(0)
const page = ref(1)
const groupId = ref<Id | null>(null)
const keyword = ref('')
const loading = ref(false)
const uploading = ref(false)
const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
let dialogRun = 0
let listRun = 0

watch(() => props.visible, visible => {
  const run = ++dialogRun
  listRun += 1
  if (!visible) return
  void loadGroups(run)
  void onFilter()
}, { immediate: true })

onBeforeUnmount(() => { dialogRun += 1; listRun += 1 })

async function loadGroups(run: number) {
  try {
    const result = await pageAttachmentGroups()
    if (run === dialogRun) groups.value = result || []
  } catch { /* Shared HTTP feedback. */ }
}

async function loadAttachments() {
  const run = ++listRun
  loading.value = true
  try {
    const data = await pageAttachments({
      page: page.value, size: 24, groupId: groupId.value ?? undefined, keyword: keyword.value.trim() || undefined
    })
    if (run !== listRun) return
    rows.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* Shared HTTP feedback. */ } finally {
    if (run === listRun) loading.value = false
  }
}

function onFilter() {
  page.value = 1
  return loadAttachments()
}

function onPick(url: string) {
  emit('select', url)
  emit('update:visible', false)
}

function onFileSelected(event: Event) {
  if (!(event.currentTarget instanceof HTMLInputElement)) return
  const [file] = Array.from(event.currentTarget.files ?? [])
  event.currentTarget.value = ''
  if (file) void onUpload(file)
}

function onDrop(event: DragEvent) {
  const file = event.dataTransfer?.files[0]
  if (file && allowedTypes.includes(file.type)) void onUpload(file)
}

async function onUpload(file: File) {
  if (uploading.value) return
  const run = dialogRun
  uploading.value = true
  try {
    const data = await uploadImage(file)
    if (run !== dialogRun) return
    notify.success(tr('success'))
    onPick(data.url)
  } catch { /* Shared HTTP feedback. */ } finally {
    uploading.value = false
  }
}
</script>

<style scoped lang="less">
.filter-bar { display: flex; align-items: start; flex-wrap: wrap; gap: .65rem; margin-block-end: 1rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(8rem, 100%), 1fr)); gap: .65rem; min-block-size: 6rem; }
.grid-item { display: grid; justify-items: stretch; align-items: start; min-inline-size: 0; padding: .5rem; }
.grid-item span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.grid-img { inline-size: 100%; aspect-ratio: 3 / 2; object-fit: cover; border-radius: var(--radius); }
.upload-zone { display: grid; justify-items: start; gap: 1rem; padding: 2rem; border: 1px dashed var(--border); border-radius: var(--radius); }
</style>
