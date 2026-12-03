import http from './http'
import type { Id, Page, PageParams, AttachmentCleanupItem, AttachmentCleanupReport, AttachmentCleanupScan, AttachmentCleanupState } from './types'

const base = '/admin/attachments/cleanup'
export const pageAttachmentCleanup = (params: PageParams) => http.get<Page<AttachmentCleanupItem>>(base, { params })
export const getAttachmentCleanupReport = () => http.get<AttachmentCleanupReport>(`${base}/report`)
export const scanAttachmentObjects = () => http.post<AttachmentCleanupScan>(`${base}/scan`, null, { timeout: 120000 })
export const restoreAttachmentObject = (id: Id) => http.post<void>(`${base}/${id}/restore`)
export const purgeAttachmentObject = (id: Id) => http.delete<{ state: AttachmentCleanupState }>(`${base}/${id}`, { timeout: 120000 })
