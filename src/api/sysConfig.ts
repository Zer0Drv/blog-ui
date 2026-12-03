import http from './http'
import type { Page, PageParams, SystemSetting, SystemSettingAudit } from './types'

export const getSysConfig = () => http.get<SystemSetting[]>('/admin/sys/config')
export const updateSysConfig = (values: Record<string, unknown>) => http.put<void>('/admin/sys/config', values)
export const resetSysConfig = (key: string) => http.delete<void>(`/admin/sys/config/${encodeURIComponent(key)}`)
export const getSysConfigAudit = (params: PageParams) => http.get<Page<SystemSettingAudit>>('/admin/sys/config/audit', { params })
