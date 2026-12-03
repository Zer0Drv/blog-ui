<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="ui-dialog-overlay" />
      <DialogContent
        v-bind="$attrs"
        class="ui-dialog"
        :data-placement="placement"
        :style="{ '--dialog-width': width }"
        @interact-outside="onInteractOutside"
        @escape-key-down="onEscape"
        @open-auto-focus="rememberOpener"
        @close-auto-focus="restoreOpener"
      >
        <header class="ui-dialog__header">
          <DialogTitle class="ui-dialog__title">{{ title }}</DialogTitle>
          <DialogClose v-if="showClose" type="button" class="ui-dialog__close" :aria-label="t('ui.close')">
            <span aria-hidden="true">×</span>
          </DialogClose>
        </header>
        <DialogDescription v-if="description" class="ui-dialog__description">{{ description }}</DialogDescription>
        <DialogDescription v-else class="ui-dialog__accessible-description">{{ title }}</DialogDescription>
        <div class="ui-dialog__body"><slot /></div>
        <footer v-if="$slots.footer" class="ui-dialog__footer"><slot name="footer" /></footer>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import { DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { t } from '../i18n'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  title: string
  description?: string
  width?: string
  placement?: 'center' | 'right'
  closeOnClickModal?: boolean
  closeOnPressEscape?: boolean
  showClose?: boolean
}>(), { width: '32rem', closeOnClickModal: true, closeOnPressEscape: true, showClose: true })

const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ closed: [] }>()

watch(open, (value, previous) => {
  if (!value && previous) emit('closed')
}, { flush: 'post' })

function onInteractOutside(event: Event) {
  if (!props.closeOnClickModal) event.preventDefault()
}

function onEscape(event: Event) {
  if (!props.closeOnPressEscape) event.preventDefault()
}

let opener: HTMLElement | null = null
function rememberOpener() {
  const focused = document.activeElement
  if (!opener && focused instanceof HTMLElement && focused !== document.body) opener = focused
}

function restoreOpener(event: Event) {
  if (!opener?.isConnected) return
  event.preventDefault()
  opener.focus()
  opener = null
}
</script>

<style scoped lang="less">
.ui-dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: color-mix(in srgb, var(--text) 22%, transparent);
}

.ui-dialog {
  position: fixed;
  left: 50%;
  top: 50%;
  translate: -50% -50%;
  z-index: 71;
  display: flex;
  flex-direction: column;
  width: min(var(--dialog-width), calc(100% - 2rem));
  max-height: calc(100dvh - 2rem);
  padding: 1.5rem;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow);

  &[data-placement='right'] {
    inset: 0 0 0 auto;
    max-height: 100dvh;
    width: min(var(--dialog-width), 100%);
    translate: none;
    border-radius: 0;
  }

  &__header, &__footer {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: .75rem;
  }

  &__header { justify-content: space-between; }
  &__title { margin: 0; font-size: 1.25rem; }
  &__description { margin: .5rem 0 0; color: var(--muted); }
  &__body { margin-block: 1rem; }
  &__footer { justify-content: flex-end; }

  &__close {
    min-inline-size: 2.75rem;
    min-block-size: 2.75rem;
    border: 0;
    border-radius: var(--radius);
    background: transparent;
    color: inherit;
    font-size: 1.5rem;
  }

  &__close:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  &__accessible-description { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
}
</style>
