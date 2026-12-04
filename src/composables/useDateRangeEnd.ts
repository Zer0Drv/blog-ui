import { nextTick, shallowRef } from 'vue'
import type UiDateField from '../ui/UiDateField.vue'

export function useDateRangeEnd(endValue: () => string) {
  const endPicker = shallowRef<InstanceType<typeof UiDateField>>()

  async function startPicked(anchor: string, precision: 'year' | 'month' | 'day') {
    if (endValue()) return
    // Apply the new lower bound and close the first popover before opening its partner.
    await nextTick()
    if (!endValue()) endPicker.value?.openPicker(anchor, precision)
  }

  return { endPicker, startPicked }
}
