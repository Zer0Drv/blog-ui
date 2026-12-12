import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import CommentSection from '../CommentSection.vue'
import { listComments, listReplies } from '../../api/comment'

vi.mock('vue-router', () => ({ useRouter: () => ({}) }))
vi.mock('../../api/comment', () => ({ listComments: vi.fn(), listReplies: vi.fn() }))

let view
async function open(anchor) {
  view = mount(CommentSection, {
    props: { articleId: 10, anchor },
    global: { plugins: [createPinia(), ElementPlus] },
    attachTo: document.body
  })
  await flushPromises()
}
afterEach(() => {
  view.unmount()
  vi.resetAllMocks()
})

it('按通知定位不同分页的楼中楼，随后切换到主评论', async () => {
  listComments.mockResolvedValueOnce({ records: [{ id: 1 }], total: 11 })
    .mockResolvedValueOnce({ records: [{ id: 2, replyCount: 11 }], total: 11 })
  listReplies.mockResolvedValueOnce({ records: [{ id: 4 }], total: 11 })
    .mockResolvedValueOnce({ records: [{ id: 42 }], total: 11 })
  await open('#comment-42')
  expect(listReplies).toHaveBeenLastCalledWith(2, 2, 10)
  expect(view.get('.targeted').attributes('id')).toBe('comment-42')
  expect(document.activeElement.id).toBe('comment-42')
  await view.setProps({ anchor: '#comment-2' })
  await flushPromises()
  expect(document.activeElement.id).toBe('comment-2')
})

it('一批十次查询，可继续查找直至最后一页', async () => {
  listComments.mockImplementation((article, sort, page) => ({ records: [{ id: page }], total: 120 }))
  await open('#comment-12')
  expect(listComments).toHaveBeenCalledTimes(11)
  await view.get('.anchor-progress button').trigger('click')
  await flushPromises()
  expect(document.activeElement.id).toBe('comment-12')
  expect(listComments).toHaveBeenCalledTimes(12)
})

it('取消后迟到的结果不覆盖当前页', async () => {
  const pending = Promise.withResolvers()
  listComments.mockResolvedValueOnce({ records: [{ id: 1 }], total: 11 }).mockReturnValueOnce(pending.promise)
  await open('#comment-2')
  await view.get('.anchor-progress button').trigger('click')
  pending.resolve({ records: [{ id: 2 }] })
  await flushPromises()
  expect(view.find('#comment-1').exists()).toBe(true)
  expect(view.find('.targeted').exists()).toBe(false)
})
