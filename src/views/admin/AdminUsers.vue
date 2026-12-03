<template><div class="admin-users">
    <section class="ui-panel"><header class="ui-panel-heading"><div class="header">
          <h1>{{ t('nav.usersAdmin') }}</h1>
          <div class="header-right">
            <select class="ui-field" v-model="role" style="width: 120px" @change="onFilter" :aria-label="t('backoffice.allRoles')"><option :value="null">{{ t('backoffice.allRoles') }}</option><option value="USER">{{ t('backoffice.user') }}</option>
              <option value="AUTHOR">{{ t('backoffice.author') }}</option>
              <option value="ADMIN">{{ t('backoffice.administrator') }}</option></select>
            <select class="ui-field" v-model="status" style="width: 120px" @change="onFilter" :aria-label="t('backoffice.allStatuses')"><option :value="null">{{ t('backoffice.allStatuses') }}</option><option :value="0">{{ t('backoffice.normal') }}</option>
              <option :value="1">{{ t('backoffice.banned') }}</option></select>
            <UiInput v-model="keyword" :placeholder="t('backoffice.searchUsers')" :aria-label="t('backoffice.searchUsers')" clearable style="width: 220px" @keyup.enter="onFilter" @clear="onFilter"><template #append>
                <button class="ui-button" type="button" @click="onFilter">{{ t('backoffice.search') }}</button>
              </template></UiInput>
          </div>
        </div></header>

      <div class="ui-table-wrap" :aria-busy="loading">
<table class="ui-table ui-table--responsive" role="table">
  <thead><tr>
    <th scope="col">ID</th>
    <th scope="col">{{ t('backoffice.avatar') }}</th>
    <th scope="col">{{ t('backoffice.username') }}</th>
    <th scope="col">{{ t('backoffice.nickname') }}</th>
    <th scope="col">{{ t('backoffice.email') }}</th>
    <th scope="col">{{ t('backoffice.role') }}</th>
    <th scope="col">{{ t('backoffice.status') }}</th>
    <th scope="col">{{ t('backoffice.joinedAt') }}</th>
    <th scope="col">{{ t('backoffice.actions') }}</th>
  </tr></thead>
  <tbody>
    <tr v-for="(row, rowIndex) in rows" :key="row.id ?? rowIndex">
      <td data-label="ID"><div>{{ row.id ?? '–' }}</div></td>
      <td :data-label="t('backoffice.avatar')"><div><ObjectPreview :src="row.avatar ?? undefined" :label="t('backoffice.userAvatar')" /></div></td>
      <td :data-label="t('backoffice.username')"><div>{{ row.username ?? '–' }}</div></td>
      <td :data-label="t('backoffice.nickname')"><div>{{ row.nickname || '-' }}</div></td>
      <td :data-label="t('backoffice.email')"><div>{{ row.email || '-' }}</div></td>
      <td :data-label="t('backoffice.role')"><div><span class="ui-tag">{{ roleText(row.role) }}</span></div></td>
      <td :data-label="t('backoffice.status')"><div><span class="ui-tag">{{ t(Number(row.status) === 1 ? 'backoffice.banned' : 'backoffice.normal') }}</span></div></td>
      <td :data-label="t('backoffice.joinedAt')"><div>{{ formatTime(row.createTime) }}</div></td>
      <td :data-label="t('backoffice.actions')"><div class="ui-actions"><OwnerUserOperations :user="row" @changed="load" />
      <template v-if="!['ADMIN', 'SUPER_ADMIN'].includes(row.role)">
      <button class="ui-button ui-button--danger ui-button--text" type="button" v-if="Number(row.status) !== 1" @click="onBan(row)">{{ t('backoffice.ban') }}</button>
      <button class="ui-button ui-button--text" type="button" v-else @click="onUnban(row)">{{ t('backoffice.unban') }}</button>
      <select class="ui-field" :value="row.role" :aria-label="t('backoffice.role') + ': ' + row.username" @change="onChangeRole(row, $event)"><option value="USER">{{ t('backoffice.user') }}</option>
      <option value="AUTHOR">{{ t('backoffice.author') }}</option>
      <option value="ADMIN">{{ t('backoffice.administrator') }}</option></select>
      </template>
      <span :title="t('backoffice.protectedAccount')" v-else><span class="admin-tip">-</span></span></div></td>
    </tr>
    <tr v-if="!rows.length"><td colspan="9"><p class="ui-empty" role="status">{{ t('backoffice.noUsers') }}</p></td></tr>
  </tbody>
</table>
</div>

      <div class="pager">
        <UiPagination v-model:current-page="page" v-model:page-size="size" :total="total" :page-sizes="[10, 20, 50]" @current-change="load" @size-change="onFilter"></UiPagination>
      </div></section>
  </div></template>

<script setup lang="ts">
import UiInput from '../../ui/UiInput.vue'
import UiPagination from '../../ui/UiPagination.vue'
import { formatDate, t } from '../../i18n'
import ObjectPreview from '../../components/ObjectPreview.vue'
import OwnerUserOperations from '../../components/OwnerUserOperations.vue'
import { onMounted, ref } from 'vue'
import type { User } from '../../api/types'
import { ROLES, type Role } from '../../constants/roles'
import { notify, confirmAction } from '../../ui/feedback'
import { banUser, pageAdminUsers, unbanUser, updateUserRole } from '../../api/admin'

const rows = ref<User[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const keyword = ref('')
const role = ref<Role | null>(null)
const status = ref<number | null>(null)
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    const data = await pageAdminUsers({
      page: page.value,
      size: size.value,
      keyword: keyword.value || undefined,
      role: role.value || undefined,
      status: status.value ?? undefined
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

async function onBan(row: User) {
  try {
    await confirmAction(
      t('backoffice.confirmBan', { name: row.nickname || row.username }),
      t('backoffice.warning'),
      { type: 'warning', confirmButtonText: t('backoffice.ban'), cancelButtonText: t('backoffice.cancel') }
    )
  } catch { return }
  try {
    await banUser(row.id)
    notify.success(t('backoffice.banned'))
    load()
  } catch { /* 拦截器已提示 */ }
}

async function onUnban(row: User) {
  try {
    await confirmAction(t('backoffice.confirmUnban', { name: row.nickname || row.username }), t('backoffice.notice'), {
      type: 'info',
      confirmButtonText: t('backoffice.unban'),
      cancelButtonText: t('backoffice.cancel')
    })
  } catch { return }
  try {
    await unbanUser(row.id)
    notify.success(t('backoffice.unbanned'))
    load()
  } catch { /* 拦截器已提示 */ }
}

const roleLabels: Record<Role, string> = {
  USER: 'backoffice.user', AUTHOR: 'backoffice.author',
  ADMIN: 'backoffice.administrator', SUPER_ADMIN: 'backoffice.superAdministrator'
}
function roleText(role: Role) { return t(roleLabels[role]) }
async function onChangeRole(row: User, event: Event) {
  const select = event.currentTarget
  if (!(select instanceof HTMLSelectElement)) return
  const next = select.value
  select.value = row.role
  if (next === row.role || (next !== ROLES.USER && next !== ROLES.AUTHOR && next !== ROLES.ADMIN)) return
  select.disabled = true
  try {
    await confirmAction(
      t('backoffice.confirmRole', { name: row.nickname || row.username, action: roleText(next) }),
      t('backoffice.notice'), { type: 'warning' }
    )
    await updateUserRole(row.id, next)
    row.role = next
    notify.success(t('backoffice.updateRole'))
  } catch { /* Dismissal and failed requests leave the current role selected. */ } finally {
    select.disabled = false
  }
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
.header-right {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.admin-tip {
  color: var(--muted);
  margin-left: 8px;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
