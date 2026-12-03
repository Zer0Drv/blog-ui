<template>
  <span class="ui-avatar" :style="{ '--avatar-size': size + 'px' }" aria-hidden="true">
    <img v-if="src && !failed" :src="src" alt="" @error="failed = true" />
    <span v-else><slot>{{ name?.trim().slice(0, 1) }}</slot></span>
  </span>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
const props = withDefaults(defineProps<{ src?: string | null; name?: string | null; size?: number }>(), { size: 36, name: '' })
const failed = ref(false)
watch(() => props.src, () => { failed.value = false })
</script>

<style scoped lang="less">
.ui-avatar {
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: var(--avatar-size);
  height: var(--avatar-size);
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--background);
  color: var(--text);
  font-size: .75rem;

  img { width: 100%; height: 100%; object-fit: cover; }
}
</style>
