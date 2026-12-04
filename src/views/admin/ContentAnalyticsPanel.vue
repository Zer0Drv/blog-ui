<template><section class="ui-panel analytics-panel"><section aria-labelledby="content-analytics-heading">
      <header class="panel-header">
        <div>
          <h2 id="content-analytics-heading">{{ t('backoffice.analyticsTitle') }}</h2>
          <p>{{ t('backoffice.analyticsIntro') }}</p>
        </div>
        <button class="ui-button" type="button" @click="exportReport" :disabled="!canExport">{{ t('backoffice.analyticsExport') }}</button>
      </header>

      <form class="date-form" @submit.prevent="loadReport">
        <div class="date-field">
          <label for="analytics-from">{{ t('backoffice.dateFrom') }}</label>
          <UiDateField id="analytics-from" v-model="from" range-edge="start" :label="t('backoffice.dateFrom')"
            :min="earliest" :max="to || today" :advance-on-pick="!to" @picked="startPicked" />
        </div>
        <div class="date-field">
          <label for="analytics-to">{{ t('backoffice.dateTo') }}</label>
          <UiDateField id="analytics-to" ref="endPicker" v-model="to" range-edge="end" :label="t('backoffice.dateTo')"
            :min="from || earliest" :max="today" />
        </div>
        <button class="ui-button ui-button--primary" type="submit" :aria-busy="loading" :disabled="loading">{{ t('backoffice.query') }}</button>
      </form>
      <p v-if="loading" role="status" class="load-status">{{ t('backoffice.analyticsLoading') }}</p>
      <p v-if="failed" role="alert" class="load-error">{{ t('backoffice.analyticsError') }}</p>

      <div v-if="report" :aria-busy="loading" class="report">
        <div class="report-summary">
          <p class="range">{{ t('backoffice.analyticsRange', { from: report.from, to: report.to, timezone: report.timezone }) }}</p>
          <dl class="totals">
            <div><dt>{{ t('backoffice.views') }}</dt><dd>{{ number(report.totals.views) }}</dd></div>
            <div><dt>{{ t('backoffice.uniqueReads') }}</dt><dd>{{ number(report.totals.uniqueArticleViews) }}</dd></div>
          </dl>
        </div>

        <div class="trend">
          <div class="section-header">
            <h3>{{ t('backoffice.dailyTrend') }}</h3>
            <div v-if="report.totals.views" class="legend" aria-hidden="true">
              <span class="legend-all">{{ t('backoffice.views') }}</span><span class="legend-unique">{{ t('backoffice.uniqueReads') }}</span>
            </div>
          </div>
          <template v-if="report.totals.views">
            <div class="trend-chart" aria-hidden="true">
              <div class="scale"><span>{{ number(scale) }}</span><span>0</span></div>
              <div class="chart-area">
                <div class="trend-bars">
                  <div v-for="day in report.trend" :key="day.date" class="trend-day"
                    :title="t('backoffice.dayValues', { date: day.date, views: number(day.views), unique: number(day.uniqueArticleViews) })">
                    <div class="bar bar-all" :style="{ height: `${day.views / scale * 100}%` }" />
                    <div class="bar bar-unique" :style="{ height: `${day.uniqueArticleViews / scale * 100}%` }" />
                  </div>
                </div>
                <div class="axis-dates"><span>{{ report.from }}</span><span>{{ report.to }}</span></div>
              </div>
            </div>
            <details class="trend-details">
              <summary>{{ t('backoffice.dailyDetails') }}</summary>
              <div class="table-wrap">
                <table :aria-label="t('backoffice.dailyTable')">
                  <thead><tr><th scope="col">{{ t('backoffice.date') }}</th><th scope="col">{{ t('backoffice.views') }}</th><th scope="col">{{ t('backoffice.uniqueReads') }}</th></tr></thead>
                  <tbody>
                    <tr v-for="day in report.trend" :key="day.date">
                      <th scope="row">{{ day.date }}</th><td>{{ number(day.views) }}</td><td>{{ number(day.uniqueArticleViews) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </details>
          </template>
          <p v-else class="empty">{{ t('backoffice.noViews') }}</p>
        </div>

        <div class="rankings">
          <section aria-labelledby="analytics-articles">
            <h3 id="analytics-articles">{{ t('backoffice.topArticles') }}</h3>
            <div v-if="report.articles.length" class="table-wrap">
              <table aria-labelledby="analytics-articles">
                <thead><tr><th scope="col">{{ t('backoffice.article') }}</th><th scope="col">{{ t('backoffice.views') }}</th><th scope="col">{{ t('backoffice.uniqueReads') }}</th></tr></thead>
                <tbody>
                  <tr v-for="article in report.articles" :key="article.id">
                    <th scope="row"><router-link :to="`/article/${article.id}`">{{ article.title }}</router-link></th>
                    <td>{{ number(article.views) }}</td><td>{{ number(article.uniqueArticleViews) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="empty">{{ t('backoffice.noArticleStats') }}</p>
          </section>

          <section aria-labelledby="analytics-sources">
            <h3 id="analytics-sources">{{ t('backoffice.sourceDomains') }}</h3>
            <div v-if="report.sources.length" class="table-wrap">
              <table aria-labelledby="analytics-sources">
                <thead><tr><th scope="col">{{ t('backoffice.domain') }}</th><th scope="col">{{ t('backoffice.views') }}</th></tr></thead>
                <tbody>
                  <tr v-for="source in report.sources" :key="source.domain ?? '[direct]'">
                    <th scope="row">{{ source.domain ?? t('backoffice.directVisit') }}</th><td>{{ number(source.views) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="empty">{{ t('backoffice.noSourceStats') }}</p>
          </section>

          <section aria-labelledby="analytics-searches">
            <h3 id="analytics-searches">{{ t('backoffice.noResultSearches') }}</h3>
            <p class="section-note">{{ t('backoffice.searchRetention') }}</p>
            <div v-if="report.emptySearches.length" class="table-wrap">
              <table aria-labelledby="analytics-searches">
                <thead><tr><th scope="col">{{ t('backoffice.searchTerm') }}</th><th scope="col">{{ t('backoffice.occurrences') }}</th></tr></thead>
                <tbody>
                  <tr v-for="item in report.emptySearches" :key="item.term">
                    <th scope="row">{{ item.term }}</th><td>{{ number(item.count) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="empty">{{ t('backoffice.noSearchStats') }}</p>
          </section>
        </div>
      </div>
    </section></section></template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import UiDateField from '../../ui/UiDateField.vue'
import { useDateRangeEnd } from '../../composables/useDateRangeEnd'
import { getContentAnalytics } from '../../api/admin'
import type { ContentAnalyticsReport } from '../../api/types'
import { formatNumber as number, t } from '../../i18n'
import { downloadContentAnalyticsCsv } from '../../utils/contentAnalyticsCsv'

const dayMs = 24 * 60 * 60 * 1000
const openedAt = Date.now()
const utcDate = (offset: number) => new Date(openedAt + offset * dayMs).toISOString().slice(0, 10)
const today = utcDate(0)
const earliest = utcDate(-89)
const from = ref(utcDate(-29))
const to = ref(today)
const { endPicker, startPicked } = useDateRangeEnd(() => to.value)
// The report endpoint requires a closed UTC interval within the retention window.
const range = computed(() => ({ from: from.value || earliest, to: to.value || today }))
const report = ref<ContentAnalyticsReport | null>(null)
const loading = ref(false)
const failed = ref(false)
const scale = computed(() => Math.max(1, ...(report.value?.trend.map(day => day.views) ?? [])))
const canExport = computed(() => !loading.value && !failed.value &&
  report.value && report.value.from === range.value.from && report.value.to === range.value.to)

function exportReport() {
  if (canExport.value && report.value) downloadContentAnalyticsCsv(report.value)
}

async function loadReport() {
  if (loading.value) return
  loading.value = true
  failed.value = false
  try {
    report.value = await getContentAnalytics(range.value)
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(loadReport)
</script>

<style scoped lang="less">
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
  color: var(--muted);
  font-size: 0.875rem;
  line-height: 1.5;
}
.panel-header p, .section-note, .empty { margin-top: 5px; }
.date-form { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; margin-top: 16px; }
.date-field { display: flex; align-items: center; gap: 8px; }
.date-form label { font-size: 0.875rem; }
.date-field .ui-date-field { width: 11rem; }
.load-status, .load-error { margin-top: 10px; }
.load-error { color: var(--danger); }
.report { margin-top: 18px; }
.report-summary { padding: 12px 0; border-block: 1px solid var(--border); }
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
.legend-all::before, .bar-all { background: var(--accent); }
.legend-unique::before, .bar-unique { background: repeating-linear-gradient(135deg, var(--success) 0 3px, color-mix(in srgb, var(--success) 70%, var(--surface)) 3px 4px); }
.trend-chart { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px; margin-top: 12px; }
.scale, .axis-dates { display: flex; justify-content: space-between; color: var(--muted); font-size: 0.75rem; }
.scale { flex-direction: column; align-items: flex-end; height: 116px; }
.chart-area { min-width: 0; }
.trend-bars {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: clamp(0.5px, 0.2vw, 3px);
  height: 116px;
  padding-inline: 4px;
  border-bottom: 1px solid var(--muted);
  background: repeating-linear-gradient(to top, var(--border), var(--border) 1px, transparent 1px, transparent 25%);
}
.trend-day { display: flex; align-items: flex-end; justify-content: center; gap: 12%; }
.bar { width: 44%; max-width: 16px; }
.axis-dates { flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.trend-details { margin-top: 10px; }
.trend-details summary { width: fit-content; cursor: pointer; color: var(--accent); font-size: 0.875rem; }
.rankings { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 16px; margin-top: 18px; }
.rankings section { min-width: 0; padding-top: 12px; border-top: 1px solid var(--border); }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; text-align: left; font-size: 0.875rem; }
th, td { padding: 7px 4px; border-bottom: 1px solid var(--border); }
thead th { font-weight: 600; white-space: nowrap; }
tbody th { font-weight: normal; overflow-wrap: anywhere; }
thead th:not(:first-child), td { text-align: right; font-variant-numeric: tabular-nums; }
tbody tr:last-child > * { border-bottom: 0; }
td { white-space: nowrap; }
a { color: var(--accent); }
</style>
