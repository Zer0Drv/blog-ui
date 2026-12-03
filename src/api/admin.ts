import http from './http'
import type { Id, Page, PageParams, User, ArticleSummary, ArticleQuery, Comment, FriendLinkSave, FriendLink, SiteConfig, ContentAnalyticsReport } from './types'

// 管理后台接口（M5，全部 /admin 前缀，仅 ADMIN）

// ---- 用户管理 ----
export function pageAdminUsers(params: PageParams & { role?: string | null }) {
  return http.get<Page<User>>('/admin/users', { params })
}

export function banUser(id: Id) {
  return http.put<void>(`/admin/users/${id}/ban`)
}

export function unbanUser(id: Id) {
  return http.put<void>(`/admin/users/${id}/unban`)
}

// role: 'AUTHOR' | 'USER'
export function updateUserRole(id: Id, role: string) {
  return http.put<void>(`/admin/users/${id}/role`, { role })
}

// ---- 文章管理 ----
export function pageAdminArticles(params: ArticleQuery) {
  return http.get<Page<ArticleSummary>>('/admin/articles', { params })
}

export function setArticleTop(id: Id, isTop: number) {
  return http.put<void>(`/admin/articles/${id}/top`, { isTop })
}

export function setArticleRecommended(id: Id, isRecommended: number) {
  return http.put<void>(`/admin/articles/${id}/recommend`, { isRecommended })
}

export function offlineArticle(id: Id) {
  return http.put<void>(`/admin/articles/${id}/offline`)
}

// ---- 评论治理 ----
export function pageAdminComments(params: PageParams & { articleId?: Id }) {
  return http.get<Page<Comment>>('/admin/comments', { params })
}

export function foldComment(id: Id) {
  return http.put<void>(`/admin/comments/${id}/fold`)
}

export function unfoldComment(id: Id) {
  return http.put<void>(`/admin/comments/${id}/unfold`)
}

export function deleteAdminComment(id: Id) {
  return http.delete<void>(`/admin/comments/${id}`)
}

// P0 评论审核：仅 PENDING 状态可通过/拒绝
export function approveComment(id: Id) {
  return http.put<void>(`/admin/comments/${id}/approve`)
}

export function rejectComment(id: Id) {
  return http.put<void>(`/admin/comments/${id}/reject`)
}

// P0 评论回收站：恢复（deleted=1 → 正常）/ 彻底删除（物理删除）
export function restoreComment(id: Id) {
  return http.post<void>(`/admin/comments/${id}/restore`)
}

export function forceDeleteComment(id: Id) {
  return http.delete<void>(`/admin/comments/${id}/force`)
}

// ---- 敏感词库 ----
export function pageSensitiveWords(params: PageParams) {
  return http.get<Page<{ id: Id; word: string; createTime?: string }>>('/admin/sensitive-words', { params })
}

export function addSensitiveWord(word: string) {
  return http.post<void>('/admin/sensitive-words', { word })
}

export function deleteSensitiveWord(id: Id) {
  return http.delete<void>(`/admin/sensitive-words/${id}`)
}

// ---- 站点数据 ----
export function getStatsOverview() {
  return http.get<Record<string, number>>('/admin/stats/overview')
}

export function getStatsRecent() {
  return http.get<{ latestUsers: User[]; latestArticles: ArticleSummary[]; latestComments: Comment[] }>('/admin/stats/recent')
}

export function getContentAnalytics(params: { from?: string; to?: string; timezone?: string }) {
  return http.get<ContentAnalyticsReport>('/admin/stats/content', { params, silent: true })
}

// ---- 站点设置（P0）----
export function getAdminSiteConfig() {
  return http.get<SiteConfig>('/admin/site/config')
}

// values 为 8 键 map：site.name/site.description/site.logo/site.icp/site.footer/site.base_url/comment.review_required/site.friend_links_enabled
export function saveAdminSiteConfig(values: SiteConfig) {
  return http.put<SiteConfig>('/admin/site/config', values)
}

// ---- 友情链接（P1 issue #17）----
export function pageFriendLinks(params: PageParams) {
  return http.get<Page<FriendLink>>('/admin/friend-links', { params })
}

// payload: { name, url, logo?, description?, sort? }
export function createFriendLink(payload: FriendLinkSave) {
  return http.post<Id>('/admin/friend-links', payload)
}

export function updateFriendLink(id: Id, payload: FriendLinkSave) {
  return http.put<void>(`/admin/friend-links/${id}`, payload)
}

// status: 1 启用 / 0 停用
export function setFriendLinkStatus(id: Id, status: number) {
  return http.put<void>(`/admin/friend-links/${id}/status`, { status })
}

export function deleteFriendLink(id: Id) {
  return http.delete<void>(`/admin/friend-links/${id}`)
}
