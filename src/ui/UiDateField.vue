<template>
  <PopoverRoot :open="open" @update:open="setOpen">
    <PopoverAnchor as-child>
      <div class="ui-date-field" :data-disabled="disabled || undefined">
        <input :id="id" ref="input" :value="displayed" v-bind="$attrs" class="date-input" type="text" inputmode="numeric"
          :placeholder="placeholder" :disabled="disabled" :required="required" aria-haspopup="dialog"
          :aria-expanded="open" :aria-controls="open ? id + '-calendar' : undefined"
          @beforeinput="prepareDateEdit($event, entryMask)" @input="edit" @compositionend="edit"
          :min="min" :max="max" autocomplete="off" spellcheck="false" @blur="normalizeEntry" @keydown="fieldKey" @focus="openFromField" @click="openFromField" />
        <PopoverTrigger as-child>
          <button :id="id + '-trigger'" class="date-trigger" type="button" :disabled="disabled" :aria-label="pickerLabel">
            <CalendarDays :size="18" aria-hidden="true" />
          </button>
        </PopoverTrigger>
      </div>
    </PopoverAnchor>
    <PopoverPortal>
      <PopoverContent :id="id + '-calendar'" class="date-popover" align="start" :collision-padding="8" :side-offset="6"
        :data-reading-theme="readingTheme" :aria-label="pickerLabel" :class="{ 'date-popover--time': withTime && view === 'day' }"
        @open-auto-focus.prevent="!keepInputFocus && focusDay()" @close-auto-focus="restoreFocus" @interact-outside="outside"
        @escape-key-down="cancelEdits">
        <div class="date-granularity" role="group" :aria-label="t('datePicker.precision')">
          <button v-for="unit in units" :key="unit" type="button" :data-granularity="unit"
            :aria-pressed="(rangeEdge ? precision : view) === unit" @click="setPrecision(unit)">{{ t('datePicker.' + unit) }}</button>
        </div>
        <div class="date-panes"><div>
        <CalendarPeriods v-if="view !== 'day'" :view="view" :page="page" :min="minDay" :max="maxDay"
          @navigate="page = $event" @choose-year="switchView('year')" @choose="choosePeriod" />
        <CalendarRoot v-else v-slot="{ grid, weekDays }" v-model:placeholder="page" :model-value="day || null"
          :min-value="minDay" :max-value="maxDay" :locale="locale" :calendar-label="label"
          fixed-weeks prevent-deselect weekday-format="short" @update:model-value="chooseDay">
          <CalendarHeader class="date-header">
            <CalendarPrev class="date-prev" :aria-label="t('datePicker.previous')"><ChevronLeft :size="18" aria-hidden="true" /></CalendarPrev>
            <div class="date-heading-parts">
              <button v-for="part in headingParts" :key="part.type" type="button" class="date-month"
                :data-heading-unit="part.type" @click="switchView(part.type)">{{ part.value }}</button>
            </div>
            <CalendarNext class="date-next" :aria-label="t('datePicker.next')"><ChevronRight :size="18" aria-hidden="true" /></CalendarNext>
          </CalendarHeader>
          <GlideMenu v-for="month in grid" :key="month.value.year + '-' + month.value.month" grid>
            <CalendarGrid role="grid" :aria-label="label" class="date-grid">
              <CalendarGridHead><CalendarGridRow>
                <CalendarHeadCell v-for="(weekday, i) in weekDays" :key="i" scope="col">{{ weekday }}</CalendarHeadCell>
              </CalendarGridRow></CalendarGridHead>
              <CalendarGridBody><CalendarGridRow v-for="week in month.rows" :key="week[0].toString()">
                <CalendarCell v-for="cell in week" :key="cell.toString()" :date="cell">
                  <CalendarCellTrigger v-slot="state" as-child :day="cell" :month="month.value">
                    <button type="button" :data-date="cell.toString()" :disabled="state.disabled">{{ state.dayValue }}</button>
                  </CalendarCellTrigger>
                </CalendarCell>
              </CalendarGridRow></CalendarGridBody>
            </CalendarGrid>
          </GlideMenu>
        </CalendarRoot></div>
        <CalendarTime v-if="withTime && view === 'day'" :id="id + '-time'" :model-value="time" @update:model-value="chooseTime"
          :min="day?.toString() === minDay?.toString() ? lower.slice(11) : undefined"
          :max="day?.toString() === maxDay?.toString() ? upper.slice(11) : undefined" :invalid="!!draftError" @confirm="apply" />
        </div>
        <p v-if="rangeEdge && precision !== 'day'" class="date-precision-hint">{{ t(rangeEdge === 'start' ? 'datePicker.startHint' : 'datePicker.endHint') }}</p>
        <p v-if="withTime && draftError" role="status" class="date-error">{{ draftError }}</p>
        <div class="date-footer">
          <button type="button" class="date-clear" :disabled="!displayed && !value" @click="commit('')">{{ t('common.clear') }}</button>
          <button v-if="withTime" type="button" class="date-apply" :disabled="!!draftError" @click="apply">{{ t('common.confirm') }}</button>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch, watchEffect } from 'vue'
import { endOfMonth, endOfYear, getLocalTimeZone, parseDate, today, type DateValue } from '@internationalized/date'
import { CalendarDays, ChevronLeft, ChevronRight } from '@lucide/vue'
import { CalendarCell, CalendarCellTrigger, CalendarGrid, CalendarGridBody, CalendarGridHead, CalendarGridRow,
  CalendarHeadCell, CalendarHeader, CalendarNext, CalendarPrev, CalendarRoot,
  PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { locale, t } from '../i18n'
import GlideMenu from './motion/bits/GlideMenu.vue'
import CalendarPeriods from './CalendarPeriods.vue'
import CalendarTime from './CalendarTime.vue'
import { alignCalendarDay, formatEntry, navigateDateSegment, prepareDateEdit, type DateMask } from './dateEntryMask'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ id: string; label: string; withTime?: boolean; rangeEdge?: 'start' | 'end'; advanceOnPick?: boolean; min?: string; max?: string; required?: boolean; disabled?: boolean }>()
const units = ['year', 'month', 'day'] as const
type Granularity = typeof units[number]
const emit = defineEmits<{ picked: [value: string, precision: Granularity] }>()
const view = ref<Granularity>('day')
const precision = ref<Granularity>('day')
const value = defineModel<string>({ default: '' })
const input = useTemplateRef<HTMLInputElement>('input')
const open = ref(false)
const page = shallowRef<DateValue>(today(getLocalTimeZone()))
const day = shallowRef<DateValue>()
const time = ref('')
const typed = ref<string | null>(null)
let original: string | null = null
let skipRestore = false
let returnToInput = false
let keepInputFocus = false
let restoringFocus = false
const readingTheme = ref<string>()
const pickerLabel = computed(() => t('datePicker.open', { field: props.label }))
const entryMask = computed((): DateMask => props.withTime ? 'datetime' : precision.value === 'day' ? 'date' : precision.value)
const placeholder = computed(() => ({ date: 'YYYY-MM-DD', datetime: 'YYYY-MM-DDTHH:mm:ss', year: 'YYYY', month: 'YYYY-MM', time: 'HH:mm:ss' })[entryMask.value])
const abbreviated = (text: string) => text.slice(0, placeholder.value.length)
const displayed = computed(() => typed.value ?? abbreviated(value.value))
const headingParts = computed(() => new Intl.DateTimeFormat(locale.value, {year:'numeric', month:'long', timeZone:'UTC'})
  .formatToParts(page.value.toDate('UTC')).flatMap(part => {
    if (part.type !== 'year' && part.type !== 'month') return []
    const value = locale.value === 'en-US' ? part.value : part.value + (part.type === 'year' ? '年' : /月$/.test(part.value) ? '' : '月')
    return [{type:part.type, value}]
  }))

function edit(event: Event) {
  if ((event as InputEvent).isComposing) return
  acceptText(formatEntry(event.currentTarget as HTMLInputElement, entryMask.value))
}
function acceptText(text: string) {
  original ??= value.value
  typed.value = text
  const stamp = resolveEntry(text)
  if (!props.withTime && (!text || (stamp && !validation(stamp)))) value.value = stamp
  const date = readDay(stamp.slice(0, 10))
  if (date && open.value && !validation(stamp)) {
    page.value = date
    day.value = date
    if (props.withTime) time.value = stamp.slice(11)
  }
}

function readDay(text: string | undefined) {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return undefined
  try {
    const date = parseDate(text)
    return date.toString() === text ? date : undefined
  } catch { return undefined }
}

// Compare civil dates directly so changing the operating system's offset cannot shift the selected day.
function canonical(text: string | undefined) {
  if (!text) return ''
  if (!props.withTime) return readDay(text)?.toString() || ''
  const match = /^(\d{4}-\d{2}-\d{2})[T ]((?:[01]\d|2[0-3]):[0-5]\d)(:[0-5]\d)?$/.exec(text)
  return match && readDay(match[1]) ? match[1] + 'T' + match[2] + (match[3] || ':00') : ''
}
const lower = computed(() => canonical(props.min))
const upper = computed(() => canonical(props.max))
const minDay = computed(() => readDay(lower.value.slice(0, 10)))
const maxDay = computed(() => readDay(upper.value.slice(0, 10)))
function periodEndpoint(first: DateValue, last: DateValue) {
  if (minDay.value && last.compare(minDay.value) < 0) return last
  if (maxDay.value && first.compare(maxDay.value) > 0) return first
  if (props.rangeEdge === 'end') return maxDay.value && last.compare(maxDay.value) > 0 ? maxDay.value : last
  return minDay.value && first.compare(minDay.value) < 0 ? minDay.value : first
}
function resolveEntry(text: string) {
  if (precision.value === 'day') return canonical(text)
  const first = readDay(text + (precision.value === 'year' ? '-01-01' : '-01'))
  return first ? periodEndpoint(first, precision.value === 'year' ? endOfYear(first) : endOfMonth(first)).toString() : ''
}
function validation(text: string) {
  if (!text) return ''
  const stamp = canonical(text)
  if (!stamp) return t(props.withTime ? 'datePicker.invalidTime' : 'datePicker.invalid')
  return (lower.value && stamp < lower.value) || (upper.value && stamp > upper.value) ? t('datePicker.range') : ''
}
function entryError() {
  const stamp = typed.value === null ? value.value : resolveEntry(typed.value)
  if (typed.value && !stamp) return t(props.withTime ? 'datePicker.invalidTime' : 'datePicker.invalid')
  return validation(stamp)
}
watchEffect(() => input.value?.setCustomValidity(entryError()))
function reportValidity() {
  if (!input.value) return true
  input.value.setCustomValidity(entryError())
  return input.value.reportValidity()
}
function validatedEntry() {
  normalizeEntry()
  return typed.value === null ? value.value : resolveEntry(typed.value)
}
defineExpose({ reportValidity, validatedEntry, openPicker })
function normalizeEntry() {
  if (typed.value === null) return
  const aligned = precision.value === 'day' ? alignCalendarDay(typed.value) : typed.value
  const stamp = resolveEntry(aligned)
  if (stamp) acceptText(abbreviated(stamp))
  else if (aligned) {
    typed.value = null
    if (!props.withTime && original !== null) value.value = original
  }
}

const candidate = computed(() => day.value?.toString() + 'T' + time.value)
const draftError = computed(() => typed.value !== null ? entryError() || (!typed.value ? t('datePicker.invalidTime') : '') : validation(candidate.value))
function constrainTime() {
  const date = day.value?.toString()
  const proposed = canonical(candidate.value)
  if (date === minDay.value?.toString() && proposed < lower.value) time.value = lower.value.slice(11)
  if (date === maxDay.value?.toString() && proposed > upper.value) time.value = upper.value.slice(11)
}
function bounded(date: DateValue) {
  if (minDay.value && date.compare(minDay.value) < 0) return minDay.value
  if (maxDay.value && date.compare(maxDay.value) > 0) return maxDay.value
  return date
}
function showPicker(fromInput: boolean, anchor?: string) {
  if (props.disabled || open.value) return
  original ??= value.value
  keepInputFocus = fromInput
  skipRestore = returnToInput = false
  readingTheme.value = input.value?.closest<HTMLElement>('[data-reading-theme]')?.dataset.readingTheme
  const current = typed.value !== null ? resolveEntry(typed.value) : canonical(value.value)
  const selected = readDay(current.slice(0, 10))
  const initial = bounded(selected ?? readDay(anchor) ?? today(getLocalTimeZone()))
  view.value = precision.value
  page.value = initial
  day.value = props.withTime ? initial : selected
  if (props.withTime) {
    time.value = current.slice(11) || '00:00:00'
    constrainTime()
  }
  open.value = true
}
function openPicker(anchor?: string, unit?: Granularity) {
  if (props.rangeEdge && unit) precision.value = unit
  showPicker(false, anchor)
}
function openFromField() { if (!restoringFocus) showPicker(true) }
function setOpen(next: boolean) {
  if (next) return showPicker(false)
  if (!props.withTime) normalizeEntry()
  if (!entryError() || props.withTime) typed.value = null
  original = null
  open.value = false
}
function cancelEdits() {
  if (!props.withTime && original !== null) value.value = original
  original = null
  typed.value = null
  returnToInput = keepInputFocus
}
function restoreFocus(event: Event) {
  if (skipRestore || returnToInput) event.preventDefault()
  if (returnToInput && !skipRestore) {
    restoringFocus = true
    input.value?.focus({preventScroll:true})
    restoringFocus = false
  }
}
function outside(event: Event) {
  const target = event.target as HTMLElement | null
  if (target === input.value || target?.closest('[data-date-confirm]')?.getAttribute('data-date-confirm') === props.id) event.preventDefault()
}
function fieldKey(event: KeyboardEvent) {
  if (event.key === 'ArrowDown' && event.altKey) {
    event.preventDefault()
    openPicker()
    focusDay()
    return
  }
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    event.stopPropagation()
    cancelEdits()
    open.value = false
    return
  }
  if (event.key === 'Enter' && open.value) {
    event.preventDefault()
    normalizeEntry()
    if (props.withTime) apply()
    else if (!entryError()) commit(resolveEntry(displayed.value))
    return
  }
  const target = event.currentTarget as HTMLInputElement
  const before = displayed.value
  const next = navigateDateSegment(event, entryMask.value, before, today(getLocalTimeZone()).toString())
  if (next === undefined) return
  const stamp = resolveEntry(next)
  if (stamp && !validation(stamp)) acceptText(next)
  else {
    const start = target.selectionStart, end = target.selectionEnd
    target.value = before
    target.setSelectionRange(start, end)
  }
}
watch(() => props.disabled, disabled => { if (disabled) open.value = false })
function focusDay() {
  void nextTick(() => {
    const panel = document.getElementById(props.id + '-calendar')
    const target = panel?.querySelector<HTMLElement>('[data-period][data-current]:enabled, [data-date][tabindex="0"]') ??
      panel?.querySelector<HTMLElement>('[data-period]:enabled')
    target?.focus({ preventScroll: true })
  })
}
function switchView(unit: Granularity) {
  view.value = unit
  focusDay()
}
function setPrecision(unit: Granularity) {
  typed.value = null
  precision.value = props.rangeEdge ? unit : 'day'
  switchView(unit)
}
function choosePeriod(start: DateValue, end: DateValue) {
  // A partial month/year can still be selected up to the other range endpoint.
  if (props.rangeEdge && view.value === precision.value) {
    commit(periodEndpoint(start, end).toString())
  } else {
    page.value = bounded(view.value === 'year' ? page.value.set({year:start.year}) : page.value.set({year:start.year, month:start.month}))
    switchView(precision.value === 'month' ? 'month' : 'day')
  }
}
function chooseDay(next: DateValue | undefined) {
  if (!next) return
  day.value = next
  if (props.withTime) {
    constrainTime()
    typed.value = candidate.value
  }
  else commit(next.toString())
}
function chooseTime(next: string) {
  time.value = next
  typed.value = candidate.value
}
function apply() {
  if (!draftError.value) commit(typed.value !== null ? resolveEntry(typed.value) : canonical(candidate.value))
}
function commit(text: string) {
  value.value = text
  typed.value = null
  original = null
  returnToInput = keepInputFocus
  skipRestore = Boolean(props.advanceOnPick && text)
  open.value = false
  if (text) emit('picked', text, precision.value)
}
</script>

<!-- Portalled Reka primitives do not inherit the caller's Vue scope attribute. -->
<style lang="less">
.ui-date-field {
  display: flex; align-items: stretch; min-width: 0; max-width: 100%; min-height: 2.75rem;
  background: var(--surface); color: var(--text); border: 1px solid var(--control-border); border-radius: var(--radius);
  &:focus-within { border-color: var(--metal); }
  &[data-disabled] { opacity: .6; }
}
.ui-date-field .date-input { flex: 1; width: 100%; min-width: 0; padding: .45rem .65rem; font: inherit; font-variant-numeric: tabular-nums;
  background: transparent; color: inherit; border: 0; border-radius: inherit; }
.date-trigger, .date-popover button { display: inline-grid; place-items: center; font: inherit; border: 0; background: transparent; color: inherit; border-radius: calc(var(--radius) - 3px); }
.date-trigger { flex: none; width: 2.5rem; color: var(--metal); }
.date-trigger:hover, .date-trigger[data-state='open'] { background: var(--accent-soft); }
.date-trigger:focus-visible, .date-input:focus-visible, .date-popover :focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
.date-popover {
  z-index: 95; box-sizing: border-box; width: min(20rem, calc(100vw - 16px)); max-height: var(--reka-popover-content-available-height);
  overflow: auto; overscroll-behavior: contain; padding: .65rem; border: 1px solid var(--control-border); border-radius: var(--radius);
  background: var(--surface); color: var(--text); box-shadow: var(--shadow); transform-origin: var(--reka-popover-content-transform-origin);
  &[data-state='open'] { animation: date-reveal .18s ease-out; }
  button:disabled { color: var(--muted); opacity: .5; }
  .date-header, .date-footer { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
  .date-heading-parts { display: inline-flex; align-items: center; }
  .date-month { font-weight: 650; }
  .date-granularity { display: flex; gap: .15rem; padding: .18rem; margin-bottom: .35rem; border-radius: var(--radius); background: var(--background); }
  .date-granularity button { flex: 1; min-height: 2rem; color: var(--muted); font-size: .82rem; font-weight: 650; }
  .date-granularity [aria-pressed='true'] { color: var(--accent-contrast); background: var(--accent); }
  .date-header button.date-month { display: inline-flex; align-items: center; gap: .3rem; padding: 0 .55rem; color: var(--text); }
  .date-period-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .25rem; padding-block: .3rem; }
  .date-period-grid button { min-height: 2.6rem; font-variant-numeric: tabular-nums; }
  .date-period-grid button:enabled:is(:hover, :focus-visible) { background: var(--accent-soft); }
  .date-period-grid [data-current] { box-shadow: inset 0 0 0 1px var(--metal); }
  .date-precision-hint { margin: .5rem .25rem; color: var(--muted); font-size: .8rem; }
  .date-header button { min-width: 2.5rem; min-height: 2.5rem; color: var(--metal); }
  .date-header button:hover:enabled, .date-clear:hover:enabled { background: var(--accent-soft); }
  .date-grid { width: 100%; border-collapse: collapse; table-layout: fixed; font-variant-numeric: tabular-nums; text-align: center; }
  .date-grid th { padding: .45rem 0; color: var(--muted); font-size: .74rem; font-weight: 550; }
  .date-grid td { padding: 0; }
  .date-grid button { position: relative; width: 100%; min-height: 2.25rem; font-size: .88rem; }
  .date-grid button[data-today]::after { position: absolute; bottom: .25rem; width: .23rem; height: .23rem; border-radius: 100%; background: currentColor; content: ''; }
  .date-grid button[data-selected] { background: var(--accent); color: var(--accent-contrast); }
  .date-grid button[data-outside-view]:enabled { color: var(--muted); }
  .date-footer { border-top: 1px solid var(--border); margin-top: .4rem; padding-top: .45rem; }
  .date-error { color: var(--danger); font-size: .8rem; margin-block: .35rem; }
  .date-footer button { min-height: 2.4rem; padding: .25rem .75rem; }
  .date-footer .date-apply { color: var(--accent-contrast); background: var(--accent); }
}
@media (min-width: 620px) {
  .date-popover--time { width: min(34rem, calc(100vw - 16px)); }
  .date-popover--time .date-panes { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: .8rem; }
}
@keyframes date-reveal { from { opacity: 0; translate: 0 -.3rem; } to { opacity: 1; translate: 0 0; } }
@media (prefers-reduced-motion: reduce) { .date-popover[data-state='open'] { animation: none; } }
</style>
