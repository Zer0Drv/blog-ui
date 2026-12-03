<template>
  <section class="series-page">
    <RouterLink to="/series" class="all-series"><span aria-hidden="true">←</span> {{ t('public.seriesAll') }}</RouterLink>
    <p v-if="loading" role="status">{{ t('public.seriesLoading') }}</p>
    <div v-else-if="error" role="alert" class="error">{{ t('public.seriesMissing') }} <button @click="load">{{ t('public.retry') }}</button></div>
    <article v-else-if="series" class="series-detail">
      <header>
        <h1>{{ series.title }}</h1>
        <p class="muted">{{ series.ownerName }} · {{ t('public.seriesCount', { count: series.articleCount ?? 0 }) }}</p>
        <img v-if="series.cover" :src="resolveUploadUrl(series.cover)" alt="" class="series-cover">
        <p v-if="series.description" class="description">{{ series.description }}</p>
      </header>
      <h2>{{ t('public.seriesChapters') }}</h2>
      <ol v-if="series.articles?.length" class="chapter-list">
        <li v-for="chapter in series.articles" :key="chapter.id"><RouterLink :to="articlePath(chapter)">{{ chapter.title }}</RouterLink></li>
      </ol>
      <p v-else class="muted">{{ t('public.seriesNoChapters') }}</p>
    </article>
  </section>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { getSeries } from '../api/series'
import { resolveUploadUrl } from '../api/upload'
import { articlePath } from '../utils/articleLink'
import { useDocumentTitle } from '../composables/useDocumentTitle'
import { useSeriesResource } from '../composables/useSeriesResource'
import { t } from '../i18n'
import '../assets/series.less'

const route = useRoute()
const { setTitle } = useDocumentTitle()
const { data: series, loading, error, load: fetchSeries } = useSeriesResource(getSeries)

async function load() {
  setTitle(t('nav.series'))
  const param = route.params.slug
  const slug = Array.isArray(param) ? param[0] : param
  if (!slug) return
  const value = await fetchSeries(slug)
  if (value) setTitle(value.title)
}
watch(() => route.params.slug, load, { immediate: true })
</script>

<style scoped lang="less">
.all-series { display: inline-block; font-size: .9rem; margin-bottom: 14px; }
.series-detail header { border-bottom: 1px solid var(--border); padding-bottom: 16px; }
.series-detail h2 { margin-top: 30px; }
.series-detail .series-cover { width: 100%; max-height: none; aspect-ratio: 16/8; }
.series-detail .chapter-list li { border-bottom: 1px solid var(--border); padding-block: 9px; }
</style>
