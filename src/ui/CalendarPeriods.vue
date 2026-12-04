<template>
  <div class="calendar-periods">
    <div class="date-header">
      <button class="date-prev" type="button" :disabled="firstYear <= firstAllowed" :aria-label="t(view === 'year' ? 'datePicker.prevDecade' : 'datePicker.prevYear')" @click="move(-1)"><ChevronLeft :size="18" /></button>
      <button v-if="view === 'month'" type="button" class="date-month" :aria-label="t('datePicker.chooseYear', { year: page.year })" @click="emit('chooseYear')">{{ page.year }}</button>
      <span v-else class="date-month" aria-live="polite">{{ firstYear }} – {{ lastYear }}</span>
      <button class="date-next" type="button" :disabled="lastYear >= lastAllowed" :aria-label="t(view === 'year' ? 'datePicker.nextDecade' : 'datePicker.nextYear')" @click="move(1)"><ChevronRight :size="18" /></button>
    </div>
    <div class="date-period-grid" role="group" :aria-label="t('datePicker.' + view)" @keydown="navigateTiles">
      <button v-for="item in periods" :key="item.first.toString()" type="button"
        :data-period="item.key" :data-current="item.current || undefined" :disabled="item.disabled"
        @click="emit('choose', item.first, item.last)">{{ item.label }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { CalendarDate, endOfMonth, type DateValue } from '@internationalized/date'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { locale, t } from '../i18n'

const props = defineProps<{ view: 'year' | 'month'; page: DateValue; min?: DateValue; max?: DateValue }>()
const emit = defineEmits<{ choose: [first: CalendarDate, last: CalendarDate]; navigate: [page: DateValue]; chooseYear: [] }>()
const firstAllowed = computed(() => props.min?.year ?? 1)
const lastAllowed = computed(() => props.max?.year ?? 9999)
const decade = computed(() => Math.floor(props.page.year / 10) * 10)
const firstYear = computed(() => props.view === 'month' ? props.page.year : Math.max(1, decade.value))
const lastYear = computed(() => props.view === 'month' ? props.page.year : decade.value + 9)
const monthName = computed(() => new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' }))
const periods = computed(() => {
  const months = props.view === 'month'
  return Array.from({length: months ? 12 : lastYear.value - firstYear.value + 1}, (_, index) => {
    const year = months ? props.page.year : firstYear.value + index
    const first = new CalendarDate(year, months ? index + 1 : 1, 1)
    const last = months ? endOfMonth(first) : new CalendarDate(year, 12, 31)
    return { first, last, key: first.toString().slice(0, months ? 7 : 4),
      label: months ? monthName.value.format(first.toDate('UTC')) : String(year),
      current: props.page.compare(first) >= 0 && props.page.compare(last) <= 0,
      disabled: (props.min && last.compare(props.min) < 0) || (props.max && first.compare(props.max) > 0) }
  })
})
function move(direction: number) {
  const delta = direction * (props.view === 'year' ? 10 : 1)
  const year = Math.min(lastAllowed.value, Math.max(firstAllowed.value, props.page.year + delta))
  emit('navigate', props.page.set({ year }))
}
function navigateTiles(event: KeyboardEvent) {
  const grid = event.currentTarget as HTMLElement
  const buttons = [...grid.querySelectorAll<HTMLButtonElement>('button')]
  const index = buttons.indexOf(event.target as HTMLButtonElement)
  if (index < 0) return
  const step = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-3, ArrowDown:3}[event.key]
  const target = event.key === 'Home' ? buttons.find(button => !button.disabled)
    : event.key === 'End' ? buttons.reverse().find(button => !button.disabled) : step ? buttons[index + step] : undefined
  if (step || event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    if (target && !target.disabled) target.focus()
  }
}
</script>
