<template>
  <AuthShell narrow>
    <h1>{{ t('auth.mfa') }}</h1>
    <p>{{ t('auth.mfaInstructions') }}</p>
    <form class="ui-form" @submit.prevent="submit">
      <div class="ui-form-field">
        <label for="totp-code">{{ t('auth.mfaCode') }}</label>
        <UiInput id="totp-code" v-model="code" autocomplete="one-time-code" maxlength="32" autofocus />
      </div>
      <button class="ui-button ui-button--primary" type="submit" :aria-busy="busy" :disabled="busy || !code.trim()">{{ t('auth.verifyAndSignIn') }}</button>
      <button class="ui-button" type="button" @click="restart" :disabled="busy">{{ t('auth.restart') }}</button>
    </form>
    <p>{{ t('auth.mfaTimeout') }}</p>
  </AuthShell>
</template>
<script setup lang="ts">
import AuthShell from '../ui/AuthShell.vue'
import UiInput from '../ui/UiInput.vue'
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { t } from '../i18n'
const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const code = ref('')
const busy = ref(false)
function restart() { auth.cancelMfa(); router.replace('/login') }
onMounted(() => { if (!auth.mfaChallenge) restart() })
onUnmounted(() => { auth.cancelMfa(); code.value = '' })
async function submit() {
  if (busy.value || !code.value.trim()) return
  busy.value = true
  try {
    await auth.completeMfa(code.value.trim())
    const target = String(route.query.redirect || '/')
    await router.replace(target.startsWith('/') && !target.startsWith('//') ? target : '/')
  } catch { code.value = '' } finally { busy.value = false }
}
</script>
<style scoped lang="less">
h1 { margin: 0; font-size: clamp(1.65rem, 6vw, 2.4rem); line-height: 1.14; }
p { line-height: 1.7; color: var(--muted); }
</style>
