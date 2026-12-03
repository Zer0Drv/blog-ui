<template>
  <section class="notifications" aria-labelledby="notifications-title">
    <header class="header">
      <h1 id="notifications-title">{{ tr('title') }}</h1>
      <button class="ui-button" type="button" :disabled="markingAll || !items.length" :aria-busy="markingAll" @click="onMarkAllRead">
        {{ tr('markAll') }}
      </button>
    </header>

    <UiTabs v-model="activeType" :options="typeTabs" :label="tr('title')" @tab-change="onTypeChange">
      <template #default="{ value }">
        <template v-if="value === activeType">
          <p v-if="loading" class="ui-empty" role="status">{{ t('common.loading') }}</p>
          <p v-else-if="!items.length" class="ui-empty" role="status">{{ tr('empty') }}</p>
          <ul v-else class="notification-list">
            <li v-for="item in items" :key="item.id">
              <button type="button" class="notify-item" :class="{ unread: !item.readFlag }" @click="onClick(item)">
                <UiAvatar :name="actorName(item)" :size="36" :src="resolveUploadUrl(item.actor?.avatar)" />
                <span class="notify-body">
                  <span class="notify-line">
                    <strong>{{ actorName(item) }}</strong>
                    <span class="action">{{ tr(actionKeys[item.type] || 'update') }}</span>
                    <span v-if="!item.readFlag" class="unread-label">{{ tr('unread') }}</span>
                  </span>
                  <span v-if="item.summary" class="summary">{{ item.summary }}</span>
                  <time v-if="item.createTime" class="time" :datetime="item.createTime">{{ formatDateTime(item.createTime) }}</time>
                </span>
              </button>
            </li>
          </ul>
          <UiPagination v-model:current-page="page" :total="total" :page-size="size" hide-on-single-page @current-change="load" />
        </template>
      </template>
    </UiTabs>
  </section>
</template>

<script setup lang="ts">
import UiAvatar from '../ui/UiAvatar.vue'
import UiPagination from '../ui/UiPagination.vue'
import UiTabs from '../ui/UiTabs.vue'
import { t } from '../i18n'
import { formatDateTime } from '../utils/format'
import type { Notification } from '../api/types'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { notify } from '../ui/feedback'
import { pageNotifications, markRead, markAllRead } from '../api/notification'
import { resolveUploadUrl } from '../api/upload'
import { useRealtimeTopic } from '../composables/useRealtimeTopic'
import { useRealtimeStore } from '../stores/realtime'
import { onProfileUpdated } from '../utils/profileSync'
import { notifyUnreadChanged } from '../utils/unreadSync'

const router = useRouter()
const realtime = useRealtimeStore()

const tr = (key: string) => t(`social.notifications.${key}`)
const typeTabs = computed(() => [
  { label: tr('all'), value: '' },
  { label: tr('replies'), value: 'COMMENT_REPLY' },
  { label: tr('mentions'), value: 'MENTION' },
  { label: tr('likes'), value: 'ARTICLE_LIKE' },
  { label: tr('subscription'), value: 'ARTICLE_PUBLISHED' },
  { label: tr('follows'), value: 'FOLLOW' },
  { label: tr('messages'), value: 'PRIVATE_MESSAGE' }
])

const activeType = ref('')
const items = ref<Notification[]>([])
const total = ref(0)
const page = ref(1)
const size = 10
const loading = ref(false)
const markingAll = ref(false)

const actionKeys: Record<string, string> = {
  COMMENT_REPLY: 'replied',
  MENTION: 'mentioned',
  ARTICLE_LIKE: 'articleLiked',
  ARTICLE_PUBLISHED: 'published',
  COMMENT_LIKE: 'commentLiked',
  FOLLOW: 'followed',
  PRIVATE_MESSAGE: 'sent',
  ARTICLE_FORCE_DELETED: 'removed',
  SYSTEM: 'systemMessage'
}

function actorName(item: Notification) {
  return item.actor?.nickname || item.actor?.username || tr('system')
}

let loadGeneration = 0
async function load() {
  const generation = ++loadGeneration
  loading.value = true
  try {
    const data = await pageNotifications(activeType.value, page.value, size)
    if (generation !== loadGeneration) return
    items.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* 拦截器已提示 */ } finally {
    if (generation === loadGeneration) loading.value = false
  }
}

function onTypeChange() {
  page.value = 1
  load()
}

// 单条点击：未读先标记，再按类型跳转
async function onClick(n: Notification) {
  if (!n.readFlag) {
    try {
      await markRead(n.id)
      n.readFlag = 1
      notifyUnreadChanged() // 通知导航栏立即刷新未读徽标
    } catch { /* 拦截器已提示 */ }
  }
  if (n.type === 'ARTICLE_FORCE_DELETED') return
  if (n.contentState && n.contentState !== 'AVAILABLE') {
    notify.info(n.summary || tr('unavailable'))
  } else if (n.type === 'PRIVATE_MESSAGE') {
    router.push('/messages')
  } else if (n.type === 'FOLLOW' && n.actor?.id) {
    // 关注通知跳关注者主页
    router.push(`/users/${n.actor.id}`)
  } else if (n.articleId) {
    router.push(`/article/${n.articleId}${n.commentId ? `#comment-${n.commentId}` : ''}`)
  }
}

async function onMarkAllRead() {
  markingAll.value = true
  try {
    await markAllRead()
    items.value.forEach(n => { n.readFlag = 1 })
    notifyUnreadChanged() // 通知导航栏立即刷新未读徽标
    notify.success(tr('allRead'))
  } catch { /* 拦截器已提示 */ } finally {
    markingAll.value = false
  }
}

// Always reload from the authoritative API; late frames must not resurrect withdrawn content.
function onRealtimeNotification(n: Notification | null) {
  if (!n) return
  void load()
}

// WS 订阅 + 断线 5s 轮询兜底（与私信页对齐：WS 断开才轮询、连上即停，内收于惯用法）
useRealtimeTopic('notification', onRealtimeNotification, { poll: load, interval: 5000 })

// 资料变更（头像/昵称等）时重新拉取通知列表，actor 头像即时刷新
const offProfileUpdated = onProfileUpdated(load)
let refreshTimer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  load()
  refreshTimer = setInterval(() => { if (realtime.connected) void load(); notifyUnreadChanged() }, 15000)
})

onUnmounted(() => {
  loadGeneration += 1
  offProfileUpdated()
  clearInterval(refreshTimer)
})
</script>

<style scoped lang="less">
.notifications { max-width: 52rem; margin-inline: auto; }
.header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; margin-block-end: 1rem; }
.header h1 { margin: 0; }
.notification-list { padding: 0; list-style: none; margin: 0 0 1rem; }
.notify-item {
  display: flex; align-items: start; gap: .8rem; width: 100%; min-height: 4.25rem; padding: .85rem .65rem;
  border: 0; border-block-end: 1px solid var(--border); background: var(--surface); color: var(--text); text-align: start; font: inherit; cursor: pointer;
}
.notify-item:hover, .notify-item.unread { background: var(--surface-raised); }
.notify-item:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
.notify-body { flex: 1; min-width: 0; }
.notify-line { display: flex; align-items: baseline; flex-wrap: wrap; gap: .2rem .35rem; }
.action, .summary, .time { color: var(--muted); }
.summary, .time { display: block; margin-block-start: .25rem; overflow-wrap: anywhere; }
.summary { font-size: .9rem; }
.time { font-size: .8rem; }
.unread-label { margin-inline-start: auto; font-size: .75rem; border: 1px solid var(--border); border-radius: var(--radius); padding: .05rem .35rem; }
</style>
