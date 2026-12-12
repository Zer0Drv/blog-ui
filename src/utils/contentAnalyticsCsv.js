/**
 * @typedef {{views: number, uniqueArticleViews: number}} Counts
 * @typedef {{from: string, to: string, timezone: string, totals: Counts,
 *   trend: (Counts & {date: string})[], articles: (Counts & {id: string|number, title: string})[],
 *   sources: {domain: string|null, views: number}[], emptySearches: {term: string, count: number}[]}} Report
 */

/** @param {unknown} value */
function csvCell(value) {
  const text = String(value ?? '')
  const safeText = /^[\t\r\n]|^\s*[=+@\-＝＋＠－]/u.test(text) ? `'${text}` : text
  return `"${safeText.replaceAll('"', '""')}"`
}

/** @param {Report} report */
export function contentAnalyticsCsv(report) {
  /** @type {(string|number)[][]} */
  const rows = [['区块', '起始日', '结束日', '时区', '日期', '文章 ID', '项目', '浏览量', '去重阅读', '次数']]
  const range = [report.from, report.to, report.timezone]
  rows.push(['合计', ...range, '', '', '', report.totals.views, report.totals.uniqueArticleViews, ''])
  for (const { date, views, uniqueArticleViews } of report.trend) {
    rows.push(['每日趋势', ...range, date, '', '', views, uniqueArticleViews, ''])
  }
  for (const { id, title, views, uniqueArticleViews } of report.articles) {
    rows.push(['热门文章', ...range, '', id, title, views, uniqueArticleViews, ''])
  }
  for (const { domain, views } of report.sources) {
    rows.push(['来源域名', ...range, '', '', domain ?? '直接或站内访问', views, '', ''])
  }
  for (const { term, count } of report.emptySearches) {
    rows.push(['无结果搜索词', ...range, '', '', term, '', '', count])
  }
  return `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}\r\n`
}

/** @param {Report} report */
export function downloadContentAnalyticsCsv(report) {
  const url = URL.createObjectURL(new Blob([contentAnalyticsCsv(report)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `content-analytics-${report.from}-${report.to}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
