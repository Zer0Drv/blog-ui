import { mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import CalendarTime from '../CalendarTime.vue'

let wrapper
function open(props) {
  wrapper = mount(CalendarTime, { attachTo: document.body, props: {
    id: 'clock-time', ...props, 'onUpdate:modelValue': modelValue => wrapper.setProps({ modelValue })
  } })
}
const option = (unit, n) => wrapper.get(`[data-time-unit="${unit}"] [data-time-value="${n}"]`)
afterEach(() => wrapper.unmount())

it('limits options to the exact allowed second and clamps smaller units when the hour changes', async () => {
  open({ modelValue: '14:01:03', min: '13:14:59', max: '14:01:04' })
  expect(option('hour', 12).element.disabled).toBe(true)
  expect(option('minute', 2).element.disabled).toBe(true)
  expect(option('second', 5).element.disabled).toBe(true)
  await option('hour', 13).trigger('click')
  expect(wrapper.get('.date-time').element.value).toBe('13:14:59')
  expect(option('second', 58).element.disabled).toBe(true)
  expect(option('second', 59).attributes('aria-selected')).toBe('true')
  await option('minute', 59).trigger('click')
  await option('hour', 14).trigger('click')
  expect(wrapper.get('.date-time').element.value).toBe('14:01:04')
  expect(wrapper.emitted('confirm')).toBeUndefined()
})

it('moves keyboard focus with the choice in each column and only confirms explicitly', async () => {
  open({ modelValue: '12:00:17', min: '12:00:10', max: '12:00:20' })
  const input = wrapper.get('.date-time')
  await option('second', 17).trigger('keydown', { key: 'ArrowUp' })
  expect(document.activeElement).toBe(option('second', 16).element)
  await option('second', 16).trigger('keydown', { key: 'End' })
  expect(input.element.value).toBe('12:00:20')
  expect(option('second', 20).attributes('tabindex')).toBe('0')
  await option('second', 20).trigger('keydown', { key: 'Home' })
  expect(input.element.value).toBe('12:00:10')
  expect(wrapper.emitted('confirm')).toBeUndefined()
  await input.trigger('keydown', {key: 'Enter'})
  expect(wrapper.emitted('confirm')).toHaveLength(1)
})

it('selects the same hour, minute and second when a reader types an unseparated time', async () => {
  open({ modelValue: '00:00:00' })
  const input = wrapper.get('.date-time')
  await input.setValue('040506')
  expect(input.element.value).toBe('04:05:06')
  expect(option('hour', 4).attributes('aria-selected')).toBe('true')
  expect(option('minute', 5).attributes('aria-selected')).toBe('true')
  expect(option('second', 6).attributes('aria-selected')).toBe('true')
})
