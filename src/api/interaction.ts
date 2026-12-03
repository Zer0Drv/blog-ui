import http from './http'
import type { Id, Page, ArticleSummary } from './types'

// 互动接口（M3）：文章点赞/收藏、评论点赞、我的收藏
export function likeArticle(id: Id) {
  return http.post<void>(`/articles/${id}/like`)
}

export function unlikeArticle(id: Id) {
  return http.delete<void>(`/articles/${id}/like`)
}

export function favoriteArticle(id: Id) {
  return http.post<void>(`/articles/${id}/favorite`)
}

export function unfavoriteArticle(id: Id) {
  return http.delete<void>(`/articles/${id}/favorite`)
}

export function likeComment(id: Id) {
  return http.post<void>(`/comments/${id}/like`)
}

export function unlikeComment(id: Id) {
  return http.delete<void>(`/comments/${id}/like`)
}

// 我的收藏文章分页（ArticleListVO）
export function pageMyFavorites(page = 1, size = 10) {
  return http.get<Page<ArticleSummary>>('/articles/mine/favorites', { params: { page, size } })
}
