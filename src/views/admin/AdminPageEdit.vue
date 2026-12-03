<template>
  <section class="ui-panel page-editor" :aria-busy="loading || saving">
    <header class="page-editor-header">
      <div>
        <h1>{{ t(pageId ? 'pageEditor.edit' : 'pageEditor.create') }}</h1>
        <p>{{ t('pageEditor.navigationTip') }}</p>
      </div>
      <div class="page-editor-actions">
        <button class="ui-button" type="button" :disabled="loading || saving" @click="save('DRAFT')">{{ t('editor.saveDraft') }}</button>
        <button class="ui-button ui-button--primary" type="button" :disabled="loading || saving" @click="save('PUBLISHED')">{{ t('pageEditor.publish') }}</button>
      </div>
    </header>

    <form class="page-editor-form" :inert="loading || saving" @submit.prevent>
      <div class="page-editor-fields">
        <label>{{ t('editor.title') }}<UiInput v-model="form.title" id="admin-page-title" maxlength="200" required /></label>
        <label>{{ t('editor.slug') }}<UiInput v-model="form.slug" id="admin-page-slug" maxlength="200" :placeholder="t('pageEditor.slugHint')" required /></label>
      </div>
      <fieldset class="ui-radio-group" :disabled="!!pageId" :aria-label="t('editor.mode')">
        <label><input type="radio" name="page-editor-mode" value="MARKDOWN" v-model="form.editorType" @change="changeMode(form.editorType)" /> Markdown</label>
        <label><input type="radio" name="page-editor-mode" value="RICHTEXT" v-model="form.editorType" @change="changeMode(form.editorType)" /> {{ t('editor.richText') }}</label>
      </fieldset>
      <div class="page-editor-body" role="group" :aria-label="t('editor.body')">
        <MdEditor
          v-if="form.editorType === 'MARKDOWN'"
          v-model="form.content"
          :language="locale"
          :theme="resolvedTheme"
          :on-upload-img="uploadImages"
          :placeholder="t('editor.markdownHint')"
          class="markdown-page"
        />
        <RichEditor v-else v-model="form.content" :placeholder="t('editor.bodyHint')" />
      </div>
      <div class="page-editor-actions">
        <button class="ui-button" type="button" v-if="savedStatus === 'PUBLISHED'" @click="save('OFFLINE')">{{ t('pageEditor.offline') }}</button>
        <button class="ui-button ui-button--text" type="button" @click="router.push('/admin/pages')">{{ t('pageEditor.back') }}</button>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { MdEditor } from 'md-editor-v3'
import '../../lib/mdEditorConfig'
import 'md-editor-v3/lib/style.css'
import UiInput from '../../ui/UiInput.vue'
import { notify, confirmAction } from '../../ui/feedback'
import RichEditor from '../../components/RichEditor.vue'
import { createPage, getAdminPage, notifyPageNavigationChanged, updatePage } from '../../api/page'
import type { ArticleStatus, EditorType, SitePageSave } from '../../api/types'
import { uploadAndResolveUrl } from '../../api/upload'
import { SLUG_PATTERN, stripHtml } from '../../utils/articleEdit'
import { locale, t } from '../../i18n'
import { resolvedTheme } from '../../preferences'

const route = useRoute()
const router = useRouter()
const pageId = computed(() => typeof route.params.id === 'string' ? route.params.id : null)
const loading = ref(false)
const saving = ref(false)
const savedStatus = ref<ArticleStatus>('DRAFT')
const blank: SitePageSave = { title: '', slug: '', content: '', editorType: 'MARKDOWN' }
const form = reactive<SitePageSave>({ ...blank })
let cleanState = JSON.stringify(form)
let previousMode: EditorType = blank.editorType
let sequence = 0
let active = true

async function changeMode(mode: EditorType) {
  if (form.content.trim()) {
    form.editorType = previousMode
    const generation = sequence
    try { await confirmAction(t('pageEditor.switchPrompt'), t('editor.switchMode')) }
    catch { return }
    if (!active || generation !== sequence) return
    form.content = ''
    form.editorType = mode
  }
  previousMode = mode
}

async function uploadImages(files: File[], callback: (urls: string[]) => void) {
  const generation = sequence
  const mode = form.editorType
  try {
    const urls = await Promise.all(files.map(uploadAndResolveUrl))
    if (active && generation === sequence && form.editorType === mode) callback(urls)
  } catch { /* 拦截器已提示 */ }
}

async function save(status: ArticleStatus) {
  if (saving.value || loading.value) return
  if (!form.title.trim() || !stripHtml(form.content).trim()) {
    notify.warning(t('pageEditor.required'))
    return
  }
  if (!SLUG_PATTERN.test(form.slug.trim())) {
    notify.warning(t('pageEditor.invalidSlug'))
    return
  }

  const generation = sequence
  const currentId = pageId.value
  saving.value = true
  try {
    const data = { ...form, title: form.title.trim(), slug: form.slug.trim(), status }
    const id = currentId ? await updatePage(currentId, data) : await createPage(data)
    if (!active || generation !== sequence) return
    savedStatus.value = status
    cleanState = JSON.stringify(form)
    notifyPageNavigationChanged()
    notify.success(t(status === 'PUBLISHED' ? 'pageEditor.published' : status === 'OFFLINE' ? 'pageEditor.unpublished' : 'editor.savedDraft'))
    saving.value = false
    if (!currentId) await router.replace('/admin/pages/' + id)
  } catch { /* 拦截器已提示 */ }
  finally { if (active && generation === sequence) saving.value = false }
}

watch(pageId, async id => {
  const generation = ++sequence
  if (!id) {
    Object.assign(form, blank)
    previousMode = blank.editorType
    savedStatus.value = 'DRAFT'
    cleanState = JSON.stringify(form)
    loading.value = false
    return
  }
  loading.value = true
  try {
    const data = await getAdminPage(id)
    if (!active || generation !== sequence) return
    form.title = data.title || ''
    form.slug = data.slug || ''
    form.content = data.content || ''
    form.editorType = data.editorType === 'RICHTEXT' ? 'RICHTEXT' : 'MARKDOWN'
    savedStatus.value = data.status === 'PUBLISHED' || data.status === 'OFFLINE' ? data.status : 'DRAFT'
    previousMode = form.editorType
    cleanState = JSON.stringify(form)
  } catch {
    if (active && generation === sequence) router.replace('/admin/pages')
  } finally { if (active && generation === sequence) loading.value = false }
}, { immediate: true })

async function confirmLeave() {
  if (saving.value) return false
  if (JSON.stringify(form) === cleanState) return true
  try {
    await confirmAction(t('pageEditor.leavePrompt'), t('editor.unsaved'))
    return true
  } catch { return false }
}

onBeforeRouteLeave(confirmLeave)
onBeforeRouteUpdate(confirmLeave)
onBeforeUnmount(() => { active = false; sequence++ })
</script>

<style scoped lang="less">
.page-editor { width: 100%; min-width: 0; }
.page-editor-header, .page-editor-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .75rem;
}
.page-editor-header { justify-content: space-between; margin-bottom: 1.3rem; }
.page-editor-header h1 { margin: 0; font-size: clamp(1.55rem, 2vw, 2rem); }
.page-editor-header p { margin: .4rem 0 0; color: var(--muted); font-size: .85rem; }
.page-editor-form { display: grid; min-width: 0; gap: 1rem; }
.page-editor-fields { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; }
.page-editor-fields label { min-width: 0; display: grid; gap: .4rem; }
.page-editor-form fieldset { padding: 0; border: 0; margin: 0; }
.page-editor-body { width: 100%; min-width: 0; isolation: isolate; }
.markdown-page { height: clamp(26rem, 56vh, 42rem); }
@media (max-width: 42rem) {
  .page-editor-fields { grid-template-columns: minmax(0, 1fr); }
}
</style>
