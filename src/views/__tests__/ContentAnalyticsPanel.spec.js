import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import ContentAnalyticsPanel from '../admin/ContentAnalyticsPanel.vue'
import { getContentAnalytics } from '../../api/admin'
import { downloadContentAnalyticsCsv } from '../../utils/contentAnalyticsCsv'

vi.mock('../../api/admin', () => ({ getContentAnalytics: vi.fn() }))
vi.mock('../../utils/contentAnalyticsCsv', () => ({ downloadContentAnalyticsCsv: vi.fn() }))

let panel
afterEach(() => {
  panel?.unmount()
  vi.resetAllMocks()
})

it('按 UTC 范围查询并仅导出当前已加载的报表，失败可重试', async () => {
  getContentAnalytics.mockImplementation(async range => ({
    ...range,
    timezone: 'UTC',
    totals: { views: 4, uniqueArticleViews: 3 },
    trend: [{ date: range.from, views: 4, uniqueArticleViews: 3 }],
    articles: [{ id: 7, title: '热门内容', views: 4, uniqueArticleViews: 3 }],
    sources: [{ domain: null, views: 4 }],
    emptySearches: [{ term: '需要的文章', count: 3 }]
  }))
  panel = mount(ContentAnalyticsPanel, {
    global: {
      plugins: [ElementPlus],
      stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
    }
  })
  await flushPromises()

  const from = panel.get('#analytics-from').element.value
  const to = panel.get('#analytics-to').element.value
  const exportButton = panel.findAll('button').find(button => button.text() === '导出 CSV')
  expect(getContentAnalytics).toHaveBeenLastCalledWith({ from, to })
  expect(panel.text()).toContain('UTC')
  expect(panel.get('a[href="/article/7"]').text()).toBe('热门内容')
  expect(panel.text()).toContain('直接或站内访问')
  expect(panel.text()).toContain('需要的文章')
  expect(panel.get('table[aria-label="每日访问明细"]').text()).toContain(from)
  await exportButton.trigger('click')
  expect(downloadContentAnalyticsCsv).toHaveBeenCalledWith(expect.objectContaining({ from, to }))

  await panel.get('#analytics-to').setValue(from)
  expect(exportButton.element.disabled).toBe(true)
  getContentAnalytics.mockRejectedValueOnce(new Error('offline'))
  await panel.get('form').trigger('submit')
  await flushPromises()
  expect(panel.get('[role="alert"]').text()).toContain('请重试')
  expect(exportButton.element.disabled).toBe(true)

  await panel.get('form').trigger('submit')
  await flushPromises()
  expect(getContentAnalytics).toHaveBeenLastCalledWith({ from, to: from })
  expect(panel.find('[role="alert"]').exists()).toBe(false)
  await exportButton.trigger('click')
  expect(downloadContentAnalyticsCsv).toHaveBeenLastCalledWith(expect.objectContaining({ from, to: from }))
})
