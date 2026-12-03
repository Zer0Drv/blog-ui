<template>
  <AuthShell>
    <h1>{{ t('auth.signIn') }}</h1>
    <UiTabs v-model="tab" :options="tabs" :label="t('auth.account')">
      <template #panel-login>
        <form class="ui-form" @submit.prevent="onLogin">
          <div class="ui-form-field">
            <label for="login-user">{{ t('auth.username') }}</label>
            <UiInput id="login-user" v-model="loginForm.username" autocomplete="username" />
          </div>
          <div class="ui-form-field">
            <label for="login-password">{{ t('auth.password') }}</label>
            <UiInput id="login-password" v-model="loginForm.password" type="password" show-password autocomplete="current-password" />
          </div>
          <div v-if="loginCaptcha.visible" class="ui-form-field">
            <div class="ui-field-label">{{ t('auth.imageCode') }}</div>
            <CaptchaInput ref="loginCaptchaRef" v-model="loginCaptcha.value" scene="login" />
          </div>
          <div class="forgot-row">
            <button class="ui-button ui-button--text forgot-link" type="button" @click="goReset">{{ t('auth.forgot') }}</button>
          </div>
          <button class="ui-button ui-button--primary" type="submit" :aria-busy="loading" :disabled="loading">{{ t('auth.signIn') }}</button>
          <button class="ui-button github-btn" type="button" @click="onGithubLogin">{{ t('auth.github') }}</button>
        </form>
      </template>
      <template #panel-register>
        <form class="ui-form" @submit.prevent="onRegister">
          <div class="ui-form-field">
            <label for="register-user">{{ t('auth.username') }}</label>
            <UiInput id="register-user" v-model="regForm.username" :placeholder="t('auth.usernameLength')" autocomplete="username" />
          </div>
          <div class="ui-form-field">
            <label for="register-password">{{ t('auth.password') }}</label>
            <UiInput id="register-password" v-model="regForm.password" type="password" show-password :placeholder="t('auth.registerLength')" autocomplete="new-password" />
          </div>
          <div class="ui-form-field">
            <label for="register-name">{{ t('auth.optionalName') }}</label>
            <UiInput id="register-name" v-model="regForm.nickname" autocomplete="nickname" />
          </div>
          <div class="ui-form-field">
            <label for="register-email">{{ t('auth.email') }}</label>
            <div class="code-row">
              <UiInput id="register-email" v-model="regForm.email" type="email" autocomplete="email" />
              <button class="ui-button" type="button" @click="onSendCode" :disabled="countdown > 0">{{ countdown > 0 ? t('auth.seconds', { count: countdown }) : t('auth.sendCode') }}</button>
            </div>
          </div>
          <div class="ui-form-field">
            <label for="register-code">{{ t('auth.code') }}</label>
            <UiInput id="register-code" v-model="regForm.code" :placeholder="t('auth.sixDigits')" maxlength="6" inputmode="numeric" autocomplete="one-time-code" />
          </div>
          <button class="ui-button ui-button--primary" type="submit" :aria-busy="loading" :disabled="loading">{{ t('auth.registerSubmit') }}</button>
        </form>
      </template>
      <template #panel-reset>
        <form class="ui-form" novalidate @submit.prevent="onResetPassword">
          <div class="ui-form-field">
            <label for="reset-email">{{ t('auth.email') }}</label>
            <div class="code-row">
              <UiInput id="reset-email" v-model="resetForm.email" type="email" autocomplete="email"
                :aria-invalid="Boolean(resetErrors.email)" :aria-describedby="resetErrors.email ? 'reset-email-error' : undefined" />
              <button class="ui-button" type="button" @click="onSendResetCode" :disabled="resetCountdown > 0">{{ resetCountdown > 0 ? t('auth.seconds', { count: resetCountdown }) : t('auth.sendCode') }}</button>
            </div>
            <p v-if="resetErrors.email" id="reset-email-error" class="field-error" role="alert">{{ t(resetErrors.email) }}</p>
          </div>
          <div class="ui-form-field">
            <label for="reset-code">{{ t('auth.code') }}</label>
            <UiInput id="reset-code" v-model="resetForm.code" :placeholder="t('auth.sixDigits')" maxlength="6" inputmode="numeric"
              autocomplete="one-time-code" :aria-invalid="Boolean(resetErrors.code)" :aria-describedby="resetErrors.code ? 'reset-code-error' : undefined" />
            <p v-if="resetErrors.code" id="reset-code-error" class="field-error" role="alert">{{ t(resetErrors.code) }}</p>
          </div>
          <div class="ui-form-field">
            <label for="reset-password">{{ t('auth.newPassword') }}</label>
            <UiInput id="reset-password" v-model="resetForm.newPassword" type="password" show-password autocomplete="new-password"
              :aria-invalid="Boolean(resetErrors.newPassword)" :aria-describedby="resetErrors.newPassword ? 'reset-password-error' : undefined" />
            <p v-if="resetErrors.newPassword" id="reset-password-error" class="field-error" role="alert">{{ t(resetErrors.newPassword) }}</p>
          </div>
          <div class="ui-form-field">
            <label for="reset-confirm">{{ t('auth.confirmPassword') }}</label>
            <UiInput id="reset-confirm" v-model="resetForm.confirmPassword" type="password" show-password autocomplete="new-password"
              :aria-invalid="Boolean(resetErrors.confirmPassword)" :aria-describedby="resetErrors.confirmPassword ? 'reset-confirm-error' : undefined" />
            <p v-if="resetErrors.confirmPassword" id="reset-confirm-error" class="field-error" role="alert">{{ t(resetErrors.confirmPassword) }}</p>
          </div>
          <button class="ui-button ui-button--primary" type="submit" :aria-busy="loading" :disabled="loading">{{ t('auth.reset') }}</button>
        </form>
      </template>
    </UiTabs>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CaptchaInput from '../components/CaptchaInput.vue'
import { t } from '../i18n'
import { useAuthStore, CAPTCHA_REQUIRED_CODE } from '../stores/auth'
import { notify } from '../ui/feedback'
import AuthShell from '../ui/AuthShell.vue'
import UiInput from '../ui/UiInput.vue'
import UiTabs from '../ui/UiTabs.vue'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const tab = ref<'login' | 'register' | 'reset'>('login')
const tabs = computed(() => [
  { value: 'login' as const, label: t('auth.signIn') },
  { value: 'register' as const, label: t('auth.register') },
  { value: 'reset' as const, label: t('auth.reset') }
])
const loading = ref(false)
const countdown = ref(0)
const resetCountdown = ref(0)
let registrationTimer: ReturnType<typeof setInterval> | undefined
let resetTimer: ReturnType<typeof setInterval> | undefined

const loginForm = reactive({ username: '', password: '' })
const regForm = reactive({ username: '', password: '', nickname: '', email: '', code: '' })
const loginCaptcha = reactive({ visible: false, value: { captchaId: '', captchaCode: '' } })
const loginCaptchaRef = useTemplateRef<{ refresh: () => void }>('loginCaptchaRef')
const resetForm = reactive({ email: '', code: '', newPassword: '', confirmPassword: '' })
const resetErrors = reactive({ email: '', code: '', newPassword: '', confirmPassword: '' })

onMounted(() => {
  if (route.query.error === 'oauth_failed') notify.error(t('auth.oauthFailed'))
  if (route.query.reason === 'expired') notify.warning(t('auth.expired'))
})

onUnmounted(() => {
  clearInterval(registrationTimer)
  clearInterval(resetTimer)
})

function onGithubLogin() {
  const origin = import.meta.env.VITE_API_ORIGIN || 'http://localhost:8082'
  window.location.href = `${origin}/oauth2/authorization/github`
}

async function onLogin() {
  if (loading.value) return
  loading.value = true
  try {
    const result = await auth.login({
      ...loginForm,
      ...(loginCaptcha.visible ? loginCaptcha.value : {})
    })
    loginCaptcha.visible = false
    loginCaptcha.value = { captchaId: '', captchaCode: '' }
    loginForm.password = ''
    if (result?.mfaRequired) {
      await router.push({ name: 'totp-login', query: route.query.redirect ? { redirect: route.query.redirect } : {} })
      return
    }
    notify.success(t('auth.signedIn'))
    await router.push(route.query.redirect ? String(route.query.redirect) : { name: 'home' })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === CAPTCHA_REQUIRED_CODE) {
      if (loginCaptcha.visible) loginCaptchaRef.value?.refresh()
      loginCaptcha.visible = true
    }
  } finally {
    loading.value = false
  }
}

async function onSendCode() {
  if (countdown.value) return
  if (!regForm.email) {
    notify.warning(t('auth.emailFirst'))
    return
  }
  try {
    await auth.sendEmailCode(regForm.email)
    notify.success(t('auth.codeSent'))
    countdown.value = 60
    registrationTimer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) clearInterval(registrationTimer)
    }, 1000)
  } catch { /* The request handler reports the failure. */ }
}

async function onRegister() {
  if (loading.value) return
  loading.value = true
  try {
    await auth.register({ ...regForm })
    notify.success(t('auth.registered'))
    await router.push({ name: 'home' })
  } catch { /* The request handler reports the failure. */ }
  finally { loading.value = false }
}

function goReset() {
  resetForm.email = resetForm.email || regForm.email
  tab.value = 'reset'
}

async function onSendResetCode() {
  if (resetCountdown.value) return
  if (!resetForm.email) {
    notify.warning(t('auth.emailFirst'))
    return
  }
  try {
    await auth.sendResetCode(resetForm.email)
    notify.success(t('auth.codeSent'))
    resetCountdown.value = 60
    resetTimer = setInterval(() => {
      resetCountdown.value -= 1
      if (resetCountdown.value <= 0) clearInterval(resetTimer)
    }, 1000)
  } catch { /* The request handler reports the failure. */ }
}

async function onResetPassword() {
  if (loading.value) return
  resetErrors.email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetForm.email) ? '' : 'auth.invalidEmail'
  resetErrors.code = resetForm.code ? '' : 'auth.requireCode'
  resetErrors.newPassword = resetForm.newPassword.length >= 6 && resetForm.newPassword.length <= 32 ? '' : 'auth.resetLength'
  resetErrors.confirmPassword = resetForm.confirmPassword && resetForm.confirmPassword === resetForm.newPassword ? '' : 'auth.passwordMismatch'
  const invalid = [
    [resetErrors.email, 'reset-email'], [resetErrors.code, 'reset-code'],
    [resetErrors.newPassword, 'reset-password'], [resetErrors.confirmPassword, 'reset-confirm']
  ].find(([message]) => message)
  if (invalid) {
    await nextTick()
    document.getElementById(invalid[1])?.focus()
    return
  }
  loading.value = true
  try {
    await auth.resetPassword({
      email: resetForm.email,
      code: resetForm.code,
      newPassword: resetForm.newPassword
    })
    notify.success(t('auth.resetComplete'))
    loginForm.username = resetForm.email
    resetForm.code = ''
    resetForm.newPassword = ''
    resetForm.confirmPassword = ''
    tab.value = 'login'
  } catch { /* The request handler reports the failure. */ }
  finally { loading.value = false }
}
</script>

<style scoped lang="less">
h1 { margin: 0 0 .8rem; font-size: clamp(1.75rem, 7vw, 2.65rem); line-height: 1.12; }
.forgot-row { display: flex; justify-content: flex-end; margin-top: -.45rem; }
.code-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .5rem; }
.field-error { margin: 0; color: var(--danger); font-size: .85rem; }
@media (max-width: 380px) {
  .code-row { grid-template-columns: 1fr; }
}
</style>
