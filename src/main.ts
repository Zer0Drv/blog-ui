import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './styles/tailwind.css'
import './styles/theme.less'
import App from './App.vue'
import router from './router'
import { setUnauthorizedHandler } from './api/http'
import { useAuthStore } from './stores/auth'
import { ensureSiteConfig } from './composables/useSiteConfig'
import { i18n, installLocale } from './i18n'
import { installAppearance } from './preferences'

installAppearance()
installLocale()

// 提前拉站点配置，同一页面内共享请求与配置状态。
// 页签标题/品牌名在接口返回后会自动换成真实站点名，失败保持兜底
ensureSiteConfig()

const app = createApp(App)
app.use(createPinia())
app.use(i18n)
app.use(router)

// 装配层唯一接线点（#22）：401 → 会话置 expired + SPA 内跳登录页（带过期原因与回跳地址）
setUnauthorizedHandler(() => {
  const auth = useAuthStore()
  auth.expireSession()
  router.push({
    name: 'login',
    query: { reason: 'expired', redirect: router.currentRoute.value.fullPath }
  })
})

app.mount('#app')
