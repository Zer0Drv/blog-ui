<template>
  <div class="input-group">
    <div class="input-shell">
      <textarea
        v-if="type === 'textarea'"
        ref="textarea"
        v-bind="$attrs"
        v-model="model"
        class="ui-field"
        :rows="rows"
      />
      <input
        v-else
        ref="input"
        v-bind="$attrs"
        v-model="model"
        class="ui-field"
        :type="showPassword && revealed ? 'text' : type"
        :class="{ 'with-trailing': showPassword || (clearable && model) }"
      />
      <button
        v-if="showPassword"
        class="field-action"
        type="button"
        :aria-label="t(revealed ? 'common.hidePassword' : 'common.showPassword')"
        :aria-pressed="revealed"
        @click="revealed = !revealed"
      >
        <component :is="revealed ? EyeOff : Eye" :size="17" aria-hidden="true" />
      </button>
      <button
        v-else-if="clearable && model"
        class="field-action"
        type="button"
        :aria-label="t('common.clear')"
        @click="clear"
      >
        <X :size="17" aria-hidden="true" />
      </button>
    </div>
    <slot name="append" />
  </div>
</template>

<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { Eye, EyeOff, X } from '@lucide/vue'
import { t } from '../i18n'

defineOptions({ inheritAttrs: false })
withDefaults(defineProps<{ type?: string; rows?: number | string; clearable?: boolean; showPassword?: boolean }>(), {
  type: 'text'
})

const model = defineModel<string | number | null>({ default: '' })
const emit = defineEmits<{ clear: [] }>()
const input = useTemplateRef<HTMLInputElement>('input')
const textarea = useTemplateRef<HTMLTextAreaElement>('textarea')
const revealed = ref(false)

function focus() {
  (input.value ?? textarea.value)?.focus()
}

function clear() {
  model.value = ''
  emit('clear')
  focus()
}

defineExpose({ focus })
</script>

<style scoped lang="less">
.input-group, .input-shell { display: flex; gap: .4rem; min-width: 0; }
.input-shell { flex: 1; position: relative; }
.input-shell .ui-field { width: 100%; min-width: 0; }
.input-shell .with-trailing { padding-inline-end: 2.1rem; }
.field-action {
  position: absolute;
  inset-inline-end: .2rem;
  inset-block: .2rem;
  display: grid;
  place-items: center;
  width: 2rem;
  border: 0;
  border-radius: .35rem;
  background: transparent;
  color: var(--muted);
}
.field-action:hover { background: var(--surface-raised); color: var(--text); }
</style>
