<template>
  <section class="messages-page" aria-labelledby="messages-title">
    <h1 id="messages-title">{{ tr('title') }}</h1>
    <div class="messages-layout" :class="{ 'open-conversation': mobileConversationOpen }">
      <aside class="conv-col" :aria-label="tr('conversations')">
        <p v-if="convsLoading" class="ui-empty" role="status">{{ t('common.loading') }}</p>
        <p v-else-if="!conversations.length" class="ui-empty" role="status">{{ tr('none') }}</p>
        <ul v-else ref="conversationList" class="conversations">
          <li v-for="item in conversations" :key="item.peer.id">
            <button type="button" class="conv-item" :aria-current="samePeer(activePeer?.id, item.peer.id) ? 'true' : undefined" @click="selectConversation(item.peer)">
              <UiAvatar :src="resolveUploadUrl(item.peer.avatar)" :name="displayName(item.peer)" />
              <span class="conv-info">
                <strong>{{ displayName(item.peer) }}</strong>
                <span v-if="item.lastMessage" class="conv-last">{{ item.lastMessage.content }}</span>
              </span>
              <span v-if="item.unreadCount" class="unread-count" :aria-label="tr('unread', { count: item.unreadCount })">
                {{ item.unreadCount > 99 ? '99+' : formatNumber(item.unreadCount) }}
              </span>
            </button>
          </li>
        </ul>
      </aside>

      <section v-if="activePeer" class="chat-col" aria-labelledby="conversation-heading">
        <header class="chat-header">
          <button type="button" class="ui-button ui-button--text mobile-back" @click="backToConversations">
            <ArrowLeft :size="17" aria-hidden="true" />{{ tr('back') }}
          </button>
          <h2 id="conversation-heading" ref="chatHeading" tabindex="-1">{{ displayName(activePeer) }}</h2>
        </header>
        <div ref="msgBoxRef" class="chat-body" role="region" tabindex="0" :aria-label="tr('history', { name: displayName(activePeer) })">
          <p v-if="msgsLoading" class="ui-empty" role="status">{{ t('common.loading') }}</p>
          <template v-else>
            <div v-if="messages.length && messages.length < msgTotal" class="load-more">
              <button type="button" class="ui-button ui-button--text" :disabled="loadingMore" @click="loadMoreMessages">{{ tr('more') }}</button>
            </div>
            <p v-if="!messages.length" class="ui-empty" role="status">{{ tr('empty') }}</p>
            <ol class="message-list">
              <li v-for="message in messages" :key="message.id" class="msg-row" :class="{ mine: isMine(message) }">
                <UiAvatar v-if="!isMine(message)" :src="resolveUploadUrl(activePeer.avatar)" :name="displayName(activePeer)" :size="32" />
                <div class="msg-bubble">
                  <p class="msg-content">{{ message.content }}</p>
                  <time v-if="message.createTime" class="msg-time" :datetime="message.createTime">{{ formatDateTime(message.createTime) }}</time>
                </div>
              </li>
            </ol>
          </template>
        </div>
        <p class="sr-only" role="status">{{ liveMessage }}</p>
        <form class="chat-input" @submit.prevent="send">
          <label class="composer-label">
            <span class="sr-only">{{ tr('composer') }}</span>
            <textarea v-model="draft" class="ui-field" :aria-describedby="hintId" rows="2" maxlength="1000" :placeholder="tr('composer')" @keydown="onDraftKeydown"></textarea>
          </label>
          <button class="ui-button ui-button--primary" type="submit" :aria-busy="sending" :disabled="sending || !draft.trim()">{{ tr('send') }}</button>
          <small :id="hintId" class="chat-hint">{{ tr('hint') }}</small>
        </form>
      </section>
      <section v-else class="chat-placeholder">
        <p class="ui-empty">{{ tr('choose') }}</p>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import { useRoute } from 'vue-router'
import UiAvatar from '../ui/UiAvatar.vue'
import { t } from '../i18n'
import { listConversations, pageMessages, sendMessage, markConversationRead } from '../api/message'
import { getUserProfile } from '../api/social'
import { resolveUploadUrl } from '../api/upload'
import type { Conversation, Id, Message, UserSummary } from '../api/types'
import { useAuthStore } from '../stores/auth'
import { useRealtimeTopic } from '../composables/useRealtimeTopic'
import { onProfileUpdated } from '../utils/profileSync'
import { notifyUnreadChanged } from '../utils/unreadSync'
import { formatDateTime, formatNumber } from '../utils/format'

const auth = useAuthStore()
const route = useRoute()
const tr = (key: string, params?: Record<string, unknown>) => t(`social.messages.${key}`, params)
const hintId = useId()

const conversations = ref<Conversation[]>([])
const activePeer = ref<UserSummary | null>(null)
const messages = ref<Message[]>([])
const msgPage = ref(1)
const msgTotal = ref(0)
const MSG_SIZE = 20
const convsLoading = ref(true)
const msgsLoading = ref(false)
const loadingMore = ref(false)
const mobileConversationOpen = ref(false)
const liveMessage = ref('')
const msgBoxRef = ref<HTMLElement>()
const chatHeading = ref<HTMLHeadingElement>()
const conversationList = ref<HTMLUListElement>()
const draft = ref('')
const sending = ref(false)
let disposed = false
let conversationRequest = 0
let newestRequest = 0
let peerRequest = 0

function samePeer(left?: Id, right?: Id) {
  return left != null && right != null && String(left) === String(right)
}

function displayName(peer: UserSummary) {
  return peer.nickname || peer.username
}

function isMine(message: Message) {
  return samePeer(message.senderId, auth.user?.id)
}

function mobileScreen() {
  return window.matchMedia?.('(max-width: 720px)').matches ?? false
}

function canMarkRead() {
  return Boolean(activePeer.value && (!mobileScreen() || mobileConversationOpen.value))
}

async function loadConversations() {
  const request = ++conversationRequest
  try {
    const rows = await listConversations()
    if (disposed || request !== conversationRequest) return
    conversations.value = rows || []
    const selected = conversations.value.find(item => samePeer(item.peer.id, activePeer.value?.id))
    if (selected) activePeer.value = selected.peer
  } catch { /* Shared HTTP feedback. */ } finally {
    if (!disposed && request === conversationRequest) convsLoading.value = false
  }
}

// Page one is the newest. Keep previously fetched older messages when refreshing through WS.
async function loadMessages(keepHistory = false, pinToBottom = false) {
  const id = activePeer.value?.id
  if (id == null) return
  const request = ++newestRequest
  const box = msgBoxRef.value
  const atBottom = box && box.scrollHeight - box.clientHeight - box.scrollTop < 40
  if (!keepHistory) msgsLoading.value = true

  try {
    const data = await pageMessages(id, 1, MSG_SIZE)
    if (disposed || request !== newestRequest || !samePeer(id, activePeer.value?.id)) return
    const latest = (data.records || []).slice().reverse()
    msgTotal.value = Number(data.total) || 0

    if (keepHistory && msgPage.value > 1) {
      const latestIds = new Set(latest.map(message => String(message.id)))
      messages.value = messages.value.filter(message => !latestIds.has(String(message.id))).concat(latest)
    } else {
      msgPage.value = 1
      messages.value = latest
    }

    msgsLoading.value = false
    await nextTick()
    if (!keepHistory || pinToBottom || atBottom) scrollToBottom()
  } catch { /* Shared HTTP feedback. */ } finally {
    if (request === newestRequest) msgsLoading.value = false
  }
}

function scrollToBottom() {
  const box = msgBoxRef.value
  if (box) box.scrollTop = box.scrollHeight
}

async function loadMoreMessages() {
  const id = activePeer.value?.id
  if (id == null || loadingMore.value || messages.value.length >= msgTotal.value) return
  loadingMore.value = true
  const box = msgBoxRef.value
  const previousHeight = box?.scrollHeight ?? 0
  const previousTop = box?.scrollTop ?? 0

  try {
    const data = await pageMessages(id, msgPage.value + 1, MSG_SIZE)
    if (disposed || !samePeer(id, activePeer.value?.id)) return
    const known = new Set(messages.value.map(message => String(message.id)))
    const older = (data.records || []).slice().reverse().filter(message => !known.has(String(message.id)))
    msgPage.value += 1
    msgTotal.value = Number(data.total) || 0
    messages.value = older.concat(messages.value)
    await nextTick()
    if (box) box.scrollTop = previousTop + (box.scrollHeight - previousHeight)
  } catch { /* Shared HTTP feedback. */ } finally {
    if (samePeer(id, activePeer.value?.id)) loadingMore.value = false
  }
}

async function selectConversation(peer: UserSummary, openOnMobile = true) {
  const openingOnMobile = openOnMobile && !mobileConversationOpen.value && mobileScreen()
  if (openOnMobile) mobileConversationOpen.value = true
  if (!samePeer(activePeer.value?.id, peer.id)) {
    activePeer.value = peer
    draft.value = ''
    messages.value = []
    msgPage.value = 1
    msgTotal.value = 0
    loadingMore.value = false
    void loadMessages()
  } else if (openingOnMobile) {
    void loadMessages(true, true)
  }
  if (canMarkRead()) markActiveRead()
  if (openOnMobile && mobileScreen()) {
    await nextTick()
    chatHeading.value?.focus()
  }
}

async function backToConversations() {
  mobileConversationOpen.value = false
  await nextTick()
  const list = conversationList.value
  const button = list?.querySelector<HTMLButtonElement>('[aria-current="true"]') ?? list?.querySelector<HTMLButtonElement>('button')
  button?.focus()
}

function onDraftKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229 ||
      event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return
  event.preventDefault()
  void send()
}

async function send() {
  const draftAtSend = draft.value
  const content = draftAtSend.trim()
  const id = activePeer.value?.id
  if (!content || id == null || sending.value) return

  sending.value = true
  try {
    await sendMessage(id, content)
    if (!disposed && samePeer(id, activePeer.value?.id)) {
      if (draft.value === draftAtSend) draft.value = ''
      await loadMessages(true, true)
    }
    if (!disposed) void loadConversations()
  } catch { /* Shared HTTP feedback. */ } finally {
    sending.value = false
  }
}

function markActiveRead() {
  const peerId = activePeer.value?.id
  if (peerId == null) return
  void markConversationRead(peerId).then(() => {
    if (disposed) return
    const item = conversations.value.find(entry => samePeer(entry.peer.id, peerId))
    if (item) item.unreadCount = 0
    notifyUnreadChanged()
  }).catch(() => {})
}

async function poll() {
  void loadConversations()
  if (!canMarkRead()) return
  await loadMessages(true)
  if (canMarkRead()) markActiveRead()
}

function onRealtimeMessage(message: Message | null) {
  if (message && samePeer(message.senderId, activePeer.value?.id) && canMarkRead()) {
    liveMessage.value = tr('received')
    void loadMessages(true)
    markActiveRead()
  } else {
    void loadConversations()
  }
}

useRealtimeTopic('private_message', onRealtimeMessage, { poll, interval: 5000 })

const queryPeer = () => {
  const raw = route.query.peerId
  return Array.isArray(raw) ? raw.find(value => typeof value === 'string') : raw
}

async function openPeerFromQuery(id: string) {
  const request = ++peerRequest
  const known = conversations.value.find(item => samePeer(item.peer.id, id))
  if (known) return selectConversation(known.peer)
  try {
    const { id: peerId, nickname, username, avatar } = await getUserProfile(id)
    if (disposed || request !== peerRequest) return
    const peer: UserSummary = { id: peerId, nickname, username, avatar }
    if (!conversations.value.some(item => samePeer(item.peer.id, peerId))) {
      conversations.value.unshift({ peer, lastMessage: null, unreadCount: 0 })
    }
    await selectConversation(peer)
  } catch { /* Shared HTTP feedback. */ }
}

watch(queryPeer, id => {
  if (id) void openPeerFromQuery(id)
  else peerRequest += 1
})

const offProfileUpdated = onProfileUpdated(loadConversations)
onMounted(async () => {
  await loadConversations()
  if (disposed) return
  const id = queryPeer()
  const first = conversations.value[0]
  if (id) await openPeerFromQuery(id)
  else if (first && !activePeer.value) await selectConversation(first.peer, false)
})

onUnmounted(() => {
  disposed = true
  offProfileUpdated()
})
</script>

<style scoped lang="less">
.messages-page { max-width: 70rem; margin-inline: auto; }
.messages-layout { display: grid; grid-template-columns: minmax(12rem, 16rem) minmax(0, 1fr); height: clamp(25rem, 66dvh, 48rem); border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); overflow: clip; }
.conv-col { border-inline-end: 1px solid var(--border); overflow: auto; }
.conversations, .message-list { list-style: none; margin: 0; padding: 0; }
.conv-item {
  display: flex; align-items: center; gap: .65rem; width: 100%; min-height: 3.75rem; padding: .6rem .8rem;
  border: 0; border-block-end: 1px solid var(--border); background: transparent; color: var(--text); text-align: start; font: inherit; cursor: pointer;
}
.conv-item:hover, .conv-item[aria-current='true'] { background: var(--surface-raised); }
.conv-item[aria-current='true'] { box-shadow: inset 3px 0 var(--text); }
.conv-item:focus-visible { position: relative; outline: 2px solid var(--focus); outline-offset: -3px; }
.conv-info { min-inline-size: 0; flex: 1; }
.conv-info strong, .conv-last { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.conv-last, .msg-time, .chat-hint { color: var(--muted); font-size: .82rem; }
.unread-count { font-size: .75rem; padding: .15rem .4rem; border: 1px solid var(--border); border-radius: var(--radius); }
.chat-col { min-height: 0; min-width: 0; display: flex; flex-direction: column; }
.chat-header { padding: .7rem 1rem; border-block-end: 1px solid var(--border); }
.chat-header h2 { margin: 0; overflow-wrap: anywhere; font-size: 1.125rem; }
.chat-placeholder { display: grid; place-items: center; }
.chat-body { flex: 1; overflow: auto; padding: 1rem; }
.chat-body:focus-visible { outline-offset: -2px; }
.load-more { display: flex; justify-content: center; }
.msg-row { display: flex; gap: .5rem; margin-block-end: 1rem; align-items: flex-start; }
.msg-row.mine { justify-content: flex-end; }
.msg-bubble { max-inline-size: min(83%, 44rem); }
.msg-content { margin: 0 0 .25rem; padding: .55rem .75rem; background: var(--surface-raised); border: 1px solid var(--border); border-radius: var(--radius); color: var(--text); overflow-wrap: anywhere; white-space: pre-wrap; }
.mine .msg-content { background: var(--accent); color: var(--accent-contrast); }
.mine .msg-time { display: block; text-align: end; }
.chat-input { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .45rem .65rem; align-items: end; padding: .75rem 1rem; border-block-start: 1px solid var(--border); }
.composer-label, .composer-label .ui-field { width: 100%; }
.chat-hint { grid-column: 1 / -1; }
.mobile-back { display: none; }
@media (max-width: 720px) {
  .messages-layout { display: flex; flex-direction: column; }
  .conv-col { border: 0; }
  .chat-col { flex: 1; }
  .messages-layout:not(.open-conversation) :is(.chat-col, .chat-placeholder), .open-conversation .conv-col { display: none; }
  .mobile-back { display: inline-flex; gap: .35rem; }
}
</style>
