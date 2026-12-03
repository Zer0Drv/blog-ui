import type { SystemSetting } from '../api/types'
import { t } from '../i18n'

const labels: Record<string, string> = {
  'blog.captcha.code-ttl-seconds': 'codeExpiry',
  'jwt.expiration-ms': 'jwtExpiry',
  'blog.auth.cookie.same-site': 'sameSite',
  'blog.upload-daily-limit': 'dailyUploadLimit',
  'blog.upload.max-bytes': 'uploadByteLimit',
  'blog.upload.allowed-extensions': 'uploadExtensions',
  'blog.upload.storage': 'uploadStorage',
  'blog.search.fulltext-enabled': 'fullText'
}
const captchaScenes = new Set(['login', 'register', 'email-code', 'password-reset', 'comment', 'article-password'])

export function systemSettingLabel({ key, description }: Pick<SystemSetting, 'key' | 'description'>) {
  const scene = /^blog\.captcha\.scenes\.([\w-]+)\.(threshold|window-seconds)$/.exec(key)
  if (scene && captchaScenes.has(scene[1])) {
    const label = scene[2] === 'threshold' ? 'sysConfig.threshold' : 'sysConfig.window'
    return t(label, { scene: t('sysConfig.scene.' + scene[1]) })
  }
  return labels[key] ? t('sysConfig.' + labels[key]) : description
}
