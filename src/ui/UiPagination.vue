<template>
  <nav v-if="pageCount > 1 || !hideOnSinglePage" class="ui-pagination" :aria-label="t('ui.pagination')">
    <span v-if="showTotal || pageSizes.length || layout?.includes('total')" class="ui-pagination__total">{{ t('ui.total', { total }) }}</span>
    <label v-if="pageSizes.length" class="ui-pagination__size">
      <span>{{ t('ui.pageSize') }}</span>
      <select :value="pageSize" @change="changeSize">
        <option v-for="size in pageSizes" :key="size" :value="size">{{ size }}</option>
      </select>
    </label>
    <div class="ui-pagination__pages">
      <button type="button" :disabled="page <= 1" :aria-label="t('ui.previousPage')" @click="go(page - 1)">
        <span aria-hidden="true">‹</span>
      </button>
      <template v-for="number in visiblePages" :key="number">
        <span v-if="typeof number === 'string'" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          :aria-current="page === number ? 'page' : undefined"
          :aria-label="t('ui.page', { page: number })"
          @click="go(number)"
        >{{ number }}</button>
      </template>
      <button type="button" :disabled="page >= pageCount" :aria-label="t('ui.nextPage')" @click="go(page + 1)">
        <span aria-hidden="true">›</span>
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { t } from '../i18n'

const props = withDefaults(defineProps<{ total: number; pageSizes?: readonly number[]; layout?: string; showTotal?: boolean; hideOnSinglePage?: boolean }>(), {
  pageSizes: () => [],
  hideOnSinglePage: false
})

const currentPage = defineModel<number>('currentPage', { default: 1 })
const pageSize = defineModel<number>('pageSize', { default: 10 })
const emit = defineEmits<{ 'current-change': [number]; 'size-change': [number]; change: [number] }>()

const pageCount = computed(() => Math.max(1, Math.ceil(props.total / Math.max(1, pageSize.value))))
const page = computed(() => Math.max(1, Math.min(currentPage.value, pageCount.value)))
const visiblePages = computed(() => {
  const last = pageCount.value
  if (last <= 5) return Array.from({ length: last }, (_, index) => index + 1)
  if (page.value <= 3) return [1, 2, 3, 4, 'after', last]
  if (page.value >= last - 2) return [1, 'before', last - 3, last - 2, last - 1, last]
  return [1, 'before', page.value - 1, page.value, page.value + 1, 'after', last]
})

function go(next: number) {
  if (next === page.value || next < 1 || next > pageCount.value) return
  currentPage.value = next
  emit('current-change', next)
  emit('change', next)
}

function changeSize(event: Event) {
  const target = event.currentTarget
  if (!(target instanceof HTMLSelectElement)) return
  const size = Number(target.value)
  if (!props.pageSizes.includes(size) || pageSize.value === size) return
  pageSize.value = size
  emit('size-change', size)
}
</script>

<style scoped lang="less">
.ui-pagination {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: .25rem;

  &__total, &__size { color: var(--muted); }
  &__size { display: inline-flex; align-items: center; gap: .4rem; margin-inline: .5rem; }
  &__size select { min-block-size: 2.75rem; padding: .35rem; border: 1px solid var(--control-border); border-radius: var(--radius); background: var(--surface); color: var(--text); font: inherit; }
  &__size select:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  &__pages { display: inline-flex; align-items: center; gap: .18rem; max-inline-size: 100%; overflow-x: auto; }
  &__pages button { flex: none; }

  button {
    min-inline-size: 2.75rem;
    min-block-size: 2.75rem;
    border: 1px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    color: var(--text);
    cursor: pointer;
  }
  button:hover:not(:disabled) { border-color: var(--border); }
  button[aria-current='page'] { background: var(--accent); color: var(--accent-contrast); }
  button:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
  button:disabled { color: var(--muted); cursor: default; }
}
</style>
