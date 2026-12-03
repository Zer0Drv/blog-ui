<template>
  <select v-model="value" class="ui-select" :multiple="multiple" :disabled="disabled" @change="emit('change', value)">
    <option v-if="placeholder && !multiple" :value="emptyValue" :disabled="!clearable">{{ placeholder }}</option>
    <option v-for="option in options" :key="String(option.value)" :disabled="option.disabled" :value="option.value">
      {{ option.label }}
    </option>
    <slot />
  </select>
</template>

<script setup lang="ts" generic="T extends string | number | boolean | null | undefined | readonly (string | number)[]">
import type { UiOption } from './options'

withDefaults(defineProps<{
  options?: readonly UiOption[]
  placeholder?: string
  multiple?: boolean
  disabled?: boolean
  clearable?: boolean
  emptyValue?: string | number | null
}>(), { options: () => [], emptyValue: '' })

const value = defineModel<T>()
const emit = defineEmits<{ change: [T | undefined] }>()
</script>

<style scoped lang="less">
.ui-select {
  max-inline-size: 100%;
  min-block-size: 2.75rem;
  padding: .5rem .75rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  font: inherit;

  &:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  &:disabled { color: var(--muted); }
}
</style>
