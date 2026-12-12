<template>
  <div class="messages-page">
    <el-card class="messages-card">
      <div class="messages-layout" :class="{ chatting: activePeer }">
        <!-- 左侧会话列表 -->
        <aside class="conv-col">
          <h1 ref="listHeading" class="conv-header" tabindex="-1">私信</h1>
          <el-skeleton v-if="convsLoading" :rows="4" animated class="conv-skeleton" />
          <template v-else>
            <div v-if="!conversations.length" class="conv-empty">暂无会话</div>
            <button
              type="button"
              v-for="c in conversations"
              :key="c.peer?.id"
              class="conv-item"
              :class="{ active: activePeer?.id === c.peer?.id }"
              :aria-pressed="activePeer?.id === c.peer?.id"
              @click="openConversation(c.peer, $event.currentTarget)"
            >
              <el-badge :value="c.unreadCount" :hidden="!c.unreadCount" :max="99">
                <el-avatar aria-hidden="true" :size="40" :src="resolveUploadUrl(c.peer?.avatar) || undefined">
                  {{ (c.peer?.nickname || c.peer?.username || '?')[0] }}
                </el-avatar>
              </el-badge>
              <span class="conv-info">
                <span class="conv-name">{{ c.peer?.nickname || c.peer?.username }}</span>
                <span class="conv-last">{{ c.lastMessage?.content || '' }}</span>
              </span>
            </button>
          </template>
        </aside>

        <!-- 右侧聊天窗 -->
        <section class="chat-col">
          <template v-if="activePeer">
            <div class="chat-header">
              <button ref="backButton" type="button" class="back-button" @click="backToList">返回会话列表</button>
              {{ activePeer.nickname || activePeer.username }}
            </div>
            <div ref="msgBoxRef" class="chat-body">
              <el-skeleton v-if="msgsLoading" :rows="4" animated />
              <template v-else>
                <div v-if="messages.length && messages.length < msgTotal" class="load-more">
                  <el-button link type="primary" size="small" @click="loadMoreMessages">加载更早的消息</el-button>
                </div>
                <el-empty v-if="!messages.length" description="暂无消息，打个招呼吧" />
                <div
                  v-for="m in messages"
                  :key="m.id"
                  class="msg-row"
                  :class="{ mine: isMine(m) }"
                >
                  <el-avatar
                    v-if="!isMine(m)"
                    :size="32"
                    :src="resolveUploadUrl(activePeer.avatar) || undefined"
                    class="msg-avatar"
                  >{{ (activePeer.nickname || activePeer.username || '?')[0] }}</el-avatar>
                  <div class="msg-bubble">
                    <div class="msg-content">{{ m.content }}</div>
                    <div class="msg-time">{{ formatTime(m.createTime) }}</div>
                  </div>
                </div>
              </template>
            </div>
            <div class="chat-input">
              <el-input
                v-model="draft"
                aria-label="私信内容"
                type="textarea"
                :rows="2"
                maxlength="1000"
                placeholder="输入消息，Enter 发送（Shift+Enter 换行）"
                @keydown.enter.exact.prevent="send"
              />
              <el-button
                type="primary"
                :loading="sending"
                :disabled="!draft.trim()"
                @click="send"
              >发送</el-button>
            </div>
          </template>
          <div v-else class="chat-placeholder">
            <el-empty description="选择左侧会话开始聊天" />
          </div>
        </section>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { listConversations, pageMessages, sendMessage, markConversationRead } from '../api/message'
import { getUserProfile } from '../api/social'
import { resolveUploadUrl } from '../api/upload'
import { useAuthStore } from '../stores/auth'
import { useRealtimeTopic } from '../composables/useRealtimeTopic'
import { onProfileUpdated } from '../utils/profileSync'
import { notifyUnreadChanged } from '../utils/unreadSync'

const auth = useAuthStore()
const route = useRoute()

const conversations = ref([])
const msgPage = ref(1)
const msgTotal = ref(0)
const MSG_SIZE = 20
const convsLoading = ref(true)
const activePeer = ref(null)

const messages = ref([])
const msgsLoading = ref(false)
const loadingMore = ref(false)
const msgBoxRef = ref(null)

const draft = ref('')
const sending = ref(false)

function isMine(m) {
  return String(m.senderId) === String(auth.user?.id)
}

function formatTime(t) {
  return t ? String(t).replace('T', ' ').slice(0, 16) : ''
}

async function loadConversations() {
  try {
    conversations.value = await listConversations() || []
  } catch { /* 拦截器已提示 */ } finally {
    convsLoading.value = false
  }
}

// 消息分页返回 create_time 倒序，前端倒转为正序展示
async function loadMessages(silent = false) {
  if (!activePeer.value) return
  if (!silent) msgsLoading.value = true
  try {
    const data = await pageMessages(activePeer.value.id, 1, MSG_SIZE)
    msgPage.value = 1
    msgTotal.value = Number(data.total) || 0
    messages.value = (data.records || []).slice().reverse()
    if (!silent) await nextTick()
    scrollToBottom()
  } catch { /* 拦截器已提示 */ } finally {
    msgsLoading.value = false
  }
}

function scrollToBottom() {
  const el = msgBoxRef.value
  if (el) el.scrollTop = el.scrollHeight
}

// 加载更早的一页：前插到消息头部，并按滚动高度差补偿，避免视口跳动
async function loadMoreMessages() {
  if (!activePeer.value || loadingMore.value) return
  if (messages.value.length >= msgTotal.value) return
  loadingMore.value = true
  const el = msgBoxRef.value
  const prevHeight = el ? el.scrollHeight : 0
  const prevTop = el ? el.scrollTop : 0
  try {
    const data = await pageMessages(activePeer.value.id, msgPage.value + 1, MSG_SIZE)
    const older = (data.records || []).slice().reverse()
    if (!older.length) return
    msgPage.value += 1
    messages.value = older.concat(messages.value)
    await nextTick()
    if (el) el.scrollTop = prevTop + (el.scrollHeight - prevHeight)
  } catch { /* 拦截器已提示 */ } finally {
    loadingMore.value = false
  }
}

const listHeading = ref(null)
const backButton = ref(null)
let selectedButton = null
const narrowScreen = () => window.matchMedia?.('(max-width: 768px)').matches

function openConversation(peer, button) {
  selectedButton = button
  void selectConversation(peer)
  if (narrowScreen()) void nextTick(() => backButton.value?.focus())
}

async function backToList() {
  activePeer.value = null
  await nextTick()
  const target = selectedButton?.isConnected ? selectedButton : listHeading.value
  target?.focus()
}

// 切换会话：拉消息 + 清未读 + 刷新会话列表未读数
async function selectConversation(peer) {
  if (!peer || activePeer.value?.id === peer.id) return
  activePeer.value = peer
  draft.value = ''
  await loadMessages()
  if (activePeer.value?.id !== peer.id) return
  markConversationRead(peer.id)
    .then(() => {
      const c = conversations.value.find(x => x.peer?.id === peer.id)
      if (c) c.unreadCount = 0
      notifyUnreadChanged() // 通知导航栏立即刷新未读徽标
    })
    .catch(() => {})
}

async function send() {
  const content = draft.value.trim()
  if (!content || !activePeer.value || sending.value) return
  sending.value = true
  try {
    await sendMessage(activePeer.value.id, content)
    draft.value = ''
    await loadMessages(true)
    scrollToBottom()
    loadConversations()
  } catch { /* 拦截器已提示 */ } finally {
    sending.value = false
  }
}

// 把当前会话中发给我的未读消息标记已读，并清零会话列表里的未读角标
function markActiveRead() {
  if (!activePeer.value) return
  const peerId = activePeer.value.id
  markConversationRead(peerId)
    .then(() => {
      const c = conversations.value.find(x => x.peer?.id === peerId)
      if (c) c.unreadCount = 0
      notifyUnreadChanged() // 通知导航栏立即刷新未读徽标
    })
    .catch(() => {})
}

// 5s 轮询：会话列表始终刷新（无会话时别人来第一条也能看到）；有活跃会话则拉新消息并顺手已读
async function poll() {
  loadConversations()
  if (!activePeer.value) return
  await loadMessages(true)
  markActiveRead()
}

// WS 推送的私信：当前会话则刷新消息并标记已读，否则只刷新会话列表（未读角标/最后一条）
function onRealtimeMessage(msg) {
  if (!msg) return
  if (activePeer.value && String(msg.senderId) === String(activePeer.value.id)) {
    loadMessages(true)
    markActiveRead()
  } else {
    loadConversations()
  }
}

// WS 订阅 + 断线 5s 轮询兜底（挂载订阅、卸载退订、连上即停，全部内收于惯用法）
useRealtimeTopic('private_message', onRealtimeMessage, { poll, interval: 5000 })

// 通过 ?peerId= 发起新会话：会话列表里没有时，用用户资料构造一个临时会话
async function openPeerFromQuery() {
  const peerId = route.query.peerId
  if (!peerId) return
  const existed = conversations.value.find(c => String(c.peer?.id) === String(peerId))
  if (existed) {
    selectConversation(existed.peer)
    return
  }
  try {
    const profile = await getUserProfile(peerId)
    const peer = { id: profile.id, nickname: profile.nickname, username: profile.username, avatar: profile.avatar }
    conversations.value.unshift({ peer, lastMessage: null, unreadCount: 0 })
    selectConversation(peer)
  } catch { /* 用户不存在等，拦截器已提示 */ }
}

// 资料变更（头像/昵称等）时刷新会话列表，会话头像即时更新
const offProfileUpdated = onProfileUpdated(loadConversations)

onMounted(async () => {
  await loadConversations()
  if (route.query.peerId) {
    await openPeerFromQuery()
  } else if (conversations.value.length && !narrowScreen()) {
    selectConversation(conversations.value[0].peer)
  }
})

onUnmounted(() => {
  offProfileUpdated()
})
</script>

<style scoped>
.messages-page {
  max-width: 960px;
  margin: 0 auto;
}
.messages-layout {
  display: flex;
  height: 600px;
}
.conv-col {
  width: 280px;
  flex-shrink: 0;
  border-right: 1px solid #ebeef5;
  overflow-y: auto;
}
.conv-header {
  margin: 0;
  font-size: 18px;
  padding: 12px 16px;
  font-weight: 600;
  color: #303133;
  border-bottom: 1px solid #ebeef5;
}
.conv-skeleton {
  padding: 12px;
}
.conv-empty {
  padding: 24px;
  text-align: center;
  color: #606266;
  font-size: 13px;
}
.conv-item {
  border: 0;
  background: transparent;
  font: inherit;
  width: 100%;
  text-align: left;
  display: flex;
  gap: 10px;
  padding: 12px 16px;
  cursor: pointer;
  align-items: center;
}
.conv-item:hover {
  background: #f5f7fa;
}
.conv-item.active {
  background: #ecf5ff;
}
.conv-info {
  flex: 1;
  min-width: 0;
}
.conv-name {
  display: block;
  overflow-wrap: anywhere;
  font-size: 14px;
  color: #303133;
  font-weight: 500;
}
.conv-last {
  display: block;
  font-size: 12px;
  color: #606266;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chat-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.chat-header {
  padding: 12px 16px;
  font-weight: 600;
  color: #303133;
  border-bottom: 1px solid #ebeef5;
}
.load-more {
  text-align: center;
  padding: 4px 0;
}
.chat-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
}
.chat-placeholder {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
.msg-row {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
  align-items: flex-start;
}
.msg-row.mine {
  justify-content: flex-end;
}
.msg-bubble {
  max-width: 70%;
}
.msg-row.mine .msg-content {
  background: #2865a4;
  color: #fff;
  border-radius: 10px 2px 10px 10px;
}
.msg-content {
  background: #f4f4f5;
  color: #303133;
  padding: 8px 12px;
  border-radius: 2px 10px 10px 10px;
  font-size: 14px;
  white-space: pre-wrap;
  word-break: break-word;
}
.msg-time {
  font-size: 11px;
  color: #606266;
  margin-top: 4px;
}
.msg-row.mine .msg-time {
  text-align: right;
}
.chat-input {
  display: flex;
  gap: 10px;
  padding: 12px 16px;
  border-top: 1px solid #ebeef5;
  align-items: flex-end;
}
.chat-input .el-textarea {
  flex: 1;
}
.back-button { display: none; }
#app .conv-item:focus-visible { outline-offset: -3px; }
@media (max-width: 768px) {
  .messages-card :deep(.el-card__body) { padding: 0; }
  .messages-layout { height: clamp(320px, 65dvh, 600px); }
  .conv-col { width: 100%; border: 0; }
  .chatting .conv-col, .messages-layout:not(.chatting) .chat-col { display: none; }
  .chat-header { display: flex; gap: 12px; align-items: center; overflow-wrap: anywhere; }
  .back-button {
    display: inline-block;
    flex-shrink: 0;
    padding: 8px 0;
    color: #2865a4;
    border: 0;
    background: transparent;
    cursor: pointer;
  }
}
</style>
