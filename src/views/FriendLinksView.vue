<template>
  <section class="friend-links-page">
    <h1 class="page-title">{{ t('nav.friendLinks') }}</h1>
    <p class="page-sub">{{ siteConfigReady && !friendLinksEnabled ? t('public.linksDisabled') : t('public.linksThanks') }}</p>

    <p v-if="loading" role="status" class="page-sub">{{ t('public.loading') }}</p>
    <ul v-if="siteConfigReady && friendLinksEnabled" :aria-busy="loading" class="link-grid">
      <li v-for="link in links" :key="link.id">
        <a class="link-card flex items-center gap-3" :href="link.url" target="_blank" rel="noopener noreferrer">
          <img v-if="link.logo" :src="link.logo" alt="" width="44" height="44" class="link-logo" />
          <span v-else aria-hidden="true" class="link-logo placeholder">{{ link.name?.charAt(0) || '↗' }}</span>
          <div class="link-info min-w-0">
            <span class="link-name">{{ link.name }}</span>
            <span v-if="link.description" class="link-desc">{{ link.description }}</span>
          </div>
          <span class="link-arrow" aria-hidden="true">↗</span>
        </a>
      </li>
    </ul>
    <p v-if="!loading && links.length === 0" class="page-sub">{{ t('public.noLinks') }}</p>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { getFriendLinks } from '../api/friendlink'
import { ensureSiteConfig, useSiteConfig } from '../composables/useSiteConfig'
import { t } from '../i18n'

interface FriendLink { id: number | string; name: string; url: string; logo?: string | null; description?: string | null }

const { friendLinksEnabled, siteConfigReady } = useSiteConfig()
let generation = 0
const links = ref<FriendLink[]>([])
const loading = ref(false)

async function load() {
  const version = ++generation
  loading.value = true
  links.value = []
  try {
    if (!await ensureSiteConfig(true) || !friendLinksEnabled.value) return
    const result = (await getFriendLinks()) || []
    if (version === generation && friendLinksEnabled.value) links.value = result
  } catch { /* The request handler reports the error. */ } finally {
    if (version === generation) loading.value = false
  }
}

onMounted(load)
watch(friendLinksEnabled, enabled => {
  if (enabled) void load()
  else {
    generation++
    links.value = []
    loading.value = false
  }
})
</script>

<style scoped lang="less">
.friend-links-page { max-width: 1080px; margin-inline: auto; }
.page-title { margin: 0; line-height: 1.05; font-size: clamp(2.6rem, 6vw, 5rem); font-weight: 820; letter-spacing: -.055em; }
.page-sub { margin: 14px 0 24px; color: var(--muted); }
.link-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 276px), 1fr)); padding: 0; list-style: none; gap: 12px; }
.link-card { padding: 17px; min-height: 82px; box-sizing: border-box; text-decoration: none; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); color: var(--text); }
.link-card:hover { border-color: var(--accent); }
.link-logo { width: 44px; height: 44px; border-radius: 7px; object-fit: cover; flex: none; }
.placeholder { display: grid; place-items: center; color: var(--accent); background: color-mix(in srgb, var(--accent) 11%, var(--background)); font-size: 1.25rem; font-weight: 800; }
.link-info { display: grid; gap: 4px; overflow-wrap: anywhere; }
.link-name { font-weight: 750; }
.link-desc { font-size: .84rem; color: var(--muted); }
.link-arrow { margin-inline-start: auto; color: var(--accent); }
</style>
