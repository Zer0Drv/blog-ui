<template>
  <section class="search-page">
    <h1>{{ t('nav.searchArticles') }}</h1>
    <p class="intro">{{ t('public.searchIntro') }}</p>
    <form class="search-form" role="search" @submit.prevent="onSearch">
      <label for="search-keyword">{{ t('public.searchKeyword') }}
        <input id="search-keyword" v-model="draft.keyword" type="search" maxlength="200" :placeholder="t('public.searchTitleContent')">
      </label>
      <div class="filters grid gap-3">
        <label for="search-category">{{ t('public.categories') }}
          <UiSelect id="search-category" v-model="draft.categoryId" :options="categoryChoices" />
        </label>
        <label for="search-tag">{{ t('public.tag') }}
          <UiSelect id="search-tag" v-model="draft.tagId" :options="tagChoices" />
        </label>
        <div class="filter-date"><label for="search-from">{{ t('public.searchFrom') }}</label>
          <UiDateField id="search-from" v-model="draft.publishedFrom" range-edge="start" :label="t('public.searchFrom')"
            min="1000-01-01" :max="draft.publishedTo || '9999-12-30'" :advance-on-pick="!draft.publishedTo" @picked="startPicked" />
        </div>
        <div class="filter-date"><label for="search-to">{{ t('public.searchTo') }}</label>
          <UiDateField id="search-to" ref="endPicker" v-model="draft.publishedTo" range-edge="end" :label="t('public.searchTo')"
            :min="draft.publishedFrom || '1000-01-01'" max="9999-12-30" />
        </div>
        <label for="search-sort">{{ t('public.sort') }}
          <UiSelect id="search-sort" v-model="draft.sort" :options="sortChoices" />
        </label>
      </div>
      <p class="date-hint">{{ t('public.searchDateHint') }}</p>
      <p v-if="validationError" class="error" role="alert">{{ t(validationError) }}</p>
      <div class="actions flex flex-wrap gap-2"><button class="primary" type="submit">{{ t('nav.search') }}</button><button type="button" @click="clearSearch">{{ t('public.clearSearch') }}</button></div>
    </form>
    <p v-if="optionsError" class="error" role="alert">{{ t('public.optionsError') }} <button type="button" @click="loadOptions">{{ t('public.retryOptions') }}</button></p>
    <section class="results" :aria-label="t('public.searchResults')" :aria-busy="loading">
      <p v-if="loading" role="status">{{ t('public.searching') }}</p>
      <div v-else-if="error" class="error" role="alert"><p>{{ t(error) }}</p><button type="button" @click="load">{{ t('public.retrySearch') }}</button></div>
      <template v-else-if="!queryError">
        <p class="result-tip" role="status">{{ t(applied.keyword ? 'public.resultsKeyword' : 'public.resultsTotal', { total, keyword: applied.keyword }) }}</p>
        <p v-if="sortNotice" class="sort-notice">{{ sortNotice }}</p>
        <div v-if="!articles.length" class="empty-state">
          <p>{{ t('public.noResults') }}</p>
          <div class="actions flex flex-wrap gap-2">
            <button type="button" @click="focusKeyword">{{ t('public.adjustKeyword') }}</button>
            <button type="button" @click="clearSearch">{{ t('public.clearSearch') }}</button>
          </div>
        </div>
        <article v-for="article in articles" :key="article.id" class="article-card">
          <img v-if="article.cover" :src="resolveUploadUrl(article.cover)" class="cover" alt="" loading="lazy">
          <div class="info min-w-0">
            <h2 class="title"><RouterLink :to="articlePath(article)"><SearchHighlight :text="article.title" :keyword="applied.keyword" :terms="article.highlightTerms ?? undefined" /></RouterLink></h2>
            <p class="summary"><SearchHighlight :text="article.snippet ?? article.summary ?? ''" :keyword="applied.keyword" :terms="article.highlightTerms ?? undefined" /></p>
            <div class="meta">
              <span>{{ article.author?.nickname || article.author?.username }}</span>
              <time v-if="article.publishTime || article.createTime" :datetime="article.publishTime || article.createTime || ''">{{ formatDate(article.publishTime || article.createTime || '') }}</time>
              <span v-for="tag in article.tags || []" :key="tag.id" class="tag">{{ tag.name }}</span>
            </div>
          </div>
        </article>
        <nav v-if="total > size || applied.page > 1" class="pager" :aria-label="t('public.searchPagination')">
          <button type="button" :disabled="applied.page <= 1" @click="changePage(applied.page - 1)">{{ t('public.previous') }}</button>
          <span>{{ t('public.pageCount', { page: applied.page, pages: Math.max(1, Math.ceil(total / size)) }) }}</span>
          <button type="button" :disabled="applied.page * size >= total" @click="changePage(applied.page + 1)">{{ t('public.next') }}</button>
        </nav>
      </template>
    </section>
  </section>
</template>

<script setup lang="ts">
import UiSelect from '../ui/UiSelect.vue'
import UiDateField from '../ui/UiDateField.vue'
import { useDateRangeEnd } from '../composables/useDateRangeEnd'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter, type LocationQuery } from 'vue-router'
import { searchArticles } from '../api/browse'
import { listCategories } from '../api/category'
import { listTags } from '../api/tag'
import type { ArticleSummary, Category, Id, Tag } from '../api/types'
import { articlePath } from '../utils/articleLink'
import { resolveUploadUrl } from '../api/upload'
import SearchHighlight from '../components/SearchHighlight.vue'
import { formatDate, t } from '../i18n'

const route = useRoute()
const router = useRouter()
const size = 10
const sortModes = ['relevance', 'newest', 'oldest'] as const
const queryFields = ['keyword', 'categoryId', 'tagId', 'publishedFrom', 'publishedTo'] as const
type Sort = typeof sortModes[number]
type SearchState = Record<typeof queryFields[number], string> & { sort: Sort; page: number }
const scalar = (value: unknown) => String(Array.isArray(value) ? value[0] ?? '' : value ?? '')
const positiveId = (value: unknown) => /^[1-9]\d*$/.test(scalar(value)) ? scalar(value) : ''
const isSort = (value: string): value is Sort => sortModes.some(sort => sort === value)

function readQuery(query: LocationQuery): SearchState {
  const rawPage = Number(scalar(query.page))
  const sort = scalar(query.sort)
  return {
    keyword: scalar(query.keyword).trim(), categoryId: positiveId(query.categoryId), tagId: positiveId(query.tagId),
    publishedFrom: scalar(query.publishedFrom), publishedTo: scalar(query.publishedTo),
    sort: isSort(sort) ? sort : 'relevance',
    page: Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 100000 ? rawPage : 1
  }
}
function validDate(value: string) {
  const midnight = value + 'T00:00:00Z'
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '1000-01-01' && value <= '9999-12-30' &&
    !Number.isNaN(Date.parse(midnight)) && new Date(midnight).toISOString().slice(0, 10) === value
}
function validate(query: SearchState) {
  if (query.keyword.length > 200) return 'public.keywordTooLong'
  if ([query.publishedFrom, query.publishedTo].some(value => value && !validDate(value))) return 'public.invalidDate'
  if (query.publishedFrom && query.publishedTo && query.publishedFrom > query.publishedTo) return 'public.invalidRange'
  return ''
}
function toQuery(state: SearchState) {
  const query: Record<string, string> = {}
  for (const key of queryFields) if (state[key]) query[key] = state[key]
  if (state.sort !== 'relevance') query.sort = state.sort
  if (state.page > 1) query.page = String(state.page)
  return query
}

const applied = ref(readQuery(route.query))
const draft = ref({ ...applied.value })
const { endPicker, startPicked } = useDateRangeEnd(() => draft.value.publishedTo)
const articles = ref<ArticleSummary[]>([])
const total = ref(0)
const loading = ref(false)
const error = ref('')
const validationError = ref('')
const queryError = ref('')
const searchMode = ref('')
const effectiveSort = ref('')
const categories = ref<{ id: Id; label: string }[]>([])
const tags = ref<Tag[]>([])
const optionsError = ref(false)
let active = true
let requestId = 0
let optionsRequestId = 0

const sortNotice = computed(() => {
  const sort = effectiveSort.value
  if (!isSort(sort)) return ''
  const label = t('public.' + sort)
  return t(searchMode.value === 'LIKE' && applied.value.keyword ? 'public.sortLiteralNotice' : 'public.sortNotice', { sort: label })
})

async function load() {
  const id = ++requestId
  const state = { ...applied.value }
  articles.value = []
  total.value = 0
  error.value = ''
  searchMode.value = ''
  effectiveSort.value = ''
  queryError.value = validate(state)
  validationError.value = queryError.value
  loading.value = !queryError.value
  if (queryError.value) return
  try {
    const data = await searchArticles({ ...toQuery(state), keyword: state.keyword, sort: state.sort, page: state.page, size })
    if (!active || id !== requestId) return
    articles.value = data.records || []
    total.value = Number(data.total) || 0
    searchMode.value = data.searchMode || ''
    effectiveSort.value = data.effectiveSort || ''
  } catch {
    if (!active || id !== requestId) return
    error.value = 'public.searchUnavailable'
  } finally {
    if (active && id === requestId) loading.value = false
  }
}
function navigate(state: SearchState) {
  validationError.value = validate(state)
  if (validationError.value) return
  if (JSON.stringify(state) === JSON.stringify(applied.value)) void load()
  else void router.push({ path: route.path, query: toQuery(state) })
}
function onSearch() { navigate({ ...draft.value, keyword: draft.value.keyword.trim(), page: 1 }) }
function clearSearch() { draft.value = readQuery({}); navigate({ ...draft.value }) }
function changePage(page: number) { navigate({ ...applied.value, page }) }
function focusKeyword() { document.getElementById('search-keyword')?.focus() }
function flattenCategories(nodes: Category[], parent = ''): { id: Id; label: string }[] {
  return nodes.flatMap(node => {
    const label = parent ? parent + ' / ' + node.name : node.name
    return [{ id: node.id, label }, ...flattenCategories(node.children || [], label)]
  })
}
async function loadOptions() {
  const id = ++optionsRequestId
  optionsError.value = false
  const results = await Promise.allSettled([listCategories(), listTags()])
  if (!active || id !== optionsRequestId) return
  if (results[0].status === 'fulfilled') categories.value = flattenCategories(results[0].value || [])
  if (results[1].status === 'fulfilled') tags.value = results[1].value || []
  optionsError.value = results.some(result => result.status === 'rejected')
}
watch(() => route.query, query => {
  applied.value = readQuery(query)
  draft.value = { ...applied.value }
  void load()
}, { immediate: true })
void loadOptions()
onBeforeUnmount(() => { active = false; ++requestId; ++optionsRequestId })

const categoryChoices = computed(() => {
  const choices = categories.value.map(item => ({ value: String(item.id), label: item.label }))
  const current = draft.value.categoryId
  if (current && !choices.some(item => item.value === current)) {
    choices.unshift({ value: current, label: t('public.namedCategory', { id: current }) })
  }
  return [{ value: '', label: t('public.allCategories') }, ...choices]
})
const tagChoices = computed(() => {
  const choices = tags.value.map(item => ({ value: String(item.id), label: item.name }))
  const current = draft.value.tagId
  if (current && !choices.some(item => item.value === current)) {
    choices.unshift({ value: current, label: t('public.namedTag', { id: current }) })
  }
  return [{ value: '', label: t('public.allTags') }, ...choices]
})
const sortChoices = computed(() => sortModes.map(value => ({ value, label: t('public.' + value) })))
</script>

<style scoped lang="less">
.search-page { max-width: 1020px; margin-inline: auto; }
h1 { font-size: clamp(2.4rem, 5.5vw, 4.8rem); font-weight: 820; letter-spacing: -.055em; line-height: 1.05; margin: 0; }
.intro, .date-hint, .result-tip, .sort-notice { color: var(--muted); font-size: .91rem; line-height: 1.6; overflow-wrap: anywhere; }
.intro { margin: 14px 0 24px; }
.search-form { padding: clamp(14px, 3vw, 26px); border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
label { display: flex; flex-direction: column; gap: 8px; font-size: .88rem; font-weight: 650; color: var(--text); min-width: 0; }
.filter-date { display: grid; align-content: start; gap: 8px; min-width: 0; }
input, select, button { font: inherit; }
input, .ui-select { min-width: 0; width: 100%; box-sizing: border-box; padding: 9px 10px; min-height: 40px; color: var(--text); border: 1px solid var(--border); border-radius: 4px; background: var(--background); }
.filters { grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 16px; }
.date-hint { margin: 12px 0; font-size: .81rem; }
button { cursor: pointer; border: 1px solid var(--border); border-radius: 4px; color: var(--text); background: var(--surface); padding: 9px 14px; min-height: 40px; }
button:hover:not(:disabled) { border-color: var(--accent); }
button.primary { color: var(--accent-contrast); background: var(--accent); border-color: var(--accent); }
button:disabled { opacity: .55; cursor: not-allowed; }
.results { margin-top: 28px; }
.error { color: var(--danger); font-size: .91rem; line-height: 1.6; }
.result-tip { margin: 0 0 6px; }
.sort-notice { margin: 0 0 16px; font-size: .82rem; }
.empty-state { padding: 22px 0; color: var(--muted); }
.article-card { display: flex; align-items: flex-start; gap: clamp(10px, 2.5vw, 25px); padding-block: 18px; border-top: 1px solid var(--border); }
.cover { width: clamp(80px, 22vw, 186px); height: auto; aspect-ratio: 1.5; object-fit: cover; border-radius: 4px; flex-shrink: 0; }
.info { overflow-wrap: anywhere; }
.title { margin: 0 0 8px; font-size: clamp(1.12rem, 3vw, 1.5rem); }
.title a { color: var(--text); text-decoration: none; }
.title a:hover { text-decoration: underline; text-underline-offset: 4px; }
.summary { margin: 0 0 10px; color: var(--muted); font-size: .94rem; line-height: 1.6; }
.meta { display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: .81rem; flex-wrap: wrap; }
.tag { padding: 2px 6px; border-radius: 3px; background: var(--surface); color: var(--accent); }
.pager { display: flex; align-items: center; gap: 12px; margin-top: 20px; font-size: .88rem; flex-wrap: wrap; }
@media (max-width: 650px) { .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 360px) { .filters { grid-template-columns: minmax(0, 1fr); } }
</style>
