<template>
  <TabsRoot :model-value="modelValue" :activation-mode="activationMode" @update:model-value="change">
    <TabsList class="ui-tabs__list" :aria-label="label">
      <TabsTrigger v-for="option in options" :key="option.value" class="ui-tabs__tab" :value="option.value" :disabled="option.disabled">
        {{ option.label }}
      </TabsTrigger>
    </TabsList>
    <TabsContent v-for="option in options" :key="option.value" class="ui-tabs__panel" :value="option.value" :force-mount="keepMounted">
      <slot :name="`panel-${option.value}`" />
      <slot v-if="$slots.default" :value="option.value" />
    </TabsContent>
  </TabsRoot>
</template>

<script setup lang="ts" generic="T extends string | number">
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'
import type { UiOption } from './options'

const props = withDefaults(defineProps<{
  options: readonly UiOption<T>[]
  label?: string
  keepMounted?: boolean
  activationMode?: 'automatic' | 'manual'
}>(), { activationMode: 'automatic' })

const modelValue = defineModel<T>()
const emit = defineEmits<{ change: [T]; 'tab-change': [T] }>()

function change(value: string | number) {
  const option = props.options.find(item => item.value === value)
  if (!option || option.value === modelValue.value) return
  modelValue.value = option.value
  emit('change', option.value)
  emit('tab-change', option.value)
}
</script>

<style scoped lang="less">
.ui-tabs__list {
  display: flex;
  flex-wrap: wrap;
  gap: .5rem;
  border-block-end: 1px solid var(--border);
}

.ui-tabs__tab {
  min-block-size: 2.75rem;
  padding: .5rem .75rem;
  border: 0;
  border-block-end: 2px solid transparent;
  background: transparent;
  color: var(--muted);
  font: inherit;
  cursor: pointer;

  &[data-state='active'] { border-color: var(--accent); color: var(--text); }
  &:disabled { opacity: .55; cursor: default; }
  &:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
}

.ui-tabs__panel[data-state='inactive'] { display: none; }
.ui-tabs__panel:not(:empty) { margin-block-start: 1rem; }
</style>
