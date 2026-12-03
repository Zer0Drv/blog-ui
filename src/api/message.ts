import http from './http'
import type { Id, Page, Message, Conversation } from './types'

// 私信接口（M4，v1 轮询）
// 会话列表：[{peer, lastMessage:{content,createTime,senderId}, unreadCount}]
export function listConversations() {
  return http.get<Conversation[]>('/messages/conversations')
}

// 与某人的消息分页（create_time 倒序，前端倒转展示）
export function pageMessages(peerId: Id, page = 1, size = 20) {
  return http.get<Page<Message>>('/messages', { params: { peerId, page, size } })
}

// 发送私信：{receiverId, content}
export function sendMessage(receiverId: Id, content: string) {
  return http.post<Id>('/messages', { receiverId, content })
}

// 把该会话中发给我的未读消息全部标记已读
export function markConversationRead(peerId: Id) {
  return http.put<void>('/messages/read', null, { params: { peerId } })
}
