<template><div class="admin-comments">
    <section class="ui-panel"><header class="ui-panel-heading"><div class="header">
          <h1>{{ t('nav.commentsAdmin') }}</h1>
          <div class="header-right">
            <UiSelect class="ui-field" v-model="status" style="width: 130px" @change="onFilter" :aria-label="t('backoffice.allStatuses')" :options="statusOptions" />
            <UiInput v-model="keyword" :placeholder="t('backoffice.searchComments')" :aria-label="t('backoffice.searchComments')" clearable style="width: 220px" @keyup.enter="onFilter" @clear="onFilter"><template #append>
                <button class="ui-button" type="button" @click="onFilter">{{ t('backoffice.search') }}</button>
              </template></UiInput>
          </div>
        </div></header>

      <div class="ui-table-wrap" :aria-busy="loading">
<table class="ui-table ui-table--responsive" role="table">
  <thead><tr>
    <th scope="col">{{ t('backoffice.content') }}</th>
    <th scope="col">{{ t('backoffice.user') }}</th>
    <th scope="col">{{ t('backoffice.article') }}</th>
    <th scope="col">{{ t('backoffice.likes') }}</th>
    <th scope="col">{{ t('backoffice.status') }}</th>
    <th scope="col">{{ t('backoffice.time') }}</th>
    <th scope="col">{{ t('backoffice.actions') }}</th>
  </tr></thead>
  <tbody>
    <tr v-for="(row, rowIndex) in rows" :key="row.id ?? rowIndex">
      <td :data-label="t('backoffice.content')"><div>{{ row.content ?? '–' }}</div></td>
      <td :data-label="t('backoffice.user')"><div>{{ row.username || row.user?.nickname || row.user?.username || '-' }}</div></td>
      <td :data-label="t('backoffice.article')"><div><RouterLink v-if="row.articleId" :to="'/article/' + row.articleId">{{ row.articleTitle || `#${row.articleId}` }}</RouterLink>
      <span v-else>{{ row.articleTitle || '-' }}</span></div></td>
      <td :data-label="t('backoffice.likes')"><div>{{ row.likeCount ?? 0 }}</div></td>
      <td :data-label="t('backoffice.status')"><div><span class="ui-tag" v-if="isTrashed(row)">{{ t('backoffice.deleted') }}</span>
      <span class="ui-tag" v-else-if="row.status === 'PENDING'">{{ t('backoffice.pending') }}</span>
      <span class="ui-tag" v-else>{{ t(row.status === 'FOLDED' ? 'backoffice.folded' : 'backoffice.normal') }}</span></div></td>
      <td :data-label="t('backoffice.time')"><div>{{ formatTime(row.createTime) }}</div></td>
      <td :data-label="t('backoffice.actions')"><div class="ui-actions"><button class="ui-button ui-button--text" type="button" @click="showNotifications(row)">{{ t('backoffice.notificationHistory') }}</button>
      <!-- 回收站：恢复 / 彻底删除 -->
      <template v-if="isTrashed(row)">
      <button class="ui-button ui-button--text" type="button" @click="onRestore(row)">{{ t('backoffice.restore') }}</button>
      <button class="ui-button ui-button--danger ui-button--text" type="button" @click="onForceDelete(row)">{{ t('backoffice.deleteForever') }}</button>
      </template>
      <!-- 待审核：通过 / 拒绝 -->
      <template v-else-if="row.status === 'PENDING'">
      <button class="ui-button ui-button--text" type="button" @click="onApprove(row)">{{ t('backoffice.approve') }}</button>
      <button class="ui-button ui-button--danger ui-button--text" type="button" @click="onReject(row)">{{ t('backoffice.reject') }}</button>
      </template>
      <template v-else>
      <button class="ui-button ui-button--text" type="button" v-if="row.status !== 'FOLDED'" @click="onFold(row)">{{ t('backoffice.fold') }}</button>
      <button class="ui-button ui-button--text" type="button" v-else @click="onUnfold(row)">{{ t('backoffice.restore') }}</button>
      <button class="ui-button ui-button--danger ui-button--text" type="button" @click="onDelete(row)">{{ t('backoffice.delete') }}</button>
      </template></div></td>
    </tr>
    <tr v-if="!rows.length"><td colspan="7"><p class="ui-empty" role="status">{{ t('backoffice.noComments') }}</p></td></tr>
  </tbody>
</table>
</div>

      <div class="pager">
        <UiPagination v-model:current-page="page" v-model:page-size="size" :total="total" :page-sizes="[10, 20, 50]" @current-change="load" @size-change="onFilter"></UiPagination>
      </div></section>
    <UiDialog v-model="notificationsOpen" :title="t('backoffice.recentNotifications')" width="600px"><p>{{ t('backoffice.notificationsIntro') }}</p>
      <div v-for="item in notifications" :key="item.id">
        <span>#{{ item.id }} · {{ item.summary }} · {{ formatTime(item.createTime) }}</span>
        <button class="ui-button ui-button--danger ui-button--text" type="button" @click="retract(item)">{{ t('backoffice.retractNotification') }}</button>
      </div>
      <p class="ui-empty" role="status" v-if="!notifications.length">{{ t('backoffice.noNotifications') }}</p></UiDialog>
  </div></template>

<script setup lang="ts">
import UiSelect from '../../ui/UiSelect.vue'
import UiInput from '../../ui/UiInput.vue'
import UiPagination from '../../ui/UiPagination.vue'
import UiDialog from '../../ui/UiDialog.vue'
import { formatDate, t } from '../../i18n'
import { adminCommentNotifications, retractNotification } from '../../api/notification'
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import type { Comment, Notification } from '../../api/types'
import { notify, confirmAction } from '../../ui/feedback'
import {
  approveComment,
  deleteAdminComment,
  foldComment,
  forceDeleteComment,
  pageAdminComments,
  rejectComment,
  restoreComment,
  unfoldComment
} from '../../api/admin'


const rows = ref<Comment[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const status = ref('')
const keyword = ref('')
const loading = ref(false)

function isTrashed(row: Comment) {
  return status.value === 'TRASH' || row.status === 'TRASH'
}

async function load() {
  loading.value = true
  try {
    const data = await pageAdminComments({
      page: page.value,
      size: size.value,
      status: status.value || undefined,
      keyword: keyword.value || undefined
    })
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

async function onFold(row: Comment) {
  try {
    await foldComment(row.id)
    notify.success(t('backoffice.folded'))
    load()
  } catch { /* 拦截器已提示 */ }
}

async function onUnfold(row: Comment) {
  try {
    await unfoldComment(row.id)
    notify.success(t('backoffice.restored'))
    load()
  } catch { /* 拦截器已提示 */ }
}

async function onDelete(row: Comment) {
  try {
    await confirmAction(t('backoffice.confirmDeleteComment'), t('backoffice.warning'), {
      type: 'error',
      confirmButtonText: t('backoffice.delete'),
      cancelButtonText: t('backoffice.cancel')
    })
  } catch { return }
  try {
    await deleteAdminComment(row.id)
    notify.success(t('backoffice.deleted'))
    if (rows.value.length === 1 && page.value > 1) page.value -= 1
    load()
  } catch { /* 拦截器已提示 */ }
}

// P0 审核：仅 PENDING 可通过（通过后会补发评论通知）
async function onApprove(row: Comment) {
  try {
    await approveComment(row.id)
    notify.success(t('backoffice.approved'))
    load()
  } catch { /* 拦截器已提示 */ }
}

// P0 审核：拒绝后评论进入已折叠（不通知）
async function onReject(row: Comment) {
  try {
    await rejectComment(row.id)
    notify.success(t('backoffice.rejected'))
    load()
  } catch { /* 拦截器已提示 */ }
}

// P0 回收站：恢复（主评论的已删回复一并恢复）
async function onRestore(row: Comment) {
  try {
    await restoreComment(row.id)
    notify.success(t('backoffice.restored'))
    if (rows.value.length === 1 && page.value > 1) page.value -= 1
    load()
  } catch { /* 拦截器已提示 */ }
}

// P0 回收站：彻底删除（物理删除，不可恢复）
async function onForceDelete(row: Comment) {
  try {
    await confirmAction(t('backoffice.confirmForceDeleteComment'), t('backoffice.warning'), {
      type: 'error',
      confirmButtonText: t('backoffice.deleteForever'),
      cancelButtonText: t('backoffice.cancel')
    })
  } catch { return }
  try {
    await forceDeleteComment(row.id)
    notify.success(t('backoffice.permanentlyDeleted'))
    if (rows.value.length === 1 && page.value > 1) page.value -= 1
    load()
  } catch { /* 拦截器已提示 */ }
}

function formatTime(time: string | null | undefined) {
  return time ? formatDate(time) : '–'
}

onMounted(load)
const notificationsOpen = ref(false), notifications = ref<Notification[]>([])
async function showNotifications(row: Comment) {
  try {
    notifications.value = await adminCommentNotifications(row.id)
    notificationsOpen.value = true
  } catch { /* API displays failure */ }
}
async function retract(item: Notification) {
  try {
    await confirmAction(t('backoffice.confirmRetract'), t('backoffice.retract'), { type: 'warning' })
    await retractNotification(item.id)
    notifications.value = notifications.value.filter(n => n.id !== item.id)
    notify.success(t('backoffice.retracted'))
  } catch { /* cancellation or API failure */ }
}

const statusOptions = computed(() => [
  { value: '', label: t('backoffice.allStatuses') },
  { value: 'NORMAL', label: t('backoffice.normal') },
  { value: 'FOLDED', label: t('backoffice.folded') },
  { value: 'PENDING', label: t('backoffice.pending') },
  { value: 'TRASH', label: t('backoffice.trash') }
])
</script>

<style scoped lang="less">
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.header-right {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
