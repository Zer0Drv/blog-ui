import type { AxiosResponse } from 'axios'
import http from './http'
import type { Id, ArticleStatus, Page, UserCredentials, ArticleSummary, Article, ArticleSave, ArticleDraft, ArticleVersion, ArticleQuery, ArticleImportResult } from './types'

// 公开接口
export function pageArticles(params: ArticleQuery) {
  return http.get<Page<ArticleSummary>>('/articles', { params })
}

export function getArticle(id: Id, accessToken?: string) {
  return accessToken
    ? http.get<Article>(`/articles/${id}`, { headers: { 'X-Article-Access-Token': accessToken } })
    : http.get<Article>(`/articles/${id}`)
}

// 按 slug 取文章详情（公开；Zer0Drv/blog#14 固定链接，与 id 详情并存）
export function getArticleBySlug(slug: string, accessToken?: string) {
  const url = `/articles/slug/${encodeURIComponent(slug)}`
  return accessToken
    ? http.get<Article>(url, { headers: { 'X-Article-Access-Token': accessToken } })
    : http.get<Article>(url)
}

export function verifyArticlePassword(id: Id, data: Pick<UserCredentials, 'captchaId' | 'captchaCode'> & { password: string }) {
  return http.post<{ accessToken: string; expiresIn: number }>(`/articles/${id}/password`, data)
}

// 写作接口（ADMIN / AUTHOR）
export function createArticle(data: ArticleSave) {
  return http.post<Id>('/articles', data)
}

export function updateArticle(id: Id, data: ArticleSave) {
  return http.put<Article>(`/articles/${id}`, data)
}

// 作者工作区与公开详情分离：已发布文章的保存不会替换线上版本。
export function getArticleEditing(id: Id) {
  return http.get<Article>(`/articles/${id}/editing`)
}

export function publishArticle(id: Id, data: ArticleSave) {
  return http.post<Article>(`/articles/${id}/publish`, data)
}

export function discardArticleWorkingCopy(id: Id, editRevision: number | null) {
  return http.delete<Article>(`/articles/${id}/working-copy`, { params: { editRevision } })
}

export function deleteArticle(id: Id) {
  return http.delete<void>(`/articles/${id}`)
}

export function updateArticleStatus(id: Id, status: ArticleStatus) {
  return http.put<void>(`/articles/${id}/status`, { status })
}

export function pageMyArticles(params: ArticleQuery) {
  return http.get<Page<ArticleSummary>>('/articles/mine', { params })
}

// 自动保存写入持久工作稿，响应携带新的 editRevision。
export function autosaveArticle(id: Id, data: ArticleDraft) {
  return http.put<Article & Pick<ArticleDraft, 'savedAt'>>(`/articles/${id}/autosave`, data)
}

export function getAutosave(id: Id) {
  return http.get<ArticleDraft | null>(`/articles/${id}/autosave`)
}

// 版本历史
export function listArticleVersions(id: Id) {
  return http.get<ArticleVersion[]>(`/articles/${id}/versions`)
}

export function getArticleVersion(id: Id, version: number) {
  return http.get<ArticleVersion>(`/articles/${id}/versions/${version}`)
}

export function restoreArticleVersion(id: Id, version: number, editRevision: number | null) {
  return http.post<Article>(`/articles/${id}/restore/${version}`, null, { params: { editRevision } })
}

// 回收站
export function restoreArticle(id: Id) {
  return http.post<void>(`/articles/${id}/restore`)
}

export function forceDeleteArticle(id: Id) {
  return http.delete<void>(`/articles/${id}/force`)
}

// 从 Content-Disposition 解析下载文件名（优先 RFC 5987 filename*，兼容 filename=）
function parseDispositionFilename(disposition: unknown) {
  if (typeof disposition !== 'string') return ''
  const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  if (star) {
    try { return decodeURIComponent(star[1].trim()) } catch { return star[1].trim() }
  }
  const plain = /filename="?([^";]+)"?/i.exec(disposition)
  return plain ? plain[1].trim() : ''
}

// 触发浏览器下载 blob 响应；失败时 http 拦截器已把 blob 错误体转 JSON 并统一提示业务码
function downloadBlob(resp: AxiosResponse<Blob>, fallbackFilename: string) {
  const filename = parseDispositionFilename(resp.headers?.['content-disposition']) || fallbackFilename
  const url = URL.createObjectURL(resp.data)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

// 导出文章为 md/html 文件并触发浏览器下载
export async function exportArticle(id: Id, format: 'md' | 'html' = 'md') {
  const resp = await http.get(`/articles/${id}/export`, {
    params: { format },
    responseType: 'blob'
  })
  downloadBlob(resp, `article-${id}.${format === 'html' ? 'html' : 'md'}`)
}

// 批量导出勾选文章打包 zip（ADMIN 全部 / AUTHOR 仅本人）；ids 逗号拼接由后端拆分
export async function exportArticlesZip(ids: Id[]) {
  const resp = await http.get('/articles/export', {
    params: { ids: ids.join(',') },
    responseType: 'blob'
  })
  downloadBlob(resp, 'articles-export.zip')
}

// 导入 .md/.markdown/.txt/.html/.htm 单文件（≤2MB）或 .zip 批量（≤5MB）。
// 响应统一为 { imported: [{id, title, warnings, externalImages}], failed: [{name, message}] }；
// 单文件硬性失败（扩展名/大小/front matter 非法）仍走业务异常由拦截器提示
export function importArticle(file: File) {
  const form = new FormData()
  form.append('file', file)
  return http.post<ArticleImportResult>('/articles/import', form)
}
