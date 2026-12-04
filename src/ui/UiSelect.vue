<template>
  <SelectRoot :model-value="selection" :multiple="multiple" :disabled="disabled" :required="required"
    @update:model-value="choose" @update:open="opened">
    <SelectTrigger v-bind="$attrs" ref="trigger" class="ui-select"
      :value="String(value ?? '')">
      <span :key="shown" class="ui-select__value" :lang="selectedOptions.length === 1 ? selectedOptions[0].lang : undefined">{{ shown }}</span>
      <ChevronDown :size="15" aria-hidden="true" />
    </SelectTrigger>
    <SelectPortal>
      <SelectContent class="ui-select__menu" position="popper" :side-offset="5" :collision-padding="8" :body-lock="false"
        :data-reading-theme="readingTheme" :aria-multiselectable="multiple || undefined">
        <SelectViewport>
          <GlideMenu>
            <SelectItem v-for="(option, index) in items" :key="typeof option.value + ':' + option.value"
              class="ui-select__item" :value="index" :disabled="option.disabled" :text-value="option.label" :lang="option.lang">
              <SelectItemText>{{ option.label }}</SelectItemText>
              <SelectItemIndicator><Check :size="14" aria-hidden="true" /></SelectItemIndicator>
            </SelectItem>
          </GlideMenu>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
  <!-- Slotted option nodes retain Vue's original number/boolean bindings and translated labels. -->
  <select v-if="$slots.default" ref="slotSource" hidden disabled aria-hidden="true" tabindex="-1"><slot /></select>
  <select v-if="name || required" class="sr-only" tabindex="-1" aria-hidden="true" :name="name" :required="required"
    :disabled="disabled" :multiple="multiple" :form="form" @invalid.prevent="focus">
    <option v-if="!multiple && !selectedOptions.length" value="" selected hidden></option>
    <option v-for="option in items" :key="typeof option.value + ':' + option.value"
      :selected="selectedOptions.includes(option)" :disabled="option.disabled" :value="option.value ?? ''">{{ option.label }}</option>
  </select>
</template>

<script setup lang="ts" generic="T extends string | number | boolean | null | undefined | readonly (string | number)[]">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { Check, ChevronDown } from '@lucide/vue'
import { SelectContent, SelectItem, SelectItemIndicator, SelectItemText, SelectPortal, SelectRoot, SelectTrigger, SelectViewport } from 'reka-ui'
import GlideMenu from './motion/bits/GlideMenu.vue'
import type { UiOption } from './options'
import { isolateSelect } from './isolateSelect'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  options?: readonly UiOption[]
  placeholder?: string
  multiple?: boolean
  disabled?: boolean
  clearable?: boolean
  emptyValue?: string | number | null
  required?: boolean
  name?: string
  form?: string
}>(), { options: () => [], emptyValue: '' })
const value = defineModel<T>()
const emit = defineEmits<{ change: [T] }>()
const slotSource = useTemplateRef<HTMLSelectElement>('slotSource')
const slotOptions = ref<UiOption[]>([])
const trigger = useTemplateRef<InstanceType<typeof SelectTrigger>>('trigger')
const readingTheme = ref<string>()
const menuOpen = ref(false)
watch(menuOpen, (open, _, cleanup) => {
  if (!open) return
  let cancelled = false
  let release: (() => void) | undefined
  cleanup(() => { cancelled = true; release?.() })
  void nextTick(() => {
    if (cancelled) return
    const id = trigger.value?.$el?.getAttribute('aria-controls')
    const listbox = id && document.getElementById(id)
    if (listbox instanceof HTMLElement) release = isolateSelect(listbox)
  })
}, { flush: 'sync' })
function focus() { trigger.value?.$el?.focus() }
defineExpose({ focus })

watch(slotSource, (select, _, cleanup) => {
  if (!select) { slotOptions.value = []; return }
  const refresh = () => {
    slotOptions.value = Array.from(select.options, el => ({
      label: el.label, lang: el.lang || undefined, disabled: el.disabled,
      value: '_value' in el ? el._value as UiOption['value'] : el.value
    }))
  }
  refresh()
  const observer = new MutationObserver(refresh)
  observer.observe(select, { childList: true, subtree: true, attributes: true, characterData: true })
  cleanup(() => observer.disconnect())
}, { flush: 'post' })

const items = computed(() => {
  const list = [...props.options, ...slotOptions.value]
  if (props.placeholder && !props.multiple) list.unshift({
    label: props.placeholder, value: props.emptyValue, disabled: !props.clearable
  })
  return list
})
const indices = computed(() => {
  const current: readonly unknown[] = Array.isArray(value.value) ? value.value : [value.value]
  return items.value.flatMap((item, index) => current.includes(item.value) ? [index] : [])
})
// Reka reserves the empty string. Indices let clear, null, false and 0 remain distinct model values.
const selection = computed(() => props.multiple ? indices.value : (indices.value[0] ?? -1))
const selectedOptions = computed(() => indices.value.map(i => items.value[i]))
const shown = computed(() => selectedOptions.value.map(o => o.label).join(', ') || props.placeholder || '')
function choose(next: unknown) {
  if (props.disabled) return
  const keys = Array.isArray(next) ? next : [next]
  const options = keys.map(key => items.value[Number(key)])
  if (options.some(option => !option || (option.disabled && !selectedOptions.value.includes(option)))) return
  const result = (props.multiple ? options.map(o => o.value) : options[0]?.value) as T
  value.value = result
  emit('change', result)
}
function opened(open: boolean) {
  menuOpen.value = open
  if (open) readingTheme.value = trigger.value?.$el?.closest('[data-reading-theme]')?.dataset.readingTheme
}
</script>

<style lang="less">
.ui-select {
  display: inline-flex; align-items: center; justify-content: space-between; gap: .65rem;
  max-inline-size: 100%; min-inline-size: 0; min-block-size: 2.75rem; padding: .5rem .75rem;
  border: 1px solid var(--control-border); border-radius: var(--radius); background: var(--surface);
  color: var(--text); text-align: start; font: inherit;
  &[data-state='open'] { border-color: var(--metal); }
  > svg { flex: none; color: var(--metal); transition: rotate 160ms ease; }
  &[data-state='open'] > svg { rotate: 180deg; }
}
.ui-select__value { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-select__menu {
  z-index: 96; padding: 4px; min-width: var(--reka-select-trigger-width);
  max-width: min(28rem, calc(100vw - 16px)); max-height: var(--reka-select-content-available-height);
  overflow: auto; border: 1px solid var(--control-border);
  border-radius: var(--radius); background: var(--surface); color: var(--text); box-shadow: var(--shadow);
  transform-origin: var(--reka-select-content-transform-origin);
}
.ui-select__item {
  display: flex; align-items: center; justify-content: space-between; gap: .8rem;
  min-height: 2.55rem; padding: .4rem .7rem; outline: 0; overflow-wrap: anywhere;
  &[data-state='checked'] { font-weight: 650; }
  &[data-highlighted] { outline: 1px solid var(--metal); outline-offset: -2px; border-radius: calc(var(--radius) - 4px); }
  &[data-disabled] { color: var(--muted); opacity: .64; }
}
@media (prefers-reduced-motion: no-preference) {
  .ui-select__menu { animation: glide-open 180ms cubic-bezier(.23,1,.32,1); }
  .ui-select__value { animation: glide-swap 140ms ease-out; }
}
@keyframes glide-open { from { opacity: 0; transform: scale(.96); } }
@keyframes glide-swap { from { opacity: .6; filter: blur(2px); } }
</style>
