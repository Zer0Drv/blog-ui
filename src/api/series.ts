import http from './http'
import type { Id, Page, PageParams, SeriesChapter, SeriesSave, Series, ArticleSeriesNavigation } from './types'

export const pageSeries = (params: PageParams) => http.get<Page<Series>>('/series', { params })
export const getSeries = (slug: string) => http.get<Series>(`/series/${encodeURIComponent(slug)}`)
export const getArticleSeries = (id: Id) => http.get<ArticleSeriesNavigation[]>(`/series/by-article/${id}`)
export const pageManagedSeries = (params: PageParams & { all?: boolean }) => http.get<Page<Series>>('/series/manage', { params })
export const getManagedSeries = (id: Id) => http.get<Series>(`/series/manage/${id}`)
export const createSeries = (data: SeriesSave) => http.post<Series>('/series/manage', data)
export const updateSeries = (id: Id, data: SeriesSave) => http.put<Series>(`/series/manage/${id}`, data)
export const deleteSeries = (id: Id, revision: number | null | undefined) => http.delete<void>(`/series/manage/${id}`, { params: { revision } })
export const pageSeriesCandidates = (params: PageParams & { seriesId?: Id }) => http.get<Page<SeriesChapter>>('/series/manage/candidates', { params })
