<template>
  <div class="actions">
    <span v-if="autosaveTip" class="autosave-tip">{{ autosaveTip }}</span>
    <el-button :loading="importing" @click="importInput.click()">导入</el-button>
    <label hidden for="article-import-file">导入文章文件</label>
    <input
      id="article-import-file"
      ref="importInput"
      type="file"
      :accept="IMPORT_ACCEPT"
      hidden
      @change="onImportFile"
    />
    <template v-if="existing">
      <el-button :loading="exporting" @click="emit('export')">导出</el-button>
      <el-button :disabled="disabled" @click="emit('history')">历史版本</el-button>
      <el-button :disabled="disabled" @click="emit('preview')">预览修改</el-button>
      <el-button v-if="canDiscard" :disabled="disabled" @click="emit('discard')">放弃修改</el-button>
    </template>
    <el-button :loading="saving" :disabled="disabled" @click="emit('save')">{{
      published ? '保存修改草稿' : '保存草稿'
    }}</el-button>
    <el-button type="primary" :loading="saving" :disabled="disabled" @click="emit('publish')">{{
      published ? '更新发布' : '发布'
    }}</el-button>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { IMPORT_ACCEPT } from '../composables/useArticleImport'

defineProps({
  autosaveTip: String,
  importing: Boolean,
  exporting: Boolean,
  existing: Boolean,
  canDiscard: Boolean,
  published: Boolean,
  saving: Boolean,
  disabled: Boolean
})
const emit = defineEmits(['import', 'export', 'history', 'preview', 'discard', 'save', 'publish'])
const importInput = ref(null)

function onImportFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (file) emit('import', file)
}
</script>

<style scoped>
.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: var(--blog-space-md);
}
.actions :deep(.el-button + .el-button) {
  margin-left: 0;
}
.autosave-tip {
  margin-right: auto;
  color: #909399;
  font-size: 12px;
}
@media (max-width: 600px) {
  .actions {
    justify-content: flex-start;
  }
  .autosave-tip {
    flex-basis: 100%;
  }
}
</style>
