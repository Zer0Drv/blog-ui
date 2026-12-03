<template>
  <AuthShell narrow>
    <div class="callback" role="status">
      <LoaderCircle v-if="pending" aria-hidden="true" />
      <p>{{ t(pending ? 'auth.oauthPending' : 'auth.oauthReturning') }}</p>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { notify } from '../ui/feedback'
import { LoaderCircle } from '@lucide/vue'
import { useAuthStore } from '../stores/auth'
import { t } from '../i18n'
import AuthShell from '../ui/AuthShell.vue'

// GitHub OAuth 回跳页：取后端 302 带回的一次性 code → POST /auth/oauth/exchange 换 Cookie 会话 → 回首页（#13）
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const pending = ref(true)

onMounted(async () => {
  const code = route.query.code
  if (!code) {
    pending.value = false
    notify.error(t('auth.oauthMissing'))
    router.replace('/login')
    return
  }
  try {
    const result = await auth.exchangeOAuthCode(String(code))
    if (result?.mfaRequired) {
      await router.replace({ name: 'totp-login' })
      return
    }
    notify.success(t('auth.oauthComplete'))
    router.replace('/')
  } catch {
    // code 缺失/过期/已使用（后端 400/401）：提示并回登录页重试
    pending.value = false
    notify.error(t('auth.oauthInvalid'))
    router.replace('/login')
  }
})
</script>

<style scoped lang="less">
.callback { display: grid; justify-items: center; text-align: center; color: var(--muted); }
@media (prefers-reduced-motion: no-preference) {
  .callback svg { animation: spin 900ms linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
}
</style>
