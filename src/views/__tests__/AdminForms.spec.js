import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import AdminUsers from '../admin/AdminUsers.vue'
import AdminFriendLinks from '../admin/AdminFriendLinks.vue'
import { createFriendLink, pageAdminUsers, pageFriendLinks, updateUserRole } from '../../api/admin'
import { confirmAction } from '../../ui/feedback'
import UiSelect from '../../ui/UiSelect.vue'

vi.mock('../../api/admin', () => ({
  banUser: vi.fn(),
  unbanUser: vi.fn(),
  updateUserRole: vi.fn(),
  pageAdminUsers: vi.fn(),
  pageFriendLinks: vi.fn(),
  createFriendLink: vi.fn(),
  updateFriendLink: vi.fn(),
  setFriendLinkStatus: vi.fn(),
  deleteFriendLink: vi.fn()
}))
vi.mock('../../ui/feedback', () => ({ confirmAction: vi.fn(), notify: { success: vi.fn() } }))

let wrapper
beforeEach(() => {
  vi.resetAllMocks()
  pageAdminUsers.mockResolvedValue({ records: [{ id: 2, username: 'sample-user', role: 'USER', status: 0 }], total: 1 })
  pageFriendLinks.mockResolvedValue({ records: [], total: 0 })
})
afterEach(() => { wrapper?.unmount() })

async function mountUsers() {
  wrapper = mount(AdminUsers, { global: { stubs: { ObjectPreview: true, OwnerUserOperations: true } } })
  await flushPromises()
  return wrapper.get('tbody').getComponent(UiSelect)
}

it('role changes send the selected role string after confirmation', async () => {
  let approve
  confirmAction.mockReturnValueOnce(new Promise(resolve => { approve = resolve }))
  const select = await mountUsers()
  await select.setValue('AUTHOR')
  await flushPromises()
  expect(select.props('modelValue')).toBe('USER')
  expect(select.props('disabled')).toBe(true)
  expect(updateUserRole).not.toHaveBeenCalled()
  approve()
  await flushPromises()

  expect(updateUserRole).toHaveBeenCalledExactlyOnceWith(2, 'AUTHOR')
  expect(select.props('modelValue')).toBe('AUTHOR')
  expect(select.props('disabled')).toBe(false)
  expect(wrapper.get('tbody [role="combobox"]').text()).toBe('作者')
})

it('cancelling a role change restores the last confirmed selection', async () => {
  confirmAction.mockRejectedValueOnce('cancel')
  const select = await mountUsers()
  await select.setValue('AUTHOR')
  await flushPromises()

  expect(updateUserRole).not.toHaveBeenCalled()
  expect(select.props('modelValue')).toBe('USER')
  expect(select.props('disabled')).toBe(false)
  expect(wrapper.get('tbody [role="combobox"]').text()).toBe('用户')
})

it('submitting the friend-link form uses its labelled fields and rejects a non-web protocol', async () => {
  wrapper = mount(AdminFriendLinks, { attachTo: document.body })
  await flushPromises()
  await wrapper.findAll('button').find(button => button.text() === '新增友链').trigger('click')
  await flushPromises()

  const dialog = new DOMWrapper(document.querySelector('[role="dialog"]'))
  await dialog.get('#friend-name').setValue('Example')
  await dialog.get('#friend-url').setValue('ftp://example.com')
  await dialog.get('form').trigger('submit')
  expect(createFriendLink).not.toHaveBeenCalled()
  expect(dialog.get('[role="alert"]').text()).toContain('http')

  await dialog.get('#friend-url').setValue('https://example.com')
  await dialog.get('#friend-order').setValue('12')
  await dialog.get('form').trigger('submit')
  await flushPromises()
  expect(createFriendLink).toHaveBeenCalledExactlyOnceWith({
    name: 'Example', url: 'https://example.com', logo: '', description: '', sort: 12
  })
})
