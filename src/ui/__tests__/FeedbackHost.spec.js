import { flushPromises, mount, DOMWrapper } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import FeedbackHost from '../FeedbackHost.vue'
import { confirmAction, promptAction } from '../feedback'

let host
const dialog = () => new DOMWrapper(document.querySelector('[role="dialog"]'))

afterEach(() => host?.unmount())

it('settles concurrent dialogs by request and keeps cancellation independent', async () => {
  host = mount(FeedbackHost, { attachTo: document.body })
  const first = confirmAction('First request', 'First').catch(reason => reason)
  const second = confirmAction('Second request', 'Second')
  await flushPromises()

  expect(dialog().text()).toContain('First request')
  await dialog().get('button[type="button"]:not([aria-label])').trigger('click')
  await expect(first).resolves.toBe('cancel')
  await flushPromises()
  expect(dialog().text()).toContain('Second request')

  await dialog().get('form').trigger('submit')
  await expect(second).resolves.toBeUndefined()
  await flushPromises()
  expect(document.querySelector('[role="dialog"]')).toBeNull()
})

it('keeps a prompt open for invalid input and returns the accepted value', async () => {
  host = mount(FeedbackHost, { attachTo: document.body })
  const result = promptAction('Choose a name', 'Rename', {
    inputValue: 'First name', inputPattern: /\S+/, inputErrorMessage: 'Enter a name'
  })
  await flushPromises()
  const input = dialog().get('input')
  expect(input.element.value).toBe('First name')
  await input.setValue('   ')
  await dialog().get('form').trigger('submit')
  expect(dialog().get('[role="alert"]').text()).toBe('Enter a name')
  await input.setValue('New name')
  await dialog().get('form').trigger('submit')
  await expect(result).resolves.toEqual({ value: 'New name', action: 'confirm' })
})
