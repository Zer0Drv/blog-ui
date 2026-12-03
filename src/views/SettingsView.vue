<template><div class="settings-view">
    <h1 class="page-title">{{ t('settings.title') }}</h1>

    <!-- 资料卡片 -->
    <section class="ui-panel settings-card"><header class="ui-panel-heading"><h2 class="card-title">{{ t('settings.profile') }}</h2></header>
      <form class="ui-form profile-form" @submit.prevent="onSaveProfile"><div class="ui-form-field"><div class="ui-field-label">{{ t('settings.avatar') }}</div><div class="avatar-row">
            <UiAvatar :size="64" :src="resolveUploadUrl(profileForm.avatar)" :name="profileForm.nickname || auth.user?.username || '•'" />
            <UiFilePicker accept="image/*" :request="onAvatarUpload"><button class="ui-button" type="button" :aria-busy="avatarUploading" :disabled="avatarUploading">{{ t('settings.changeAvatar') }}</button></UiFilePicker>
            <button class="ui-button ui-button--danger ui-button--text" type="button" v-if="profileForm.avatar" @click="profileForm.avatar = ''">
              {{ t('settings.remove') }}
            </button>
          </div></div>
        <div class="ui-form-field"><label for="settings-nickname">{{ t('settings.nickname') }}</label><UiInput id="settings-nickname" v-model="profileForm.nickname" maxlength="20" /></div>
        <div class="ui-form-field"><label for="settings-bio">{{ t('settings.bio') }}</label><UiInput id="settings-bio" v-model="profileForm.bio" type="textarea" :rows="3" maxlength="255" /></div>
        <div class="ui-form-field"><button class="ui-button ui-button--primary" type="submit" :aria-busy="profileSaving" :disabled="profileSaving || !profileForm.nickname.trim()">
            {{ t('settings.saveProfile') }}
          </button></div></form></section>

    <!-- 安全卡片 -->
    <section class="ui-panel settings-card">
      <header class="ui-panel-heading"><h2 class="card-title">{{ t('settings.security') }}</h2></header>
      <form class="ui-form profile-form" novalidate @submit.prevent="onChangePassword">
        <div v-for="field in passwordFields" :key="field.name" class="ui-form-field">
          <label :for="'settings-' + field.name">{{ t(field.label) }}</label>
          <UiInput :id="'settings-' + field.name" v-model="pwdForm[field.name]"
            type="password" show-password :autocomplete="field.autocomplete"
            :aria-invalid="Boolean(passwordErrors[field.name])"
            :aria-describedby="passwordErrors[field.name] ? 'password-error-' + field.name : undefined" />
          <p v-if="passwordErrors[field.name]" :id="'password-error-' + field.name" class="field-error" role="alert">
            {{ t(passwordErrors[field.name]) }}
          </p>
        </div>
        <button class="ui-button ui-button--primary" type="submit" :aria-busy="pwdSaving" :disabled="pwdSaving">{{ t('settings.changePassword') }}</button>
      </form>
    </section>

    <SubscriptionSettings />
    <TotpSettings />
    <SessionDevices />
    <!-- 通知偏好卡片 -->
    <section class="ui-panel settings-card"><header class="ui-panel-heading"><h2 class="card-title">{{ t('settings.preferences') }}</h2></header>
      <div class="ui-form-field">
        <label for="settings-email-notification">{{ t('settings.emailNotification') }}</label>
        <UiSwitch id="settings-email-notification" v-model="emailNotifyEnabled" :loading="prefLoading" @change="onToggleEmailNotify" />
        <span class="pref-tip">{{ t('settings.emailNotificationHelp') }}</span>
      </div>
    </section>
  </div></template>

<script setup lang="ts">
import UiAvatar from '../ui/UiAvatar.vue'
import UiFilePicker from '../ui/UiFilePicker.vue'
import UiInput from '../ui/UiInput.vue'
import UiSwitch from '../ui/UiSwitch.vue'
import { nextTick, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { notify } from '../ui/feedback'
import { useAuthStore } from '../stores/auth'
import { updateMyProfile, changeMyPassword, getMyPreferences, updateMyPreferences } from '../api/user'
import { uploadImage, resolveUploadUrl } from '../api/upload'
import { notifyProfileUpdated } from '../utils/profileSync'
import SubscriptionSettings from '../components/SubscriptionSettings.vue'
import TotpSettings from '../components/TotpSettings.vue'
import SessionDevices from '../components/SessionDevices.vue'
import { t } from '../i18n'

const router = useRouter()
const auth = useAuthStore()

// ---- 资料卡片 ----
const profileForm = reactive({ nickname: '', avatar: '', bio: '' })
const profileSaving = ref(false)
const avatarUploading = ref(false)

function fillProfile() {
  profileForm.nickname = auth.user?.nickname || ''
  profileForm.avatar = auth.user?.avatar || ''
  profileForm.bio = auth.user?.bio || ''
}

async function onAvatarUpload({ file }: { file: File }) {
  avatarUploading.value = true
  try {
    const data = await uploadImage(file)
    profileForm.avatar = data.url
  } catch { /* 拦截器已提示 */ } finally {
    avatarUploading.value = false
  }
}

async function onSaveProfile() {
  if (!profileForm.nickname.trim()) {
    notify.warning(t('settings.nicknameMissing'))
    return
  }
  profileSaving.value = true
  try {
    await updateMyProfile({
      nickname: profileForm.nickname.trim(),
      avatar: profileForm.avatar || '',
      bio: profileForm.bio || ''
    })
    await auth.fetchMe()
    notifyProfileUpdated()
    notify.success(t('settings.profileSaved'))
  } catch { /* 拦截器已提示 */ } finally {
    profileSaving.value = false
  }
}

// ---- 安全卡片 ----
const pwdSaving = ref(false)
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const passwordErrors = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const passwordFields = [
  { name: 'oldPassword', label: 'settings.oldPassword', autocomplete: 'current-password' },
  { name: 'newPassword', label: 'auth.newPassword', autocomplete: 'new-password' },
  { name: 'confirmPassword', label: 'auth.confirmPassword', autocomplete: 'new-password' }
] as const

async function onChangePassword() {
  if (pwdSaving.value) return
  passwordErrors.oldPassword = pwdForm.oldPassword ? '' : 'settings.oldPasswordMissing'
  passwordErrors.newPassword = pwdForm.newPassword.length >= 6 && pwdForm.newPassword.length <= 64 ? '' : 'auth.registerLength'
  passwordErrors.confirmPassword = pwdForm.confirmPassword && pwdForm.confirmPassword === pwdForm.newPassword ? '' : 'auth.passwordMismatch'
  const invalid = passwordFields.find(field => passwordErrors[field.name])
  if (invalid) {
    await nextTick()
    document.getElementById('settings-' + invalid.name)?.focus()
    return
  }
  pwdSaving.value = true
  try {
    await changeMyPassword({ oldPassword: pwdForm.oldPassword, newPassword: pwdForm.newPassword })
    notify.success(t('settings.passwordSaved'))
    await auth.logout()
    router.push('/login')
  } catch { /* 拦截器已提示 */ } finally {
    pwdSaving.value = false
  }
}

onMounted(() => {
  fillProfile()
  loadPreferences()
})

// ---- 通知偏好卡片（P0）：切换即保存 ----
const emailNotifyEnabled = ref(true)
const prefLoading = ref(false)

async function loadPreferences() {
  try {
    const data = await getMyPreferences()
    emailNotifyEnabled.value = Boolean(data?.emailNotifyEnabled)
  } catch { /* 拦截器已提示 */ }
}

async function onToggleEmailNotify(value: boolean) {
  prefLoading.value = true
  try {
    await updateMyPreferences({ emailNotifyEnabled: value })
    notify.success(t(value ? 'settings.emailEnabled' : 'settings.emailDisabled'))
  } catch {
    // 拦截器已提示；保存失败回滚开关
    emailNotifyEnabled.value = !value
  } finally {
    prefLoading.value = false
  }
}
</script>

<style scoped lang="less">
.page-title {
  margin: 0 0 16px;
  font-size: clamp(1.55rem, 4vw, 2.4rem);
}
.settings-card {
  margin-bottom: 16px;
}
.card-title {
  margin: 0 0 .85rem;
  font-size: 1.125rem;
  font-weight: 600;
}
.profile-form {
  max-width: 520px;
}
.avatar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.pref-tip {
  font-size: .85rem;
  color: var(--muted);
}
.field-error { margin: 0; color: var(--danger); font-size: .85rem; }
</style>
