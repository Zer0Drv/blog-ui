<template><div class="admin-sensitive-words">
    <section class="ui-panel"><header class="ui-panel-heading"><div class="header">
          <h1>{{ t('nav.sensitiveAdmin') }}</h1>
          <div class="header-right">
            <UiInput v-model="newWord" :placeholder="t('backoffice.newBlockedWord')" :aria-label="t('backoffice.newBlockedWord')" clearable maxlength="64" style="width: 260px" @keyup.enter="onAdd"><template #append>
                <button class="ui-button" type="button" @click="onAdd" :aria-busy="adding" :disabled="adding">{{ t('backoffice.add') }}</button>
              </template></UiInput>
          </div>
        </div></header>

      <div class="ui-table-wrap" :aria-busy="loading">
<table class="ui-table ui-table--responsive" role="table">
  <thead><tr>
    <th scope="col">ID</th>
    <th scope="col">{{ t('backoffice.blockedWord') }}</th>
    <th scope="col">{{ t('backoffice.createdAt') }}</th>
    <th scope="col">{{ t('backoffice.actions') }}</th>
  </tr></thead>
  <tbody>
    <tr v-for="(row, rowIndex) in rows" :key="row.id ?? rowIndex">
      <td data-label="ID"><div>{{ row.id ?? '–' }}</div></td>
      <td :data-label="t('backoffice.blockedWord')"><div>{{ row.word ?? '–' }}</div></td>
      <td :data-label="t('backoffice.createdAt')"><div>{{ formatTime(row.createTime) }}</div></td>
      <td :data-label="t('backoffice.actions')"><div class="ui-actions"><button class="ui-button ui-button--danger ui-button--text" type="button" @click="onDelete(row)">{{ t('backoffice.delete') }}</button></div></td>
    </tr>
    <tr v-if="!rows.length"><td colspan="4"><p class="ui-empty" role="status">{{ t('backoffice.noBlockedWords') }}</p></td></tr>
  </tbody>
</table>
</div>

      <div class="pager">
        <UiPagination v-model:current-page="page" v-model:page-size="size" :total="total" :page-sizes="[50, 100, 200]" @current-change="load" @size-change="onFilter"></UiPagination>
      </div></section>
  </div></template>

<script setup lang="ts">
import UiInput from '../../ui/UiInput.vue'
import UiPagination from '../../ui/UiPagination.vue'
import { formatDate, t } from '../../i18n'
import { onMounted, ref } from 'vue'
import { notify, confirmAction } from '../../ui/feedback'
import { addSensitiveWord, deleteSensitiveWord, pageSensitiveWords } from '../../api/admin'

type Word = Awaited<ReturnType<typeof pageSensitiveWords>>['records'][number]

const rows = ref<Word[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(50)
const loading = ref(false)
const newWord = ref('')
const adding = ref(false)

async function load() {
  loading.value = true
  try {
    const data = await pageSensitiveWords({ page: page.value, size: size.value })
    rows.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* 拦截器已提示 */ } finally {
    loading.value = false
  }
}

function onFilter() {
  page.value = 1
  load()
}

async function onAdd() {
  if (adding.value) return
  const word = newWord.value.trim()
  if (!word) {
    notify.warning(t('backoffice.enterBlockedWord'))
    return
  }
  adding.value = true
  try {
    await addSensitiveWord(word)
    notify.success(t('backoffice.added'))
    newWord.value = ''
    page.value = 1
    load()
  } catch { /* 拦截器已提示 */ } finally {
    adding.value = false
  }
}

async function onDelete(row: Word) {
  try {
    await confirmAction(t('backoffice.confirmDeleteWord', { name: row.word }), t('backoffice.notice'), {
      type: 'warning',
      confirmButtonText: t('backoffice.delete'),
      cancelButtonText: t('backoffice.cancel')
    })
  } catch { return }
  try {
    await deleteSensitiveWord(row.id)
    notify.success(t('backoffice.deleted'))
    if (rows.value.length === 1 && page.value > 1) page.value -= 1
    load()
  } catch { /* 拦截器已提示 */ }
}

function formatTime(time: string | null | undefined) {
  return time ? formatDate(time) : '–'
}

onMounted(load)
</script>

<style scoped lang="less">
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
