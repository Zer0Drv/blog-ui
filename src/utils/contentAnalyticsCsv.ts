import { t } from '../i18n'
import type { ContentAnalyticsReport } from '../api/types'

function csvCell(value: string | number | null | undefined) {
  const text = String(value ?? '')
  const safeText = /^[\t\r\n]|^\s*[=+@\-＝＋＠－]/u.test(text) ? `'${text}` : text
  return `"${safeText.replaceAll('"', '""')}"`
}

export function contentAnalyticsCsv(report: ContentAnalyticsReport) {
  const rows: (string | number | null | undefined)[][] = [
    ['section', 'start', 'end', 'timezone', 'date', 'articleId', 'item', 'views', 'uniqueReads', 'count']
      .map(key => t('analyticsCsv.' + key))
  ]
  const range = [report.from, report.to, report.timezone]
  rows.push([t('analyticsCsv.total'), ...range, '', '', '', report.totals.views, report.totals.uniqueArticleViews, ''])
  for (const { date, views, uniqueArticleViews } of report.trend) {
    rows.push([t('analyticsCsv.trend'), ...range, date, '', '', views, uniqueArticleViews, ''])
  }
  for (const { id, title, views, uniqueArticleViews } of report.articles) {
    rows.push([t('analyticsCsv.top'), ...range, '', id, title, views, uniqueArticleViews, ''])
  }
  for (const { domain, views } of report.sources) {
    rows.push([t('analyticsCsv.domain'), ...range, '', '', domain ?? t('analyticsCsv.direct'), views, '', ''])
  }
  for (const { term, count } of report.emptySearches) {
    rows.push([t('analyticsCsv.emptySearches'), ...range, '', '', term, '', '', count])
  }
  return `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}\r\n`
}

export function downloadContentAnalyticsCsv(report: ContentAnalyticsReport) {
  const url = URL.createObjectURL(new Blob([contentAnalyticsCsv(report)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `content-analytics-${report.from}-${report.to}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
