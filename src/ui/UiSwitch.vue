<template>
  <input
    type="checkbox"
    role="switch"
    class="ui-switch"
    :checked="modelValue"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
    @change="change"
  />
</template>

<script setup lang="ts">
import { nextTick } from 'vue'

const props = defineProps<{ modelValue?: boolean; disabled?: boolean; loading?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; change: [value: boolean] }>()

async function change(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const input = event.target
  emit('update:modelValue', input.checked)
  emit('change', input.checked)
  await nextTick()
  input.checked = Boolean(props.modelValue)
}
</script>

<style scoped lang="less">
.ui-switch {
  appearance: none;
  display: inline-grid;
  align-items: center;
  width: 2.35rem;
  height: 1.35rem;
  margin: .2rem;
  padding: .15rem;
  border: 1px solid var(--control-border);
  border-radius: 2rem;
  background: var(--surface-raised);
  cursor: pointer;
  transition: background-color var(--quick);

  &::before {
    content: '';
    width: .93rem;
    height: .93rem;
    border-radius: 50%;
    background: var(--muted);
    transition: transform var(--quick);
  }

  &:checked {
    background: var(--accent);
    border-color: var(--accent);

    &::before { transform: translateX(.94rem); background: var(--accent-contrast); }
  }

  &:disabled { opacity: .6; cursor: default; }
}
</style>
