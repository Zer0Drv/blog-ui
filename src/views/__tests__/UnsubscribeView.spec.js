import { beforeEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { setLocale } from '../../i18n'
import UnsubscribeView from '../UnsubscribeView.vue'
import { unsubscribe } from '../../api/subscription'
const query = reactive({ token: 'a'.repeat(32) })
vi.mock('vue-router', () => ({ useRoute: () => ({ query }) }))
vi.mock('../../api/subscription', () => ({ unsubscribe: vi.fn() }))
beforeEach(() => {
  vi.clearAllMocks()
  setLocale('zh-CN')
  query.token = 'a'.repeat(32)
})
it('打开链接不自动退订，确认后再提交令牌', async () => {
  const wrapper = mount(UnsubscribeView)
  await flushPromises()
  expect(unsubscribe).not.toHaveBeenCalled()
  await wrapper.find('button').trigger('click')
  await flushPromises()
  expect(unsubscribe).toHaveBeenCalledWith('a'.repeat(32))
  expect(wrapper.text()).toContain('已取消站内与邮件订阅')
  wrapper.unmount()
})
it('非法令牌禁用退订请求', async () => {
  query.token = 'invalid'
  const wrapper = mount(UnsubscribeView)
  expect(wrapper.find('button').attributes('disabled')).toBeDefined()
  expect(wrapper.text()).toContain('退订链接无效')
  expect(unsubscribe).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('同一令牌只提交一次，切换令牌后忽略之前请求的成功回执', async () => {
  let finish
  unsubscribe.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  const wrapper = mount(UnsubscribeView)
  await wrapper.get('button').trigger('click')
  await wrapper.get('button').trigger('click')
  expect(unsubscribe).toHaveBeenCalledTimes(1)
  query.token = 'b'.repeat(32)
  finish()
  await flushPromises()
  expect(wrapper.find('[role="status"]').exists()).toBe(false)
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(unsubscribe).toHaveBeenLastCalledWith('b'.repeat(32))
  expect(wrapper.get('[role="status"]').text()).toContain('已取消站内与邮件订阅')
  wrapper.unmount()
})
