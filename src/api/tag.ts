import http from './http'
import type { Id, Tag } from './types'

export function listTags() {
  return http.get<Tag[]>('/tags')
}

export function createTag(name: string) {
  return http.post<Id>('/tags', { name })
}

export function updateTag(id: Id, name: string) {
  return http.put<void>(`/tags/${id}`, { name })
}

export function deleteTag(id: Id) {
  return http.delete<void>(`/tags/${id}`)
}
