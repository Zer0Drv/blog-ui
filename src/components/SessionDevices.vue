<template>
  <section class="ui-panel session-devices">
    <h2>{{ tr('title') }}</h2>
    <p v-if="loading" role="status">{{ tr('loading') }}</p>
    <div v-else-if="loadFailed" role="alert">
      <p>{{ tr('loadFailed') }}</p>
      <button type="button" class="ui-button" @click="load">{{ t('ui.retry') }}</button>
    </div>
    <template v-else>
      <p v-if="!devices.length">{{ tr('empty') }}</p>
      <template v-else>
        <p v-if="!currentKnown">{{ tr('currentMissing') }}</p>
        <ul class="device-list">
          <li v-for="device in devices" :key="device.id" class="device">
            <div>
              <strong>{{ device.label }}</strong>
              <span v-if="device.current" class="device-current">{{ tr('current') }}</span>
              <p>{{ tr('signedIn', { time: deviceTime(device.signedInAt) }) }}</p>
              <p>{{ tr('lastActive', { time: deviceTime(device.lastActiveAt) }) }}</p>
            </div>
            <button v-if="!device.current && currentKnown" type="button" class="ui-button" :disabled="Boolean(action)" @click="confirm(device)">{{ tr('one') }}</button>
          </li>
        </ul>
        <button v-if="hasOtherDevices" type="button" class="ui-button ui-button--danger" :disabled="Boolean(action)" @click="confirm(null)">{{ tr('others') }}</button>
      </template>
    </template>
    <p v-if="outcome !== null" role="status">{{ outcome ? tr('count', { count: outcome }) : tr('done') }}</p>
  </section>

  <UiDialog
    v-model="open"
    :title="tr(action?.device ? 'one' : 'others')"
    width="480px"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
    @closed="clear"
  >
    <p>{{ action?.device ? tr('confirmOne', { name: action.device.label }) : tr('confirmOthers') }}</p>
    <p>{{ tr('proof') }}</p>
    <p v-if="loadingSecurity" role="status">{{ tr('loadingSecurity') }}</p>
    <p v-if="error || securityFailed" role="alert">{{ securityFailed ? tr('securityFailed') : error }}</p>
    <button v-if="securityFailed" type="button" class="ui-button" @click="loadSecurity">{{ tr('retrySecurity') }}</button>
    <form v-else class="device-form" @submit.prevent="submit">
      <label>{{ t('components.totp.password') }}
        <input v-model="password" class="ui-field" type="password" autocomplete="current-password" maxlength="64" />
      </label>
      <label v-if="requiresCode">{{ t('components.totp.code') }}
        <input v-model="code" class="ui-field" autocomplete="one-time-code" maxlength="32" />
      </label>
      <div class="device-actions">
        <button type="button" class="ui-button" :disabled="busy" @click="open = false">{{ t('ui.cancel') }}</button>
        <button type="submit" class="ui-button ui-button--danger" :disabled="busy || loadingSecurity || !password || (requiresCode && !code.trim())">{{ tr('confirm') }}</button>
      </div>
    </form>
  </UiDialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import http from '../api/http'
import { t } from '../i18n'
import type { SessionDevice } from '../api/types'
import { formatDateTime } from '../utils/format'
import UiDialog from '../ui/UiDialog.vue'

const tr = (key: string, params?: Record<string, unknown>) => t(`components.devices.${key}`, params)
import { listSessionDevices, revokeSessionDevices } from '../api/sessionDevices'

const devices = ref<SessionDevice[]>([])
const loading = ref(true)
const loadFailed = ref(false)
const outcome = ref<number | null>(null)
const action = ref<{ device: SessionDevice | null } | null>(null)
const open = ref(false)
const busy = ref(false)
const password = ref('')
const code = ref('')
const error = ref('')
const loadingSecurity = ref(false)
const securityFailed = ref(false)
const requiresCode = ref(false)
const currentKnown = computed(() => devices.value.some(device => device.current))
const hasOtherDevices = computed(() => currentKnown.value && devices.value.some(device => !device.current))
let disposed = false

function deviceTime(seconds?: number | null) {
  return typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0 ? formatDateTime(seconds * 1000) : tr('unknown')
}

async function load() {
  loading.value = true
  loadFailed.value = false
  try {
    devices.value = await listSessionDevices() || []
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

async function loadSecurity() {
  const target = action.value
  loadingSecurity.value = true
  securityFailed.value = false
  error.value = ''
  try {
    const state = await http.get<{ enabled?: boolean }>('/auth/totp', { silent: true })
    if (open.value && action.value === target) requiresCode.value = Boolean(state?.enabled)
  } catch {
    if (open.value && action.value === target) {
      securityFailed.value = true
    }
  } finally {
    if (action.value === target) loadingSecurity.value = false
  }
}

function clear() {
  action.value = null
  password.value = ''
  code.value = ''
  error.value = ''
  requiresCode.value = false
}

function confirm(device: SessionDevice | null) {
  if (action.value) return
  action.value = { device }
  outcome.value = null
  open.value = true
  void loadSecurity()
}

async function submit() {
  const target = action.value
  if (!target || !open.value || busy.value || loadingSecurity.value || securityFailed.value ||
      !password.value || (requiresCode.value && !code.value.trim())) return
  busy.value = true
  error.value = ''
  try {
    const { count } = await revokeSessionDevices(target.device?.id, {
      password: password.value, code: code.value.trim() || null
    })
    if (disposed) return
    outcome.value = count || 0
    open.value = false
    await load()
  } catch (failure) {
    const details = failure as { response?: { data?: { message?: string } }; message?: string }
    error.value = details.response?.data?.message || details.message || tr('failed')
  } finally {
    password.value = ''
    code.value = ''
    busy.value = false
  }
}

onMounted(load)
onBeforeUnmount(() => { disposed = true; clear() })
</script>

<style scoped lang="less">
.session-devices { margin: 20px 0; }
.device-list { list-style: none; margin: 0 0 16px; padding: 0; }
.device { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; padding: 12px 0; }
.device + .device { border-top: 1px solid var(--border); }
.device p { margin: 6px 0 0; color: var(--muted); font-size: .875rem; }
.device-current { margin-inline-start: .5rem; color: var(--muted); }
.device-form { display: grid; justify-items: start; gap: .85rem; }
.device-form label { display: grid; gap: .3rem; inline-size: 100%; }
.device-actions { display: flex; flex-wrap: wrap; gap: .65rem; }
</style>
