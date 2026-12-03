<template>
  <span class="file-picker" @click="choose">
    <input ref="input" type="file" :accept="accept" hidden @change="upload" />
    <slot />
  </span>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue'

const props = defineProps<{ accept?: string; request: (input: { file: File }) => unknown }>()
const input = useTemplateRef<HTMLInputElement>('input')

function choose(event: MouseEvent) {
  if (event.target !== input.value) input.value?.click()
}

function upload(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const file = event.target.files?.[0]
  event.target.value = ''
  if (file) void props.request({ file })
}
</script>

<style scoped lang="less">
.file-picker { display: inline-flex; align-items: center; }
</style>
