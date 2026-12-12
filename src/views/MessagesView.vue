<template>
  <div class="messages-page">
    <el-card class="messages-card">
      <div class="messages-layout">
        <!-- 左侧会话列表 -->
        <aside class="conv-col">
          <div class="conv-header">私信</div>
          <el-skeleton v-if="convsLoading" :rows="4" animated class="conv-skeleton" />
          <template v-else>
            <div v-if="!conversations.length" class="conv-empty">暂无会话</div>
            <div
              v-for="c in conversations"
              :key="c.peer?.id"
              class="conv-item"
              :class="{ active: activePeer?.id === c.peer?.id }"
              @click="selectConversation(c.peer)"
            >
              <el-badge :value="c.unreadCount" :hidden="!c.unreadCount" :max="99">
                <el-avatar :size="40" :src="resolveUploadUrl(c.peer?.avatar) || undefined">
                  {{ (c.peer?.nickname || c.peer?.username || '?')[0] }}
                </el-avatar>
              </el-badge>
              <div class="conv-info">
                <div class="conv-name">{{ c.peer?.nickname || c.peer?.username }}</div>
                <div class="conv-last">{{ c.lastMessage?.content || '' }}</div>
              </div>
            </div>
          </template>
        </aside>

        <!-- 右侧聊天窗 -->
        <section class="chat-col">
          <template v-if="activePeer">
            <div class="chat-header">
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
let listSequence = 0
let messageSequence = 0
let disposed = false

function isMine(m) {
  return String(m.senderId) === String(auth.user?.id)
}

function formatTime(t) {
  return t ? String(t).replace('T', ' ').slice(0, 16) : ''
}

async function loadConversations() {
  const sequence = ++listSequence
  try {
    const data = await listConversations()
    if (sequence === listSequence) conversations.value = data || []
  } catch { /* 拦截器已提示 */ } finally {
    if (sequence === listSequence) convsLoading.value = false
  }
}

// 消息分页返回 create_time 倒序，前端倒转为正序展示
async function loadMessages(silent = false) {
  if (!activePeer.value) return
  const sequence = ++messageSequence
  loadingMore.value = false
  if (!silent) msgsLoading.value = true
  try {
    const data = await pageMessages(activePeer.value.id, 1, MSG_SIZE)
    if (sequence !== messageSequence) return
    msgPage.value = 1
    msgTotal.value = Number(data.total) || 0
    messages.value = (data.records || []).slice().reverse()
    msgsLoading.value = false
    await nextTick()
    if (sequence !== messageSequence) return
    scrollToBottom()
    return true
  } catch { /* 拦截器已提示 */ } finally {
    if (sequence === messageSequence) msgsLoading.value = false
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
  const sequence = messageSequence
  loadingMore.value = true
  const el = msgBoxRef.value
  const prevHeight = el ? el.scrollHeight : 0
  const prevTop = el ? el.scrollTop : 0
  try {
    const data = await pageMessages(activePeer.value.id, msgPage.value + 1, MSG_SIZE)
    if (sequence !== messageSequence) return
    const older = (data.records || []).slice().reverse()
    if (!older.length) return
    msgPage.value += 1
    messages.value = older.concat(messages.value)
    await nextTick()
    if (sequence === messageSequence && el) el.scrollTop = prevTop + (el.scrollHeight - prevHeight)
  } catch { /* 拦截器已提示 */ } finally {
    if (sequence === messageSequence) loadingMore.value = false
  }
}

// 切换会话：拉消息 + 清未读 + 刷新会话列表未读数
async function selectConversation(peer) {
  if (disposed || !peer || activePeer.value?.id === peer.id) return
  activePeer.value = peer
  draft.value = ''
  messages.value = []
  msgTotal.value = 0
  if (await loadMessages()) await markActiveRead(peer.id)
}

async function send() {
  const content = draft.value.trim()
  if (!content || !activePeer.value || sending.value) return
  const peer = activePeer.value
  sending.value = true
  try {
    await sendMessage(peer.id, content)
    if (activePeer.value === peer) {
      if (draft.value.trim() === content) draft.value = ''
      await loadMessages(true)
    }
    loadConversations()
  } catch { /* 拦截器已提示 */ } finally {
    sending.value = false
  }
}

// 把当前会话中发给我的未读消息标记已读，并清零会话列表里的未读角标
function markActiveRead(peerId) {
  if (activePeer.value?.id !== peerId) return
  return markConversationRead(peerId)
    .then(() => {
      const c = conversations.value.find(x => x.peer?.id === peerId)
      if (c) c.unreadCount = 0
      notifyUnreadChanged() // 通知导航栏立即刷新未读徽标
    })
    .catch(() => {})
}

// 5s 轮询：会话列表始终刷新（无会话时别人来第一条也能看到）；有活跃会话则拉新消息并顺手已读
async function poll() {
  if (convsLoading.value) return
  const peer = activePeer.value
  await loadConversations()
  if (peer && activePeer.value === peer && !msgsLoading.value && !loadingMore.value) {
    if (await loadMessages(true)) await markActiveRead(peer.id)
  }
}

// WS 推送的私信：当前会话则刷新消息并标记已读，否则只刷新会话列表（未读角标/最后一条）
async function onRealtimeMessage(msg) {
  if (!msg) return
  const peer = activePeer.value
  if (peer && String(msg.senderId) === String(peer.id)) {
    if (await loadMessages(true)) await markActiveRead(peer.id)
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
  if (disposed) return
  if (route.query.peerId) {
    await openPeerFromQuery()
  } else if (conversations.value.length) {
    selectConversation(conversations.value[0].peer)
  }
})

onUnmounted(() => {
  disposed = true
  listSequence++
  messageSequence++
  activePeer.value = null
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
  color: #909399;
  font-size: 13px;
}
.conv-item {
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
  font-size: 14px;
  color: #303133;
  font-weight: 500;
}
.conv-last {
  font-size: 12px;
  color: #909399;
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
  background: #409eff;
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
  color: #c0c4cc;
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
</style>
