<template>
  <nav class="admin-navigation" :aria-label="t('nav.admin')">
    <section v-for="group in groups" :key="group.label" class="admin-nav-group">
      <h2>{{ t(group.label) }}</h2>
      <PillNavLink v-for="item in group.items" :key="item.to" row :to="item.to" :label="t(item.label)"
        active-class=""
        :aria-current="isActive(item.to) ? 'page' : undefined"
        @click="emit('navigate')" />
    </section>
  </nav>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { t } from '../i18n'
import PillNavLink from '../ui/motion/bits/PillNavLink.vue'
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
  display: grid;
  gap: 2px;
  border-top: 1px solid var(--border);
  padding-top: 11px;

  h2 { margin: 0 0 5px; font-size: .74rem; font-weight: 700; letter-spacing: .07em; color: var(--muted); }
}
</style>
