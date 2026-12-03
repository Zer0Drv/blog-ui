<template>
  <div class="site-layout min-h-dvh flex flex-col">
    <a class="skip-link" href="#site-content">{{ t('nav.skip') }}</a>
    <header class="site-bar">
      <div class="site-bar-inner">
        <RouterLink to="/" class="site-brand">
          <span class="brand-mark" aria-hidden="true"></span>
          <span>{{ siteName }}</span>
        </RouterLink>
        <nav class="site-navigation" :aria-label="t('nav.site')">
          <RouterLink to="/">{{ t('nav.home') }}</RouterLink>
          <RouterLink to="/archives">{{ t('nav.archives') }}</RouterLink>
          <RouterLink to="/series">{{ t('nav.series') }}</RouterLink>
          <RouterLink v-for="entry in pageNavigation" :key="entry.slug" :to="'/pages/' + entry.slug">{{ entry.title }}</RouterLink>
          <RouterLink v-if="auth.isLoggedIn" to="/feed">{{ t('nav.feed') }}</RouterLink>
        </nav>
        <div class="site-actions flex items-center">
          <form class="site-search" role="search" :aria-label="t('nav.search')" @submit.prevent="onSearch">
            <button type="submit" :aria-label="t('nav.search')">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="5.75"/><path d="m14.4 14.4 4.1 4.1" stroke-linecap="round"/></svg>
            </button>
            <input v-model="searchKeyword" type="search" :aria-label="t('nav.searchArticles')" :placeholder="t('nav.searchArticles')">
          </form>
          <RouterLink class="mobile-search icon-link" to="/search" :aria-label="t('nav.search')">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="5.75"/><path d="m14.4 14.4 4.1 4.1" stroke-linecap="round"/></svg>
          </RouterLink>
          <DisplayPreferences />
          <template v-if="auth.isLoggedIn">
            <RouterLink v-if="auth.canWrite" class="compose-link" to="/editor/new">{{ t('nav.write') }}</RouterLink>
            <RouterLink class="icon-link" to="/notifications" :aria-label="unreadCount ? t('nav.notificationsCount', { count: unreadCount }) : t('nav.notifications')">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M18 9a6 6 0 0 0-12 0c0 6-2 6-2 8h16c0-2-2-2-2-8m-8 11a2 2 0 0 0 4 0" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span v-if="unreadCount" class="unread" aria-hidden="true">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
            </RouterLink>
            <details ref="accountMenu" class="account-menu" @keydown.esc.stop="closeAccountMenu(true)">
              <summary class="user-entry" :aria-label="t('nav.accountMenu', { name: username })">
                <span class="avatar" aria-hidden="true">
                  <img v-if="auth.user?.avatar" :src="resolveUploadUrl(auth.user.avatar)" alt="" width="30" height="30">
                  <span v-else>{{ username.slice(0, 1) }}</span>
                </span>
                <span class="account-name">{{ username }}</span>
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </summary>
              <nav class="account-links" :aria-label="t('nav.account')">
                <RouterLink v-if="auth.isAdmin" to="/admin" @click="closeAccountMenu()">{{ t('nav.admin') }}</RouterLink>
                <RouterLink v-if="auth.canWrite" class="mobile-compose" to="/editor/new" @click="closeAccountMenu()">{{ t('nav.write') }}</RouterLink>
                <RouterLink v-if="auth.canWrite" to="/my/articles" @click="closeAccountMenu()">{{ t('nav.myArticles') }}</RouterLink>
                <RouterLink v-if="auth.canWrite" to="/my/series" @click="closeAccountMenu()">{{ t('nav.mySeries') }}</RouterLink>
                <RouterLink to="/my/favorites" @click="closeAccountMenu()">{{ t('nav.favorites') }}</RouterLink>
                <RouterLink to="/messages" @click="closeAccountMenu()">{{ t('nav.messages') }}</RouterLink>
                <RouterLink to="/settings" @click="closeAccountMenu()">{{ t('nav.settings') }}</RouterLink>
                <RouterLink to="/feed" @click="closeAccountMenu()">{{ t('nav.feed') }}</RouterLink>
                <button type="button" @click="logout">{{ t('nav.logout') }}</button>
              </nav>
            </details>
          </template>
          <RouterLink v-else class="login-link" to="/login">{{ t('nav.login') }}</RouterLink>
        </div>
      </div>
    </header>
    <main id="site-content" tabindex="-1" class="site-content grow min-w-0"
      :class="{ 'site-content--home': route.name === 'home', 'site-content--editor': isEditor }">
      <RouterView :key="isEditor ? route.path : undefined" />
    </main>
    <footer class="site-footer">
      <div class="footer-inner">
        <div class="footer-identity">
          <RouterLink to="/" class="site-brand">
            <span class="brand-mark" aria-hidden="true"></span>
            <span>{{ siteName }}</span>
          </RouterLink>
          <p v-if="siteDescription">{{ siteDescription }}</p>
        </div>
        <div class="footer-links">
          <a href="/api/rss.xml" target="_blank" rel="noopener">RSS</a>
          <a href="/api/atom.xml" target="_blank" rel="noopener">Atom</a>
          <RouterLink :to="auth.isLoggedIn ? '/settings' : '/login?redirect=/settings'">{{ t('nav.subscribe') }}</RouterLink>
          <RouterLink v-if="friendLinksEnabled" to="/links">{{ t('nav.friendLinks') }}</RouterLink>
        </div>
        <span v-if="siteIcp" class="footer-icp">{{ siteIcp }}</span>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useRealtimeTopic } from '../composables/useRealtimeTopic'
import { getUnreadCount } from '../api/notification'
import { resolveUploadUrl } from '../api/upload'
import { onProfileUpdated } from '../utils/profileSync'
import { onUnreadChanged } from '../utils/unreadSync'
import { ensureSiteConfig, useSiteConfig } from '../composables/useSiteConfig'
import { getPageNavigation } from '../api/page'
import type { SiteNavigationItem } from '../api/types'
import DisplayPreferences from '../ui/DisplayPreferences.vue'
import { t } from '../i18n'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const isEditor = computed(() => route.name === 'editor-edit' || route.name === 'editor-new')
const username = computed(() => auth.user?.nickname || auth.user?.username || t('nav.account'))
const pageNavigation = ref<SiteNavigationItem[]>([])
const accountMenu = ref<HTMLDetailsElement | null>(null)
const searchKeyword = ref('')
const { siteName, siteDescription, siteIcp, friendLinksEnabled } = useSiteConfig()
const unreadCount = ref(0)
let navigationSequence = 0
let unreadSequence = 0

async function refreshPageNavigation() {
  const sequence = ++navigationSequence
  try {
    const links = await getPageNavigation()
    if (sequence === navigationSequence) pageNavigation.value = links || []
  } catch {
    if (sequence === navigationSequence) pageNavigation.value = []
  }
}

function onSearch() {
  const keyword = searchKeyword.value.trim()
  if (keyword) void router.push({ path: '/search', query: { keyword } })
}

function closeAccountMenu(restoreFocus = false) {
  if (!accountMenu.value?.open) return
  accountMenu.value.open = false
  if (restoreFocus) accountMenu.value.querySelector('summary')?.focus()
}

function closeAccountOnOutside(event: PointerEvent) {
  const target = event.target
  if (target instanceof Node && !accountMenu.value?.contains(target)) closeAccountMenu()
}

async function logout() {
  closeAccountMenu()
  await auth.logout()
  void router.push('/')
}

async function refreshUnread() {
  if (!auth.isLoggedIn || document.visibilityState !== 'visible') return
  const sequence = ++unreadSequence
  try {
    const data = await getUnreadCount()
    if (sequence === unreadSequence && auth.isLoggedIn) unreadCount.value = Number(data?.count) || 0
  } catch { /* The next realtime or polling update retries the count. */ }
}

useRealtimeTopic('notification', refreshUnread, { poll: refreshUnread, interval: 30000, mode: 'always', pauseWhenHidden: true })
useRealtimeTopic('private_message', refreshUnread, { poll: null })
const offProfileUpdated = onProfileUpdated(() => {
  if (auth.isLoggedIn) void auth.fetchMe().catch(() => {})
})
const offUnreadChanged = onUnreadChanged(refreshUnread)

watch(() => auth.isLoggedIn, loggedIn => {
  if (loggedIn) void refreshUnread()
  else {
    unreadSequence++
    unreadCount.value = 0
  }
})
watch(() => route.path, () => {
  closeAccountMenu()
  void refreshPageNavigation()
})

onMounted(() => {
  void ensureSiteConfig()
  void refreshPageNavigation()
  if (auth.isLoggedIn) void refreshUnread()
  window.addEventListener('page-navigation-changed', refreshPageNavigation)
  document.addEventListener('pointerdown', closeAccountOnOutside)
})
onUnmounted(() => {
  navigationSequence++
  unreadSequence++
  window.removeEventListener('page-navigation-changed', refreshPageNavigation)
  document.removeEventListener('pointerdown', closeAccountOnOutside)
  offProfileUpdated()
  offUnreadChanged()
})
</script>

<style scoped lang="less">
.site-layout {
  --site-edge: clamp(16px, 4.2vw, 68px);
  --site-width: 1440px;
  color: var(--text);
  background: var(--background);
}

.skip-link {
  position: fixed;
  inset: 8px auto auto 8px;
  z-index: var(--layer-skip-link);
  padding: 10px 16px;
  transform: translateY(-130%);
  background: var(--surface);
  color: var(--text);

  &:focus { transform: none; }
}

.site-bar {
  position: sticky;
  top: 0;
  z-index: 60;
  border-bottom: 1px solid var(--border);
  background: color-mix(in srgb, var(--background) 83%, transparent);
  backdrop-filter: blur(18px) saturate(135%);
}

.site-bar-inner {
  max-width: var(--site-width);
  min-height: 72px;
  margin-inline: auto;
  padding-inline: var(--site-edge);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: clamp(12px, 2.4vw, 36px);
}

.site-brand {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 10px;
  color: var(--text);
  text-decoration: none;
  font-size: clamp(1.05rem, 2vw, 1.35rem);
  font-weight: 800;
  letter-spacing: -.045em;
  overflow-wrap: anywhere;
}

.brand-mark {
  position: relative;
  display: block;
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  overflow: hidden;
  background: var(--accent);
  clip-path: polygon(0 0, 100% 0, 100% 67%, 67% 100%, 0 100%);

  &::after {
    position: absolute;
    width: 20px;
    height: 3px;
    left: 1px;
    top: 9px;
    content: '';
    transform: rotate(-46deg);
    background: var(--accent-contrast);
  }
}

.site-navigation {
  display: flex;
  align-items: center;
  gap: clamp(14px, 1.9vw, 28px);
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: thin;

  a {
    position: relative;
    display: inline-flex;
    flex: 0 0 auto;
    min-height: 44px;
    align-items: center;
    color: var(--muted);
    font-size: .88rem;
    font-weight: 600;
    white-space: nowrap;
    text-decoration: none;

    &:hover, &.router-link-exact-active { color: var(--text); }
    &.router-link-exact-active::after {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      bottom: 2px;
      height: 2px;
      background: var(--accent);
    }
  }
}

.site-actions { gap: 7px; }
.site-actions svg { width: 18px; height: 18px; display: block; }
.site-search, .icon-link, .user-entry, .login-link, .compose-link { min-height: 42px; }
.site-search {
  position: relative;
  display: flex;
  align-items: center;
  width: clamp(128px, 14vw, 174px);
  color: var(--muted);

  button {
    position: absolute;
    inset-inline-start: 3px;
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--text);
  }
  input {
    width: 100%;
    min-width: 0;
    min-height: 42px;
    padding: 0 7px 0 38px;
    border: 1px solid var(--control-border);
    border-radius: 6px;
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: .85rem;
  }
}
.icon-link {
  position: relative;
  display: inline-grid;
  place-items: center;
  min-width: 42px;
  border-radius: 6px;
  color: var(--text);
  text-decoration: none;

  &:hover { background: var(--surface); }
}
.mobile-search, .mobile-compose { display: none; }
.login-link, .compose-link {
  display: inline-flex;
  place-items: center;
  padding-inline: 12px;
  border-radius: 6px;
  border: 1px solid var(--border);
  color: var(--text);
  line-height: 1.1;
  font-size: .86rem;
  font-weight: 700;
  text-decoration: none;
}

.compose-link { background: var(--accent); color: var(--accent-contrast); border-color: transparent; }
.unread { position: absolute; top: 3px; right: 1px; padding: 1px 4px; border-radius: 99px; background: var(--danger); color: var(--surface); font-size: .64rem; }
.account-menu { position: relative; }
.user-entry {
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
  list-style: none;
  border-radius: 6px;

  &::-webkit-details-marker { display: none; }
  svg { width: 13px; height: 13px; }
}
.avatar {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  overflow: hidden;
  border-radius: 50%;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-weight: 700;
  font-size: .77rem;

  img { width: 100%; height: 100%; object-fit: cover; }
}
.account-name { max-width: 72px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .83rem; }
.account-links {
  position: absolute;
  right: 0;
  min-width: 176px;
  display: grid;
  gap: 2px;
  margin-top: 7px;
  padding: 6px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: var(--shadow);

  a, button {
    padding: 9px 11px;
    min-height: 38px;
    text-align: start;
    font: inherit;
    font-size: .88rem;
    color: var(--text);
    text-decoration: none;
    border: 0;
    border-radius: 4px;
    background: transparent;
    cursor: pointer;

    &:hover { background: var(--background); }
  }
  button { border-top: 1px solid var(--border); color: var(--danger); }
}

.site-content { width: min(100%, var(--site-width)); margin-inline: auto; padding: clamp(24px, 4.5vw, 72px) var(--site-edge) 72px; box-sizing: border-box; }
.site-content--home { width: 100%; padding: 0 0 clamp(42px, 6vw, 84px); }
.site-content--editor { max-width: 1320px; }
.site-footer { border-top: 1px solid var(--border); color: var(--muted); }
.footer-inner { max-width: var(--site-width); margin-inline: auto; padding: 36px var(--site-edge); display: flex; justify-content: space-between; align-items: flex-start; gap: 18px 36px; flex-wrap: wrap; }
.footer-identity { min-width: 0; overflow-wrap: anywhere; }
.footer-identity p { max-width: 60ch; margin: 10px 0 0; font-size: .88rem; }
.footer-links { display: flex; flex-wrap: wrap; gap: 8px 22px; }
.footer-links a { color: var(--muted); font-size: .86rem; text-decoration-thickness: 1px; text-underline-offset: 4px; }
.footer-links a:hover { color: var(--text); }
.footer-icp { flex: 0 0 100%; font-size: .8rem; overflow-wrap: anywhere; }

@media (max-width: 970px) {
  .site-search { display: none; }
  .mobile-search { display: inline-grid; }
  .account-name { display: none; }
}
@media (max-width: 680px) {
  .site-bar-inner { min-height: 60px; grid-template-columns: minmax(0, 1fr) auto; gap: 0 8px; }
  .site-navigation { grid-column: 1 / -1; grid-row: 2; border-top: 1px solid var(--border); }
  .site-navigation a { min-height: 40px; }
  .site-actions { gap: 2px; }
  .site-actions .icon-link { min-width: 34px; }
  .compose-link { display: none; }
  .mobile-compose { display: block; }
  .site-brand { gap: 6px; }
  .brand-mark { width: 18px; height: 18px; flex-basis: 18px; }
  .brand-mark::after { top: 8px; left: -1px; }
  .footer-inner { padding-block: 26px; }
}
</style>
