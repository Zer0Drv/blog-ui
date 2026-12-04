<template>
  <button v-if="auth.user?.role === 'SUPER_ADMIN' && user.role === 'ADMIN'" type="button" class="ui-button ui-button--danger" @click="open = true">{{ tr('action') }}</button>
  <UiDialog v-model="open" :title="tr('title')" width="32rem" class="owner-operations-dialog" @closed="clear">
    <p class="owner-operations-description">{{ tr('target', { name: user.username }) }}</p>
    <form class="owner-operations-form" @submit.prevent="submit">
      <label>{{ tr('operation') }}
        <UiSelect v-model="action" class="ui-field" :options="actionOptions" />
      </label>
      <label v-if="action === 'EMAIL'">{{ tr('email') }}<input v-model="email" class="ui-field" type="email" /></label>
      <p v-if="action === 'RESET_PASSWORD'">{{ tr('resetNote') }}</p>
      <label>{{ tr('password') }}<input v-model="password" class="ui-field" type="password" autocomplete="current-password" /></label>
      <label>{{ tr('code') }}<input v-model="code" class="ui-field" :placeholder="tr('codePlaceholder')" autocomplete="one-time-code" /></label>
      <label>{{ tr('confirmName') }}<input v-model="confirmation" class="ui-field" :placeholder="user.username" /></label>
      <button type="submit" class="ui-button ui-button--danger" :disabled="busy || confirmation !== user.username || !password">{{ tr('confirm') }}</button>
    </form>
  </UiDialog>
</template>

<script setup lang="ts">
import UiSelect from '../ui/UiSelect.vue'
import { computed, ref } from 'vue'
import { notify } from '../ui/feedback'
import UiDialog from '../ui/UiDialog.vue'
import type { User } from '../api/types'
import { t } from '../i18n'
const tr = (key: string, params?: Record<string, unknown>) => t(`components.owner.${key}`, params)
import http from '../api/http'
import { useAuthStore } from '../stores/auth'
const props = defineProps<{ user: Pick<User, 'id' | 'role' | 'username'> }>()
const emit = defineEmits<{ changed: [] }>()
const auth = useAuthStore()
const open = ref(false), busy = ref(false), action = ref('LOGOUT'), password = ref(''), code = ref(''), confirmation = ref(''), email = ref('')
const actions = ['FREEZE', 'UNFREEZE', 'DEMOTE', 'LOGOUT', 'RESET_PASSWORD', 'EMAIL', 'RESET_TOTP', 'TRANSFER'] as const
function clear() { password.value = ''; code.value = ''; confirmation.value = ''; email.value = '' }
async function submit() {
  if (busy.value || confirmation.value !== props.user.username || !password.value) return
  busy.value = true
  try {
    await http.post(`/admin/owner/users/${props.user.id}`, { action: action.value, password: password.value, code: code.value, confirmation: confirmation.value, email: email.value })
    notify.success(tr('done'))
    open.value = false
    emit('changed')
    if (action.value === 'TRANSFER') await auth.fetchMe()
  } catch { /* API feedback */ } finally { busy.value = false; password.value = ''; code.value = '' }
}

const actionOptions = computed(() => actions.map(value => ({ value, label: tr(value) })))
</script>

<style scoped lang="less">
.owner-operations-description {
  overflow-wrap: anywhere;
}
.owner-operations-form { display: grid; justify-items: start; gap: .85rem; }
.owner-operations-form label { display: grid; gap: .3rem; inline-size: 100%; }
</style>
