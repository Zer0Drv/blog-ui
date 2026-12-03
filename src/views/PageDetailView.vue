<template>
  <article class="page-detail min-w-0" :aria-busy="loading">
    <p v-if="loading" role="status" class="page-state">{{ t('public.loading') }}</p>
    <template v-else-if="page">
      <h1>{{ page.title }}</h1>
      <MdContentPreview v-if="page.editorType === 'MARKDOWN'" :content="page.content" :editor-id="'page-' + page.id" />
      <div v-else class="richtext" v-html="sanitizedContent" />
    </template>
    <p v-else class="page-state">{{ t('public.pageMissing') }}</p>
  </article>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getPage } from '../api/page'
import { useDocumentTitle } from '../composables/useDocumentTitle'
import { sanitizeHtml } from '../utils/sanitize'
import MdContentPreview from '../components/MdContentPreview.vue'
import { t } from '../i18n'

interface PublicPage { id: number | string; title: string; editorType: string; content: string }

const route = useRoute()
const page = ref<PublicPage | null>(null)
const loading = ref(true)
const { setTitle } = useDocumentTitle()
const sanitizedContent = computed(() => sanitizeHtml(page.value?.content || ''))
let sequence = 0

async function load() {
  const request = ++sequence
  page.value = null
  loading.value = true
  setTitle(t('public.page'))
  try {
    const param = route.params.slug
    const slug = Array.isArray(param) ? param[0] : param
    if (!slug) return
    const data = await getPage(slug)
    if (request !== sequence) return
    page.value = data
    if (data?.title) setTitle(data.title)
  } catch { /* The request handler reports the error. */ } finally {
    if (request === sequence) loading.value = false
  }
}
onMounted(load)
watch(() => route.params.slug, load)
</script>

<style scoped lang="less">
.page-detail { max-width: 880px; margin-inline: auto; overflow-wrap: anywhere; }
h1 { margin: 0 0 24px; font-weight: 825; line-height: 1.06; font-size: clamp(2.5rem, 5.5vw, 4.6rem); letter-spacing: -.045em; }
.page-state { color: var(--muted); }
.richtext { line-height: 1.72; }
.richtext :deep(img), .richtext :deep(svg) { max-width: 100%; }
.richtext :deep(pre), .richtext :deep(table) { max-width: 100%; overflow-x: auto; }
.richtext :deep(a) { color: var(--accent); }
</style>
