<template>
  <section class="ui-panel totp-settings">
    <h2>{{ tr('title') }}</h2>
    <p v-if="loading" role="status">{{ tr('loading') }}</p>
    <template v-else-if="state">
      <template v-if="finished">
        <p>{{ tr('updated') }}</p>
        <template v-if="codes.length">
          <p role="alert">{{ tr('recoveryNote') }}</p>
          <pre class="recovery-codes">{{ codes.join('\n') }}</pre>
          <label><input v-model="saved" type="checkbox" /> {{ tr('saved') }}</label>
        </template>
        <p><button type="button" class="ui-button ui-button--primary" :disabled="codes.length > 0 && !saved" @click="relogin">{{ tr('relogin') }}</button></p>
      </template>
      <template v-else>
        <p>{{ state.enabled ? tr('active', { count: state.recoveryRemaining }) : tr('inactive') }}</p>
        <p>{{ tr('resetNote') }}</p>
        <p v-if="!state.available" role="status">{{ tr('unavailable') }}</p>
        <form v-else class="totp-form" @submit.prevent>
          <label>{{ tr('password') }}
            <input v-model="password" class="ui-field" type="password" autocomplete="current-password" maxlength="64" />
          </label>
          <template v-if="setup">
            <p>{{ tr('bindNote') }}</p>
            <img v-if="qr" :src="qr" :alt="tr('qr')" width="220" height="220" />
            <p v-else>{{ tr('qrFailure') }}</p>
            <code class="secret">{{ setup.secret }}</code>
          </template>
          <label v-if="state.enabled || setup">{{ tr(setup ? 'sixDigit' : 'code') }}
            <input v-model="code" class="ui-field" autocomplete="one-time-code" :maxlength="setup ? 6 : 32" />
          </label>
          <div class="totp-actions">
            <button v-if="!state.enabled && !setup" type="button" class="ui-button ui-button--primary" :disabled="busy || !password" @click="begin">{{ tr('begin') }}</button>
            <button v-if="setup" type="button" class="ui-button ui-button--primary" :disabled="busy || !password || !code" @click="change('confirm')">{{ tr('enable') }}</button>
            <button v-if="state.enabled" type="button" class="ui-button" :disabled="busy || !password || !code" @click="change('recovery')">{{ tr('regenerate') }}</button>
            <button v-if="state.enabled" type="button" class="ui-button ui-button--danger" :disabled="busy || !password || !code" @click="change('disable')">{{ tr('disable') }}</button>
          </div>
        </form>
      </template>
    </template>
    <button v-else type="button" class="ui-button" @click="load">{{ tr('retry') }}</button>
  </section>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { confirmAction } from '../ui/feedback'
import { t } from '../i18n'
const tr = (key: string, params?: Record<string, unknown>) => t(`components.totp.${key}`, params)
import http from '../api/http'
import { useAuthStore } from '../stores/auth'
const router = useRouter()
const auth = useAuthStore()
const state = ref<{ available: boolean; enabled: boolean; recoveryRemaining: number } | null>(null), loading = ref(true), busy = ref(false)
const password = ref(''), code = ref(''), setup = ref<{ secret: string; uri: string } | null>(null), qr = ref('')
const codes = ref<string[]>([]), finished = ref(false), saved = ref(false)
let disposed = false
async function load() {
  loading.value = true
  try { state.value = await http.get('/auth/totp') } catch { state.value = null } finally { loading.value = false }
}
async function begin() {
  if (busy.value) return
  busy.value = true
  try {
    const result = await http.post<{ secret: string; uri: string }>('/auth/totp/setup', { password: password.value })
    if (disposed) return
    setup.value = result
    try {
      const QRCode = await import('qrcode')
      const image = await QRCode.toDataURL(result.uri, { width: 220, margin: 2 })
      if (!disposed) qr.value = image
    } catch { qr.value = '' }
  } catch { /* Shared HTTP error message. */ } finally { busy.value = false }
}
async function change(action: 'confirm' | 'recovery' | 'disable') {
  if (busy.value) return
  busy.value = true
  try {
    if (action !== 'confirm') await confirmAction(tr(action === 'disable' ? 'confirmDisable' : 'confirmRegenerate'), tr('settings'))
    const result = await http.post(`/auth/totp/${action}`, { password: password.value, code: code.value.trim() })
    codes.value = Array.isArray(result) ? result : []
    finished.value = true
    setup.value = null; qr.value = ''; password.value = ''; code.value = ''
    auth.expireSession()
  } catch { /* Cancel or shared HTTP error. */ } finally { busy.value = false }
}
function relogin() { codes.value = []; router.replace('/login') }
function protect(event: BeforeUnloadEvent) {
  if (busy.value || (codes.value.length && !saved.value)) { event.preventDefault(); event.returnValue = '' }
}
onBeforeRouteLeave(() => {
  if (busy.value) return false
  if (codes.value.length && !saved.value) return false
  return true
})
onMounted(() => { load(); window.addEventListener('beforeunload', protect) })
onBeforeUnmount(() => {
  disposed = true; password.value = ''; code.value = ''; setup.value = null; qr.value = ''; codes.value = []
  window.removeEventListener('beforeunload', protect)
})
</script>
<style scoped lang="less">
.totp-settings { margin: 20px 0; } p { line-height: 1.6; } .secret { display: block; overflow-wrap: anywhere; margin: 12px 0; }
.recovery-codes { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--background); padding: 16px; }
.totp-form { display: grid; justify-items: start; gap: .85rem; }
.totp-form label { display: grid; gap: .3rem; }
.totp-actions { display: flex; flex-wrap: wrap; gap: .5rem; }
</style>
