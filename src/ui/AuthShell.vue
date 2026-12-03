<template>
  <main class="auth-shell">
    <header class="auth-header">
      <a href="/" class="auth-brand">{{ siteName }}</a>
      <DisplayPreferences />
    </header>
    <div class="auth-content" :class="{ narrow }">
      <section class="auth-panel ui-panel">
        <slot />
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
import { useSiteConfig } from '../composables/useSiteConfig'
import DisplayPreferences from './DisplayPreferences.vue'

defineProps<{ narrow?: boolean }>()
const { siteName } = useSiteConfig()
</script>

<style scoped lang="less">
.auth-shell {
  min-height: 100dvh;
  background:
    radial-gradient(ellipse at 83% 5%, var(--accent-soft), transparent 52%),
    var(--background);
}

.auth-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  max-width: 80rem;
  min-height: var(--header-height);
  margin-inline: auto;
  padding-inline: clamp(.9rem, 4vw, 3rem);
  border-bottom: 1px solid var(--border);
}

.auth-brand { color: var(--text); font-size: 1.15rem; font-weight: 800; text-decoration: none; }
.auth-content { width: min(100% - 1.75rem, 37rem); margin: clamp(1.5rem, 7vh, 5rem) auto 0; padding-bottom: 2rem; }
.auth-content.narrow { width: min(100% - 1.75rem, 30rem); }
.auth-panel { padding: clamp(1.15rem, 5vw, 2.5rem); box-shadow: var(--shadow); }
</style>
