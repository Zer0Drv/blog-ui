import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox, ElOption, ElSelect } from 'element-plus'
import MyArticlesView from '../MyArticlesView.vue'
import AdminComments from '../admin/AdminComments.vue'
import { pageMyArticles, restoreArticle, forceDeleteArticle } from '../../api/article'
import { pageAdminComments, approveComment, rejectComment, restoreComment, forceDeleteComment } from '../../api/admin'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('../../api/article', () => ({
  pageMyArticles: vi.fn(), restoreArticle: vi.fn(), forceDeleteArticle: vi.fn(), importArticle: vi.fn()
}))
vi.mock('../../api/admin', () => ({
  pageAdminComments: vi.fn(), approveComment: vi.fn(), rejectComment: vi.fn(),
  restoreComment: vi.fn(), forceDeleteComment: vi.fn()
}))

let wrapper
beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm')
  vi.spyOn(ElMessage, 'success').mockImplementation(() => {})
})

afterEach(() => {
  wrapper.unmount()
  vi.restoreAllMocks()
})

async function filter(label) {
  const select = wrapper.findComponent(ElSelect)
  const option = select.findAllComponents(ElOption).find(item => item.props('label') === label)
  await option.trigger('click')
  await flushPromises()
}

async function action(label, api) {
  const button = wrapper.findAll('tbody button').find(item => item.text() === label)
  await button.trigger('click')
  await flushPromises()
  expect(api).toHaveBeenCalledWith(42)
}

it('我的文章的回收站按筛选结果展示恢复和彻底删除，忽略迟到的旧列表', async () => {
  const initial = Promise.withResolvers()
  pageMyArticles.mockReturnValueOnce(initial.promise).mockResolvedValue({
    records: [{ id: 42, title: '已删', status: 'PUBLISHED', publishTime: '2099-11-01' }], total: 1
  })
  wrapper = mount(MyArticlesView, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  await filter('回收站')
  expect(pageMyArticles).toHaveBeenLastCalledWith({ page: 1, size: 10, status: 'TRASH' })
  initial.resolve({ records: [{ id: 1, status: 'DRAFT' }], total: 1 })
  await flushPromises()
  expect(wrapper.get('tbody').text()).toContain('回收站')
  expect(wrapper.get('tbody').text()).not.toMatch(/定时中|编辑|下架/)
  await action('恢复', restoreArticle)
  await action('彻底删除', forceDeleteArticle)
})

it('评论治理可筛选待审核和回收站，已删的待审评论不再展示审核操作', async () => {
  pageAdminComments.mockResolvedValue({ records: [{ id: 42, status: 'PENDING' }], total: 1 })
  wrapper = mount(AdminComments, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  await filter('待审核')
  expect(pageAdminComments).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'PENDING' }))
  await action('通过', approveComment)
  await action('拒绝', rejectComment)
  await filter('回收站')
  expect(pageAdminComments).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'TRASH' }))
  expect(wrapper.get('tbody').text()).toContain('已删除')
  expect(wrapper.get('tbody').text()).not.toMatch(/通过|拒绝/)
  await action('恢复', restoreComment)
  await action('彻底删除', forceDeleteComment)
})
