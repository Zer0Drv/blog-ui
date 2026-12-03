import { ref } from 'vue'
import { notify } from '../ui/feedback'
import { t } from '../i18n'
import type { ImportedArticle } from '../api/types'
import { importArticle } from '../api/article'

// 导入支持的扩展名：.md/.markdown/.txt/.html/.htm 单文件 + .zip 批量
export const IMPORT_ACCEPT_EXT = ['.md', '.markdown', '.txt', '.html', '.htm', '.zip']
export const IMPORT_ACCEPT = IMPORT_ACCEPT_EXT.join(',')

// 与后端 ArticleTransferService 对齐：单文件 ≤2MB，zip ≤5MB
const IMPORT_MAX_SIZE = 2 * 1024 * 1024
const IMPORT_ZIP_MAX_SIZE = 5 * 1024 * 1024

/**
 * 前端预校验（后端仍会再校验）：扩展名白名单 + 大小限制
 * @returns {{ok: boolean, message?: string}}
 */
export function validateImportFile(file?: Pick<File, 'name' | 'size'> | null): { ok: true } | { ok: false; message: string } {
  const name = (file?.name || '').toLowerCase()
  if (!IMPORT_ACCEPT_EXT.some(ext => name.endsWith(ext))) {
    return { ok: false, message: t('articleImport.fileType') }
  }
  const isZip = name.endsWith('.zip')
  const max = isZip ? IMPORT_ZIP_MAX_SIZE : IMPORT_MAX_SIZE
  if ((file?.size ?? 0) > max) {
    return { ok: false, message: t(isZip ? 'articleImport.zipSize' : 'articleImport.fileSize') }
  }
  return { ok: true }
}

/**
 * 文章导入共享逻辑（issue #16）：我的文章来源与编辑器页共用。
 * 单篇成功 → onImported(item)（一般由调用方跳新草稿编辑页）；
 * 批量（多篇成功或含失败明细）→ onBatchDone()（一般由调用方刷新列表）。
 * 失败明细限前 5 条拼进提示，避免 zip 大批量刷爆消息条。
 */
export function useArticleImport(options: {
  onImported?: (article: ImportedArticle) => unknown
  onBatchDone?: () => unknown
} = {}) {
  const importing = ref(false)

  async function handleFile(file?: File | null) {
    if (!file) return
    const v = validateImportFile(file)
    if (!v.ok) {
      notify.error(v.message)
      return
    }
    importing.value = true
    try {
      const data = await importArticle(file)
      const imported = data?.imported || []
      const failed = data?.failed || []
      if (failed.length > 0) {
        const detail = failed.slice(0, 5).map(f => t('articleImport.failure', { name: f.name, message: f.message })).join(t('articleImport.separator'))
        notify.warning(t('articleImport.summary', { imported: imported.length, failed: failed.length, detail }))
        options.onBatchDone?.()
        return
      }
      if (imported.length === 1) {
        notify.success(t('articleImport.single'))
        const warnings = imported[0].warnings || []
        if (warnings.length > 0) {
          notify.warning(warnings.join(t('articleImport.separator')))
        }
        options.onImported?.(imported[0])
      } else if (imported.length > 1) {
        notify.success(t('articleImport.batch', { count: imported.length }))
        options.onBatchDone?.()
      }
    } catch { /* 拦截器已提示 */ } finally {
      importing.value = false
    }
  }

  return { importing, handleFile }
}
