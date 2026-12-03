<template>
  <section v-if="error || memberships?.length" class="series-navigation" :aria-label="t('components.series.label')">
    <h2>{{ t('components.series.title') }}</h2>
    <p v-if="error" class="error" role="alert">{{ t('components.series.unavailable') }} <button type="button" @click="load">{{ t('components.series.retry') }}</button></p>
    <div v-for="series in memberships || []" v-else :key="series.id" class="membership">
      <RouterLink :to="`/series/${series.slug}`">{{ series.title }}</RouterLink><span class="muted"> {{ t('components.series.count', { count: series.articleCount }) }}</span>
      <div class="reading-links">
        <RouterLink v-if="series.previous" :to="articlePath(series.previous)">{{ t('components.series.previous', { title: series.previous.title }) }}</RouterLink><span v-else class="muted">{{ t('components.series.first') }}</span>
        <RouterLink v-if="series.next" :to="articlePath(series.next)">{{ t('components.series.next', { title: series.next.title }) }}</RouterLink><span v-else class="muted">{{ t('components.series.last') }}</span>
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import { watch } from 'vue'
import { RouterLink } from 'vue-router'
import { getArticleSeries } from '../api/series'
import { articlePath } from '../utils/articleLink'
import { useSeriesResource } from '../composables/useSeriesResource'
import { t } from '../i18n'
import type { Id } from '../api/types'
import '../assets/series.less'
const props = defineProps<{ articleId: Id }>()
const { data: memberships, error, load: fetchMemberships } = useSeriesResource(getArticleSeries, [])
const load = () => fetchMemberships(props.articleId)
watch(() => props.articleId, load, { immediate: true })
</script>
