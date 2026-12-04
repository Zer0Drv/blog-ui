<template>
  <section class="ui-panel taxonomy">
    <h1>{{ t('nav.taxonomyAdmin') }}</h1>
    <UiTabs v-model="tab" :label="t('nav.taxonomyAdmin')" :options="tabs">
      <template #panel-tags>
        <form class="toolbar flex flex-wrap gap-2" @submit.prevent="onAddTag">
          <UiInput v-model="tagName" :aria-label="t('backoffice.newTagName')" :placeholder="t('backoffice.newTagName')" class="name-input" clearable />
          <button class="ui-button ui-button--primary" type="submit" :disabled="!tagName.trim() || addingTag">{{ t('backoffice.newTag') }}</button>
        </form>
        <div class="ui-table-wrap" :aria-busy="tagsLoading">
          <table class="ui-table ui-table--responsive" role="table">
            <thead><tr><th scope="col">ID</th><th scope="col">{{ t('backoffice.name') }}</th><th scope="col">{{ t('backoffice.actions') }}</th></tr></thead>
            <tbody>
              <tr v-for="tag in tags" :key="tag.id">
                <td data-label="ID"><div>{{ tag.id }}</div></td>
                <td :data-label="t('backoffice.name')"><div>{{ tag.name }}</div></td>
                <td :data-label="t('backoffice.actions')"><div class="ui-actions">
                  <button class="ui-button ui-button--text" type="button" @click="onRenameTag(tag)">{{ t('backoffice.rename') }}</button>
                  <button class="ui-button ui-button--danger ui-button--text" type="button" @click="onDeleteTag(tag)">{{ t('backoffice.delete') }}</button>
                </div></td>
              </tr>
              <tr v-if="!tags.length"><td colspan="3"><p class="ui-empty" role="status">{{ t(tagsLoading ? 'common.loading' : 'public.noTags') }}</p></td></tr>
            </tbody>
          </table>
        </div>
      </template>

      <template #panel-categories>
        <div class="toolbar">
          <button class="ui-button ui-button--primary" type="button" @click="openCategoryDialog()">{{ t('backoffice.newCategory') }}</button>
        </div>
        <div class="ui-table-wrap" :aria-busy="categoriesLoading">
          <table class="ui-table ui-table--responsive" role="table">
            <thead><tr>
              <th scope="col">{{ t('backoffice.name') }}</th><th scope="col">ID</th>
              <th scope="col">{{ t('backoffice.order') }}</th><th scope="col">{{ t('backoffice.actions') }}</th>
            </tr></thead>
            <tbody>
              <tr v-for="item in flatCategories" :key="item.node.id">
                <td :data-label="t('backoffice.name')"><div>{{ item.label }}</div></td>
                <td data-label="ID"><div>{{ item.node.id }}</div></td>
                <td :data-label="t('backoffice.order')"><div>{{ item.node.sort ?? '–' }}</div></td>
                <td :data-label="t('backoffice.actions')"><div class="ui-actions">
                  <button class="ui-button ui-button--text" type="button" @click="openCategoryDialog(item.node)">{{ t('backoffice.edit') }}</button>
                  <button class="ui-button ui-button--danger ui-button--text" type="button" @click="onDeleteCategory(item.node)">{{ t('backoffice.delete') }}</button>
                </div></td>
              </tr>
              <tr v-if="!flatCategories.length"><td colspan="4"><p class="ui-empty" role="status">{{ t(categoriesLoading ? 'common.loading' : 'public.noCategories') }}</p></td></tr>
            </tbody>
          </table>
        </div>
      </template>
    </UiTabs>

    <UiDialog v-model="categoryDialog.visible" :title="t(categoryDialog.id != null ? 'backoffice.editCategory' : 'backoffice.newCategory')"
      :close-on-click-modal="!categoryDialog.saving" :close-on-press-escape="!categoryDialog.saving" :show-close="!categoryDialog.saving">
      <form id="category-form" class="ui-form" @submit.prevent="onSaveCategory">
        <div class="ui-form-field"><label for="category-name">{{ t('backoffice.name') }}</label>
          <UiInput id="category-name" v-model="categoryDialog.name" maxlength="32" required />
        </div>
        <div class="ui-form-field"><label for="category-parent">{{ t('backoffice.parentCategory') }}</label>
          <UiSelect id="category-parent" v-model="categoryDialog.parentId" class="ui-field" :options="parentSelectOptions" />
        </div>
        <div class="ui-form-field"><label for="category-sort">{{ t('backoffice.categorySort') }}</label>
          <input id="category-sort" v-model.number="categoryDialog.sort" type="number" class="ui-field" min="0" max="9999">
        </div>
      </form>
      <template #footer>
        <button class="ui-button" type="button" :disabled="categoryDialog.saving" @click="categoryDialog.visible = false">{{ t('backoffice.cancel') }}</button>
        <button class="ui-button ui-button--primary" type="submit" form="category-form" :aria-busy="categoryDialog.saving" :disabled="categoryDialog.saving">{{ t('backoffice.save') }}</button>
      </template>
    </UiDialog>
  </section>
</template>

<script setup lang="ts">
import UiSelect from '../../ui/UiSelect.vue'
import { computed, onMounted, ref } from 'vue'
import UiInput from '../../ui/UiInput.vue'
import UiDialog from '../../ui/UiDialog.vue'
import UiTabs from '../../ui/UiTabs.vue'
import { t } from '../../i18n'
import { notify, confirmAction, promptAction } from '../../ui/feedback'
import { listTags, createTag, updateTag, deleteTag } from '../../api/tag'
import { listCategories, createCategory, updateCategory, deleteCategory } from '../../api/category'
import type { Category, Id, Tag } from '../../api/types'

const tab = ref<'tags' | 'categories'>('tags')
const tabs = computed(() => [
  { label: t('public.tags'), value: 'tags' as const },
  { label: t('public.categories'), value: 'categories' as const }
])
const tags = ref<Tag[]>([])
const tagsLoading = ref(false)
const tagName = ref('')
const addingTag = ref(false)

async function loadTags() {
  tagsLoading.value = true
  try { tags.value = await listTags() || [] }
  catch { /* The request handler reports the error. */ } finally { tagsLoading.value = false }
}
async function onAddTag() {
  const name = tagName.value.trim()
  if (!name || addingTag.value) return
  addingTag.value = true
  try {
    await createTag(name)
    notify.success(t('backoffice.created'))
    tagName.value = ''
    void loadTags()
  } catch { /* The request handler reports the error. */ } finally { addingTag.value = false }
}
async function onRenameTag(row: Tag) {
  try {
    const { value } = await promptAction(t('backoffice.tagNamePrompt'), t('backoffice.rename'), {
      inputValue: row.name,
      inputValidator: value => value.trim() ? true : t('backoffice.requiredName')
    })
    await updateTag(row.id, value.trim())
    notify.success(t('backoffice.updated'))
    void loadTags()
  } catch { /* Cancelled or reported by the request handler. */ }
}
async function onDeleteTag(row: Tag) {
  try {
    await confirmAction(t('backoffice.confirmDeleteTag', { name: row.name }), t('backoffice.deleteConfirmation'), { type: 'warning' })
    await deleteTag(row.id)
    notify.success(t('backoffice.deleted'))
    void loadTags()
  } catch { /* Cancelled or reported by the request handler. */ }
}

interface CategoryEntry { node: Category; label: string; ancestors: Id[] }
interface CategoryForm { visible: boolean; id: Id | null; name: string; parentId: Id | null; sort: number; saving: boolean }
const categories = ref<Category[]>([])
const categoriesLoading = ref(false)
const categoryDialog = ref<CategoryForm>({ visible: false, id: null, name: '', parentId: null, sort: 0, saving: false })

function flatten(nodes: Category[], parent = '', ancestors: Id[] = []): CategoryEntry[] {
  return nodes.flatMap(node => {
    const label = parent ? parent + ' / ' + node.name : node.name
    return [{ node, label, ancestors }, ...flatten(node.children || [], label, [...ancestors, node.id])]
  })
}
const flatCategories = computed(() => flatten(categories.value))
const parentOptions = computed(() => {
  const id = categoryDialog.value.id
  return id == null ? flatCategories.value : flatCategories.value.filter(item => item.node.id !== id && !item.ancestors.includes(id))
})

async function loadCategories() {
  categoriesLoading.value = true
  try { categories.value = await listCategories() || [] }
  catch { /* The request handler reports the error. */ } finally { categoriesLoading.value = false }
}
function openCategoryDialog(row?: Category) {
  categoryDialog.value = {
    visible: true, id: row?.id ?? null, name: row?.name ?? '', parentId: row?.parentId ?? null, sort: row?.sort ?? 0, saving: false
  }
}
async function onSaveCategory() {
  const dialog = categoryDialog.value
  if (dialog.saving) return
  if (!dialog.name.trim()) { notify.warning(t('backoffice.requiredName')); return }
  dialog.saving = true
  try {
    const payload = { name: dialog.name.trim(), parentId: dialog.parentId, sort: Number(dialog.sort) || 0 }
    if (dialog.id != null) await updateCategory(dialog.id, payload)
    else await createCategory(payload)
    notify.success(t('backoffice.saved'))
    dialog.visible = false
    void loadCategories()
  } catch { /* The request handler reports the error. */ } finally { dialog.saving = false }
}
async function onDeleteCategory(row: Category) {
  try {
    await confirmAction(t('backoffice.confirmDeleteCategory', { name: row.name }), t('backoffice.deleteConfirmation'), { type: 'warning' })
    await deleteCategory(row.id)
    notify.success(t('backoffice.deleted'))
    void loadCategories()
  } catch { /* Cancelled or reported by the request handler. */ }
}

onMounted(() => { void loadTags(); void loadCategories() })

const parentSelectOptions = computed(() => [
  { value: null, label: t('backoffice.topCategory') },
  ...parentOptions.value.map(item => ({ value: item.node.id, label: item.label }))
])
</script>

<style scoped lang="less">
.taxonomy h1 { margin: 0 0 14px; font-size: clamp(1.35rem, 3vw, 2.2rem); letter-spacing: -.025em; }
.toolbar { margin: 15px 0 12px; }
.name-input { max-width: 250px; }
</style>
