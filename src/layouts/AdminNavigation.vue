<template>
  <nav class="admin-navigation" :aria-label="t('nav.admin')">
    <section v-for="group in groups" :key="group.label" class="admin-nav-group">
      <h2>{{ t(group.label) }}</h2>
      <RouterLink v-for="item in group.items" :key="item.to" :to="item.to"
        active-class="" :class="{ current: isActive(item.to) }"
        :aria-current="isActive(item.to) ? 'page' : undefined"
        @click="emit('navigate')">
        {{ t(item.label) }}
      </RouterLink>
    </section>
  </nav>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { t } from '../i18n'
import { groups } from './adminNavigation'

const emit = defineEmits<{ navigate: [] }>()
const route = useRoute()

function isActive(path: string) {
  return route.path === path || (path !== '/admin' && route.path.startsWith(path + '/'))
}
</script>

<style scoped lang="less">
.admin-navigation { display: grid; gap: 18px; }
.admin-nav-group {
  border-top: 1px solid var(--border);
  padding-top: 11px;

  h2 { margin: 0 0 5px; font-size: .74rem; font-weight: 700; letter-spacing: .07em; color: var(--muted); }
  a {
    display: block;
    min-height: 38px;
    padding: 9px 11px;
    box-sizing: border-box;
    border-radius: 5px;
    color: var(--text);
    font-size: .89rem;
    line-height: 1.3;
    text-decoration: none;

    &:hover { background: var(--background); }
    &.current { background: color-mix(in srgb, var(--accent) 13%, var(--surface)); color: var(--accent); font-weight: 750; }
  }
}
</style>
