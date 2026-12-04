<template>
  <section class="editor-page" aria-labelledby="editor-workspace-title" :aria-busy="pageLoading">
    <header class="workspace-header">
      <div class="workspace-heading">
        <h1 id="editor-workspace-title">{{ t(articleId ? 'routes.editor-edit' : 'routes.editor-new') }}</h1>
        <p v-if="autosaveTip" class="autosave-tip" role="status">{{ autosaveTip }}</p>
      </div>
      <div class="actions">
        <button class="ui-button" type="button" :aria-busy="saving" :disabled="actionsDisabled" @click="onSave('DRAFT')">
          {{ t(isPublished ? 'editor.saveWorking' : 'editor.saveDraft') }}
        </button>
        <button class="ui-button ui-button--primary" type="button" :aria-busy="saving" :disabled="actionsDisabled" @click="openPublishDialog">
          {{ t(isPublished ? 'editor.publishUpdate' : 'editor.publish') }}
        </button>
      </div>
    </header>

    <div v-if="loadFailed" role="alert" class="workspace-alert">
      <p>{{ t('editor.loadError') }}</p>
      <button class="ui-button" type="button" @click="loadExisting">{{ t('editor.retry') }}</button>
    </div>
    <div v-if="articleId && !pageLoading && !loadFailed && (isPublished || hasWorkingCopy)" class="working-state" role="status">
      <p v-if="isPublished">{{ t('editor.onlineSeparate') }}</p>
      <p v-if="hasWorkingCopy">
        {{ workingCopyUpdatedAt ? t('editor.workingSince', { time: formatDateTime(workingCopyUpdatedAt) }) : t('editor.workingExists') }}
      </p>
      <p v-if="isScheduled">{{ t('editor.keepSchedule', { time: formatDateTime(activePublishTime) }) }}</p>
    </div>
    <div v-if="conflicted" class="workspace-alert" role="alert">
      <p>{{ t('editor.conflict') }}</p>
      <div class="actions">
        <button class="ui-button" type="button" :aria-busy="comparing" :disabled="comparing" @click="compareLatest">{{ t('editor.compareLatest') }}</button>
        <button class="ui-button" type="button" :disabled="saving" @click="reloadLatest">{{ t('editor.reloadLatest') }}</button>
      </div>
    </div>

    <div class="workspace-tools" :inert="workspaceLocked">
      <button class="ui-button ui-button--text" type="button" :aria-busy="importing" :disabled="importing" @click="triggerImport">{{ t('editor.import') }}</button>
      <input ref="importInput" type="file" :accept="IMPORT_ACCEPT" hidden @change="onImportFile" />
      <template v-if="articleId">
        <button class="ui-button ui-button--text" type="button" :aria-busy="exporting" :disabled="exporting" @click="onExport">{{ t('editor.export') }}</button>
        <button class="ui-button ui-button--text" type="button" :disabled="actionsDisabled" @click="historyVisible = true">{{ t('editor.history') }}</button>
        <button class="ui-button ui-button--text" type="button" :disabled="actionsDisabled" @click="previewWorkingCopy">{{ t('editor.preview') }}</button>
        <button class="ui-button ui-button--danger ui-button--text" type="button" v-if="hasWorkingCopy || autosave.dirty.value" :disabled="actionsDisabled" @click="discardWorkingCopy">
          {{ t('editor.discard') }}
        </button>
      </template>
    </div>

    <form class="editor-grid" :inert="workspaceLocked" @submit.prevent>
      <section class="ui-panel manuscript">
        <div class="editor-field">
          <label for="article-title">{{ t('editor.title') }}</label>
          <UiInput v-model="form.title" id="article-title" maxlength="200" :placeholder="t('editor.titleHint')" required />
        </div>
        <div class="editor-field">
          <label for="article-summary">{{ t('editor.summary') }}</label>
          <UiInput v-model="form.summary" id="article-summary" type="textarea" :rows="2" maxlength="500" :placeholder="t('editor.summaryHint')" />
        </div>
        <div class="manuscript-heading">
          <h2 id="article-body-label">{{ t('editor.body') }}</h2>
          <fieldset class="ui-radio-group editor-mode" :disabled="modeLocked" :aria-label="t('editor.mode')" :aria-describedby="modeLocked ? 'article-mode-lock' : undefined">
            <label><input type="radio" name="form-editorType" value="MARKDOWN" v-model="form.editorType" @change="onEditorTypeChange(form.editorType)" /> Markdown</label>
            <label><input type="radio" name="form-editorType" value="RICHTEXT" v-model="form.editorType" @change="onEditorTypeChange(form.editorType)" /> {{ t('editor.richText') }}</label>
          </fieldset>
        </div>
        <p v-if="modeLocked" class="field-note" id="article-mode-lock">{{ t('editor.modeLocked') }}</p>
        <div class="editor-wrap" role="group" aria-labelledby="article-body-label">
          <MdEditor
            v-if="form.editorType === 'MARKDOWN'"
            v-model="mdContent"
            :editor-id="mdEditorId"
            :language="locale"
            :theme="resolvedTheme"
            :on-upload-img="onMdUploadImg"
            :placeholder="t('editor.markdownHint')"
            class="markdown-editor"
          />
          <RichEditor v-else v-model="htmlContent" :placeholder="t('editor.bodyHint')" />
        </div>
      </section>

      <aside class="ui-panel metadata" :aria-label="t('editor.details')">
        <h2>{{ t('editor.details') }}</h2>
        <div class="editor-field">
          <label for="article-slug">{{ t('editor.slug') }}</label>
          <UiInput v-model="form.slug" id="article-slug" maxlength="200" placeholder="my-first-post" aria-describedby="article-slug-hint" />
          <p class="field-note" id="article-slug-hint">{{ t('editor.slugHint') }}</p>
        </div>
        <div class="editor-field">
          <label for="article-category">{{ t('editor.category') }}</label>
          <UiSelect v-model="form.categoryId" id="article-category" class="ui-field" :options="categorySelectOptions" />
        </div>
        <details class="tag-picker">
          <summary>{{ t('editor.tags') }} <span v-if="form.tagIds.length">{{ formatNumber(form.tagIds.length) }}</span></summary>
          <label class="tag-search">
            <span class="sr-only">{{ t('editor.findTags') }}</span>
            <UiInput v-model="tagQuery" type="search" :placeholder="t('editor.findTags')" />
          </label>
          <div class="tag-list">
            <label v-for="tag in filteredTags" :key="tag.id"><input type="checkbox" v-model="form.tagIds" :value="tag.id" /> {{ tag.name }}</label>
            <p v-if="!filteredTags.length" class="field-note">{{ t('editor.noTags') }}</p>
          </div>
          <button v-if="form.tagIds.length" class="ui-button ui-button--text" type="button" @click="form.tagIds = []">{{ t('editor.clearTags') }}</button>
        </details>

        <fieldset class="editor-field visibility-field">
          <legend>{{ t('editor.visibility') }}</legend>
          <label v-for="option in visibilityOptions" :key="option.value">
            <input type="radio" name="form-visibility" :value="option.value" v-model="form.visibility" @change="form.accessPassword = ''" />
            {{ t(option.label) }}
          </label>
        </fieldset>
        <div class="editor-field" v-if="form.visibility === 'PASSWORD'">
          <label for="article-access-password">{{ t('editor.accessPassword') }}</label>
          <UiInput
            v-model="form.accessPassword"
            id="article-access-password"
            type="password"
            show-password
            maxlength="64"
            autocomplete="new-password"
            :required="!form.hasAccessPassword"
            :placeholder="t(form.hasAccessPassword ? 'editor.keepPassword' : 'editor.newPassword')"
          />
        </div>
        <div class="editor-field">
          <h3>{{ t('editor.cover') }}</h3>
          <img v-if="form.cover" :src="resolveUploadUrl(form.cover)" class="cover-preview" :alt="t('editor.cover')" />
          <div class="cover-box">
            <UiFilePicker accept="image/jpeg,image/png,image/gif,image/webp" :request="onCoverUpload">
              <button class="ui-button" type="button" :aria-busy="coverUploading" :disabled="coverUploading">
                {{ t(form.cover ? 'editor.replaceCover' : 'editor.uploadCover') }}
              </button>
            </UiFilePicker>
            <button class="ui-button" type="button" @click="pickerVisible = true">{{ t('editor.chooseCover') }}</button>
            <button class="ui-button ui-button--danger ui-button--text" type="button" v-if="form.cover" @click="form.cover = ''">{{ t('editor.removeCover') }}</button>
          </div>
        </div>
      </aside>
    </form>

    <UiDialog v-model="publishDialogVisible" :title="t('editor.publishArticle')" width="420px">
      <fieldset class="ui-radio-group" :aria-label="t('editor.publishWhen')">
        <label><input type="radio" name="publishMode" value="now" v-model="publishMode" /> {{ t('editor.publishNow') }}</label>
        <label><input type="radio" name="publishMode" value="schedule" v-model="publishMode" /> {{ t('editor.schedule') }}</label>
      </fieldset>
      <div v-if="publishMode === 'schedule'" class="editor-field schedule-box">
        <label for="article-publish-time">{{ t('editor.scheduleTime') }}</label>
        <UiDateField ref="publishField" v-model="publishTime" id="article-publish-time" with-time required
          :label="t('editor.scheduleTime')" :min="earliestPublishTime" aria-describedby="article-schedule-hint" />
        <p class="field-note" id="article-schedule-hint">{{ t('articleDraft.invalidSchedule') }}</p>
      </div>
      <template #footer>
        <button class="ui-button" type="button" @click="publishDialogVisible = false">{{ t('editor.cancel') }}</button>
        <button class="ui-button ui-button--primary" type="button" data-date-confirm="article-publish-time" :aria-busy="saving" :disabled="saving" @click="confirmPublish">{{ t('editor.confirmPublish') }}</button>
      </template>
    </UiDialog>

    <VersionHistoryDrawer
      v-if="articleId"
      v-model:visible="historyVisible"
      :article-id="articleId"
      :busy="saving || conflicted"
      @restore="restoreVersion"
    />

    <UiDialog v-model="previewVisible" :title="t('editor.workingPreview')" width="min(800px, 94vw)">
      <template v-if="preview">
        <h2>{{ preview.title }}</h2>
        <p>{{ preview.summary }}</p>
        <MdContentPreview v-if="preview.editorType === 'MARKDOWN'" :content="preview.content || ''" :editor-id="'working-preview-' + articleId" />
        <div v-else class="rich-preview" v-html="sanitizeHtml(preview.content || '')" />
      </template>
    </UiDialog>
    <UiDialog v-model="comparisonVisible" :title="t('editor.versionCompare')" width="min(1100px, 96vw)">
      <div v-if="comparison" class="comparison-grid">
        <section><h3>{{ t('editor.localChanges') }}</h3><p>{{ form.title }}</p><textarea :aria-label="t('editor.localBody')" readonly :value="currentContent()" /></section>
        <section><h3>{{ t('editor.serverVersion') }}</h3><p>{{ comparison.title }}</p><textarea :aria-label="t('editor.serverBody')" readonly :value="comparison.content || ''" /></section>
      </div>
      <p>{{ t('editor.compareHelp') }}</p>
    </UiDialog>

    <AttachmentPicker v-model:visible="pickerVisible" @select="onPickCover" />
  </section>
</template>

<script setup lang="ts">
import UiSelect from '../ui/UiSelect.vue'
import UiDateField from '../ui/UiDateField.vue'
import UiInput from '../ui/UiInput.vue'
import UiFilePicker from '../ui/UiFilePicker.vue'
import UiDialog from '../ui/UiDialog.vue'
import { computed, defineAsyncComponent, h, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { notify, confirmAction } from '../ui/feedback'
import { MdEditor } from 'md-editor-v3'
import '../lib/mdEditorConfig'
import 'md-editor-v3/lib/style.css'
import {
  createArticle,
  autosaveArticle,
  discardArticleWorkingCopy,
  exportArticle,
  getArticleEditing,
  getAutosave,
  publishArticle,
  restoreArticleVersion,
  updateArticle
} from '../api/article'
import { listCategories } from '../api/category'
import { listTags } from '../api/tag'
import { resolveUploadUrl, uploadAndResolveUrl, uploadImage } from '../api/upload'
import { useAuthStore } from '../stores/auth'
import AttachmentPicker from '../components/AttachmentPicker.vue'
import VersionHistoryDrawer from '../components/VersionHistoryDrawer.vue'
import MdContentPreview from '../components/MdContentPreview.vue'
import { sanitizeHtml } from '../utils/sanitize'
import { IMPORT_ACCEPT, useArticleImport } from '../composables/useArticleImport'
import {
  DRAFT_NEW_KEY,
  PUBLISH_LEAD_MS,
  articleToFormState,
  buildAutosaveBody,
  canEditArticle,
  draftToFormPatch,
  formatClock,
  formatLocalDateTime,
  needsSwitchConfirm,
  parseLocalDraft,
  shouldOfferServerDraft,
  validateArticle,
  validatePublishTime
} from '../utils/articleEdit'
import { useArticleAutosave } from '../composables/useArticleAutosave'
import type { Article, ArticleDraft, ArticleSave, ArticleStatus, ArticleVisibility, Category, EditorType, Id, Tag } from '../api/types'
import { locale, t } from '../i18n'
import { resolvedTheme } from '../preferences'
import { formatDateTime, formatNumber } from '../utils/format'

const RichEditor = defineAsyncComponent({
  loader: () => import('../components/RichEditor.vue').then(module => module.default),
  loadingComponent: () => h('p', { class: 'field-note', role: 'status' }, t('public.loading')),
  errorComponent: () => h('p', { class: 'field-note', role: 'alert' }, t('errors.load'))
})

interface WorkspaceContext { id: Id | null; generation: number }
interface ArticleForm {
  title: string
  summary: string
  slug: string
  cover: string
  categoryId: Id | null
  tagIds: Id[]
  editorType: EditorType
  visibility: ArticleVisibility
  accessPassword: string
  hasAccessPassword: boolean
}

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

// MainLayout 按编辑路径重建组件；ID 固定属于本次表单，卸载时不能读取目标路由的 ID。
const articleId = ref<Id | null>(typeof route.params.id === 'string' ? route.params.id : null)
let active = true
let documentGeneration = 0
let contentGeneration = 0
let coverUploadSequence = 0
const captureContext = (): WorkspaceContext => ({ id: articleId.value, generation: documentGeneration })
const ownsContext = (context: WorkspaceContext) => active && context.id === articleId.value && context.generation === documentGeneration
onBeforeUnmount(() => { active = false })
const modeLocked = ref(false)
const pageLoading = ref(true)
const saving = ref(false)
const coverUploading = ref(false)
const loadFailed = ref(false)
const editRevision = ref<number | null>(null)
const activeStatus = ref<ArticleStatus>('DRAFT')
const activePublishTime = ref<string | null>(null)
const hasWorkingCopy = ref(false)
const workingCopyUpdatedAt = ref<string | null>(null)
const conflicted = ref(false)
const comparing = ref(false)
const comparisonVisible = ref(false)
const comparison = ref<Article | null>(null)
const previewVisible = ref(false)
const preview = ref<Article | null>(null)
const isPublished = computed(() => activeStatus.value === 'PUBLISHED')
const workspaceLocked = computed(() => pageLoading.value || saving.value || loadFailed.value)
const actionsDisabled = computed(() => workspaceLocked.value || conflicted.value)
const isScheduled = computed(() => isPublished.value && activePublishTime.value && new Date(activePublishTime.value).getTime() > Date.now())

const form = reactive<ArticleForm>({
  title: '',
  summary: '',
  slug: '',
  cover: '',
  categoryId: null,
  tagIds: [],
  editorType: 'MARKDOWN',
  visibility: 'PUBLIC',
  accessPassword: '',
  hasAccessPassword: false
})
const mdContent = ref('')
const htmlContent = ref('')
const categories = ref<Category[]>([])
const tags = ref<Tag[]>([])
const tagQuery = ref('')
const filteredTags = computed(() => {
  const keyword = tagQuery.value.trim().toLocaleLowerCase(locale.value)
  return tags.value.filter(tag => tag.name.toLocaleLowerCase(locale.value).includes(keyword))
})
function flattenCategories(nodes: Category[], depth = 0): { id: Id; label: string }[] {
  return nodes.flatMap(node => [
    { id: node.id, label: '– '.repeat(depth) + node.name },
    ...flattenCategories(node.children ?? [], depth + 1)
  ])
}
const categoryOptions = computed(() => flattenCategories(categories.value))
const visibilityOptions = [
  { value: 'PUBLIC', label: 'editor.public' },
  { value: 'PASSWORD', label: 'editor.restricted' },
  { value: 'PRIVATE', label: 'editor.private' }
] as const

const mdEditorId = `md-editor-${articleId.value || 'new'}`

/* ---------- Markdown 图片上传 ---------- */
async function onMdUploadImg(files: File[], callback: (urls: string[]) => void) {
  const context = captureContext()
  const generation = contentGeneration
  try {
    const urls = await Promise.all(files.map(f => uploadAndResolveUrl(f)))
    if (ownsContext(context) && generation === contentGeneration) callback(urls)
  } catch { /* 拦截器已提示 */ }
}

/* ---------- 封面上传 ---------- */
async function onCoverUpload({ file }: { file: File }) {
  const context = captureContext()
  const generation = contentGeneration
  const sequence = ++coverUploadSequence
  coverUploading.value = true
  try {
    const data = await uploadImage(file)
    if (!ownsContext(context) || generation !== contentGeneration || sequence !== coverUploadSequence) return
    form.cover = data.url
    notify.success(t('editor.coverUploaded'))
  } catch { /* 拦截器已提示 */ } finally {
    if (ownsContext(context) && sequence === coverUploadSequence) coverUploading.value = false
  }
}

/* ---------- 模式切换 ---------- */
const prevEditorType = ref<EditorType>('MARKDOWN')

function onEditorTypeChange(val: EditorType) {
  const context = captureContext()
  const generation = contentGeneration
  const prev = prevEditorType.value
  const doSwitch = () => {
    invalidateUploads()
    prevEditorType.value = val
  }
  if (!needsSwitchConfirm(prev, mdContent.value, htmlContent.value)) {
    doSwitch()
    return
  }
  // 先回滚，确认后再切换
  form.editorType = prev
  confirmAction(
    t('editor.switchHelp'),
    t('editor.switchMode'),
    { type: 'warning', confirmButtonText: t('editor.switch'), cancelButtonText: t('editor.cancel') }
  ).then(() => {
    if (!ownsContext(context) || generation !== contentGeneration) return
    form.editorType = val
    doSwitch()
  }).catch(() => {})
}

/* ---------- 自动保存（状态机下沉至 composable，规则下沉至 utils） ---------- */
const autosave = useArticleAutosave({
  articleId,
  buildBody: () => ({
    ...buildAutosaveBody(form, currentContent()),
    ...(articleId.value && form.visibility === 'PASSWORD' && form.accessPassword ? { accessPassword: form.accessPassword } : {})
  }),
  saveRemote: async (id, body) => {
    if (conflicted.value) throw Object.assign(new Error(t('editor.conflict')), { code: '40901' })
    const context = captureContext()
    // Only our own successful writes advance this token, including queued teardown saves.
    const data = await autosaveArticle(id, { ...body, editRevision: editRevision.value })
    if (context.id === id && context.generation === documentGeneration) receiveRevision(data)
    return { savedAt: data.workingCopyUpdatedAt ? new Date(data.workingCopyUpdatedAt).getTime() : Date.now() }
  },
  onError: handleSaveError
})
const autosaveTip = computed(() => !articleId.value && form.accessPassword
  ? t('editor.passwordDraft')
  : autosave.tip.value)

function receiveRevision(data: Article) {
  if (!data || data.editRevision == null) throw new Error(t('editor.missingRevision'))
  editRevision.value = data.editRevision
  if (!active) return
  hasWorkingCopy.value = !!data.hasWorkingCopy
  workingCopyUpdatedAt.value = data.workingCopyUpdatedAt || null
  activeStatus.value = data.activeStatus || data.status || 'DRAFT'
  activePublishTime.value = data.activePublishTime || null
  if (data.visibility === form.visibility && data.passwordConfigured != null) form.hasAccessPassword = data.passwordConfigured
}

function handleSaveError(error: unknown) {
  if (active && error && typeof error === 'object' && 'code' in error && String(error.code) === '40901') conflicted.value = true
}

async function protectDraft() {
  if (saving.value) return false
  if (await autosave.flush()) return true
  try {
    await confirmAction(t('editor.leavePrompt'), t('editor.unsaved'), {
      type: 'warning', confirmButtonText: t('editor.leave'), cancelButtonText: t('editor.continue')
    })
    autosave.markClean()
    return true
  } catch { return false }
}
onBeforeRouteUpdate(protectDraft)
onBeforeRouteLeave(protectDraft)

// 服务端回填在 nextTick 后标记干净，真实编辑才进入自动保存队列。
watch(
  [() => form.title, () => form.summary, () => form.slug, () => form.cover, () => form.categoryId,
    () => [...form.tagIds], () => form.visibility, () => form.accessPassword, () => form.editorType, mdContent, htmlContent],
  autosave.notifyChanged
)

function beforeUnload(event: BeforeUnloadEvent) {
  if (autosave.dirty.value || saving.value) { event.preventDefault(); event.returnValue = '' }
}
window.addEventListener('beforeunload', beforeUnload)
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))

function fillDraft(draft: ArticleDraft) {
  invalidateUploads()
  const { content, ...formPatch } = draftToFormPatch(draft)
  Object.assign(form, formPatch)
  if (content !== undefined) {
    if (form.editorType === 'MARKDOWN') mdContent.value = content
    else htmlContent.value = content
  }
}

/* ---------- 保存 ---------- */
function currentContent() {
  return form.editorType === 'MARKDOWN' ? mdContent.value : htmlContent.value
}

async function onSave(status: 'DRAFT' | 'PUBLISHED', publishTime?: string) {
  if (!active || pageLoading.value || loadFailed.value || saving.value || conflicted.value) return
  const context = captureContext()
  const content = currentContent()
  const v = validateArticle(form, content)
  if (!v.ok) {
    notify.warning(v.message)
    return
  }
  saving.value = true
  try {
    // 正式保存必须排在自动保存之后，防止旧草稿在服务端清场后才写入。
    if (!await autosave.flush()) return
    if (!ownsContext(context)) return
    const body: ArticleSave = {
      title: form.title.trim(),
      content,
      editorType: form.editorType,
      summary: form.summary,
      // slug 固定链接： trim 后随保存提交；留空新建自动生成 / 编辑保持现状（后端口径）
      slug: form.slug.trim(),
      cover: form.cover,
      categoryId: form.categoryId || null,
      tagIds: form.tagIds,
      visibility: form.visibility,
      ...(form.visibility === 'PASSWORD' && form.accessPassword ? { accessPassword: form.accessPassword } : {}),
      status: articleId.value && status !== 'PUBLISHED' ? activeStatus.value : status,
      ...(articleId.value ? { editRevision: editRevision.value } : {})
    }
    // 定时发布：仅在发布且选择了未来时间时携带（草稿忽略）
    if (status === 'PUBLISHED' && publishTime && !isPublished.value) body.publishTime = publishTime
    let newId: Id | null = null
    const wasPublished = isPublished.value
    if (context.id != null) {
      const data = status === 'PUBLISHED'
        ? await publishArticle(context.id, body)
        : await updateArticle(context.id, body)
      if (!ownsContext(context)) return
      fillArticle(data)
    } else {
      // 后端 POST /articles 的 data 直接是新建文章 id（Long），不是对象
      newId = await createArticle(body)
      if (!ownsContext(context)) return
    }
    // 服务端会自删 autosave；本地清 localStorage 草稿与未保存标记
    form.hasAccessPassword = form.visibility === 'PASSWORD'
    form.accessPassword = ''
    await nextTick()
    autosave.clearDraft()
    publishDialogVisible.value = false
    notify.success(t(status === 'PUBLISHED'
      ? (wasPublished ? 'editor.updateSuccess' : publishTime ? 'editor.scheduledSuccess' : 'editor.publishSuccess')
      : wasPublished ? 'editor.savedWorking' : 'editor.savedDraft'))
    if (newId) {
      // 先清场、退出 saving，再导航；路由守卫不会重复保存本地草稿。
      saving.value = false
      await router.replace(`/editor/${newId}`)
    }
  } catch (error) { handleSaveError(error) } finally {
    if (ownsContext(context)) saving.value = false
  }
}

/* ---------- 发布弹窗（立即/定时） ---------- */
const publishDialogVisible = ref(false)
const publishMode = ref<'now' | 'schedule'>('now')
const publishTime = ref('')
const publishField = ref<InstanceType<typeof UiDateField>>()
const earliestPublishTime = ref('')

async function openPublishDialog() {
  const context = captureContext()
  if (isPublished.value) {
    try {
      await confirmAction(t(isScheduled.value ? 'editor.updateScheduledPrompt' : 'editor.updatePrompt'),
        t('editor.publishUpdate'), { type: 'warning', confirmButtonText: t('editor.confirmUpdate'), cancelButtonText: t('editor.cancel') })
    } catch { return }
    if (ownsContext(context)) onSave('PUBLISHED')
    return
  }
  publishMode.value = 'now'
  publishTime.value = ''
  earliestPublishTime.value = formatLocalDateTime(new Date(Date.now() + PUBLISH_LEAD_MS))
  publishDialogVisible.value = true
}

function confirmPublish() {
  if (publishMode.value === 'schedule') {
    const localTime = publishField.value?.validatedEntry() ?? publishTime.value
    const v = validatePublishTime(localTime)
    if (!v.ok) {
      notify.warning(v.message)
      return
    }
    if (publishField.value?.reportValidity() === false) return
    onSave('PUBLISHED', formatLocalDateTime(new Date(localTime)))
  } else {
    onSave('PUBLISHED')
  }
}

/* ---------- 封面：附件库选择 ---------- */
const pickerVisible = ref(false)

function onPickCover(url: string) {
  form.cover = url
}

/* ---------- 导入 / 导出（issue #16）---------- */
// 导入创建新草稿并跳到其编辑页（当前编辑内容由自动保存/本地草稿链路保护）；
// 批量导入结果无单篇可跳，回我的文章列表看草稿清单
const importInput = ref<HTMLInputElement | null>(null)
const { importing, handleFile: handleImportFile } = useArticleImport({
  onImported: item => active && router.push(`/editor/${item.id}`),
  onBatchDone: () => active && router.push({ name: 'my-articles' })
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

// 导出当前文章（仅已保存）：格式按编辑器类型（MARKDOWN→md / RICHTEXT→html）
const exporting = ref(false)

async function onExport() {
  if (articleId.value == null) return
  exporting.value = true
  try {
    await exportArticle(articleId.value, form.editorType === 'RICHTEXT' ? 'html' : 'md')
  } catch { /* 拦截器已提示 */ } finally {
    exporting.value = false
  }
}

/* ---------- 历史版本 ---------- */
const historyVisible = ref(false)

async function applySaved(data: Article) {
  fillArticle(data)
  await nextTick()
  autosave.markClean()
}

async function restoreVersion(version: number) {
  if (!active || saving.value || conflicted.value) return
  const context = captureContext()
  if (context.id == null) return
  try {
    await confirmAction(t(isPublished.value ? 'editor.restoreWorkingPrompt' : 'editor.restorePrompt', { version }),
      t('editor.restoreVersion'), { type: 'warning', confirmButtonText: t('editor.restore'), cancelButtonText: t('editor.cancel') })
  } catch { return }
  if (!ownsContext(context)) return
  saving.value = true
  try {
    if (!await autosave.flush() || !ownsContext(context)) return
    const data = await restoreArticleVersion(context.id, version, editRevision.value)
    if (!ownsContext(context)) return
    await applySaved(data)
    historyVisible.value = false
    notify.success(t(isPublished.value ? 'editor.restoredWorking' : 'editor.restoredVersion'))
  } catch (error) { handleSaveError(error) }
  finally { if (ownsContext(context)) saving.value = false }
}

async function discardWorkingCopy() {
  if (!active || saving.value || conflicted.value) return
  const context = captureContext()
  if (context.id == null) return
  try {
    await confirmAction(t('editor.discardPrompt'), t('editor.discard'),
      { type: 'warning', confirmButtonText: t('editor.confirmDiscard'), cancelButtonText: t('editor.continue') })
  } catch { return }
  if (!ownsContext(context)) return
  saving.value = true
  try {
    await autosave.settle()
    if (!ownsContext(context) || conflicted.value) return
    const data = await discardArticleWorkingCopy(context.id, editRevision.value)
    if (!ownsContext(context)) return
    await applySaved(data)
    notify.success(t('editor.discardSuccess'))
  } catch (error) { handleSaveError(error) }
  finally { if (ownsContext(context)) saving.value = false }
}

async function previewWorkingCopy() {
  if (!active || saving.value || conflicted.value) return
  const context = captureContext()
  if (context.id == null) return
  saving.value = true
  try {
    if (!await autosave.flush() || !ownsContext(context)) return
    const data = await getArticleEditing(context.id)
    if (!ownsContext(context)) return
    if (data.editRevision !== editRevision.value) { conflicted.value = true; return }
    preview.value = data
    previewVisible.value = true
  } catch (error) { handleSaveError(error) }
  finally { if (ownsContext(context)) saving.value = false }
}

async function compareLatest() {
  if (!active || comparing.value) return
  const context = captureContext()
  if (context.id == null) return
  comparing.value = true
  try {
    const data = await getArticleEditing(context.id)
    if (ownsContext(context)) { comparison.value = data; comparisonVisible.value = true }
  } catch { /* 拦截器已提示，保留本地修改 */ }
  finally { if (ownsContext(context)) comparing.value = false }
}

async function reloadLatest() {
  if (!active || saving.value) return
  const context = captureContext()
  if (context.id == null) return
  try {
    await confirmAction(t('editor.reloadPrompt'), t('editor.reloadLatest'),
      { type: 'warning', confirmButtonText: t('editor.discardLocal'), cancelButtonText: t('editor.continue') })
  } catch { return }
  if (!ownsContext(context)) return
  saving.value = true
  try {
    await autosave.settle()
    if (!ownsContext(context)) return
    const data = await getArticleEditing(context.id)
    if (!ownsContext(context)) return
    await applySaved(data)
    conflicted.value = false
    comparisonVisible.value = false
  } catch { /* 保留现有表单 */ }
  finally { if (ownsContext(context)) saving.value = false }
}

function fillArticle(a: Article) {
  invalidateUploads()
  receiveRevision(a)
  const s = articleToFormState(a)
  form.title = s.title
  form.summary = s.summary
  form.slug = s.slug
  form.cover = s.cover
  form.categoryId = s.categoryId
  form.tagIds = s.tagIds
  form.editorType = s.editorType
  form.visibility = s.visibility
  form.hasAccessPassword = s.hasAccessPassword
  form.accessPassword = ''
  prevEditorType.value = form.editorType
  modeLocked.value = true
  // 同时清空未使用的正文槽位，避免保留其他编辑模式的旧内容。
  mdContent.value = s.mdContent || ''
  htmlContent.value = s.htmlContent || ''
}

// A replacement document must not receive callbacks belonging to discarded content.
function invalidateUploads() {
  contentGeneration++
  coverUploadSequence++
  coverUploading.value = false
}

/* ---------- 初始化 ---------- */
async function loadExisting() {
  documentGeneration++
  const context = captureContext()
  if (context.id == null) return
  pageLoading.value = true
  loadFailed.value = false
  let recoveredLegacy = false
  try {
    const a = await getArticleEditing(context.id)
    if (!ownsContext(context)) return
    if (!canEditArticle(auth.user, a)) {
      notify.warning(t('editor.authorOnly'))
      router.replace({ name: 'my-articles' })
      return
    }
    fillArticle(a)
    // Existing Redis drafts have no concurrency token: offer explicit recovery only when no durable work exists.
    if (!a.hasWorkingCopy) {
      try {
        const draft = await getAutosave(context.id)
        if (!ownsContext(context)) return
        if (draft && draft.savedAt != null && shouldOfferServerDraft(draft, a.updateTime)) {
          await confirmAction(t('editor.legacyDraft', { time: formatClock(draft.savedAt) }),
            t('editor.restoreDraft'), { type: 'info', confirmButtonText: t('editor.restore'), cancelButtonText: t('editor.skipRestore') })
            .then(() => { if (ownsContext(context)) { fillDraft(draft); recoveredLegacy = true } }).catch(() => {})
        }
      } catch { /* 旧缓存不可用不影响已加载的持久工作区 */ }
    }
  } catch { if (ownsContext(context)) loadFailed.value = true }
  finally {
    await nextTick()
    if (ownsContext(context)) {
      pageLoading.value = false
      autosave.markClean()
      autosave.markInitialized()
      if (recoveredLegacy) autosave.notifyChanged()
    }
  }
}

onMounted(async () => {
  listCategories().then(d => { categories.value = d || [] }).catch(() => {})
  listTags().then(d => { tags.value = d || [] }).catch(() => {})

  if (!articleId.value) {
    // 新文章：检测 localStorage 草稿（缺失/损坏直接忽略）
    const draft = parseLocalDraft(localStorage.getItem(DRAFT_NEW_KEY))
    if (draft) {
      await confirmAction(
        t('editor.localDraft', { time: draft.savedAt ? formatClock(draft.savedAt) : t('editor.unknownTime') }),
        t('editor.restoreDraft'),
        { type: 'info', confirmButtonText: t('editor.restore'), cancelButtonText: t('editor.skipRestore') }
      ).then(() => { if (active) fillDraft(draft) }).catch(() => {
        if (active) localStorage.removeItem(DRAFT_NEW_KEY)
      })
    }
    await nextTick()
    if (!active) return
    pageLoading.value = false
    autosave.markInitialized()
    return
  }
  await loadExisting()
})

const categorySelectOptions = computed(() => {
  const choices = categoryOptions.value.map(item => ({ value: item.id, label: item.label }))
  const current = form.categoryId
  if (current != null && !choices.some(item => item.value === current)) {
    choices.unshift({ value: current, label: t('editor.missingCategory', { id: current }) })
  }
  return [{ value: null, label: t('editor.noCategory') }, ...choices]
})
</script>

<style scoped lang="less">
.editor-page {
  width: 100%;
  min-width: 0;
  max-width: 78rem;
  margin-inline: auto;
}
.workspace-header, .workspace-tools, .actions, .cover-box, .manuscript-heading {
  display: flex;
  align-items: center;
  gap: .65rem;
  flex-wrap: wrap;
}
.workspace-header {
  justify-content: space-between;
  gap: .8rem 1.4rem;
  margin-block-end: 1.1rem;
}
.workspace-heading { min-width: 0; }
.workspace-heading h1 { margin: 0; font-size: clamp(1.65rem, 2vw, 2.35rem); line-height: 1.2; }
.autosave-tip { margin: .35rem 0 0; color: var(--muted); font-size: .85rem; }
.workspace-tools { margin-block: 1rem .8rem; }
.editor-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(15.5rem, 19rem); gap: 1.25rem; }
.manuscript, .metadata { min-width: 0; align-self: start; display: grid; gap: 1rem; padding: clamp(1rem, 2vw, 1.5rem); }
.editor-field { min-width: 0; display: grid; gap: .45rem; }
.editor-field input, .editor-field .ui-select { min-width: 0; max-width: 100%; }
.editor-field > label:only-of-type, .editor-field > legend { font-weight: 650; }
.metadata h2, .metadata h3, .manuscript-heading h2 { margin: 0; font-size: 1rem; }
.manuscript-heading { justify-content: space-between; }
.editor-mode { margin: 0; border: 0; padding: 0; }
.visibility-field { padding: 0; border: 0; margin: 0; }
.visibility-field legend { padding: 0; margin-bottom: .35rem; }
.visibility-field label { display: flex; align-items: flex-start; gap: .5rem; }
.field-note { margin: 0; color: var(--muted); font-size: .82rem; line-height: 1.5; }
.cover-preview { width: 100%; max-height: 11rem; object-fit: cover; border-radius: .5rem; }
.tag-picker { min-width: 0; }
.tag-picker summary { width: fit-content; cursor: pointer; font-weight: 650; }
.tag-picker summary span { color: var(--muted); margin-inline-start: .3rem; font-weight: normal; }
.tag-search { display: block; margin-block: .6rem; }
.tag-list { display: grid; gap: .35rem; max-height: 10rem; overflow-y: auto; margin-block: .5rem; }
.tag-list label { display: flex; align-items: center; gap: .5rem; overflow-wrap: anywhere; }
.editor-wrap { min-width: 0; width: 100%; isolation: isolate; }
.editor-wrap :deep(.md-editor-preview-wrapper) { isolation: isolate; }
.markdown-editor { width: 100%; height: clamp(26rem, 56vh, 42rem); }
.working-state, .workspace-alert {
  display: grid;
  gap: .4rem;
  margin-block: 0 1rem;
  padding: .85rem 1rem;
  border: 1px solid var(--border);
  border-radius: .6rem;
  background: var(--surface-raised);
}
.working-state p, .workspace-alert p { margin: 0; }
.workspace-alert { border-color: var(--accent); }
.workspace-alert > button { width: fit-content; }
.schedule-box { margin-top: 1rem; }
.comparison-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
.comparison-grid textarea { width: 100%; min-height: 18rem; resize: vertical; box-sizing: border-box; }
.rich-preview { overflow-wrap: anywhere; }
@media (max-width: 55rem) {
  .editor-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 38rem) {
  .workspace-header { align-items: flex-start; }
  .workspace-heading, .workspace-header .actions { width: 100%; }
  .workspace-header .actions > button { flex: 1 1 auto; }
  .manuscript-heading { align-items: flex-start; }
  .comparison-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
