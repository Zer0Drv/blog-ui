<template>
  <el-dialog v-model="visible" title="版本对比" width="min(1100px, 96vw)">
    <div class="comparison-grid">
      <section>
        <h3>本地修改</h3>
        <p>{{ localTitle }}</p>
        <textarea aria-label="本地正文" readonly :value="localContent" />
      </section>
      <section>
        <h3>服务器版本</h3>
        <p>{{ comparison.title }}</p>
        <textarea aria-label="服务器正文" readonly :value="comparison.content || ''" />
      </section>
    </div>
    <p>对比不会覆盖本地内容。复制需要保留的内容后，可重新加载最新稿。</p>
  </el-dialog>
</template>

<script setup>
const visible = defineModel({ type: Boolean, required: true })
defineProps({ localTitle: String, localContent: String, comparison: { type: Object, required: true } })
</script>

<style scoped>
.comparison-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--blog-space-lg);
}
.comparison-grid textarea {
  width: 100%;
  min-height: 350px;
  resize: vertical;
  box-sizing: border-box;
}
@media (max-width: 600px) {
  .comparison-grid {
    grid-template-columns: 1fr;
  }
}
</style>
