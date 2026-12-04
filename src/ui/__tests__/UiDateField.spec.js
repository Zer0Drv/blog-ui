import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import UiDateField from '../UiDateField.vue'

let field
function mountField(props) {
  field = mount(UiDateField, {
    attachTo: document.body,
    props: { id: 'test-date', label: 'Date', 'onUpdate:modelValue': modelValue => field.setProps({ modelValue }), ...props }
  })
  return field.get('input')
}
afterEach(() => { field?.unmount(); document.body.replaceChildren() })

it('validates calendar dates and reacts when the other end of the allowed range changes', async () => {
  const input = mountField({ modelValue: '', required: true, min: '2028-01-01', max: '2028-03-01' })
  expect(input.element.validity.valueMissing).toBe(true)
  await input.setValue('2028-02-30')
  expect(input.element.validity.customError).toBe(true)
  await input.setValue('2028-02-29')
  expect(input.element.checkValidity()).toBe(true)
  await field.setProps({ max: '2028-02-28' })
  expect(input.element.validity.customError).toBe(true)
  await field.setProps({ disabled: true })
  expect(input.element.willValidate).toBe(false)
  expect(field.get('#test-date-trigger').element.disabled).toBe(true)
})

it('validates local seconds and normalizes manual input without changing the wall clock', async () => {
  const input = mountField({ modelValue: '', withTime: true, min: '2028-02-29T01:05:12', max: '2028-02-29T02:00:00' })
  for (const invalid of ['2028-02-30 01:30:00', '2028-02-29 01:05:11', '2028-02-29T01:60']) {
    await input.setValue(invalid)
    expect(input.element.checkValidity()).toBe(false)
  }
  await input.setValue('2028-02-29 01:05:12')
  expect(input.element.checkValidity()).toBe(true)
  await input.trigger('blur')
  expect(input.element.value).toBe('2028-02-29T01:05:12')
  await input.setValue('2028-02-29 02:00')
  await input.trigger('blur')
  expect(input.element.value).toBe('2028-02-29T02:00:00')
})

it('lets a reader confirm the already selected day and clear it from the calendar', async () => {
  const input = mountField({ modelValue: '2028-02-29' })
  const trigger = field.get('#test-date-trigger')
  await trigger.trigger('click')
  await flushPromises()
  document.querySelector('.date-popover [data-date="2028-02-29"]').click()
  await flushPromises()
  expect(document.querySelector('.date-popover')).toBeNull()
  expect(input.element.value).toBe('2028-02-29')
  await trigger.trigger('click')
  await flushPromises()
  document.querySelector('.date-clear').click()
  await flushPromises()
  expect(input.element.value).toBe('')
  expect(document.querySelector('.date-popover')).toBeNull()
})

it('keeps in-range cells enabled and moves keyboard focus across the end of a month', async () => {
  const input = mountField({ modelValue: '2028-02-29', min: '2028-02-15', max: '2028-03-02' })
  await field.get('#test-date-trigger').trigger('click')
  await flushPromises()
  const cell = iso => document.querySelector('.date-popover [data-date="' + iso + '"]')
  expect(cell('2028-02-29').closest('[aria-disabled="true"]')).toBeNull()
  expect(cell('2028-03-01').disabled).toBe(false)
  cell('2028-02-29').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  await flushPromises()
  expect(document.activeElement).toBe(cell('2028-03-01'))
  expect(cell('2028-03-02').closest('[aria-disabled="true"]')).toBeNull()
  expect(cell('2028-03-03').disabled).toBe(true)
  cell('2028-03-02').click()
  await flushPromises()
  expect(input.element.value).toBe('2028-03-02')
})

it.each([['start', '2028-02-15'], ['end', '2028-02-21']])('clips month selection to the allowed %s endpoint', async (rangeEdge, expected) => {
  const input = mountField({rangeEdge, modelValue: '2028-02-18', min: '2028-02-15', max: '2028-02-21'})
  await field.get('#test-date-trigger').trigger('click')
  await flushPromises()
  document.querySelector('[data-granularity="month"]').click()
  await flushPromises()
  expect(document.querySelector('[data-period="2028-01"]').disabled).toBe(true)
  expect(document.querySelector('[data-period="2028-03"]').disabled).toBe(true)
  document.querySelector('[data-period="2028-02"]').click()
  await flushPromises()
  expect(input.element.value).toBe('2028-02')
  expect(field.emitted('picked').at(-1)).toEqual([expected, 'month'])
  expect(document.querySelector('.date-popover')).toBeNull()
})

it('aligns a complete overflow day on blur, restores incomplete edits and rejects an out-of-range date', async () => {
  const input = mountField({ modelValue: '2028-02-01', max: '2028-02-29' })
  await input.setValue('20280231')
  await input.trigger('blur')
  expect(input.element.value).toBe('2028-02-29')
  expect(field.emitted('update:modelValue').at(-1)).toEqual(['2028-02-29'])
  await input.setValue('20280301')
  await input.trigger('blur')
  expect(input.element.checkValidity()).toBe(false)
  expect(field.emitted('update:modelValue').at(-1)).toEqual(['2028-02-29'])
})

it('reverts an incomplete entry when leaving a field with a saved date', async () => {
  const input = mountField({ modelValue: '2028-02-01' })
  await input.setValue('203')
  await input.trigger('blur')
  expect(input.element.value).toBe('2028-02-01')
})

it('can clear an unconfirmed scheduling draft and restore required validation', async () => {
  const input = mountField({ modelValue: '', withTime: true, required: true })
  await field.get('#test-date-trigger').trigger('click')
  await flushPromises()
  await input.setValue('20961231235959')
  expect(input.element.validity.valueMissing).toBe(false)
  expect(field.emitted('update:modelValue')).toBeUndefined()
  const clear = document.querySelector('.date-clear')
  expect(clear.disabled).toBe(false)
  clear.click()
  await flushPromises()
  expect(input.element.value).toBe('')
  expect(input.element.validity.valueMissing).toBe(true)
})
