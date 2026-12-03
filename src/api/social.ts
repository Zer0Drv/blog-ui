import http from './http'
import type { Id, Page, UserSummary, UserProfile, ArticleSummary } from './types'

// 社交接口（M4）：关注/用户主页/关注动态
export function follow(id: Id) {
  return http.post<void>(`/users/${id}/follow`)
}

export function unfollow(id: Id) {
  return http.delete<void>(`/users/${id}/follow`)
}

// 粉丝分页（FollowUserVO）
export function listFollowers(id: Id, page = 1, size = 10) {
  return http.get<Page<UserSummary>>(`/users/${id}/followers`, { params: { page, size } })
}

// 关注分页（FollowUserVO）
export function listFollowing(id: Id, page = 1, size = 10) {
  return http.get<Page<UserSummary>>(`/users/${id}/following`, { params: { page, size } })
}

// 用户公开信息：{id,username,nickname,avatar,bio,followerCount,followingCount,articleCount,followed}
export function getUserProfile(id: Id) {
  return http.get<UserProfile>(`/users/${id}/profile`)
}

// 用户已发布文章分页（ArticleListVO）
export function pageUserArticles(id: Id, page = 1, size = 10) {
  return http.get<Page<ArticleSummary>>(`/users/${id}/articles`, { params: { page, size } })
}

// 关注动态 Feed（ArticleListVO，publish_time 倒序）
export function pageFeed(page = 1, size = 10) {
  return http.get<Page<ArticleSummary>>('/feed', { params: { page, size } })
}
