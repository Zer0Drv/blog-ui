<template>
  <section class="ui-panel subscription-settings" :aria-busy="loading">
    <h2>{{ tr('title') }}</h2>
    <p>{{ tr('about') }}</p>
    <label class="subscription-toggle">
      <input v-model="state.enabled" type="checkbox" role="switch" :disabled="loading || saving" @change="toggle(state.enabled)" />
      {{ tr(state.enabled ? 'active' : 'inactive') }}
    </label>
    <div v-if="state.enabled" class="email-options">
      <template v-if="state.emailEnabled">
        <p>{{ tr('emailActive') }}</p>
        <button type="button" class="ui-button" :disabled="saving" @click="disableEmail">{{ tr('emailStop') }}</button>
      </template>
      <template v-else>
        <p>{{ tr('emailAbout') }}</p>
        <button type="button" class="ui-button" :disabled="sending" @click="sendCode">{{ tr('send') }}</button>
        <form class="confirm-row" @submit.prevent="confirm">
          <input v-model="code" class="ui-field" maxlength="6" inputmode="numeric" autocomplete="one-time-code" :placeholder="tr('digits')" :aria-label="tr('code')" />
          <button type="submit" class="ui-button ui-button--primary" :disabled="saving">{{ tr('confirm') }}</button>
        </form>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { notify } from '../ui/feedback'
import { t } from '../i18n'
const tr = (key: string) => t(`components.subscription.${key}`)
import { getSubscription, setSubscription, sendSubscriptionCode, confirmSubscriptionEmail, stopSubscriptionEmail } from '../api/subscription'
const state = reactive({ enabled: false, emailEnabled: false })
const code = ref('')
const loading = ref(false), saving = ref(false), sending = ref(false)
async function load() {
  loading.value = true
  try { Object.assign(state, await getSubscription()) } catch { /* 拦截器已提示 */ }
  finally { loading.value = false }
}
async function toggle(value: boolean) {
  saving.value = true
  try { await setSubscription(value); if (!value) state.emailEnabled = false; notify.success(tr(value ? 'saved' : 'stopped')) }
  catch { state.enabled = !value }
  finally { saving.value = false }
}
async function sendCode() {
  sending.value = true
  try { await sendSubscriptionCode(); notify.success(tr('sent')) }
  catch { /* 拦截器已提示 */ } finally { sending.value = false }
}
async function confirm() {
  if (!/^\d{6}$/.test(code.value)) { notify.warning(tr('invalid')); return }
  saving.value = true
  try { await confirmSubscriptionEmail(code.value); state.emailEnabled = true; code.value = ''; notify.success(tr('emailActive')) }
  catch { /* 拦截器已提示 */ } finally { saving.value = false }
}
async function disableEmail() {
  saving.value = true
  try { await stopSubscriptionEmail(); state.emailEnabled = false }
  catch { /* 拦截器已提示 */ } finally { saving.value = false }
}
onMounted(load)
</script>
<style scoped lang="less">
.subscription-settings { margin-bottom: 16px; }
.email-options { margin-top: 16px; }
.confirm-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; max-width: 450px; }
.subscription-toggle { display: inline-flex; align-items: center; gap: .5rem; }
</style>
