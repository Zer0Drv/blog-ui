<template>
  <section class="archives">
    <h1 class="page-title">{{ t('public.archives') }}</h1>
    <p v-if="loading" role="status" class="muted">{{ t('public.loading') }}</p>
    <p v-else-if="!months.length" class="muted">{{ t('public.noArchives') }}</p>
    <div v-else class="archive-months grid gap-8">
      <section v-for="month in months" :key="month.month" class="archive-month">
        <h2 class="month-title">{{ formatMonth(month.month) }} <span>{{ t('public.monthCount', { count: month.count }) }}</span></h2>
        <ul class="month-articles">
          <li v-for="article in month.articles || []" :key="article.id">
            <RouterLink :to="articlePath(article)" class="archive-item">
              <span class="archive-title">{{ article.title }}</span>
              <time v-if="article.publishTime" :datetime="article.publishTime">{{ formatDay(article.publishTime) }}</time>
              <span class="archive-arrow" aria-hidden="true">↗</span>
            </RouterLink>
          </li>
        </ul>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getArchives } from '../api/browse'
import { articlePath } from '../utils/articleLink'
import { locale, t } from '../i18n'

interface ArchiveMonth {
  month: string
  count: number
  articles?: { id: string | number; title: string; slug?: string | null; publishTime?: string | null }[]
}

const months = ref<ArchiveMonth[]>([])
const loading = ref(true)

function formatMonth(month: string) {
  const date = new Date(month + '-01T00:00:00')
  return Number.isNaN(date.getTime()) ? month : new Intl.DateTimeFormat(locale.value, { year: 'numeric', month: 'long' }).format(date)
}

function formatDay(time: string) {
  const date = new Date(time)
  return Number.isNaN(date.getTime()) ? time.slice(0, 10) : new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric' }).format(date)
}

onMounted(async () => {
  try {
    months.value = (await getArchives()) || []
  } catch { /* The request handler reports the error. */ } finally { loading.value = false }
})
</script>

<style scoped lang="less">
.archives { max-width: 1040px; margin-inline: auto; }
.page-title { margin: 0 0 clamp(28px, 5vw, 60px); line-height: 1.05; font-size: clamp(2.6rem, 6vw, 5rem); font-weight: 820; letter-spacing: -.055em; }
.archive-month { display: grid; grid-template-columns: minmax(128px, 215px) minmax(0, 1fr); gap: 10px clamp(15px, 4vw, 42px); border-top: 1px solid var(--border); padding-top: 17px; }
.month-title { margin: 0; font-size: clamp(1.15rem, 2.5vw, 1.8rem); font-weight: 760; letter-spacing: -.025em; }
.month-title span { display: block; margin-top: 5px; color: var(--muted); font-weight: 600; font-size: .81rem; letter-spacing: 0; }
.month-articles { list-style: none; padding: 0; margin: 0; }
.archive-item {
  padding: 10px 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: baseline;
  gap: 10px;
  border-bottom: 1px solid var(--border);
  color: var(--text);
  text-decoration: none;
  &:hover .archive-title { text-decoration: underline; text-underline-offset: 4px; }
  time { color: var(--muted); font-size: .84rem; }
}
.archive-title { font-weight: 680; overflow-wrap: anywhere; }
.archive-arrow { color: var(--accent); }
.muted { color: var(--muted); }
@media (max-width: 610px) { .archive-month { grid-template-columns: minmax(0, 1fr); } }
</style>
