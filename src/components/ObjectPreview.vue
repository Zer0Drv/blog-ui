<template>
  <div class="object-preview">
    <template v-if="safeSrc">
      <button type="button" class="preview-button" :aria-label="previewLabel" @click="open = true">
        <img v-show="!failed" :src="safeSrc" :alt="label ?? ''" @error="failed = true" />
        <span v-if="failed" role="status">{{ t('components.preview.unavailable') }}</span>
      </button>
      <a v-if="safeOriginal" :href="safeOriginal" target="_blank" rel="noopener noreferrer">{{ t(download ? 'components.preview.download' : 'components.preview.original') }}</a>
      <UiDialog v-model="open" :title="previewLabel" width="60rem">
        <img :src="safeSrc" :alt="label ?? ''" class="preview-large" />
      </UiDialog>
    </template>
    <span v-else>{{ t('components.preview.empty') }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { t } from '../i18n'
import UiDialog from '../ui/UiDialog.vue'

const props = defineProps<{ src?: string | null; original?: string | null; label?: string; download?: boolean }>()
const previewLabel = computed(() => props.label || t('components.preview.label'))
const open = ref(false)
const failed = ref(false)

function safe(value?: string | null) {
  if (!value) return ''
  try {
    const url = new URL(value, window.location.origin)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}
const safeSrc = computed(() => safe(props.src))
const safeOriginal = computed(() => safe(props.original || props.src))
watch(safeSrc, () => { failed.value = false })
</script>

<style scoped lang="less">
.object-preview { display: flex; flex-direction: column; align-items: flex-start; gap: .5rem; font-size: .875rem; }
.preview-button { min-width: 3.5rem; min-height: 3.5rem; padding: 0; border: 1px solid var(--border); background: var(--surface); color: var(--text); cursor: zoom-in; }
.preview-button img { display: block; width: 3.5rem; height: 3.5rem; object-fit: cover; }
.preview-large { display: block; margin-inline: auto; max-width: 100%; max-height: 65dvh; object-fit: contain; }
</style>
