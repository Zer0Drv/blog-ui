import { mount } from '@vue/test-utils'
import { SelectRoot } from 'reka-ui'
import { h, nextTick } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import UiSelect from '../UiSelect.vue'

const options = [
  { value: null, label: 'All roles' },
  { value: '', label: 'Empty' },
  { value: 0, label: 'Zero' },
  { value: false, label: 'Off' },
  { value: 'ja', label: '日本語', lang: 'ja', disabled: true }
]

describe('UiSelect value bridge', () => {
  it('distinguishes null, empty strings, numbers and booleans and defers a controlled change', async () => {
    const accept = vi.fn()
    const view = mount(UiSelect, {
      props: { options, modelValue: null, 'onUpdate:modelValue': accept },
      attrs: { id: 'role-control', 'aria-label': 'Role' }
    })
    const trigger = view.get('button[role="combobox"]')
    expect(trigger.attributes('id')).toBe('role-control')
    expect(trigger.text()).toBe('All roles')
    const root = view.getComponent(SelectRoot)
    for (const index of [1, 2, 3]) root.vm.$emit('update:modelValue', index)
    root.vm.$emit('update:modelValue', 4)
    expect(accept.mock.calls.map(([value]) => value)).toEqual(['', 0, false])
    await nextTick()
    expect(trigger.text()).toBe('All roles')
    await view.setProps({ modelValue: 'ja' })
    expect(trigger.text()).toBe('日本語')
    expect(trigger.find('[lang="ja"]').exists()).toBe(true)
    view.unmount()
  })

  it('retains multiple values and their original form serialization, including slotted options', async () => {
    const view = mount(UiSelect, {
      props: { options: [{ value: 4, label: 'Four' }], multiple: true, modelValue: [4, '8'], name: 'cards' },
      slots: { default: () => h('option', { value: '8' }, 'Eight') }
    })
    await nextTick()
    expect(view.get('button').text()).toBe('Four, Eight')
    const formSelect = view.get('select[name="cards"]').element
    expect([...formSelect.selectedOptions].map(o => o.value)).toEqual(['4', '8'])
    view.getComponent(SelectRoot).vm.$emit('update:modelValue', [1])
    expect(view.emitted('change')[0]).toEqual([['8']])
    view.unmount()
  })
})
