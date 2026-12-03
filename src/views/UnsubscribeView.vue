<template>
  <section class="ui-panel unsubscribe" aria-labelledby="unsubscribe-title">
    <h1 id="unsubscribe-title">{{ t('unsubscribeView.title') }}</h1>
    <p v-if="done" role="status">{{ t('unsubscribeView.done') }}</p>
    <template v-else>
      <p>{{ t('unsubscribeView.description') }}</p>
      <p v-if="!token" id="unsubscribe-error" role="alert">{{ t('unsubscribeView.invalid') }}</p>
      <button
        class="ui-button ui-button--primary"
        type="button"
        :aria-busy="loading"
        :aria-describedby="!token ? 'unsubscribe-error' : undefined"
        :disabled="loading || !token"
        @click="confirm"
      >{{ t('unsubscribeView.confirm') }}</button>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { unsubscribe } from '../api/subscription'
import { t } from '../i18n'

const route = useRoute()
const token = computed(() => {
  const value = route.query.token
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value) ? value : null
})
const done = ref(false)
const loading = ref(false)
let sequence = 0
watch(token, () => {
  sequence++
  loading.value = false
  done.value = false
}, { flush: 'sync' })

async function confirm() {
  if (!token.value || loading.value) return
  const current = ++sequence
  loading.value = true
  try {
    await unsubscribe(token.value)
    if (current === sequence) done.value = true
  } catch { /* The HTTP layer reports request errors. */ }
  finally { if (current === sequence) loading.value = false }
}

onBeforeUnmount(() => { sequence++ })
</script>

<style scoped lang="less">
.unsubscribe {
  display: grid;
  gap: 1rem;
  max-width: 35rem;
  padding: clamp(1.1rem, 3vw, 2rem);
  margin: clamp(.5rem, 4vw, 2.5rem) auto;
}
.unsubscribe h1 { margin: 0; font-size: clamp(1.5rem, 3vw, 2rem); line-height: 1.2; }
.unsubscribe p { margin: 0; color: var(--muted); }
.unsubscribe [role='alert'] { color: var(--danger); }
.unsubscribe button { justify-self: start; }
</style>
