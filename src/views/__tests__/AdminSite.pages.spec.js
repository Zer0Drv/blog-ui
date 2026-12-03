import { beforeEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { notify } from '../../ui/feedback'
import AdminSite from '../admin/AdminSite.vue'
import { getAdminSiteConfig, saveAdminSiteConfig } from '../../api/admin'
import { listAdminPages, notifyPageNavigationChanged } from '../../api/page'
vi.mock('../../api/admin', () => ({ getAdminSiteConfig: vi.fn(), saveAdminSiteConfig: vi.fn() }))
vi.mock('../../api/page', () => ({ listAdminPages: vi.fn(), notifyPageNavigationChanged: vi.fn() }))
beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(notify, 'success').mockImplementation(() => {})
})
it('站点设置保留导航选择、调整顺序后保存 JSON，并通知前台刷新', async () => {
  getAdminSiteConfig.mockResolvedValue({ 'site.page_navigation': '["about","contact"]' })
  listAdminPages.mockResolvedValue({ records: [{ id: 1, slug: 'about', title: '关于', status: 'PUBLISHED' }, { id: 2, slug: 'contact', title: '联系', status: 'DRAFT' }] })
  saveAdminSiteConfig.mockImplementation(values => Promise.resolve(values))
  const wrapper = mount(AdminSite)
  await flushPromises()
  const rows = wrapper.get('.navigation-order').findAll('li')
  expect(rows.map(row => row.find('span').text())).toEqual(['关于', '联系'])
  await rows[0].findAll('button')[1].trigger('click')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(saveAdminSiteConfig).toHaveBeenCalledWith(expect.objectContaining({ 'site.page_navigation': '["contact","about"]' }))
  expect(notifyPageNavigationChanged).toHaveBeenCalledOnce()
  wrapper.unmount()
})
