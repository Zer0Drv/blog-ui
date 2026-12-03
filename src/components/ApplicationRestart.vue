<template>
  <section class="restart-panel">
    <p v-if="!capability.available">{{ availabilityMessage }}</p>
    <button v-else-if="auth.user?.role === 'SUPER_ADMIN'" class="ui-button ui-button--danger" type="button" :disabled="dirty || busy" @click="open = true">{{ tr('action') }}</button>
    <p v-if="dirty">{{ tr('dirty') }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <UiDialog v-model="open" :title="tr('title')" width="540px">
      <p>{{ tr('notice') }}</p>
      <ul v-if="pending.length"><li v-for="row in pending" :key="row.key">{{ systemSettingLabel(row) }} {{ row.activeValue }} → {{ row.value }}</li></ul>
      <p v-else>{{ tr('noPending') }}</p>
      <form class="restart-form" @submit.prevent="restart">
        <label>{{ tr('password') }}<input v-model="password" class="ui-field" type="password" :placeholder="tr('password')" autocomplete="current-password" /></label>
        <label>{{ tr('code') }}<input v-model="code" class="ui-field" :placeholder="tr('code')" autocomplete="one-time-code" /></label>
        <label>{{ tr('phrase') }}<input v-model="confirmation" class="ui-field" :placeholder="tr('phrase')" /></label>
        <button class="ui-button ui-button--danger" type="submit" :disabled="dirty || busy || !password || confirmation !== 'RESTART_BACKEND'">{{ tr('confirm') }}</button>
      </form>
    </UiDialog>
  </section>
</template>
<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import http from '../api/http'
import { apiErrorMessage } from '../api/errorMessages'
import { getSysConfig } from '../api/sysConfig'
import { useAuthStore } from '../stores/auth'
import UiDialog from '../ui/UiDialog.vue'
import type { SystemSetting } from '../api/types'
import { t } from '../i18n'
import { systemSettingLabel } from '../utils/systemSettingLabels'

const tr = (key: string) => t(`components.restart.${key}`)
interface RestartCapability { available?: boolean; reason?: string; instance?: string }
interface RestartJob { id: string; instance?: string; started: number; expected: [string, unknown][] }
interface RestartStatus { state: 'PENDING' | 'RECOVERED' | 'FAILED'; reason?: string }
interface RestartError { response?: { status?: number }; code?: string; message?: string }
const props = withDefaults(defineProps<{ dirty?: boolean; rows?: SystemSetting[] }>(), { rows: () => [] })
const emit = defineEmits<{ recovered: [] }>()
const auth = useAuthStore()
const capability = ref<RestartCapability>({}), busy = ref(false), open = ref(false), password = ref(''), code = ref(''), confirmation = ref(''), message = ref('')
const capabilityFailed = ref(false)
const availabilityMessage = computed(() => {
  if (capabilityFailed.value) return tr('cannotCheck')
  const reason = capability.value.reason
  if (reason?.startsWith('本机运维进程未连接')) return tr('agentOffline')
  return reason || tr('checking')
})
const pending = computed(() => props.rows.filter(row => row.restartRequired))
let timer: ReturnType<typeof setInterval> | undefined
let job: RestartJob | null = null
let polling = false
let disposed = false
async function poll() {
  if (!job || polling || disposed) return
  const activeJob = job
  if (Date.now() - job.started > 240000) {
    message.value = tr('timeout')
    busy.value = false; clearInterval(timer); return
  }
  polling = true
  try {
    const result = await http.get<RestartStatus>(`/admin/operations/restart/${activeJob.id}`, { silent: true })
    if (disposed || job !== activeJob) return
    if (result.state === 'FAILED') {
      message.value = result.reason || tr('denied'); busy.value = false; clearInterval(timer); return
    }
    if (result.state !== 'RECOVERED') return
    const current = await http.get<RestartCapability>('/admin/operations/restart', { silent: true })
    if (disposed || job !== activeJob || !current.instance || current.instance === activeJob.instance) return
    const rows = await getSysConfig()
    if (disposed || job !== activeJob) return
    const effective = activeJob.expected.every(([key,value]) => rows.some(row => row.key === key && !row.restartRequired && JSON.stringify(row.activeValue) === JSON.stringify(value)))
    capability.value = current
    message.value = effective ? tr('success') : tr('settingsFailed')
    busy.value = false; clearInterval(timer); sessionStorage.removeItem('application-restart'); job = null
    emit('recovered')
  } catch { /* A disconnect during restart is expected, never proof of success. */ }
  finally { polling = false }
}
async function restart() {
  if (props.dirty || busy.value || !password.value || confirmation.value !== 'RESTART_BACKEND') return
  busy.value = true
  job = { id: crypto.randomUUID(), instance: capability.value.instance, started: Date.now(), expected: pending.value.map(row => [row.key,row.value]) }
  sessionStorage.setItem('application-restart', JSON.stringify(job))
  message.value = tr('waiting')
  try {
    await http.post('/admin/operations/restart', { id: job.id, password: password.value, code: code.value, confirmation: confirmation.value })
  } catch (failure) {
    const error = failure as RestartError
    const status = error.response?.status ?? 0
    // Gateway/server failures may arrive after acceptance; retain the job for verification.
    if ((status >= 400 && status < 500) || /^4\d+$/.test(String(error.code || ''))) {
      message.value = apiErrorMessage(error.code, error.message, 'components.restart.denied')
      busy.value = false; job = null; sessionStorage.removeItem('application-restart'); return
    }
  } finally { open.value = false; password.value = ''; code.value = ''; confirmation.value = '' }
  if (!disposed) timer = setInterval(poll, 3000)
}
onMounted(async () => {
  try { capability.value = await http.get<RestartCapability>('/admin/operations/restart', { silent: true }) }
  catch { capabilityFailed.value = true }
  if (disposed) return
  try { job = JSON.parse(sessionStorage.getItem('application-restart') || 'null') as RestartJob | null; if (job) { busy.value = true; timer = setInterval(poll, 3000); void poll() } } catch { /* invalid storage */ }
})
onUnmounted(() => { disposed = true; clearInterval(timer) })
</script>
<style scoped lang="less">
.restart-panel { margin-block: 1rem; }
.restart-form { display: grid; justify-items: start; gap: .85rem; }
.restart-form label { display: grid; gap: .3rem; inline-size: 100%; }
</style>
