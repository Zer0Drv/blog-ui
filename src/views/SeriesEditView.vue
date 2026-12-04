<template>
  <div class="series-editor">
    <header class="series-editor-heading">
      <RouterLink class="ui-button ui-button--text" to="/my/series">{{ t('seriesEditor.back') }}</RouterLink>
      <h1>{{ t(seriesId ? 'routes.series-edit' : 'routes.series-new') }}</h1>
    </header>
    <p v-if="loading" role="status">{{ t('seriesEditor.loading') }}</p>
    <div v-if="loadError" role="alert" class="form-error">
      <p>{{ formatFailure(loadError, 'seriesEditor.loadFailure') }}</p>
      <button class="ui-button" type="button" @click="load">{{ t('editor.retry') }}</button>
    </div>
    <form v-else @submit.prevent="save">
      <fieldset class="series-editor-grid" :disabled="busy || loading">
        <section class="ui-panel series-panel">
          <p v-if="ownerName" class="note">{{ t('seriesEditor.owner', { name: ownerName }) }}</p>
          <label>{{ t('seriesEditor.title') }}<input class="ui-field" v-model="form.title" required maxlength="200" /></label>
          <label>{{ t('seriesEditor.slug') }}<input class="ui-field" v-model="form.slug" required maxlength="200" placeholder="vue-basics" /></label>
          <p class="note">{{ t('seriesEditor.slugTip', { slug: form.slug || 'vue-basics' }) }}</p>
          <label>{{ t('seriesEditor.description') }}<textarea class="ui-field" v-model="form.description" maxlength="2000" rows="4" /></label>
          <label>{{ t('seriesEditor.coverUrl') }}<input class="ui-field" v-model="form.cover" maxlength="512" :placeholder="t('seriesEditor.coverHint')" /></label>
          <label>{{ t('seriesEditor.uploadCover') }}<input type="file" accept="image/jpeg,image/png,image/gif,image/webp" @change="uploadCover" /></label>
          <img v-if="form.cover" :src="resolveUploadUrl(form.cover)" :alt="t('editor.cover')" class="series-cover" />
          <label>{{ t('seriesEditor.status') }}<UiSelect class="ui-field" v-model="form.status" :options="statusOptions" /></label>
          <p class="note">{{ t('seriesEditor.visibilityTip') }}</p>
        </section>
        <section class="ui-panel series-panel">
          <h2>{{ t('seriesEditor.order', { count: formatNumber(selected.length), max: MAX_CHAPTERS }) }}</h2>
          <p v-if="!selected.length" class="note">{{ t('seriesEditor.empty') }}</p>
          <ol v-else class="chapter-list">
            <li v-for="(chapter, index) in selected" :key="chapter.id" class="selected-chapter" :data-article-id="chapter.id">
              <div class="chapter-name"><strong>{{ chapter.title }}</strong><span class="note">{{ t(chapter.visible ? 'seriesEditor.visible' : 'seriesEditor.invisible') }}</span></div>
              <div class="chapter-actions">
                <button class="ui-button ui-button--text" type="button" :aria-label="t('seriesEditor.moveUpItem', { title: chapter.title })" :disabled="index === 0" @click="move(index, -1)">{{ t('seriesEditor.moveUp') }}</button>
                <button class="ui-button ui-button--text" type="button" :aria-label="t('seriesEditor.moveDownItem', { title: chapter.title })" :disabled="index === selected.length - 1" @click="move(index, 1)">{{ t('seriesEditor.moveDown') }}</button>
                <button class="ui-button ui-button--text" type="button" :aria-label="t('seriesEditor.removeItem', { title: chapter.title })" @click="selected.splice(index, 1)">{{ t('seriesEditor.remove') }}</button>
              </div>
            </li>
          </ol>
          <h2>{{ t('seriesEditor.addAuthorArticles') }}</h2>
          <div class="candidate-search">
            <label>{{ t('seriesEditor.findArticles') }}<input class="ui-field" v-model="candidateKeyword" type="search" @keydown.enter.prevent="findCandidates" /></label>
            <button class="ui-button" type="button" @click="findCandidates">{{ t('seriesEditor.find') }}</button>
          </div>
          <p v-if="candidateLoading" role="status">{{ t('seriesEditor.finding') }}</p>
          <div v-else-if="candidateError" class="form-error" role="alert">
            <p>{{ candidateError }}</p>
            <button class="ui-button" type="button" @click="loadCandidates">{{ t('seriesEditor.retryFind') }}</button>
          </div>
          <template v-else>
            <p v-if="!candidates?.records.length" class="note">{{ t('seriesEditor.noCandidates') }}</p>
            <div v-for="chapter in candidates?.records || []" :key="chapter.id" class="candidate">
              <div class="chapter-name"><strong>{{ chapter.title }}</strong><span class="note">{{ t(chapter.visible ? 'seriesEditor.visible' : 'seriesEditor.invisible') }}</span></div>
              <button class="ui-button" type="button" :aria-label="t('seriesEditor.addItem', { title: chapter.title })" :disabled="hasChapter(chapter.id) || selected.length >= MAX_CHAPTERS" @click="add(chapter)">
                {{ t(hasChapter(chapter.id) ? 'seriesEditor.added' : 'seriesEditor.add') }}
              </button>
            </div>
            <nav v-if="(candidates?.total ?? 0) > CANDIDATE_SIZE || candidatePage > 1" class="candidate-pager" :aria-label="t('seriesEditor.candidatePagination')">
              <button class="ui-button" type="button" :disabled="candidatePage <= 1" @click="candidatePage--; loadCandidates()">{{ t('seriesEditor.previous') }}</button>
              <span>{{ t('seriesEditor.page', { page: formatNumber(candidatePage) }) }}</span>
              <button class="ui-button" type="button" :disabled="candidatePage * CANDIDATE_SIZE >= (candidates?.total ?? 0)" @click="candidatePage++; loadCandidates()">{{ t('seriesEditor.next') }}</button>
            </nav>
          </template>
        </section>
      </fieldset>
      <p v-if="errorText" role="alert" class="form-error">{{ errorText }}</p>
      <p v-if="saved" role="status">{{ t('seriesEditor.saved') }}</p>
      <div class="series-editor-actions">
        <button class="ui-button ui-button--primary" :disabled="busy || loading" type="submit">
          {{ t(saving ? 'seriesEditor.saving' : 'seriesEditor.save') }}
        </button>
        <button v-if="seriesId" class="ui-button" type="button" :disabled="busy || loading" @click="reload">{{ t('seriesEditor.reload') }}</button>
        <RouterLink v-if="savedStatus === 'PUBLISHED' && savedSlug" class="ui-button ui-button--text" :to="'/series/' + savedSlug">{{ t('seriesEditor.openPublic') }}</RouterLink>
        <button v-if="seriesId" type="button" class="ui-button ui-button--danger" :disabled="busy || loading" @click="remove">{{ t('seriesEditor.delete') }}</button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import UiSelect from '../ui/UiSelect.vue'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { RouterLink, onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { confirmAction } from '../ui/feedback'
import { getManagedSeries, createSeries, updateSeries, deleteSeries, pageSeriesCandidates } from '../api/series'
import { apiErrorMessage } from '../api/errorMessages'
import type { Id, Series, SeriesChapter, SeriesSave } from '../api/types'
import { resolveUploadUrl, uploadImage } from '../api/upload'
import { useSeriesResource } from '../composables/useSeriesResource'
import { SLUG_PATTERN } from '../utils/articleEdit'
import { formatNumber } from '../utils/format'
import { t } from '../i18n'

const MAX_CHAPTERS = 200
const CANDIDATE_SIZE = 10
const route = useRoute()
const router = useRouter()
const seriesId = computed(() => typeof route.params.id === 'string' ? route.params.id : null)
const blank = { title: '', slug: '', description: '', cover: '', status: 'DRAFT' }
const form = reactive({ ...blank })
const selected = ref<SeriesChapter[]>([])
const revision = ref<number | null>(null)
const ownerName = ref('')
const savedStatus = ref('DRAFT')
const savedSlug = ref('')
const loading = ref(false)
const loadError = ref<unknown>(null)
const saving = ref(false)
const uploading = ref(false)
const deleting = ref(false)
const error = ref<{ key: string; failure?: unknown } | null>(null)
const saved = ref(false)
const busy = computed(() => saving.value || uploading.value || deleting.value)
const candidateKeyword = ref('')
const candidatePage = ref(1)
let searchedCandidateKeyword = ''
const {
  data: candidates, loading: candidateLoading, error: candidateError,
  load: fetchCandidates, reset: resetCandidates
} = useSeriesResource(pageSeriesCandidates)
let sequence = 0
let active = true
const snapshot = () => JSON.stringify({ ...form, articleIds: selected.value.map(article => article.id) })
const cleanState = ref(snapshot())
const dirty = computed(() => snapshot() !== cleanState.value)
const errorText = computed(() => error.value ? formatFailure(error.value.failure, error.value.key) : '')

function fail(failure: unknown) {
  const code = failure && typeof failure === 'object' && 'code' in failure ? String(failure.code) : undefined
  error.value = code === '40900'
    ? { key: 'seriesEditor.conflict' }
    : { key: 'seriesEditor.operationFailure', failure }
}

function formatFailure(failure: unknown, fallback: string) {
  const code = failure && typeof failure === 'object' && 'code' in failure ? String(failure.code) : undefined
  return apiErrorMessage(code, failure instanceof Error ? failure.message : undefined, fallback)
}

function fill(data?: Partial<Series>) {
  form.title = data?.title ?? blank.title
  form.slug = data?.slug ?? blank.slug
  form.description = data?.description ?? blank.description
  form.cover = data?.cover ?? blank.cover
  form.status = data?.status ?? blank.status
  selected.value = data?.articles ?? []
  revision.value = data?.revision ?? null
  ownerName.value = data?.ownerName ?? ''
  savedStatus.value = data?.status ?? 'DRAFT'
  savedSlug.value = data?.slug ?? ''
  cleanState.value = snapshot()
}

async function load() {
  const current = ++sequence
  loading.value = true
  loadError.value = null
  error.value = null
  saved.value = false
  fill()
  resetCandidates()
  candidateKeyword.value = ''
  searchedCandidateKeyword = ''
  candidatePage.value = 1
  try {
    if (seriesId.value) {
      const data = await getManagedSeries(seriesId.value)
      if (!active || current !== sequence) return
      fill(data)
    }
    if (active && current === sequence) await loadCandidates()
  } catch (failure) {
    if (active && current === sequence) loadError.value = failure || true
  } finally { if (active && current === sequence) loading.value = false }
}

function loadCandidates() {
  return fetchCandidates({
    ...(seriesId.value ? { seriesId: seriesId.value } : {}),
    keyword: searchedCandidateKeyword, page: candidatePage.value, size: CANDIDATE_SIZE
  })
}

function findCandidates() {
  searchedCandidateKeyword = candidateKeyword.value.trim()
  candidatePage.value = 1
  void loadCandidates()
}

const hasChapter = (id: Id) => selected.value.some(chapter => String(chapter.id) === String(id))
function add(chapter: SeriesChapter) {
  if (!hasChapter(chapter.id) && selected.value.length < MAX_CHAPTERS) selected.value.push(chapter)
}

function move(index: number, direction: -1 | 1) {
  const destination = index + direction
  if (destination < 0 || destination >= selected.value.length) return
  const [chapter] = selected.value.splice(index, 1)
  selected.value.splice(destination, 0, chapter)
}

async function save() {
  if (busy.value || loading.value || loadError.value) return
  error.value = null
  saved.value = false
  if (!form.title.trim()) {
    error.value = { key: 'seriesEditor.titleRequired' }
    return
  }
  const slug = form.slug.trim()
  if (!SLUG_PATTERN.test(slug) || ['manage', 'by-article'].includes(slug)) {
    error.value = { key: 'seriesEditor.slugInvalid' }
    return
  }
  const current = sequence
  const id = seriesId.value
  const payload: SeriesSave = {
    ...form, title: form.title.trim(), slug,
    articleIds: selected.value.map(chapter => chapter.id), ...(id ? { revision: revision.value } : {})
  }
  saving.value = true
  try {
    const data = id ? await updateSeries(id, payload) : await createSeries(payload)
    if (!active || current !== sequence) return
    fill(data)
    saved.value = true
    saving.value = false
    if (!id) {
      await router.replace('/my/series/' + data.id)
      if (active && String(seriesId.value) === String(data.id)) saved.value = true
    }
  } catch (failure) { if (active && current === sequence) fail(failure) }
  finally { if (active && current === sequence) saving.value = false }
}

async function confirmLeave() {
  if (busy.value) return false
  if (!dirty.value) return true
  try {
    await confirmAction(t('seriesEditor.leavePrompt'), t('editor.unsaved'), {
      confirmButtonText: t('editor.discard'), cancelButtonText: t('editor.continue')
    })
    return true
  } catch { return false }
}

async function reload() {
  const current = sequence
  if (await confirmLeave() && active && current === sequence) void load()
}

async function remove() {
  if (busy.value || !seriesId.value) return
  const current = sequence
  const id = seriesId.value
  const expectedRevision = revision.value
  try {
    await confirmAction(t('seriesEditor.deletePrompt'), t('seriesEditor.delete'), {
      type: 'warning', confirmButtonText: t('seriesEditor.delete'), cancelButtonText: t('editor.cancel')
    })
  } catch { return }
  if (!active || current !== sequence || busy.value) return
  deleting.value = true
  error.value = null
  saved.value = false
  try {
    await deleteSeries(id, expectedRevision)
    if (!active || current !== sequence) return
    cleanState.value = snapshot()
    deleting.value = false
    await router.push('/my/series')
  } catch (failure) { if (active && current === sequence) fail(failure) }
  finally { if (active && current === sequence) deleting.value = false }
}

async function uploadCover(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const input = event.target
  const file = input.files?.[0]
  if (!file || busy.value) return
  const current = sequence
  uploading.value = true
  error.value = null
  try {
    const data = await uploadImage(file)
    if (active && current === sequence) form.cover = data.url
  } catch (failure) { if (active && current === sequence) fail(failure) }
  finally {
    if (active && current === sequence) uploading.value = false
    input.value = ''
  }
}

function beforeUnload(event: BeforeUnloadEvent) {
  if (dirty.value || busy.value) { event.preventDefault(); event.returnValue = '' }
}
window.addEventListener('beforeunload', beforeUnload)
onBeforeRouteLeave(confirmLeave)
onBeforeRouteUpdate(confirmLeave)
watch(seriesId, load, { immediate: true })
onBeforeUnmount(() => {
  active = false
  sequence++
  window.removeEventListener('beforeunload', beforeUnload)
})

const statusOptions = computed(() => [
  { value: 'DRAFT', label: t('seriesEditor.hidden') },
  { value: 'PUBLISHED', label: t('editor.public') }
])
</script>

<style scoped lang="less">
.series-editor { width: 100%; max-width: 72rem; min-width: 0; margin-inline: auto; }
.series-editor-heading { margin-block-end: 1.15rem; }
.series-editor-heading h1 { margin: .35rem 0 0; font-size: clamp(1.6rem, 2vw, 2.25rem); }
.series-editor-grid { display: grid; grid-template-columns: minmax(0, 22rem) minmax(0, 1fr); gap: 1rem; border: 0; margin: 0; padding: 0; min-width: 0; }
.series-panel { align-self: start; display: grid; min-width: 0; gap: .9rem; }
.series-panel > label, .candidate-search label { display: grid; gap: .45rem; min-width: 0; }
.series-panel h2 { margin: 0; font-size: 1rem; }
.series-cover { width: 100%; max-height: 12rem; object-fit: cover; border-radius: .5rem; }
.note { margin: 0; color: var(--muted); font-size: .84rem; }
.chapter-list { margin: 0; padding-inline-start: 1.5rem; }
.selected-chapter { padding: .65rem .2rem; }
.chapter-name { min-width: 0; overflow-wrap: anywhere; }
.chapter-name .note { display: block; }
.chapter-actions, .candidate, .candidate-search, .candidate-pager, .series-editor-actions { display: flex; align-items: center; flex-wrap: wrap; gap: .6rem; }
.candidate { justify-content: space-between; padding: .65rem 0; border-block-end: 1px solid var(--border); }
.candidate-search { align-items: flex-end; }
.candidate-search label { flex: 1 1 12rem; }
.candidate-pager { justify-content: space-between; }
.series-editor-actions { margin-top: 1.15rem; }
.form-error { color: var(--danger); }
@media (max-width: 49rem) {
  .series-editor-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
