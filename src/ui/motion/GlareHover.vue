<template>
  <BitsGlareHover class="blog-glare" glare-color="var(--metal)" :glare-opacity=".22"
    :glare-size="24" :transition-duration="420" :rim-glint="false" :disabled="paused || prefersReducedMotion">
    <slot />
  </BitsGlareHover>
</template>

<script setup lang="ts">
import BitsGlareHover from './bits/GlareHover.vue'
import { prefersReducedMotion } from '../../preferences'

defineProps<{ paused?: boolean }>()
</script>

<style scoped>
.blog-glare { display: block; border: 0; overflow: visible; }
.blog-glare :deep(.glare-hover__glare) { overflow: clip; }
</style>
