<template>
  <div ref="home" class="home" :class="{ 'home--paused': motionPaused }">
    <div class="home-stage-art" aria-hidden="true">
      <CrystalOptics :progress="stageProgress" :finale-progress="finaleProgress" :paused="motionPaused" :release="release" />
      <CardFlourish :progress="stageProgress" :finale-progress="finaleProgress" :paused="motionPaused" :release="release" />
      <div class="stage-reading-veil" :style="{ opacity: readingVeil }"></div>
      <div class="finale-reading-veil" :style="{ opacity: release }"></div>
      <HeroParticles :paused="motionPaused" :finale-progress="finaleProgress" />
    </div>
    <button v-if="!prefersReducedMotion" type="button" class="hero-motion-toggle" :aria-label="motionLabel" :title="motionLabel"
      @click="motionPaused = !motionPaused">
      <Play v-if="motionPaused" :size="17" aria-hidden="true" />
      <Pause v-else :size="17" aria-hidden="true" />
    </button>
    <section class="hero" aria-labelledby="home-title">
      <div class="hero-inner">
        <div class="hero-copy">
          <p class="hero-kicker"><MotionText mode="echo" :text="t('public.openingKicker')" :paused="motionPaused" /></p>
          <h1 id="home-title" data-stage-ink>{{ t('public.openingLine') }}</h1>
          <p v-if="initialLoading" class="hero-summary" role="status">{{ t('public.loading') }}</p>
          <p v-else-if="featured" class="hero-summary" data-stage-ink>{{ t(prefersReducedMotion || motionPaused ? 'public.openingStill' : 'public.openingChallenge') }}</p>
          <p v-else-if="siteDescription" class="hero-summary" data-stage-ink>{{ siteDescription }}</p>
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
      <section v-if="!featured || indexArticles.length" class="index-main min-w-0" aria-labelledby="articles-heading" :aria-busy="loading">
        <div class="index-heading">
          <h2 id="articles-heading" data-stage-ink>{{ t('public.latestArticles') }}</h2>
          <RouterLink class="archive-link" to="/archives">{{ t('public.archives') }} <span aria-hidden="true">↗</span></RouterLink>
        </div>

        <div v-if="failed" class="index-state" role="alert">
          <p>{{ t('public.articlesError') }}</p>
          <button type="button" class="retry-link" @click="load">{{ t('public.retry') }}</button>
        </div>
        <div v-else-if="loading" class="index-state" role="status">{{ t('public.loading') }}</div>
        <div v-else-if="!articles.length" class="index-state">{{ t('public.noArticles') }}</div>
        <ul v-else-if="indexArticles.length" class="article-results">
          <li v-for="article in indexArticles" :key="article.id" data-reading-track>
            <article class="article-row" data-reading-state="arriving" :class="{ 'article-row--with-cover': article.cover }">
              <RouterLink v-if="article.cover" :to="articlePath(article)" class="row-cover-link"
                tabindex="-1" aria-hidden="true">
                <img :src="resolveUploadUrl(article.cover)" alt="" loading="lazy" decoding="async" width="240" height="164">
              </RouterLink>
              <div class="article-row-copy min-w-0">
                <div class="row-meta">
                  <span v-if="Number(article.isTop) === 1" class="pinned">{{ t('public.pinned') }}</span>
                  <time v-if="articleDate(article)" :datetime="articleDate(article)">
                    <MotionText mode="decrypt" :text="formatDate(articleDate(article))" :paused="motionPaused" />
                  </time>
                  <span v-if="byline(article)" class="row-author">{{ byline(article) }}</span>
                </div>
                <h3 class="row-title"><RouterLink :to="articlePath(article)">
                  <span class="row-title-text" data-stage-ink>{{ article.title }}</span>
                  <span class="row-title-arrow" aria-hidden="true">↗</span>
                </RouterLink></h3>
                <p v-if="article.summary" class="row-summary" data-stage-ink="excerpt">{{ article.summary }}</p>
              </div>
            </article>
          </li>
        </ul>

      </section>
      <ArticleArcGallery v-if="galleryArticles.length" id="article-deck" :articles="galleryArticles" :paused="motionPaused" />
    </div>
    <section v-if="featured" class="stage-finale" :class="{ 'stage-finale--open': showFinaleCopy }">
      <div class="finale-frame">
        <GlareHover class="finale-copy" :paused="motionPaused" :inert="!showFinaleCopy" :aria-hidden="!showFinaleCopy"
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
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { Pause, Play } from '@lucide/vue'
import { pageArticles } from '../api/article'
import { articlePath } from '../utils/articleLink'
import type { ArticleSummary } from '../api/types'
import { resolveUploadUrl } from '../api/upload'
import { useStageSequence } from '../composables/useStageSequence'
import { mirrorImpactAt } from '../ui/motion/mirrorTimeline'
import { useSiteConfig } from '../composables/useSiteConfig'
import { prefersReducedMotion } from '../preferences'
import GlareHover from '../ui/motion/GlareHover.vue'
import CardFlourish from '../ui/motion/CardFlourish.vue'
import CrystalOptics from '../ui/motion/CrystalOptics.vue'
import HeroParticles from '../ui/motion/HeroParticles.vue'
import ArticleArcGallery from '../ui/motion/ArticleArcGallery.vue'
import MotionText from '../ui/motion/MotionText.vue'
import { locale, t } from '../i18n'

const { siteDescription } = useSiteConfig()
const articles = ref<ArticleSummary[]>([])
const loading = ref(true)
const initialLoading = ref(true)
const motionPaused = ref(false)
const motionLabel = computed(() => t(motionPaused.value ? 'public.resumeBannerMotion' : 'public.pauseBannerMotion'))
const failed = ref(false)
const featured = computed(() => articles.value.find(article => Number(article.isTop) === 1)
  ?? articles.value.find(article => Number(article.isRecommended) === 1)
  ?? articles.value[0])
const otherStories = computed(() => articles.value.filter(article => article !== featured.value))
const indexArticles = computed(() => {
  const others = otherStories.value
  const readingCount = Math.min(4, Math.ceil(others.length / 2))
  const latest = others.filter(article => Number(article.isRecommended) !== 1)
  const recommended = others.filter(article => Number(article.isRecommended) === 1)
  return [...latest, ...recommended].slice(0, readingCount)
})
const galleryArticles = computed(() => {
  const ace = featured.value
  const remaining = otherStories.value.filter(article => !indexArticles.value.includes(article))
  if (!ace) return []
  if (!remaining.length) return otherStories.value.length ? [] : [ace]
  const picks = remaining.filter(article => Number(article.isRecommended) === 1)
  const others = remaining.filter(article => Number(article.isRecommended) !== 1)
  const deck = [ace, ...picks, ...others].slice(0, 8)
  if (deck.length === 2 && indexArticles.value.length >= 2) {
    // A short issue brings its last reading stop into the hand as the third card.
    deck.splice(1, 0, indexArticles.value[indexArticles.value.length - 1])
  }
  return deck
})

const home = useTemplateRef<HTMLElement>('home')
const hasFinale = computed(() => Boolean(featured.value))
const { progress: stageProgress, finaleProgress, release, revealed, readingVeil } = useStageSequence(home, hasFinale, motionPaused)
const showFinaleCopy = computed(() => revealed.value || motionPaused.value || prefersReducedMotion.value)
const heroExcerpt = computed(() => {
  const characters = Array.from(featured.value?.summary || siteDescription.value)
  return characters.length > 180 ? characters.slice(0, 180).join('').trimEnd() + '…' : characters.join('')
})
async function load() {
  loading.value = true
  failed.value = false
  try {
    const page = await pageArticles({ page: 1, size: 16 })
    articles.value = page.records ?? []
  } catch {
    failed.value = true
  } finally {
    loading.value = false
    initialLoading.value = false
  }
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

onMounted(async () => {
  await load()
  if (window.location.hash === '#article-deck') {
    await nextTick()
    home.value?.querySelector('#article-deck')?.scrollIntoView({ block: 'start' })
  }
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
.index-heading {
  display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between;
  gap: 14px 24px; margin: 0 4% clamp(55px, 10vh, 110px) 2%;
}
.index-heading h2 { margin: 0; font-weight: 650; font-size: clamp(1.7rem, 3.55vw, 3.15rem); letter-spacing: -.045em; }
.article-row-copy, .index-heading { text-shadow: 0 1px 5px var(--background), 0 0 16px var(--background); }
.archive-link, .retry-link {
  color: var(--reading-ink); font: inherit; font-size: .89rem; text-underline-offset: .26em;
  padding-block: .55rem; text-decoration: underline; text-decoration-color: var(--metal);
  &:hover, &:focus-visible { color: var(--accent); }
}
.retry-link { background: transparent; border: 0; cursor: pointer; }

.index-state { padding: 22px 0; border-top: 1px solid var(--border); color: var(--muted); }
.article-results { list-style: none; padding: 0; margin: 0; }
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
  --beam-width: clamp(92px, 15vw, 210px);
  --phase: calc(1 - var(--reading-presence, 1));
  --beam-shift: calc(var(--phase) * clamp(-170px, -12vw, -60px));
  &::before {
    content: ''; position: absolute; inset: 0 auto auto 0; height: 1px; width: var(--beam-width); pointer-events: none;
    background: linear-gradient(90deg, transparent, var(--metal) 38%, color-mix(in srgb, var(--text) 68%, var(--metal)) 95%, var(--metal));
    box-shadow: 0 0 7px color-mix(in srgb, var(--metal) 60%, transparent);
    transform-origin: left;
    transform: translateX(var(--beam-shift)) scaleX(calc(.42 + .58 * var(--reading-presence, 1)));
    opacity: calc(.12 + .88 * var(--reading-presence, 1));
  }
  &::after {
    content: ''; pointer-events: none; position: absolute; left: 0; top: -2px; height: 5px; width: 5px;
    transform: translateX(calc(var(--beam-shift) + var(--beam-width) * (.42 + .58 * var(--reading-presence, 1)) - 3px)) rotate(45deg);
    background: var(--metal); box-shadow: 0 0 8px 1px color-mix(in srgb, var(--metal) 70%, transparent);
    opacity: var(--reading-presence, 1);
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
.row-author { transform: translate(calc(var(--phase) * 26px), calc(var(--phase) * -6px)); }
.row-cover-link { transform: translateY(calc(var(--phase) * 16px)); }
.home--paused .article-row, .article-row:focus-within { --reading-presence: 1 !important; }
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

@media (max-width: 710px) {
  .stage-reading-veil { background: linear-gradient(100deg, color-mix(in srgb, var(--background) 68%, transparent), color-mix(in srgb, var(--background) 72%, transparent) 68%, color-mix(in srgb, var(--background) 35%, transparent)); }
  .hero { align-items: end; min-height: max(600px, calc(100svh - var(--stage-header-height))); }
  .hero-inner { padding-block: 45svh 76px; }
  .hero-copy { max-width: 100%; }
  .hero h1 { font-size: clamp(2.65rem, 10vw, 4.5rem); }
  .hero-summary { max-width: 43ch; }
  .home-index { padding-inline: var(--site-edge, 18px); padding-block: 70px 54px; }
  .index-heading { margin-inline: 0; margin-bottom: 48px; }
  .index-heading { padding-inline-end: 44px; }
  .article-results > li:nth-child(n) { width: 91%; margin-inline-start: 0; margin-block-end: clamp(48px, 10vh, 80px); }
  .article-results > li:nth-child(3n + 2) { width: 85%; margin-inline-start: 15%; }
  .article-results > li:nth-child(3n) { width: 88%; margin-inline-start: 6%; }
  .article-row--with-cover { grid-template-columns: minmax(65px, 26%) minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .article-results > [data-reading-track]::after { display: none; }
  .article-results .article-row { position: relative; top: auto; }
  .article-results .article-row { --reading-presence: 1 !important; }
  .stage-finale::after { display: none; }
  .finale-frame { position: relative; top: auto; min-height: max(360px, 70svh); }
  .hero-link span, .row-cover-link img { transition: none; transform: none !important; }
}
</style>
