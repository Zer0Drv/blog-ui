<template>
  <el-card class="analytics-panel">
    <section aria-labelledby="content-analytics-heading">
      <header class="panel-header">
        <div>
          <h2 id="content-analytics-heading">内容效果</h2>
          <p>按 UTC 日期统计，排除管理员和已识别的机器人。浏览量包含重复刷新，去重阅读按浏览器和文章每日计一次，禁用站点存储时仅在当前页面去重。</p>
        </div>
        <el-button :disabled="!canExport" @click="downloadContentAnalyticsCsv(report)">导出 CSV</el-button>
      </header>

      <form class="date-form" @submit.prevent="loadReport">
        <div class="date-field">
          <label for="analytics-from">起始日期</label>
          <input id="analytics-from" v-model="from" type="date" required :min="earliest" :max="to || today" />
        </div>
        <div class="date-field">
          <label for="analytics-to">结束日期</label>
          <input id="analytics-to" v-model="to" type="date" required :min="from || earliest" :max="today" />
        </div>
        <el-button type="primary" native-type="submit" :loading="loading">查询</el-button>
      </form>
      <p v-if="loading" role="status" class="load-status">正在加载内容统计…</p>
      <p v-if="failed" role="alert" class="load-error">内容统计加载失败，请重试。</p>

      <div v-if="report" :aria-busy="loading" class="report">
        <div class="report-summary">
          <p class="range">{{ report.from }} 至 {{ report.to }} · {{ report.timezone }}</p>
          <dl class="totals">
            <div><dt>浏览量</dt><dd>{{ number(report.totals.views) }}</dd></div>
            <div><dt>去重阅读</dt><dd>{{ number(report.totals.uniqueArticleViews) }}</dd></div>
          </dl>
        </div>

        <div class="trend">
          <div class="section-header">
            <h3>每日访问趋势</h3>
            <div v-if="report.totals.views" class="legend" aria-hidden="true">
              <span class="legend-all">浏览量</span><span class="legend-unique">去重阅读</span>
            </div>
          </div>
          <template v-if="report.totals.views">
            <div class="trend-chart" aria-hidden="true">
              <div class="scale"><span>{{ number(scale) }}</span><span>0</span></div>
              <div class="chart-area">
                <div class="trend-bars">
                  <div v-for="day in report.trend" :key="day.date" class="trend-day"
                    :title="`${day.date}：浏览量 ${number(day.views)}，去重阅读 ${number(day.uniqueArticleViews)}`">
                    <div class="bar bar-all" :style="{ height: `${day.views / scale * 100}%` }" />
                    <div class="bar bar-unique" :style="{ height: `${day.uniqueArticleViews / scale * 100}%` }" />
                  </div>
                </div>
                <div class="axis-dates"><span>{{ report.from }}</span><span>{{ report.to }}</span></div>
              </div>
            </div>
            <details class="trend-details">
              <summary>查看每日明细</summary>
              <div class="table-wrap">
                <table aria-label="每日访问明细">
                  <thead><tr><th scope="col">日期</th><th scope="col">浏览量</th><th scope="col">去重阅读</th></tr></thead>
                  <tbody>
                    <tr v-for="day in report.trend" :key="day.date">
                      <th scope="row">{{ day.date }}</th><td>{{ number(day.views) }}</td><td>{{ number(day.uniqueArticleViews) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </details>
          </template>
          <p v-else class="empty">所选日期内暂无浏览量。</p>
        </div>

        <div class="rankings">
          <section aria-labelledby="analytics-articles">
            <h3 id="analytics-articles">热门文章</h3>
            <div v-if="report.articles.length" class="table-wrap">
              <table aria-labelledby="analytics-articles">
                <thead><tr><th scope="col">文章</th><th scope="col">浏览量</th><th scope="col">去重阅读</th></tr></thead>
                <tbody>
                  <tr v-for="article in report.articles" :key="article.id">
                    <th scope="row"><router-link :to="`/article/${article.id}`">{{ article.title }}</router-link></th>
                    <td>{{ number(article.views) }}</td><td>{{ number(article.uniqueArticleViews) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="empty">暂无文章统计。</p>
          </section>

          <section aria-labelledby="analytics-sources">
            <h3 id="analytics-sources">来源域名</h3>
            <div v-if="report.sources.length" class="table-wrap">
              <table aria-labelledby="analytics-sources">
                <thead><tr><th scope="col">域名</th><th scope="col">浏览量</th></tr></thead>
                <tbody>
                  <tr v-for="source in report.sources" :key="source.domain">
                    <th scope="row">{{ source.domain ?? '直接或站内访问' }}</th><td>{{ number(source.views) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="empty">暂无来源统计。</p>
          </section>

          <section aria-labelledby="analytics-searches">
            <h3 id="analytics-searches">无结果搜索词</h3>
            <p class="section-note">保留近 30 天，显示所选范围内至少出现 3 次的词。</p>
            <div v-if="report.emptySearches.length" class="table-wrap">
              <table aria-labelledby="analytics-searches">
                <thead><tr><th scope="col">搜索词</th><th scope="col">次数</th></tr></thead>
                <tbody>
                  <tr v-for="item in report.emptySearches" :key="item.term">
                    <th scope="row">{{ item.term }}</th><td>{{ number(item.count) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="empty">暂无符合条件的搜索词。</p>
          </section>
        </div>
      </div>
    </section>
  </el-card>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { getContentAnalytics } from '../../api/admin'
import { downloadContentAnalyticsCsv } from '../../utils/contentAnalyticsCsv'

const dayMs = 24 * 60 * 60 * 1000
const openedAt = Date.now()
const utcDate = offset => new Date(openedAt + offset * dayMs).toISOString().slice(0, 10)
const today = utcDate(0)
const earliest = utcDate(-89)
const from = ref(utcDate(-29))
const to = ref(today)
const report = ref(null)
const loading = ref(false)
const failed = ref(false)
const number = new Intl.NumberFormat('zh-CN').format
const scale = computed(() => Math.max(1, ...report.value.trend.map(day => day.views)))
const canExport = computed(() => !loading.value && !failed.value &&
  report.value && report.value.from === from.value && report.value.to === to.value)

async function loadReport() {
  if (loading.value) return
  loading.value = true
  failed.value = false
  try {
    report.value = await getContentAnalytics({ from: from.value, to: to.value })
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(loadReport)
</script>

<style scoped>
.analytics-panel { margin-bottom: 16px; }
.panel-header, .report-summary, .section-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
h2, h3, p, dl, dd { margin: 0; }
h2 { font-size: 1.125rem; }
h3 { font-size: 1rem; }
.panel-header p, .range, .section-note, .empty, .load-status {
  color: var(--el-text-color-regular);
  font-size: 0.875rem;
  line-height: 1.5;
}
.panel-header p, .section-note, .empty { margin-top: 5px; }
.date-form { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; margin-top: 16px; }
.date-field { display: flex; align-items: center; gap: 8px; }
.date-form label { font-size: 0.875rem; }
.date-form input {
  min-height: 32px;
  max-width: 100%;
  padding-inline: 8px;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  font: inherit;
}
.load-status, .load-error { margin-top: 10px; }
.load-error { color: var(--el-color-danger-dark-2); }
.report { margin-top: 18px; }
.report-summary { padding: 12px 0; border-block: 1px solid var(--el-border-color-lighter); }
.totals { display: flex; flex-wrap: wrap; gap: 8px 24px; }
.totals > div { display: flex; align-items: baseline; gap: 8px; }
.totals dt { font-size: 0.875rem; }
.totals dd { font-size: 1.25rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.trend { margin-top: 16px; }
.legend { display: flex; flex-wrap: wrap; gap: 12px; font-size: 0.8125rem; }
.legend span::before {
  display: inline-block;
  width: 0.625rem;
  height: 0.625rem;
  margin-right: 5px;
  border-radius: 2px;
  content: '';
}
.legend-all::before, .bar-all { background: #306ac0; }
.legend-unique::before, .bar-unique { background: repeating-linear-gradient(135deg, #17846b 0 3px, #0d5f51 3px 4px); }
.trend-chart { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px; margin-top: 12px; }
.scale, .axis-dates { display: flex; justify-content: space-between; color: var(--el-text-color-regular); font-size: 0.75rem; }
.scale { flex-direction: column; align-items: flex-end; height: 116px; }
.chart-area { min-width: 0; }
.trend-bars {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: clamp(0.5px, 0.2vw, 3px);
  height: 116px;
  padding-inline: 4px;
  border-bottom: 1px solid var(--el-border-color-dark);
  background: repeating-linear-gradient(to top, var(--el-border-color-lighter), var(--el-border-color-lighter) 1px, transparent 1px, transparent 25%);
}
.trend-day { display: flex; align-items: flex-end; justify-content: center; gap: 12%; }
.bar { width: 44%; max-width: 16px; }
.axis-dates { flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.trend-details { margin-top: 10px; }
.trend-details summary { width: fit-content; cursor: pointer; color: var(--el-color-primary-dark-2); font-size: 0.875rem; }
.rankings { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 16px; margin-top: 18px; }
.rankings section { min-width: 0; padding-top: 12px; border-top: 1px solid var(--el-border-color-lighter); }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; text-align: left; font-size: 0.875rem; }
th, td { padding: 7px 4px; border-bottom: 1px solid var(--el-border-color-lighter); }
thead th { font-weight: 600; white-space: nowrap; }
tbody th { font-weight: normal; overflow-wrap: anywhere; }
thead th:not(:first-child), td { text-align: right; font-variant-numeric: tabular-nums; }
tbody tr:last-child > * { border-bottom: 0; }
td { white-space: nowrap; }
a { color: var(--el-color-primary-dark-2); }
</style>
