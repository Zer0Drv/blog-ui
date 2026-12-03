<template>
  <div class="home" :class="{ 'home--loading': initialLoading }">
    <GlareHover v-if="showHero" :key="initialLoading ? 'pending' : 'ready'" class="hero" role="region"
      :aria-labelledby="featured ? 'featured-title' : 'home-title'">
      <div class="hero-media" aria-hidden="true">
        <div class="hero-fallback" aria-hidden="true"></div>
        <img v-if="featured?.cover" :src="resolveUploadUrl(featured.cover)" :key="featured.cover"
          class="hero-cover" alt="" fetchpriority="high" decoding="async">
      </div>
      <div class="hero-inner">
        <div class="hero-copy">
          <p v-if="featured" class="hero-kicker">{{ t('public.featured') }}</p>
          <h1 v-if="featured" id="featured-title"><RouterLink :to="articlePath(featured)">{{ featured.title }}</RouterLink></h1>
          <h1 v-else id="home-title">{{ siteName }}</h1>
          <p v-if="initialLoading" class="hero-summary" role="status">{{ t('public.loading') }}</p>
          <p v-else-if="heroExcerpt" class="hero-summary">{{ heroExcerpt }}</p>
          <div v-if="featured" class="hero-footer flex flex-wrap items-center gap-4">
            <RouterLink class="hero-link" :to="articlePath(featured)">
              {{ t('public.readArticle') }} <span aria-hidden="true">↗</span>
            </RouterLink>
            <div v-if="byline(featured) || articleDate(featured)" class="hero-byline">
              <span v-if="byline(featured)">{{ byline(featured) }}</span>
              <time v-if="articleDate(featured)" :datetime="articleDate(featured)">{{ formatDate(articleDate(featured)) }}</time>
            </div>
          </div>
        </div>
      </div>
    </GlareHover>

    <div v-if="!initialLoading" class="home-index" id="article-index">
      <section class="index-main min-w-0" aria-labelledby="articles-heading" :aria-busy="loading">
        <div class="index-heading">
          <component :is="showHero ? 'h2' : 'h1'" id="articles-heading">{{ t('public.latestArticles') }}</component>
          <form class="quick-search" role="search" :aria-label="t('public.filterArticles')" @submit.prevent="applyQuery">
            <input v-model="keyword" type="search" :placeholder="t('public.searchTitle')" :aria-label="t('public.searchTitle')" @search="clearQueryIfEmpty">
            <button type="submit" class="search-button">{{ t('nav.search') }}</button>
          </form>
        </div>

        <div v-if="failed" class="index-state" role="alert">
          <p>{{ t('public.articlesError') }}</p>
          <button type="button" class="filter-button" @click="load">{{ t('public.retry') }}</button>
        </div>
        <div v-else-if="loading" class="index-state" role="status">{{ t('public.loading') }}</div>
        <div v-else-if="!articles.length" class="index-state">{{ t('public.noArticles') }}</div>
        <ul v-else class="article-results">
          <li v-for="article in indexArticles" :key="article.id">
            <article class="article-row" :class="{ 'article-row--with-cover': article.cover }">
              <RouterLink v-if="article.cover" :to="articlePath(article)" class="row-cover-link"
                tabindex="-1" aria-hidden="true">
                <img :src="resolveUploadUrl(article.cover)" alt="" loading="lazy" decoding="async" width="240" height="164">
              </RouterLink>
              <div class="article-row-copy min-w-0">
                <div class="row-meta">
                  <span v-if="Number(article.isTop) === 1" class="pinned">{{ t('public.pinned') }}</span>
                  <time v-if="articleDate(article)" :datetime="articleDate(article)">{{ formatDate(articleDate(article)) }}</time>
                  <span v-if="byline(article)">{{ byline(article) }}</span>
                </div>
                <h3 class="row-title"><RouterLink :to="articlePath(article)">
                  <span class="row-title-text">{{ article.title }}</span>
                  <span class="row-title-arrow" aria-hidden="true">↗</span>
                </RouterLink></h3>
                <p v-if="article.summary" class="row-summary">{{ article.summary }}</p>
                <ul v-if="article.tags?.length" class="row-tags" :aria-label="t('public.tags')">
                  <li v-for="tag in article.tags" :key="tag.id">
                    <button type="button" class="filter-button" :aria-pressed="tagId === tag.id"
                      @click="onTagFilter(tagId === tag.id ? null : tag.id)">
                      <span aria-hidden="true">#</span>{{ tag.name }}
                    </button>
                  </li>
                </ul>
              </div>
            </article>
          </li>
        </ul>

        <UiPagination v-if="total > 0 && !loading && !failed" v-model:current-page="page" v-model:page-size="size"
          class="index-pager" :total="total" :page-sizes="[10, 20, 50]" show-total
          @current-change="load" @size-change="loadFirstPage" />
      </section>

      <aside class="index-filters" :aria-label="t('public.filterArticles')">
        <div class="filter-section">
          <div class="filter-heading">
            <label for="home-category">{{ t('public.categories') }}</label>
            <button v-if="categoryId != null" type="button" class="text-button" @click="onCategoryFilter(null)">{{ t('public.clear') }}</button>
          </div>
          <select v-if="categoryOptions.length" id="home-category" v-model="categoryId" @change="loadFirstPage">
            <option :value="null">{{ t('public.allCategories') }}</option>
            <option v-for="category in categoryOptions" :key="category.id" :value="category.id">{{ category.label }}</option>
          </select>
          <p v-else class="filter-empty">{{ t('public.noCategories') }}</p>
        </div>
        <div class="filter-section">
          <div class="filter-heading">
            <h2>{{ t('public.tags') }}</h2>
            <button v-if="tagId != null" type="button" class="text-button" @click="onTagFilter(null)">{{ t('public.clear') }}</button>
          </div>
          <ul v-if="tags.length" class="tag-list">
            <li v-for="tag in tags" :key="tag.id">
              <button type="button" class="filter-button" :aria-pressed="tagId === tag.id"
                @click="onTagFilter(tagId === tag.id ? null : tag.id)">{{ tag.name }}</button>
            </li>
          </ul>
          <p v-else class="filter-empty">{{ t('public.noTags') }}</p>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { pageArticles } from '../api/article'
import { articlePath } from '../utils/articleLink'
import { listCategories } from '../api/category'
import { listTags } from '../api/tag'
import type { ArticleSummary, Category, Id, Tag } from '../api/types'
import { resolveUploadUrl } from '../api/upload'
import { useSiteConfig } from '../composables/useSiteConfig'
import GlareHover from '../ui/motion/GlareHover.vue'
import UiPagination from '../ui/UiPagination.vue'
import { locale, t } from '../i18n'

const { siteName, siteDescription } = useSiteConfig()
const articles = ref<ArticleSummary[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const keyword = ref('')
const searchQuery = ref('')
const tagId = ref<Id | null>(null)
const categoryId = ref<Id | null>(null)
const loading = ref(true)
const initialLoading = ref(true)
const failed = ref(false)
const categories = ref<Category[]>([])
const tags = ref<Tag[]>([])
let requestSequence = 0

const hasFilters = computed(() => Boolean(searchQuery.value || tagId.value != null || categoryId.value != null))
const featured = computed(() => {
  if (hasFilters.value || page.value !== 1) return undefined
  const items = articles.value
  return items.find(article => Number(article.isTop) === 1)
    ?? items.find(article => Number(article.isRecommended) === 1)
    ?? items[0]
})
const heroExcerpt = computed(() => {
  const characters = Array.from(featured.value?.summary || siteDescription.value)
  return characters.length > 180 ? characters.slice(0, 180).join('').trimEnd() + '…' : characters.join('')
})
const indexArticles = computed(() => articles.value.filter(article => article !== featured.value))
const showHero = computed(() => Boolean(featured.value || (!hasFilters.value && page.value === 1 && (loading.value || !articles.value.length))))
const categoryOptions = computed(() => flattenCategories(categories.value))

function flattenCategories(nodes: Category[], parent = ''): { id: Id; label: string }[] {
  return nodes.flatMap(node => {
    const label = parent ? parent + ' / ' + node.name : node.name
    return [{ id: node.id, label }, ...flattenCategories(node.children ?? [], label)]
  })
}

async function load() {
  const sequence = ++requestSequence
  loading.value = true
  failed.value = false
  try {
    const data = await pageArticles({
      page: page.value,
      size: size.value,
      keyword: searchQuery.value || undefined,
      tagId: tagId.value ?? undefined,
      categoryId: categoryId.value ?? undefined
    })
    if (sequence !== requestSequence) return
    articles.value = data.records || []
    total.value = Number(data.total) || 0
  } catch {
    if (sequence === requestSequence) failed.value = true
  } finally {
    if (sequence === requestSequence) {
      loading.value = false
      initialLoading.value = false
    }
  }
}

function loadFirstPage() {
  page.value = 1
  void load()
}

function applyQuery() {
  searchQuery.value = keyword.value.trim()
  loadFirstPage()
}

function clearQueryIfEmpty() {
  if (!keyword.value && searchQuery.value) applyQuery()
}

function onTagFilter(id: Id | null) {
  tagId.value = id
  loadFirstPage()
}

function onCategoryFilter(id: Id | null) {
  categoryId.value = id
  loadFirstPage()
}

function byline(article: ArticleSummary) {
  return article.author?.nickname || article.author?.username
}

function articleDate(article: ArticleSummary) {
  return article.publishTime || article.createTime || ''
}

function formatDate(time: string) {
  const date = new Date(time)
  if (Number.isNaN(date.getTime())) return time.replace('T', ' ').slice(0, 16)
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(date)
}

onMounted(() => {
  void load()
  void listCategories().then(data => { categories.value = data || [] }).catch(() => {})
  void listTags().then(data => { tags.value = data || [] }).catch(() => {})
})
</script>

<style scoped lang="less">
.home {
  --hero-text: #f5f5fa;
  --hero-muted: #cfd0df;
  --hero-canvas: #10111e;
  --hero-indigo: #535be6;
  --hero-indigo-shadow: #252c74;
  --hero-teal: #125871;
  --hero-teal-shadow: #122142;
  --hero-slate: #131634;
  --hero-edge: #111728;
  --hero-halo: #9dacff;
  --hero-glint: #c9d6ff;
  --hero-kicker: #d2daff;
  --hero-marker: #b7ceff;
  --hero-action-fill: #c9d8ff;
  --hero-action-text: #15182a;
  --motion-glare-color: #a8c9ff3b;
}

// Keep the footer below the initial frame until the featured title and index arrive together.
.home--loading { min-height: 100svh; }

.hero {
  position: relative;
  isolation: isolate;
  display: grid;
  min-height: clamp(420px, 60svh, 640px);
  align-items: end;
  overflow: hidden;
  background: var(--hero-canvas);
  color: var(--hero-text);
}

.hero-media {
  position: absolute;
  inset: 0;
  z-index: -2;
  overflow: hidden;
  width: 100%;
  height: 100%;
}

.hero-fallback, .hero-cover { position: absolute; inset: 0; width: 100%; height: 100%; }

.hero-fallback {
  background:
    radial-gradient(ellipse at 76% 36%, var(--hero-indigo) 0, var(--hero-indigo-shadow) 14%, transparent 45%),
    radial-gradient(ellipse at 92% 82%, var(--hero-teal) 0, var(--hero-teal-shadow) 24%, transparent 54%),
    linear-gradient(115deg, var(--hero-canvas) 35%, var(--hero-slate) 70%, var(--hero-edge));

  &::before, &::after { position: absolute; content: ''; height: 42vmin; width: 66vmin; border: 1px solid color-mix(in srgb, var(--hero-glint) 53%, transparent); transform: rotate(-27deg) skewX(9deg); border-radius: 49%; inset: 5% -2% auto auto; }
  &::before {
    box-shadow: 0 0 50px color-mix(in srgb, var(--hero-indigo) 40%, transparent),
      inset 0 0 28px color-mix(in srgb, var(--hero-halo) 27%, transparent),
      0 0 0 11px color-mix(in srgb, var(--hero-halo) 15%, transparent),
      0 0 0 32px color-mix(in srgb, var(--hero-halo) 15%, transparent),
      0 0 0 66px color-mix(in srgb, var(--hero-halo) 8%, transparent),
      0 0 0 105px color-mix(in srgb, var(--hero-halo) 5%, transparent);
    background: linear-gradient(130deg, var(--hero-text) 1%, transparent 15% 68%, color-mix(in srgb, var(--hero-glint) 47%, transparent) 100%);
  }
  &::after {
    inset: auto 2% -12% auto;
    height: 57vmin;
    opacity: .45;
    box-shadow: 0 0 0 26px color-mix(in srgb, var(--hero-halo) 20%, transparent),
      0 0 0 66px color-mix(in srgb, var(--hero-halo) 20%, transparent),
      0 0 0 109px color-mix(in srgb, var(--hero-halo) 8%, transparent);
  }
}

.hero-cover { object-fit: cover; object-position: center; }

.hero::after {
  position: absolute;
  z-index: -1;
  inset: 0;
  content: '';
  background: linear-gradient(90deg, var(--hero-canvas) 0%, color-mix(in srgb, var(--hero-canvas) 90%, transparent) 33%, color-mix(in srgb, var(--hero-canvas) 13%, transparent) 78%),
    linear-gradient(0deg, color-mix(in srgb, var(--hero-canvas) 97%, transparent), transparent 68%);
  pointer-events: none;
}

.hero-inner, .home-index {
  width: min(100%, var(--site-width, 1440px));
  margin-inline: auto;
  padding-inline: var(--site-edge, 24px);
  box-sizing: border-box;
}
.hero-inner { position: relative; padding-block: clamp(60px, 8vw, 112px) clamp(40px, 6.2vw, 82px); }
.hero-copy { max-width: 810px; overflow-wrap: anywhere; }
.hero-kicker {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  margin: 0 0 clamp(14px, 2.5vw, 26px);
  font-size: .82rem;
  font-weight: 700;
  color: var(--hero-kicker);
  letter-spacing: .1em;

  &::before { content: ''; width: 13px; height: 13px; background: var(--hero-marker); clip-path: polygon(0 0, 100% 0, 100% 60%, 60% 100%, 0 100%); }
}
.hero h1 { max-width: 17ch; margin: 0; font-weight: 850; line-height: 1; font-size: clamp(3rem, 6.3vw, 6rem); letter-spacing: -.06em; }
.hero h1 a { color: inherit; text-decoration: none; }
.hero h1 a:hover { text-decoration: underline; text-decoration-thickness: .045em; text-underline-offset: .13em; }
.hero-summary { max-width: 59ch; margin: 19px 0 0; color: var(--hero-muted); font-size: clamp(.98rem, 1.35vw, 1.16rem); line-height: 1.6; }
.hero-footer { margin-top: 28px; }
.hero-link {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding-inline: 16px;
  border-radius: 4px;
  background: var(--hero-action-fill);
  color: var(--hero-action-text);
  font-weight: 800;
  font-size: .88rem;
  text-decoration: none;

  span { transition: transform 180ms ease-out; }
  &:hover span, &:focus-visible span { transform: translate(3px, -3px); }
}

.hero-byline { display: flex; flex-wrap: wrap; gap: 4px 12px; color: var(--hero-muted); font-size: .83rem; }
.home-index { display: grid; grid-template-columns: minmax(0, 1fr) minmax(180px, 250px); align-items: start; gap: clamp(20px, 6vw, 90px); margin-top: clamp(34px, 6vw, 88px); }
.index-heading { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 16px; margin-bottom: 12px; }
.index-heading :is(h1, h2) { margin: 0; font-weight: 800; font-size: clamp(1.7rem, 3.55vw, 3.15rem); letter-spacing: -.045em; }
.quick-search {
  display: flex;
  width: min(100%, 292px);
  min-width: 0;
  gap: 6px;

  input { flex: 1; min-width: 0; box-sizing: border-box; }
}
.quick-search input, .index-filters select, .search-button, .filter-button {
  padding: 8px 10px;
  min-height: 38px;
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface);
  font: inherit;
  font-size: .85rem;
}
.search-button, .filter-button { cursor: pointer; }
.quick-search input, .index-filters select { border-color: var(--control-border); }
.search-button:hover, .filter-button:hover, .filter-button[aria-pressed='true'] { color: var(--accent); border-color: var(--accent); }
.filter-button:disabled { cursor: default; opacity: .55; }
.index-state { padding: 22px 0; border-top: 1px solid var(--border); color: var(--muted); }
.article-results, .row-tags, .tag-list { list-style: none; padding: 0; margin: 0; }
.article-row { display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; padding-block: 20px; border-top: 1px solid var(--border); gap: clamp(12px, 3vw, 30px); }
.article-row--with-cover { grid-template-columns: minmax(88px, 31%) minmax(0, 1fr); }
.row-cover-link {
  display: block;
  overflow: hidden;
  align-self: start;
  aspect-ratio: 3 / 2;
  border-radius: 5px;
  background: var(--surface);
  img { width: 100%; height: 100%; object-fit: cover; transition: transform 220ms ease-out; }
}
.article-row:focus-within .row-cover-link img, .article-row:hover .row-cover-link img { transform: scale(1.035); }
.row-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; color: var(--muted); font-size: .82rem; overflow-wrap: anywhere; }
.pinned { color: var(--accent); font-weight: 750; }
.row-title { margin: 7px 0 0; line-height: 1.2; font-size: clamp(1.15rem, 2.5vw, 1.83rem); letter-spacing: -.035em; overflow-wrap: anywhere; }
.row-title a { display: inline-grid; grid-template-columns: minmax(0, 1fr) auto; align-items: baseline; gap: .35em; color: var(--text); text-decoration: none; }
.row-title a:hover { text-decoration: underline; text-decoration-thickness: .045em; text-underline-offset: .15em; }
.row-title-arrow { color: var(--accent); font-size: .67em; }
@media (max-width: 500px) {
  .row-title a { display: inline; }
  .row-title-arrow { display: none; }
}
.row-summary { margin: 9px 0 0; color: var(--muted); line-height: 1.6; overflow-wrap: anywhere; }
.row-tags, .tag-list { display: flex; flex-wrap: wrap; gap: 6px; }
.row-tags { margin-top: 10px; }
.row-tags .filter-button { min-height: 31px; padding-block: 4px; }
.row-tags .filter-button span { margin-inline-end: 2px; }
.index-pager { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; border-top: 1px solid var(--border); padding-top: 16px; color: var(--muted); font-size: .88rem; }
.index-filters { border-top: 1px solid var(--border); margin-top: 11px; }
.filter-section { padding-block: 15px 21px; border-bottom: 1px solid var(--border); }
.filter-heading { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin: 0 0 10px; }
.filter-heading label, .filter-heading h2 { margin: 0; font-weight: 750; font-size: .98rem; }
.index-filters select { width: 100%; }
.text-button { color: var(--accent); font: inherit; font-size: .83rem; background: transparent; border: 0; padding: 3px; text-decoration: underline; cursor: pointer; }
.filter-empty { margin: 0; color: var(--muted); font-size: .88rem; }

@media (max-width: 710px) {
  .hero { min-height: clamp(365px, 56vh, 520px); }
  .hero::after { background: linear-gradient(0deg, var(--hero-canvas) 7%, color-mix(in srgb, var(--hero-canvas) 67%, transparent) 58%, color-mix(in srgb, var(--hero-canvas) 14%, transparent) 100%); }
  .hero h1 { font-size: clamp(2.6rem, 10vw, 4.5rem); line-height: 1.03; }
  .hero-fallback::before { height: 42vmax; width: 49vmax; inset: -12% -20% auto auto; }
  .home-index { grid-template-columns: minmax(0, 1fr); }
  .index-filters { margin-top: 0; }
  .quick-search { width: 100%; }
  .index-pager { gap: 8px 13px; }
}

@media (prefers-reduced-motion: reduce) {
  .hero-link span, .row-cover-link img { transition: none; transform: none !important; }
}
</style>
