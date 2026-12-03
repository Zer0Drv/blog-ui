<template>
  <Teleport to="body">
    <p class="sr-only" role="status">{{ politeMessage }}</p>
    <p class="sr-only" role="alert">{{ alertMessage }}</p>
    <div v-if="notifications.length" class="ui-notifications" :aria-label="t('ui.notifications')">
      <div v-for="notification in notifications" :key="notification.id" class="ui-notifications__item" :data-type="notification.type">
        <p>{{ notification.message }}</p>
        <button type="button" :aria-label="t('ui.close')" @click="removeNotification(notification.id)"><span aria-hidden="true">×</span></button>
      </div>
    </div>
  </Teleport>

  <UiDialog
    v-if="activeDialog"
    :model-value="true"
    :title="activeDialog.title || t('ui.confirm')"
    :show-close="activeDialog.options.showClose"
    :close-on-click-modal="activeDialog.options.closeOnClickModal ?? false"
    @update:model-value="!$event && dismissDialog(activeDialog.id, 'close')"
  >
    <form @submit.prevent="submit">
      <p class="ui-feedback__message">{{ activeDialog.message }}</p>
      <label v-if="activeDialog.kind === 'prompt'" class="ui-feedback__label">
        {{ t('ui.value') }}
        <input v-model="value" autofocus :placeholder="activeDialog.options.inputPlaceholder" :aria-invalid="Boolean(error)" :aria-describedby="error ? errorId : undefined" />
      </label>
      <p v-if="error" :id="errorId" class="ui-feedback__error" role="alert">{{ error }}</p>
      <div class="ui-feedback__actions">
        <button type="button" @click="dismissDialog(activeDialog.id, 'cancel')">{{ activeDialog.options.cancelButtonText || t('ui.cancel') }}</button>
        <button type="submit" :data-destructive="activeDialog.options.type === 'warning' || activeDialog.options.type === 'error'">
          {{ activeDialog.options.confirmButtonText || t('ui.confirm') }}
        </button>
      </div>
    </form>
  </UiDialog>
</template>

<script setup lang="ts">
import { ref, useId, watch } from 'vue'
import { t } from '../i18n'
import UiDialog from './UiDialog.vue'
import { activeDialog, dismissDialog, notifications, removeNotification, resolveDialog } from './feedback'

const errorId = useId()
const value = ref('')
const error = ref('')
const politeMessage = ref('')
const alertMessage = ref('')
let announcedId = 0

watch(() => notifications.value.at(-1), notification => {
  if (!notification || notification.id <= announcedId) return
  announcedId = notification.id
  if (notification.type === 'error') alertMessage.value = notification.message
  else politeMessage.value = notification.message
}, { immediate: true })

watch(activeDialog, request => {
  value.value = request?.options.inputValue ?? ''
  error.value = ''
}, { immediate: true })

function submit() {
  const request = activeDialog.value
  if (!request) return

  if (request.kind === 'prompt') {
    const { inputPattern, inputErrorMessage, inputValidator } = request.options
    if (inputPattern && !new RegExp(inputPattern).test(value.value)) {
      error.value = inputErrorMessage || t('ui.invalidValue')
      return
    }
    const result = inputValidator?.(value.value)
    if (result === false || typeof result === 'string') {
      error.value = typeof result === 'string' ? result : inputErrorMessage || t('ui.invalidValue')
      return
    }
  }
  resolveDialog(request.id, value.value)
}
</script>

<style scoped lang="less">
.ui-notifications {
  position: fixed;
  z-index: 80;
  inset: 1rem 1rem auto auto;
  display: grid;
  gap: .5rem;
  width: min(calc(100% - 2rem), 25rem);
  pointer-events: none;

  &__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .5rem;
    padding: .5rem .75rem;
    border: 1px solid var(--border);
    border-inline-start: 3px solid var(--accent);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
    pointer-events: auto;
  }

  &__item[data-type='error'] { border-inline-start-color: var(--danger); }
  &__item p { margin: 0; overflow-wrap: anywhere; }
  &__item button { border: 0; background: none; color: inherit; font-size: 1.3rem; }
}

.ui-feedback {
  &__message { margin-block: 0 1rem; white-space: pre-wrap; overflow-wrap: anywhere; }
  &__label { display: grid; gap: .35rem; }
  &__label input { padding: .6rem; border: 1px solid var(--border); background: var(--background); color: var(--text); }
  &__error { color: var(--danger); }
  &__actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: .75rem; margin-block-start: 1.25rem; }
  &__actions button { padding-inline: .85rem; background: var(--surface); color: var(--text); }
  &__actions button[type='submit'] { background: var(--accent); color: var(--accent-contrast); }
  &__actions button[data-destructive='true'] { border-color: var(--danger); }
}

button { min-inline-size: 2.75rem; min-block-size: 2.75rem; border: 1px solid var(--border); border-radius: var(--radius); font: inherit; cursor: pointer; }
button:focus-visible, input:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
</style>
