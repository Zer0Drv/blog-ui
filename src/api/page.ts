import http from './http'
import type { Id, Page, PageParams, SitePageSave, SitePage, SiteNavigationItem } from './types'

export const getPage = (slug: string) => http.get<SitePage>(`/pages/${encodeURIComponent(slug)}`)
export const getPageNavigation = () => http.get<SiteNavigationItem[]>('/site/page-navigation')
export const listAdminPages = (params: PageParams) => http.get<Page<SitePage>>('/admin/pages', { params })
export const getAdminPage = (id: Id) => http.get<SitePage>(`/admin/pages/${id}`)
export const createPage = (data: SitePageSave) => http.post<Id>('/admin/pages', data)
export const updatePage = (id: Id, data: SitePageSave) => http.put<Id>(`/admin/pages/${id}`, data)
export const deletePage = (id: Id) => http.delete<void>(`/admin/pages/${id}`)

export function notifyPageNavigationChanged() {
  window.dispatchEvent(new Event('page-navigation-changed'))
}
