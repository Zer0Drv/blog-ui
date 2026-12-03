<template>
  <DropdownMenuRoot>
    <DropdownMenuTrigger as-child>
      <slot name="trigger"><slot /></slot>
    </DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent class="ui-dropdown" :side-offset="6" :align="align">
        <DropdownMenuItem
          v-for="(option, index) in options"
          :key="index"
          class="ui-dropdown__item"
          :disabled="option.disabled"
          @select="choose(option.value)"
        >{{ option.label }}</DropdownMenuItem>
        <slot name="content" />
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>

<script setup lang="ts" generic="T extends string | number | boolean | null">
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from 'reka-ui'
import type { UiOption } from './options'

withDefaults(defineProps<{ options?: readonly UiOption<T>[]; align?: 'start' | 'center' | 'end' }>(), {
  options: () => [],
  align: 'end'
})
const emit = defineEmits<{ select: [T]; command: [T] }>()

function choose(value: T) {
  emit('select', value)
  emit('command', value)
}
</script>

<style scoped lang="less">
.ui-dropdown {
  z-index: 65;
  min-inline-size: 11rem;
  max-inline-size: calc(100vw - 2rem);
  max-block-size: var(--reka-dropdown-menu-content-available-height);
  overflow: auto;
  padding: .25rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow);

  &__item {
    display: flex;
    align-items: center;
    min-block-size: 2.75rem;
    padding: .35rem .7rem;
    border-radius: var(--radius);
    cursor: pointer;
  }
  &__item[data-highlighted] { background: var(--background); text-decoration: underline; }
  &__item:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
  &__item[data-disabled] { color: var(--muted); cursor: default; }
}
</style>
