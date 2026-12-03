<template>
  <section class="ui-panel" :aria-busy="loading">
    <header class="header">
      <h1>{{ t('subscriptionStats.title') }}</h1>
      <button class="ui-button" type="button" :disabled="loading" @click="load">{{ t('common.refresh') }}</button>
    </header>
    <dl class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <div v-for="key in statistics" :key="key" class="stat">
        <dt>{{ t('subscriptionStats.' + key) }}</dt>
        <dd>{{ formatNumber(stats[key] || 0) }}</dd>
      </div>
    </dl>
    <p>{{ t('subscriptionStats.help') }}</p>
  </section>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getSubscriptionStats } from '../../api/subscription'
import { formatNumber, t } from '../../i18n'
const stats = ref<Partial<Awaited<ReturnType<typeof getSubscriptionStats>>>>({})
const loading = ref(false)
const statistics = ['subscribers', 'pendingArticles', 'notifications', 'emailsSent', 'emailsDev', 'failed'] as const
async function load() {
  loading.value = true
  try { stats.value = await getSubscriptionStats() }
  catch { /* 拦截器已提示 */ } finally { loading.value = false }
}
onMounted(load)
</script>
<style scoped lang="less">
.header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .6rem; }
h1 { margin: 0; font-size: clamp(1.35rem, 3vw, 2rem); }
p, dt { color: var(--muted); }
.stat { border: 1px solid var(--border); padding: .75rem; border-radius: var(--radius); background: var(--surface-raised); }
dd { margin: .15rem 0 0; font: 700 1.5rem/1.2 var(--font-mono); }
</style>
