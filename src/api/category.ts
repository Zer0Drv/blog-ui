import http from './http'
import type { Id, Category } from './types'

export function listCategories() {
  return http.get<Category[]>('/categories')
}

export function createCategory(data: Omit<Category, 'id' | 'children'>) {
  return http.post<Id>('/categories', data)
}

export function updateCategory(id: Id, data: Omit<Category, 'id' | 'children'>) {
  return http.put<void>(`/categories/${id}`, data)
}

export function deleteCategory(id: Id) {
  return http.delete<void>(`/categories/${id}`)
}
