<template>
  <div class="detail" :aria-busy="loading">
    <p v-if="loading" class="reading-placeholder reading-placeholder--loading" role="status">{{ t('public.loading') }}</p>
    <section v-else-if="article?.passwordRequired" class="password-gate ui-panel" aria-labelledby="password-gate-title">
      <h1 id="password-gate-title">{{ t('public.passwordRequired') }}</h1>
      <p>{{ t('public.passwordIntro') }}</p>
      <form class="grid gap-3" @submit.prevent="unlockArticle">
        <label for="article-password">{{ t('public.password') }}</label>
        <div class="password-field flex items-center gap-2">
          <input id="article-password" v-model="accessPassword" class="ui-field" :type="showPassword ? 'text' : 'password'" maxlength="64"
            autocomplete="off" :placeholder="t('public.enterPassword')">
          <button type="button" class="ui-button" :aria-pressed="showPassword" @click="showPassword = !showPassword">
            {{ t(showPassword ? 'public.hidePassword' : 'public.showPassword') }}
          </button>
        </div>
        <CaptchaInput v-if="captchaRequired" ref="captchaRef" v-model="captcha" scene="article-password" />
        <button type="submit" class="ui-button password-submit" :disabled="unlocking">{{ t('public.unlock') }}</button>
      </form>
    </section>
    <template v-else-if="article">
      <article class="reading-card" :class="{ 'reading-dark': readingTheme === 'dark' }" :data-reading-theme="readingTheme">
        <header class="reading-header">
          <h1 class="title">{{ article.title }}</h1>
          <div class="meta flex flex-wrap items-center gap-3">
            <RouterLink v-if="article.author?.id != null" class="author" :to="'/users/' + article.author.id">
              {{ article.author.nickname || article.author.username }}
            </RouterLink>
            <span v-else-if="article.author" class="author">{{ article.author.nickname || article.author.username }}</span>
            <button v-if="showFollow" type="button" class="ui-button" :aria-pressed="authorFollowed" :disabled="followLoading" @click="toggleFollowAuthor">
              {{ t(authorFollowed ? 'public.followed' : 'public.follow') }}
            </button>
            <time v-if="publishedTime" :datetime="publishedTime">{{ t('public.publishedAt', { date: formatDate(publishedTime) }) }}</time>
            <span v-if="article.categoryName" class="metadata-tag">{{ article.categoryName }}</span>
            <span v-for="tag in article.tags || []" :key="tag.id" class="metadata-tag">{{ tag.name }}</span>
            <template v-if="canManage">
              <span v-if="article.status" class="metadata-tag">{{ t(statusLabels[article.status]) }}</span>
              <RouterLink class="text-link" :to="'/editor/' + article.id">{{ t('public.edit') }}</RouterLink>
            </template>
            <button v-if="canManage || article.visibility === 'PUBLIC' || !article.visibility" type="button" class="text-action"
              :disabled="exporting" @click="onExport">{{ t('public.export') }}</button>
          </div>
          <img v-if="article.cover" :src="resolveUploadUrl(article.cover)" class="cover" alt="" fetchpriority="high" decoding="async">
        </header>
        <div class="reading-layout" :class="{ 'has-toc': hasToc }">
          <aside v-if="hasToc" class="toc-aside" :aria-label="t('public.contents')">
            <details class="toc-box" :open="wideToc">
              <summary class="toc-title">{{ t('public.contents') }}</summary>
              <MdCatalog v-if="isMarkdown" :editor-id="previewId" :theme="readingTheme" :scroll-element-offset-top="wideToc ? 86 : 108" />
              <ul v-else class="toc-list">
                <li v-for="item in tocItems" :key="item.id" :class="'toc-lv-' + item.level">
                  <a class="toc-link" :href="'#' + item.id" @click.prevent="scrollToHeading(item)">{{ item.text }}</a>
                </li>
              </ul>
            </details>
          </aside>
          <div class="reading-main min-w-0">
            <div class="reading-tools flex flex-wrap items-center gap-3">
              <span>{{ t('public.readingMinutes', { minutes }) }}</span>
              <label class="progress-label">
                <span>{{ t('public.readingProgress') }} {{ progress }}%</span>
                <progress :value="progress" max="100" :aria-label="t('public.readingProgress')" />
              </label>
              <button v-if="resume !== null" type="button" class="ui-button" @click="continueReading">{{ t('public.resume') }}</button>
              <details class="reading-preferences">
                <summary>{{ t('public.readingSettings') }}</summary>
                <div class="reading-options">
                  <div class="ui-form-field">
                    <label for="reading-theme">{{ t('public.theme') }}</label>
                    <select id="reading-theme" v-model="preferences.theme">
                      <option value="system">{{ t('public.followSite') }}</option>
                      <option value="light">{{ t('common.light') }}</option>
                      <option value="dark">{{ t('common.dark') }}</option>
                    </select>
                  </div>
                  <div class="ui-form-field">
                    <label for="reading-size">{{ t('public.fontSize') }}</label>
                    <select id="reading-size" v-model="preferences.size">
                      <option value="small">{{ t('public.small') }}</option>
                      <option value="normal">{{ t('public.normal') }}</option>
                      <option value="large">{{ t('public.large') }}</option>
                    </select>
                  </div>
                  <div class="ui-form-field">
                    <label for="reading-spacing">{{ t('public.spacing') }}</label>
                    <select id="reading-spacing" v-model="preferences.spacing">
                      <option value="normal">{{ t('public.normal') }}</option>
                      <option value="relaxed">{{ t('public.relaxed') }}</option>
                    </select>
                  </div>
                </div>
              </details>
            </div>
            <div ref="readingBody" class="reading-body" tabindex="-1"
              :class="['reading-size-' + preferences.size, 'reading-spacing-' + preferences.spacing]">
              <MdContentPreview v-if="isMarkdown" :content="article.content || ''"
                :editor-id="previewId" :theme="readingTheme" @get-catalog="onGetCatalog" />
              <div v-else ref="richtextRef" class="richtext" v-html="sanitizedContent" />
            </div>
            <div v-if="!article.visibility || article.visibility === 'PUBLIC'" class="interaction-bar flex flex-wrap items-center gap-3">
              <span class="stat">{{ t('public.views', { count: article.viewCount || 0 }) }}</span>
              <ClickSpark :disabled="liking || !auth.isLoggedIn">
                <button type="button" class="ui-button" :aria-pressed="Boolean(article.liked)" :disabled="liking" @click="toggleLike">
                  {{ t(article.liked ? 'public.liked' : 'public.like') }} {{ article.likeCount || 0 }}
                </button>
              </ClickSpark>
              <ClickSpark ref="favoriteMotion" manual>
                <button type="button" class="ui-button" :aria-pressed="Boolean(article.favorited)" :disabled="favoriting" @click="toggleFavorite">
                  {{ t(article.favorited ? 'public.favorited' : 'public.favorite') }} {{ article.favoriteCount || 0 }}
                </button>
              </ClickSpark>
              <span class="stat">{{ t('public.comments', { count: article.commentCount || 0 }) }}</span>
            </div>
          </div>
        </div>
      </article>
      <div class="reading-after">
        <ArticleSeriesNavigation v-if="article.visible === true" :key="article.id" :article-id="article.id" />
        <CommentSection v-if="!article.visibility || article.visibility === 'PUBLIC'" :article-id="article.id" @change="onCommentChange" />
      </div>
    </template>
    <p v-else class="reading-placeholder">{{ t('public.articleMissing') }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { MdCatalog } from 'md-editor-v3'
import { getArticle, getArticleBySlug, exportArticle, verifyArticlePassword } from '../api/article'
import { likeArticle, unlikeArticle, favoriteArticle, unfavoriteArticle } from '../api/interaction'
import { follow, unfollow, getUserProfile } from '../api/social'
import type { Article, ArticleStatus } from '../api/types'
import { resolveUploadUrl } from '../api/upload'
import { sanitizeHtml } from '../utils/sanitize'
import { useAuthStore } from '../stores/auth'
import { useDocumentTitle } from '../composables/useDocumentTitle'
import { readingMinutes, useArticleReading } from '../composables/useArticleReading'
import { loadArticleMetadata } from '../utils/articleMetadata'
import { recordPublicArticleRead } from '../utils/articleAnalytics'
import CommentSection from '../components/CommentSection.vue'
import MdContentPreview from '../components/MdContentPreview.vue'
import CaptchaInput from '../components/CaptchaInput.vue'
import ArticleSeriesNavigation from '../components/ArticleSeriesNavigation.vue'
import ClickSpark from '../ui/motion/ClickSpark.vue'
import { notify } from '../ui/feedback'
import { prefersReducedMotion } from '../preferences'
import { formatDate, t } from '../i18n'

interface HeadingLink { id: string; text: string; level: number }

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { setTitle } = useDocumentTitle()
const article = ref<Article | null>(null)
const readingBody = ref<HTMLElement | null>(null)
const { preferences, theme: readingTheme, progress, resume, continueReading, updateLayout } =
  useArticleReading(article, readingBody)
const loading = ref(true)
const wideToc = ref(false)
let tocMedia: MediaQueryList | undefined
const previewId = computed(() => 'preview-' + (route.params.id || route.params.slug))
const accessPassword = ref('')
const accessToken = ref('')
const unlocking = ref(false)
const showPassword = ref(false)
const captchaRequired = ref(false)
const captchaRef = ref<InstanceType<typeof CaptchaInput> | null>(null)
const captcha = ref({ captchaId: '', captchaCode: '' })
let loadSequence = 0
let unlockSequence = 0

const statusLabels: Record<ArticleStatus, string> = {
  DRAFT: 'public.draft', PUBLISHED: 'public.published', OFFLINE: 'public.offline'
}

async function unlockArticle() {
  if (!article.value?.passwordRequired || unlocking.value) return
  if (!accessPassword.value) { notify.warning(t('public.enterPassword')); return }
  const sequence = loadSequence
  const attempt = ++unlockSequence
  unlocking.value = true
  try {
    const grant = await verifyArticlePassword(article.value.id, { password: accessPassword.value, ...captcha.value })
    if (sequence !== loadSequence) return
    accessToken.value = grant.accessToken
    accessPassword.value = ''
    showPassword.value = false
    await loadArticle()
  } catch (error: unknown) {
    if (sequence !== loadSequence) return
    if (error && typeof error === 'object' && 'code' in error && String(error.code) === '40066') {
      captchaRequired.value = true
    }
    void captchaRef.value?.refresh()
  } finally {
    if (attempt === unlockSequence) unlocking.value = false
  }
}

const isMarkdown = computed(() => article.value?.editorType === 'MARKDOWN')
const publishedTime = computed(() => article.value?.publishTime || article.value?.createTime)
const sanitizedContent = computed(() => sanitizeHtml(article.value?.content || ''))
const minutes = computed(() => {
  if (isMarkdown.value) return readingMinutes((article.value?.content || '').replace(/\[([^\[\]\r\n]*)\]\([^)\r\n]*\)/g, '$1'))
  const template = document.createElement('template')
  template.innerHTML = sanitizedContent.value
  return readingMinutes(template.content.textContent || '')
})

const canManage = computed(() => {
  if (!auth.user || !article.value) return false
  return auth.isAdmin || (auth.canWrite && String(auth.user.id) === String(article.value.author?.id))
})
const exporting = ref(false)

async function onExport() {
  if (!article.value || exporting.value) return
  exporting.value = true
  try {
    await exportArticle(article.value.id, article.value.editorType === 'MARKDOWN' ? 'md' : 'html')
  } catch { /* The request handler reports the error. */ } finally { exporting.value = false }
}

const mdCatalogList = ref<unknown[]>([])
const tocItems = ref<HeadingLink[]>([])
const richtextRef = ref<HTMLElement | null>(null)
const hasToc = computed(() => isMarkdown.value ? mdCatalogList.value.length > 0 : tocItems.value.length > 0)

function onGetCatalog(list: unknown) {
  mdCatalogList.value = Array.isArray(list) ? list : []
  updateLayout()
}

function buildRichtextToc() {
  const headings = richtextRef.value?.querySelectorAll<HTMLElement>('h2, h3') ?? []
  tocItems.value = Array.from(headings).slice(0, 20).map((heading, index) => {
    const id = 'toc-' + index
    heading.id = id
    return { id, text: (heading.textContent || '').trim(), level: Number(heading.tagName.slice(1)) }
  })
}

function scrollToHeading(item: HeadingLink) {
  const target = richtextRef.value?.querySelector<HTMLElement>('#' + item.id)
  target?.scrollIntoView({ behavior: prefersReducedMotion.value ? 'instant' : 'smooth' })
}

let appliedAnchor: string | null = null
watch([() => route.hash, article], () => { appliedAnchor = null }, { flush: 'sync' })
watch([() => route.hash, readingBody, mdCatalogList, tocItems], async () => {
  const hash = route.hash
  if (!hash || appliedAnchor === hash || !readingBody.value) return
  await nextTick()
  if (hash !== route.hash || appliedAnchor === hash || !readingBody.value) return
  let id: string
  try { id = decodeURIComponent(hash.slice(1)) } catch { return }
  const target = Array.from(readingBody.value.querySelectorAll('[id]')).find(node => node.id === id)
  if (target) {
    appliedAnchor = hash
    target.scrollIntoView?.()
  }
})

const liking = ref(false)
const favoriting = ref(false)
const favoriteMotion = useTemplateRef<InstanceType<typeof ClickSpark>>('favoriteMotion')
function requireLogin() {
  if (auth.isLoggedIn) return true
  notify.info(t('public.signInFirst'))
  void router.push('/login')
  return false
}

async function toggleLike() {
  const current = article.value
  if (!current || liking.value || !requireLogin()) return
  liking.value = true
  const next = !current.liked
  try {
    await (next ? likeArticle(current.id) : unlikeArticle(current.id))
    if (article.value !== current) return
    current.liked = next
    current.likeCount = Math.max(0, (current.likeCount || 0) + (next ? 1 : -1))
  } catch { /* The request handler reports the error. */ } finally {
    if (article.value === current) liking.value = false
  }
}

async function toggleFavorite() {
  const current = article.value
  if (!current || favoriting.value || !requireLogin()) return
  favoriting.value = true
  const next = !current.favorited
  try {
    await (next ? favoriteArticle(current.id) : unfavoriteArticle(current.id))
    if (article.value !== current) return
    current.favorited = next
    current.favoriteCount = Math.max(0, (current.favoriteCount || 0) + (next ? 1 : -1))
    if (next) favoriteMotion.value?.pulse()
    notify.success(t(next ? 'public.addFavorite' : 'public.removeFavorite'))
  } catch { /* The request handler reports the error. */ } finally {
    if (article.value === current) favoriting.value = false
  }
}

function onCommentChange(delta: number) {
  if (!article.value) return
  article.value.commentCount = Math.max(0, (article.value.commentCount || 0) + delta)
}

const authorFollowed = ref(false)
const followLoading = ref(false)
const authorId = computed(() => article.value?.author?.id)
const showFollow = computed(() => auth.isLoggedIn && authorId.value != null && String(auth.user?.id) !== String(authorId.value))

async function loadAuthorFollowState() {
  const id = authorId.value
  if (id == null || !showFollow.value) return
  try {
    const profile = await getUserProfile(id)
    if (profile && id === authorId.value) authorFollowed.value = Boolean(Number(profile.followed))
  } catch { /* Following is a separate operation from reading the article. */ }
}

async function toggleFollowAuthor() {
  const id = authorId.value
  if (id == null || followLoading.value || !requireLogin()) return
  followLoading.value = true
  const next = !authorFollowed.value
  try {
    await (next ? follow(id) : unfollow(id))
    if (id !== authorId.value) return
    authorFollowed.value = next
    notify.success(t(next ? 'public.followSuccess' : 'public.unfollowSuccess'))
  } catch { /* The request handler reports the error. */ } finally {
    if (id === authorId.value) followLoading.value = false
  }
}

function scalar(param: string | string[] | undefined) {
  return Array.isArray(param) ? param[0] : param
}

async function loadArticle() {
  const slug = scalar(route.params.slug)
  const id = scalar(route.params.id)
  const key = slug || id
  if (key) void loadArticleMetadata(key)
  const sequence = ++loadSequence
  loading.value = true
  article.value = null
  mdCatalogList.value = []
  tocItems.value = []
  liking.value = false
  favoriting.value = false
  authorFollowed.value = false
  followLoading.value = false
  setTitle(t('public.articleDetails'))
  try {
    if (!key) return
    const loaded = slug
      ? await getArticleBySlug(slug, accessToken.value)
      : await getArticle(key, accessToken.value)
    if (sequence !== loadSequence) return
    article.value = loaded
    setTitle(loaded?.passwordRequired ? t('public.passwordRequired') : loaded?.title)
    void loadAuthorFollowState()
    loading.value = false
    if (!auth.isAdmin && loaded?.id && loaded.visible === true && !loaded.passwordRequired &&
        (!loaded.visibility || loaded.visibility === 'PUBLIC')) {
      void recordPublicArticleRead(loaded.id)
    }
    if (loaded && !loaded.passwordRequired && loaded.editorType !== 'MARKDOWN') {
      await nextTick()
      if (sequence === loadSequence) buildRichtextToc()
    }
  } catch { /* The request handler reports the error. */ } finally {
    if (sequence === loadSequence) loading.value = false
  }
}
function adaptToc() {
  wideToc.value = tocMedia?.matches ?? false
}
onMounted(() => {
  tocMedia = window.matchMedia?.('(min-width: 1050px)')
  tocMedia?.addEventListener?.('change', adaptToc)
  adaptToc()
  void loadArticle()
})
onUnmounted(() => {
  loadSequence++
  tocMedia?.removeEventListener?.('change', adaptToc)
})
watch(() => [route.params.id, route.params.slug], () => {
  unlockSequence++
  accessToken.value = ''
  accessPassword.value = ''
  showPassword.value = false
  unlocking.value = false
  captchaRequired.value = false
  captcha.value = { captchaId: '', captchaCode: '' }
  void loadArticle()
})
</script>

<style scoped lang="less">
.detail { width: min(100%, 1260px); margin-inline: auto; }
.reading-placeholder { min-height: 48vh; max-width: 800px; margin-inline: auto; color: var(--muted); }
.reading-placeholder--loading { min-height: 100dvh; margin-block: 0; }
.password-gate { max-width: 530px; margin: 32px auto; }
.password-gate h1 { margin: 0; font-size: clamp(1.8rem, 4.8vw, 2.4rem); line-height: 1.16; }
.password-gate p { color: var(--muted); line-height: 1.58; }
.password-field { flex-wrap: wrap; }
.password-field input { flex: 1 1 155px; min-width: 0; padding: 9px; }
.password-submit { justify-self: start; background: var(--accent); color: var(--accent-contrast); border-color: var(--accent); }
.reading-card { padding: clamp(16px, 4.1vw, 52px); color: var(--text); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); overflow-wrap: anywhere; }
.reading-header, .reading-main { max-width: 842px; margin-inline: auto; width: 100%; }
.reading-header { margin-bottom: clamp(18px, 4vw, 37px); }
.title { margin: 0 0 16px; font-size: clamp(2.35rem, 6vw, 5.2rem); font-weight: 835; line-height: 1.02; letter-spacing: -.06em; }
.meta { color: var(--muted); font-size: .91rem; }
.author { color: var(--text); font-weight: 750; }
.metadata-tag { padding: 4px 7px; border: 1px solid var(--border); border-radius: 4px; }
.meta .ui-button { min-height: 34px; font-size: .83rem; }
.text-action, .text-link { color: var(--accent); border: 0; padding: 5px 0; background: transparent; text-decoration: underline; text-underline-offset: .2em; }
.cover { display: block; width: 100%; aspect-ratio: 2.3; margin-top: 21px; border-radius: 6px; object-fit: cover; }
.reading-layout { min-width: 0; }
.reading-tools { border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); padding-block: 12px; margin-bottom: 20px; color: var(--muted); font-size: .85rem; }
.reading-tools summary, .toc-title { cursor: pointer; color: var(--text); font-weight: 700; }
.progress-label { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.progress-label progress { width: 78px; accent-color: var(--accent); }
.reading-preferences { max-width: 100%; }
.reading-options { display: flex; flex-wrap: wrap; gap: 7px; padding-block: 8px; }
.reading-options label { display: grid; gap: 4px; }
.reading-options select { min-height: 38px; padding: 4px 5px; font: inherit; color: var(--text); background: var(--surface); border: 1px solid var(--control-border); border-radius: 4px; }
.reading-body { --reading-size: 1rem; --reading-spacing: 1.7; min-width: 0; line-height: var(--reading-spacing); overflow-wrap: anywhere; }
.reading-body:focus-visible { outline: 2px solid var(--focus); outline-offset: 3px; }
.reading-size-small { --reading-size: .9rem; }
.reading-size-large { --reading-size: 1.2rem; }
.reading-spacing-relaxed { --reading-spacing: 2; }
.reading-body .richtext, .reading-body :deep(.md-editor-preview) { font-size: var(--reading-size); line-height: var(--reading-spacing); }
.reading-body :deep(.md-editor-previewOnly) { --md-bk-color: var(--surface); --md-color: var(--text); }
.reading-body :deep(pre), .reading-body :deep(.katex-display), .reading-body :deep(.md-editor-mermaid) { max-width: 100%; overflow: auto; }
.reading-body :deep(img), .reading-body :deep(svg) { max-width: 100%; }
.reading-body :deep([id]) { scroll-margin-top: 110px; }
.richtext :deep(pre), .richtext :deep(blockquote) { background: var(--surface-raised); padding: 8px 12px; }
.richtext :deep(table) { display: block; max-width: 100%; border-collapse: collapse; overflow-x: auto; }
.richtext :deep(td), .richtext :deep(th) { border: 1px solid var(--border); padding: 4px 8px; }
.richtext :deep(th) { background: var(--surface-raised); }
.richtext :deep(a) { color: var(--accent); }
.toc-aside { max-width: 842px; margin: 0 auto 13px; }
.toc-box { background: var(--surface-raised); border: 1px solid var(--border); border-radius: 5px; padding: 11px 13px; }
.toc-title { font-size: .92rem; }
.toc-list { list-style: none; margin: 8px 0 0; padding: 0; }
.toc-list li { margin: 6px 0; }
.toc-lv-3 { padding-inline-start: 14px; }
.toc-link { color: var(--muted); font-size: .88rem; line-height: 1.4; }
.toc-link:hover { color: var(--accent); }
.toc-box :deep(.md-editor-catalog-active > span), .toc-box :deep(.md-editor-catalog-link span:hover) { color: var(--accent); }
.interaction-bar { border-top: 1px solid var(--border); margin-top: 24px; padding-top: 12px; }
.interaction-bar .ui-button[aria-pressed='true'] { border-color: var(--accent); color: var(--accent); }
.stat { font-size: .88rem; color: var(--muted); }
.reading-after { max-width: 905px; margin: 24px auto 0; }
@media (min-width: 1050px) {
  .has-toc { display: grid; grid-template-columns: minmax(0, 1fr) minmax(168px, 220px); column-gap: 29px; align-items: start; }
  .has-toc .reading-main { grid-area: 1 / 1; }
  .toc-aside { grid-area: 1 / 2; position: sticky; top: 92px; width: 100%; }
  .toc-box { max-height: calc(100dvh - 110px); overflow-y: auto; }
}
</style>
