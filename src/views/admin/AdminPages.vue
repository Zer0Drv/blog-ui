<template>
  <section class="ui-panel" :aria-busy="loading">
    <header class="header mb-4">
      <h1>{{ t('routes.admin-pages') }}</h1>
      <button class="ui-button ui-button--primary" type="button" @click="router.push('/admin/pages/new')">{{ t('pages.create') }}</button>
    </header>
    <div class="ui-table-wrap">
      <table class="ui-table ui-table--responsive">
        <thead><tr>
          <th v-for="column in ['title', 'slug', 'status', 'actions']" :key="column" scope="col">{{ t('adminArticles.' + column) }}</th>
        </tr></thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id">
            <td :data-label="t('adminArticles.title')">{{ row.title }}</td>
            <td :data-label="t('adminArticles.slug')">{{ row.slug }}</td>
            <td :data-label="t('adminArticles.status')"><span class="ui-tag">{{ t('adminArticles.status' + row.status) }}</span></td>
            <td :data-label="t('adminArticles.actions')"><div class="ui-actions">
              <button class="ui-button ui-button--text" type="button" @click="router.push(`/admin/pages/${row.id}`)">{{ t('common.edit') }}</button>
              <button class="ui-button ui-button--text" type="button" v-if="row.status === 'PUBLISHED'" @click="router.push(`/pages/${row.slug}`)">{{ t('adminArticles.open') }}</button>
              <button class="ui-button ui-button--danger" type="button" @click="remove(row)">{{ t('common.delete') }}</button>
            </div></td>
          </tr>
          <tr v-if="!rows.length"><td colspan="4"><p class="ui-empty" role="status">{{ t(loading ? 'common.loading' : 'common.empty') }}</p></td></tr>
        </tbody>
      </table>
    </div>
    <UiPagination v-model:current-page="page" class="mt-4" :total="total" :page-size="20" show-total @current-change="load" />
  </section>
</template>

<script setup lang="ts">
import UiPagination from '../../ui/UiPagination.vue'
import { t } from '../../i18n'
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { notify, confirmAction } from '../../ui/feedback'
import { deletePage, listAdminPages, notifyPageNavigationChanged } from '../../api/page'
import type { SitePage } from '../../api/types'
const router = useRouter()
const rows = ref<SitePage[]>([])
const page = ref(1)
const total = ref(0)
const loading = ref(false)
async function load() {
  loading.value = true
  try {
    const data = await listAdminPages({ page: page.value, size: 20 })
    rows.value = data.records || []
    total.value = Number(data.total) || 0
  } catch { /* 拦截器已提示 */ } finally { loading.value = false }
}
async function remove(row: SitePage) {
  try {
    await confirmAction(t('pages.confirmDelete', { title: row.title }), t('pages.delete'), { type: 'warning' })
    await deletePage(row.id)
    notifyPageNavigationChanged()
    notify.success(t('pages.deleted'))
    if (rows.value.length === 1 && page.value > 1) page.value--
    await load()
  } catch { /* 取消或拦截器已提示 */ }
}
onMounted(load)
</script>

<style scoped lang="less">
.header { display: flex; justify-content: space-between; align-items: center; gap: .65rem; flex-wrap: wrap; }
h1 { margin: 0; font-size: clamp(1.35rem, 3vw, 2rem); }
</style>
