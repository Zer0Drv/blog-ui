<template>
  <section class="user-profile">
    <header v-if="profile" class="profile-header">
      <span class="profile-avatar" aria-hidden="true">
        <img v-if="profile.avatar" :src="resolveUploadUrl(profile.avatar)" width="72" height="72" alt="">
        <span v-else>{{ (profile.nickname || profile.username || '?').slice(0, 1) }}</span>
      </span>
      <div class="min-w-0">
        <h1>{{ profile.nickname || profile.username }}</h1>
        <p>{{ profile.bio || t('public.noBio') }}</p>
        <div class="stats flex flex-wrap items-center gap-3">
          <button type="button" aria-haspopup="dialog" @click="openFollowList('followers')">{{ t('public.followers') }} {{ profile.followerCount || 0 }}</button>
          <button type="button" aria-haspopup="dialog" @click="openFollowList('following')">{{ t('public.following') }} {{ profile.followingCount || 0 }}</button>
          <span>{{ t('public.articles') }} {{ profile.articleCount || 0 }}</span>
        </div>
      </div>
      <div v-if="!isSelf" class="actions flex flex-wrap gap-2">
        <button type="button" :class="{ primary: !profile.followed }" :aria-pressed="Boolean(profile.followed)"
          :disabled="following" @click="toggleFollow">{{ t(profile.followed ? 'public.followed' : 'public.follow') }}</button>
        <button type="button" @click="onSendMessage">{{ t('public.sendMessage') }}</button>
      </div>
    </header>
    <p v-else-if="profileLoading" role="status">{{ t('public.loading') }}</p>
    <p v-else>{{ t('public.profileMissing') }}</p>

    <UiDialog v-model="followDialog.visible" :title="t(followDialog.type === 'followers' ? 'public.followers' : 'public.following')">
      <p v-if="followDialog.loading" role="status">{{ t('public.loading') }}</p>
      <div v-else>
        <p v-if="!followDialog.list.length">{{ t(followDialog.type === 'followers' ? 'public.noFollowers' : 'public.noFollowing') }}</p>
        <ul v-else class="follow-list">
          <li v-for="user in followDialog.list" :key="user.id">
            <RouterLink :to="'/users/' + user.id" class="follow-item" @click="followDialog.visible = false">
              <span class="profile-avatar follow-avatar" aria-hidden="true">
                <img v-if="user.avatar" :src="resolveUploadUrl(user.avatar)" width="36" height="36" alt="">
                <span v-else>{{ (user.nickname || user.username || '?').slice(0, 1) }}</span>
              </span>
              <span class="min-w-0">
                <strong>{{ user.nickname || user.username }}</strong>
                <span v-if="user.bio" class="follow-bio">{{ user.bio }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <UiPagination v-if="followDialog.total > followDialog.size" v-model:current-page="followDialog.page"
          :total="followDialog.total" :page-size="followDialog.size" @current-change="loadFollowList" />
      </div>
    </UiDialog>

    <section v-if="profile || profileLoading" class="profile-articles" aria-labelledby="profile-articles-title" :aria-busy="articlesLoading">
      <h2 id="profile-articles-title">{{ t('public.articles') }}</h2>
      <p v-if="articlesLoading" role="status">{{ t('public.loading') }}</p>
      <template v-else>
        <p v-if="!articles.length" class="muted">{{ t('public.noArticles') }}</p>
        <article v-for="article in articles" :key="article.id" class="article-card">
          <img v-if="article.cover" :src="resolveUploadUrl(article.cover)" class="cover" alt="" loading="lazy">
          <div class="min-w-0">
            <h3><RouterLink :to="articlePath(article)">{{ article.title }}</RouterLink></h3>
            <p v-if="article.summary" class="summary">{{ article.summary }}</p>
            <div class="meta flex flex-wrap items-center gap-3">
              <time v-if="article.publishTime || article.createTime" :datetime="article.publishTime || article.createTime || ''">{{ formatDate(article.publishTime || article.createTime || '') }}</time>
              <span v-if="article.categoryName">{{ article.categoryName }}</span>
            </div>
          </div>
        </article>
        <UiPagination v-if="total > 0" v-model:current-page="page" v-model:page-size="size" :total="total"
          :page-sizes="[10, 20, 50]" @current-change="loadArticles" @size-change="onSizeChange" />
      </template>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { getUserProfile, follow, unfollow, pageUserArticles, listFollowers, listFollowing } from '../api/social'
import type { ArticleSummary, UserProfile, UserSummary } from '../api/types'
import { resolveUploadUrl } from '../api/upload'
import { useAuthStore } from '../stores/auth'
import { onProfileUpdated } from '../utils/profileSync'
import { articlePath } from '../utils/articleLink'
import { useDocumentTitle } from '../composables/useDocumentTitle'
import UiDialog from '../ui/UiDialog.vue'
import UiPagination from '../ui/UiPagination.vue'
import { notify } from '../ui/feedback'
import { formatDate, t } from '../i18n'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { setTitle } = useDocumentTitle()
const userId = computed(() => {
  const param = route.params.id
  return (Array.isArray(param) ? param[0] : param) ?? ''
})
const profile = ref<UserProfile | null>(null)
const profileLoading = ref(true)
const following = ref(false)
const articles = ref<ArticleSummary[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const articlesLoading = ref(false)
let profileRequest = 0
let articleRequest = 0
let followersRequest = 0
const isSelf = computed(() => auth.user && profile.value && String(auth.user.id) === String(profile.value.id))

async function loadProfile() {
  const current = ++profileRequest
  profileLoading.value = true
  try {
    const result = await getUserProfile(userId.value)
    if (current !== profileRequest) return
    profile.value = result
    setTitle(result?.nickname || result?.username)
  } catch { /* The request handler reports the error. */ } finally {
    if (current === profileRequest) profileLoading.value = false
  }
}

async function loadArticles() {
  const current = ++articleRequest
  articlesLoading.value = true
  try {
    const data = await pageUserArticles(userId.value, page.value, size.value)
    if (current !== articleRequest) return
    articles.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* The request handler reports the error. */ } finally {
    if (current === articleRequest) articlesLoading.value = false
  }
}

function onSizeChange() {
  page.value = 1
  void loadArticles()
}

function requireLogin() {
  if (auth.isLoggedIn) return true
  notify.info(t('public.signInFirst'))
  void router.push('/login')
  return false
}

async function toggleFollow() {
  const target = profile.value
  if (!target || following.value || !requireLogin()) return
  const id = userId.value
  following.value = true
  try {
    const next = !target.followed
    await (next ? follow(id) : unfollow(id))
    if (id !== userId.value || profile.value !== target) return
    target.followed = next
    target.followerCount = Math.max(0, (target.followerCount || 0) + (next ? 1 : -1))
    notify.success(t(next ? 'public.followSuccess' : 'public.unfollowSuccess'))
  } catch { /* The request handler reports the error. */ } finally {
    if (id === userId.value) following.value = false
  }
}

type FollowType = 'followers' | 'following'
type FollowUser = UserSummary & { bio?: string }
const followDialog = reactive({
  visible: false, type: 'followers' as FollowType, list: [] as FollowUser[], page: 1, size: 10, total: 0, loading: false
})

function openFollowList(type: FollowType) {
  followDialog.type = type
  followDialog.page = 1
  followDialog.list = []
  followDialog.total = 0
  followDialog.visible = true
  void loadFollowList()
}
async function loadFollowList() {
  const current = ++followersRequest
  followDialog.loading = true
  try {
    const fetch = followDialog.type === 'followers' ? listFollowers : listFollowing
    const data = await fetch(userId.value, followDialog.page, followDialog.size)
    if (current !== followersRequest) return
    followDialog.list = data.records || []
    followDialog.total = Number(data.total) || 0
  } catch { /* The request handler reports the error. */ } finally {
    if (current === followersRequest) followDialog.loading = false
  }
}

function onSendMessage() {
  if (requireLogin()) void router.push('/messages?peerId=' + userId.value)
}

function init() {
  profile.value = null
  articles.value = []
  total.value = 0
  page.value = 1
  following.value = false
  followDialog.visible = false
  followersRequest++
  void loadProfile()
  void loadArticles()
}

watch(userId, init)
onMounted(init)
const offProfileUpdated = onProfileUpdated(loadProfile)
onUnmounted(() => {
  profileRequest++
  articleRequest++
  followersRequest++
  offProfileUpdated()
})
</script>

<style scoped lang="less">
.user-profile { max-width: 1020px; margin-inline: auto; }
.profile-header { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; padding: clamp(18px, 4vw, 36px); align-items: start; gap: 16px clamp(13px, 3.5vw, 25px); border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); overflow-wrap: anywhere; }
.profile-header h1 { margin: 0; font-size: clamp(2rem, 4.8vw, 4rem); font-weight: 835; line-height: 1; letter-spacing: -.045em; }
.profile-header p { margin: 10px 0 16px; color: var(--muted); }
.profile-avatar { display: grid; width: 72px; height: 72px; flex: none; place-items: center; border-radius: 50%; overflow: hidden; background: color-mix(in srgb, var(--accent) 14%, var(--surface)); color: var(--accent); font-size: 1.72rem; font-weight: 800; }
.profile-avatar img { width: 100%; height: 100%; object-fit: cover; }
.follow-avatar { width: 36px; height: 36px; font-size: .91rem; }
.stats { color: var(--muted); font-size: .86rem; }
.stats button, .actions button { min-height: 40px; padding: 7px 12px; border: 1px solid var(--border); border-radius: 4px; color: var(--text); background: var(--surface); font: inherit; font-size: .87rem; cursor: pointer; }
:is(.stats, .actions) button:hover { border-color: var(--accent); }
.actions .primary { color: var(--accent-contrast); background: var(--accent); border-color: var(--accent); }
.follow-list { margin: 0 0 12px; padding: 0; list-style: none; }
.follow-item { display: flex; align-items: center; gap: 10px; padding: 9px 0; color: var(--text); text-decoration: none; border-bottom: 1px solid var(--border); overflow-wrap: anywhere; }
.follow-item:hover strong { text-decoration: underline; }
.follow-bio { display: block; color: var(--muted); font-size: .84rem; margin-top: 3px; }
.profile-articles { margin-top: 30px; }
.profile-articles h2 { margin: 0 0 11px; font-size: clamp(1.45rem, 3.3vw, 2.55rem); letter-spacing: -.035em; }
.article-card { display: flex; align-items: flex-start; gap: clamp(10px, 2vw, 20px); padding: 16px 0; border-top: 1px solid var(--border); overflow-wrap: anywhere; }
.article-card h3 { margin: 0; font-size: 1.18rem; }
.article-card a { color: var(--text); text-decoration: none; }
.article-card a:hover { text-decoration: underline; }
.cover { width: clamp(76px, 24vw, 142px); aspect-ratio: 1.5; object-fit: cover; border-radius: 4px; }
.summary { margin: 8px 0; color: var(--muted); line-height: 1.6; }
.meta, .muted { color: var(--muted); font-size: .87rem; }
@media (max-width: 650px) { .profile-header { grid-template-columns: auto minmax(0, 1fr); } .actions { grid-column: 1 / -1; } }
@media (max-width: 380px) { .profile-avatar { width: 56px; height: 56px; } .follow-avatar { width: 36px; height: 36px; } }
</style>
