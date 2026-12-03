import http from './http'
import type { Id, Page, PageParams, Attachment, AttachmentGroup } from './types'

// 附件库（登录即可，仅能操作自己的数据）
export function pageAttachments(params: PageParams & { groupId?: Id | null }) {
  return http.get<Page<Attachment>>('/attachments', { params })
}

export function pageAttachmentGroups() {
  return http.get<AttachmentGroup[]>('/attachments/groups')
}

export function createAttachmentGroup(name: string) {
  return http.post<Id>('/attachments/groups', { name })
}

export function renameAttachmentGroup(id: Id, name: string) {
  return http.put<void>(`/attachments/groups/${id}`, { name })
}

export function deleteAttachmentGroup(id: Id) {
  return http.delete<void>(`/attachments/groups/${id}`)
}

// 移入分组；groupId 传 null 表示移出分组
export function moveAttachment(id: Id, groupId: Id | null) {
  return http.put<void>(`/attachments/${id}`, { groupId })
}

export function deleteAttachment(id: Id) {
  return http.delete<void>(`/attachments/${id}`)
}
