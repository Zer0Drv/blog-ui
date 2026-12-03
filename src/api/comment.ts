import http from './http'
import type { Id, Page, Comment, CommentCreate } from './types'

// 评论接口（M3）
// 主评论分页：sort ∈ time_desc(默认)/time_asc/hot
export function listComments(articleId: Id, sort = 'time_desc', page = 1, size = 10) {
  return http.get<Page<Comment>>('/comments', { params: { articleId, sort, page, size } })
}

// 某主评论的回复分页（时间正序）
export function listReplies(rootId: Id, page = 1, size = 10) {
  return http.get<Page<Comment>>(`/comments/${rootId}/replies`, { params: { page, size } })
}

// 发表评论/回复：{articleId, content, parentId?, replyToUserId?}
// rawResponse：命中敏感词时后端仍返回 code=200 但 message 提示「已进入审核」，需要完整 R 体
export function createComment(data: CommentCreate) {
  return http.post<Id>('/comments', data, { rawResponse: true })
}

// 删除评论（本人或 ADMIN）
export function deleteComment(id: Id) {
  return http.delete<void>(`/comments/${id}`)
}
