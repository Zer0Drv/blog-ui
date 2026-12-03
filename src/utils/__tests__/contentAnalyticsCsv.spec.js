import { beforeEach as setUp } from 'vitest'
import { setLocale } from '../../i18n'

setUp(() => setLocale('zh-CN'))

import { expect, it } from 'vitest'
import { contentAnalyticsCsv } from '../contentAnalyticsCsv'

it('导出所有展示区块，保留引号与换行并转义电子表格公式', () => {
  const csv = contentAnalyticsCsv({
    from: '2026-12-01',
    to: '2026-12-02',
    timezone: 'UTC',
    totals: { views: 4, uniqueArticleViews: 3 },
    trend: [{ date: '2026-12-01', views: 4, uniqueArticleViews: 3 }],
    articles: [{ id: 7, title: '  =tool("name",1)\nsecond line', views: 4, uniqueArticleViews: 3 }],
    sources: [{ domain: null, views: 4 }],
    emptySearches: [{ term: '＠Lookup', count: 3 }]
  })
  expect(csv.startsWith('\uFEFF"区块","起始日"')).toBe(true)
  expect(csv).toContain('"合计","2026-12-01","2026-12-02","UTC","","","","4","3",""\r\n')
  expect(csv).toContain('"每日趋势","2026-12-01","2026-12-02","UTC","2026-12-01"')
  expect(csv).toContain(`"'  =tool(""name"",1)\nsecond line"`)
  expect(csv).toContain('"直接或站内访问","4","",""')
  expect(csv).toContain(`"'＠Lookup","","","3"`)
})
