<template>
  <el-dialog v-model="visible" title="修改草稿预览" width="min(800px, 94vw)">
    <h2>{{ preview.title }}</h2>
    <p>{{ preview.summary }}</p>
    <MdContentPreview
      v-if="preview.editorType === 'MARKDOWN'"
      :content="preview.content || ''"
      :editor-id="`working-preview-${articleId}`"
    />
    <!-- eslint-disable-next-line vue/no-v-html -- 仅渲染经 sanitizeHtml 清洗的正文 -->
    <div v-else class="rich-preview" v-html="sanitizeHtml(preview.content || '')"></div>
  </el-dialog>
</template>

<script setup>
import { defineAsyncComponent } from 'vue'
import { sanitizeHtml } from '../utils/sanitize'

const MdContentPreview = defineAsyncComponent(() => import('./MdContentPreview.vue'))
const visible = defineModel({ type: Boolean, required: true })
defineProps({
  articleId: { type: [String, Number], required: true },
  preview: { type: Object, required: true }
})
</script>

<style scoped>
.rich-preview {
  overflow-wrap: anywhere;
}
</style>
