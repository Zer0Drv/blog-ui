<template>
  <section class="comparison" :aria-label="tr('label')">
    <p>{{ tr('range', { before: beforeLabel, after: afterLabel }) }}</p>
    <p>{{ tr('coverage') }}</p>
    <p v-if="!fields.length && !body.changed" role="status">{{ tr('same') }}</p>
    <dl v-else-if="fields.length" class="fields">
      <template v-for="field in fields" :key="field.label">
        <dt>{{ field.label }}</dt>
        <dd>
          <del><span class="sr-only">{{ tr('removed') }}</span>{{ field.before || tr('empty') }}</del>
          <ins><span class="sr-only">{{ tr('added') }}</span>{{ field.after || tr('empty') }}</ins>
        </dd>
      </template>
    </dl>
    <template v-if="body.changed">
      <h3>{{ tr('body') }}</h3>
      <p v-if="rich">{{ tr('rich') }}</p>
      <p v-if="body.coarse">{{ tr('blocks') }}</p>
      <p>{{ tr('legend') }}</p>
      <details class="body-diff" open>
        <summary>{{ tr('expand') }}</summary>
        <pre v-for="(block, index) in body.blocks" :key="index" :class="block.kind"><span
          v-if="block.kind !== 'same'" class="sr-only"
        >{{ tr(block.kind === 'removed' ? 'removed' : 'added') }}</span>{{ block.lines.map(line => prefix[block.kind] + line).join('\n') }}</pre>
      </details>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { t } from '../i18n'
import type { Article } from '../api/types'
import { articleVersionDiff } from '../utils/articleVersionDiff'

const tr = (key: string, params?: Record<string, unknown>) => t(`components.comparison.${key}`, params)
type ComparedFields = Partial<Pick<Article, 'title' | 'summary' | 'cover' | 'categoryId' | 'editorType' | 'content'>>
const props = defineProps<{ before: ComparedFields; after: ComparedFields; beforeLabel: string; afterLabel: string }>()
const metadata = [
  ['title', 'title'], ['summary', 'summary'], ['cover', 'cover'],
  ['categoryId', 'category'], ['editorType', 'format']
] as const
const fields = computed(() => metadata.map(([key, label]) => ({
  label: tr(label),
  before: String(props.before[key] ?? ''),
  after: String(props.after[key] ?? '')
})).filter(field => field.before !== field.after))
const rich = computed(() => [props.before, props.after].some(version => version.editorType === 'RICHTEXT'))
const body = computed(() => articleVersionDiff(
  { content: props.before.content ?? '', editorType: props.before.editorType ?? undefined },
  { content: props.after.content ?? '', editorType: props.after.editorType ?? undefined }
))
const prefix = { removed: '− ', added: '+ ', same: '  ' }
</script>

<style scoped lang="less">
.comparison { overflow-wrap: anywhere; }
.fields { margin: 12px 0; }
.fields dt { font-weight: 600; }
.fields dd { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; margin: 4px 0 12px; }
.fields dd > * { padding: 4px 8px; white-space: pre-wrap; }
.body-diff { max-height: 55vh; overflow: auto; border: 1px solid var(--border); }
.body-diff summary { position: sticky; top: 0; padding: 4px 8px; background: var(--surface); cursor: pointer; }
.body-diff pre { margin: 0; padding: 4px 8px; white-space: pre-wrap; overflow-wrap: anywhere; }
del, .removed { color: var(--danger); background: color-mix(in srgb, var(--danger) 13%, var(--surface)); }
ins, .added { color: var(--text); background: color-mix(in srgb, var(--accent) 16%, var(--surface)); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
