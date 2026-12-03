<template>
  <div class="admin-layout">
    <a class="skip-link" href="#admin-content">{{ t('nav.skip') }}</a>
    <aside class="sidebar">
      <RouterLink to="/admin" class="admin-brand"><span aria-hidden="true"></span>{{ t('nav.admin') }}</RouterLink>
      <AdminNavigation />
    </aside>
    <div class="admin-main stage-backdrop min-w-0">
      <header class="admin-bar flex items-center">
        <DialogRoot v-model:open="mobileOpen">
          <DialogTrigger as-child>
            <button type="button" class="navigation-trigger" :aria-label="t('nav.openAdminNav')">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round"/></svg>
            </button>
          </DialogTrigger>
          <DialogPortal>
            <DialogOverlay class="drawer-overlay" />
            <DialogContent class="drawer-content" :aria-describedby="undefined">
              <div class="drawer-header">
                <DialogTitle class="admin-brand"><span aria-hidden="true"></span>{{ t('nav.admin') }}</DialogTitle>
                <DialogClose as-child><button type="button" :aria-label="t('nav.close')">×</button></DialogClose>
              </div>
              <AdminNavigation @navigate="mobileOpen = false" />
            </DialogContent>
          </DialogPortal>
        </DialogRoot>
        <span class="admin-title">{{ pageTitle }}</span>
        <div class="admin-actions flex items-center">
          <DisplayPreferences />
          <RouterLink to="/" class="back-link">{{ t('nav.backToSite') }} <span aria-hidden="true">↗</span></RouterLink>
        </div>
      </header>
      <main id="admin-content" tabindex="-1" class="admin-content">
        <RouterView :key="route.path" />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, DialogTrigger } from 'reka-ui'
import { t } from '../i18n'
import DisplayPreferences from '../ui/DisplayPreferences.vue'
import AdminNavigation from './AdminNavigation.vue'
import { groups } from './adminNavigation'

const route = useRoute()
const mobileOpen = ref(false)
const paths = groups.flatMap(group => group.items)
const pageTitle = computed(() => t(
  paths.find(item => route.path === item.to || (item.to !== '/admin' && route.path.startsWith(item.to + '/')))?.label
  ?? 'nav.admin'
))
watch(() => route.path, () => { mobileOpen.value = false })
</script>

<style scoped lang="less">
.admin-layout { display: grid; grid-template-columns: minmax(180px, 224px) minmax(0, 1fr); min-height: 100dvh; }
.skip-link { position: fixed; inset: 8px auto auto 8px; z-index: var(--layer-skip-link); padding: 10px 16px; transform: translateY(-130%); color: var(--text); background: var(--surface); }
.skip-link:focus { transform: none; }
.sidebar { position: sticky; top: 0; align-self: start; height: 100dvh; overflow-y: auto; box-sizing: border-box; padding: 16px; border-right: 1px solid var(--border); background: var(--surface); }
.admin-brand { font-family: var(--font-display); display: flex; align-items: center; gap: 10px; margin: 0 0 21px; padding: 0; min-height: 32px; color: var(--text); font-size: 1rem; font-weight: 800; text-decoration: none; }
.admin-brand span { flex: 0 0 23px; width: 23px; height: 28px; background: url('/favicon.svg') center / contain no-repeat; }
.admin-main { background-color: var(--background); }
.admin-bar { position: sticky; z-index: 45; top: 0; gap: 12px; padding: 0 clamp(12px, 3vw, 34px); min-height: 61px; border-bottom: 1px solid var(--border); background: color-mix(in srgb, var(--background) 84%, transparent); backdrop-filter: blur(16px); }
.admin-title { font-size: .88rem; font-weight: 750; }
.admin-actions { margin-inline-start: auto; gap: 9px; }
.back-link { display: inline-flex; align-items: center; gap: 8px; color: var(--text); text-decoration: none; font-size: .86rem; min-height: 40px; }
.back-link span { color: var(--accent); }
.back-link:hover { text-decoration: underline; }
.admin-content { padding: clamp(16px, 3vw, 36px); min-width: 0; }
.navigation-trigger { display: none; }
.drawer-overlay { position: fixed; z-index: 120; inset: 0; background: #090a16a0; }
.drawer-content { position: fixed; z-index: 121; inset: 0 auto 0 0; width: min(315px, calc(100vw - 42px)); box-sizing: border-box; overflow: auto; padding: 16px; background: var(--surface); color: var(--text); box-shadow: var(--shadow); }
.drawer-header { display: flex; align-items: start; justify-content: space-between; gap: 15px; }
.drawer-header button, .navigation-trigger { width: 40px; height: 40px; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 5px; cursor: pointer; font: inherit; }
.navigation-trigger svg { width: 20px; height: 20px; }
@media (max-width: 790px) {
  .admin-layout { grid-template-columns: minmax(0, 1fr); }
  .sidebar { display: none; }
  .navigation-trigger { display: grid; place-items: center; }
  .admin-bar { min-height: 57px; gap: 8px; }
  .admin-content { padding-inline: 12px; }
}
</style>
