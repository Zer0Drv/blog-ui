<template>
  <BitsClickSpark ref="effect" class="blog-click-spark" manual
    :disabled="disabled || prefersReducedMotion" :spark-color="colors" shape="star"
    :spark-count="6" :spark-radius="19" :spark-size="4" :duration="280" @click="activate">
    <slot />
  </BitsClickSpark>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import BitsClickSpark from './bits/ClickSpark.vue'
import { prefersReducedMotion, resolvedTheme } from '../../preferences'

const props = defineProps<{ disabled?: boolean; manual?: boolean }>()
const effect = useTemplateRef<InstanceType<typeof BitsClickSpark>>('effect')
const colors = computed(() => resolvedTheme.value === 'dark' ? ['#edc58a', '#f6e5c1'] : ['#815127', '#863b62'])

function activate(event: MouseEvent) {
  if (!effect.value || props.manual || props.disabled || prefersReducedMotion.value) return
  const control = event.composedPath().find((node): node is Element =>
    node instanceof Element && node.matches('button, a[href], [role="button"]'))
  if (!control || control.matches(':disabled, [aria-disabled="true"]')) return
  const root = effect.value.$el.getBoundingClientRect()
  const target = control.getBoundingClientRect()
  const x = event.detail ? event.clientX : target.left + target.width / 2
  const y = event.detail ? event.clientY : target.top + target.height / 2
  effect.value.spark(x - root.left, y - root.top)
}

function pulse() {
  if (!props.disabled && !prefersReducedMotion.value) effect.value?.spark()
}
defineExpose({ pulse })
</script>

<style scoped>
.blog-click-spark { display: inline-flex; width: auto; height: auto; }
@media (prefers-reduced-motion: reduce) { .blog-click-spark :deep(canvas) { display: none; } }
</style>
