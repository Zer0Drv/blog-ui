import { locale, t } from '../i18n'

export function apiErrorMessage(code: string | undefined, serverMessage: string | undefined, fallback = 'errors.request') {
  // Chinese backend errors can include field-specific validation and dynamic limits.
  if (locale.value === 'zh-CN' && serverMessage) return serverMessage
  if (code) {
    const key = 'errors.api.' + code
    const translation = t(key)
    if (translation !== key) return translation
  }
  return t(fallback)
}
