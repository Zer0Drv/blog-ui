<template>
  <section class="ui-panel comment-section">
      <div class="section-header">
        <h2 class="section-title">{{ tr('heading', { total }) }}</h2>
        <UiSelect v-model="sort" class="ui-field" :aria-label="tr('sort')" @change="onSortChange" :options="sortOptions" />
      </div>

    <!-- 顶部发表评论 -->
    <div v-if="auth.isLoggedIn" class="editor-row">
      <textarea
        v-model="newContent"
        class="ui-field comment-textarea"
        :rows="3"
        maxlength="1000"
        :placeholder="tr('input')"
        :aria-label="tr('input')" />
      <div v-if="commentCaptcha.visible" class="captcha-row">
        <CaptchaInput ref="commentCaptchaRef" v-model="commentCaptcha.value" scene="comment" />
      </div>
      <div class="editor-actions">
        <button type="button" class="ui-button ui-button--primary" :disabled="submitting || !newContent.trim()" @click="submitRoot">{{ tr('send') }}</button>
      </div>
    </div>
    <div v-else class="login-tip">
      <button type="button" class="ui-button ui-button--text" @click="goLogin">{{ tr('login') }}</button>
      <span>{{ tr('signToComment') }}</span>
    </div>

    <p v-if="loading" role="status">{{ t('ui.loading') }}</p>
    <template v-else>
      <p v-if="!comments.length">{{ tr('empty') }}</p>
      <div v-for="c in comments" :key="c.id" class="comment">
        <UiAvatar :size="36" :src="avatarUrl(c.user)" :name="c.user?.nickname || c.user?.username || tr('anonymous')" />
        <div class="comment-body">
          <div class="comment-head">
            <span class="nickname">{{ c.user?.nickname || c.user?.username }}</span>
            <span class="time">{{ formatTime(c.createTime) }}</span>
          </div>
          <p class="content">{{ c.content }}</p>
          <div class="actions">
            <button type="button" class="ui-button ui-button--text"
              :aria-pressed="c.liked" :aria-label="tr(c.liked ? 'unlike' : 'like')"
              @click="toggleLike(c)"
            >
              <ThumbsUp :size="15" aria-hidden="true" />
              {{ c.likeCount || 0 }}
            </button>
            <button type="button" class="ui-button ui-button--text" @click="openReply(c, null)">{{ tr('reply') }}</button>
            <button type="button" class="ui-button ui-button--text ui-button--danger"
              v-if="canDelete(c)"
              @click="onDelete(c, null)"
            >{{ t('ui.delete') }}</button>
          </div>

          <!-- 回复输入框（主评论） -->
          <div v-if="replyTarget && replyTarget.rootId === c.id && !replyTarget.reply" class="reply-box">
            <textarea
              v-model="replyContent"
        class="ui-field comment-textarea"
              :rows="2"
              maxlength="1000"
              :placeholder="tr('replyTo', { name: replyTarget.name })"
              :aria-label="tr('reply')" />
            <div class="editor-actions">
              <button type="button" class="ui-button" @click="replyTarget = null">{{ t('ui.cancel') }}</button>
              <button type="button" class="ui-button ui-button--primary"
                :disabled="submitting || !replyContent.trim()"
                @click="submitReply(c)"
              >{{ tr('reply') }}</button>
            </div>
          </div>

          <!-- 楼中楼回复 -->
          <div v-if="replyList(c).length" class="replies">
            <div v-for="r in replyList(c)" :key="r.id" class="reply">
              <UiAvatar :size="24" :src="avatarUrl(r.user)" :name="r.user?.nickname || r.user?.username || tr('anonymous')" />
              <div class="comment-body">
                <div class="comment-head">
                  <span class="nickname">{{ r.user?.nickname || r.user?.username }}</span>
                  <template v-if="r.replyToUser">
                    <span class="reply-tip">{{ tr('reply') }}</span>
                    <span class="reply-to">@{{ r.replyToUser.nickname || r.replyToUser.username }}</span>
                  </template>
                  <span class="time">{{ formatTime(r.createTime) }}</span>
                </div>
                <p class="content">{{ r.content }}</p>
                <div class="actions">
                  <button type="button" class="ui-button ui-button--text"
              :aria-pressed="r.liked" :aria-label="tr(r.liked ? 'unlike' : 'like')"
                    @click="toggleLike(r)"
                  >
                    <ThumbsUp :size="15" aria-hidden="true" />
                    {{ r.likeCount || 0 }}
                  </button>
                  <button type="button" class="ui-button ui-button--text" @click="openReply(c, r)">{{ tr('reply') }}</button>
                  <button type="button" class="ui-button ui-button--text ui-button--danger"
                    v-if="canDelete(r)"
                    @click="onDelete(r, c)"
                  >{{ t('ui.delete') }}</button>
                </div>
                <!-- 回复输入框（二级回复） -->
                <div v-if="replyTarget && replyTarget.reply && replyTarget.reply.id === r.id" class="reply-box">
                  <textarea
                    v-model="replyContent"
        class="ui-field comment-textarea"
                    :rows="2"
                    maxlength="1000"
                    :placeholder="tr('replyTo', { name: replyTarget.name })"
              :aria-label="tr('reply')" />
                  <div class="editor-actions">
                    <button type="button" class="ui-button" @click="replyTarget = null">{{ t('ui.cancel') }}</button>
                    <button type="button" class="ui-button ui-button--primary"
                      :disabled="submitting || !replyContent.trim()"
                      @click="submitReply(c)"
                    >{{ tr('reply') }}</button>
                  </div>
                </div>
              </div>
            </div>

            <!-- 展开/分页 -->
            <div v-if="!expanded[c.id] && (c.replyCount || 0) > replyList(c).length" class="expand-row">
              <button type="button" class="ui-button ui-button--text" @click="expandReplies(c)">
                {{ tr('expand', { count: c.replyCount }) }}
              </button>
            </div>
            <div v-else-if="expanded[c.id]" class="expand-row">
              <UiPagination
                v-model:current-page="expanded[c.id].page"
                :total="expanded[c.id].total"
                :page-size="replySize"
                :hide-on-single-page="true"
                @current-change="loadReplies(c)"
              />
              <button type="button" class="ui-button ui-button--text" @click="collapseReplies(c)">{{ tr('collapse') }}</button>
            </div>
          </div>
          <div v-else-if="(c.replyCount || 0) > 0" class="expand-row">
            <button type="button" class="ui-button ui-button--text" @click="expandReplies(c)">
              {{ tr('expand', { count: c.replyCount }) }}
            </button>
          </div>
        </div>
      </div>

      <div class="pager">
        <UiPagination
          v-model:current-page="page"
          :total="total"
          :page-size="size"
          :hide-on-single-page="true"
          @current-change="load"
        />
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import UiSelect from '../ui/UiSelect.vue'
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ThumbsUp } from '@lucide/vue'
import { confirmAction, notify } from '../ui/feedback'
import UiAvatar from '../ui/UiAvatar.vue'
import UiPagination from '../ui/UiPagination.vue'
import { t } from '../i18n'
import { formatDateTime as formatTime } from '../utils/format'
import type { Comment, Id, UserSummary } from '../api/types'
import { listComments, listReplies, createComment, deleteComment } from '../api/comment'
import { likeComment, unlikeComment } from '../api/interaction'
import { resolveUploadUrl } from '../api/upload'
import { CAPTCHA_REQUIRED_CODE } from '../api/captcha'
import { useAuthStore } from '../stores/auth'
import CaptchaInput from './CaptchaInput.vue'
import { notifyCommentResult } from './comment-notify'
import { onProfileUpdated } from '../utils/profileSync'

const props = defineProps<{ articleId: Id }>()
const emit = defineEmits<{ change: [number] }>()
const tr = (key: string, params?: Record<string, unknown>) => t(`components.comments.${key}`, params)

const auth = useAuthStore()
const router = useRouter()

const comments = ref<Comment[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const sort = ref('time_desc')
const loading = ref(false)

const newContent = ref('')
const replyContent = ref('')
const submitting = ref(false)
const replyTarget = ref<{ rootId: Id; reply: Comment | null; name: string } | null>(null)

const replySize = 10
// 已展开的主评论：rootId -> {list, page, total}
const expanded = reactive<Record<string, { list: Comment[]; page: number; total: number }>>({})

// 评论限流（CAPTCHA_REQUIRED）后才显示的图形验证码，正常使用零打扰
const commentCaptcha = reactive({ visible: false, value: { captchaId: '', captchaCode: '' } })
const commentCaptchaRef = ref<InstanceType<typeof CaptchaInput>>()

// 验证码可见时把 captchaId/captchaCode 并入请求体
function captchaPayload() {
  return commentCaptcha.visible
    ? { captchaId: commentCaptcha.value.captchaId, captchaCode: commentCaptcha.value.captchaCode }
    : {}
}

// 显示验证码；已显示（再次触发）时换新图，验证码一次性，失败即作废
function showCaptcha() {
  if (commentCaptcha.visible) commentCaptchaRef.value?.refresh()
  commentCaptcha.visible = true
}

function clearCaptcha() {
  commentCaptcha.visible = false
  commentCaptcha.value = { captchaId: '', captchaCode: '' }
}

function avatarUrl(user?: UserSummary | null) {
  return user?.avatar ? resolveUploadUrl(user.avatar) : ''
}


function replyList(c: Comment) {
  return expanded[c.id] ? expanded[c.id].list : (c.replies || [])
}

function canDelete(c: Comment) {
  if (!auth.user) return false
  return auth.isAdmin || auth.user.id === c.user?.id
}

function goLogin() {
  router.push('/login')
}

// notifyCommentResult 抽至 ./comment-notify.ts（便于单测；返回评论是否直接可见）

async function load() {
  loading.value = true
  try {
    const data = await listComments(props.articleId, sort.value, page.value, size.value)
    comments.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* 拦截器已提示 */ } finally {
    loading.value = false
  }
}

function onSortChange() {
  page.value = 1
  Object.keys(expanded).forEach(k => delete expanded[k])
  load()
}

async function expandReplies(c: Comment) {
  expanded[c.id] = { list: [], page: 1, total: c.replyCount || 0 }
  await loadReplies(c)
}

function collapseReplies(c: Comment) {
  delete expanded[c.id]
}

async function loadReplies(c: Comment) {
  const state = expanded[c.id]
  if (!state) return
  try {
    const data = await listReplies(c.id, state.page, replySize)
    state.list = data.records || []
    state.total = Number(data.total) || 0
  } catch { /* 拦截器已提示 */ }
}

function openReply(root: Comment, reply: Comment | null) {
  if (!auth.isLoggedIn) {
    notify.info(tr('signToReply'))
    goLogin()
    return
  }
  const target = reply || root
  replyTarget.value = {
    rootId: root.id,
    reply: reply || null,
    name: target.user?.nickname || target.user?.username || tr('anonymous')
  }
  replyContent.value = ''
}

async function submitRoot() {
  if (submitting.value || !newContent.value.trim()) return
  if (!auth.isLoggedIn) {
    goLogin()
    return
  }
  submitting.value = true
  try {
    const res = await createComment({
      articleId: Number(props.articleId),
      content: newContent.value.trim(),
      ...captchaPayload()
    })
    const visible = notifyCommentResult(res, tr('posted'))
    newContent.value = ''
    clearCaptcha()
    if (visible) {
      emit('change', 1)
      page.value = 1
      await load()
    }
  } catch (err) {
    // 触发限流：亮出验证码（再次触发换新图），其余错误拦截器已提示
    if (err && typeof err === 'object' && 'code' in err && err.code === CAPTCHA_REQUIRED_CODE) showCaptcha()
  } finally {
    submitting.value = false
  }
}

async function submitReply(root: Comment) {
  if (submitting.value || !replyContent.value.trim()) return
  const target = replyTarget.value?.reply || root
  submitting.value = true
  try {
    await createComment({
      articleId: Number(props.articleId),
      content: replyContent.value.trim(),
      parentId: root.id,
      replyToUserId: target.user?.id
    })
    notify.success(tr('replied'))
    replyContent.value = ''
    replyTarget.value = null
    root.replyCount = (root.replyCount || 0) + 1
    emit('change', 1)
    if (expanded[root.id]) {
      expanded[root.id].page = 1
      await loadReplies(root)
    } else if ((root.replies || []).length < 3) {
      // 前 3 条内直接本地追加，避免整页刷新
      await load()
    }
  } catch { /* 拦截器已提示 */ } finally {
    submitting.value = false
  }
}


async function toggleLike(c: Comment) {
  if (!auth.isLoggedIn) {
    notify.info(tr('signInFirst'))
    goLogin()
    return
  }
  try {
    if (c.liked) {
      await unlikeComment(c.id)
      c.liked = false
      c.likeCount = Math.max(0, (c.likeCount || 0) - 1)
    } else {
      await likeComment(c.id)
      c.liked = true
      c.likeCount = (c.likeCount || 0) + 1
    }
  } catch { /* 拦截器已提示 */ }
}

async function onDelete(c: Comment, root: Comment | null) {
  try {
    await confirmAction(tr('deleteConfirm'), t('ui.confirm'), {
      confirmButtonText: t('ui.delete'),
      cancelButtonText: t('ui.cancel'),
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await deleteComment(c.id)
    notify.success(tr('deleted'))
    if (root) {
      // 删除二级回复：本地移除并同步 replyCount
      root.replyCount = Math.max(0, (root.replyCount || 0) - 1)
      const list = replyList(root)
      const idx = list.findIndex(r => r.id === c.id)
      if (idx >= 0) list.splice(idx, 1)
      if (expanded[root.id]) expanded[root.id].total = Math.max(0, expanded[root.id].total - 1)
      emit('change', -1)
    } else {
      // 删除主评论：连带回复一并删除，整页刷新
      emit('change', -(1 + (c.replyCount || 0)))
      await load()
    }
  } catch { /* 拦截器已提示 */ }
}

onMounted(() => {
  load()
})

// 资料变更（头像/昵称等）时重置到第一页重新拉取评论，评论区头像即时刷新
const offProfileUpdated = onProfileUpdated(() => {
  page.value = 1
  Object.keys(expanded).forEach(k => delete expanded[k])
  load()
})
onUnmounted(offProfileUpdated)

const sortOptions = computed(() => [
  { value: 'time_desc', label: tr('latest') },
  { value: 'time_asc', label: tr('oldest') },
  { value: 'hot', label: tr('popular') }
])
</script>

<style scoped lang="less">
.comment-section {
  margin-top: 20px;
}
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: .75rem;
}
.section-title {
  font-weight: 600;
  color: var(--text);
}
.editor-row {
  margin-bottom: 20px;
}
.editor-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.captcha-row {
  margin-top: 8px;
  max-width: 320px;
}
.login-tip {
  color: var(--muted);
  font-size: 13px;
  margin-bottom: 16px;
}
.comment {
  display: flex;
  gap: 12px;
  padding: 14px 0;
  border-top: 1px solid var(--border);
}
.comment:first-of-type {
  border-top: none;
}
.comment-body {
  flex: 1;
  min-width: 0;
}
.comment-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.nickname {
  color: var(--muted);
  font-weight: 600;
  font-size: 13px;
}
.reply-tip {
  color: var(--muted);
  font-size: 12px;
}
.reply-to {
  color: var(--accent);
  font-size: 13px;
}
.time {
  color: var(--muted);
  font-size: 12px;
}
.content {
  margin: 6px 0;
  color: var(--text);
  font-size: 14px;
  line-height: 1.6;
  word-break: break-word;
  white-space: pre-wrap;
}
.actions {
  display: flex;
  gap: 4px;
}
.reply-box {
  margin-top: 8px;
}
.replies {
  margin-top: 10px;
  background: var(--background);
  border-radius: 4px;
  padding: 8px 12px;
}
.reply {
  display: flex;
  gap: 10px;
  padding: 8px 0;
}
.reply + .reply {
  border-top: 1px solid var(--border);
}
.expand-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 6px;
}
.pager {
  display: flex;
  justify-content: center;
  margin-top: 16px;
}
.comment-textarea { display: block; width: 100%; }
</style>
