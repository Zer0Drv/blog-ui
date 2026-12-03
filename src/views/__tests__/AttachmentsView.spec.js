import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { moveAttachment, pageAttachmentGroups, pageAttachments } from '../../api/attachment'
import { setLocale } from '../../i18n'
import UiDropdown from '../../ui/UiDropdown.vue'
import AttachmentsView from '../AttachmentsView.vue'

vi.mock('../../api/attachment', () => ({
  createAttachmentGroup: vi.fn(),
  deleteAttachment: vi.fn(),
  deleteAttachmentGroup: vi.fn(),
  moveAttachment: vi.fn(),
  pageAttachmentGroups: vi.fn(),
  pageAttachments: vi.fn(),
  renameAttachmentGroup: vi.fn()
}))

const attachment = (id, filename) => ({ id, filename, url: '/uploads/' + filename })
const page = (...records) => ({ records, total: records.length, page: 1, size: 24 })
let wrapper

beforeEach(() => {
  vi.resetAllMocks()
  setLocale('zh-CN')
  pageAttachmentGroups.mockResolvedValue([{ id: 13, name: '随笔', count: 1 }])
  pageAttachments.mockResolvedValue(page(attachment(1, 'photo.png')))
  moveAttachment.mockResolvedValue(undefined)
})

afterEach(() => wrapper?.unmount())

it('分组菜单将未分组值作为 null 提交、普通分组按原 ID 提交', async () => {
  wrapper = mount(AttachmentsView, { attachTo: document.body })
  await flushPromises()

  const move = wrapper.findAllComponents(UiDropdown).at(-1)
  expect(move.props('options')).toEqual([
    { label: '未分组', value: null },
    { label: '随笔', value: 13 }
  ])
  move.vm.$emit('select', null)
  await flushPromises()
  expect(moveAttachment).toHaveBeenLastCalledWith(1, null)

  wrapper.findAllComponents(UiDropdown).at(-1).vm.$emit('select', 13)
  await flushPromises()
  expect(moveAttachment).toHaveBeenLastCalledWith(1, 13)
})

it('分组切换后迟到的搜索结果不覆盖当前附件', async () => {
  wrapper = mount(AttachmentsView, { attachTo: document.body })
  await flushPromises()
  let finish
  pageAttachments
    .mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    .mockResolvedValueOnce(page(attachment(2, 'current.png')))

  await wrapper.get('[role="search"]').trigger('submit')
  await wrapper.findAll('button').find(button => button.text().includes('随笔')).trigger('click')
  await flushPromises()
  finish(page(attachment(3, 'stale.png')))
  await flushPromises()

  expect(wrapper.text()).toContain('current.png')
  expect(wrapper.text()).not.toContain('stale.png')
})
