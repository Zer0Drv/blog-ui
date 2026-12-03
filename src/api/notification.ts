import http from './http'
import type { Id, Page, Notification } from './types'
export const adminCommentNotifications = (commentId: Id) => http.get<Notification[]>('/admin/notifications', { params: { commentId } })
export const retractNotification = (id: Id) => http.delete<void>(`/admin/notifications/${id}`)

// 通知接口（M4）：分页/未读数/已读
// type 可空：COMMENT_REPLY/MENTION/ARTICLE_LIKE/FOLLOW/PRIVATE_MESSAGE/SYSTEM
export function pageNotifications(type = '', page = 1, size = 10) {
  return http.get<Page<Notification>>('/notifications', { params: { type: type || undefined, page, size } })
}

// 未读数：{count}
export function getUnreadCount() {
  return http.get<{ count: number }>('/notifications/unread-count')
}

export function markRead(id: Id) {
  return http.put<void>(`/notifications/${id}/read`)
}

export function markAllRead() {
  return http.put<void>('/notifications/read-all')
}
