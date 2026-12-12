<template>
  <div class="login-wrap">
    <el-card class="login-card">
      <h2 class="title">Blog</h2>
      <el-tabs v-model="tab" stretch>
        <el-tab-pane label="登录" name="login">
          <el-form :model="loginForm" label-position="top" @submit.prevent>
            <el-form-item label="用户名">
              <el-input v-model="loginForm.username" autocomplete="username" />
            </el-form-item>
            <el-form-item label="密码">
              <el-input v-model="loginForm.password" type="password" show-password
                        autocomplete="current-password" @keyup.enter="onLogin" />
            </el-form-item>
            <el-form-item v-if="loginCaptcha.value" label="图形验证码">
              <CaptchaInput :key="loginCaptcha.version" v-model="loginCaptcha.value" scene="login" />
            </el-form-item>
            <div class="forgot-row">
              <el-button link type="primary" size="small" class="forgot-link" @click="goReset">忘记密码？</el-button>
            </div>
            <el-button type="primary" class="full" :loading="loading" @click="onLogin">登录</el-button>
          </el-form>
          <el-divider>其他登录方式</el-divider>
          <el-button class="full github-btn" @click="onGithubLogin">
            <svg class="github-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/>
            </svg>
            使用 GitHub 登录
          </el-button>
        </el-tab-pane>
        <el-tab-pane label="注册" name="register">
          <el-form ref="regFormRef" :model="regForm" label-position="top" @submit.prevent>
            <el-form-item label="用户名">
              <el-input v-model="regForm.username" placeholder="3~32 位字母/数字/下划线" />
            </el-form-item>
            <el-form-item label="密码" prop="password" :rules="passwordRules">
              <el-input v-model="regForm.password" type="password" show-password :placeholder="passwordHint" />
            </el-form-item>
            <el-form-item label="昵称（可选）">
              <el-input v-model="regForm.nickname" />
            </el-form-item>
            <el-form-item label="邮箱">
              <div class="code-row">
                <el-input v-model="regForm.email" placeholder="用于接收验证码" />
                <el-button :disabled="registrationCode.remaining > 0" :loading="registrationCode.pending" @click="registrationCode.send">
                  {{ registrationCode.remaining > 0 ? `${registrationCode.remaining}s` : '发送验证码' }}
                </el-button>
              </div>
            </el-form-item>
            <el-form-item v-if="emailCaptcha.value" label="发码图形验证码">
              <CaptchaInput :key="emailCaptcha.version" v-model="emailCaptcha.value" scene="email-code" />
            </el-form-item>
            <el-form-item label="验证码">
              <el-input v-model="regForm.code" placeholder="6 位数字" maxlength="6" />
            </el-form-item>
            <el-form-item v-if="regCaptcha.value" label="图形验证码">
              <CaptchaInput :key="regCaptcha.version" v-model="regCaptcha.value" scene="register" />
            </el-form-item>
            <el-button type="primary" class="full" :loading="loading" @click="onRegister">注册并登录</el-button>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="重置密码" name="reset">
          <el-form ref="resetFormRef" :model="resetForm" :rules="resetRules" label-position="top" @submit.prevent>
            <el-form-item label="邮箱" prop="email">
              <div class="code-row">
                <el-input v-model="resetForm.email" placeholder="注册时使用的邮箱" autocomplete="email" />
                <el-button :disabled="resetCode.remaining > 0" :loading="resetCode.pending" @click="resetCode.send">
                  {{ resetCode.remaining > 0 ? `${resetCode.remaining}s` : '发送验证码' }}
                </el-button>
              </div>
            </el-form-item>
            <el-form-item v-if="resetEmailCaptcha.value" label="发码图形验证码">
              <CaptchaInput :key="resetEmailCaptcha.version" v-model="resetEmailCaptcha.value" scene="password-reset" />
            </el-form-item>
            <el-form-item label="验证码" prop="code">
              <el-input v-model="resetForm.code" placeholder="6 位数字" maxlength="6" />
            </el-form-item>
            <el-form-item label="新密码" prop="newPassword">
              <el-input v-model="resetForm.newPassword" type="password" show-password
                        :placeholder="passwordHint" autocomplete="new-password" />
            </el-form-item>
            <el-form-item label="确认密码" prop="confirmPassword">
              <el-input v-model="resetForm.confirmPassword" type="password" show-password
                        placeholder="再次输入新密码" autocomplete="new-password" />
            </el-form-item>
            <el-form-item v-if="resetCaptcha.value" label="图形验证码">
              <CaptchaInput :key="resetCaptcha.version" v-model="resetCaptcha.value" scene="password-reset" />
            </el-form-item>
            <el-button type="primary" class="full" :loading="loading" @click="onResetPassword">重置密码</el-button>
          </el-form>
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>

<script setup>
import { reactive, ref, onBeforeUnmount, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '../stores/auth'
import CaptchaInput from '../components/CaptchaInput.vue'
import { useCaptcha } from '../composables/useCaptcha'
import { passwordHint, passwordRules } from '../utils/password'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const tab = ref('login')
const loading = ref(false)
const regFormRef = ref()

const loginForm = reactive({ username: '', password: '' })
const regForm = reactive({ username: '', password: '', nickname: '', email: '', code: '' })

const loginCaptcha = useCaptcha()
const regCaptcha = useCaptcha()
const emailCaptcha = useCaptcha()
const resetEmailCaptcha = useCaptcha()
const resetCaptcha = useCaptcha()

// 密码找回
const resetFormRef = ref()
const resetForm = reactive({ email: '', code: '', newPassword: '', confirmPassword: '' })
const resetRules = {
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '邮箱格式不正确', trigger: 'blur' }
  ],
  code: [{ required: true, message: '请输入验证码', trigger: 'blur' }],
  newPassword: passwordRules,
  confirmPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    {
      validator: (rule, value, cb) => {
        if (value !== resetForm.newPassword) cb(new Error('两次输入的密码不一致'))
        else cb()
      },
      trigger: 'blur'
    }
  ]
}

// OAuth 失败回跳提示（failure-redirect 带 error=oauth_failed）；
// 401 出口跳回登录页（reason=expired）时提示会话过期，登录成功后回跳 redirect
onMounted(() => {
  if (route.query.error === 'oauth_failed') {
    ElMessage.error('GitHub 登录失败，请重试')
  }
  if (route.query.reason === 'expired') {
    ElMessage.warning('登录已过期，请重新登录')
  }
})

// GitHub OAuth：直连后端授权端点（不走 vite 代理，避免 redirect_uri 被算成前端域名）
function onGithubLogin() {
  const origin = import.meta.env.VITE_API_ORIGIN || 'http://localhost:8082'
  window.location.href = `${origin}/oauth2/authorization/github`
}

async function onLogin() {
  loading.value = true
  try {
    // store 是 /auth/login 唯一调用方（#22）；后端校验通过后 Set-Cookie（AUTH_TOKEN, HttpOnly），
    // 前端不持有 token，login 内部经 fetchMe 建立会话（#13）
    const result = await auth.login({
      username: loginForm.username,
      password: loginForm.password,
      ...loginCaptcha.value
    })
    loginCaptcha.clear()
    loginForm.password = ''
    if (result?.mfaRequired) {
      await router.push({ name: 'totp-login', query: route.query.redirect ? { redirect: route.query.redirect } : {} })
      return
    }
    ElMessage.success('登录成功')
    // 401 过期跳来的（?redirect=）回原页面，其余回首页
    router.push(route.query.redirect ? String(route.query.redirect) : { name: 'home' })
  } catch (err) {
    loginCaptcha.onError(err)
  } finally {
    loading.value = false
  }
}

const registrationCode = useCodeSender(regForm, auth.sendEmailCode, emailCaptcha)
const resetCode = useCodeSender(resetForm, auth.sendResetCode, resetEmailCaptcha)

function useCodeSender(form, sendCode, captcha) {
  let timer
  let disposed = false
  const state = reactive({ remaining: 0, pending: false, send })

  onBeforeUnmount(() => {
    disposed = true
    clearInterval(timer)
  })

  async function send() {
    if (state.pending || state.remaining) return
    if (!form.email) {
      ElMessage.warning('请先填写邮箱')
      return
    }
    state.pending = true
    try {
      await sendCode(form.email, captcha.value)
      if (disposed) return
      captcha.clear()
      ElMessage.success('验证码已发送')
      state.remaining = 60
      timer = setInterval(() => {
        state.remaining -= 1
        if (!state.remaining) clearInterval(timer)
      }, 1000)
    } catch (err) {
      captcha.onError(err)
    } finally {
      state.pending = false
    }
  }

  return state
}

async function onRegister() {
  try {
    await regFormRef.value.validate()
  } catch { return }
  loading.value = true
  try {
    await auth.register({ ...regForm, ...regCaptcha.value })
    regCaptcha.clear()
    ElMessage.success('注册成功')
    router.push({ name: 'home' })
  } catch (err) {
    regCaptcha.onError(err)
  } finally {
    loading.value = false
  }
}

// 「忘记密码？」切到重置 tab 并预填注册邮箱（如有）
function goReset() {
  resetForm.email = resetForm.email || regForm.email
  tab.value = 'reset'
}

async function onResetPassword() {
  try {
    await resetFormRef.value.validate()
  } catch {
    return // 前端校验未通过（rules 已提示）
  }
  loading.value = true
  try {
    await auth.resetPassword({
      email: resetForm.email,
      code: resetForm.code,
      newPassword: resetForm.newPassword,
      ...resetCaptcha.value
    })
    resetCaptcha.clear()
    ElMessage.success('密码已重置，请使用新密码登录')
    loginForm.username = resetForm.email
    resetForm.code = ''
    resetForm.newPassword = ''
    resetForm.confirmPassword = ''
    tab.value = 'login'
  } catch (err) {
    resetCaptcha.onError(err)
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-wrap {
  --el-color-primary: #2865a4;
  --el-color-primary-light-3: #2d6daf;
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  background: #f5f7fa;
}
.login-card {
  width: 400px;
}
.title {
  text-align: center;
  margin: 0 0 12px;
}
.full {
  width: 100%;
}
.forgot-row {
  display: flex;
  justify-content: flex-end;
  margin: -8px 0 12px;
}
.code-row {
  display: flex;
  gap: 8px;
  width: 100%;
}
.github-btn {
  background: #24292f;
  border-color: #24292f;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.github-btn:hover {
  background: #32383f;
  border-color: #32383f;
  color: #fff;
}
.github-icon {
  flex-shrink: 0;
}
</style>
