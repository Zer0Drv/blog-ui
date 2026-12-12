import { defineStore } from 'pinia'
import http from '../api/http'
import { useRealtimeStore } from './realtime'
import { ROLES, ROLE_GROUPS } from '../constants/roles'

// 触发图形验证码的后端业务码（单一来源在 api/captcha.js，此处再导出方便视图从 store 一处拿全登录契约）
export { CAPTCHA_REQUIRED_CODE } from '../api/captcha'

// 探测请求按 Pinia 实例隔离，不把 Promise 写入可序列化的状态。
const probes = new WeakMap()

// 登录态基于后端 HttpOnly Cookie（AUTH_TOKEN，#13）：前端不持有 token，
// 通过 GET /auth/me 探测（200=已登录，401=未登录）
//
// 会话生命周期收口（#22）：
// - status 是唯一会话状态机：anonymous → pending → authenticated / expired
// - _applyUser 是唯一会话迁移点：null→user 建 WS，user→null 断 WS
// - fetchMe 负责读取当前用户，login/logout/expireSession/ensureSession 全部经 _applyUser
export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    mfaChallenge: null,
    // 会话状态机：anonymous（初始/未登录/登出）→ pending（探测中）→ authenticated（已登录）/ expired（会话失效）
    status: 'anonymous',
    // 会话探测是否已执行（路由守卫首次导航时经 /auth/me 恢复会话）
    sessionChecked: false
  }),
  getters: {
    isLoggedIn: s => !!s.user,
    isAdmin: s => [ROLES.ADMIN, ROLES.SUPER_ADMIN].includes(s.user?.role),
    // 写作者组（ADMIN/AUTHOR）：写文章、我的文章等入口共用
    canWrite: s => ROLE_GROUPS.WRITERS.includes(s.user?.role),
    hasRole: s => role => s.hasAnyRole(role),
    hasAnyRole: s => (...roles) => roles.includes(s.user?.role) || (s.user?.role === ROLES.SUPER_ADMIN && roles.includes(ROLES.ADMIN))
  },
  actions: {
    // 私有接缝：唯一会话迁移点。null→user 触发 realtime.connect()，
    // user→null 触发 realtime.disconnect()；user→user / null→null 无动作（幂等）
    _applyUser(user, statusWhenNull = 'anonymous') {
      const prev = this.user
      this.user = user
      this.status = user ? 'authenticated' : statusWhenNull
      this.sessionChecked = true
      const realtime = useRealtimeStore()
      if (!prev && user) realtime.connect()
      else if (prev && !user) realtime.disconnect()
    },
    // /auth/login 唯一调用方；form 透传验证码字段 {username, password, captchaId?, captchaCode?}
    // 触发验证码时 reject 且 err.code === CAPTCHA_REQUIRED_CODE（由 http 拦截器透传）
    async login({ username, password, captchaId, captchaCode }) {
      const payload = { username, password }
      if (captchaId) {
        payload.captchaId = captchaId
        payload.captchaCode = captchaCode
      }
      // 后端校验通过后 Set-Cookie: AUTH_TOKEN（HttpOnly），响应体不再含 token
      this.mfaChallenge = null
      const result = await http.post('/auth/login', payload)
      if (this._acceptMfa(result)) return { mfaRequired: true }
      await this.fetchMe()
    },
    async register(form) {
      await http.post('/auth/register', form)
      await this.fetchMe()
    },
    async sendEmailCode(email) {
      await http.post('/auth/email-code', { email })
    },
    // 密码找回：发码（SCENE_RESET）；邮箱未注册后端返回 EMAIL_NOT_REGISTERED
    async sendResetCode(email) {
      await http.post('/auth/password-reset-code', { email })
    },
    // 密码找回：验码成功后 BCrypt 更新密码；历史 token 不作废（后端 JWT 取舍）
    async resetPassword(form) {
      await http.post('/auth/password-reset', form)
    },
    // GitHub OAuth 回跳：一次性 code 换 Cookie 会话（POST /auth/oauth/exchange）
    async exchangeOAuthCode(code) {
      this.mfaChallenge = null
      const result = await http.post('/auth/oauth/exchange', { code })
      if (this._acceptMfa(result)) return { mfaRequired: true }
      await this.fetchMe()
    },
    _acceptMfa(result) {
      if (result?.mfa_required !== 'true' || !result.challenge) return false
      this._applyUser(null)
      this.mfaChallenge = result.challenge
      return true
    },
    async completeMfa(code) {
      if (!this.mfaChallenge) throw new Error('请重新登录')
      await http.post('/auth/totp/login', { challenge: this.mfaChallenge, code })
      this.mfaChallenge = null
      await this.fetchMe()
    },
    cancelMfa() { this.mfaChallenge = null },
    // 主动登录或更新资料后重新读取用户，不与登录前的探测共用请求。
    async fetchMe() {
      this._applyUser(await http.get('/auth/me'))
    },
    // 同一实例的并发导航等待同一次探测。期间若已登录或登出，忽略旧响应。
    async ensureSession() {
      if (this.sessionChecked) return
      if (probes.has(this)) return probes.get(this)
      this.status = 'pending'
      const probe = http.get('/auth/me').then(user => {
        if (this.status === 'pending') this._applyUser(user)
      }, error => {
        if (this.status !== 'pending') return
        if (error?.response?.status === 401) this._applyUser(null)
        else this.status = 'anonymous' // 网络错误不锁定，下次导航重试
      }).finally(() => probes.delete(this))
      probes.set(this, probe)
      return probe
    },
    // Cookie 会话失效（401 出口回调）：断 WS、置 expired，由装配层负责跳登录页
    expireSession() {
      this._applyUser(null, 'expired')
    },
    async logout() {
      this.mfaChallenge = null
      // 后端清 Cookie + 拉黑 token；后端报错（如 cookie 已失效）也允许本地登出
      try { await http.post('/auth/logout') } catch { /* 本地登出兜底 */ }
      this._applyUser(null)
    }
  }
})
