<template>
  <section class="article-stream" aria-labelledby="feed-title">
    <h1 id="feed-title">{{ tr('title') }}</h1>
    <p v-if="loading" class="ui-empty" role="status">{{ t('common.loading') }}</p>
    <p v-else-if="!articles.length" class="ui-empty" role="status">{{ tr('empty') }}</p>
    <template v-else>
      <article v-for="article in articles" :key="article.id" class="article-card">
        <img v-if="article.cover" :src="resolveUploadUrl(article.cover)" class="cover" alt="" loading="lazy" />
        <div class="info">
          <header class="card-heading">
            <h2><RouterLink class="article-link" :to="articlePath(article)">{{ article.title }}</RouterLink></h2>
          </header>
          <p v-if="article.summary" class="summary">{{ article.summary }}</p>
          <div class="meta">
            <RouterLink v-if="article.author" :to="`/users/${article.author.id}`">
              {{ article.author.nickname || article.author.username }}
            </RouterLink>
            <time v-if="article.publishTime || article.createTime" :datetime="article.publishTime || article.createTime || undefined">
              {{ formatDateTime(article.publishTime || article.createTime) }}
            </time>
            <ul v-if="article.tags?.length" class="tags">
              <li v-for="tag in article.tags" :key="tag.id" class="ui-tag">{{ tag.name }}</li>
            </ul>
          </div>
        </div>
      </article>
      <UiPagination
        v-model:current-page="page"
        v-model:page-size="size"
        :total="total"
        :page-sizes="[10, 20, 50]"
        @current-change="load"
        @size-change="onSizeChange"
      />
    </template>
  </section>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { RouterLink } from 'vue-router'
import UiPagination from '../ui/UiPagination.vue'
import { t } from '../i18n'
import { pageFeed as requestArticles } from '../api/social'
import type { ArticleSummary } from '../api/types'
import { articlePath } from '../utils/articleLink'
import { resolveUploadUrl } from '../api/upload'
import { formatDateTime } from '../utils/format'

const tr = (key: string) => t(`social.feed.${key}`)
const articles = ref<ArticleSummary[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const loading = ref(true)
let latest = 0

async function load() {
  const request = ++latest
  loading.value = true
  try {
    const data = await requestArticles(page.value, size.value)
    if (request !== latest) return
    articles.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* Shared HTTP feedback. */ } finally {
    if (request === latest) loading.value = false
  }
}

function onSizeChange() {
  page.value = 1
  void load()
}

onMounted(load)
onBeforeUnmount(() => { latest += 1 })
</script>

<style scoped lang="less">
.article-stream { max-width: 54rem; margin-inline: auto; }
.article-card { display: flex; align-items: start; gap: clamp(.65rem, 4vw, 1.45rem); padding-block: 1.2rem; border-block-end: 1px solid var(--border); }
.cover { width: min(27%, 9rem); aspect-ratio: 3 / 2; object-fit: cover; border: 1px solid var(--border); }
.info { flex: 1; min-width: 0; }
.card-heading { display: flex; flex-wrap: wrap; align-items: baseline; gap: .35rem .7rem; }
.card-heading h2 { margin: 0; font-size: 1.25rem; line-height: 1.3; overflow-wrap: anywhere; }
.article-link { color: var(--text); text-decoration: none; }
.article-link:hover { text-decoration: underline; text-underline-offset: .2em; }
.summary, .meta { color: var(--muted); overflow-wrap: anywhere; }
.summary { margin-block: .35rem; }
.meta, .tags { display: flex; align-items: baseline; flex-wrap: wrap; gap: .3rem .7rem; font-size: .875rem; }
.tags { list-style: none; margin: 0; padding: 0; }
.article-stream :deep(.ui-pagination) { margin-block-start: 1rem; }
</style>
