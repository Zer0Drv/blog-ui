<template>
  <div ref="home" class="home" :class="{ 'home--paused': motionPaused }">
    <div class="home-stage-art" aria-hidden="true">
      <CrystalOptics :progress="stageProgress" :paused="motionPaused" :release="release" />
      <CardFlourish :progress="stageProgress" :paused="motionPaused" :release="release" />
      <div class="stage-reading-veil" :style="{ opacity: readingVeil }"></div>
      <div class="finale-reading-veil" :style="{ opacity: release }"></div>
      <HeroParticles :paused="motionPaused" :finale-progress="finaleProgress" />
    </div>
    <button v-if="!prefersReducedMotion" type="button" class="hero-motion-toggle" :aria-label="motionLabel" :title="motionLabel"
      @click="motionPaused = !motionPaused">
      <Play v-if="motionPaused" :size="17" aria-hidden="true" />
      <Pause v-else :size="17" aria-hidden="true" />
    </button>
    <section v-if="showHero" class="hero" aria-labelledby="home-title">
      <div class="hero-inner">
        <div class="hero-copy">
          <p class="hero-kicker">{{ t('public.openingKicker') }}</p>
          <h1 id="home-title" data-stage-ink>{{ t('public.openingLine') }}</h1>
          <p v-if="initialLoading" class="hero-summary" role="status">{{ t('public.loading') }}</p>
          <p v-else class="hero-summary" data-stage-ink>{{ t(prefersReducedMotion || motionPaused ? 'public.openingStill' : 'public.openingChallenge') }}</p>
          <div v-if="featured" class="hero-footer flex flex-wrap items-center gap-4">
            <RouterLink class="hero-link" :to="articlePath(featured)">
              {{ t('public.readArticle') }} <span aria-hidden="true">↗</span>
            </RouterLink>
            <div class="hero-byline"><RouterLink id="featured-title" :to="articlePath(featured)">{{ featured.title }}</RouterLink></div>
          </div>
        </div>
      </div>
      <a v-if="!initialLoading" class="stage-scroll-link" href="#article-index"><span aria-hidden="true">↓</span>{{ t('public.scrollToArticles') }}</a>
    </section>

    <div v-if="!initialLoading" class="home-index" id="article-index">
      <section class="index-main min-w-0" aria-labelledby="articles-heading" :aria-busy="loading">
        <div class="index-tools">
          <div class="index-heading">
            <component :is="showHero ? 'h2' : 'h1'" id="articles-heading" data-stage-ink>{{ t('public.latestArticles') }}</component>
            <form class="quick-search" role="search" :aria-label="t('public.filterArticles')" @submit.prevent="applyQuery">
              <input v-model="keyword" type="search" :placeholder="t('public.searchTitle')" :aria-label="t('public.searchTitle')" @search="clearQueryIfEmpty">
              <button type="submit" class="search-button">{{ t('nav.search') }}</button>
            </form>
          </div>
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

        <div v-if="failed" class="index-state" role="alert">
          <p>{{ t('public.articlesError') }}</p>
          <button type="button" class="filter-button" @click="load">{{ t('public.retry') }}</button>
        </div>
        <div v-else-if="loading" class="index-state" role="status">{{ t('public.loading') }}</div>
        <div v-else-if="!articles.length" class="index-state">{{ t('public.noArticles') }}</div>
        <ul v-else class="article-results">
          <li v-for="article in indexArticles" :key="article.id" data-reading-track>
            <article class="article-row" data-reading-state="arriving" :class="{ 'article-row--with-cover': article.cover }">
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
                  <span class="row-title-text" data-stage-ink>{{ article.title }}</span>
                  <span class="row-title-arrow" aria-hidden="true">↗</span>
                </RouterLink></h3>
                <p v-if="article.summary" class="row-summary" data-stage-ink>{{ article.summary }}</p>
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
    </div>
    <section v-if="featured" class="stage-finale" :class="{ 'stage-finale--open': showFinaleCopy }">
      <div class="finale-frame">
        <GlareHover class="finale-copy" :inert="!showFinaleCopy" :aria-hidden="!showFinaleCopy"
          :style="{ '--finale-details': motionPaused || prefersReducedMotion ? 1 : release }">
          <p class="hero-kicker">{{ t('public.featured') }}</p>
          <h2 id="finale-title" data-stage-ink="finale"><RouterLink :to="articlePath(featured)">{{ featured.title }}</RouterLink></h2>
          <p v-if="heroExcerpt" class="hero-summary" data-stage-ink="finale">{{ heroExcerpt }}</p>
          <div class="hero-footer flex flex-wrap items-center justify-center gap-4">
            <RouterLink class="hero-link" :to="articlePath(featured)">{{ t('public.readArticle') }} <span aria-hidden="true">↗</span></RouterLink>
            <div v-if="byline(featured) || articleDate(featured)" class="hero-byline">
              <span v-if="byline(featured)">{{ byline(featured) }}</span>
              <time v-if="articleDate(featured)" :datetime="articleDate(featured)">{{ formatDate(articleDate(featured)) }}</time>
            </div>
          </div>
        </GlareHover>
        <p v-if="!motionPaused && !prefersReducedMotion && !revealed" class="finale-cue"
          :style="{ opacity: Math.min(1, (mirrorImpactAt - finaleProgress) / .12) }">
          <span class="finale-cue-line" aria-hidden="true"><i :style="{ transform: 'scaleX(' + finaleProgress / mirrorImpactAt + ')' }" /></span>
          {{ t('public.scrollToFracture') }} <span aria-hidden="true">↓</span>
        </p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { Pause, Play } from '@lucide/vue'
import { pageArticles } from '../api/article'
import { articlePath } from '../utils/articleLink'
import { listCategories } from '../api/category'
import { listTags } from '../api/tag'
import type { ArticleSummary, Category, Id, Tag } from '../api/types'
import { resolveUploadUrl } from '../api/upload'
import { useStageSequence } from '../composables/useStageSequence'
import { mirrorImpactAt } from '../ui/motion/mirrorTimeline'
import { useSiteConfig } from '../composables/useSiteConfig'
import { prefersReducedMotion } from '../preferences'
import GlareHover from '../ui/motion/GlareHover.vue'
import CardFlourish from '../ui/motion/CardFlourish.vue'
import CrystalOptics from '../ui/motion/CrystalOptics.vue'
import HeroParticles from '../ui/motion/HeroParticles.vue'
import UiPagination from '../ui/UiPagination.vue'
import { locale, t } from '../i18n'

const { siteDescription } = useSiteConfig()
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
const motionPaused = ref(false)
const motionLabel = computed(() => t(motionPaused.value ? 'public.resumeBannerMotion' : 'public.pauseBannerMotion'))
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
const home = useTemplateRef<HTMLElement>('home')
const hasFinale = computed(() => Boolean(featured.value))
const { progress: stageProgress, finaleProgress, release, revealed, readingVeil } = useStageSequence(home, hasFinale, motionPaused)
const showFinaleCopy = computed(() => revealed.value || motionPaused.value || prefersReducedMotion.value)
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
  --hero-muted: var(--muted);
  --reading-ink: color-mix(in srgb, var(--text) 76%, var(--muted));
  --hero-kicker: var(--accent);
  --hero-marker: var(--metal);
  --hero-action-fill: var(--accent);
  --hero-action-text: var(--accent-contrast);
  --stage-header-height: 73px;
  overflow-wrap: anywhere;
}
.home-stage-art {
  position: fixed;
  inset: 0;
  overflow: hidden;
  z-index: -1;
  pointer-events: none;
  background: var(--background);
}
.home-stage-art > :deep(canvas) { position: absolute; inset: 0; width: 100%; height: 100%; }
.stage-reading-veil {
  position: absolute; inset: 0;
  background: radial-gradient(ellipse at 48% 44%, color-mix(in srgb, var(--background) 70%, transparent), color-mix(in srgb, var(--background) 58%, transparent) 65%, color-mix(in srgb, var(--background) 32%, transparent));
}
.finale-reading-veil {
  position: absolute; inset: 0; opacity: 0;
  background: radial-gradient(ellipse 42% 31% at 50% 46%, color-mix(in srgb, var(--background) 80%, transparent) 0%, color-mix(in srgb, var(--background) 56%, transparent) 52%, transparent 100%);
}
.hero { position: relative; display: grid; align-items: center; min-height: max(520px, calc(100svh - var(--stage-header-height))); }
.hero-inner, .home-index {
  width: min(100%, var(--site-width, 1440px));
  margin-inline: auto;
  padding-inline: var(--site-edge, 24px);
}
.hero-inner { padding-block: clamp(84px, 9vw, 142px); }
.hero-copy { max-width: min(51%, 740px); }
.stage-scroll-link {
  position: absolute; bottom: 20px; left: var(--site-edge, 24px);
  display: inline-flex; gap: 9px; align-items: center; min-height: 38px;
  color: var(--hero-muted); font-size: .85rem; text-decoration: none;
}
.stage-scroll-link span { color: var(--hero-marker); font-size: 1.15rem; }
.stage-scroll-link:hover { color: var(--text); text-decoration: underline; }
.hero-motion-toggle {
  position: fixed; z-index: 9; top: calc(var(--stage-header-height) + 14px); right: var(--site-edge, 24px);
  display: grid; place-items: center; width: 44px; height: 44px;
  border: 1px solid var(--control-border); border-radius: 50%; color: var(--text);
  background: color-mix(in srgb, var(--surface) 84%, transparent); backdrop-filter: blur(8px);
}
.hero-motion-toggle:hover { color: var(--accent); border-color: var(--accent); }
.stage-finale { position: relative; }
.stage-finale::after { content: ''; display: block; height: clamp(760px, 155svh, 1700px); }
.finale-frame {
  position: sticky; top: var(--stage-header-height);
  display: grid; place-items: center;
  min-height: max(360px, calc(100svh - var(--stage-header-height)));
  padding: clamp(50px, 8vh, 108px) var(--site-edge, 24px);
}
.finale-cue {
  position: absolute; inset-inline: 0; bottom: clamp(25px, 7svh, 72px);
  margin: 0; display: flex; gap: .7rem; justify-content: center; align-items: center;
  color: var(--reading-ink); font-size: .85rem;
}
.finale-cue-line {
  display: block; width: 42px; height: 2px; background: color-mix(in srgb, var(--metal) 28%, transparent);
  i { display: block; height: 100%; background: var(--metal); transform-origin: left; }
}
.finale-copy {
  position: relative; isolation: isolate; max-width: 760px; text-align: center; visibility: hidden;
}
.stage-finale--open .finale-copy { visibility: visible; }
.finale-copy :is(.hero-kicker, .hero-footer) { opacity: var(--finale-details, 1); }
.finale-copy:focus-within :is(.hero-kicker, .hero-footer) { opacity: 1; }
.finale-copy h2 { margin: 0; font-weight: 600; font-size: clamp(2.5rem, 5vw, 5rem); line-height: 1.15; text-wrap: balance; }
.finale-copy h2 a { color: var(--text); text-decoration: none; }
.finale-copy h2 a:hover { text-decoration: underline; }
.finale-copy .hero-summary { margin-inline: auto; }
#article-index { scroll-margin-top: calc(var(--stage-header-height) + 8px); }
.hero-kicker {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  margin: 0 0 clamp(14px, 2.5vw, 26px);
  font-size: .82rem;
  font-weight: 700;
  color: var(--hero-kicker);
  letter-spacing: .1em;

  &::before { content: ''; width: 10px; height: 10px; border: 1px solid var(--hero-marker); background: linear-gradient(135deg, var(--hero-marker) 50%, transparent 50%); transform: rotate(45deg); }
}
.hero h1 { max-width: 18ch; margin: 0; font-weight: 600; line-height: 1.13; font-size: clamp(3.1rem, 5.75vw, 5.8rem); letter-spacing: -.035em; text-wrap: balance; }
.hero h1 a { color: inherit; text-decoration: none; }
.hero h1 a:hover { text-decoration: underline; text-decoration-thickness: .045em; text-underline-offset: .13em; }
.hero-summary { max-width: 59ch; margin: 19px 0 0; color: var(--reading-ink); font-size: clamp(.98rem, 1.35vw, 1.16rem); line-height: 1.6; }
.hero-footer { margin-top: 28px; }
.hero-link {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: space-between;
  gap: 27px;
  padding-inline: 18px;
  border: 1px solid var(--hero-action-fill);
  border-radius: 3px;
  box-shadow: inset 0 0 0 2px #6e44341a;
  background: var(--hero-action-fill);
  color: var(--hero-action-text);
  font-weight: 800;
  font-size: .88rem;
  text-decoration: none;

  span { transition: transform 180ms ease-out; }
  &:hover span, &:focus-visible span { transform: translate(3px, -3px); }
}

.hero-byline { display: flex; flex-wrap: wrap; gap: 4px 12px; color: var(--hero-muted); font-size: .88rem; }
.hero-byline a { color: inherit; text-underline-offset: .22em; overflow-wrap: anywhere; }
.home-index {
  padding-block: clamp(64px,12vh,146px) clamp(48px,8vh,94px);
}
.index-tools {
  display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(240px, .8fr);
  align-items: start; gap: clamp(32px, 8vw, 128px);
  margin: 0 4% clamp(60px, 11vh, 126px) 2%;
}
.article-row-copy, .index-heading, .index-filters, .index-pager {
  text-shadow: 0 1px 5px var(--background), 0 0 16px var(--background);
}
.index-heading { display: grid; justify-items: start; gap: clamp(15px, 2.6vh, 28px); }
.index-heading :is(h1, h2) { margin: 0; font-weight: 650; font-size: clamp(1.7rem, 3.55vw, 3.15rem); letter-spacing: -.045em; }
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
.article-results > li {
  --offset: 7%; --measure: 48%; --interval: 13vh;
  width: var(--measure); margin-inline-start: var(--offset); margin-block-end: clamp(56px, var(--interval), 156px);
}
.article-results > [data-reading-track]::after {
  content: ''; display: block; block-size: clamp(120px, 33svh, 380px);
}
.article-results > [data-reading-long]::after { display: none; }
.article-results > li:nth-child(6n + 2) { --offset: 51%; --measure: 44%; --interval: 17vh; }
.article-results > li:nth-child(6n + 3) { --offset: 21%; --measure: 49%; --interval: 10vh; }
.article-results > li:nth-child(6n + 4) { --offset: 43%; --measure: 50%; --interval: 15vh; }
.article-results > li:nth-child(6n + 5) { --offset: 1%; --measure: 45%; --interval: 11vh; }
.article-results > li:nth-child(6n) { --offset: 34%; --measure: 47%; --interval: 16vh; }
.article-row {
  display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0;
  position: sticky; top: var(--reading-seat, 31svh);
  gap: clamp(12px, 2vw, 28px); padding-block-start: 19px;
  &::before {
    content: ''; position: absolute; inset: 0 auto auto 0; height: 1px; width: clamp(56px, 9vw, 125px);
    background: linear-gradient(90deg, var(--metal) 0 15%, color-mix(in srgb, var(--metal) 45%, transparent) 15% 62%, transparent);
    transform-origin: left;
    transform: scaleX(calc(.56 + .44 * var(--reading-presence, 1)));
    opacity: calc(.52 + .48 * var(--reading-presence, 1));
  }
}
[data-reading-long] > .article-row { position: relative; top: auto; }
.article-row:focus-within::before { transform: none; opacity: 1; }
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
.row-summary { margin: 9px 0 0; color: var(--reading-ink); line-height: 1.6; overflow-wrap: anywhere; }
.row-tags, .tag-list { display: flex; flex-wrap: wrap; gap: 6px; }
.row-tags { margin-top: 10px; }
.row-tags .filter-button { min-height: 31px; padding-block: 4px; }
.row-tags .filter-button span { margin-inline-end: 2px; }
.index-pager { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; border-top: 1px solid var(--border); padding-top: 16px; color: var(--muted); font-size: .88rem; }
.index-filters { display: flex; flex-wrap: wrap; align-items: start; gap: 14px 20px; padding-top: 8px; border-top: 1px solid var(--metal); }
.filter-section { flex: 1 1 135px; min-width: 0; }
.filter-heading { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin: 0 0 10px; }
.filter-heading label, .filter-heading h2 { margin: 0; font-weight: 750; font-size: .98rem; }
.index-filters select { width: 100%; }
.text-button { color: var(--accent); font: inherit; font-size: .83rem; background: transparent; border: 0; padding: 3px; text-decoration: underline; cursor: pointer; }
.filter-empty { margin: 0; color: var(--muted); font-size: .88rem; }

@media (max-width: 710px) {
  .stage-reading-veil { background: linear-gradient(100deg, color-mix(in srgb, var(--background) 68%, transparent), color-mix(in srgb, var(--background) 72%, transparent) 68%, color-mix(in srgb, var(--background) 35%, transparent)); }
  .hero { align-items: end; min-height: max(600px, calc(100svh - var(--stage-header-height))); }
  .hero-inner { padding-block: 45svh 76px; }
  .hero-copy { max-width: 100%; }
  .hero h1 { font-size: clamp(2.65rem, 10vw, 4.5rem); }
  .hero-summary { max-width: 43ch; }
  .home-index { padding-inline: var(--site-edge, 18px); padding-block: 70px 54px; }
  .index-tools { grid-template-columns: minmax(0, 1fr); gap: 20px; margin-inline: 0; margin-bottom: 50px; }
  .index-heading { padding-inline-end: 44px; }
  .index-filters { margin-right: 6%; }
  .article-results > li:nth-child(n) { width: 91%; margin-inline-start: 0; margin-block-end: clamp(48px, 10vh, 80px); }
  .article-results > li:nth-child(3n + 2) { width: 85%; margin-inline-start: 15%; }
  .article-results > li:nth-child(3n) { width: 88%; margin-inline-start: 6%; }
  .article-row--with-cover { grid-template-columns: minmax(65px, 26%) minmax(0, 1fr); }
  .index-pager { gap: 8px 13px; }
}
@media (prefers-reduced-motion: reduce) {
  .article-results > [data-reading-track]::after { display: none; }
  .article-results .article-row { position: relative; top: auto; }
  .article-results .article-row::before { transform: none; opacity: 1; }
  .stage-finale::after { display: none; }
  .finale-frame { position: relative; top: auto; min-height: max(360px, 70svh); }
  .hero-link span, .row-cover-link img { transition: none; transform: none !important; }
}
</style>
