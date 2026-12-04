<template>
  <div class="sys-config grid gap-4">
    <section class="ui-panel" :aria-busy="loading || saving">
      <header class="toolbar">
        <h1>{{ t('routes.admin-sys-config') }}</h1>
        <button class="ui-button ui-button--primary" type="button" :aria-busy="saving"
          :disabled="saving || loading || !dirtyKeys.length" @click="save">{{ t('sysConfig.save') }}</button>
      </header>
      <p class="hint">{{ t('sysConfig.resetHelp') }}</p>
      <fieldset :disabled="loading || saving" class="setting-fieldset">
        <legend class="sr-only">{{ t('routes.admin-sys-config') }}</legend>
        <section v-for="group in groups" :key="group.name">
          <h2>{{ groupName(group.name) }}</h2>
          <div v-for="row in group.rows" :key="row.key" class="config-row ui-form-field" :data-key="row.key">
            <label :for="row.key">{{ systemSettingLabel(row) }}</label>
            <div class="field">
              <UiSwitch v-if="row.type === 'BOOL'" :id="row.key" :model-value="values[row.key] === true" @update:model-value="values[row.key] = $event" />
              <input v-else-if="row.type === 'INT'" :id="row.key" type="number" class="ui-field"
                :value="numberValue(row.key)" :min="row.validation.min" :max="row.validation.max" step="1"
                @input="numberInput(row.key, $event)" />
              <fieldset v-else-if="row.type === 'JSON'" :id="row.key" class="option-group">
                <legend class="sr-only">{{ systemSettingLabel(row) }}</legend>
                <label v-for="option in row.validation.options" :key="option">
                  <input type="checkbox" :value="option" :checked="listValue(row.key).includes(option)"
                    @change="listInput(row.key, option, $event)" /> {{ option }}
                </label>
              </fieldset>
              <UiSelect v-else :id="row.key" class="ui-field" :model-value="stringValue(row.key)"
                :options="row.validation.options?.map(value => ({ value, label: value }))"
                @update:model-value="selectInput(row.key, $event)" />
              <span class="ui-tag">{{ t(row.hotReload ? 'sysConfig.hot' : 'sysConfig.restart') }}</span>
              <span v-if="row.restartRequired" class="ui-tag">{{ t('sysConfig.awaitingRestart') }}</span>
              <button class="ui-button reset-button" type="button" :disabled="row.source !== 'DATABASE'" @click="reset(row)">{{ t('sysConfig.reset') }}</button>
            </div>
            <p class="hint">{{ t('sysConfig.currentSource', { source: sourceLabel(row.source), value: display(row.defaultValue) }) }}</p>
            <p v-if="row.restartRequired" class="hint">{{ t('sysConfig.activeValue', { value: display(row.activeValue) }) }}</p>
            <code class="hint">{{ row.key }}</code>
          </div>
        </section>
      </fieldset>
      <ApplicationRestart :dirty="dirtyKeys.length > 0 || saving" :rows="rows" @recovered="load" />
    </section>
    <section class="ui-panel" :aria-busy="auditLoading">
      <header class="toolbar">
        <h2>{{ t('sysConfig.audit') }}</h2>
        <button class="ui-button" type="button" :disabled="auditLoading" @click="loadAudit">{{ t('common.refresh') }}</button>
      </header>
      <div class="ui-table-wrap">
        <table class="ui-table ui-table--responsive">
          <thead><tr><th v-for="column in auditColumns" :key="column" scope="col">{{ t('sysConfig.' + column) }}</th></tr></thead>
          <tbody>
            <tr v-for="(row, index) in audit.records" :key="index">
              <td :data-label="t('sysConfig.timestamp')">{{ formatDate(row.createdAt || '') }}</td>
              <td :data-label="t('sysConfig.operator')">{{ row.operatorId ?? '–' }}</td>
              <td :data-label="t('sysConfig.parameter')">{{ row.key }}</td>
              <td :data-label="t('sysConfig.action')">{{ t(row.action === 'RESET' ? 'sysConfig.reset' : 'common.edit') }}</td>
              <td :data-label="t('sysConfig.oldValue')">{{ display(row.oldValue) }}</td>
              <td :data-label="t('sysConfig.newValue')">{{ display(row.newValue) }}</td>
            </tr>
            <tr v-if="!audit.records.length"><td colspan="6"><p class="ui-empty" role="status">{{ t(auditLoading ? 'common.loading' : 'common.empty') }}</p></td></tr>
          </tbody>
        </table>
      </div>
      <UiPagination v-if="audit.total > 20" v-model:current-page="auditPage" :page-size="20" :total="audit.total" @current-change="loadAudit" />
    </section>
  </div>
</template>

<script setup lang="ts">
import UiSelect from '../../ui/UiSelect.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { getSysConfig, getSysConfigAudit, resetSysConfig, updateSysConfig } from '../../api/sysConfig'
import type { SystemSetting, SystemSettingAudit } from '../../api/types'
import ApplicationRestart from '../../components/ApplicationRestart.vue'
import { formatDate, t } from '../../i18n'
import { confirmAction, notify } from '../../ui/feedback'
import UiPagination from '../../ui/UiPagination.vue'
import UiSwitch from '../../ui/UiSwitch.vue'
import { systemSettingLabel } from '../../utils/systemSettingLabels'
const groupLabels: Record<string, string> = { 验证码: 'captcha', 认证: 'auth', 上传: 'upload', 搜索: 'search' }
const auditColumns = ['timestamp', 'operator', 'parameter', 'action', 'oldValue', 'newValue'] as const
const loading = ref(false)
const saving = ref(false)
const auditLoading = ref(false)
const rows = ref<SystemSetting[]>([])
const values = reactive<Record<string, unknown>>({})
const audit = ref<{ records: SystemSettingAudit[]; total: number }>({ records: [], total: 0 })
const auditPage = ref(1)

const copy = (value: unknown): unknown => value === undefined ? undefined : JSON.parse(JSON.stringify(value))
const display = (value: unknown) => typeof value === 'string' ? value : JSON.stringify(value) ?? '–'
const dirtyKeys = computed(() => rows.value.filter(row => JSON.stringify(row.value) !== JSON.stringify(values[row.key])).map(row => row.key))
const groups = computed(() => {
  const result = new Map<string, SystemSetting[]>()
  for (const row of rows.value) {
    const group = result.get(row.group)
    if (group) group.push(row)
    else result.set(row.group, [row])
  }
  return Array.from(result, ([name, rows]) => ({ name, rows }))
})

const groupName = (value: string) => groupLabels[value] ? t('sysConfig.group.' + groupLabels[value]) : value
const sourceLabel = (value: string) => /^(DATABASE|ENVIRONMENT|YAML|DEFAULT)$/.test(value) ? t('sysConfig.source.' + value) : value
const numberValue = (key: string) => typeof values[key] === 'number' ? Number(values[key]) : ''
const stringValue = (key: string) => typeof values[key] === 'string' ? String(values[key]) : ''
const listValue = (key: string): string[] => {
  const value = values[key]
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function numberInput(key: string, event: Event) {
  if (event.target instanceof HTMLInputElement) {
    values[key] = Number.isFinite(event.target.valueAsNumber) ? event.target.valueAsNumber : null
  }
}

function selectInput(key: string, value: unknown) {
  if (typeof value === 'string') values[key] = value
}


function listInput(key: string, option: string, event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const selected = listValue(key)
  values[key] = event.target.checked ? [...selected, option] : selected.filter(value => value !== option)
}

async function load(preserve: readonly string[] = []) {
  loading.value = true
  try {
    const next = await getSysConfig()
    for (const row of next) if (!preserve.includes(row.key)) values[row.key] = copy(row.value)
    rows.value = next
    return true
  } catch { return false }
  finally { loading.value = false }
}

async function loadAudit() {
  auditLoading.value = true
  try { audit.value = await getSysConfigAudit({ page: auditPage.value, size: 20 }) }
  catch { /* The request handler reports the failure. */ }
  finally { auditLoading.value = false }
}

async function save() {
  if (loading.value || saving.value || !dirtyKeys.value.length) return
  const changes = Object.fromEntries(dirtyKeys.value.map(key => [key, values[key]]))
  if (Object.values(changes).some(value => value == null || (Array.isArray(value) && !value.length))) {
    notify.warning(t('sysConfig.invalid'))
    return
  }
  saving.value = true
  try {
    await updateSysConfig(changes)
    const refreshed = await load()
    auditPage.value = 1
    await loadAudit()
    if (refreshed) notify.success(t('sysConfig.saved'))
    else notify.warning(t('sysConfig.savedRefreshFailed'))
  } catch { /* The request handler reports the failure. */ }
  finally { saving.value = false }
}

async function reset(row: SystemSetting) {
  if (loading.value || saving.value) return
  try {
    await confirmAction(t('sysConfig.confirmReset'), t('sysConfig.reset'), { type: 'warning' })
  } catch { return }
  const preserve = dirtyKeys.value.filter(key => key !== row.key)
  saving.value = true
  try {
    await resetSysConfig(row.key)
    const refreshed = await load(preserve)
    auditPage.value = 1
    await loadAudit()
    if (refreshed) notify.success(t('sysConfig.resetComplete'))
    else notify.warning(t('sysConfig.resetRefreshFailed'))
  } catch { /* The request handler reports the failure. */ }
  finally { saving.value = false }
}

onBeforeRouteLeave(async () => {
  if (saving.value) return false
  if (!dirtyKeys.value.length) return true
  try {
    await confirmAction(t('sysConfig.confirmLeave'), t('sysConfig.unsaved'), { type: 'warning' })
    return true
  } catch { return false }
})

onMounted(() => {
  void load()
  void loadAudit()
})
</script>

<style scoped lang="less">
.toolbar, .field { display: flex; align-items: center; gap: .6rem; flex-wrap: wrap; }
.toolbar { justify-content: space-between; }
h1 { margin: 0; font-size: clamp(1.35rem, 3vw, 2rem); }
h2 { margin: 1rem 0 .5rem; font-size: 1.12rem; }
.hint { margin: 0; color: var(--muted); font-size: .82rem; overflow-wrap: anywhere; }
.setting-fieldset { margin: 0 0 1rem; padding: 0; border: 0; min-width: 0; }
.config-row { padding-block: .8rem; border-bottom: 1px solid var(--border); }
.option-group { display: flex; flex-wrap: wrap; gap: .65rem; margin: 0; padding: .45rem .6rem; border: 1px solid var(--border); border-radius: var(--radius); }
.option-group label { white-space: nowrap; }
</style>
