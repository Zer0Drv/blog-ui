import http from './http'
import type { ArticleQuery, ArticleSearch, ArchiveMonth } from './types'

// 阅读侧公开接口：全文搜索 / 文章归档

// 搜索：keyword/categoryId/tagId/publishedFrom/publishedTo/sort/page/size。
// 日期为含首尾的 YYYY-MM-DD；响应含 searchMode/effectiveSort，记录含纯文本 snippet/highlightTerms。
export function searchArticles(params: ArticleQuery) {
  return http.get<ArticleSearch>('/articles/search', { params })
}

// 归档时间线：GET /articles/archives → [{month, count, articles:[{id,title,publishTime}]}]
export function getArchives() {
  return http.get<ArchiveMonth[]>('/articles/archives')
}
