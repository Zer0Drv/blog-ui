<template>
  <section class="calendar-time" :aria-label="t('datePicker.time')">
    <div class="clock-entry">
      <label :for="id">{{ t('datePicker.time') }}</label>
      <input :id="id" :value="time" class="date-time" type="text" inputmode="numeric" placeholder="HH:mm:ss"
        autocomplete="off" spellcheck="false" :aria-invalid="invalid || undefined" @beforeinput="prepareDateEdit($event, 'time')"
        @input="edit" @compositionend="edit" @keydown="editSegment" @keydown.enter.prevent="emit('confirm')" />
    </div>
    <div ref="columns" class="clock-columns">
      <div v-for="column in choices" :key="column.unit" class="clock-column">
        <span :id="id + '-' + column.unit" class="clock-label">{{ t('datePicker.' + column.unit) }}</span>
        <div class="clock-options" role="listbox" :aria-labelledby="id + '-' + column.unit" :data-time-unit="column.unit">
          <GlideMenu>
            <button v-for="option in column.options" :key="option.index" type="button" role="option" class="clock-option"
              :data-time-value="option.index" :aria-selected="option.index === column.selected" :disabled="option.disabled"
              :data-disabled="option.disabled || undefined" :tabindex="option.index === column.selected ? 0 : -1" @click="select(option)"
              @keydown="move($event, column, option.index)">{{ pad(option.index) }}</button>
          </GlideMenu>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, useTemplateRef, watch } from 'vue'
import { t } from '../i18n'
import { formatEntry, prepareDateEdit, navigateDateSegment } from './dateEntryMask'
import GlideMenu from './motion/bits/GlideMenu.vue'

const props = defineProps<{ id: string; min?: string; max?: string; invalid?: boolean }>()
const time = defineModel<string>({ required: true })
const emit = defineEmits<{ confirm: [] }>()
const columns = useTemplateRef<HTMLElement>('columns')
const units = [
  { key: 'hour', count: 24, seconds: 3600 },
  { key: 'minute', count: 60, seconds: 60 },
  { key: 'second', count: 60, seconds: 1 }
] as const
const pad = (n: number) => String(n).padStart(2, '0')
function asSeconds(text?: string) {
  if (!text || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(text)) return undefined
  const [hour, minute, second = 0] = text.split(':').map(Number)
  return hour * 3600 + minute * 60 + second
}

const choices = computed(() => {
  const low = asSeconds(props.min) ?? 0
  const high = asSeconds(props.max) ?? 86399
  const current = Math.min(high, Math.max(low, asSeconds(time.value) ?? low))
  return units.map(({ key, count, seconds }) => {
    const selected = Math.floor(current / seconds) % count
    const prefix = current - selected * seconds - current % seconds
    const options = Array.from({ length: count }, (_, index) => {
      const start = prefix + index * seconds
      return { index, disabled: start > high || start + seconds - 1 < low,
        value: Math.min(high, Math.max(low, start + current % seconds)) }
    })
    return { unit: key, selected, options }
  })
})
type Column = typeof choices.value[number]
function select(option: Column['options'][number]) {
  if (option.disabled) return
  time.value = units.map(unit => pad(Math.floor(option.value / unit.seconds) % unit.count)).join(':')
}
function move(event: KeyboardEvent, column: Column, index: number) {
  const enabled = column.options.filter(option => !option.disabled)
  const pos = enabled.findIndex(option => option.index === index)
  let next
  switch (event.key) {
    case 'Home': next = enabled[0]; break
    case 'End': next = enabled.at(-1); break
    case 'ArrowDown': next = enabled[Math.min(enabled.length - 1, pos + 1)]; break
    case 'ArrowUp': next = enabled[Math.max(0, pos - 1)]; break
    default: return
  }
  event.preventDefault()
  if (!next) return
  select(next)
  const list = (event.currentTarget as HTMLElement).parentElement
  list?.querySelector<HTMLButtonElement>('[data-time-value="' + next.index + '"]')?.focus({preventScroll:true})
}
function edit(event: Event) {
  if (!(event as InputEvent).isComposing) time.value = formatEntry(event.currentTarget as HTMLInputElement, 'time')
}
function editSegment(event: KeyboardEvent) {
  const result = navigateDateSegment(event, 'time', time.value, '')
  if (result !== undefined) time.value = result
}
function revealSelections() {
  columns.value?.querySelectorAll<HTMLElement>('[role="listbox"]').forEach(list => {
    const selected = list.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!selected) return
    const top = selected.offsetTop, bottom = top + selected.offsetHeight
    if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = Math.max(0, top - (list.clientHeight - selected.offsetHeight) / 2)
    }
  })
}
onMounted(revealSelections)
watch(choices, revealSelections, { flush: 'post' })
</script>

<style scoped lang="less">
.calendar-time { min-width: 0; color: var(--text); }
.clock-entry { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .35rem; margin-bottom: .45rem; }
.date-time { width: 6.25rem; max-width: 100%; padding: .35rem .4rem; font: inherit; font-variant-numeric: tabular-nums;
  text-align: center; border: 1px solid var(--control-border); border-radius: var(--radius); background: var(--surface); color: var(--text); }
.clock-columns { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
.clock-column { min-width: 0; text-align: center; }
.clock-column + .clock-column { border-inline-start: 1px solid var(--border); }
.clock-label { display: block; padding: .35rem .1rem; font-size: .75rem; color: var(--muted); }
.clock-options { position: relative; overflow-y: auto; height: 8.4rem; overscroll-behavior-y: contain; scrollbar-width: thin; scrollbar-color: var(--control-border) transparent; }
.clock-options .clock-option { display: block; width: 100%; min-height: 2.05rem; padding: .15rem 0; font: inherit; font-size: .9rem;
  font-variant-numeric: tabular-nums; border: 0; color: var(--text); background: transparent; }
.clock-options .clock-option[aria-selected='true'] { background: var(--accent); color: var(--accent-contrast); }
.clock-option:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
.clock-option:disabled { color: var(--muted); opacity: .5; }
@media (max-width: 580px) { .clock-options { height: 6.25rem; } }
</style>
