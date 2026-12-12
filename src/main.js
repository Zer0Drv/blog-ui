import { createApp } from 'vue'
import { createPinia } from 'pinia'
// 组件与 v-loading 由 ElementPlusResolver 按需加载，命令式服务的样式显式引入。
import 'element-plus/es/components/message/style/css'
import 'element-plus/es/components/message-box/style/css'
import App from './App.vue'
import router from './router'
import { setUnauthorizedHandler } from './api/http'
import { useAuthStore } from './stores/auth'
import { ensureSiteConfig } from './composables/useSiteConfig'

// 提前拉站点配置，同一页面内共享请求与配置状态。
// 页签标题/品牌名在接口返回后会自动换成真实站点名，失败保持兜底
ensureSiteConfig()

const app = createApp(App)
app.use(createPinia())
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
