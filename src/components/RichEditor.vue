<template>
  <div class="rich-editor" :style="{ '--rt-editor-height': height }">
    <Toolbar
      :key="`toolbar-${editorLanguage}`"
      class="rt-toolbar"
      :editor="editorRef"
      :default-config="toolbarConfig"
      mode="default"
    />
    <Editor
      :key="`editor-${editorLanguage}`"
      :model-value="modelValue"
      class="rt-editor"
      :default-config="editorConfig"
      mode="default"
      @update:model-value="v => emit('update:modelValue', v)"
      @on-created="onEditorCreated"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { i18nAddResources, i18nChangeLanguage, type IDomEditor, type IEditorConfig, type IToolbarConfig } from '@wangeditor/editor'
import '@wangeditor/editor/dist/css/style.css'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import { uploadAndResolveUrl } from '../api/upload'
import { locale, t } from '../i18n'
import { wangEditorJapanese } from './wangEditorJapanese'

// wangeditor 生命周期的唯一主人：Editor/Toolbar 组件、官方 CSS、实例销毁全部收口于此，
// 页面只通过 v-model 收发 HTML 字符串，永远拿不到编辑器实例。
const props = withDefaults(defineProps<{ modelValue?: string; placeholder?: string; height?: string }>(), {
  modelValue: '', height: '480px'
})
const emit = defineEmits<{ 'update:modelValue': [string] }>()

const editorRef = shallowRef<IDomEditor>()
const editorLanguage = ref(locale.value)
const toolbarConfig: Partial<IToolbarConfig> = {}
let pendingUploads = 0
let disposed = false

i18nAddResources('ja', wangEditorJapanese)
i18nChangeLanguage(wangLanguage(editorLanguage.value))

const editorConfig = computed<Partial<IEditorConfig>>(() => ({
  placeholder: props.placeholder ?? t('components.editor.placeholder'),
  MENU_CONF: {
    uploadImage: {
      // 自定义上传：走统一 http 实例（带 token、走 /api 代理）
      async customUpload(file: File, insertFn: (url: string, alt: string, href: string) => void) {
        pendingUploads += 1
        try {
          const url = await uploadAndResolveUrl(file)
          if (!disposed) insertFn(url, file.name, url)
        } catch { /* 拦截器已提示 */ }
        finally {
          pendingUploads -= 1
          updateLanguage()
        }
      }
    }
  }
}))

function wangLanguage(language: typeof editorLanguage.value) {
  if (language === 'ja-JP') return 'ja'
  if (language === 'en-US') return 'en'
  return 'zh-CN'
}

function onEditorCreated(editor: IDomEditor) {
  editorRef.value = editor
}

function destroyEditor() {
  editorRef.value?.destroy()
  editorRef.value = undefined
}

function updateLanguage() {
  if (disposed || pendingUploads > 0 || editorLanguage.value === locale.value) return
  const latestHtml = editorRef.value?.getHtml?.()
  if (latestHtml !== undefined && latestHtml !== props.modelValue) emit('update:modelValue', latestHtml)
  destroyEditor()
  i18nChangeLanguage(wangLanguage(locale.value))
  editorLanguage.value = locale.value
}

watch(locale, updateLanguage, { flush: 'post' })

onBeforeUnmount(() => {
  disposed = true
  destroyEditor()
})
</script>

<style scoped lang="less">
:global(html) {
  --w-e-textarea-bg-color: var(--surface);
  --w-e-textarea-color: var(--text);
  --w-e-textarea-border-color: var(--border);
  --w-e-textarea-slight-border-color: var(--border);
  --w-e-textarea-slight-bg-color: var(--background);
  --w-e-textarea-slight-color: var(--muted);
  --w-e-textarea-selected-border-color: var(--focus);
  --w-e-textarea-handler-bg-color: var(--accent);
  --w-e-toolbar-bg-color: var(--surface);
  --w-e-toolbar-color: var(--text);
  --w-e-toolbar-active-bg-color: var(--background);
  --w-e-toolbar-active-color: var(--accent);
  --w-e-toolbar-disabled-color: var(--muted);
  --w-e-toolbar-border-color: var(--border);
  --w-e-modal-button-bg-color: var(--background);
  --w-e-modal-button-border-color: var(--border);
}
.rt-toolbar {
  border-bottom: 1px solid var(--border);
}
.rt-editor {
  height: var(--rt-editor-height) !important;
  overflow-y: hidden;
}
</style>
