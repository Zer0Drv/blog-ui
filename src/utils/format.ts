import { locale } from '../i18n'

type DateInput = Date | number | string | null | undefined

function displayDate(value: DateInput, options: Intl.DateTimeFormatOptions, fallback = '') {
  if (value == null || value === '') return fallback
  const canonical = typeof value === 'string' ? value.replace(' ', 'T') : value
  const date = canonical instanceof Date
    ? canonical
    : new Date(typeof canonical === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(canonical)
      ? canonical + 'T00:00:00'
      : canonical)
  return Number.isNaN(date.getTime()) ? fallback : new Intl.DateTimeFormat(locale.value, options).format(date)
}

export function formatDate(value: DateInput, fallback = '') {
  return displayDate(value, { dateStyle: 'medium' }, fallback)
}

export function formatDateTime(value: DateInput, fallback = '') {
  return displayDate(value, { dateStyle: 'medium', timeStyle: 'short' }, fallback)
}

export function formatMonth(value: DateInput, fallback = '') {
  return displayDate(typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) ? value + '-01' : value,
    { year: 'numeric', month: 'long' }, fallback)
}

export function formatTime(value: DateInput, fallback = '') {
  return displayDate(value, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, fallback)
}

export function formatNumber(value: number | string | null | undefined, options?: Intl.NumberFormatOptions) {
  const number = Number(value ?? 0)
  return new Intl.NumberFormat(locale.value, options).format(Number.isFinite(number) ? number : 0)
}

export function formatPercent(value: number) {
  return formatNumber(value / 100, { style: 'percent' })
}

export function formatBytes(value: number | string | null | undefined) {
  const bytes = Number(value ?? 0)
  if (!Number.isFinite(bytes)) return ''
  if (bytes < 1024) return formatNumber(bytes, { style: 'unit', unit: 'byte' })
  if (bytes < 1024 ** 2) return formatNumber(bytes / 1024, {
    style: 'unit', unit: 'kilobyte', minimumFractionDigits: 1, maximumFractionDigits: 1
  })
  return formatNumber(bytes / 1024 ** 2, {
    style: 'unit', unit: 'megabyte', minimumFractionDigits: 2, maximumFractionDigits: 2
  })
}
