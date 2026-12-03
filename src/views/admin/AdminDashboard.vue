<template>
  <div class="dashboard">
    <header class="dashboard-heading"><h1>{{ t('nav.dashboard') }}</h1></header>

    <section class="overview" :aria-label="t('nav.overview')" :aria-busy="overviewLoading">
      <p v-if="overviewLoading" class="ui-empty" role="status">{{ t('common.loading') }}</p>
      <dl v-else-if="overview" class="metrics grid gap-3">
        <div v-for="metric in metrics" :key="metric.key" class="metric ui-panel">
          <dt>{{ t(metric.label) }}</dt>
          <dd>{{ formatNumber(Number(overview[metric.key]) || 0) }}</dd>
        </div>
      </dl>
    </section>

    <ContentAnalyticsPanel />

    <div class="recent-grid grid gap-3" :aria-busy="recentLoading">
      <section class="ui-panel recent" aria-labelledby="recent-users">
        <h2 id="recent-users">{{ t('backoffice.latestUsers') }}</h2>
        <p v-if="!recent.latestUsers.length" class="ui-empty">{{ t(recentLoading ? 'common.loading' : 'common.empty') }}</p>
        <ul v-else>
          <li v-for="user in recent.latestUsers" :key="user.id">
            <RouterLink :to="'/users/' + user.id">{{ user.nickname || user.username }}</RouterLink>
            <span v-if="user.nickname && user.nickname !== user.username">{{ user.username }}</span>
            <time v-if="user.createTime" :datetime="user.createTime">{{ shortDate(user.createTime) }}</time>
          </li>
        </ul>
      </section>
      <section class="ui-panel recent" aria-labelledby="recent-articles">
        <h2 id="recent-articles">{{ t('backoffice.latestArticles') }}</h2>
        <p v-if="!recent.latestArticles.length" class="ui-empty">{{ t(recentLoading ? 'common.loading' : 'common.empty') }}</p>
        <ul v-else>
          <li v-for="article in recent.latestArticles" :key="article.id">
            <RouterLink :to="'/article/' + article.id">{{ article.title }}</RouterLink>
            <span v-if="articleAuthor(article)">{{ articleAuthor(article) }}</span>
            <time v-if="article.publishTime" :datetime="article.publishTime">{{ shortDate(article.publishTime) }}</time>
          </li>
        </ul>
      </section>
      <section class="ui-panel recent" aria-labelledby="recent-comments">
        <h2 id="recent-comments">{{ t('backoffice.latestComments') }}</h2>
        <p v-if="!recent.latestComments.length" class="ui-empty">{{ t(recentLoading ? 'common.loading' : 'common.empty') }}</p>
        <ul v-else>
          <li v-for="comment in recent.latestComments" :key="comment.id">
            <p>{{ comment.content }}</p>
            <span v-if="comment.username">{{ comment.username }}</span>
            <time v-if="comment.createTime" :datetime="comment.createTime">{{ shortDate(comment.createTime) }}</time>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { formatDate, formatNumber, t } from '../../i18n'
import { getStatsOverview, getStatsRecent } from '../../api/admin'
import type { ArticleSummary } from '../../api/types'
import ContentAnalyticsPanel from './ContentAnalyticsPanel.vue'

const metrics = [
  { key: 'userCount', label: 'backoffice.userCount' },
  { key: 'articleCount', label: 'backoffice.articleCount' },
  { key: 'commentCount', label: 'backoffice.commentCount' },
  { key: 'totalViews', label: 'backoffice.totalViews' },
  { key: 'todayNewUsers', label: 'backoffice.newUsers' },
  { key: 'todayNewArticles', label: 'backoffice.newArticles' },
  { key: 'todayNewComments', label: 'backoffice.newComments' }
]
const overview = ref<Record<string, number> | null>(null)
const recent = ref<Awaited<ReturnType<typeof getStatsRecent>>>({ latestUsers: [], latestArticles: [], latestComments: [] })
const overviewLoading = ref(true)
const recentLoading = ref(true)

function shortDate(date: string) {
  return formatDate(date, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
function articleAuthor(article: ArticleSummary) {
  if ('authorNickname' in article && typeof article.authorNickname === 'string') return article.authorNickname
  return article.author?.nickname || article.author?.username
}

async function loadOverview() {
  try { overview.value = (await getStatsOverview()) || {} }
  catch { /* The request handler reports the error. */ }
  finally { overviewLoading.value = false }
}
async function loadRecent() {
  try {
    const data = await getStatsRecent()
    recent.value = {
      latestUsers: data?.latestUsers || [],
      latestArticles: data?.latestArticles || [],
      latestComments: data?.latestComments || []
    }
  } catch { /* The request handler reports the error. */ } finally { recentLoading.value = false }
}

onMounted(() => {
  void loadOverview()
  void loadRecent()
})
</script>

<style scoped lang="less">
.dashboard-heading h1 { margin: 0 0 18px; font-size: clamp(2rem, 4.6vw, 3.45rem); font-weight: 820; letter-spacing: -.05em; line-height: 1.05; }
.metrics { grid-template-columns: repeat(auto-fit, minmax(min(100%, 132px), 1fr)); padding: 0; margin: 0 0 14px; }
.metric { border-top: 2px solid var(--accent); }
.metric dt { color: var(--muted); font-size: .82rem; line-height: 1.4; }
.metric dd { margin: 5px 0 0; font-size: clamp(1.28rem, 3.8vw, 2.1rem); line-height: 1.08; font-weight: 760; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.recent-grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 218px), 1fr)); }
.recent h2 { font-size: 1.12rem; margin: 0 0 8px; }
.recent ul { margin: 0; padding: 0; list-style: none; overflow-wrap: anywhere; }
.recent li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 9px; padding-block: 10px; border-top: 1px solid var(--border); }
.recent li p, .recent li a { flex: 0 0 100%; margin: 0; }
.recent li span, .recent time { color: var(--muted); font-size: .81rem; }
</style>
