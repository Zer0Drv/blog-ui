<template>
  <section class="series-page series-directory">
    <h1>{{ management ? t('nav.mySeries') : t('public.seriesTitle') }}</h1>
    <p class="muted">{{ management ? t('public.seriesManageIntro') : t('public.seriesIntro') }}</p>
    <div v-if="management" class="actions">
      <RouterLink to="/my/series/new">{{ t('public.seriesNew') }}</RouterLink>
      <label v-if="isAdmin" class="inline-label">
        <input type="checkbox" :checked="all" @change="changeScope">
        {{ t('public.seriesManageAll') }}
      </label>
    </div>
    <p v-if="loading" role="status">{{ t('public.seriesLoading') }}</p>
    <div v-else-if="error" role="alert" class="error">
      {{ error }} <button @click="load">{{ t('public.retry') }}</button>
    </div>
    <template v-else>
      <p v-if="!data?.records?.length" class="muted">{{ management ? t('public.seriesMineEmpty') : t('public.seriesEmpty') }}</p>
      <ul v-else class="series-list grid gap-4">
        <li v-for="series in data.records" :key="series.id">
          <article class="series-card">
            <img v-if="series.cover" :src="resolveUploadUrl(series.cover)" alt="" class="series-cover" loading="lazy">
            <h2><RouterLink :to="management ? '/my/series/' + series.id : '/series/' + series.slug">{{ series.title }}</RouterLink></h2>
            <p v-if="series.description" class="description">{{ series.description }}</p>
            <p class="muted">
              {{ series.ownerName }} · {{ t(management ? 'public.monthCount' : 'public.seriesCount', { count: series.articleCount ?? 0 }) }}
              <span v-if="management"> · {{ t(series.status === 'PUBLISHED' ? 'public.published' : 'public.draft') }}</span>
            </p>
            <div v-if="management" class="actions">
              <RouterLink :to="'/my/series/' + series.id">{{ t('public.seriesEdit') }}</RouterLink>
              <RouterLink v-if="series.status === 'PUBLISHED'" :to="'/series/' + series.slug">{{ t('public.seriesPreview') }}</RouterLink>
            </div>
          </article>
        </li>
      </ul>
      <nav v-if="(data?.total ?? 0) > size || page > 1" class="pager" :aria-label="t('public.seriesPagination')">
        <button :disabled="page <= 1" @click="changePage(page - 1)">{{ t('public.previous') }}</button>
        <span>{{ t('public.pageNumber', { page }) }}</span>
        <button :disabled="page * size >= Number(data?.total || 0)" @click="changePage(page + 1)">{{ t('public.next') }}</button>
      </nav>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { pageSeries, pageManagedSeries } from '../api/series'
import type { PageParams } from '../api/types'
import { resolveUploadUrl } from '../api/upload'
import { useCurrentUser } from '../composables/useCurrentUser'
import { useSeriesResource } from '../composables/useSeriesResource'
import { t } from '../i18n'
import '../assets/series.less'

const props = defineProps<{ management?: boolean }>()
const route = useRoute()
const router = useRouter()
const { isAdmin } = useCurrentUser()
const size = 12
const page = computed(() => /^\d+$/.test(String(route.query.page)) ? Math.max(1, Math.min(100000, Number(route.query.page))) : 1)
const all = computed(() => props.management && isAdmin.value && route.query.all === 'true')
const { data, loading, error, load: fetchPage } = useSeriesResource((params: PageParams) => props.management ? pageManagedSeries(params) : pageSeries(params))
const load = () => fetchPage({ page: page.value, size, ...(props.management ? { all: all.value } : {}) })

function changePage(value: number) {
  void router.push({ query: { ...(all.value ? { all: 'true' } : {}), ...(value > 1 ? { page: String(value) } : {}) } })
}
function changeScope(event: Event) {
  const checkbox = event.currentTarget as HTMLInputElement
  void router.push({ query: checkbox.checked ? { all: 'true' } : {} })
}
watch(() => [page.value, all.value], load, { immediate: true })
</script>

<style scoped lang="less">
.series-list { padding: 0; margin: 26px 0; list-style: none; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.series-list .series-card { height: 100%; margin: 0; box-sizing: border-box; }
.series-list .series-cover { width: 100%; max-height: none; aspect-ratio: 16 / 8; margin: 0 0 14px; }
.series-list h2 a { color: var(--text); }
@media (max-width: 680px) { .series-list { grid-template-columns: minmax(0, 1fr); } }
</style>
